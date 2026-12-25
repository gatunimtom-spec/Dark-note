import { Button } from "@/components/ui/button";
import { darknoteApi } from "@/lib/darknoteApi";
import { ArrowLeft, CalendarDays, FileText, Loader2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useRoute } from "wouter";

function formatDate(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function PageFrame({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-[#10120f] text-[#f2f2e9] selection:bg-lime-300 selection:text-[#10120f]">
      <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-5 sm:px-8">
        <header className="flex items-center justify-between border-b border-white/10 py-5">
          <a
            href="/"
            className="inline-flex items-center gap-3 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300"
            aria-label="Darknote — criar um texto"
          >
            <span className="grid size-9 place-items-center rounded-full bg-lime-300 text-[#10120f]">
              <FileText size={18} strokeWidth={2.3} />
            </span>
            <span className="text-sm font-semibold tracking-[0.18em]">
              DARKNOTE<span className="text-lime-300">.</span>
            </span>
          </a>
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/35 sm:text-xs">
            Leitura pública
          </span>
        </header>
        <div className="flex flex-1 flex-col">{children}</div>
        <footer className="border-t border-white/10 py-5 text-xs text-white/35">
          DARKNOTE — palavras sem ruído.
        </footer>
      </div>
    </main>
  );
}

export default function SharedText() {
  const [, params] = useRoute<{ slug: string }>("/n/:slug");
  const slug = params?.slug ?? "";
  const query = useQuery({
    queryKey: ["shared-text", slug],
    queryFn: () => darknoteApi.getText(slug),
    enabled: Boolean(slug),
    retry: false,
  });

  if (!slug) {
    return (
      <PageFrame>
        <NotFound />
      </PageFrame>
    );
  }

  if (query.isLoading) {
    return (
      <PageFrame>
        <div className="grid flex-1 place-items-center py-20">
          <p
            role="status"
            className="flex items-center gap-3 text-sm text-white/55"
          >
            <Loader2
              size={18}
              className="animate-spin text-lime-300"
              aria-hidden="true"
            />
            Carregando texto…
          </p>
        </div>
      </PageFrame>
    );
  }

  if (query.isError) {
    const message =
      query.error instanceof Error
        ? query.error.message
        : "Tente novamente em instantes.";
    return (
      <PageFrame>
        <StatePanel
          title="Não foi possível carregar este texto"
          description={message}
        />
      </PageFrame>
    );
  }

  if (!query.data) {
    return (
      <PageFrame>
        <NotFound />
      </PageFrame>
    );
  }

  const text = query.data;
  const date = formatDate(text.createdAt);

  return (
    <PageFrame>
      <article className="mx-auto w-full max-w-3xl flex-1 py-10 sm:py-16 lg:py-20">
        <a
          href="/"
          className="inline-flex items-center gap-2 text-xs font-medium text-white/45 transition hover:text-lime-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300"
        >
          <ArrowLeft size={14} aria-hidden="true" /> Criar seu próprio texto
        </a>
        <header className="mt-10 border-b border-white/10 pb-8 sm:mt-14 sm:pb-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-lime-300">
            Nota compartilhada
          </p>
          <h1 className="mt-5 break-words font-serif text-4xl leading-[1.08] tracking-tight text-[#f3f1e9] sm:text-6xl">
            {text.title || "Sem título"}
          </h1>
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-white/40">
            <span className="inline-flex items-center gap-2">
              <CalendarDays size={14} aria-hidden="true" />
              {date ? `Publicado em ${date}` : "Texto publicado"}
            </span>
            <span aria-hidden="true" className="hidden text-white/20 sm:inline">
              ·
            </span>
            <span className="break-all">/n/{text.slug}</span>
          </div>
        </header>
        <div className="whitespace-pre-wrap break-words py-8 text-base leading-8 text-[#d8d8ce] [overflow-wrap:anywhere] sm:py-10 sm:text-lg sm:leading-[2.05rem]">
          {text.content}
        </div>
      </article>
    </PageFrame>
  );
}

function NotFound() {
  return (
    <StatePanel
      title="Texto não encontrado"
      description="Este link pode estar incorreto ou o texto não está mais disponível."
    />
  );
}

function StatePanel({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <section className="grid flex-1 place-items-center py-16 text-center">
      <div className="max-w-md">
        <span className="mx-auto grid size-12 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-lime-300">
          <FileText size={20} aria-hidden="true" />
        </span>
        <h1 className="mt-5 font-serif text-3xl text-[#f3f1e9]">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-white/50">{description}</p>
        <Button
          asChild
          className="mt-6 bg-lime-300 text-[#151711] hover:bg-lime-200"
        >
          <a href="/">Voltar ao início</a>
        </Button>
      </div>
    </section>
  );
}
