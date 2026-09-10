import { z } from "zod";
import { COOKIE_NAME } from "../shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import * as db from "./db";
import { getEconomicCalendarStatus, refreshEconomicCalendar } from "./calendar";
import { refreshMacroData, REGIONS } from "./macro";
import { generateManualUpdateReport, reportToMarkdown } from "./reports";
import { reportToPdf } from "./report-pdf";
import { getReleaseMonitoringStatus, runReleaseMonitor } from "./monitoring";
import { resetSimulation, simulateUsCpiRelease } from "./simulation";

const optionalDate = z.string().datetime({ offset: true }).optional();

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

  reports: router({
    list: publicProcedure
      .input(z.object({ limit: z.number().int().min(1).max(50).optional().default(20) }).optional())
      .query(({ input }) => db.listUpdateReports(input?.limit ?? 20)),

    get: publicProcedure
      .input(z.object({ reportId: z.number().int().positive() }))
      .query(({ input }) => db.getUpdateReport(input.reportId)),

    generate: publicProcedure
      .input(z.object({
        geography: z.string().optional().default("All"),
        category: z.string().optional().default("All"),
        urgency: z.string().optional().default("All"),
        title: z.string().max(180).optional(),
      }).optional())
      .mutation(({ input }) => generateManualUpdateReport(input ?? {})),

    markdown: publicProcedure
      .input(z.object({ reportId: z.number().int().positive() }))
      .query(async ({ input }) => {
        const report = await db.getUpdateReport(input.reportId);
        return report ? { markdown: reportToMarkdown(report), title: report.report.title } : null;
      }),

    pdf: publicProcedure
      .input(z.object({ reportId: z.number().int().positive() }))
      .query(async ({ input }) => {
        const report = await db.getUpdateReport(input.reportId);
        if (!report) return null;
        const pdf = await reportToPdf(report);
        return {
          pdfBase64: pdf.toString("base64"),
          title: report.report.title,
          generatedAt: report.report.generatedAt,
        };
      }),
  }),

  monitoring: router({
    status: publicProcedure.query(() => getReleaseMonitoringStatus()),
    run: publicProcedure
      .input(z.object({ indicatorKey: z.string().optional() }).optional())
      .mutation(({ input }) => runReleaseMonitor(input?.indicatorKey)),
  }),

  simulation: router({
    release: publicProcedure.mutation(() => simulateUsCpiRelease(false)),
    revision: publicProcedure.mutation(() => simulateUsCpiRelease(true)),
    reset: publicProcedure.mutation(() => resetSimulation()),
  }),

  calendar: router({
    status: publicProcedure.query(async () => getEconomicCalendarStatus()),

    events: publicProcedure
      .input(
        z
          .object({
            region: z.string().optional(),
            importance: z.number().int().min(1).max(3).optional(),
            startDate: optionalDate,
            endDate: optionalDate,
            limit: z.number().int().min(1).max(500).optional().default(100),
          })
          .optional()
      )
      .query(async ({ input }) => {
        return db.getEconomicCalendarEvents({
          region: input?.region,
          importance: input?.importance,
          startDate: input?.startDate ? new Date(input.startDate) : undefined,
          endDate: input?.endDate ? new Date(input.endDate) : undefined,
          limit: input?.limit,
        });
      }),

    refresh: publicProcedure
      .input(
        z
          .object({
            startDate: optionalDate,
            endDate: optionalDate,
            countries: z.array(z.string()).min(1).max(10).optional(),
          })
          .optional()
      )
      .mutation(async ({ input }) => {
        return refreshEconomicCalendar({
          startDate: input?.startDate ? new Date(input.startDate) : undefined,
          endDate: input?.endDate ? new Date(input.endDate) : undefined,
          countries: input?.countries,
        });
      }),
  }),
});

export type AppRouter = typeof appRouter;
