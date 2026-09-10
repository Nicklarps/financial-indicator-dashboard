import PDFDocument from "pdfkit";

import type { UpdateReportItem } from "../drizzle/schema";
import type { UpdateReport } from "../drizzle/schema";

type ReportDetail = {
  report: UpdateReport;
  items: UpdateReportItem[];
};

const COLORS = {
  ink: "#17202a",
  muted: "#5b6770",
  navy: "#12324a",
  blue: "#1f6feb",
  green: "#238636",
  red: "#c0392b",
  amber: "#9a6700",
  light: "#f3f6f8",
  line: "#d8e0e6",
};

function safeText(value: unknown, fallback = "—") {
  const text = value === null || value === undefined ? "" : String(value);
  return text.trim() || fallback;
}

function formatDate(value: Date | string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(date);
}

function formatPeriod(period: string) {
  if (/^\d{4}-\d{2}$/.test(period)) {
    const [year, month] = period.split("-");
    return `${new Date(Date.UTC(Number(year), Number(month) - 1, 1)).toLocaleString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" })}`;
  }
  return period;
}

function addPageFooter(doc: PDFKit.PDFDocument, report: UpdateReport, pageNumber: number) {
  doc.fontSize(8).fillColor(COLORS.muted);
  doc.text(`${report.title}  ·  Confidential discussion material`, 48, 790, { width: 400, lineBreak: false });
  doc.text(`Page ${pageNumber}`, 490, 790, { width: 70, align: "right", lineBreak: false });
}

function addSectionTitle(doc: PDFKit.PDFDocument, title: string) {
  doc.x = 48;
  doc.moveDown(0.7);
  doc.font("Helvetica-Bold").fontSize(14).fillColor(COLORS.navy).text(title);
  doc.moveTo(48, doc.y + 4).lineTo(564, doc.y + 4).strokeColor(COLORS.line).stroke();
  doc.moveDown(0.35);
}

export async function reportToPdf(reportDetail: ReportDetail): Promise<Buffer> {
  const { report, items } = reportDetail;
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 46, bottom: 78, left: 48, right: 48 },
    autoFirstPage: true,
    bufferPages: true,
    info: {
      Title: report.title,
      Author: "Global Macro Desk",
      Subject: "Rolling 30-day macro update report",
      Keywords: "macro, portfolio management, client meeting",
    },
  });

  const chunks: Buffer[] = [];
  doc.on("data", (chunk) => chunks.push(Buffer.from(chunk)));

  doc.rect(0, 0, 595, 118).fill(COLORS.navy);
  doc.fillColor("white").font("Helvetica-Bold").fontSize(22).text("GLOBAL MACRO DESK", 48, 44);
  doc.font("Helvetica").fontSize(10).fillColor("#cbd8e2").text("Fund Manager Decision Support · Client Meeting Brief", 48, 76);
  doc.font("Helvetica-Bold").fontSize(11).fillColor("white").text("MANUAL ROLLING 30-DAY REPORT", 395, 48, { width: 150, align: "right" });
  doc.font("Helvetica").fontSize(9).fillColor("#cbd8e2").text(`Generated ${formatDate(report.generatedAt)}`, 395, 68, { width: 150, align: "right" });

  doc.y = 145;
  doc.x = 48;
  doc.fillColor(COLORS.ink).font("Helvetica-Bold").fontSize(18).text(safeText(report.title));
  doc.moveDown(0.3);
  doc.font("Helvetica").fontSize(9.5).fillColor(COLORS.muted).text(`Observation window: ${formatDate(report.windowStart)} to ${formatDate(report.windowEnd)}`);
  doc.text(`Filters: ${safeText(report.geography)} · ${safeText(report.category)} · ${safeText(report.urgency)}`);

  addSectionTitle(doc, "Executive summary");
  doc.font("Helvetica").fontSize(11).fillColor(COLORS.ink).text(safeText(report.summary), { lineGap: 3 });

  const metricTop = doc.y + 18;
  const metrics = [
    ["Updates", report.totalUpdates],
    ["High urgency", report.highUrgencyUpdates],
    ["Regions affected", report.regionsAffected],
    ["Latest indicator", safeText(report.latestIndicator)],
  ];
  const metricWidth = 123;
  metrics.forEach(([label, value], index) => {
    const x = 48 + index * (metricWidth + 8);
    doc.roundedRect(x, metricTop, metricWidth, 52, 5).fillAndStroke(COLORS.light, COLORS.line);
    doc.font("Helvetica").fontSize(8).fillColor(COLORS.muted).text(String(label), x + 9, metricTop + 9, { width: metricWidth - 18 });
    doc.font("Helvetica-Bold").fontSize(index === 3 ? 9 : 17).fillColor(COLORS.navy).text(String(value), x + 9, metricTop + 25, { width: metricWidth - 18, ellipsis: true });
  });
  doc.y = metricTop + 70;

  addSectionTitle(doc, "Portfolio manager readout");
  const highItems = items.filter((item) => item.urgency === "high");
  const readoutItems = highItems.length ? highItems.slice(0, 5) : items.slice(0, 5);
  if (!readoutItems.length) {
    doc.font("Helvetica").fontSize(10).fillColor(COLORS.muted).text("No update items matched the selected window and filters.");
  } else {
    readoutItems.forEach((item, index) => {
      const implication = safeText(item.implication, item.summary);
      doc.font("Helvetica-Bold").fontSize(10).fillColor(item.urgency === "high" ? COLORS.red : COLORS.navy).text(`${index + 1}. ${item.geography} — ${item.indicatorLabel}`);
      doc.font("Helvetica").fontSize(9.5).fillColor(COLORS.ink).text(implication, { indent: 12, lineGap: 2 });
      doc.moveDown(0.25);
    });
  }

  addSectionTitle(doc, "Update register");
  if (!items.length) {
    doc.font("Helvetica").fontSize(10).fillColor(COLORS.muted).text("No updates matched the selected rolling window.");
  } else {
    items.forEach((item, index) => {
      const urgencyColor = item.urgency === "high" ? COLORS.red : item.urgency === "medium" ? COLORS.amber : COLORS.green;
      doc.roundedRect(48, doc.y, 516, 1, 0).fill(COLORS.line);
      doc.moveDown(0.45);
      doc.font("Helvetica-Bold").fontSize(10.5).fillColor(COLORS.navy).text(`${index + 1}. ${item.indicatorLabel}`);
      doc.font("Helvetica").fontSize(8.5).fillColor(COLORS.muted).text(`${item.geography} · ${formatPeriod(item.period)} · Updated ${formatDate(item.effectiveUpdatedAt)}`);
      doc.font("Helvetica-Bold").fontSize(9.5).fillColor(COLORS.ink).text(`Latest: ${safeText(item.value)}    Change: ${safeText(item.changeLabel)}    Urgency: `, { continued: true });
      doc.fillColor(urgencyColor).text(safeText(item.urgency, "routine"));
      doc.font("Helvetica").fontSize(9).fillColor(COLORS.ink).text(safeText(item.summary), { lineGap: 2 });
      if (item.implication) {
        doc.font("Helvetica-Oblique").fontSize(8.7).fillColor(COLORS.muted).text(`Portfolio implication: ${item.implication}`, { lineGap: 2 });
      }
      doc.moveDown(0.55);
    });
  }

  addSectionTitle(doc, "Source appendix");
  const uniqueSources = Array.from(new Map(items.map((item) => [item.sourceUrl, item])).values());
  if (!uniqueSources.length) {
    doc.font("Helvetica").fontSize(9).fillColor(COLORS.muted).text("No source links were recorded for this snapshot.");
  } else {
    uniqueSources.forEach((item, index) => {
      const source = safeText(item.sourceName);
      const url = safeText(item.sourceUrl);
      doc.font("Helvetica").fontSize(8.5).fillColor(COLORS.navy).text(`${index + 1}. ${source}`, { link: url, underline: true });
      doc.fontSize(7.5).fillColor(COLORS.muted).text(url, { link: url, underline: true });
      doc.moveDown(0.25);
    });
  }

  doc.moveDown(0.8);
  doc.roundedRect(48, doc.y, 516, 42, 5).fillAndStroke("#fff8e6", "#e6b94a");
  doc.font("Helvetica-Bold").fontSize(8.5).fillColor(COLORS.amber).text("Important use note", 58, doc.y + 10);
  doc.font("Helvetica").fontSize(8).fillColor(COLORS.ink).text("This is a point-in-time research snapshot for discussion and portfolio decision support. It is not investment advice, an offer, or a guarantee of future performance.", 58, doc.y + 23, { width: 496 });

  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    addPageFooter(doc, report, i - range.start + 1);
  }

  doc.end();
  await new Promise<void>((resolve, reject) => {
    doc.on("end", () => resolve());
    doc.on("error", reject);
  });
  return Buffer.concat(chunks);
}
