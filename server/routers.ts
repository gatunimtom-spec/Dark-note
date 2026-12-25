import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, publicProcedure, router } from "./_core/trpc";
import { TRPCError } from "@trpc/server";
import { nanoid } from "nanoid";
import { z } from "zod";
import {
  deleteText,
  getTextBySlug,
  insertText,
  listTexts,
  updateText,
} from "./textsDb";
import {
  generatedSlug,
  MAX_SLUG_LENGTH,
  MAX_TEXT_CHARS,
  MAX_TITLE_LENGTH,
  normalizeSlug,
  titleFromContent,
} from "./textUtils";

const contentSchema = z
  .string()
  .min(1, "Escreva algum texto antes de publicar.")
  .max(
    MAX_TEXT_CHARS * 2,
    `O limite é ${MAX_TEXT_CHARS.toLocaleString("pt-BR")} caracteres.`
  )
  .refine(
    value => [...value].length <= MAX_TEXT_CHARS,
    `O limite é ${MAX_TEXT_CHARS.toLocaleString("pt-BR")} caracteres.`
  )
  .refine(value => value.trim().length > 0, "O texto não pode estar vazio.");

const slugSchema = z.string().trim().max(MAX_SLUG_LENGTH).optional();
const titleSchema = z.string().trim().max(MAX_TITLE_LENGTH).optional();

export const appRouter = router({
  // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  texts: router({
    create: publicProcedure
      .input(
        z.object({
          title: titleSchema,
          content: contentSchema,
          slug: slugSchema,
        })
      )
      .mutation(async ({ input }) => {
        const title = titleFromContent(input.title, input.content);
        const requestedSlug = input.slug?.trim();

        if (requestedSlug) {
          const slug = normalizeSlug(requestedSlug);
          if (!slug) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "O endereço precisa conter letras ou números.",
            });
          }
          const record = await insertText({
            slug,
            title,
            content: input.content,
          });
          if (!record) {
            throw new TRPCError({
              code: "CONFLICT",
              message: "Esse endereço já está em uso. Escolha outro.",
            });
          }
          return record;
        }

        for (let attempt = 0; attempt < 4; attempt += 1) {
          const slug = generatedSlug(title, nanoid(10));
          const record = await insertText({
            slug,
            title,
            content: input.content,
          });
          if (record) return record;
        }
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Não foi possível gerar um endereço único. Tente novamente.",
        });
      }),
    getBySlug: publicProcedure
      .input(z.object({ slug: z.string().min(1).max(MAX_SLUG_LENGTH) }))
      .query(({ input }) => getTextBySlug(input.slug)),
    admin: router({
      list: adminProcedure
        .input(z.object({ search: z.string().trim().max(160).optional() }))
        .query(({ input }) => listTexts(input.search)),
      update: adminProcedure
        .input(
          z.object({
            slug: z.string().min(1).max(MAX_SLUG_LENGTH),
            title: titleSchema,
            content: contentSchema,
          })
        )
        .mutation(async ({ input }) => {
          const record = await updateText(input.slug, {
            title: titleFromContent(input.title, input.content),
            content: input.content,
          });
          if (!record)
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Este texto não existe mais.",
            });
          return record;
        }),
      delete: adminProcedure
        .input(z.object({ slug: z.string().min(1).max(MAX_SLUG_LENGTH) }))
        .mutation(async ({ input }) => {
          const deleted = await deleteText(input.slug);
          if (!deleted)
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Este texto já foi removido.",
            });
          return { success: true } as const;
        }),
    }),
  }),
});

export type AppRouter = typeof appRouter;
