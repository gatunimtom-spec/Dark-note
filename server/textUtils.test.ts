import { describe, expect, it } from "vitest";
import { generatedSlug, normalizeSlug, titleFromContent } from "./textUtils";

describe("text URL helpers", () => {
  it("normalizes Portuguese accents and punctuation into a URL-safe slug", () => {
    expect(normalizeSlug("  Café da manhã: ação & ideias!  ")).toBe(
      "cafe-da-manha-acao-ideias"
    );
  });

  it("derives a title from the first non-empty line without changing the text", () => {
    expect(
      titleFromContent(undefined, "\n  Minha anotação  \nsegunda linha")
    ).toBe("Minha anotação");
    expect(titleFromContent("  Meu título  ", "conteúdo")).toBe("Meu título");
  });

  it("adds an unpredictable suffix to the generated readable slug", () => {
    expect(generatedSlug("Minha Ideia", "abc12345")).toBe(
      "minha-ideia-abc12345"
    );
    expect(generatedSlug("!!!", "abc12345")).toBe("texto-abc12345");
  });
});
