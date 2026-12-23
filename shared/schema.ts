import { pgTable, text, serial, integer, boolean, customType } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { SUPPORTED_LOCALES, type Locale } from "./locale";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  firstName: text("first_name"),
  lastName: text("last_name"),
  preferredLocale: text("preferred_locale").$type<Locale>().notNull().default("pt"),
});

export const movements = pgTable("movements", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category").notNull(), // fundacional, imobilização, projeção, rolamento, atemi, esquivas, armas
  videoUrl: text("video_url"),
  userId: integer("user_id"), // Integer to match users.id
  order: integer("order").default(0),
  audioData: bytea("audio_data"),
  audioMimeType: text("audio_mime_type"),
  beltLevel: text("belt_level")
    .notNull()
    .default("Faixa amarela (5º kyu)"),
});

export const insertUserSchema = createInsertSchema(users).extend({
  preferredLocale: z.enum(SUPPORTED_LOCALES).default("pt"),
});
export const insertMovementSchema = createInsertSchema(movements).omit({ 
  id: true,
  userId: true,
  audioData: true,
  audioMimeType: true,
});

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Movement = typeof movements.$inferSelect;
export type MovementSummary = Omit<Movement, "audioData" | "audioMimeType"> & {
  voiceAudioUrl: string | null;
};
export type InsertMovement = z.infer<typeof insertMovementSchema>;
