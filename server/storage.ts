import { db } from "./db";
import {
  users,
  movements,
  type User,
  type InsertUser,
  type Movement,
  type InsertMovement,
} from "@shared/schema";
import { eq, or, isNull, and } from "drizzle-orm";

export interface IStorage {
  // User
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // Movements
  getMovements(userId?: string): Promise<Movement[]>;
  getMovement(id: number): Promise<Movement | undefined>;
  createMovement(movement: InsertMovement & { userId?: string }): Promise<Movement>;
  deleteMovement(id: number, userId: string): Promise<void>;
  seedMovements(): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async getMovements(userId?: string): Promise<Movement[]> {
    if (userId) {
      return db
        .select()
        .from(movements)
        .where(or(isNull(movements.userId), eq(movements.userId, userId)))
        .orderBy(movements.order, movements.name);
    }
    return db
      .select()
      .from(movements)
      .where(isNull(movements.userId))
      .orderBy(movements.order, movements.name);
  }

  async getMovement(id: number): Promise<Movement | undefined> {
    const [movement] = await db.select().from(movements).where(eq(movements.id, id));
    return movement;
  }

  async createMovement(movement: InsertMovement & { userId?: string }): Promise<Movement> {
    const [newMovement] = await db.insert(movements).values(movement).returning();
    return newMovement;
  }

  async deleteMovement(id: number, userId: string): Promise<void> {
    // Only delete if it belongs to the user
    await db
      .delete(movements)
      .where(and(eq(movements.id, id), eq(movements.userId, userId)));
  }

  async seedMovements(): Promise<void> {
    const count = await db.select().from(movements).limit(1);
    if (count.length > 0) return;

    const seeds: (InsertMovement & { userId: null })[] = [
      {
        name: "Tai No Henko",
        description: "Body turning exercise. Basic blending practice (180° turn).",
        category: "Foundational",
        videoUrl: "https://www.youtube.com/watch?v=t_1k1qWeW8k", // Example placeholder
        userId: null,
      },
      {
        name: "Ikkyo (First Teaching)",
        description: "Elbow control. Controls elbow and wrist, pins to ground.",
        category: "Pinning",
        videoUrl: "https://www.youtube.com/watch?v=1F1h1g1j1k1",
        userId: null,
      },
      {
        name: "Shiho Nage (Four Directions Throw)",
        description: "Lift wrist like a sword, turn and cut down.",
        category: "Throwing",
        videoUrl: "https://www.youtube.com/watch?v=2F2h2g2j2k2",
        userId: null,
      },
      {
        name: "Irimi Nage (Entering Throw)",
        description: "Move behind opponent, hand behind neck, rotate and throw.",
        category: "Throwing",
        videoUrl: "https://www.youtube.com/watch?v=3F3h3g3j3k3",
        userId: null,
      },
      {
        name: "Mae-ukemi (Forward Roll)",
        description: "Essential forward rolling technique for safety.",
        category: "Rolling",
        videoUrl: "https://www.youtube.com/watch?v=4F4h4g4j4k4",
        userId: null,
      },
    ];

    await db.insert(movements).values(seeds);
  }
}

export const storage = new DatabaseStorage();
