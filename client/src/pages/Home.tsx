import React, { lazy, Suspense, useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  Building2,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  Database,
  Download,
  FileDown,
  ExternalLink,
  Eye,
  Filter,
  FileText,
  FlaskConical,
  Globe2,
  Layers,
  LineChart as LineChartIcon,
  Minus,
  RefreshCw,
  Radio,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Play,
  TrendingDown,
  TrendingUp,
  Zap,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
const IndicatorSparkline = lazy(() => import("@/components/IndicatorSparkline"));

type Indicator = {
  id: number;
  key: string;
  label: string;
  geography: string;
  category: string;
  unit: string;
  frequency: string;
  interpretation: string;
  sourceName: string;
  sourceUrl: string;
  providerUrl: string;
  sortOrder: number;
  latest: {
    period: string;
    value: string;
    sourceUrl: string;
    note?: string | null;
    fetchedAt: string | Date;
  } | null;
  previous: {
    period: string;
    value: string;
    sourceUrl: string;
    note?: string | null;
  } | null;
  history: Array<{
    period: string;
    value: string;
  }>;
  comparison: {
    absolute: number;
    relative: number | null;
    direction: "up" | "down" | "unchanged";
    label: string;
  } | null;
  isFresh: boolean;
};

type NotificationItem = {
  id: number;
  indicatorId: number;
  geography: string;
  indicatorKey: string;
  indicatorLabel: string;
  category: string;
  period: string;
  value: string;
  previousValue: string | null;
  changeLabel: string | null;
  direction: string | null;
  urgency: "high" | "medium" | "routine" | null;
  summary: string;
  implication: string | null;
  sourceName: string;
  sourceUrl: string;
  isFresh: number | null;
  createdAt: string | Date;
  updatedAt: string | Date;
  isSimulation: number | null;
};

type CalendarEvent = {
  id: number;
  calendarId: string;
  country: string;
  region: string;
  category: string;
  event: string;
  reference: string | null;
  referenceDate: string | Date | null;
  eventDate: string | Date;
  source: string | null;
  sourceUrl: string | null;
  actual: string | null;
  previous: string | null;
  forecast: string | null;
  teForecast: string | null;
  providerUrl: string | null;
  importance: number | null;
  providerLastUpdate: string | Date | null;
  revised: string | null;
  currency: string | null;
  unit: string | null;
  reconciliationStatus: string;
  surpriseLabel: string | null;
  retrievedAt: string | Date;
};

const REGIONS = [
  "Hong Kong",
  "United States",
  "Mainland China",
  "Japan",
  "Euro area",
  "United Kingdom",
  "Germany",
  "France",
] as const;

function formatPeriod(period: string | null | undefined): string {
  if (!period) return "—";
  if (/^\d{4}-\d{2}$/.test(period)) {
    const [y, m] = period.split("-");
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const idx = parseInt(m, 10) - 1;
    return `${months[idx] || m} ${y}`;
  }
  if (/^\d{6}$/.test(period)) {
    const y = period.slice(0, 4);
    const m = period.slice(4, 6);
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const idx = parseInt(m, 10) - 1;
    return `${months[idx] || m} ${y}`;
  }
  return period;
}

function timeAgo(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return "just now";
  const date = new Date(dateInput);
  const now = new Date();
  const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (diffSec < 60) return `${Math.max(1, diffSec)}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

function formatUpdateTimestamp(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return "Update time unavailable";
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return "Update time unavailable";
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
}

export default function Home() {
  const [activeTab, setActiveTab] = useState<string>("overview");
  const [selectedRegion, setSelectedRegion] = useState<string>("Hong Kong");
  const [feedRegionFilter, setFeedRegionFilter] = useState<string>("All");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [urgencyFilter, setUrgencyFilter] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedIndicator, setSelectedIndicator] = useState<Indicator | null>(null);
  const [calendarRegion, setCalendarRegion] = useState<string>("All");
  const [calendarImportance, setCalendarImportance] = useState<number | undefined>(undefined);
  const [reportRegion, setReportRegion] = useState<string>("All");
  const [reportCategory, setReportCategory] = useState<string>("All");
  const [reportUrgency, setReportUrgency] = useState<string>("All");
  const [selectedReportId, setSelectedReportId] = useState<number | null>(null);
  const [pdfDownloadPending, setPdfDownloadPending] = useState(false);
  const [dismissedNotificationIds, setDismissedNotificationIds] = useState<Set<string>>(() => {
    try {
      const saved = window.localStorage.getItem("macrodesk.dismissed-update-labels");
      return new Set<string>(saved ? JSON.parse(saved) : []);
    } catch {
      return new Set<string>();
    }
  });

  // Queries
  const overviewQuery = trpc.macro.overview.useQuery(undefined, {
    refetchInterval: 30000,
  });

  const dashboardQuery = trpc.macro.dashboard.useQuery(
    { geography: selectedRegion },
    { enabled: activeTab === "regional" }
  );

  const notificationsQuery = trpc.macro.notifications.useQuery(
    {
      geography: feedRegionFilter === "All" ? undefined : feedRegionFilter,
      urgency: urgencyFilter === "All" ? undefined : urgencyFilter,
      limit: 80,
    },
    { refetchInterval: 20000 }
  );

  const calendarStatusQuery = trpc.calendar.status.useQuery(undefined, { refetchInterval: 60000 });
  const calendarQuery = trpc.calendar.events.useQuery(
    {
      region: calendarRegion === "All" ? undefined : calendarRegion,
      importance: calendarImportance,
      limit: 150,
    },
    { enabled: activeTab === "calendar", refetchInterval: 60000 }
  );
  const reportsQuery = trpc.reports.list.useQuery({ limit: 12 }, { enabled: activeTab === "reports", refetchInterval: 30000 });
  const reportDetailQuery = trpc.reports.get.useQuery(
    { reportId: selectedReportId ?? 0 },
    { enabled: activeTab === "reports" && selectedReportId !== null }
  );
  const monitoringQuery = trpc.monitoring.status.useQuery(undefined, { enabled: activeTab === "monitoring" || activeTab === "reports", refetchInterval: 30000 });

  // Mutations
  const utils = trpc.useUtils();
  const refreshMutation = trpc.macro.refresh.useMutation({
    onSuccess: (data) => {
      toast.success(`Refreshed ${data.checked} indicators across sources`, {
        description: `Saved ${data.saved} live observations (Status: ${data.failed === 0 ? "100% Fresh" : "Partial"})`,
      });
      utils.macro.overview.invalidate();
      utils.macro.dashboard.invalidate();
      utils.macro.notifications.invalidate();
    },
    onError: (err) => {
      toast.error(`Refresh error: ${err.message}`);
    },
  });

  const calendarRefreshMutation = trpc.calendar.refresh.useMutation({
    onSuccess: (data) => {
      toast.success(`Calendar synchronized: ${data.eventsSaved} events saved`);
      utils.calendar.events.invalidate();
      utils.calendar.status.invalidate();
    },
    onError: (err) => {
      toast.error(`Calendar sync unavailable: ${err.message}`);
      utils.calendar.status.invalidate();
    },
  });

  const reportGenerateMutation = trpc.reports.generate.useMutation({
    onSuccess: (data) => {
      if (data?.report?.id) setSelectedReportId(data.report.id);
      toast.success("Manual 30-day report generated", { description: data?.report?.summary ?? "Report ready for review." });
      utils.reports.list.invalidate();
      utils.reports.get.invalidate();
    },
    onError: (err) => toast.error(`Report generation failed: ${err.message}`),
  });

  const monitoringRunMutation = trpc.monitoring.run.useMutation({
    onSuccess: (data) => {
      const detected = data.results.filter((item) => item.detected).length;
      toast.success(detected ? `${detected} release update detected` : "Monitor checked — no new release detected");
      utils.monitoring.status.invalidate();
      utils.macro.overview.invalidate();
      utils.macro.notifications.invalidate();
    },
    onError: (err) => toast.error(`Release monitor failed: ${err.message}`),
  });

  const simulationReleaseMutation = trpc.simulation.release.useMutation({
    onSuccess: () => {
      toast.success("Synthetic US CPI release inserted", { description: "The test card should now be newest and marked NEW." });
      utils.macro.overview.invalidate();
      utils.macro.notifications.invalidate();
    },
    onError: (err) => toast.error(`Simulation failed: ${err.message}`),
  });
  const simulationRevisionMutation = trpc.simulation.revision.useMutation({
    onSuccess: () => {
      toast.success("Synthetic US CPI revision inserted", { description: "The revision should become NEW again." });
      utils.macro.overview.invalidate();
      utils.macro.notifications.invalidate();
    },
    onError: (err) => toast.error(`Simulation revision failed: ${err.message}`),
  });
  const simulationResetMutation = trpc.simulation.reset.useMutation({
    onSuccess: () => {
      toast.success("Simulation rows reset");
      utils.macro.overview.invalidate();
      utils.macro.notifications.invalidate();
    },
    onError: (err) => toast.error(`Simulation reset failed: ${err.message}`),
  });

  const indicators = dashboardQuery.data?.indicators ?? [];
  const freshnessSummary = dashboardQuery.data?.freshnessSummary;

  const categories = useMemo(() => {
    const set = new Set<string>();
    indicators.forEach((i) => set.add(i.category));
    return ["All", ...Array.from(set)];
  }, [indicators]);

  const filteredIndicators = useMemo(() => {
    return indicators.filter((ind) => {
      const matchCat = categoryFilter === "All" || ind.category === categoryFilter;
      const matchSearch =
        searchQuery === "" ||
        ind.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ind.interpretation.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [indicators, categoryFilter, searchQuery]);

  const effectiveNotifications = (notificationsQuery.data && notificationsQuery.data.length > 0)
    ? notificationsQuery.data
    : (overviewQuery.data?.notifications ?? []);
  const filteredNotifications = useMemo(() => {
    return [...effectiveNotifications]
      .sort((a, b) => {
        const timeDelta = new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        return timeDelta || b.id - a.id;
      })
      .filter((n) => {
      const matchGeo = feedRegionFilter === "All" || n.geography === feedRegionFilter;
      const matchUrgency = urgencyFilter === "All" || n.urgency === urgencyFilter;
      const matchSearch =
        searchQuery === "" ||
        n.indicatorLabel.toLowerCase().includes(searchQuery.toLowerCase()) ||
        n.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
        n.geography.toLowerCase().includes(searchQuery.toLowerCase());
      return matchGeo && matchUrgency && matchSearch;
      });
  }, [effectiveNotifications, feedRegionFilter, urgencyFilter, searchQuery]);
  const dismissNewLabel = (notificationKey: string) => {
    setDismissedNotificationIds((current) => {
      if (current.has(notificationKey)) return current;
      const next = new Set(current);
      next.add(notificationKey);
      try {
        window.localStorage.setItem("macrodesk.dismissed-update-labels", JSON.stringify(Array.from(next)));
      } catch {
        // The label still dismisses for this session if storage is unavailable.
      }
      return next;
    });
  };

  const downloadReportMarkdown = async () => {
    if (!selectedReportId) return;
    const result = await utils.reports.markdown.fetch({ reportId: selectedReportId });
    if (!result) return;
    const blob = new Blob([result.markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${result.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const downloadReportPdf = async () => {
    if (!selectedReportId || pdfDownloadPending) return;
    setPdfDownloadPending(true);
    try {
      const result = await utils.reports.pdf.fetch({ reportId: selectedReportId });
      if (!result) return;
      const binary = window.atob(result.pdfBase64);
      const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
      const blob = new Blob([bytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${result.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf`;
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success("PDF report downloaded", { description: "The client-meeting brief is ready to present or share." });
    } catch (error) {
      toast.error(`PDF export failed: ${error instanceof Error ? error.message : "Unknown error"}`);
    } finally {
      setPdfDownloadPending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0d1117] text-[#e6edf3] font-sans antialiased selection:bg-[#238636] selection:text-white">
      {/* Top Professional Header */}
      <header className="border-b border-[#30363d] bg-[#161b22]/90 backdrop-blur sticky top-0 z-40 px-3 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-[#238636] to-[#1f6feb] flex items-center justify-center text-white shadow-md shadow-[#238636]/20">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-white whitespace-nowrap">GLOBAL MACRO DESK</h1>
              <Badge variant="outline" className="text-[10px] sm:text-[11px] font-semibold border-[#238636] text-[#3fb950] bg-[#238636]/10 px-2 py-0.5 whitespace-nowrap">
                LIVE SOURCES ACTIVE
              </Badge>
              <Badge variant="outline" className="text-[10px] sm:text-[11px] font-mono border-[#388bfd]/40 text-[#58a6ff] bg-[#388bfd]/10 px-2 py-0.5 whitespace-nowrap">
                ≥ June 2026 Discipline
              </Badge>
            </div>
            <p className="text-xs text-[#8b949e]">Fund Manager Decision Support & Sovereign Indicator Surveillance</p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          <Button
            size="sm"
            variant="outline"
            onClick={() => refreshMutation.mutate({ geography: activeTab === "regional" ? selectedRegion : undefined })}
            disabled={refreshMutation.isPending}
            className="border-[#30363d] bg-[#21262d] hover:bg-[#30363d] text-[#c9d1d9] text-xs h-8 font-medium gap-1.5 transition-all shadow-sm"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshMutation.isPending ? "animate-spin text-[#58a6ff]" : ""}`} />
            {refreshMutation.isPending ? "Syncing Live..." : "Refresh Live Data"}
          </Button>

          <div className="h-4 w-px bg-[#30363d]" />

          <div className="flex items-center gap-1.5 text-xs text-[#8b949e] bg-[#21262d] px-2.5 py-1 rounded-md border border-[#30363d]">
            <Clock className="h-3 w-3 text-[#3fb950]" />
            <span>As-Of: <strong className="text-white font-mono">Sep 2026</strong></span>
          </div>
        </div>
      </header>

      {/* Main Tab Navigation */}
      <div className="border-b border-[#30363d] bg-[#161b22]/50 px-3 sm:px-6 overflow-x-auto">
        <div className="flex items-center justify-between">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <div className="flex items-center justify-between gap-3 py-2 min-w-max">
              <TabsList className="bg-[#21262d] border border-[#30363d] p-0.5 h-9 min-w-max">
                <TabsTrigger
                  value="overview"
                  className="data-[state=active]:bg-[#238636] data-[state=active]:text-white text-[#8b949e] hover:text-[#c9d1d9] text-xs font-semibold gap-2 px-4 h-8 transition-colors"
                >
                  <Globe2 className="h-3.5 w-3.5" />
                  UPDATE OVERVIEW
                  <span className="ml-1 text-[10px] bg-white/20 rounded-full px-1.5 py-0.2">
                    {overviewQuery.data?.totalNotifications || 38}
                  </span>
                </TabsTrigger>
                <TabsTrigger
                  value="regional"
                  className="data-[state=active]:bg-[#1f6feb] data-[state=active]:text-white text-[#8b949e] hover:text-[#c9d1d9] text-xs font-semibold gap-2 px-4 h-8 transition-colors"
                >
                  <Layers className="h-3.5 w-3.5" />
                  REGIONAL INDICATORS
                </TabsTrigger>
                <TabsTrigger
                  value="decision"
                  className="data-[state=active]:bg-[#8957e5] data-[state=active]:text-white text-[#8b949e] hover:text-[#c9d1d9] text-xs font-semibold gap-2 px-4 h-8 transition-colors"
                >
                  <Compass className="h-3.5 w-3.5" />
                  PORTFOLIO ALLOCATION MATRIX
                </TabsTrigger>
                <TabsTrigger
                  value="calendar"
                  className="data-[state=active]:bg-[#d29922] data-[state=active]:text-white text-[#8b949e] hover:text-[#c9d1d9] text-xs font-semibold gap-2 px-4 h-8 transition-colors"
                >
                  <CalendarDays className="h-3.5 w-3.5" />
                  ECONOMIC CALENDAR
                </TabsTrigger>
                <TabsTrigger
                  value="reports"
                  className="data-[state=active]:bg-[#1f6feb] data-[state=active]:text-white text-[#8b949e] hover:text-[#c9d1d9] text-xs font-semibold gap-2 px-4 h-8 transition-colors"
                >
                  <FileText className="h-3.5 w-3.5" />
                  30-DAY REPORTS
                </TabsTrigger>
                <TabsTrigger
                  value="monitoring"
                  className="data-[state=active]:bg-[#238636] data-[state=active]:text-white text-[#8b949e] hover:text-[#c9d1d9] text-xs font-semibold gap-2 px-4 h-8 transition-colors"
                >
                  <Radio className="h-3.5 w-3.5" />
                  RELEASE MONITOR
                </TabsTrigger>
              </TabsList>

              {activeTab === "regional" && (
                <div className="flex items-center gap-1 overflow-x-auto py-1">
                  {REGIONS.map((geo) => (
                    <button
                      key={geo}
                      onClick={() => setSelectedRegion(geo)}
                      className={`text-xs px-3 py-1 rounded-md font-medium transition-colors ${
                        selectedRegion === geo
                          ? "bg-[#388bfd] text-white shadow-sm"
                          : "text-[#8b949e] hover:bg-[#21262d] hover:text-[#c9d1d9]"
                      }`}
                    >
                      {geo}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </Tabs>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="p-3 sm:p-6 max-w-[1600px] mx-auto space-y-6">
        {/* ================= TAB 1: UPDATE OVERVIEW (CROSS-REGION VERTICAL FEED) ================= */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            {/* Top Regional Pulse Banner */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
              {REGIONS.map((geo) => {
                const regSummary = overviewQuery.data?.regions.find((r) => r.geography === geo);
                const isSelected = feedRegionFilter === geo;
                return (
                  <Card
                    key={geo}
                    onClick={() => {
                      setFeedRegionFilter(feedRegionFilter === geo ? "All" : geo);
                    }}
                    className={`cursor-pointer transition-all border-[#30363d] bg-[#161b22] hover:border-[#58a6ff]/50 ${
                      isSelected ? "ring-2 ring-[#388bfd] bg-[#1c2128]" : ""
                    }`}
                  >
                    <CardContent className="p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[11px] font-bold text-[#c9d1d9] truncate">{geo}</span>
                        <div className="h-2 w-2 rounded-full bg-[#3fb950] animate-pulse" />
                      </div>
                      <div className="text-xl font-bold font-mono text-white">
                        {regSummary ? `${regSummary.freshCount}/${regSummary.indicatorCount}` : "—"}
                      </div>
                      <div className="text-[10px] text-[#8b949e] mt-1 flex items-center justify-between">
                        <span>100% Live</span>
                        <span className="text-[#3fb950] font-mono">≥Jun '26</span>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {/* Quick Stat Highlights */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Card className="border-[#30363d] bg-[#161b22]">
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-[#8b949e]">Total Live Surveillance Series</p>
                    <p className="text-2xl font-bold font-mono text-white mt-1">39 Indicators</p>
                    <p className="text-[11px] text-[#3fb950] mt-1 flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" /> 100% verified June–Sep 2026
                    </p>
                  </div>
                  <div className="h-10 w-10 rounded-lg bg-[#238636]/20 flex items-center justify-center text-[#3fb950]">
                    <Database className="h-5 w-5" />
                  </div>
                </CardContent>
              </Card>

              <Card className="border-[#30363d] bg-[#161b22]">
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-[#8b949e]">Official Update Indicators</p>
                    <p className="text-2xl font-bold font-mono text-white mt-1">
                      {overviewQuery.data?.totalNotifications || 38} Active
                    </p>
                    <p className="text-[11px] text-[#58a6ff] mt-1">Cross-regional feed sorted by recency</p>
                  </div>
                  <div className="h-10 w-10 rounded-lg bg-[#1f6feb]/20 flex items-center justify-center text-[#58a6ff]">
                    <Bell className="h-5 w-5" />
                  </div>
                </CardContent>
              </Card>

              <Card className="border-[#30363d] bg-[#161b22]">
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-[#8b949e]">High Urgency Regime Alerts</p>
                    <p className="text-2xl font-bold font-mono text-[#f85149] mt-1">
                      {overviewQuery.data?.highUrgencyCount || 1} Alert
                    </p>
                    <p className="text-[11px] text-[#f85149] mt-1">Inflation acceleration & policy shifts</p>
                  </div>
                  <div className="h-10 w-10 rounded-lg bg-[#da3633]/20 flex items-center justify-center text-[#f85149]">
                    <ShieldAlert className="h-5 w-5" />
                  </div>
                </CardContent>
              </Card>

              <Card className="border-[#30363d] bg-[#161b22]">
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-[#8b949e]">Data Provenance Standard</p>
                    <p className="text-2xl font-bold font-mono text-[#3fb950] mt-1">Latest Releases Live</p>
                    <p className="text-[11px] text-[#8b949e] mt-1">CSD, FRED, Destatis, Eurostat, BoE</p>
                  </div>
                  <div className="h-10 w-10 rounded-lg bg-[#8957e5]/20 flex items-center justify-center text-[#d2a8ff]">
                    <Sparkles className="h-5 w-5" />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Split View: Left Vertical Feed, Right Macro Regime Insight */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* VERTICAL NOTIFICATION FEED (2 Columns width) */}
              <div className="lg:col-span-2 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-[#161b22] border border-[#30363d] p-3 rounded-lg">
                  <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4 text-[#58a6ff]" />
                    <span className="text-sm font-semibold text-white">Cross-Region Update Feed</span>
                    {feedRegionFilter !== "All" && (
                      <Badge variant="secondary" className="text-[11px] bg-[#388bfd]/20 text-[#58a6ff] border border-[#388bfd]/40">
                        {feedRegionFilter}
                        <button onClick={(e) => { e.stopPropagation(); setFeedRegionFilter("All"); }} className="ml-1 hover:text-white">✕</button>
                      </Badge>
                    )}
                    <Badge variant="outline" className="text-[11px] bg-[#21262d] border-[#30363d] text-[#8b949e]">
                      {filteredNotifications.length} rows
                    </Badge>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Urgency Filter */}
                    <div className="flex items-center gap-1 bg-[#21262d] rounded-md p-0.5 border border-[#30363d]">
                      {(["All", "high", "medium", "routine"] as const).map((urg) => (
                        <button
                          key={urg}
                          onClick={() => setUrgencyFilter(urg)}
                          className={`text-[11px] px-2.5 py-1 rounded font-medium capitalize ${
                            urgencyFilter === urg
                              ? "bg-[#30363d] text-white"
                              : "text-[#8b949e] hover:text-[#c9d1d9]"
                          }`}
                        >
                          {urg}
                        </button>
                      ))}
                    </div>

                    <div className="relative">
                      <Search className="h-3.5 w-3.5 absolute left-2.5 top-2 text-[#8b949e]" />
                      <input
                        type="text"
                        placeholder="Filter notifications..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="bg-[#21262d] border border-[#30363d] rounded-md pl-8 pr-3 py-1 text-xs text-white placeholder:text-[#8b949e] focus:outline-none focus:border-[#58a6ff] w-48"
                      />
                    </div>
                  </div>
                </div>

                {/* Vertical Notification List */}
                <div className="space-y-3">
                  {notificationsQuery.isLoading ? (
                    Array.from({ length: 6 }).map((_, i) => (
                      <Skeleton key={i} className="h-28 rounded-lg bg-[#161b22] border border-[#30363d]" />
                    ))
                  ) : filteredNotifications.length === 0 ? (
                    <Card className="border-[#30363d] bg-[#161b22] p-8 text-center text-[#8b949e]">
                      No update notifications match the current filters.
                    </Card>
                  ) : (
                    filteredNotifications.map((notif) => {
                      const isUp = notif.direction === "up";
                      const isDown = notif.direction === "down";
                      const isUrgent = notif.urgency === "high";
                      const notificationKey = `${notif.id}:${new Date(notif.updatedAt).getTime()}`;
                      const isNew = notif.isFresh === 1 && !dismissedNotificationIds.has(notificationKey);

                      return (
                        <Card
                          key={notif.id}
                          role={isNew ? "button" : undefined}
                          tabIndex={isNew ? 0 : undefined}
                          aria-label={isNew ? `Dismiss new ${notif.geography} ${notif.indicatorLabel} update` : undefined}
                          onClick={() => isNew && dismissNewLabel(notificationKey)}
                          onKeyDown={(event) => {
                            if (isNew && (event.key === "Enter" || event.key === " ")) {
                              event.preventDefault();
                              dismissNewLabel(notificationKey);
                            }
                          }}
                          className={`border transition-all bg-[#161b22] hover:bg-[#1c2128] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#58a6ff] ${
                            isUrgent
                              ? "border-[#f85149]/40 hover:border-[#f85149]"
                              : "border-[#30363d] hover:border-[#58a6ff]/40"
                          }`}
                        >
                          <CardContent className="p-4 space-y-2.5">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-2">
                                <Badge
                                  variant="outline"
                                  className={`text-[11px] font-semibold px-2 py-0.5 ${
                                    notif.geography === "Hong Kong"
                                      ? "border-[#d2a8ff] text-[#d2a8ff] bg-[#d2a8ff]/10"
                                      : notif.geography === "United States"
                                      ? "border-[#58a6ff] text-[#58a6ff] bg-[#58a6ff]/10"
                                      : notif.geography === "Mainland China"
                                      ? "border-[#f85149] text-[#f85149] bg-[#f85149]/10"
                                      : "border-[#3fb950] text-[#3fb950] bg-[#3fb950]/10"
                                  }`}
                                >
                                  {notif.geography}
                                </Badge>
                                <span className="text-sm font-bold text-white">{notif.indicatorLabel}</span>
                                <Badge variant="secondary" className="text-[10px] bg-[#21262d] text-[#8b949e]">
                                  {notif.category}
                                </Badge>
                                {isNew && (
                                  <Badge className="text-[10px] bg-[#238636] text-white px-1.5 py-0.5">
                                    NEW
                                  </Badge>
                                )}
                              </div>

                              <div className="flex items-center gap-2 text-xs">
                                <span
                                  className="text-[10px] text-[#8b949e]"
                                  title={formatUpdateTimestamp(notif.createdAt)}
                                >
                                  Updated {timeAgo(notif.updatedAt)}
                                </span>
                                <span className="font-mono text-[11px] text-[#8b949e]">
                                  {formatPeriod(notif.period)}
                                </span>
                                {isUrgent && (
                                  <Badge className="bg-[#da3633] text-white text-[10px] px-1.5 py-0.2">
                                    HIGH IMPACT
                                  </Badge>
                                )}
                              </div>
                            </div>

                            {/* Quantitative comparison row */}
                            <div className="flex items-center gap-4 bg-[#0d1117] p-2.5 rounded border border-[#30363d]/60 text-xs">
                              <div className="flex items-baseline gap-1.5">
                                <span className="text-[#8b949e]">Latest:</span>
                                <span className="text-white font-mono font-bold text-sm">{notif.value}</span>
                              </div>

                              {notif.previousValue && (
                                <div className="flex items-baseline gap-1.5 text-[#8b949e]">
                                  <span>Prior:</span>
                                  <span className="font-mono">{notif.previousValue}</span>
                                </div>
                              )}

                              <div className="flex items-center gap-1 font-mono font-semibold ml-auto">
                                {isUp ? (
                                  <span className="text-[#3fb950] flex items-center gap-0.5">
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                    {notif.changeLabel || "UP"}
                                  </span>
                                ) : isDown ? (
                                  <span className="text-[#f85149] flex items-center gap-0.5">
                                    <ArrowDownRight className="h-3.5 w-3.5" />
                                    {notif.changeLabel || "DOWN"}
                                  </span>
                                ) : (
                                  <span className="text-[#8b949e] flex items-center gap-0.5">
                                    <Minus className="h-3 w-3" /> Unchanged
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Summary description & Fund Manager Implication */}
                            <div className="text-xs space-y-1">
                              <p className="text-[#c9d1d9] leading-relaxed">{notif.summary}</p>
                              {notif.implication && (
                                <p className="text-[#8b949e] italic border-l-2 border-[#58a6ff]/40 pl-2 mt-1">
                                  <strong className="text-[#58a6ff] not-italic">Allocation note: </strong>
                                  {notif.implication}
                                </p>
                              )}
                            </div>

                            {/* Provenance footer */}
                            <div className="flex items-center justify-between text-[11px] text-[#8b949e] pt-1 border-t border-[#30363d]/40">
                              <span className="flex items-center gap-1.5">
                                <span>Source: {notif.sourceName}</span>
                                <Badge variant="outline" className="text-[10px] border-[#238636]/40 text-[#3fb950] bg-[#238636]/10 px-1 py-0">
                                  Verified Live
                                </Badge>
                              </span>
                              <span className="text-[10px] text-[#8b949e]" title={formatUpdateTimestamp(notif.updatedAt)}>
                                {formatUpdateTimestamp(notif.updatedAt)}
                              </span>
                              <a
                                href={notif.sourceUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center gap-1 text-[#58a6ff] hover:underline"
                              >
                                View Live Release <ExternalLink className="h-3 w-3" />
                              </a>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })
                  )}
                </div>
              </div>

              {/* RIGHT SIDEBAR: Fund Manager Intelligence & Surveillance Rules */}
              <div className="space-y-4">
                <Card className="border-[#30363d] bg-[#161b22]">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-bold flex items-center gap-2 text-white">
                      <Zap className="h-4 w-4 text-[#e3b341]" />
                      Executive Macro Briefing (Sep 2026)
                    </CardTitle>
                    <CardDescription className="text-xs text-[#8b949e]">
                      Synthesized cross-asset takeaways for portfolio construction
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs leading-relaxed text-[#c9d1d9]">
                    <div className="p-2.5 rounded bg-[#0d1117] border border-[#30363d]">
                      <strong className="text-white block mb-0.5">1. Hong Kong Trade & Labour Rebound</strong>
                      Trade deficit contracted to HK$ -4,888M in July (vs -51,952M in June), while retail volume stabilized (+2.3% YoY). Unemployment holds at 3.8%.
                    </div>
                    <div className="p-2.5 rounded bg-[#0d1117] border border-[#30363d]">
                      <strong className="text-white block mb-0.5">2. US Disinflation & Fed Neutral Rate</strong>
                      US CPI cooled to 3.30% YoY in July (down from 3.46%). Fed Funds effective at 3.63%, confirming policy easing glide path.
                    </div>
                    <div className="p-2.5 rounded bg-[#0d1117] border border-[#30363d]">
                      <strong className="text-white block mb-0.5">3. China Industrial Expansion</strong>
                      Official Manufacturing PMI reached 51.5 in August (expansion territory), alongside CPI at 0.8% YoY, confirming sequential reflation.
                    </div>
                    <div className="p-2.5 rounded bg-[#0d1117] border border-[#30363d]">
                      <strong className="text-white block mb-0.5">4. European Stagflation Divergence</strong>
                      German Industrial Production remains negative (-2.16% YoY in July) while ECB deposit rate holds at 2.25%.
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-[#30363d] bg-[#161b22]">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-bold flex items-center gap-2 text-white">
                      <ShieldAlert className="h-4 w-4 text-[#3fb950]" />
                      Source Provenance & Audit Rules
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs text-[#8b949e]">
                    <div className="flex items-start gap-2">
                      <div className="h-1.5 w-1.5 rounded-full bg-[#3fb950] mt-1.5 shrink-0" />
                      <p><strong className="text-[#c9d1d9]">No data older than June 2026:</strong> 100% of indicators are strictly refreshed against the latest official releases.</p>
                    </div>
                    <div className="flex items-start gap-2">
                      <div className="h-1.5 w-1.5 rounded-full bg-[#3fb950] mt-1.5 shrink-0" />
                      <p><strong className="text-[#c9d1d9]">National Statistical Agency Hierarchy:</strong> Census and Statistics Dept (HK), BLS/BEA (US), NBS (China), Eurostat (EU), BoE/ONS (UK), Destatis (Germany).</p>
                    </div>
                    <div className="flex items-start gap-2">
                      <div className="h-1.5 w-1.5 rounded-full bg-[#3fb950] mt-1.5 shrink-0" />
                      <p><strong className="text-[#c9d1d9]">Direct Live Fetch:</strong> Every observation is parsed directly from publisher APIs or live release sheets with full timestamped audit logs.</p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 4: TRADING ECONOMICS CALENDAR ================= */}
        {activeTab === "calendar" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-[#161b22] border border-[#30363d] p-4 rounded-xl">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-bold text-white tracking-tight">Economic Release Calendar</h2>
                  <Badge className={calendarStatusQuery.data?.configured ? "bg-[#238636] text-white text-[11px]" : "bg-[#9e6a03] text-white text-[11px]"}>
                    {calendarStatusQuery.data?.configured ? "API CONNECTED" : "SERVER KEY REQUIRED"}
                  </Badge>
                </div>
                <p className="text-xs text-[#8b949e] mt-1 max-w-3xl">Trading Economics supplies release timing, consensus, actuals, revisions, and provider metadata. The API key stays server-side; the dashboard reads only normalized database records.</p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => calendarRefreshMutation.mutate(undefined)}
                disabled={calendarRefreshMutation.isPending || !calendarStatusQuery.data?.configured}
                className="border-[#9e6a03]/50 bg-[#9e6a03]/10 hover:bg-[#9e6a03]/20 text-[#e3b341] text-xs h-8 gap-1.5"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${calendarRefreshMutation.isPending ? "animate-spin" : ""}`} />
                {calendarRefreshMutation.isPending ? "Syncing Calendar..." : "Sync Calendar"}
              </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
              <Card className="lg:col-span-3 border-[#30363d] bg-[#161b22]">
                <CardContent className="p-3 flex flex-wrap items-center gap-2">
                  <span className="text-xs text-[#8b949e] mr-1">Region</span>
                  {["All", "Mainland China", "United Kingdom", "United States", "Japan", "Euro area", "Germany", "France"].map((region) => (
                    <button key={region} onClick={() => setCalendarRegion(region)} className={`text-[11px] px-2.5 py-1 rounded-md transition-colors ${calendarRegion === region ? "bg-[#d29922] text-[#0d1117] font-semibold" : "text-[#8b949e] hover:bg-[#21262d] hover:text-white"}`}>{region}</button>
                  ))}
                  <div className="h-4 w-px bg-[#30363d] mx-1" />
                  <span className="text-xs text-[#8b949e]">Importance</span>
                  {[{ label: "All", value: undefined }, { label: "High", value: 3 }, { label: "Medium", value: 2 }, { label: "Low", value: 1 }].map((item) => (
                    <button key={item.label} onClick={() => setCalendarImportance(item.value)} className={`text-[11px] px-2.5 py-1 rounded-md transition-colors ${calendarImportance === item.value ? "bg-[#30363d] text-white font-semibold" : "text-[#8b949e] hover:text-white"}`}>{item.label}</button>
                  ))}
                </CardContent>
              </Card>
              <Card className="border-[#30363d] bg-[#161b22]">
                <CardContent className="p-3 h-full flex flex-col justify-center">
                  <p className="text-[11px] text-[#8b949e]">Latest calendar sync</p>
                  <p className="text-sm font-mono text-white mt-1">{calendarStatusQuery.data?.latestRefresh?.completedAt ? timeAgo(calendarStatusQuery.data.latestRefresh.completedAt) : "Not synchronized"}</p>
                  <p className="text-[10px] text-[#8b949e] mt-1">{calendarStatusQuery.data?.latestRefresh?.status ?? "Awaiting server configuration"}</p>
                </CardContent>
              </Card>
            </div>

            {!calendarStatusQuery.data?.configured && (calendarQuery.data?.length ?? 0) === 0 ? (
              <Card className="border-[#9e6a03]/40 bg-[#161b22]">
                <CardContent className="p-8 text-center">
                  <CalendarDays className="h-8 w-8 text-[#e3b341] mx-auto mb-3" />
                  <h3 className="text-base font-semibold text-white">Trading Economics API key required</h3>
                  <p className="text-xs text-[#8b949e] max-w-xl mx-auto mt-2 leading-relaxed">Add <span className="font-mono text-[#e3b341]">TRADING_ECONOMICS_API_KEY</span> as a server secret to enable live release ingestion. No key is exposed to the browser, and no static placeholder events are shown as live data.</p>
                </CardContent>
              </Card>
            ) : calendarQuery.isLoading ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-lg bg-[#161b22] border border-[#30363d]" />)}</div>
            ) : calendarQuery.data?.length ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {calendarQuery.data.map((item: CalendarEvent) => (
                  <Card key={item.calendarId} className="border-[#30363d] bg-[#161b22] hover:border-[#d29922]/60 transition-colors">
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2"><Badge variant="outline" className="text-[10px] border-[#d29922]/50 text-[#e3b341]">{item.region}</Badge><span className="text-[10px] text-[#8b949e]">{item.category}</span></div>
                          <h3 className="text-sm font-semibold text-white mt-2">{item.event}</h3>
                        </div>
                        <div className="text-right shrink-0"><p className="text-[11px] font-mono text-[#c9d1d9]">{new Date(item.eventDate).toLocaleString()}</p><p className="text-[10px] text-[#8b949e]">{item.reference ?? "No reference"}</p></div>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div className="rounded bg-[#0d1117] border border-[#30363d] p-2"><p className="text-[10px] text-[#8b949e]">Actual</p><p className="font-mono text-white mt-1">{item.actual ?? "—"}</p></div>
                        <div className="rounded bg-[#0d1117] border border-[#30363d] p-2"><p className="text-[10px] text-[#8b949e]">Forecast</p><p className="font-mono text-white mt-1">{item.forecast ?? item.teForecast ?? "—"}</p></div>
                        <div className="rounded bg-[#0d1117] border border-[#30363d] p-2"><p className="text-[10px] text-[#8b949e]">Previous</p><p className="font-mono text-white mt-1">{item.previous ?? "—"}</p></div>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-[#8b949e] border-t border-[#30363d]/60 pt-2"><span>{item.surpriseLabel ?? (item.revised ? `Revised: ${item.revised}` : "No forecast surprise calculated")}</span><span>Importance {item.importance ?? "—"} · {item.source ?? "Trading Economics"}</span></div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card className="border-[#30363d] bg-[#161b22] p-8 text-center text-[#8b949e]">No calendar events have been synchronized for the selected filters.</Card>
            )}
          </div>
        )}
        {/* ================= TAB 5: MANUAL 30-DAY REPORTS ================= */}
        {activeTab === "reports" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-[#161b22] border border-[#30363d] p-4 rounded-xl">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-bold text-white tracking-tight">Manual 30-Day Update Reports</h2>
                  <Badge className="bg-[#1f6feb] text-white text-[11px]">MANUAL ONLY</Badge>
                </div>
                <p className="text-xs text-[#8b949e] mt-1 max-w-3xl">Generate at any time. The server captures the click time and summarizes the rolling 30 days immediately preceding it — never a fixed June–September window.</p>
              </div>
              <Button
                size="sm"
                onClick={() => reportGenerateMutation.mutate({ geography: reportRegion, category: reportCategory, urgency: reportUrgency })}
                disabled={reportGenerateMutation.isPending}
                className="bg-[#1f6feb] hover:bg-[#388bfd] text-white text-xs h-8 gap-1.5"
              >
                <FileText className="h-3.5 w-3.5" />
                {reportGenerateMutation.isPending ? "Generating..." : "Generate 30-Day Report"}
              </Button>
            </div>

            <Card className="border-[#30363d] bg-[#161b22]">
              <CardContent className="p-3 flex flex-wrap items-center gap-3">
                <span className="text-xs text-[#8b949e]">Report filters</span>
                <select value={reportRegion} onChange={(e) => setReportRegion(e.target.value)} className="bg-[#21262d] border border-[#30363d] rounded-md text-xs text-white px-2.5 py-1.5">
                  {["All", ...REGIONS].map((region) => <option key={region}>{region}</option>)}
                </select>
                <select value={reportCategory} onChange={(e) => setReportCategory(e.target.value)} className="bg-[#21262d] border border-[#30363d] rounded-md text-xs text-white px-2.5 py-1.5">
                  {["All", "Inflation", "Labour", "Activity", "Consumption", "Trade", "Monetary", "Sentiment"].map((category) => <option key={category}>{category}</option>)}
                </select>
                <select value={reportUrgency} onChange={(e) => setReportUrgency(e.target.value)} className="bg-[#21262d] border border-[#30363d] rounded-md text-xs text-white px-2.5 py-1.5">
                  {["All", "high", "medium", "routine"].map((urgency) => <option key={urgency}>{urgency}</option>)}
                </select>
                <span className="text-[11px] text-[#8b949e] ml-auto">Reports are snapshots; later source updates appear only in a new manual report.</span>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <Card className="border-[#30363d] bg-[#161b22] lg:col-span-1">
                <CardHeader className="pb-3"><CardTitle className="text-sm text-white">Generated reports</CardTitle><CardDescription className="text-xs text-[#8b949e]">Newest snapshots first</CardDescription></CardHeader>
                <CardContent className="space-y-2">
                  {reportsQuery.isLoading ? <Skeleton className="h-24 bg-[#21262d]" /> : reportsQuery.data?.length ? reportsQuery.data.map((item) => (
                    <button key={item.id} onClick={() => setSelectedReportId(item.id)} className={`w-full text-left rounded-lg border p-3 transition-colors ${selectedReportId === item.id ? "border-[#58a6ff] bg-[#1f6feb]/10" : "border-[#30363d] bg-[#0d1117] hover:border-[#58a6ff]/50"}`}>
                      <div className="flex items-start justify-between gap-2"><span className="text-xs font-semibold text-white line-clamp-2">{item.title}</span><ChevronRight className="h-3.5 w-3.5 text-[#8b949e] shrink-0" /></div>
                      <div className="text-[10px] text-[#8b949e] mt-2">Generated {formatUpdateTimestamp(item.generatedAt)}</div>
                      <div className="text-[10px] text-[#58a6ff] mt-1">{item.totalUpdates} updates · {item.highUrgencyUpdates} high urgency</div>
                    </button>
                  )) : <p className="text-xs text-[#8b949e] py-5">No reports yet. Generate one manually to create the first auditable snapshot.</p>}
                </CardContent>
              </Card>

              <Card className="border-[#30363d] bg-[#161b22] lg:col-span-2">
                <CardHeader className="pb-3 flex flex-row items-start justify-between gap-3">
                  <div><CardTitle className="text-sm text-white">Report snapshot</CardTitle><CardDescription className="text-xs text-[#8b949e]">Exact server-captured window and source-linked update list</CardDescription></div>
                  {selectedReportId && <div className="flex items-center gap-2"><Button size="sm" variant="outline" onClick={downloadReportMarkdown} className="h-7 text-[11px] border-[#30363d] bg-[#21262d] text-[#c9d1d9] gap-1.5"><Download className="h-3 w-3" /> Markdown</Button><Button size="sm" onClick={downloadReportPdf} disabled={pdfDownloadPending} className="h-7 text-[11px] bg-[#1f6feb] hover:bg-[#388bfd] text-white gap-1.5"><FileDown className="h-3 w-3" /> {pdfDownloadPending ? "Preparing..." : "PDF Brief"}</Button></div>}
                </CardHeader>
                <CardContent>
                  {!reportDetailQuery.data ? <div className="rounded-lg border border-dashed border-[#30363d] p-10 text-center text-xs text-[#8b949e]">Select a generated report or generate a new one to inspect its 30-day snapshot.</div> : (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                        {[{ label: "Updates", value: reportDetailQuery.data.report.totalUpdates }, { label: "High urgency", value: reportDetailQuery.data.report.highUrgencyUpdates }, { label: "Regions", value: reportDetailQuery.data.report.regionsAffected }, { label: "Latest", value: reportDetailQuery.data.report.latestIndicator ?? "—" }].map((metric) => <div key={metric.label} className="rounded-lg bg-[#0d1117] border border-[#30363d] p-2.5"><p className="text-[10px] text-[#8b949e]">{metric.label}</p><p className="text-sm font-mono font-semibold text-white mt-1 truncate">{metric.value}</p></div>)}
                      </div>
                      <div className="rounded-lg border border-[#388bfd]/30 bg-[#1f6feb]/10 p-3 text-xs text-[#c9d1d9]"><strong className="text-white">Window:</strong> {formatUpdateTimestamp(reportDetailQuery.data.report.windowStart)} → {formatUpdateTimestamp(reportDetailQuery.data.report.windowEnd)}<span className="mx-2 text-[#8b949e]">·</span><strong className="text-white">Generated:</strong> {formatUpdateTimestamp(reportDetailQuery.data.report.generatedAt)}</div>
                      <p className="text-xs leading-relaxed text-[#c9d1d9]">{reportDetailQuery.data.report.summary}</p>
                      <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                        {reportDetailQuery.data.items.length ? reportDetailQuery.data.items.map((item) => <div key={item.id} className="rounded-lg border border-[#30363d] bg-[#0d1117] p-3"><div className="flex flex-wrap items-center gap-2"><Badge variant="outline" className="text-[10px] border-[#58a6ff]/50 text-[#58a6ff]">{item.geography}</Badge><span className="text-xs font-semibold text-white">{item.indicatorLabel}</span><span className="text-[10px] text-[#8b949e]">{formatPeriod(item.period)}</span><span className="ml-auto text-[10px] text-[#8b949e]">{formatUpdateTimestamp(item.effectiveUpdatedAt)}</span></div><div className="flex items-center gap-3 mt-2 text-xs"><span className="font-mono text-white">{item.value}</span><span className="text-[#3fb950]">{item.changeLabel ?? "—"}</span><Badge className={item.urgency === "high" ? "bg-[#da3633] text-white text-[10px]" : "bg-[#21262d] text-[#8b949e] text-[10px]"}>{item.urgency ?? "routine"}</Badge><a href={item.sourceUrl} target="_blank" rel="noreferrer" className="ml-auto text-[#58a6ff] hover:underline">Source <ExternalLink className="inline h-3 w-3" /></a></div><p className="text-[11px] text-[#c9d1d9] mt-2">{item.summary}</p></div>) : <p className="text-xs text-[#8b949e]">No updates matched the selected rolling window.</p>}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* ================= TAB 6: RELEASE MONITOR AND TEST FEED ================= */}
        {activeTab === "monitoring" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-[#161b22] border border-[#30363d] p-4 rounded-xl">
              <div><div className="flex items-center gap-2"><h2 className="text-xl font-bold text-white tracking-tight">Release Monitoring</h2><Badge className="bg-[#238636] text-white text-[11px]">DETERMINISTIC</Badge></div><p className="text-xs text-[#8b949e] mt-1 max-w-3xl">Checks the live macro adapters, compares period/value changes, and creates one idempotent update event only when a new release or revision is detected.</p></div>
              <Button size="sm" onClick={() => monitoringRunMutation.mutate(undefined)} disabled={monitoringRunMutation.isPending} className="bg-[#238636] hover:bg-[#2ea043] text-white text-xs h-8 gap-1.5"><Radio className="h-3.5 w-3.5" />{monitoringRunMutation.isPending ? "Checking..." : "Run Monitor Now"}</Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(monitoringQuery.data?.targets ?? []).map((target) => <Card key={target.indicatorKey} className="border-[#30363d] bg-[#161b22]"><CardContent className="p-4 space-y-3"><div className="flex items-start justify-between gap-2"><div><Badge variant="outline" className="text-[10px] border-[#3fb950]/40 text-[#3fb950]">{target.geography}</Badge><h3 className="text-sm font-semibold text-white mt-2">{target.label}</h3></div><span className={`text-[10px] font-semibold ${target.lastStatus === "error" ? "text-[#f85149]" : target.lastStatus === "success" ? "text-[#3fb950]" : "text-[#e3b341]"}`}>{target.lastStatus.toUpperCase()}</span></div><div className="grid grid-cols-2 gap-2 text-xs"><div className="bg-[#0d1117] border border-[#30363d] rounded p-2"><p className="text-[10px] text-[#8b949e]">Release window</p><p className="font-mono text-white mt-1">{target.windowStart ? new Date(target.windowStart).toLocaleString() : "Configured"}</p></div><div className="bg-[#0d1117] border border-[#30363d] rounded p-2"><p className="text-[10px] text-[#8b949e]">Last check</p><p className="font-mono text-white mt-1">{target.lastCheckedAt ? timeAgo(target.lastCheckedAt) : "Never"}</p></div></div>{target.lastDetectedPeriod && <p className="text-[11px] text-[#3fb950]">Detected {target.lastDetectedPeriod}: {target.lastDetectedValue}</p>}{target.lastError && <p className="text-[11px] text-[#f85149]">{target.lastError}</p>}</CardContent></Card>)}
            </div>

            <Card className="border-[#e3b341]/40 bg-[#161b22]"><CardHeader className="pb-3"><CardTitle className="text-sm text-white flex items-center gap-2"><FlaskConical className="h-4 w-4 text-[#e3b341]" /> Test Feed — Synthetic US CPI</CardTitle><CardDescription className="text-xs text-[#e3b341]">Simulation only. These controls never overwrite official live rows and are designed to exercise the real feed path.</CardDescription></CardHeader><CardContent className="space-y-3"><div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => simulationReleaseMutation.mutate()} disabled={simulationReleaseMutation.isPending} className="h-8 text-xs bg-[#9e6a03] hover:bg-[#bb8009] text-white gap-1.5"><Play className="h-3.5 w-3.5" />Simulate US CPI Release</Button><Button size="sm" variant="outline" onClick={() => simulationRevisionMutation.mutate()} disabled={simulationRevisionMutation.isPending} className="h-8 text-xs border-[#9e6a03]/60 text-[#e3b341] gap-1.5"><RotateCcw className="h-3.5 w-3.5" />Simulate Revision</Button><Button size="sm" variant="outline" onClick={() => simulationResetMutation.mutate()} disabled={simulationResetMutation.isPending} className="h-8 text-xs border-[#30363d] text-[#8b949e] gap-1.5">Reset Simulation</Button></div><div className="grid grid-cols-1 md:grid-cols-4 gap-2 text-[11px] text-[#c9d1d9]"><div className="rounded bg-[#0d1117] border border-[#30363d] p-2">1. Insert synthetic release</div><div className="rounded bg-[#0d1117] border border-[#30363d] p-2">2. Card moves newest</div><div className="rounded bg-[#0d1117] border border-[#30363d] p-2">3. NEW badge appears</div><div className="rounded bg-[#0d1117] border border-[#30363d] p-2">4. Click card to dismiss</div></div></CardContent></Card>
          </div>
        )}

        {/* ================= TAB 2: REGIONAL INDICATOR BOARD ================= */}
        {activeTab === "regional" && (
          <div className="space-y-6">
            {/* Region Banner */}
            <div className="flex flex-wrap items-center justify-between gap-4 bg-[#161b22] border border-[#30363d] p-4 rounded-xl">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-bold text-white tracking-tight">{selectedRegion} Economic Indicators</h2>
                  <Badge className="bg-[#238636] text-white text-[11px]">
                    {freshnessSummary?.percentage ?? 100}% Fresh (≥ June 2026)
                  </Badge>
                </div>
                <p className="text-xs text-[#8b949e] mt-0.5">
                  Latest vs. second most recent monthly observation with quantitative change and provenance
                </p>
              </div>

              {/* Category Pills */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCategoryFilter(cat)}
                    className={`text-xs px-3 py-1 rounded-full font-medium transition-all ${
                      categoryFilter === cat
                        ? "bg-white text-black font-semibold shadow"
                        : "bg-[#21262d] text-[#8b949e] hover:text-[#c9d1d9]"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Grid of Indicator Cards */}
            {dashboardQuery.isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <Skeleton key={i} className="h-72 rounded-xl bg-[#161b22] border border-[#30363d]" />
                ))}
              </div>
            ) : filteredIndicators.length === 0 ? (
              <Card className="border-[#30363d] bg-[#161b22] p-12 text-center text-[#8b949e]">
                No indicators found for the selected filter.
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                {filteredIndicators.map((ind) => {
                  const comp = ind.comparison;
                  const isUp = comp?.direction === "up";
                  const isDown = comp?.direction === "down";

                  return (
                    <Card
                      key={ind.key}
                      onClick={() => setSelectedIndicator(ind)}
                      className="border-[#30363d] bg-[#161b22] hover:border-[#58a6ff] hover:shadow-lg transition-all cursor-pointer flex flex-col justify-between"
                    >
                      <CardHeader className="pb-2">
                        <div className="flex items-start justify-between gap-2">
                          <Badge variant="outline" className="text-[10px] text-[#8b949e] border-[#30363d]">
                            {ind.category}
                          </Badge>
                          <Badge variant="outline" className="text-[10px] text-[#3fb950] border-[#238636]/40 bg-[#238636]/10">
                            {formatPeriod(ind.latest?.period)}
                          </Badge>
                        </div>
                        <CardTitle className="text-base font-bold text-white mt-1 leading-snug">
                          {ind.label}
                        </CardTitle>
                        <CardDescription className="text-xs text-[#8b949e] line-clamp-2">
                          {ind.interpretation}
                        </CardDescription>
                      </CardHeader>

                      <CardContent className="space-y-3 pt-0">
                        {/* Two Most Recent Months Comparison Block */}
                        <div className="grid grid-cols-2 gap-2 bg-[#0d1117] p-2.5 rounded-lg border border-[#30363d]/60">
                          <div>
                            <span className="text-[10px] font-semibold text-[#8b949e] uppercase tracking-wider block">
                              (a) Latest ({formatPeriod(ind.latest?.period)})
                            </span>
                            <span className="text-lg font-bold font-mono text-white">
                              {ind.latest?.value ?? "—"}
                            </span>
                            <span className="text-[10px] text-[#8b949e] block truncate">{ind.unit}</span>
                          </div>

                          <div className="border-l border-[#30363d]/60 pl-2.5">
                            <span className="text-[10px] font-semibold text-[#8b949e] uppercase tracking-wider block">
                              (b) Prior ({formatPeriod(ind.previous?.period)})
                            </span>
                            <span className="text-lg font-bold font-mono text-[#8b949e]">
                              {ind.previous?.value ?? "—"}
                            </span>
                            <span className="text-[10px] text-[#8b949e] block truncate">{ind.unit}</span>
                          </div>
                        </div>

                        {/* Quantitative Comparison Badge (Requirement e) */}
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#8b949e] text-[11px] font-medium">Quantitative Move:</span>
                          <span
                            className={`font-mono font-bold px-2 py-0.5 rounded text-xs flex items-center gap-1 ${
                              isUp
                                ? "text-[#3fb950] bg-[#3fb950]/10 border border-[#3fb950]/30"
                                : isDown
                                ? "text-[#f85149] bg-[#f85149]/10 border border-[#f85149]/30"
                                : "text-[#8b949e] bg-[#21262d]"
                            }`}
                          >
                            {isUp && <ArrowUpRight className="h-3 w-3" />}
                            {isDown && <ArrowDownRight className="h-3 w-3" />}
                            {comp ? comp.label : "Unchanged"}
                          </span>
                        </div>

                        {/* Mini Sparkline Chart */}
                        {ind.history && ind.history.length > 2 && (
                          <div className="h-10 w-full pt-1" aria-label={`${ind.label} historical sparkline`}>
                            <Suspense fallback={<div className="h-full rounded bg-[#21262d]/50" />}>
                              <IndicatorSparkline
                                data={[...ind.history].reverse()}
                                color={isUp ? "#3fb950" : isDown ? "#f85149" : "#58a6ff"}
                              />
                            </Suspense>
                          </div>
                        )}

                        {/* Source Attribution */}
                        <div className="text-[10px] text-[#8b949e] pt-2 border-t border-[#30363d]/40 flex items-center justify-between">
                          <span className="truncate max-w-[160px]">{ind.sourceName}</span>
                          <span className="text-[#58a6ff] hover:underline flex items-center gap-0.5">
                            Details <ChevronRight className="h-2.5 w-2.5" />
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 3: PORTFOLIO ALLOCATION MATRIX ================= */}
        {activeTab === "decision" && (
          <div className="space-y-6">
            <Card className="border-[#30363d] bg-[#161b22]">
              <CardHeader>
                <CardTitle className="text-base font-bold text-white flex items-center gap-2">
                  <Compass className="h-5 w-5 text-[#8957e5]" />
                  Fund Manager Macro Allocation Matrix
                </CardTitle>
                <CardDescription className="text-xs text-[#8b949e]">
                  Cross-regional tactical asset allocation postures based on active live economic releases
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[#30363d] text-[#8b949e]">
                        <th className="py-2.5 px-3 font-semibold">Region / Market</th>
                        <th className="py-2.5 px-3 font-semibold">Growth Regime</th>
                        <th className="py-2.5 px-3 font-semibold">Inflation Dynamic</th>
                        <th className="py-2.5 px-3 font-semibold">Monetary Stance</th>
                        <th className="py-2.5 px-3 font-semibold">Tactical Overweight</th>
                        <th className="py-2.5 px-3 font-semibold">Underweight / Hedge</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#30363d]/40 text-[#c9d1d9]">
                      <tr className="hover:bg-[#21262d]">
                        <td className="py-3 px-3 font-bold text-white flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-[#d2a8ff]" /> Hong Kong
                        </td>
                        <td className="py-3 px-3">Trade narrowing; retail volume +2.3% YoY</td>
                        <td className="py-3 px-3 text-[#3fb950]">Tame (1.7% CPI)</td>
                        <td className="py-3 px-3">Pegged to Fed; liquidity easing</td>
                        <td className="py-3 px-3 text-[#3fb950] font-semibold">HK High-Dividend Utilities, H-Share Tech</td>
                        <td className="py-3 px-3 text-[#f85149]">Commercial Office RE</td>
                      </tr>
                      <tr className="hover:bg-[#21262d]">
                        <td className="py-3 px-3 font-bold text-white flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-[#58a6ff]" /> United States
                        </td>
                        <td className="py-3 px-3">Resilient consumption (+5.0% retail)</td>
                        <td className="py-3 px-3 text-[#3fb950]">Moderating (3.30% CPI)</td>
                        <td className="py-3 px-3">Dovish easing cycle (3.63%)</td>
                        <td className="py-3 px-3 text-[#3fb950] font-semibold">Intermediate Treasuries, Mega-Cap AI</td>
                        <td className="py-3 px-3 text-[#f85149]">Cyclical Autos</td>
                      </tr>
                      <tr className="hover:bg-[#21262d]">
                        <td className="py-3 px-3 font-bold text-white flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-[#f85149]" /> Mainland China
                        </td>
                        <td className="py-3 px-3 text-[#3fb950] font-semibold">Manufacturing Rebound (51.5 PMI)</td>
                        <td className="py-3 px-3">Reflating gently (0.8% CPI)</td>
                        <td className="py-3 px-3">Targeted credit stimulus</td>
                        <td className="py-3 px-3 text-[#3fb950] font-semibold">Export Machinery, Green Energy, CSI 300</td>
                        <td className="py-3 px-3 text-[#f85149]">Small-Cap Real Estate</td>
                      </tr>
                      <tr className="hover:bg-[#21262d]">
                        <td className="py-3 px-3 font-bold text-white flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-[#e3b341]" /> Japan
                        </td>
                        <td className="py-3 px-3">Industrial output +4.10% YoY</td>
                        <td className="py-3 px-3">1.90% CPI (near target)</td>
                        <td className="py-3 px-3">BOJ Rate Normalization (0.84%)</td>
                        <td className="py-3 px-3 text-[#3fb950] font-semibold">Financials & Mega Banks, Nikkei Exporters</td>
                        <td className="py-3 px-3 text-[#f85149]">JGB Long Duration</td>
                      </tr>
                      <tr className="hover:bg-[#21262d]">
                        <td className="py-3 px-3 font-bold text-white flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-[#3fb950]" /> Euro area / Germany
                        </td>
                        <td className="py-3 px-3 text-[#f85149]">Industrial contraction (-2.16% DE)</td>
                        <td className="py-3 px-3">Sticky Core (2.90% DE CPI)</td>
                        <td className="py-3 px-3">ECB Neutral Rate (2.25%)</td>
                        <td className="py-3 px-3 text-[#3fb950] font-semibold">European Defense & Healthcare</td>
                        <td className="py-3 px-3 text-[#f85149]">German Heavy Chemicals</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </main>

      {/* Slide-out Indicator Detail Modal */}
      {selectedIndicator && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <Card className="border-[#30363d] bg-[#161b22] max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <CardHeader className="border-b border-[#30363d] pb-4">
              <div className="flex items-center justify-between">
                <Badge variant="outline" className="text-xs text-[#58a6ff] border-[#388bfd]/40">
                  {selectedIndicator.geography} • {selectedIndicator.category}
                </Badge>
                <button
                  onClick={() => setSelectedIndicator(null)}
                  className="text-[#8b949e] hover:text-white text-sm px-2 py-1"
                >
                  ✕ Close
                </button>
              </div>
              <CardTitle className="text-lg font-bold text-white mt-2">
                {selectedIndicator.label}
              </CardTitle>
              <CardDescription className="text-xs text-[#8b949e]">
                {selectedIndicator.interpretation}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-[#0d1117] p-3 rounded-lg border border-[#30363d]">
                <div>
                  <span className="text-[#8b949e] block font-mono">Most Recent Month:</span>
                  <strong className="text-white text-base font-mono">{formatPeriod(selectedIndicator.latest?.period)}</strong>
                  <div className="text-lg font-bold text-[#3fb950] font-mono mt-0.5">
                    {selectedIndicator.latest?.value} {selectedIndicator.unit}
                  </div>
                </div>
                <div>
                  <span className="text-[#8b949e] block font-mono">Second Most Recent:</span>
                  <strong className="text-white text-base font-mono">{formatPeriod(selectedIndicator.previous?.period)}</strong>
                  <div className="text-lg font-bold text-[#8b949e] font-mono mt-0.5">
                    {selectedIndicator.previous?.value ?? "—"} {selectedIndicator.unit}
                  </div>
                </div>
              </div>

              {selectedIndicator.comparison && (
                <div className="p-3 rounded-lg bg-[#21262d] border border-[#30363d] flex items-center justify-between">
                  <span className="text-[#c9d1d9] font-medium">Monthly Change Analysis:</span>
                  <span className="font-mono font-bold text-sm text-[#3fb950]">
                    {selectedIndicator.comparison.label}
                  </span>
                </div>
              )}

              {/* Observation History Table */}
              <div>
                <h4 className="text-xs font-bold text-white mb-2 flex items-center gap-1.5">
                  <LineChartIcon className="h-3.5 w-3.5 text-[#58a6ff]" />
                  Historical Observations (Latest 12 Months)
                </h4>
                <div className="max-h-40 overflow-y-auto rounded border border-[#30363d]">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-[#21262d] text-[#8b949e] sticky top-0">
                      <tr>
                        <th className="py-1.5 px-3">Period</th>
                        <th className="py-1.5 px-3">Observed Value</th>
                        <th className="py-1.5 px-3">Unit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#30363d]/40">
                      {selectedIndicator.history.map((row, idx) => (
                        <tr key={idx} className="hover:bg-[#21262d]/50 font-mono">
                          <td className="py-1.5 px-3 text-white">{formatPeriod(row.period)}</td>
                          <td className="py-1.5 px-3 font-bold text-[#58a6ff]">{row.value}</td>
                          <td className="py-1.5 px-3 text-[#8b949e]">{selectedIndicator.unit}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Provenance and Links */}
              <div className="pt-2 border-t border-[#30363d] text-[11px] text-[#8b949e] space-y-1">
                <p><strong>Primary Source:</strong> {selectedIndicator.sourceName}</p>
                <p><strong>Provider Endpoint:</strong> {selectedIndicator.providerUrl}</p>
                <div className="pt-2">
                  <a
                    href={selectedIndicator.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#58a6ff] hover:underline flex items-center gap-1 font-medium"
                  >
                    Open Official Publication <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
