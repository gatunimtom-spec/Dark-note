import { desc, eq, like, or } from "drizzle-orm";
import {
  texts,
  type InsertTextRecord,
  type TextRecord,
} from "../drizzle/schema";
import { getDb } from "./db";

function isDuplicateSlug(error: unknown): boolean {
  let current: unknown = error;
  for (
    let depth = 0;
    depth < 4 && current && typeof current === "object";
    depth++
  ) {
    const candidate = current as {
      code?: unknown;
      errno?: unknown;
      cause?: unknown;
    };
    if (candidate.code === "ER_DUP_ENTRY" || candidate.errno === 1062)
      return true;
    current = candidate.cause;
  }
  return false;
}

export async function getTextBySlug(slug: string): Promise<TextRecord | null> {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const result = await db
    .select()
    .from(texts)
    .where(eq(texts.slug, slug))
    .limit(1);
  return result[0] ?? null;
}

export async function insertText(
  record: InsertTextRecord
): Promise<TextRecord | null> {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  try {
    await db.insert(texts).values(record);
  } catch (error) {
    if (isDuplicateSlug(error)) return null;
    throw error;
  }
  return getTextBySlug(record.slug);
}

export async function listTexts(search?: string): Promise<TextRecord[]> {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const term = search?.trim();
  if (!term) return db.select().from(texts).orderBy(desc(texts.createdAt));

  const pattern = `%${term}%`;
  return db
    .select()
    .from(texts)
    .where(
      or(
        like(texts.title, pattern),
        like(texts.slug, pattern),
        like(texts.content, pattern)
      )
    )
    .orderBy(desc(texts.createdAt));
}

export async function updateText(
  slug: string,
  update: Pick<InsertTextRecord, "title" | "content">
): Promise<TextRecord | null> {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db
    .update(texts)
    .set({ ...update, updatedAt: new Date() })
    .where(eq(texts.slug, slug));
  return getTextBySlug(slug);
}

export async function deleteText(slug: string): Promise<boolean> {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const existing = await getTextBySlug(slug);
  if (!existing) return false;
  await db.delete(texts).where(eq(texts.slug, slug));
  return true;
}
