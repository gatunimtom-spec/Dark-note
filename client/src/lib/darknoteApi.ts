import type { TextRecordDto } from "@shared/texts";

export type TextDraft = {
  title?: string;
  content: string;
  slug?: string;
};

export type AdminSession = {
  configured: boolean;
  authenticated: boolean;
};

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...options,
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const result = (await response.json().catch(() => null)) as
    | { error?: string }
    | T
    | null;
  if (!response.ok) {
    const message =
      result && typeof result === "object" && "error" in result
        ? result.error
        : undefined;
    throw new Error(message || `A solicitação falhou (${response.status}).`);
  }
  return result as T;
}

function jsonBody(value: unknown) {
  return JSON.stringify(value);
}

export const darknoteApi = {
  createText(input: TextDraft) {
    return request<TextRecordDto>("/api/texts", {
      method: "POST",
      body: jsonBody(input),
    });
  },
  getText(slug: string) {
    return request<TextRecordDto | null>(
      `/api/texts/${encodeURIComponent(slug)}`
    );
  },
  getAdminSession() {
    return request<AdminSession>("/api/admin/session");
  },
  login(password: string) {
    return request<{ success: true }>("/api/admin/login", {
      method: "POST",
      body: jsonBody({ password }),
    });
  },
  logout() {
    return request<{ success: true }>("/api/admin/logout", {
      method: "POST",
      body: jsonBody({}),
    });
  },
  listTexts(search = "") {
    const query = search.trim()
      ? `?q=${encodeURIComponent(search.trim())}`
      : "";
    return request<TextRecordDto[]>(`/api/admin/texts${query}`);
  },
  updateText(slug: string, update: { title?: string; content: string }) {
    return request<TextRecordDto>(
      `/api/admin/texts/${encodeURIComponent(slug)}`,
      { method: "PUT", body: jsonBody(update) }
    );
  },
  deleteText(slug: string) {
    return request<{ success: true }>(
      `/api/admin/texts/${encodeURIComponent(slug)}`,
      { method: "DELETE" }
    );
  },
};
