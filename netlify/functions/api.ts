import { NetlifyTextStore } from "../../server/netlifyTextStore";
import { handleDarknoteApi } from "../../server/textApi";

export const config = {
  path: ["/api", "/api/*"],
  preferStatic: true,
};

export default async function api(request: Request) {
  let body: unknown;
  if (request.body && request.method !== "GET" && request.method !== "HEAD") {
    try {
      body = await request.json();
    } catch {
      return json({ error: "Envie os dados em formato JSON válido." }, 400);
    }
  }

  try {
    const result = await handleDarknoteApi(
      {
        method: request.method,
        url: request.url,
        cookie: request.headers.get("cookie") ?? "",
        origin: request.headers.get("origin"),
        body,
      },
      new NetlifyTextStore(),
      process.env
    );

    return json(result.body, result.status, result.setCookie);
  } catch {
    return json({ error: "Não foi possível concluir a solicitação." }, 500);
  }
}

function json(body: unknown, status = 200, setCookie?: string) {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
  });
  if (setCookie) headers.set("Set-Cookie", setCookie);
  return new Response(JSON.stringify(body), { status, headers });
}
