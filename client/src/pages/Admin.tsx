import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { darknoteApi } from "@/lib/darknoteApi";
import type { TextRecordDto } from "@shared/texts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ExternalLink,
  FileText,
  Loader2,
  LogOut,
  Pencil,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";

function formatDate(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "Data indisponível";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export default function Admin() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [password, setPassword] = useState("");
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [actionError, setActionError] = useState("");
  const [savedSlug, setSavedSlug] = useState<string | null>(null);
  const session = useQuery({
    queryKey: ["admin", "session"],
    queryFn: darknoteApi.getAdminSession,
    retry: false,
  });
  const records = useQuery({
    queryKey: ["admin", "texts", search],
    queryFn: () => darknoteApi.listTexts(search),
    enabled: session.data?.authenticated === true,
    retry: false,
  });
  const login = useMutation({
    mutationFn: () => darknoteApi.login(password),
    onSuccess: async () => {
      setPassword("");
      setActionError("");
      await queryClient.invalidateQueries({ queryKey: ["admin", "session"] });
    },
  });
  const logout = useMutation({
    mutationFn: darknoteApi.logout,
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: ["admin", "texts"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "session"] });
    },
  });
  const updateText = useMutation({
    mutationFn: (input: { slug: string; title: string; content: string }) =>
      darknoteApi.updateText(input.slug, {
        title: input.title,
        content: input.content,
      }),
    onSuccess: async (_record, input) => {
      setSavedSlug(input.slug);
      setEditingSlug(null);
      setEditTitle("");
      setEditContent("");
      await queryClient.invalidateQueries({ queryKey: ["admin", "texts"] });
    },
  });
  const deleteText = useMutation({
    mutationFn: darknoteApi.deleteText,
    onSuccess: async (_result, slug) => {
      if (editingSlug === slug) setEditingSlug(null);
      await queryClient.invalidateQueries({ queryKey: ["admin", "texts"] });
    },
  });

  const beginEdit = (text: TextRecordDto) => {
    setEditingSlug(text.slug);
    setEditTitle(text.title);
    setEditContent(text.content);
    setActionError("");
    setSavedSlug(null);
  };

  const cancelEdit = () => {
    setEditingSlug(null);
    setEditTitle("");
    setEditContent("");
  };

  const saveEdit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingSlug) return;
    setActionError("");
    setSavedSlug(null);
    try {
      await updateText.mutateAsync({
        slug: editingSlug,
        title: editTitle.trim(),
        content: editContent,
      });
    } catch (error) {
      setActionError(
        errorMessage(error, "Não foi possível salvar as alterações.")
      );
    }
  };

  const removeText = async (text: TextRecordDto) => {
    const label = text.title.trim() || text.slug;
    if (!window.confirm(`Excluir “${label}”? Esta ação não pode ser desfeita.`))
      return;
    setActionError("");
    setSavedSlug(null);
    try {
      await deleteText.mutateAsync(text.slug);
    } catch (error) {
      setActionError(errorMessage(error, "Não foi possível excluir o texto."));
    }
  };

  if (session.isLoading) {
    return (
      <AdminFrame>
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
            Verificando acesso…
          </p>
        </div>
      </AdminFrame>
    );
  }

  if (session.isError) {
    return (
      <AdminFrame>
        <AccessPanel
          title="Não foi possível verificar o acesso"
          description={errorMessage(
            session.error,
            "Verifique a conexão e tente novamente."
          )}
        >
          <Button
            type="button"
            onClick={() => void session.refetch()}
            className="mt-6 bg-lime-300 text-[#151711] hover:bg-lime-200"
          >
            Tentar novamente
          </Button>
        </AccessPanel>
      </AdminFrame>
    );
  }

  if (!session.data?.configured) {
    return (
      <AdminFrame>
        <AccessPanel
          title="Painel ainda não configurado"
          description="Configure DARKNOTE_ADMIN_PASSWORD e DARKNOTE_SESSION_SECRET nas variáveis de ambiente do servidor e publique ou reinicie a aplicação."
        />
      </AdminFrame>
    );
  }

  if (!session.data.authenticated) {
    return (
      <AdminFrame>
        <section className="grid flex-1 place-items-center py-16">
          <form
            onSubmit={event => {
              event.preventDefault();
              setActionError("");
              login.mutate();
            }}
            className="w-full max-w-md rounded-xl border border-white/10 bg-[#171a16] p-6 sm:p-8"
          >
            <span className="mx-auto grid size-12 place-items-center rounded-full border border-lime-300/20 bg-lime-300/[0.06] text-lime-200">
              <ShieldAlert size={20} aria-hidden="true" />
            </span>
            <h1 className="mt-5 text-center font-serif text-3xl">
              Área restrita
            </h1>
            <p className="mt-3 text-center text-sm leading-6 text-white/50">
              Informe a senha administrativa para localizar e gerenciar os
              textos.
            </p>
            <label
              htmlFor="admin-password"
              className="mt-7 block text-xs font-medium text-white/60"
            >
              Senha administrativa
            </label>
            <Input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={event => setPassword(event.target.value)}
              required
              className="mt-2 h-12 border-white/15 bg-black/15 text-[#f2f2e9] focus-visible:border-lime-300 focus-visible:ring-lime-300/30"
            />
            {(actionError || login.error) && (
              <p
                role="alert"
                className="mt-4 rounded-md border border-rose-400/25 bg-rose-400/[0.08] px-4 py-3 text-sm text-rose-200"
              >
                {actionError ||
                  errorMessage(login.error, "Não foi possível entrar.")}
              </p>
            )}
            <Button
              type="submit"
              disabled={login.isPending || !password}
              className="mt-5 h-11 w-full bg-lime-300 text-[#151711] hover:bg-lime-200"
            >
              {login.isPending ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                "Entrar"
              )}
              {!login.isPending && (
                <ArrowUpRight size={15} aria-hidden="true" />
              )}
            </Button>
            <p className="mt-5 text-center text-xs text-white/35">
              A senha não é salva neste dispositivo.
            </p>
          </form>
        </section>
      </AdminFrame>
    );
  }

  const rows = records.data ?? [];
  const listError = records.error;

  return (
    <AdminFrame>
      <section className="py-9 sm:py-14">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <a
            href="/"
            className="inline-flex items-center gap-2 text-xs font-medium text-white/45 transition hover:text-lime-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300"
          >
            <ArrowLeft size={14} aria-hidden="true" /> Voltar ao editor
          </a>
          <Button
            type="button"
            variant="outline"
            disabled={logout.isPending}
            onClick={() => logout.mutate()}
            className="border-white/15 bg-transparent text-white/60 hover:bg-white/[0.06] hover:text-white"
          >
            {logout.isPending ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <LogOut size={15} aria-hidden="true" />
            )}
            Sair
          </Button>
        </div>
        <div className="mt-8 flex flex-col gap-6 sm:mt-10 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-lime-300">
              Área restrita · administração
            </p>
            <h1 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">
              Todos os textos<span className="text-lime-300">.</span>
            </h1>
            <p className="mt-3 text-sm text-white/45">
              Gerencie conteúdo e mantenha os links publicados.
            </p>
          </div>
          <div className="w-full sm:max-w-sm">
            <label htmlFor="text-search" className="sr-only">
              Buscar textos
            </label>
            <div className="relative">
              <Search
                size={17}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/35"
                aria-hidden="true"
              />
              <Input
                id="text-search"
                type="search"
                value={search}
                onChange={event => setSearch(event.target.value)}
                placeholder="Buscar por título, link ou conteúdo"
                className="h-11 border-white/15 bg-white/[0.035] pl-10 text-[#f2f2e9] placeholder:text-white/30 focus-visible:border-lime-300 focus-visible:ring-lime-300/30"
              />
            </div>
          </div>
        </div>

        <div className="mt-8 flex items-center justify-between border-y border-white/10 py-3 text-xs text-white/40">
          <span>
            {records.isLoading
              ? "Carregando registros…"
              : `${rows.length} ${rows.length === 1 ? "texto" : "textos"}`}
          </span>
          {records.isLoading && (
            <Loader2
              size={14}
              className="animate-spin text-lime-300"
              aria-label="Carregando"
            />
          )}
        </div>

        {(actionError ||
          updateText.error ||
          deleteText.error ||
          logout.error) && (
          <p
            role="alert"
            className="mt-5 rounded-md border border-rose-400/25 bg-rose-400/[0.08] px-4 py-3 text-sm text-rose-200"
          >
            {actionError ||
              errorMessage(
                updateText.error || deleteText.error || logout.error,
                "Não foi possível concluir a ação."
              )}
          </p>
        )}
        {savedSlug && (
          <p
            role="status"
            className="mt-5 flex items-center gap-2 rounded-md border border-lime-300/25 bg-lime-300/[0.07] px-4 py-3 text-sm text-lime-100"
          >
            <Check size={15} aria-hidden="true" /> Alterações salvas com
            sucesso.
          </p>
        )}

        {listError ? (
          <div
            role="alert"
            className="mt-8 rounded-xl border border-rose-400/20 bg-rose-400/[0.06] p-6 text-sm text-rose-100"
          >
            <p className="font-medium">Não foi possível carregar os textos.</p>
            <p className="mt-2 text-rose-100/65">
              {errorMessage(
                listError,
                "Verifique sua conexão e tente novamente."
              )}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => void records.refetch()}
              className="mt-4 border-rose-200/25 bg-transparent text-rose-100 hover:bg-rose-200/10"
            >
              Tentar novamente
            </Button>
          </div>
        ) : records.isLoading && !records.data ? (
          <div className="grid min-h-52 place-items-center">
            <p className="flex items-center gap-3 text-sm text-white/50">
              <Loader2
                size={17}
                className="animate-spin text-lime-300"
                aria-hidden="true"
              />
              Carregando textos…
            </p>
          </div>
        ) : rows.length === 0 ? (
          <div className="mt-8 rounded-xl border border-dashed border-white/15 px-5 py-14 text-center">
            <span className="mx-auto grid size-11 place-items-center rounded-full bg-white/[0.05] text-white/45">
              <FileText size={19} aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-serif text-2xl">
              {search.trim() ? "Nenhum resultado" : "Ainda não há textos"}
            </h2>
            <p className="mt-2 text-sm text-white/45">
              {search.trim()
                ? "Tente outra palavra-chave."
                : "Os textos publicados aparecerão aqui."}
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {rows.map(text => {
              const isEditing = editingSlug === text.slug;
              const stableLink = `${window.location.origin}/n/${encodeURIComponent(text.slug)}`;
              return (
                <article
                  key={text.slug}
                  className="rounded-xl border border-white/10 bg-[#171a16] p-4 sm:p-5"
                >
                  {isEditing ? (
                    <form onSubmit={saveEdit} className="space-y-4">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-xs font-semibold uppercase tracking-[0.15em] text-lime-300">
                          Editar texto
                        </p>
                        <span className="rounded bg-white/[0.06] px-2 py-1 text-xs text-white/45">
                          Slug: {text.slug} · não editável
                        </span>
                      </div>
                      <div className="space-y-2">
                        <label
                          htmlFor={`edit-title-${text.id}`}
                          className="text-xs font-medium text-white/60"
                        >
                          Título
                        </label>
                        <Input
                          id={`edit-title-${text.id}`}
                          value={editTitle}
                          onChange={event => setEditTitle(event.target.value)}
                          className="border-white/15 bg-black/15 text-[#f2f2e9] focus-visible:border-lime-300 focus-visible:ring-lime-300/30"
                        />
                      </div>
                      <div className="space-y-2">
                        <label
                          htmlFor={`edit-content-${text.id}`}
                          className="text-xs font-medium text-white/60"
                        >
                          Conteúdo
                        </label>
                        <Textarea
                          id={`edit-content-${text.id}`}
                          value={editContent}
                          onChange={event => setEditContent(event.target.value)}
                          maxLength={50_000}
                          className="min-h-56 resize-y border-white/15 bg-black/15 leading-7 text-[#f2f2e9] focus-visible:border-lime-300 focus-visible:ring-lime-300/30"
                        />
                        <p className="text-right text-xs text-white/35">
                          {editContent.length.toLocaleString("pt-BR")} / 50.000
                          caracteres
                        </p>
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <a
                          href={stableLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-10 items-center gap-2 break-all text-xs text-white/45 hover:text-lime-200"
                        >
                          <ExternalLink
                            size={14}
                            className="shrink-0"
                            aria-hidden="true"
                          />
                          Link estável: {stableLink}
                        </a>
                        <div className="flex gap-2 sm:justify-end">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={cancelEdit}
                            className="min-h-10 flex-1 border-white/15 bg-transparent text-white/75 hover:bg-white/[0.06] sm:flex-none"
                          >
                            <X size={15} aria-hidden="true" />
                            Cancelar
                          </Button>
                          <Button
                            type="submit"
                            disabled={updateText.isPending}
                            className="min-h-10 flex-1 bg-lime-300 text-[#151711] hover:bg-lime-200 sm:flex-none"
                          >
                            {updateText.isPending ? (
                              <Loader2
                                size={15}
                                className="animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <Check size={15} aria-hidden="true" />
                            )}
                            Salvar
                          </Button>
                        </div>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <h2 className="break-words font-serif text-xl leading-snug text-[#f3f1e9] sm:text-2xl">
                            {text.title || "Sem título"}
                          </h2>
                          <span className="text-xs text-white/35">
                            {formatDate(text.updatedAt)}
                          </span>
                        </div>
                        <p className="mt-2 line-clamp-2 whitespace-pre-wrap break-words text-sm leading-6 text-white/45">
                          {text.content}
                        </p>
                        <a
                          href={stableLink}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-3 inline-flex max-w-full items-center gap-1.5 break-all text-xs text-lime-200/80 underline decoration-lime-200/20 underline-offset-4 hover:text-lime-100"
                        >
                          <ExternalLink
                            size={13}
                            className="shrink-0"
                            aria-hidden="true"
                          />
                          {stableLink}
                        </a>
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:flex-col">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => beginEdit(text)}
                          className="min-h-10 border-white/15 bg-transparent text-white/80 hover:bg-white/[0.06] hover:text-white"
                        >
                          <Pencil size={15} aria-hidden="true" />
                          Editar
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={deleteText.isPending}
                          onClick={() => void removeText(text)}
                          className="min-h-10 border-rose-300/20 bg-transparent text-rose-200/85 hover:bg-rose-300/10 hover:text-rose-100"
                        >
                          <Trash2 size={15} aria-hidden="true" />
                          Excluir
                        </Button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </AdminFrame>
  );
}

function AdminFrame({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-[#10120f] text-[#f2f2e9] selection:bg-lime-300 selection:text-[#10120f]">
      <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-5 sm:px-8">
        <header className="flex items-center justify-between border-b border-white/10 py-5">
          <a
            href="/"
            className="inline-flex items-center gap-3 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300"
            aria-label="Darknote — início"
          >
            <span className="grid size-9 place-items-center rounded-full bg-lime-300 text-[#10120f]">
              <FileText size={18} strokeWidth={2.3} />
            </span>
            <span className="text-sm font-semibold tracking-[0.18em]">
              DARKNOTE<span className="text-lime-300">.</span>
            </span>
          </a>
          <span className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.15em] text-white/35 sm:text-xs">
            <ShieldAlert size={14} aria-hidden="true" />
            Painel admin
          </span>
        </header>
        <div className="flex flex-1 flex-col">{children}</div>
        <footer className="border-t border-white/10 py-5 text-xs text-white/35">
          DARKNOTE — área administrativa.
        </footer>
      </div>
    </main>
  );
}

function AccessPanel({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="grid flex-1 place-items-center py-16 text-center">
      <div className="max-w-md">
        <span className="mx-auto grid size-12 place-items-center rounded-full border border-amber-300/20 bg-amber-300/[0.06] text-amber-200">
          <ShieldAlert size={20} aria-hidden="true" />
        </span>
        <h1 className="mt-5 font-serif text-3xl">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-white/50">{description}</p>
        {children}
        <p className="mt-6">
          <a
            href="/"
            className="inline-flex items-center gap-2 text-xs text-white/40 hover:text-lime-200"
          >
            <ArrowLeft size={13} aria-hidden="true" />
            Voltar ao início
          </a>
        </p>
      </div>
    </section>
  );
}
