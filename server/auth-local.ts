import bcrypt from "bcrypt";
import { db } from "./db";
import { users } from "@shared/schema";
import { eq } from "drizzle-orm";

const SALT_ROUNDS = 10;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function registerUser(email: string, password: string, firstName?: string, lastName?: string) {
  // Check if user already exists
  const existing = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existing.length > 0) {
    throw new Error("User already exists");
  }

  const hashedPassword = await hashPassword(password);

  const result = await db
    .insert(users)
    .values({
      email,
      password: hashedPassword,
      firstName: firstName || "",
      lastName: lastName || "",
    })
    .returning();

  return result[0];
}

export async function authenticateUser(email: string, password: string) {
  const user = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (user.length === 0) {
    throw new Error("Invalid email or password");
  }

  const userRecord = user[0];
  if (!userRecord.password) {
    throw new Error("Invalid email or password");
  }

  const isValid = await verifyPassword(password, userRecord.password);

  if (!isValid) {
    throw new Error("Invalid email or password");
  }

  return userRecord;
}

export async function getUserById(id: string | number) {
  const user = await db
    .select()
    .from(users)
    .where(eq(users.id, typeof id === "string" ? parseInt(id) : id))
    .limit(1);

  return user[0] || null;
}
