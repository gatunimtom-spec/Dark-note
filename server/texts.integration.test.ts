import { afterEach, describe, expect, it } from "vitest";
import { nanoid } from "nanoid";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import type { AuthenticatedUser } from "./_core/sdk";
import { deleteText } from "./textsDb";

const isolatedDescribe =
  process.env.MANUS_WEBDEV_TEST_ACTIVE === "1" ? describe : describe.skip;

function caller(role: "admin" | "user" | null) {
  const now = new Date();
  const user = role
    ? ({
        id: 1,
        openId: `isolated-${role}`,
        name: "Test User",
        email: null,
        loginMethod: "test",
        teamRole: null,
        role,
        createdAt: now,
        updatedAt: now,
        lastSignedIn: now,
      } as AuthenticatedUser)
    : null;
  return appRouter.createCaller({
    req: {} as TrpcContext["req"],
    res: {} as TrpcContext["res"],
    user,
  });
}

isolatedDescribe("persistent text procedures (isolated MySQL only)", () => {
  const createdSlugs = new Set<string>();
  const visitor = caller(null);
  const owner = caller("admin");
  const signedInNonAdmin = caller("user");

  afterEach(async () => {
    await Promise.all([...createdSlugs].map(slug => deleteText(slug)));
    createdSlugs.clear();
  });

  it("stores a public text at its own stable link and lets only admin edit/delete it", async () => {
    const requestedSlug = `teste-${nanoid(12).toLowerCase()}`;
    createdSlugs.add(requestedSlug);

    const created = await visitor.texts.create({
      title: "Rascunho de teste",
      content: "Primeira linha\nsegunda linha com ação.",
      slug: requestedSlug,
    });
    expect(created.slug).toBe(requestedSlug);
    expect(
      (await visitor.texts.getBySlug({ slug: requestedSlug }))?.content
    ).toContain("segunda linha");

    const visibleToOwner = await owner.texts.admin.list({
      search: requestedSlug,
    });
    expect(visibleToOwner.some(item => item.slug === requestedSlug)).toBe(true);

    await expect(
      signedInNonAdmin.texts.admin.list({ search: requestedSlug })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      signedInNonAdmin.texts.admin.update({
        slug: requestedSlug,
        title: "Tentativa",
        content: "Não permitido",
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const updated = await owner.texts.admin.update({
      slug: requestedSlug,
      title: "Texto revisado",
      content: "Versão editada pelo painel.",
    });
    expect(updated.slug).toBe(requestedSlug);
    expect(updated.title).toBe("Texto revisado");
    expect(
      (await visitor.texts.getBySlug({ slug: requestedSlug }))?.content
    ).toBe("Versão editada pelo painel.");

    expect(await owner.texts.admin.delete({ slug: requestedSlug })).toEqual({
      success: true,
    });
    createdSlugs.delete(requestedSlug);
    expect(await visitor.texts.getBySlug({ slug: requestedSlug })).toBeNull();
  });

  it("rejects a duplicate custom URL instead of overwriting the existing text", async () => {
    const slug = `unico-${nanoid(12).toLowerCase()}`;
    createdSlugs.add(slug);
    await visitor.texts.create({
      title: "Original",
      content: "Não substituir",
      slug,
    });

    await expect(
      visitor.texts.create({ title: "Outro", content: "Segundo", slug })
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect((await visitor.texts.getBySlug({ slug }))?.content).toBe(
      "Não substituir"
    );
  });
});
