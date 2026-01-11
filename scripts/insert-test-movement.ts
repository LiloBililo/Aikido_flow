
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { movements } from '../shared/schema';
import "dotenv/config";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set in .env file");
}

const client = postgres(process.env.DATABASE_URL);
const db = drizzle(client);

async function main() {
  console.log("Inserting test movement...");
  try {
    const result = await db.insert(movements).values({
      name: 'Ikkyo',
      description: 'First principle',
      category: 'fundacional',
    }).returning();
    console.log("Insert successful:", result);
  } catch (error) {
    console.error("Error inserting movement:", error);
  } finally {
    await client.end();
  }
}

main();
