import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { nanoid } from "nanoid";
import { z } from "zod";
import type { TextRecordDto } from "@shared/texts";
import {
  generatedSlug,
  MAX_SLUG_LENGTH,
  MAX_TEXT_CHARS,
  MAX_TITLE_LENGTH,
  normalizeSlug,
  titleFromContent,
} from "./textUtils";

export interface TextRepository {
  getTextBySlug(slug: string): Promise<TextRecordDto | null>;
  insertText(
    record: Pick<TextRecordDto, "slug" | "title" | "content">
  ): Promise<TextRecordDto | null>;
  listTexts(): Promise<TextRecordDto[]>;
  updateText(
    slug: string,
    update: Pick<TextRecordDto, "title" | "content">
  ): Promise<TextRecordDto | null>;
  deleteText(slug: string): Promise<boolean>;
}

type RequestData = {
  method: string;
  url: string;
  cookie: string;
  origin: string | null;
  body?: unknown;
};

export type ApiResult = {
  status: number;
  body: unknown;
  setCookie?: string;
};

type RuntimeEnv = NodeJS.ProcessEnv;

const SESSION_COOKIE = "darknote_admin";
const SESSION_TTL_SECONDS = 8 * 60 * 60;
const contentSchema = z
  .string()
  .max(MAX_TEXT_CHARS * 2)
  .refine(
    value => [...value].length <= MAX_TEXT_CHARS,
    `O limite é ${MAX_TEXT_CHARS.toLocaleString("pt-BR")} caracteres.`
  )
  .refine(value => value.trim().length > 0, "O texto não pode estar vazio.");
const titleSchema = z.string().trim().max(MAX_TITLE_LENGTH).optional();
const slugInputSchema = z.string().trim().max(MAX_SLUG_LENGTH).optional();
const createSchema = z.object({
  title: titleSchema,
  content: contentSchema,
  slug: slugInputSchema,
});
const updateSchema = z.object({
  title: titleSchema,
  content: contentSchema,
});
const loginSchema = z.object({
  password: z.string().min(1).max(256),
});

function jsonError(status: number, error: string): ApiResult {
  return { status, body: { error } };
}

function isAdminConfigured(env: RuntimeEnv) {
  return (
    (env.DARKNOTE_ADMIN_PASSWORD?.length ?? 0) >= 16 &&
    Buffer.byteLength(env.DARKNOTE_SESSION_SECRET ?? "", "utf8") >= 32
  );
}

function cookieValue(cookieHeader: string, name: string) {
  for (const item of cookieHeader.split(";")) {
    const separator = item.indexOf("=");
    if (separator < 0) continue;
    if (item.slice(0, separator).trim() !== name) continue;
    try {
      return decodeURIComponent(item.slice(separator + 1).trim());
    } catch {
      return "";
    }
  }
  return "";
}

function sessionSignature(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

function isAdminSession(cookieHeader: string, env: RuntimeEnv) {
  const secret = env.DARKNOTE_SESSION_SECRET;
  if (!secret) return false;
  const token = cookieValue(cookieHeader, SESSION_COOKIE);
  const [expiresRaw, nonce, signature, extra] = token.split(".");
  if (!expiresRaw || !nonce || !signature || extra) return false;
  const expires = Number(expiresRaw);
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isSafeInteger(expires) || expires <= now) return false;
  const payload = `${expiresRaw}.${nonce}`;
  const expected = Buffer.from(sessionSignature(payload, secret), "base64url");
  const supplied = Buffer.from(signature, "base64url");
  return (
    supplied.length === expected.length && timingSafeEqual(supplied, expected)
  );
}

function createAdminCookie(url: URL, env: RuntimeEnv) {
  const expires = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = `${expires}.${nanoid(24)}`;
  const signature = sessionSignature(payload, env.DARKNOTE_SESSION_SECRET!);
  const secure = url.protocol === "https:" || env.NODE_ENV === "production";
  return `${SESSION_COOKIE}=${encodeURIComponent(`${payload}.${signature}`)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}${secure ? "; Secure" : ""}`;
}

function clearAdminCookie(url: URL, env: RuntimeEnv) {
  const secure = url.protocol === "https:" || env.NODE_ENV === "production";
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT${secure ? "; Secure" : ""}`;
}

function passwordMatches(provided: string, expected: string) {
  const left = createHash("sha256").update(provided, "utf8").digest();
  const right = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(left, right);
}

function parseBody<T>(schema: z.ZodType<T>, body: unknown): T | null {
  const parsed = schema.safeParse(body);
  return parsed.success ? parsed.data : null;
}

function safeDecode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return "";
  }
}

export async function handleDarknoteApi(
  request: RequestData,
  store: TextRepository,
  env: RuntimeEnv = process.env
): Promise<ApiResult> {
  let url: URL;
  try {
    url = new URL(request.url);
  } catch {
    return jsonError(400, "Endereço de solicitação inválido.");
  }

  if (
    request.origin &&
    request.origin !== url.origin &&
    request.method !== "GET" &&
    request.method !== "HEAD"
  ) {
    return jsonError(403, "Origem da solicitação não permitida.");
  }

  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = request.method.toUpperCase();

  if (path === "/api/admin/session" && method === "GET") {
    const configured = isAdminConfigured(env);
    return {
      status: 200,
      body: {
        configured,
        authenticated: configured && isAdminSession(request.cookie, env),
      },
    };
  }

  if (path === "/api/admin/login" && method === "POST") {
    if (!isAdminConfigured(env))
      return jsonError(503, "O painel ainda não foi configurado neste deploy.");
    const input = parseBody(loginSchema, request.body);
    if (!input) return jsonError(400, "Informe a senha administrativa.");
    if (!passwordMatches(input.password, env.DARKNOTE_ADMIN_PASSWORD!))
      return jsonError(401, "Senha incorreta.");
    return {
      status: 200,
      body: { success: true },
      setCookie: createAdminCookie(url, env),
    };
  }

  if (path === "/api/admin/logout" && method === "POST") {
    return {
      status: 200,
      body: { success: true },
      setCookie: clearAdminCookie(url, env),
    };
  }

  if (path === "/api/texts" && method === "POST") {
    const input = parseBody(createSchema, request.body);
    if (!input)
      return jsonError(400, "Confira o título, endereço e conteúdo do texto.");
    const title = titleFromContent(input.title, input.content);
    const requestedSlug = input.slug?.trim();

    if (requestedSlug) {
      const slug = normalizeSlug(requestedSlug);
      if (!slug)
        return jsonError(400, "O endereço precisa conter letras ou números.");
      const record = await store.insertText({
        slug,
        title,
        content: input.content,
      });
      if (!record)
        return jsonError(409, "Esse endereço já está em uso. Escolha outro.");
      return { status: 201, body: record };
    }

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const slug = generatedSlug(title, nanoid(10));
      const record = await store.insertText({
        slug,
        title,
        content: input.content,
      });
      if (record) return { status: 201, body: record };
    }
    return jsonError(
      503,
      "Não foi possível gerar um endereço único. Tente novamente."
    );
  }

  const publicTextMatch = path.match(/^\/api\/texts\/([^/]+)$/);
  if (publicTextMatch && method === "GET") {
    const slug = safeDecode(publicTextMatch[1]);
    if (!slug || slug.length > MAX_SLUG_LENGTH)
      return { status: 200, body: null };
    return { status: 200, body: await store.getTextBySlug(slug) };
  }

  const adminTextsPath = path === "/api/admin/texts";
  const adminTextMatch = path.match(/^\/api\/admin\/texts\/([^/]+)$/);
  if (adminTextsPath || adminTextMatch) {
    if (!isAdminConfigured(env))
      return jsonError(503, "O painel ainda não foi configurado neste deploy.");
    if (!isAdminSession(request.cookie, env))
      return jsonError(401, "Entre com a senha administrativa para continuar.");

    if (adminTextsPath && method === "GET") {
      const search = (url.searchParams.get("q") ?? "").trim();
      if (search.length > MAX_TITLE_LENGTH)
        return jsonError(400, "A busca é longa demais.");
      const normalizedSearch = search.toLocaleLowerCase("pt-BR");
      const allRecords = await store.listTexts();
      const records = normalizedSearch
        ? allRecords.filter(record =>
            `${record.title}\n${record.slug}\n${record.content}`
              .toLocaleLowerCase("pt-BR")
              .includes(normalizedSearch)
          )
        : allRecords;
      return { status: 200, body: records };
    }

    if (adminTextMatch) {
      const slug = safeDecode(adminTextMatch[1]);
      if (!slug || slug.length > MAX_SLUG_LENGTH)
        return jsonError(400, "Endereço inválido.");
      if (method === "PUT") {
        const input = parseBody(updateSchema, request.body);
        if (!input)
          return jsonError(400, "Confira o título e o conteúdo do texto.");
        const existing = await store.getTextBySlug(slug);
        if (!existing) return jsonError(404, "Este texto não existe mais.");
        const record = await store.updateText(slug, {
          title: titleFromContent(input.title, input.content),
          content: input.content,
        });
        return record
          ? { status: 200, body: record }
          : jsonError(404, "Este texto não existe mais.");
      }
      if (method === "DELETE") {
        const deleted = await store.deleteText(slug);
        return deleted
          ? { status: 200, body: { success: true } }
          : jsonError(404, "Este texto já foi removido.");
      }
    }
  }

  return jsonError(404, "Endpoint não encontrado.");
}
