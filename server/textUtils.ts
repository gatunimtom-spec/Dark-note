export const MAX_TEXT_CHARS = 50_000;
export const MAX_TITLE_LENGTH = 160;
export const MAX_SLUG_LENGTH = 80;

export function normalizeSlug(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/g, "");
}

export function titleFromContent(
  title: string | undefined,
  content: string
): string {
  const explicit = title?.trim();
  if (explicit) return explicit.slice(0, MAX_TITLE_LENGTH);

  const firstLine = content
    .split(/\r?\n/)
    .map(line => line.trim())
    .find(Boolean);
  return (firstLine || "Texto sem título").slice(0, MAX_TITLE_LENGTH);
}

export function generatedSlug(title: string, suffix: string): string {
  const base = normalizeSlug(title) || "texto";
  const safeSuffix = normalizeSlug(suffix).replace(/-/g, "").slice(0, 16);
  const ending = safeSuffix || Math.random().toString(36).slice(2, 10);
  const baseLimit = MAX_SLUG_LENGTH - ending.length - 1;
  return `${base.slice(0, baseLimit).replace(/-+$/g, "")}-${ending}`;
}
