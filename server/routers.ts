import { z } from "zod";
import { COOKIE_NAME } from "../shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import * as db from "./db";
import { refreshMacroData, REGIONS } from "./macro";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  macro: router({
    regions: publicProcedure.query(() => REGIONS),

    dashboard: publicProcedure
      .input(
        z
          .object({
            geography: z.string().optional().default("Hong Kong"),
          })
          .optional()
      )
      .query(async ({ input }) => {
        return db.getMacroDashboard(input?.geography || "Hong Kong");
      }),

    refresh: publicProcedure
      .input(
        z
          .object({
            geography: z.string().optional(),
          })
          .optional()
      )
      .mutation(async ({ input }) => {
        return refreshMacroData(input?.geography);
      }),

    overview: publicProcedure.query(async () => {
      return db.getCrossRegionOverview();
    }),

    notifications: publicProcedure
      .input(
        z
          .object({
            geography: z.string().optional(),
            urgency: z.string().optional(),
            limit: z.number().optional().default(60),
          })
          .optional()
      )
      .query(async ({ input }) => {
        return db.getUpdateNotifications(input || {});
      }),
  }),
});

export type AppRouter = typeof appRouter;
