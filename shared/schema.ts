import { pgTable, text, serial, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  firstName: text("first_name"),
  lastName: text("last_name"),
});

export const movements = pgTable("movements", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category").notNull(), // 'fundacional', 'imobilização', 'projeção', 'rolamento'
  videoUrl: text("video_url"),
  userId: integer("user_id"), // Integer to match users.id
  order: integer("order").default(0),
});

export const insertUserSchema = createInsertSchema(users);
export const insertMovementSchema = createInsertSchema(movements).omit({ 
  id: true, 
  userId: true 
});

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Movement = typeof movements.$inferSelect;
export type InsertMovement = z.infer<typeof insertMovementSchema>;
