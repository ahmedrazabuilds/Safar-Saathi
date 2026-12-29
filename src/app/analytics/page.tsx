"use client";

import React, { useMemo } from "react";
import {
  CheckCircle2,
  ClipboardList,
  Download,
  Fuel,
  TrendingDown,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAppData } from "@/context/AppDataContext";
import { DEPOT_LOCATIONS } from "@/lib/karachi-data";
import { computeRouteOptimization } from "@/lib/routing";
import { escapeCsvCell } from "@/lib/format";
import { StatCard } from "@/components/StatCard";

const TIER_COLORS: Record<string, string> = {
  Critical: "#C94A29",
  High: "#B37314",
  Medium: "#2F6B46",
  Low: "#8A806F",
};

const TOOLTIP_STYLE = {
  backgroundColor: "#FFFDFA",
  borderRadius: "10px",
  border: "1px solid #CFC4B0",
  color: "#221E18",
  fontSize: "12px",
};

export default function AnalyticsPage() {
  const {
    requests,
    driverMetricsList,
    prioritizedRequests,
    inventory,
    remainingStock,
    scoringWeights,
    savedRoute,
    notify,
  } = useAppData();

  const requestsByArea = useMemo(() => {
    const map = new Map<
      string,
      { area: string; total: number; packs: number }
    >();
    requests.forEach((req) => {
      const entry = map.get(req.area) ?? { area: req.area, total: 0, packs: 0 };
      entry.total += 1;
      entry.packs += req.packagesNeeded;
      map.set(req.area, entry);
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [requests]);

  const statusData = useMemo(() => {
    const completed = requests.filter((r) => r.status === "Completed").length;
    const inTransit = requests.filter((r) => r.status === "In Transit").length;
    const pending = requests.filter((r) => r.status === "Pending").length;
    const failed = requests.filter((r) => r.status === "Failed").length;
    return [
      { status: "Completed", count: completed, color: "#2F6B46" },
      { status: "In Transit", count: inTransit, color: "#485B4C" },
      { status: "Pending", count: pending, color: "#B37314" },
      { status: "Failed", count: failed, color: "#C94A29" },
    ];
  }, [requests]);

  const priorityData = useMemo(() => {
    const counts: Record<string, number> = {
      Critical: 0,
      High: 0,
      Medium: 0,
      Low: 0,
    };
    prioritizedRequests.forEach(({ breakdown }) => {
      counts[breakdown.tier] = (counts[breakdown.tier] ?? 0) + 1;
    });
    return ["Critical", "High", "Medium", "Low"].map((tier) => ({
      tier,
      count: counts[tier],
      color: TIER_COLORS[tier],
    }));
  }, [prioritizedRequests]);

  const driverChartData = useMemo(
    () =>
      driverMetricsList.map((m) => ({
        name: m.driver.name.split(" ")[0],
        Completed: m.completedCount,
        Active: m.pendingCount + m.inTransitCount,
        Failed: m.failedCount,
      })),
    [driverMetricsList]
  );

  const inventoryChartData = useMemo(() => {
    const pendingDemand = requests
      .filter((r) => r.status !== "Completed")
      .reduce((sum, r) => sum + r.packagesNeeded, 0);
    return [
      { name: "Received", packs: inventory.totalReceived, color: "#253425" },
      { name: "Distributed", packs: inventory.distributed, color: "#2F6B46" },
      { name: "Remaining", packs: remainingStock, color: "#B37314" },
      { name: "Demand", packs: pendingDemand, color: "#C94A29" },
    ];
  }, [requests, inventory, remainingStock]);

  const routeSavingsSummary = useMemo(() => {
    if (savedRoute) {
      return {
        label: "Saved Active Route",
        originalKm: savedRoute.originalDistanceKm,
        optimizedKm: savedRoute.optimizedDistanceKm,
        savedKm: savedRoute.distanceSavedKm,
        savingsPct: savedRoute.savingsPercent,
        originalMin: savedRoute.estimatedMinutesOriginal,
        optimizedMin: savedRoute.estimatedMinutesOptimized,
      };
    }

    const active = prioritizedRequests
      .filter((p) => p.request.status !== "Completed")
      .slice(0, 6)
      .map((p) => p.request);
    if (active.length < 2) return null;

    const result = computeRouteOptimization(
      DEPOT_LOCATIONS[0],
      active,
      scoringWeights,
      true
    );
    return {
      label: "Simulated Top 6 Active Stops",
      originalKm: result.savedRoute.originalDistanceKm,
      optimizedKm: result.savedRoute.optimizedDistanceKm,
      savedKm: result.savedRoute.distanceSavedKm,
      savingsPct: result.savedRoute.savingsPercent,
      originalMin: result.savedRoute.estimatedMinutesOriginal,
      optimizedMin: result.savedRoute.estimatedMinutesOptimized,
    };
  }, [savedRoute, prioritizedRequests, scoringWeights]);

  const distanceChartData = routeSavingsSummary
    ? [
        {
          route: "Route Distance (km)",
          Original: routeSavingsSummary.originalKm,
          Optimized: routeSavingsSummary.optimizedKm,
        },
      ]
    : [];

  const fulfillmentRate =
    requests.length > 0
      ? Math.round(
          (requests.filter((r) => r.status === "Completed").length /
            requests.length) *
            100
        )
      : 0;

  const estFuelSavedL = routeSavingsSummary
    ? Number((routeSavingsSummary.savedKm / 8).toFixed(2))
    : 0;
  const estCo2SavedKg = Number((estFuelSavedL * 2.31).toFixed(2));

  const handleExportCsv = () => {
    const scoreMap = new Map(
      prioritizedRequests.map((p) => [p.request.id, p.breakdown])
    );
    const headers = [
      "ID",
      "Family Name",
      "Area",
      "Family Size",
      "Packages Needed",
      "Urgency",
      "Status",
      "Priority Score",
      "Priority Tier",
      "Days Waiting",
      "Created At",
    ];
    const rows = requests.map((req) => {
      const b = scoreMap.get(req.id);
      return [
        req.id,
        req.familyName,
        req.area,
        req.familySize,
        req.packagesNeeded,
        req.urgency,
        req.status,
        b?.totalScore ?? "",
        b?.tier ?? "",
        b?.daysWaiting ?? "",
        req.createdAt,
      ]
        .map(escapeCsvCell)
        .join(",");
    });
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `safar-saathi-analytics-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    notify(
      "success",
      "CSV exported",
      `Exported ${requests.length} request records.`
    );
  };

  return (
    <div className="space-y-5">
      {/* Header Row with CSV Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-[#221E18]">
            Operations &amp; Impact Analytics
          </h2>
          <p className="text-xs text-[#625A4C]">
            Live metrics computed directly from stored request, driver,
            inventory, and route records.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wide bg-[#253425] text-[#F6F1E6] hover:bg-[#314431] transition-colors cursor-pointer"
        >
          <Download className="h-3.5 w-3.5 text-[#9FE0B4]" />
          Export CSV Report
        </button>
      </div>

      {/* KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Families Logged"
          value={requests.length}
          helper={`Across ${requestsByArea.length} Karachi neighborhoods`}
          icon={ClipboardList}
          tone="olive"
        />
        <StatCard
          label="Fulfillment Rate"
          value={`${fulfillmentRate}%`}
          helper={`${inventory.distributed} packages distributed so far`}
          icon={CheckCircle2}
          tone="green"
        />
        <StatCard
          label="Est. Distance Saved"
          value={
            routeSavingsSummary ? `${routeSavingsSummary.savedKm} km` : "—"
          }
          helper={
            routeSavingsSummary
              ? `${routeSavingsSummary.savingsPct}% shorter (${routeSavingsSummary.label})`
              : "Run route optimization"
          }
          icon={TrendingDown}
          tone="terracotta"
        />
        <StatCard
          label="Est. Fuel & CO₂ Avoided"
          value={`${estFuelSavedL} L`}
          helper={`~${estCo2SavedKg} kg CO₂ (est. 8 km/L van avg)`}
          icon={Fuel}
        />
      </section>

      {/* Charts Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Requests by Area */}
        <div className="tz-card rounded-2xl p-5">
          <div className="mb-4 pb-2.5 border-b border-dashed border-[#D6CBB8]">
            <h3 className="text-sm font-extrabold text-[#221E18]">
              Requests by Karachi Area
            </h3>
            <p className="text-xs text-[#625A4C]">
              Distribution of logged household requests across neighborhoods
            </p>
          </div>
          <div className="h-80 w-full">
            {requestsByArea.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[#625A4C]">
                No request data yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={requestsByArea}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#E2D8C6"
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "#625A4C" }}
                    axisLine={{ stroke: "#D6CBB8" }}
                  />
                  <YAxis
                    type="category"
                    dataKey="area"
                    width={116}
                    tick={{ fontSize: 11, fill: "#221E18", fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(47, 107, 70, 0.08)" }}
                    contentStyle={TOOLTIP_STYLE}
                  />
                  <Bar
                    dataKey="total"
                    name="Requests"
                    fill="#2F6B46"
                    radius={[0, 5, 5, 0]}
                    barSize={16}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Delivery Status */}
        <div className="tz-card rounded-2xl p-5">
          <div className="mb-4 pb-2.5 border-b border-dashed border-[#D6CBB8]">
            <h3 className="text-sm font-extrabold text-[#221E18]">
              Delivery Status Pipeline
            </h3>
            <p className="text-xs text-[#625A4C]">
              Completed, in-transit, pending, and failed deliveries
            </p>
          </div>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={statusData}
                margin={{ top: 12, right: 16, left: -12, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#E2D8C6"
                  vertical={false}
                />
                <XAxis
                  dataKey="status"
                  tick={{ fontSize: 12, fill: "#625A4C" }}
                  axisLine={{ stroke: "#D6CBB8" }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: "#625A4C" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "rgba(201, 74, 41, 0.06)" }}
                  contentStyle={TOOLTIP_STYLE}
                />
                <Bar
                  dataKey="count"
                  name="Requests"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={64}
                >
                  {statusData.map((entry) => (
                    <Cell key={entry.status} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Driver Performance — Deep Olive Blackboard */}
        <div className="tz-card-olive rounded-2xl p-5">
          <div className="mb-4 pb-2.5 border-b border-dashed border-[#3A4C3A]">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#9FE0B4]">
              Fleet Counter
            </p>
            <h3 className="text-sm font-extrabold text-[#F6F1E6] mt-0.5">
              Driver Performance
            </h3>
          </div>
          <div className="h-64 w-full">
            {driverChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[#B5C6B7]">
                No drivers registered yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={driverChartData}
                  margin={{ top: 12, right: 16, left: -12, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#3A4C3A"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 12, fill: "#D8DFD4" }}
                    axisLine={{ stroke: "#3A4C3A" }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: "#B5C6B7" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(159, 224, 180, 0.08)" }}
                    contentStyle={TOOLTIP_STYLE}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px", color: "#D8DFD4" }} />
                  <Bar
                    dataKey="Completed"
                    fill="#9FE0B4"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  />
                  <Bar
                    dataKey="Active"
                    fill="#EAB965"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  />
                  <Bar
                    dataKey="Failed"
                    fill="#DF7052"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Inventory Analytics */}
        <div className="tz-card rounded-2xl p-5">
          <div className="mb-4 pb-2.5 border-b border-dashed border-[#D6CBB8]">
            <h3 className="text-sm font-extrabold text-[#221E18]">
              Inventory Analytics
            </h3>
            <p className="text-xs text-[#625A4C]">
              Received, distributed, remaining stock vs active demand (packs)
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={inventoryChartData}
                margin={{ top: 12, right: 16, left: -12, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#E2D8C6"
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "#625A4C" }}
                  axisLine={{ stroke: "#D6CBB8" }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: "#625A4C" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "rgba(47, 107, 70, 0.06)" }}
                  contentStyle={TOOLTIP_STYLE}
                />
                <Bar
                  dataKey="packs"
                  name="Packages"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={56}
                >
                  {inventoryChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Priority Distribution */}
        <div className="tz-card rounded-2xl p-5">
          <div className="mb-4 pb-2.5 border-b border-dashed border-[#D6CBB8]">
            <h3 className="text-sm font-extrabold text-[#221E18]">
              Priority Distribution
            </h3>
            <p className="text-xs text-[#625A4C]">
              Count of households in each rule-based priority band
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={priorityData}
                margin={{ top: 12, right: 16, left: -12, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#E2D8C6"
                  vertical={false}
                />
                <XAxis
                  dataKey="tier"
                  tick={{ fontSize: 12, fill: "#625A4C" }}
                  axisLine={{ stroke: "#D6CBB8" }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: "#625A4C" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "rgba(201, 74, 41, 0.06)" }}
                  contentStyle={TOOLTIP_STYLE}
                />
                <Bar
                  dataKey="count"
                  name="Families"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={56}
                >
                  {priorityData.map((entry) => (
                    <Cell key={entry.tier} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Estimated Distance Savings */}
        <div className="tz-card rounded-2xl p-5 flex flex-col">
          <div className="mb-4 pb-2.5 border-b border-dashed border-[#D6CBB8]">
            <h3 className="text-sm font-extrabold text-[#221E18]">
              Estimated Distance Savings
            </h3>
            <p className="text-xs text-[#625A4C]">
              {routeSavingsSummary
                ? `Comparison for ${routeSavingsSummary.label} (Haversine straight-line km)`
                : "Select at least 2 active stops to view savings"}
            </p>
          </div>
          <div className="h-64 w-full flex-1">
            {!routeSavingsSummary ? (
              <div className="h-full flex items-center justify-center text-sm text-[#625A4C]">
                Not enough active stops to compute a route comparison.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={distanceChartData}
                  margin={{ top: 12, right: 20, left: -8, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#E2D8C6"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="route"
                    tick={{ fontSize: 12, fill: "#625A4C" }}
                    axisLine={{ stroke: "#D6CBB8" }}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: "#625A4C" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(47, 107, 70, 0.06)" }}
                    contentStyle={TOOLTIP_STYLE}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar
                    dataKey="Original"
                    fill="#9A8F7C"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={72}
                  />
                  <Bar
                    dataKey="Optimized"
                    fill="#2F6B46"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={72}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
          {routeSavingsSummary && (
            <p className="text-xs text-[#625A4C] mt-3 pt-3 border-t border-dashed border-[#D6CBB8]">
              Estimated time drops from{" "}
              <strong className="text-[#221E18]">
                {routeSavingsSummary.originalMin} min
              </strong>{" "}
              to{" "}
              <strong className="text-[#2F6B46]">
                {routeSavingsSummary.optimizedMin} min
              </strong>{" "}
              (including 6 min/stop hand-off). Estimates use synthetic demo
              coordinates.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
