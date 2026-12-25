import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { darknoteApi } from "@/lib/darknoteApi";
import {
  ArrowUpRight,
  Check,
  Copy,
  FileText,
  Loader2,
  LockKeyhole,
  Sparkles,
} from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { useMemo, useState } from "react";

const MAX_CONTENT_LENGTH = 50_000;

export default function Home() {
  const createText = useMutation({ mutationFn: darknoteApi.createText });
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [content, setContent] = useState("");
  const [publishedUrl, setPublishedUrl] = useState("");
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">(
    "idle"
  );
  const [submitError, setSubmitError] = useState("");

  const wordCount = useMemo(
    () => content.trim().split(/\s+/).filter(Boolean).length,
    [content]
  );
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 220));

  const handlePublish = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError("");
    setPublishedUrl("");
    setCopyState("idle");

    if (!content.trim()) {
      setSubmitError("Escreva algum conteúdo antes de publicar.");
      return;
    }

    try {
      const result = await createText.mutateAsync({
        ...(title.trim() ? { title: title.trim() } : {}),
        content,
        ...(slug.trim() ? { slug: slug.trim() } : {}),
      });
      setPublishedUrl(
        `${window.location.origin}/n/${encodeURIComponent(result.slug)}`
      );
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Não foi possível publicar. Tente novamente."
      );
    }
  };

  const copyLink = async () => {
    if (!publishedUrl) return;
    try {
      await navigator.clipboard.writeText(publishedUrl);
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
  };

  return (
    <main className="min-h-screen bg-[#10120f] text-[#f2f2e9] selection:bg-lime-300 selection:text-[#10120f]">
      <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-5 sm:px-8">
        <header className="flex items-center justify-between border-b border-white/10 py-5">
          <a
            href="/"
            className="group inline-flex items-center gap-3 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300"
            aria-label="Darknote — início"
          >
            <span className="grid size-9 place-items-center rounded-full bg-lime-300 text-[#10120f]">
              <FileText size={18} strokeWidth={2.3} />
            </span>
            <span className="text-sm font-semibold tracking-[0.18em]">
              DARKNOTE<span className="text-lime-300">.</span>
            </span>
          </a>
          <a
            href="/admin"
            className="text-xs font-medium tracking-[0.12em] text-white/55 transition hover:text-lime-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300 sm:text-sm"
          >
            ADMIN{" "}
            <ArrowUpRight className="ml-1 inline size-3.5" aria-hidden="true" />
          </a>
        </header>

        <section className="grid flex-1 gap-10 py-10 sm:py-14 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-16 lg:py-20">
          <div>
            <div className="mb-7 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-lime-300">
              <Sparkles size={14} aria-hidden="true" /> Um lugar para suas
              palavras
            </div>
            <h1 className="max-w-3xl font-serif text-4xl leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl">
              Escreva com <span className="text-lime-300">espaço.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-white/55 sm:text-lg">
              Uma página limpa para publicar ideias, notas e histórias — e
              compartilhar com quem você escolher.
            </p>

            <form
              onSubmit={handlePublish}
              className="mt-10 space-y-5"
              aria-label="Publicar um texto"
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <label
                    htmlFor="note-title"
                    className="text-xs font-semibold uppercase tracking-[0.14em] text-white/65"
                  >
                    Título{" "}
                    <span className="font-normal normal-case tracking-normal text-white/35">
                      · opcional
                    </span>
                  </label>
                  <Input
                    id="note-title"
                    value={title}
                    onChange={event => setTitle(event.target.value)}
                    placeholder="Um título para sua nota"
                    className="h-12 border-white/15 bg-white/[0.035] text-[#f2f2e9] placeholder:text-white/30 focus-visible:border-lime-300 focus-visible:ring-lime-300/30"
                  />
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor="note-slug"
                    className="text-xs font-semibold uppercase tracking-[0.14em] text-white/65"
                  >
                    Link personalizado{" "}
                    <span className="font-normal normal-case tracking-normal text-white/35">
                      · opcional
                    </span>
                  </label>
                  <div className="flex h-12 items-center rounded-md border border-white/15 bg-white/[0.035] px-3 focus-within:border-lime-300 focus-within:ring-2 focus-within:ring-lime-300/20">
                    <span className="shrink-0 text-sm text-white/35">/n/</span>
                    <input
                      id="note-slug"
                      value={slug}
                      onChange={event => setSlug(event.target.value)}
                      placeholder="minha-nota"
                      className="h-full min-w-0 flex-1 bg-transparent pl-1 text-sm text-[#f2f2e9] outline-none placeholder:text-white/30"
                      autoCapitalize="none"
                      autoComplete="off"
                      spellCheck={false}
                      aria-describedby="slug-help"
                    />
                  </div>
                  <p id="slug-help" className="text-xs text-white/35">
                    Deixe em branco para gerar um link automaticamente.
                  </p>
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-white/12 bg-[#171a16] shadow-[0_24px_80px_rgba(0,0,0,0.18)] focus-within:border-white/20">
                <Textarea
                  id="note-content"
                  value={content}
                  onChange={event => setContent(event.target.value)}
                  maxLength={MAX_CONTENT_LENGTH}
                  placeholder="Comece a escrever aqui…"
                  aria-label="Conteúdo do texto"
                  className="min-h-[330px] resize-y rounded-none border-0 bg-transparent px-5 py-5 text-base leading-7 text-[#f2f2e9] placeholder:text-white/25 focus-visible:ring-0 sm:min-h-[390px] sm:px-7 sm:py-7 sm:text-[17px] sm:leading-8"
                />
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] px-5 py-3 text-xs text-white/40 sm:px-7">
                  <span>
                    {wordCount.toLocaleString("pt-BR")} palavras{" "}
                    <span className="px-1 text-white/20">·</span>{" "}
                    {readingMinutes} min de leitura
                  </span>
                  <span
                    aria-live="polite"
                    className={
                      content.length >= MAX_CONTENT_LENGTH
                        ? "font-medium text-amber-300"
                        : ""
                    }
                  >
                    {content.length.toLocaleString("pt-BR")} /{" "}
                    {MAX_CONTENT_LENGTH.toLocaleString("pt-BR")} caracteres
                  </span>
                </div>
              </div>

              {submitError && (
                <p
                  role="alert"
                  className="rounded-md border border-rose-400/25 bg-rose-400/[0.08] px-4 py-3 text-sm text-rose-200"
                >
                  {submitError}
                </p>
              )}

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="flex items-start gap-2 text-xs leading-5 text-white/45 sm:max-w-xs">
                  <LockKeyhole
                    size={14}
                    className="mt-0.5 shrink-0 text-lime-300/80"
                    aria-hidden="true"
                  />
                  Este texto poderá ser lido por qualquer pessoa que tiver o
                  link.
                </p>
                <Button
                  type="submit"
                  disabled={createText.isPending || !content.trim()}
                  className="h-12 w-full rounded-md bg-lime-300 px-6 text-sm font-semibold text-[#151711] hover:bg-lime-200 focus-visible:ring-lime-300 sm:w-auto"
                >
                  {createText.isPending ? (
                    <>
                      <Loader2
                        size={16}
                        className="animate-spin"
                        aria-hidden="true"
                      />{" "}
                      Publicando…
                    </>
                  ) : (
                    <>
                      Publicar texto{" "}
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </>
                  )}
                </Button>
              </div>
            </form>

            {publishedUrl && (
              <section
                aria-live="polite"
                className="mt-6 rounded-xl border border-lime-300/35 bg-lime-300/[0.07] p-4 sm:p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-sm font-semibold text-lime-200">
                      <Check size={16} aria-hidden="true" /> Seu texto está no
                      ar
                    </p>
                    <a
                      href={publishedUrl}
                      className="mt-1 block break-all text-sm text-white/75 underline decoration-white/25 underline-offset-4 hover:text-white"
                    >
                      {publishedUrl}
                    </a>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={copyLink}
                    className="h-10 shrink-0 border-lime-200/30 bg-transparent text-lime-100 hover:bg-lime-300/10 hover:text-white"
                  >
                    {copyState === "copied" ? (
                      <Check size={15} aria-hidden="true" />
                    ) : (
                      <Copy size={15} aria-hidden="true" />
                    )}
                    {copyState === "copied" ? "Copiado" : "Copiar link"}
                  </Button>
                </div>
                {copyState === "error" && (
                  <p role="status" className="mt-3 text-xs text-amber-200">
                    Não foi possível copiar automaticamente. Selecione e copie o
                    link acima.
                  </p>
                )}
              </section>
            )}
          </div>

          <aside className="hidden border-l border-white/10 pl-8 pt-1 lg:block">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/35">
              Feito para ler
            </p>
            <div className="mt-8 space-y-8">
              <div>
                <span className="font-serif text-4xl text-lime-300">01</span>
                <h2 className="mt-3 text-sm font-semibold">Sem distrações</h2>
                <p className="mt-2 text-sm leading-6 text-white/45">
                  Só você e as palavras — sem feeds ou ruído.
                </p>
              </div>
              <div>
                <span className="font-serif text-4xl text-lime-300">02</span>
                <h2 className="mt-3 text-sm font-semibold">
                  Um link, para sempre
                </h2>
                <p className="mt-2 text-sm leading-6 text-white/45">
                  Compartilhe uma URL permanente quando estiver pronto.
                </p>
              </div>
              <div>
                <span className="font-serif text-4xl text-lime-300">03</span>
                <h2 className="mt-3 text-sm font-semibold">Acesso por link</h2>
                <p className="mt-2 text-sm leading-6 text-white/45">
                  Seus textos são públicos para quem tiver o endereço.
                </p>
              </div>
            </div>
          </aside>
        </section>

        <footer className="flex flex-col gap-2 border-t border-white/10 py-5 text-xs text-white/35 sm:flex-row sm:items-center sm:justify-between">
          <span>DARKNOTE — palavras sem ruído.</span>
          <span>Escreva. Publique. Compartilhe.</span>
        </footer>
      </div>
    </main>
  );
}
