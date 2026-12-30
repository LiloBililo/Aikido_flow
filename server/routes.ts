import type { Express } from "express";
import { createHash } from "node:crypto";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import passport from "./auth";
import bcrypt from "bcrypt";
import { users, type PublicUser, type User } from "@shared/schema";
import { SUPPORTED_LOCALES } from "@shared/locale";
import { getRequestLocale, serverMessage } from "./locale";
import { registerAccountRoutes } from "./account-routes";

function publicUser(user: User): PublicUser {
  const { password: _password, ...safeUser } = user;
  const emailHash = createHash("md5").update(user.email.trim().toLowerCase()).digest("hex");
  return {
    ...safeUser,
    avatarUrl: "/api/auth/avatar",
    gravatarUrl: `https://www.gravatar.com/avatar/${emailHash}?s=160&d=identicon`,
  };
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23505";
}

export async function registerRoutes(
  app: Express
): Promise<void> {

  // === Auth Routes ===

  app.post("/api/auth/login", (req, res, next) => {
    passport.authenticate("local", (error: unknown, user: User | false) => {
      if (error) {
        console.error("Login failed", error);
        return res.status(500).json({ message: serverMessage(req, "api.internalError") });
      }
      if (!user) {
        return res.status(401).json({ message: serverMessage(req, "auth.invalidCredentials") });
      }

      req.logIn(user, loginError => {
        if (loginError) {
          console.error("Unable to create login session", loginError);
          return res.status(500).json({ message: serverMessage(req, "api.internalError") });
        }
        return res.json(publicUser(user));
      });
    })(req, res, next);
  });

  app.post("/api/auth/signup", async (req, res, next) => {
    try {
      const { email, password, firstName, lastName } = req.body;
      const hashedPassword = await bcrypt.hash(password, 10);
      const user = await storage.createUser({
        email,
        password: hashedPassword,
        firstName,
        lastName,
        preferredLocale: getRequestLocale(req),
      });
      req.login(user, (err) => {
        if (err) return next(err);
        res.status(201).json(publicUser(user));
      });
    } catch (err) {
      if (isUniqueViolation(err)) {
        return res.status(409).json({
          message: serverMessage(req, "auth.emailAlreadyExists"),
        });
      }
      console.error("Unable to create account", err);
      return res.status(500).json({ message: serverMessage(req, "auth.signupFailed") });
    }
  });

  app.get("/api/auth/user", (req, res) => {
    if (req.isAuthenticated()) {
      return res.json(publicUser(req.user as User));
    } else {
      return res.status(401).json({ message: serverMessage(req, "auth.unauthorized") });
    }
  });

  app.patch("/api/auth/language", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: serverMessage(req, "auth.unauthorized") });
    }

    const parsed = z.object({ locale: z.enum(SUPPORTED_LOCALES) }).safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: serverMessage(req, "api.invalidInput") });
    }

    try {
      const user = await storage.updateUserLocale((req.user as User).id, parsed.data.locale);
      if (!user) {
        return res.status(404).json({ message: serverMessage(req, "auth.unauthorized") });
      }
      return res.json({ locale: user.preferredLocale });
    } catch (error) {
      console.error("Unable to save user language", error);
      return res.status(500).json({ message: serverMessage(req, "auth.languageUpdateFailed") });
    }
  });

  registerAccountRoutes(app);

  app.post("/api/logout", (req, res) => {
    req.logout(error => {
      if (error) {
        console.error("Unable to sign out", error);
        return res.status(500).json({ message: serverMessage(req, "auth.logoutFailed") });
      }

      req.session.destroy(sessionError => {
        if (sessionError) {
          console.error("Unable to destroy session", sessionError);
          return res.status(500).json({ message: serverMessage(req, "auth.logoutFailed") });
        }

        res.clearCookie("connect.sid", { path: "/" });
        return res.status(204).end();
      });
    });
  });


  // === Movements Routes ===

  app.get("/api/movements/:id/audio", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: serverMessage(req, "auth.unauthorized") });
    }

    const movementId = Number(req.params.id);
    if (!Number.isInteger(movementId)) {
      return res.status(404).json({ message: serverMessage(req, "movement.audioNotFound") });
    }

    try {
      const movement = await storage.getMovement(movementId);
      const userId = (req.user as any).id;
      if (
        !movement ||
        movement.userId !== userId ||
        !movement.audioData ||
        !movement.audioMimeType
      ) {
        return res.status(404).json({ message: serverMessage(req, "movement.audioNotFound") });
      }

      res.setHeader("Content-Type", movement.audioMimeType);
      res.setHeader("Cache-Control", "private, no-store");
      return res.send(movement.audioData);
    } catch (error) {
      console.error("Unable to load movement audio", error);
      return res.status(500).json({ message: serverMessage(req, "movement.audioLoadFailed") });
    }
  });

  // List Movements
  app.get(api.movements.list.path, async (req, res) => {
    const userId = req.user ? (req.user as any).id : undefined;
    try {
        const movements = await storage.getMovements(userId);
        res.json(movements);
    } catch (e) {
        console.error("Unable to load movements", e);
        res.status(500).json({ message: serverMessage(req, "movement.listFailed") });
    }
  });

  // Create Movement
  app.post(api.movements.create.path, async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: serverMessage(req, "auth.unauthorized") });
    }
    
    try {
      const input = api.movements.create.input.parse(req.body);
      const userId = (req.user as any).id;
      const {
        voiceAudioBase64,
        voiceAudioMimeType,
        ...movementInput
      } = input;
      const audioData = voiceAudioBase64
        ? Buffer.from(voiceAudioBase64, "base64")
        : null;

      if (audioData && audioData.length > 3 * 1024 * 1024) {
        return res.status(400).json({
          message: serverMessage(req, "movement.audioTooLarge"),
          field: "voiceAudioBase64",
        });
      }

      const movement = await storage.createMovement({
        ...movementInput,
        userId,
        audioData,
        audioMimeType: voiceAudioMimeType ?? null,
      });
      res.status(201).json({
        id: movement.id,
        name: movement.name,
        description: movement.description,
        category: movement.category,
        videoUrl: movement.videoUrl,
        userId: movement.userId,
        order: movement.order,
        beltLevel: movement.beltLevel,
        voiceAudioUrl: movement.audioMimeType
          ? `/api/movements/${movement.id}/audio`
          : null,
      });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: serverMessage(req, "api.invalidInput"),
          field: err.issues[0].path.join('.'),
        });
      }
      console.error("Unable to create movement", err);
      return res.status(500).json({ message: serverMessage(req, "movement.createFailed") });
    }
  });

  // Delete Movement
  app.delete(api.movements.delete.path, async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: serverMessage(req, "auth.unauthorized") });
    }

    const movementId = Number(req.params.id);
    if (!Number.isInteger(movementId) || movementId < 1) {
      return res.status(404).json({ message: serverMessage(req, "movement.notFound") });
    }

    try {
      const deleted = await storage.deleteMovement(movementId, (req.user as any).id);
      if (!deleted) {
        return res.status(404).json({ message: serverMessage(req, "movement.notFound") });
      }
      return res.status(204).end();
    } catch (error) {
      console.error("Failed to delete movement", error);
      return res.status(500).json({ message: serverMessage(req, "movement.deleteFailed") });
    }
  });
    
  app.patch(api.movements.update.path, async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: serverMessage(req, "auth.unauthorized") });
    }

    const movementId = Number(req.params.id);
    if (!Number.isInteger(movementId) || movementId < 1) {
      return res.status(404).json({ message: serverMessage(req, "movement.notFound") });
    }

    try {
      const input = api.movements.update.input.parse(req.body);
      const {
        voiceAudioBase64,
        voiceAudioMimeType,
        ...movementUpdates
      } = input;
      const audioData = voiceAudioBase64
        ? Buffer.from(voiceAudioBase64, "base64")
        : undefined;

      if (audioData && audioData.length > 3 * 1024 * 1024) {
        return res.status(400).json({
          message: serverMessage(req, "movement.audioTooLarge"),
          field: "voiceAudioBase64",
        });
      }

      const updatedMovement = await storage.updateMovement(
        movementId,
        (req.user as any).id,
        {
          ...movementUpdates,
          ...(audioData && voiceAudioMimeType
            ? { audioData, audioMimeType: voiceAudioMimeType }
            : {}),
        },
      );
      if (!updatedMovement) {
        return res.status(404).json({ message: serverMessage(req, "movement.notFound") });
      }

      return res.json({
        id: updatedMovement.id,
        name: updatedMovement.name,
        description: updatedMovement.description,
        category: updatedMovement.category,
        videoUrl: updatedMovement.videoUrl,
        userId: updatedMovement.userId,
        order: updatedMovement.order,
        beltLevel: updatedMovement.beltLevel,
        voiceAudioUrl: updatedMovement.audioMimeType
          ? `/api/movements/${updatedMovement.id}/audio`
          : null,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          message: serverMessage(req, "api.invalidInput"),
          field: error.issues[0].path.join("."),
        });
      }
      console.error("Failed to update movement", error);
      return res.status(500).json({ message: serverMessage(req, "movement.updateFailed") });
    }
  });

  app.patch(api.movements.updateOrder.path, async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: serverMessage(req, "auth.unauthorized") });
    }

    const movementId = Number(req.params.id);
    if (!Number.isInteger(movementId) || movementId < 1) {
      return res.status(404).json({ message: serverMessage(req, "movement.notFound") });
    }

    try {
      const { order } = api.movements.updateOrder.input.parse(req.body);
      const updated = await storage.setMovementOrder(movementId, (req.user as any).id, order);
      if (!updated) {
        return res.status(404).json({ message: serverMessage(req, "movement.notFound") });
      }
      return res.status(204).end();
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          message: serverMessage(req, "api.invalidInput"),
          field: error.issues[0].path.join("."),
        });
      }
      console.error("Failed to update movement order", error);
      return res.status(500).json({ message: serverMessage(req, "movement.updateFailed") });
    }
  });

  await storage.seedMovements();
}
