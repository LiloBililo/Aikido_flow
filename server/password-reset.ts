import { createHmac, timingSafeEqual } from "crypto";
import type { User } from "@shared/schema";

const TOKEN_LIFETIME_MS = 60 * 60 * 1000;

// The current password hash is part of the key, so a token stops working
// as soon as the password changes and nothing needs to be stored.
function sign(userId: number, expiresAt: number, passwordHash: string): Buffer {
  return createHmac("sha256", `${process.env.SESSION_SECRET ?? ""}:${passwordHash}`)
    .update(`password-reset:${userId}:${expiresAt}`)
    .digest();
}

export function createResetToken(user: User): string {
  const expiresAt = Date.now() + TOKEN_LIFETIME_MS;
  return `${user.id}.${expiresAt}.${sign(user.id, expiresAt, user.password).toString("base64url")}`;
}

export async function findUserByResetToken(
  token: string,
  getUserById: (id: number) => Promise<User | undefined>,
): Promise<User | undefined> {
  const match = /^(\d{1,9})\.(\d{13})\.([\w-]{43})$/.exec(token);
  if (!match) return undefined;

  const userId = Number(match[1]);
  const expiresAt = Number(match[2]);
  if (expiresAt < Date.now()) return undefined;

  const user = await getUserById(userId);
  if (!user) return undefined;

  const received = Buffer.from(match[3], "base64url");
  const expected = sign(userId, expiresAt, user.password);
  return received.length === expected.length && timingSafeEqual(received, expected)
    ? user
    : undefined;
}
