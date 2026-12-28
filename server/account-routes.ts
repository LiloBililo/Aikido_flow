import type { Express, Request, RequestHandler, Response } from "express";
import bcrypt from "bcrypt";
import rateLimit, { type Options } from "express-rate-limit";
import type { User } from "@shared/schema";
import type { ServerMessageKey } from "@shared/locale";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  uploadAvatarSchema,
  updateProfileSchema,
} from "@shared/account";
import { serverMessage } from "./locale";
import { isPasswordRecoveryAvailable, sendPasswordResetEmail } from "./mail";
import { createResetToken, findUserByResetToken } from "./password-reset";
import { storage } from "./storage";

function reply(req: Request, res: Response, status: number, key: ServerMessageKey) {
  return res.status(status).json({ message: serverMessage(req, key) });
}

function limit(options: Partial<Options>): RequestHandler {
  return rateLimit({
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      reply(req, res, 429, "auth.tooManyAttempts");
    },
    ...options,
  });
}

const MINUTE = 60 * 1000;
const recoveryLimit = limit({ windowMs: 15 * MINUTE, limit: 10 });
const recoveryEmailLimit = limit({
  windowMs: 60 * MINUTE,
  limit: 3,
  keyGenerator: req => String(req.body?.email ?? "").trim().toLowerCase(),
});
const resetLimit = limit({ windowMs: 15 * MINUTE, limit: 10 });
const changePasswordLimit = limit({
  windowMs: 15 * MINUTE,
  limit: 10,
  keyGenerator: req => String((req.user as User).id),
});
const avatarLimit = limit({
  windowMs: 60 * MINUTE,
  limit: 10,
  keyGenerator: req => String((req.user as User).id),
});

const requireUser: RequestHandler = (req, res, next) => {
  if (!req.isAuthenticated()) {
    reply(req, res, 401, "auth.unauthorized");
    return;
  }
  next();
};

export function registerAccountRoutes(app: Express) {
  app.get("/api/auth/avatar", requireUser, async (req, res) => {
    try {
      const avatar = await storage.getUserAvatar((req.user as User).id);
      if (!avatar) return reply(req, res, 404, "auth.avatarNotFound");

      res.set({
        "Cache-Control": "private, no-store",
        "Content-Type": avatar.mimeType,
        "X-Content-Type-Options": "nosniff",
      });
      return res.send(avatar.imageData);
    } catch (error) {
      console.error("Unable to load profile photo", error);
      return reply(req, res, 500, "auth.avatarUploadFailed");
    }
  });

  app.put("/api/auth/avatar", requireUser, avatarLimit, async (req, res) => {
    const parsed = uploadAvatarSchema.safeParse(req.body);
    if (!parsed.success) return reply(req, res, 400, "api.invalidInput");

    const imageData = Buffer.from(parsed.data.imageBase64, "base64");
    if (imageData.length > 2 * 1024 * 1024) {
      return reply(req, res, 413, "auth.avatarTooLarge");
    }

    const { mimeType } = parsed.data;
    const isValidImage = mimeType === "image/jpeg"
      ? imageData[0] === 0xff && imageData[1] === 0xd8 && imageData[2] === 0xff
      : mimeType === "image/png"
        ? imageData.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
        : imageData.subarray(0, 4).toString("ascii") === "RIFF"
          && imageData.subarray(8, 12).toString("ascii") === "WEBP";
    if (!isValidImage) return reply(req, res, 400, "api.invalidInput");

    try {
      await storage.saveUserAvatar((req.user as User).id, imageData, mimeType);
      res.set("Cache-Control", "no-store");
      return res.json({ avatarUrl: `/api/auth/avatar?v=${Date.now()}` });
    } catch (error) {
      console.error("Unable to save profile photo", error);
      return reply(req, res, 500, "auth.avatarUploadFailed");
    }
  });

  app.delete("/api/auth/avatar", requireUser, avatarLimit, async (req, res) => {
    try {
      await storage.deleteUserAvatar((req.user as User).id);
      res.set("Cache-Control", "no-store");
      return res.json({ avatarUrl: `/api/auth/avatar?v=${Date.now()}` });
    } catch (error) {
      console.error("Unable to remove profile photo", error);
      return reply(req, res, 500, "auth.avatarDeleteFailed");
    }
  });

  app.patch("/api/auth/profile", requireUser, async (req, res) => {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) return reply(req, res, 400, "api.invalidInput");

    try {
      const user = await storage.updateUserProfile((req.user as User).id, parsed.data);
      if (!user) return reply(req, res, 401, "auth.unauthorized");
      return res.json({ firstName: user.firstName, lastName: user.lastName });
    } catch (error) {
      console.error("Unable to update profile", error);
      return reply(req, res, 500, "auth.profileUpdateFailed");
    }
  });

  app.post("/api/auth/change-password", requireUser, changePasswordLimit, async (req, res) => {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) return reply(req, res, 400, "auth.invalidNewPassword");

    try {
      const user = req.user as User;
      const { currentPassword, newPassword } = parsed.data;
      if (!(await bcrypt.compare(currentPassword, user.password))) {
        return reply(req, res, 400, "auth.wrongCurrentPassword");
      }
      const changed = await storage.changeUserPassword(
        user.id,
        user.password,
        await bcrypt.hash(newPassword, 10),
        req.sessionID,
      );
      if (!changed) return reply(req, res, 409, "auth.passwordChangeFailed");
      return res.status(204).end();
    } catch (error) {
      console.error("Unable to change password", error);
      return reply(req, res, 500, "auth.passwordChangeFailed");
    }
  });

  app.post("/api/auth/forgot-password", recoveryLimit, recoveryEmailLimit, (req, res) => {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) return reply(req, res, 400, "api.invalidInput");
    if (!isPasswordRecoveryAvailable()) {
      console.error("Password recovery needs APP_URL, SMTP_HOST and MAIL_FROM");
      return reply(req, res, 503, "auth.recoveryUnavailable");
    }

    // Answers before looking up the account, so neither the content nor the
    // response time reveals whether the email is registered.
    reply(req, res, 202, "auth.recoveryRequested");
    void (async () => {
      const user = await storage.findUserForRecovery(parsed.data.email);
      if (user) await sendPasswordResetEmail(user.email, createResetToken(user), user.preferredLocale);
    })().catch(error => console.error("Unable to send password reset email", error));
  });

  app.post("/api/auth/reset-password", resetLimit, async (req, res) => {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) return reply(req, res, 400, "auth.invalidNewPassword");

    try {
      const { token, newPassword } = parsed.data;
      const user = await findUserByResetToken(token, id => storage.getUserById(id));
      const changed = user && await storage.changeUserPassword(
        user.id,
        user.password,
        await bcrypt.hash(newPassword, 10),
      );
      if (!changed) return reply(req, res, 400, "auth.invalidResetLink");
      return res.status(204).end();
    } catch (error) {
      console.error("Unable to reset password", error);
      return reply(req, res, 500, "auth.passwordChangeFailed");
    }
  });
}
