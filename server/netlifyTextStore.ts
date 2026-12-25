import { getStore, type Store } from "@netlify/blobs";
import type { TextRecordDto } from "@shared/texts";
import type { TextRepository } from "./textApi";

const STORE_NAME = "darknote-texts-v1";
const KEY_PREFIX = "texts/";

type StoredText = Omit<TextRecordDto, "id" | "createdAt" | "updatedAt"> & {
  id: string;
  createdAt: string;
  updatedAt: string;
};

export class NetlifyTextStore implements TextRepository {
  private readonly store: Store;

  constructor(store = getStore({ name: STORE_NAME, consistency: "strong" })) {
    this.store = store;
  }

  private key(slug: string) {
    return `${KEY_PREFIX}${slug}`;
  }

  async getTextBySlug(slug: string): Promise<TextRecordDto | null> {
    const value = await this.store.get(this.key(slug), {
      type: "json",
      consistency: "strong",
    });
    return (value as StoredText | null) ?? null;
  }

  async insertText(
    record: Pick<TextRecordDto, "slug" | "title" | "content">
  ): Promise<TextRecordDto | null> {
    const now = new Date().toISOString();
    const value: StoredText = {
      ...record,
      id: record.slug,
      createdAt: now,
      updatedAt: now,
    };
    const result = await this.store.setJSON(this.key(record.slug), value, {
      onlyIfNew: true,
    });
    return result.modified ? value : null;
  }

  async listTexts(): Promise<TextRecordDto[]> {
    const { blobs } = await this.store.list({ prefix: KEY_PREFIX });
    const records = await Promise.all(
      blobs.map(blob => this.getTextBySlug(blob.key.slice(KEY_PREFIX.length)))
    );
    return records
      .filter((record): record is TextRecordDto => Boolean(record))
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }

  async updateText(
    slug: string,
    update: Pick<TextRecordDto, "title" | "content">
  ): Promise<TextRecordDto | null> {
    const existing = await this.getTextBySlug(slug);
    if (!existing) return null;
    const updated: StoredText = {
      ...existing,
      ...update,
      id: slug,
      slug,
      createdAt: new Date(existing.createdAt).toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await this.store.setJSON(this.key(slug), updated);
    return updated;
  }

  async deleteText(slug: string): Promise<boolean> {
    const existing = await this.getTextBySlug(slug);
    if (!existing) return false;
    await this.store.delete(this.key(slug));
    return true;
  }
}
