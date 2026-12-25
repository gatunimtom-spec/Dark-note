import type { Store } from "@netlify/blobs";
import { describe, expect, it } from "vitest";
import { NetlifyTextStore } from "./netlifyTextStore";

describe("NetlifyTextStore", () => {
  it("persists entries by slug and never overwrites a collision", async () => {
    const blobs = new Map<string, unknown>();
    const fakeStore = {
      get: async (key: string) => blobs.get(key) ?? null,
      setJSON: async (
        key: string,
        value: unknown,
        options?: { onlyIfNew?: boolean }
      ) => {
        if (options?.onlyIfNew && blobs.has(key)) return { modified: false };
        blobs.set(key, value);
        return { modified: true };
      },
      list: async ({ prefix }: { prefix?: string } = {}) => ({
        blobs: [...blobs.keys()]
          .filter(key => key.startsWith(prefix ?? ""))
          .map(key => ({ etag: "test-etag", key })),
      }),
      delete: async (key: string) => {
        blobs.delete(key);
      },
    } as unknown as Store;
    const repository = new NetlifyTextStore(fakeStore);

    const created = await repository.insertText({
      slug: "nota-permanente",
      title: "Minha nota",
      content: "Conteúdo inicial",
    });
    expect(created?.slug).toBe("nota-permanente");
    expect(
      await repository.insertText({
        slug: "nota-permanente",
        title: "Sobrescrita",
        content: "Não pode substituir",
      })
    ).toBeNull();
    expect((await repository.getTextBySlug("nota-permanente"))?.content).toBe(
      "Conteúdo inicial"
    );

    const updated = await repository.updateText("nota-permanente", {
      title: "Atualizada",
      content: "Conteúdo editado",
    });
    expect(updated).toMatchObject({
      slug: "nota-permanente",
      title: "Atualizada",
      content: "Conteúdo editado",
    });
    expect(await repository.listTexts()).toHaveLength(1);

    expect(await repository.deleteText("nota-permanente")).toBe(true);
    expect(await repository.getTextBySlug("nota-permanente")).toBeNull();
  });
});
