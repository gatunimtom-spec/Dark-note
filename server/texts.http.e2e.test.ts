import { readFile } from "node:fs/promises";
import { createTRPCProxyClient, httpBatchLink } from "@trpc/client";
import { nanoid } from "nanoid";
import superjson from "superjson";
import { describe, expect, it } from "vitest";
import type { AppRouter } from "./routers";

const enabled =
  process.env.MANUS_WEBDEV_TEST_ACTIVE === "1" &&
  Boolean(process.env.MANUS_WEBDEV_TEST_BASE_URL) &&
  Boolean(process.env.MANUS_E2E_ADMIN_TOKEN_FILE) &&
  Boolean(process.env.MANUS_E2E_USER_TOKEN_FILE);
const isolatedHttpDescribe = enabled ? describe : describe.skip;

async function readToken(role: "ADMIN" | "USER"): Promise<string> {
  const file = process.env[`MANUS_E2E_${role}_TOKEN_FILE`];
  if (!file) throw new Error(`Missing isolated ${role} token`);
  return (await readFile(file, "utf8")).trim();
}

function client(baseUrl: string, token?: string) {
  return createTRPCProxyClient<AppRouter>({
    links: [
      httpBatchLink({
        url: `${baseUrl}/api/trpc`,
        transformer: superjson,
        headers: () => (token ? { Authorization: `Bearer ${token}` } : {}),
      }),
    ],
  });
}

isolatedHttpDescribe(
  "full-stack public text workflow (isolated HTTP + MySQL)",
  () => {
    it("publishes, serves by permanent link, restricts admin operations, updates, and deletes", async () => {
      const baseUrl = process.env.MANUS_WEBDEV_TEST_BASE_URL!;
      const admin = client(baseUrl, await readToken("ADMIN"));
      const ordinaryUser = client(baseUrl, await readToken("USER"));
      const visitor = client(baseUrl);
      const slug = `http-${nanoid(12).toLowerCase()}`;
      let created = false;

      try {
        const manifestResponse = await fetch(`${baseUrl}/manus-routes.json`);
        expect(manifestResponse.status).toBe(200);
        const manifest = (await manifestResponse.json()) as {
          routes: Array<{ path: string }>;
        };
        expect(manifest.routes.map(route => route.path)).toEqual([
          "/",
          "/n/:slug",
          "/admin",
        ]);

        const record = await visitor.texts.create.mutate({
          title: "HTTP de teste",
          content: "Linha um\nLinha dois com acentuação.",
          slug,
        });
        created = true;
        expect(record.slug).toBe(slug);

        const reader = await visitor.texts.getBySlug.query({ slug });
        expect(reader?.content).toBe("Linha um\nLinha dois com acentuação.");

        const rows = await admin.texts.admin.list.query({ search: slug });
        expect(rows.some(item => item.slug === slug)).toBe(true);
        await expect(
          ordinaryUser.texts.admin.list.query({ search: slug })
        ).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });

        const updated = await admin.texts.admin.update.mutate({
          slug,
          title: "Revisado no painel",
          content: "Conteúdo atualizado sem trocar o link.",
        });
        expect(updated.slug).toBe(slug);
        expect((await visitor.texts.getBySlug.query({ slug }))?.content).toBe(
          "Conteúdo atualizado sem trocar o link."
        );

        await admin.texts.admin.delete.mutate({ slug });
        created = false;
        expect(await visitor.texts.getBySlug.query({ slug })).toBeNull();
      } finally {
        if (created)
          await admin.texts.admin.delete
            .mutate({ slug })
            .catch(() => undefined);
      }
    });
  }
);
