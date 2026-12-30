import { db } from "./db";
import {
  users,
  movements,
  type User,
  type InsertUser,
  type Movement,
  type MovementSummary,
  type InsertMovement,
  type UserAvatar,
  userAvatars,
  userMovementOrders,
} from "@shared/schema";
import type { Locale } from "@shared/locale";
import { eq, or, isNull, and, sql } from "drizzle-orm";

const VERONICA_EMAIL = "veronicajordaosiqueira@gmail.com";
const VERONICA_MOVEMENT_SEEDS: Pick<InsertMovement, "name" | "category" | "beltLevel">[] = [
  { name: "11 - Katate Guedan Gaeshi", category: "armas", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "12 - Tooma Katate Uti", category: "armas", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "13 - Katate Hati-No-Ii Gaeshi", category: "armas", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "14 - Hasso Gaeshi Uti", category: "armas", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "15 - Hasso Gaeshi Zuki", category: "armas", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "16 - Hasso Gaeshi Ushiro Zuki", category: "armas", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "17 - Hasso Gaeshi Ushiro Uti", category: "armas", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "18 - Hasso Gaeshi Ushiro Barai", category: "armas", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "19 - Hidare Nagare Gaeshi Uti", category: "armas", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "20 - Migui Nagare Gaeshi Zuki", category: "armas", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "Ai Hanmi - Shomen-uchi Nikyo (omote)", category: "imobilização", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "Ai Hanmi - Shomen-uchi Nikyo (ura)", category: "imobilização", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "Ai Hanmi - Yokomen-uchi Shiho-nage (omote)", category: "projeção", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "Ai Hanmi - Yokomen-uchi Shiho-nage (ura)", category: "projeção", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "Ai Hanmi - Tsuki Irimi-nage (omote)", category: "projeção", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "Ai Hanmi - Tsuki Irimi-nage (ura)", category: "projeção", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "Ai Hanmi - Ushiro Tekubi Sankyo (omote)", category: "imobilização", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "Ai Hanmi - Ushiro Tekubi Sankyo (ura)", category: "imobilização", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "Ai Hanmi - Ushiro Ryukatadori Kote-gaeshi (ura)", category: "projeção", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "Ai Hanmi - Shomen-uchi Ikkyo (omote)", category: "imobilização", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "Ai Hanmi - Shomen-uchi Ikkyo (ura)", category: "imobilização", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "Gyaku Hanmi - Katadori Nikyo (omote)", category: "imobilização", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "Gyaku Hanmi - Katadori Nikyo (ura)", category: "imobilização", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "Gyaku Hanmi - Katadori Sankyo (omote)", category: "imobilização", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "Gyaku Hanmi - Katadori Sankyo (ura)", category: "imobilização", beltLevel: "Faixa roxa (4º kyu)" },
  { name: "Ichi no suburi", category: "armas", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Ni no suburi", category: "armas", beltLevel: "Faixa verde (3º kyu)" },
  { name: "San no suburi", category: "armas", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Yon no suburi", category: "armas", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Go no suburi", category: "armas", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Roku no suburi", category: "armas", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Shichi no suburi", category: "armas", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Ai Hanmi - Yokomen-uchi Irimi-nage - 1ª forma", category: "projeção", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Ai Hanmi - Yokomen-uchi Irimi-nage - 2ª forma", category: "projeção", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Ai Hanmi - Yokomen-uchi Irimi-nage - 3ª forma", category: "projeção", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Ai Hanmi - Yokomen-uchi Kote-gaeshi - 1ª forma", category: "projeção", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Ai Hanmi - Yokomen-uchi Kote-gaeshi - 2ª forma", category: "projeção", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Ai Hanmi - Yokomen-uchi Kote-gaeshi - 3ª forma", category: "projeção", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Ai Hanmi - Tsuki Kaiten-nage (ura)", category: "projeção", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Ushiro Ryokatadori Sankyo (omote)", category: "imobilização", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Ushiro Ryokatadori Sankyo (ura)", category: "imobilização", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Gyaku Hanmi - Morotedori Irimi-nage - 1ª forma", category: "projeção", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Gyaku Hanmi - Morotedori Irimi-nage - 2ª forma", category: "projeção", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Ai Hanmi - Shomen-uchi Sankyo (omote)", category: "imobilização", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Ai Hanmi - Shomen-uchi Sankyo (ura)", category: "imobilização", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Ai Hanmi - Shomen-uchi Irimi-nage (ura)", category: "projeção", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Ai Hanmi - Shomen-uchi Nikyo (omote)", category: "imobilização", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Ai Hanmi - Shomen-uchi Nikyo (ura)", category: "imobilização", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Gyaku Hanmi - Katatedori Shiho-nage (omote)", category: "projeção", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Gyaku Hanmi - Katatedori Shiho-nage (ura)", category: "projeção", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Katatedori Kaiten-nage (uchi mawari)", category: "projeção", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Katatedori Kaiten-nage (soto mawari)", category: "projeção", beltLevel: "Faixa verde (3º kyu)" },
  { name: "Jiyuwaza (1 pessoa)", category: "fundacional", beltLevel: "Faixa verde (3º kyu)" },
];

export interface IStorage {
  // User
  getUserById(id: number): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUserLocale(id: number, locale: Locale): Promise<User | undefined>;
  getUserAvatar(id: number): Promise<UserAvatar | undefined>;
  saveUserAvatar(id: number, imageData: Buffer, mimeType: string): Promise<void>;
  deleteUserAvatar(id: number): Promise<boolean>;
  updateUserProfile(
    id: number,
    profile: Pick<User, "firstName" | "lastName">,
  ): Promise<User | undefined>;
  findUserForRecovery(email: string): Promise<User | undefined>;
  changeUserPassword(
    id: number,
    currentHash: string,
    newHash: string,
    keepSessionId?: string,
  ): Promise<boolean>;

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
  setMovementOrder(id: number, userId: number, order: number): Promise<boolean>;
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

  async getUserAvatar(id: number): Promise<UserAvatar | undefined> {
    const [avatar] = await db.select().from(userAvatars).where(eq(userAvatars.userId, id));
    return avatar;
  }

  async saveUserAvatar(id: number, imageData: Buffer, mimeType: string): Promise<void> {
    await db
      .insert(userAvatars)
      .values({ userId: id, imageData, mimeType })
      .onConflictDoUpdate({
        target: userAvatars.userId,
        set: { imageData, mimeType, updatedAt: new Date() },
      });
  }

  async deleteUserAvatar(id: number): Promise<boolean> {
    const deleted = await db
      .delete(userAvatars)
      .where(eq(userAvatars.userId, id))
      .returning({ userId: userAvatars.userId });
    return deleted.length > 0;
  }

  async updateUserProfile(
    id: number,
    profile: Pick<User, "firstName" | "lastName">,
  ): Promise<User | undefined> {
    const [user] = await db.update(users).set(profile).where(eq(users.id, id)).returning();
    return user;
  }

  /** Ignores letter case, unless that would match more than one account. */
  async findUserForRecovery(email: string): Promise<User | undefined> {
    const matches = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = lower(${email})`);
    return matches.find(user => user.email === email)
      ?? (matches.length === 1 ? matches[0] : undefined);
  }

  /**
   * Changes the password only if it is still the one that was checked, and signs
   * the account out everywhere except in the session to keep.
   */
  async changeUserPassword(
    id: number,
    currentHash: string,
    newHash: string,
    keepSessionId = "",
  ): Promise<boolean> {
    return db.transaction(async tx => {
      const updated = await tx
        .update(users)
        .set({ password: newHash })
        .where(and(eq(users.id, id), eq(users.password, currentHash)))
        .returning({ id: users.id });
      if (updated.length === 0) return false;

      // Table created by connect-pg-simple.
      await tx.execute(sql`
        DELETE FROM "session"
        WHERE sess->'passport'->>'user' = ${String(id)} AND sid <> ${keepSessionId}
      `);
      return true;
    });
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
        .select({
          ...selection,
          order: sql<number>`coalesce(${userMovementOrders.order}, ${movements.order}, 0)`,
        })
        .from(movements)
        .leftJoin(
          userMovementOrders,
          and(
            eq(userMovementOrders.movementId, movements.id),
            eq(userMovementOrders.userId, userId),
          ),
        )
        .where(or(isNull(movements.userId), eq(movements.userId, userId)))
        .orderBy(
          sql`coalesce(${userMovementOrders.order}, ${movements.order}, 0)`,
          movements.name,
        );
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

  async setMovementOrder(id: number, userId: number, order: number): Promise<boolean> {
    const [movement] = await db
      .select({ id: movements.id })
      .from(movements)
      .where(and(
        eq(movements.id, id),
        or(isNull(movements.userId), eq(movements.userId, userId)),
      ));
    if (!movement) return false;

    await db
      .insert(userMovementOrders)
      .values({ userId, movementId: id, order })
      .onConflictDoUpdate({
        target: [userMovementOrders.userId, userMovementOrders.movementId],
        set: { order },
      });
    return true;
  }

  async seedMovements(): Promise<void> {
    await db.transaction(async (tx) => {
      const combinedRows = await tx
        .select({ id: movements.id, name: movements.name })
        .from(movements)
        .where(and(isNull(movements.userId), or(
          eq(movements.name, "Ai Hanmi - Shomen-uchi Ikkyo (omote/ura)"),
          eq(movements.name, "Ai Hanmi - Shomen-uchi Irimi-nage (omote/ura)"),
          eq(movements.name, "Gyaku Hanmi - Katatedori Shiho-nage (omote/ura)"),
          eq(movements.name, "Gyaku Hanmi - Ryotedori Tenchi-nage (omote/ura)"),
        )));
      const globalRows = await tx
        .select({ name: movements.name })
        .from(movements)
        .where(isNull(movements.userId));
      const globalNames = new Set(globalRows.map(({ name }) => name));

      for (const movement of combinedRows) {
        const baseName = movement.name.replace(/\s+\(omote\/ura\)$/i, "");
        const omoteName = `${baseName} (omote)`;
        const uraName = `${baseName} (ura)`;

        if (!globalNames.has(omoteName)) {
          await tx
            .update(movements)
            .set({ name: omoteName })
            .where(and(eq(movements.id, movement.id), isNull(movements.userId)));
          globalNames.delete(movement.name);
          globalNames.add(omoteName);
        } else if (!globalNames.has(uraName)) {
          await tx
            .update(movements)
            .set({ name: uraName })
            .where(and(eq(movements.id, movement.id), isNull(movements.userId)));
          globalNames.delete(movement.name);
          globalNames.add(uraName);
        } else {
          await tx
            .delete(movements)
            .where(and(eq(movements.id, movement.id), isNull(movements.userId)));
          globalNames.delete(movement.name);
        }
      }
    });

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
        name: "Ai Hanmi - Shomen-uchi Ikkyo (omote)",
        description: null,
        category: "imobilização",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Ai Hanmi - Shomen-uchi Ikkyo (ura)",
        description: null,
        category: "imobilização",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Ai Hanmi - Shomen-uchi Irimi-nage (omote)",
        description: null,
        category: "projeção",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Ai Hanmi - Shomen-uchi Irimi-nage (ura)",
        description: null,
        category: "projeção",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Gyaku Hanmi - Katatedori Shiho-nage (omote)",
        description: null,
        category: "projeção",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Gyaku Hanmi - Katatedori Shiho-nage (ura)",
        description: null,
        category: "projeção",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Gyaku Hanmi - Ryotedori Tenchi-nage (omote)",
        description: null,
        category: "projeção",
        videoUrl: null,
        userId: null,
        beltLevel: yellowBelt,
      },
      {
        name: "Gyaku Hanmi - Ryotedori Tenchi-nage (ura)",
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

    const matchingUsers = await db
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(sql`lower(${users.email}) = ${VERONICA_EMAIL}`);
    const targetUser = matchingUsers.find(user => user.email === VERONICA_EMAIL)
      ?? (matchingUsers.length === 1 ? matchingUsers[0] : undefined);

    if (!targetUser) {
      console.error(`Unable to seed private movements: no unambiguous account found for ${VERONICA_EMAIL}`);
      return;
    }

    await db.transaction(async tx => {
      const existingUserRows = await tx
        .select({ name: movements.name, beltLevel: movements.beltLevel })
        .from(movements)
        .where(eq(movements.userId, targetUser.id));
      const existingUserMovements = new Set(
        existingUserRows.map(({ name, beltLevel }) => `${beltLevel}\0${name}`),
      );
      const legacyMovementNames: [string, string][] = [
        [
          "Ai Hanmi - Yokomen-uchi Irimi-nage (3 formas)",
          "Ai Hanmi - Yokomen-uchi Irimi-nage - 1ª forma",
        ],
        [
          "Ai Hanmi - Yokomen-uchi Kote-gaeshi (3 formas)",
          "Ai Hanmi - Yokomen-uchi Kote-gaeshi - 1ª forma",
        ],
        [
          "Gyaku Hanmi - Morotedori Irimi-nage (2 formas)",
          "Gyaku Hanmi - Morotedori Irimi-nage - 1ª forma",
        ],
        [
          "Katatedori Kaiten-nage (uchi e soto mawari)",
          "Katatedori Kaiten-nage (uchi mawari)",
        ],
      ];
      for (const [oldName, newName] of legacyMovementNames) {
        const beltLevel = "Faixa verde (3º kyu)";
        const oldKey = `${beltLevel}\0${oldName}`;
        const newKey = `${beltLevel}\0${newName}`;
        if (existingUserMovements.has(oldKey) && !existingUserMovements.has(newKey)) {
          await tx
            .update(movements)
            .set({ name: newName })
            .where(and(
              eq(movements.userId, targetUser.id),
              eq(movements.name, oldName),
              eq(movements.beltLevel, beltLevel),
            ));
          existingUserMovements.delete(oldKey);
          existingUserMovements.add(newKey);
        }
      }
      const userSeeds = VERONICA_MOVEMENT_SEEDS
        .filter(seed => !existingUserMovements.has(`${seed.beltLevel}\0${seed.name}`))
        .map(seed => ({ ...seed, userId: targetUser.id }));

      if (userSeeds.length > 0) {
        await tx.insert(movements).values(userSeeds);
      }
    });
  }
}

export const storage = new DatabaseStorage();
