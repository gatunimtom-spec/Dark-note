import { describe, expect, it } from "vitest";

const enabled =
  process.env.MANUS_WEBDEV_TEST_ACTIVE === "1" &&
  Boolean(process.env.MANUS_WEBDEV_TEST_BASE_URL);
const isolatedHttpDescribe = enabled ? describe : describe.skip;
const testPassword = "senha-de-teste-nao-reutilizar";

async function jsonRequest(
  baseUrl: string,
  path: string,
  options: RequestInit = {}
) {
  const origin = new URL(baseUrl).origin;
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      Origin: origin,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  return { response, body: await response.json() };
}

isolatedHttpDescribe(
  "full-stack REST workflow (isolated Express + MySQL)",
  () => {
    it("publishes, reads, protects, edits and deletes through the actual HTTP server", async () => {
      const baseUrl = process.env.MANUS_WEBDEV_TEST_BASE_URL!;
      const slug = `rest-${Math.random().toString(36).slice(2, 10)}`;
      let cookie = "";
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

        const createdResponse = await jsonRequest(baseUrl, "/api/texts", {
          method: "POST",
          body: JSON.stringify({
            title: "Nota HTTP",
            content: "Primeira linha\nTexto com acentuação.",
            slug,
          }),
        });
        expect(createdResponse.response.status).toBe(201);
        expect(createdResponse.body.slug).toBe(slug);
        created = true;

        const publicRead = await jsonRequest(baseUrl, `/api/texts/${slug}`);
        expect(publicRead.body.content).toBe(
          "Primeira linha\nTexto com acentuação."
        );
        const hiddenList = await jsonRequest(baseUrl, "/api/admin/texts");
        expect(hiddenList.response.status).toBe(401);

        const login = await jsonRequest(baseUrl, "/api/admin/login", {
          method: "POST",
          body: JSON.stringify({ password: testPassword }),
        });
        expect(login.response.status).toBe(200);
        cookie =
          login.response.headers.get("set-cookie")?.split(";", 1)[0] ?? "";
        expect(cookie).toContain("darknote_admin=");

        const listing = await jsonRequest(
          baseUrl,
          `/api/admin/texts?q=${slug}`,
          {
            headers: { Cookie: cookie },
          }
        );
        expect(listing.response.status).toBe(200);
        expect(listing.body).toHaveLength(1);

        const update = await jsonRequest(baseUrl, `/api/admin/texts/${slug}`, {
          method: "PUT",
          headers: { Cookie: cookie },
          body: JSON.stringify({
            title: "Nota revisada",
            content: "Texto atualizado.",
          }),
        });
        expect(update.response.status).toBe(200);
        expect(update.body.slug).toBe(slug);
        expect(
          (await jsonRequest(baseUrl, `/api/texts/${slug}`)).body.content
        ).toBe("Texto atualizado.");

        const deletion = await jsonRequest(
          baseUrl,
          `/api/admin/texts/${slug}`,
          {
            method: "DELETE",
            headers: { Cookie: cookie },
          }
        );
        expect(deletion.response.status).toBe(200);
        created = false;
        expect(
          (await jsonRequest(baseUrl, `/api/texts/${slug}`)).body
        ).toBeNull();
      } finally {
        if (created && cookie) {
          await fetch(`${baseUrl}/api/admin/texts/${slug}`, {
            method: "DELETE",
            headers: { Cookie: cookie, Origin: new URL(baseUrl).origin },
          }).catch(() => undefined);
        }
      }
    });
  }
);
