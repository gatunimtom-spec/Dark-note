import { describe, expect, it } from "vitest";
import { handleDarknoteApi, type TextRepository } from "./textApi";
import type { TextRecordDto } from "@shared/texts";

class MemoryTextStore implements TextRepository {
  private readonly records = new Map<string, TextRecordDto>();

  async getTextBySlug(slug: string) {
    return this.records.get(slug) ?? null;
  }

  async insertText(record: Pick<TextRecordDto, "slug" | "title" | "content">) {
    if (this.records.has(record.slug)) return null;
    const now = new Date().toISOString();
    const value: TextRecordDto = {
      ...record,
      id: record.slug,
      createdAt: now,
      updatedAt: now,
    };
    this.records.set(record.slug, value);
    return value;
  }

  async listTexts() {
    return [...this.records.values()];
  }

  async updateText(
    slug: string,
    update: Pick<TextRecordDto, "title" | "content">
  ) {
    const existing = this.records.get(slug);
    if (!existing) return null;
    const value = {
      ...existing,
      ...update,
      updatedAt: new Date().toISOString(),
    };
    this.records.set(slug, value);
    return value;
  }

  async deleteText(slug: string) {
    return this.records.delete(slug);
  }
}

const env = {
  DARKNOTE_ADMIN_PASSWORD: "um-segredo-forte-so-para-teste",
  DARKNOTE_SESSION_SECRET: "s".repeat(48),
  NODE_ENV: "production",
};
const baseUrl = "https://darknote.example";

describe("Darknote HTTP API", () => {
  it("creates and reads a permanent public link without exposing a public listing", async () => {
    const store = new MemoryTextStore();
    const create = await handleDarknoteApi(
      {
        method: "POST",
        url: `${baseUrl}/api/texts`,
        cookie: "",
        origin: baseUrl,
        body: {
          title: "Minha nota",
          content: "Primeira linha\nTexto preservado.",
          slug: "minha-nota",
        },
      },
      store,
      env
    );

    expect(create.status).toBe(201);
    expect(create.body).toMatchObject({
      slug: "minha-nota",
      title: "Minha nota",
    });

    const read = await handleDarknoteApi(
      {
        method: "GET",
        url: `${baseUrl}/api/texts/minha-nota`,
        cookie: "",
        origin: null,
      },
      store,
      env
    );
    expect(read.body).toMatchObject({
      slug: "minha-nota",
      content: "Primeira linha\nTexto preservado.",
    });

    const collision = await handleDarknoteApi(
      {
        method: "POST",
        url: `${baseUrl}/api/texts`,
        cookie: "",
        origin: baseUrl,
        body: { title: "Outra", content: "Conteúdo", slug: "minha-nota" },
      },
      store,
      env
    );
    expect(collision.status).toBe(409);

    const hiddenList = await handleDarknoteApi(
      {
        method: "GET",
        url: `${baseUrl}/api/admin/texts`,
        cookie: "",
        origin: null,
      },
      store,
      env
    );
    expect(hiddenList.status).toBe(401);
    expect(JSON.stringify(hiddenList.body)).not.toContain("minha-nota");
  });

  it("requires the secret password, signs an HttpOnly session, and preserves the slug through edits", async () => {
    const store = new MemoryTextStore();
    await store.insertText({
      slug: "revisao",
      title: "Antes",
      content: "Texto original",
    });

    const badLogin = await handleDarknoteApi(
      {
        method: "POST",
        url: `${baseUrl}/api/admin/login`,
        cookie: "",
        origin: baseUrl,
        body: { password: "errada" },
      },
      store,
      env
    );
    expect(badLogin.status).toBe(401);

    const login = await handleDarknoteApi(
      {
        method: "POST",
        url: `${baseUrl}/api/admin/login`,
        cookie: "",
        origin: baseUrl,
        body: { password: env.DARKNOTE_ADMIN_PASSWORD },
      },
      store,
      env
    );
    expect(login.status).toBe(200);
    expect(login.setCookie).toMatch(/HttpOnly/);
    expect(login.setCookie).toMatch(/Secure/);
    expect(login.setCookie).toMatch(/SameSite=Lax/);
    const cookie = login.setCookie!.split(";", 1)[0];

    const listing = await handleDarknoteApi(
      {
        method: "GET",
        url: `${baseUrl}/api/admin/texts?q=original`,
        cookie,
        origin: null,
      },
      store,
      env
    );
    expect(listing.status).toBe(200);
    expect(listing.body).toHaveLength(1);

    const update = await handleDarknoteApi(
      {
        method: "PUT",
        url: `${baseUrl}/api/admin/texts/revisao`,
        cookie,
        origin: baseUrl,
        body: { title: "Depois", content: "Conteúdo novo" },
      },
      store,
      env
    );
    expect(update.status).toBe(200);
    expect(update.body).toMatchObject({
      slug: "revisao",
      title: "Depois",
      content: "Conteúdo novo",
    });

    const deletion = await handleDarknoteApi(
      {
        method: "DELETE",
        url: `${baseUrl}/api/admin/texts/revisao`,
        cookie,
        origin: baseUrl,
      },
      store,
      env
    );
    expect(deletion.status).toBe(200);
    expect(await store.getTextBySlug("revisao")).toBeNull();
  });

  it("rejects cross-origin writes and reports missing deployment secrets clearly", async () => {
    const store = new MemoryTextStore();
    const crossOrigin = await handleDarknoteApi(
      {
        method: "POST",
        url: `${baseUrl}/api/texts`,
        cookie: "",
        origin: "https://attacker.example",
        body: { content: "Não deve ser gravado", slug: "fora-da-origem" },
      },
      store,
      env
    );
    expect(crossOrigin.status).toBe(403);
    expect(await store.getTextBySlug("fora-da-origem")).toBeNull();

    const session = await handleDarknoteApi(
      {
        method: "GET",
        url: `${baseUrl}/api/admin/session`,
        cookie: "",
        origin: null,
      },
      store,
      {}
    );
    expect(session.body).toEqual({ configured: false, authenticated: false });
  });
});
