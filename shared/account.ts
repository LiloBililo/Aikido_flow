import { z } from "zod";

export const PASSWORD_MIN_LENGTH = 8;
// bcrypt ignores everything after 72 bytes.
export const PASSWORD_MAX_BYTES = 72;

const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH)
  .refine(value => new TextEncoder().encode(value).length <= PASSWORD_MAX_BYTES);

const nameSchema = z
  .string()
  .trim()
  .max(80)
  .transform(value => value || null);

export const updateProfileSchema = z.object({ firstName: nameSchema, lastName: nameSchema });
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: newPasswordSchema,
});
export const forgotPasswordSchema = z.object({ email: z.string().trim().email().max(320) });
export const resetPasswordSchema = z.object({
  token: z.string().max(200),
  newPassword: newPasswordSchema,
});
export const uploadAvatarSchema = z.object({
  imageBase64: z
    .string()
    .min(1)
    .max(2_796_204)
    .regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
});
