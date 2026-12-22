import { db } from "./db";
import {
  users,
  movements,
  type User,
  type InsertUser,
  type Movement,
  type MovementSummary,
  type InsertMovement,
} from "@shared/schema";
import { eq, or, isNull, and } from "drizzle-orm";

export interface IStorage {
  // User
  getUserById(id: number): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // Movements
  getMovements(userId?: number): Promise<MovementSummary[]>;
  getMovement(id: number): Promise<Movement | undefined>;
  createMovement(movement: InsertMovement & {
    userId?: number;
    audioData?: Buffer | null;
    audioMimeType?: string | null;
  }): Promise<Movement>;
  deleteMovement(id: number, userId: number): Promise<void>;
  seedMovements(): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getUserById(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async getMovements(userId?: number): Promise<MovementSummary[]> {
    const selection = {
      id: movements.id,
      name: movements.name,
      description: movements.description,
      category: movements.category,
      videoUrl: movements.videoUrl,
      userId: movements.userId,
      order: movements.order,
      audioMimeType: movements.audioMimeType,
      beltLevel: movements.beltLevel,
    };

    if (userId) {
      const rows = await db
        .select(selection)
        .from(movements)
        .where(or(isNull(movements.userId), eq(movements.userId, userId)))
        .orderBy(movements.order, movements.name);
      return rows.map(({ audioMimeType, ...movement }) => ({
        ...movement,
        voiceAudioUrl: audioMimeType ? `/api/movements/${movement.id}/audio` : null,
      }));
    }
    const rows = await db
      .select(selection)
      .from(movements)
      .where(isNull(movements.userId))
      .orderBy(movements.order, movements.name);
    return rows.map(({ audioMimeType, ...movement }) => ({
      ...movement,
      voiceAudioUrl: audioMimeType ? `/api/movements/${movement.id}/audio` : null,
    }));
  }

  async getMovement(id: number): Promise<Movement | undefined> {
    const [movement] = await db.select().from(movements).where(eq(movements.id, id));
    return movement;
  }

  async createMovement(movement: InsertMovement & {
    userId?: number;
    audioData?: Buffer | null;
    audioMimeType?: string | null;
  }): Promise<Movement> {
    const [newMovement] = await db.insert(movements).values(movement).returning();
    return newMovement;
  }

  async deleteMovement(id: number, userId: number): Promise<void> {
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
        description: "Exercício de giro do corpo. Prática básica de harmonização (giro de 180°).",
        category: "Fundacional",
        videoUrl: "https://www.youtube.com/watch?v=t_1k1qWeW8k", // Example placeholder
        userId: null,
      },
      {
        name: "Ikkyo (First Teaching)",
        description: "Controle de cotovelo. Controla o cotovelo e o pulso, imobilizando no chão.",
        category: "Imobilização",
        videoUrl: "https://www.youtube.com/watch?v=1F1h1g1j1k1",
        userId: null,
      },
      {
        name: "Shiho Nage (Four Directions Throw)",
        description: "Eleva o pulso como uma espada, gira e corta para baixo.",
        category: "Projeção",
        videoUrl: "https://www.youtube.com/watch?v=2F2h2g2j2k2",
        userId: null,
      },
      {
        name: "Irimi Nage (Entering Throw)",
        description: "Move-se para trás do oponente, mão atrás do pescoço, rotaciona e projeta.",
        category: "Projeção",
        videoUrl: "https://www.youtube.com/watch?v=3F3h3g3j3k3",
        userId: null,
      },
      {
        name: "Mae-ukemi (Forward Roll)",
        description: "Técnica essencial de rolamento para frente para segurança.",
        category: "Rolamento",
        videoUrl: "https://www.youtube.com/watch?v=4F4h4g4j4k4",
        userId: null,
      },
    ];

    await db.insert(movements).values(seeds);
  }
}

export const storage = new DatabaseStorage();
