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
import type { Locale } from "@shared/locale";
import { eq, or, isNull, and } from "drizzle-orm";

export interface IStorage {
  // User
  getUserById(id: number): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUserLocale(id: number, locale: Locale): Promise<User | undefined>;

  // Movements
  getMovements(userId?: number): Promise<MovementSummary[]>;
  getMovement(id: number): Promise<Movement | undefined>;
  createMovement(movement: InsertMovement & {
    userId?: number;
    audioData?: Buffer | null;
    audioMimeType?: string | null;
  }): Promise<Movement>;
  updateMovement(
    id: number,
    userId: number,
    updates: Partial<InsertMovement> & {
      audioData?: Buffer;
      audioMimeType?: string;
    },
  ): Promise<Movement | undefined>;
  deleteMovement(id: number, userId: number): Promise<boolean>;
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

  async updateUserLocale(id: number, locale: Locale): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set({ preferredLocale: locale })
      .where(eq(users.id, id))
      .returning();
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

  async updateMovement(
    id: number,
    userId: number,
    updates: Partial<InsertMovement> & {
      audioData?: Buffer;
      audioMimeType?: string;
    },
  ): Promise<Movement | undefined> {
    const [updatedMovement] = await db
      .update(movements)
      .set(updates)
      .where(and(eq(movements.id, id), eq(movements.userId, userId)))
      .returning();
    return updatedMovement;
  }

  async deleteMovement(id: number, userId: number): Promise<boolean> {
    const deleted = await db
      .delete(movements)
      .where(and(eq(movements.id, id), eq(movements.userId, userId)))
      .returning({ id: movements.id });
    return deleted.length > 0;
  }

  async seedMovements(): Promise<void> {
    const existingRows = await db
      .select({ id: movements.id, name: movements.name })
      .from(movements)
      .limit(1);
    const globalRows = await db
      .select({ name: movements.name })
      .from(movements)
      .where(isNull(movements.userId));
    const globalNames = new Set(globalRows.map(({ name }) => name));
    const yellowBelt = "Faixa amarela (5º kyu)";

    const initialSeeds: (InsertMovement & { userId: null })[] = [
      {
        name: "Tai No Henko",
        description: "Exercício de giro do corpo. Prática básica de harmonização (giro de 180°).",
        category: "Fundacional",
        videoUrl: "https://www.youtube.com/watch?v=t_1k1qWeW8k", // Example placeholder
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Ikkyo (First Teaching)",
        description: "Controle de cotovelo. Controla o cotovelo e o pulso, imobilizando no chão.",
        category: "Imobilização",
        videoUrl: "https://www.youtube.com/watch?v=1F1h1g1j1k1",
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Shiho Nage (Four Directions Throw)",
        description: "Eleva o pulso como uma espada, gira e corta para baixo.",
        category: "Projeção",
        videoUrl: "https://www.youtube.com/watch?v=2F2h2g2j2k2",
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Irimi Nage (Entering Throw)",
        description: "Move-se para trás do oponente, mão atrás do pescoço, rotaciona e projeta.",
        category: "Projeção",
        videoUrl: "https://www.youtube.com/watch?v=3F3h3g3j3k3",
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Mae-ukemi (Forward Roll)",
        description: "Técnica essencial de rolamento para frente para segurança.",
        category: "Rolamento",
        videoUrl: "https://www.youtube.com/watch?v=4F4h4g4j4k4",
        userId: null,
        beltLevel: yellowBelt,
      },
    ];

    const yellowBeltSeeds: (InsertMovement & { userId: null })[] = [
      {
        name: "Ai Hanmi - Shomen-uchi Ikkyo (omote/ura)",
        description: null,
        category: "imobilização",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Ai Hanmi - Shomen-uchi Irimi-nage (omote/ura)",
        description: null,
        category: "projeção",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Gyaku Hanmi - Katatedori Shiho-nage (omote/ura)",
        description: null,
        category: "projeção",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Gyaku Hanmi - Ryotedori Tenchi-nage (omote/ura)",
        description: null,
        category: "projeção",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Ai Hanmi - Tsuki Kote-gaeshi (ura)",
        description: null,
        category: "projeção",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Ai Hanmi - Ushiro Tekubidori Kote-gaeshi (omote)",
        description: null,
        category: "projeção",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Gyaku Hanmi - Morotedori Kokyo-ho (omote)",
        description: null,
        category: "projeção",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Choku Zuki",
        description: null,
        category: "armas",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Kaeshi Zuki",
        description: null,
        category: "armas",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Ushiro Zuki",
        description: null,
        category: "armas",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Tsuki Guedan Gaeshi",
        description: null,
        category: "armas",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Tsuki Joodan Gaeshi",
        description: null,
        category: "armas",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Shomen-Uti Komi",
        description: null,
        category: "armas",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Renzoku-Uti Komi",
        description: null,
        category: "armas",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Men-Uti Guedan Gaeshi",
        description: null,
        category: "armas",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Men-Uti Ushiro Zuki",
        description: null,
        category: "armas",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Gyaku Yokomen Ushiro Zuki",
        description: null,
        category: "armas",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Kaiten",
        description: "Virar-se girando o quadril.",
        category: "esquivas",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Tenkai Ashi",
        description: "O mesmo que Kaiten.",
        category: "esquivas",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Tenkan",
        description: "Girar o corpo por trás utilizando o pé da frente como pivô.",
        category: "esquivas",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Irimi",
        description: "Entrada; passo à frente.",
        category: "esquivas",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Irimi Tenkan",
        description: "Um passo seguido de um Tenkan.",
        category: "esquivas",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Tenshin",
        description: "Dar um passo para o lado e recuar o pé da frente na diagonal.",
        category: "esquivas",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Mae Kaiten Ukemi",
        description: "Rolamento frontal.",
        category: "rolamento",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Ushiro Mae Kaiten Ukemi",
        description: "Rolamento frontal saindo de costas.",
        category: "rolamento",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Ushiro Katen Ukemi",
        description: "Rolamento para trás.",
        category: "rolamento",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Variação de Ushiro Mae Kaeten Ukemi",
        description: "Sai de costas com o ombro invertido.",
        category: "rolamento",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Ushiro Yoko Ukemi",
        description: "Queda para trás com rolamento lateral.",
        category: "rolamento",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Variação de Ushiro Yoko Ukemi",
        description: "Mesma queda de Yoko terminando deitado.",
        category: "rolamento",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Mae Yoko Ukemi",
        description: "Rolamento frontal terminando sentado.",
        category: "rolamento",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Ushiro Mae Yoko Ukemi",
        description: "Como o Mae Yoko Ukemi, só que saindo de costas.",
        category: "rolamento",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Ushiro Hanten Ukemi",
        description: "Queda para trás batendo os dois braços com as duas pernas para cima, levantando para o lado.",
        category: "rolamento",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Ushiro Otoshi",
        description: "Queda na qual o uke é pego no contra-pé.",
        category: "rolamento",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
    ];

    const seeds = [
      ...(existingRows.length === 0 ? initialSeeds : []),
      ...yellowBeltSeeds,
    ].filter(seed => !globalNames.has(seed.name));

    if (seeds.length > 0) {
      await db.insert(movements).values(seeds);
    }
  }
}

export const storage = new DatabaseStorage();
