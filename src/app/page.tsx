"use client";

import React, { useMemo } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Info,
  MapPin,
  Package,
  Route as RouteIcon,
  SlidersHorizontal,
  Smartphone,
  Truck,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAppData } from "@/context/AppDataContext";
import { StatCard } from "@/components/StatCard";
import {
  DelayedBadge,
  StatusBadge,
  TierBadge,
  UrgencyBadge,
} from "@/components/StatusBadges";
import type { DriverMapLayer } from "@/components/KarachiMap";
import { DEPOT_LOCATIONS } from "@/lib/karachi-data";
import {
  formatDelayDuration,
  getDelayMinutes,
  isDeliveryDelayed,
} from "@/lib/delivery";
import { formatShortDate } from "@/lib/format";

const KarachiMap = dynamic(() => import("@/components/KarachiMap"), {
  ssr: false,
  loading: () => (
    <div className="h-[380px] rounded-xl border border-[#CFC4B0] bg-[#ECE5D5] animate-pulse flex items-center justify-center text-xs font-medium text-[#625A4C]">
      Loading Karachi field atlas map...
    </div>
  ),
});

const STATUS_COLORS: Record<string, string> = {
  Completed: "#2F6B46",
  "In Transit": "#485B4C",
  Pending: "#B37314",
  Failed: "#C94A29",
};

export default function DashboardPage() {
  const {
    requests,
    drivers,
    driverRoutes,
    driverMetricsList,
    prioritizedRequests,
    inventory,
    remainingStock,
    savedRoute,
    updateRequestStatus,
    notify,
  } = useAppData();

  const metrics = useMemo(() => {
    const total = requests.length;
    const pending = requests.filter((r) => r.status === "Pending").length;
    const inTransit = requests.filter((r) => r.status === "In Transit").length;
    const completed = requests.filter((r) => r.status === "Completed").length;
    const failed = requests.filter((r) => r.status === "Failed").length;
    const delayed = requests.filter(
      (r) => r.status !== "Completed" && isDeliveryDelayed(r)
    ).length;
    const activeDrivers = drivers.filter(
      (d) => d.availability !== "Unavailable"
    ).length;
    const pendingPackages = requests
      .filter((r) => r.status !== "Completed")
      .reduce((sum, r) => sum + r.packagesNeeded, 0);
    const completionRate =
      total > 0 ? Math.round((completed / total) * 100) : 0;

    return {
      total,
      pending,
      inTransit,
      completed,
      failed,
      delayed,
      activeDrivers,
      pendingPackages,
      completionRate,
    };
  }, [requests, drivers]);

  const driverNameMap = useMemo(
    () => new Map(drivers.map((d) => [d.id, d.name])),
    [drivers]
  );

  const scoreMap = useMemo(
    () =>
      new Map(
        prioritizedRequests.map((p) => [p.request.id, p.breakdown.totalScore])
      ),
    [prioritizedRequests]
  );

  const delayedRequests = useMemo(
    () =>
      requests
        .filter((r) => r.status !== "Completed" && isDeliveryDelayed(r))
        .map((r) => ({ req: r, delayMinutes: getDelayMinutes(r) }))
        .sort((a, b) => b.delayMinutes - a.delayMinutes),
    [requests]
  );

  const failedRequests = useMemo(
    () => requests.filter((r) => r.status === "Failed"),
    [requests]
  );

  const deliveryBreakdownData = useMemo(
    () =>
      [
        {
          name: "Completed",
          value: metrics.completed,
          color: STATUS_COLORS.Completed,
        },
        {
          name: "In Transit",
          value: metrics.inTransit,
          color: STATUS_COLORS["In Transit"],
        },
        {
          name: "Pending",
          value: metrics.pending,
          color: STATUS_COLORS.Pending,
        },
        {
          name: "Failed",
          value: metrics.failed,
          color: STATUS_COLORS.Failed,
        },
      ].filter((d) => d.value > 0),
    [metrics]
  );

  const driverPerformanceData = useMemo(
    () =>
      driverMetricsList.map((m) => ({
        name: m.driver.name.split(" ")[0],
        Completed: m.completedCount,
        Pending: m.pendingCount + m.inTransitCount,
        Failed: m.failedCount,
      })),
    [driverMetricsList]
  );

  const mapLayers = useMemo<DriverMapLayer[]>(
    () =>
      driverMetricsList
        .filter((m) => m.orderedStops.length > 0)
        .map((m) => ({
          driver: m.driver,
          depot: m.depot,
          stops: m.orderedStops,
          returnToDepot: driverRoutes[m.driver.id]?.returnToDepot ?? true,
        })),
    [driverMetricsList, driverRoutes]
  );

  const recentRequests = useMemo(() => {
    const breakdownMap = new Map(
      prioritizedRequests.map((p) => [p.request.id, p.breakdown])
    );
    return [...requests]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(0, 6)
      .map((req) => ({
        request: req,
        breakdown: breakdownMap.get(req.id),
      }));
  }, [requests, prioritizedRequests]);

  const topUrgent = useMemo(
    () =>
      prioritizedRequests
        .filter((p) => p.request.status !== "Completed")
        .slice(0, 3),
    [prioritizedRequests]
  );

  const coveragePct =
    metrics.pendingPackages > 0
      ? Math.min(
          100,
          Math.round((remainingStock / metrics.pendingPackages) * 100)
        )
      : 100;
  const isLowStock = remainingStock <= inventory.lowStockThreshold;
  const hasShortage = remainingStock < metrics.pendingPackages;

  const handleQuickComplete = (id: string) => {
    const res = updateRequestStatus(id, "Completed");
    if (!res.ok) {
      notify("error", "Cannot mark completed", res.error);
    }
  };

  return (
    <div className="space-y-6">
      {/* 4 Primary KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Total Ration Requests"
          value={metrics.total}
          helper={`${metrics.inTransit} in transit · ${metrics.delayed} delayed`}
          icon={ClipboardList}
          tone="olive"
        />
        <StatCard
          label="Active Drivers"
          value={metrics.activeDrivers}
          helper={`Of ${drivers.length} registered fleet drivers`}
          icon={Truck}
          tone="default"
        />
        <StatCard
          label="Completed Deliveries"
          value={metrics.completed}
          helper={`${inventory.distributed} ration packages distributed`}
          icon={CheckCircle2}
          tone="green"
          trend={{
            label: `${metrics.completionRate}% done`,
            tone: "success",
          }}
        />
        <StatCard
          label="Pending Deliveries"
          value={metrics.pending}
          helper={`${metrics.pendingPackages} packages needed across active cases`}
          icon={Clock}
          tone={metrics.delayed > 0 ? "terracotta" : "amber"}
          trend={
            metrics.delayed > 0
              ? { label: `${metrics.delayed} delayed`, tone: "danger" }
              : undefined
          }
        />
      </section>

      {/* Hero Blackboard Analytics Panel + Delivery Status Donut */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Driver Performance Comparison — Deep Olive Blackboard */}
        <div className="lg:col-span-7 tz-card-olive rounded-2xl p-5 flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-2 pb-3 mb-4 border-b border-dashed border-[#3A4C3A]">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#9FE0B4]">
                Fleet Counter · Live Breakdown
              </p>
              <h2 className="text-base font-extrabold tracking-tight text-[#F6F1E6] mt-0.5">
                Driver Performance Comparison
              </h2>
            </div>
            <Link
              href="/drivers"
              className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wide bg-[#314431] border border-[#445C45] text-[#9FE0B4] hover:bg-[#3A513B] transition-colors"
            >
              Manage Fleet →
            </Link>
          </div>
          <div className="h-[250px] w-full">
            {driverPerformanceData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#B5C6B7]">
                No drivers registered yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={driverPerformanceData}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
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
                    contentStyle={{
                      backgroundColor: "#FFFDFA",
                      borderRadius: "10px",
                      border: "1px solid #CFC4B0",
                      color: "#221E18",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px", color: "#D8DFD4" }} />
                  <Bar
                    dataKey="Completed"
                    fill="#9FE0B4"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  />
                  <Bar
                    dataKey="Pending"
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

        {/* Delivery Status Breakdown */}
        <div className="lg:col-span-5 tz-card rounded-2xl p-5 flex flex-col">
          <div className="flex items-start justify-between gap-2 pb-3 mb-3 border-b border-dashed border-[#D6CBB8]">
            <div>
              <p className="tz-kicker">Fulfillment Slip</p>
              <h2 className="text-base font-extrabold tracking-tight text-[#221E18] mt-0.5">
                Delivery Status Breakdown
              </h2>
            </div>
            <Link
              href="/analytics"
              className="text-xs font-bold text-[#C94A29] hover:underline shrink-0"
            >
              Analytics →
            </Link>
          </div>
          <div className="h-[190px] w-full">
            {deliveryBreakdownData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#625A4C]">
                No delivery records yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={deliveryBreakdownData}
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={82}
                    paddingAngle={3}
                    stroke="#FFFDFA"
                    strokeWidth={2.5}
                    dataKey="value"
                  >
                    {deliveryBreakdownData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#FFFDFA",
                      borderRadius: "10px",
                      border: "1px solid #CFC4B0",
                      color: "#221E18",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="mt-auto grid grid-cols-4 gap-2 pt-3 border-t border-dashed border-[#D6CBB8]">
            {[
              { label: "Done", value: metrics.completed, dot: "bg-[#2F6B46]" },
              { label: "Transit", value: metrics.inTransit, dot: "bg-[#485B4C]" },
              { label: "Pending", value: metrics.pending, dot: "bg-[#B37314]" },
              { label: "Delayed", value: metrics.delayed, dot: "bg-[#C94A29]" },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl bg-[#F0EADC] border border-[#DDD3C0] py-2 px-1 text-center"
              >
                <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#625A4C]">
                  <span className={`h-1.5 w-1.5 rounded-full ${item.dot}`} />
                  {item.label}
                </div>
                <div className="text-lg font-extrabold text-[#221E18] tabular-nums mt-0.5">
                  {item.value}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Delivery Progress & Inventory Receipt Card */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Per-Driver Delivery Progress */}
        <div className="xl:col-span-8 tz-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-dashed border-[#D6CBB8] flex flex-wrap items-center justify-between gap-2 bg-[#F0EADC]/50">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-[#253425] text-[#9FE0B4] flex items-center justify-center">
                <Truck className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold tracking-tight text-[#221E18]">
                  Delivery Progress by Driver
                </h2>
                <p className="text-xs text-[#625A4C]">
                  Assigned stops, fulfillment bars, and Haversine estimates
                </p>
              </div>
            </div>
            <Link
              href="/driver"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#FFFDFA] border border-[#CFC4B0] text-[#221E18] hover:border-[#C94A29] hover:text-[#C94A29] transition-colors"
            >
              <Smartphone className="h-3.5 w-3.5" />
              Driver View
            </Link>
          </div>
          {driverMetricsList.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#625A4C]">
              No drivers created yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-dashed divide-[#D6CBB8]">
              {driverMetricsList.map((m) => (
                <div key={m.driver.id} className="p-5 space-y-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-3 w-3 rounded-full shrink-0 ring-2 ring-[#F0EADC]"
                        style={{ backgroundColor: m.driver.color }}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-[#221E18] truncate">
                          {m.driver.name}
                        </p>
                        <p className="text-[11px] text-[#625A4C] truncate">
                          {m.driver.vehicleType} · {m.depot.area}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-extrabold tabular-nums text-[#221E18]">
                      {m.progressPct}%
                    </span>
                  </div>

                  <div className="h-2.5 rounded-full bg-[#ECE5D5] border border-[#DDD3C0] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${m.progressPct}%`,
                        backgroundColor: m.driver.color,
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
                    <div className="rounded-lg bg-[#F0EADC] py-1.5">
                      <div className="text-[#625A4C] text-[9px] font-bold uppercase">
                        Asgn
                      </div>
                      <div className="font-extrabold text-[#221E18] tabular-nums">
                        {m.assignedCount}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#E6F0E9] py-1.5">
                      <div className="text-[#245638] text-[9px] font-bold uppercase">
                        Done
                      </div>
                      <div className="font-extrabold text-[#245638] tabular-nums">
                        {m.completedCount}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#FAEAE4] py-1.5">
                      <div className="text-[#A9391C] text-[9px] font-bold uppercase">
                        Fail
                      </div>
                      <div className="font-extrabold text-[#A9391C] tabular-nums">
                        {m.failedCount}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#FAF0DA] py-1.5">
                      <div className="text-[#8F590B] text-[9px] font-bold uppercase">
                        Pend
                      </div>
                      <div className="font-extrabold text-[#8F590B] tabular-nums">
                        {m.pendingCount + m.inTransitCount}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-[#625A4C]">
                    <span>
                      Est.:{" "}
                      <strong className="text-[#221E18] tabular-nums">
                        {m.completedDistanceKm}/{m.plannedDistanceKm} km
                      </strong>
                    </span>
                    {m.delayedCount > 0 && (
                      <DelayedBadge label={`${m.delayedCount}`} />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Receipt-Style Inventory Overview */}
        <div className="xl:col-span-4 tz-card rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-dashed border-[#D6CBB8]">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-[#E6F0E9] border border-[#B6D1BF] text-[#2F6B46] flex items-center justify-center">
                <Package className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-[#221E18]">
                  Inventory Slip
                </h2>
                <p className="text-[11px] text-[#625A4C]">Ration pack ledger</p>
              </div>
            </div>
            <Link
              href="/inventory"
              className="text-xs font-bold text-[#C94A29] hover:underline"
            >
              Manage →
            </Link>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between pb-2 border-b border-dashed border-[#E2D8C6]">
              <span className="text-[#625A4C]">Total Received</span>
              <span className="font-extrabold text-[#221E18] tabular-nums">
                {inventory.totalReceived} packs
              </span>
            </div>
            <div className="flex items-center justify-between pb-2 border-b border-dashed border-[#E2D8C6]">
              <span className="text-[#625A4C]">Distributed</span>
              <span className="font-extrabold text-[#2F6B46] tabular-nums">
                −{inventory.distributed} packs
              </span>
            </div>
            <div className="flex items-center justify-between pt-0.5">
              <span className="font-bold uppercase tracking-wider text-xs text-[#221E18]">
                Remaining Stock
              </span>
              <span
                className={`text-2xl font-extrabold tabular-nums ${
                  isLowStock ? "text-[#C94A29]" : "text-[#221E18]"
                }`}
              >
                {remainingStock}
              </span>
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-dashed border-[#D6CBB8]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#625A4C]">
                Active demand coverage
              </span>
              <span
                className={`font-extrabold tabular-nums ${
                  hasShortage ? "text-[#C94A29]" : "text-[#2F6B46]"
                }`}
              >
                {coveragePct}%
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-[#ECE5D5] border border-[#DDD3C0] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  hasShortage ? "bg-[#C94A29]" : "bg-[#2F6B46]"
                }`}
                style={{ width: `${coveragePct}%` }}
              />
            </div>
            <p className="text-[11px] text-[#625A4C]">
              {metrics.pendingPackages} packs needed (alert ≤{" "}
              {inventory.lowStockThreshold}).
            </p>
          </div>
        </div>
      </section>

      {/* Warm Field-Atlas Map Section */}
      <section className="tz-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-dashed border-[#D6CBB8] flex flex-wrap items-center justify-between gap-3 bg-[#F0EADC]/50">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-[#FAEAE4] border border-[#E8B7A5] text-[#C94A29] flex items-center justify-center">
              <MapPin className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold tracking-tight text-[#221E18]">
                Karachi Field Atlas
              </h2>
              <p className="text-xs text-[#625A4C]">
                Relief hubs, driver routes, and stored delivery pins (synthetic
                demo coordinates · no live GPS)
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-[#625A4C]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#253425]" /> Hub
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#2F6B46]" /> Done
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#B37314]" /> Pending
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#C94A29]" /> Failed
            </span>
            <Link
              href="/map"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#253425] text-[#F6F1E6] text-xs font-bold hover:bg-[#314431] transition-colors"
            >
              Expand Map <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
        <div className="p-4">
          <div className="h-[380px] w-full">
            <KarachiMap
              depot={DEPOT_LOCATIONS[0]}
              allRequests={requests}
              optimizedStops={[]}
              originalStops={[]}
              driverLayers={mapLayers}
              showOriginalLine={false}
              showAllPins={true}
              returnToDepot={true}
              focusedRequestId={null}
              scoreMap={scoreMap}
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#625A4C]">
            <span className="inline-flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5 text-[#2F6B46]" />
              Displays stored route assignments and hub locations only. Live
              vehicle GPS tracking is not enabled.
            </span>
            {savedRoute && (
              <span className="text-[#2F6B46] font-bold">
                Saved route: {savedRoute.optimizedDistanceKm} km (
                {savedRoute.distanceSavedKm} km saved)
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Delayed & Failed Alerts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="tz-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-dashed border-[#D6CBB8]">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#B37314]" />
              <h2 className="text-sm font-extrabold text-[#221E18]">
                Delayed Delivery Alerts ({delayedRequests.length})
              </h2>
            </div>
            <span className="tz-kicker">Past deadline</span>
          </div>
          {delayedRequests.length === 0 ? (
            <p className="text-xs text-[#625A4C] py-4">
              No active deliveries are currently past their scheduled deadline.
            </p>
          ) : (
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {delayedRequests.map(({ req, delayMinutes }) => (
                <div
                  key={req.id}
                  className="rounded-xl border border-[#E5CAA0] bg-[#FAF0DA]/75 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#221E18] truncate">
                      {req.familyName}{" "}
                      <span className="text-[#625A4C] font-medium">
                        ({req.area})
                      </span>
                    </p>
                    <p className="text-[#625A4C] mt-0.5">
                      {req.assignedDriverId
                        ? driverNameMap.get(req.assignedDriverId) ??
                          req.assignedDriverId
                        : "Unassigned"}{" "}
                      · {req.status}
                    </p>
                  </div>
                  <DelayedBadge label={formatDelayDuration(delayMinutes)} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="tz-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-dashed border-[#D6CBB8]">
            <div className="flex items-center gap-2">
              <XCircle className="h-4 w-4 text-[#C94A29]" />
              <h2 className="text-sm font-extrabold text-[#221E18]">
                Failed Delivery Log ({failedRequests.length})
              </h2>
            </div>
            <span className="tz-kicker">No stock deducted</span>
          </div>
          {failedRequests.length === 0 ? (
            <p className="text-xs text-[#625A4C] py-4">
              No failed deliveries recorded yet. Use Driver Mobile View to log
              an unsuccessful drop.
            </p>
          ) : (
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {failedRequests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-xl border border-[#E8B7A5] bg-[#FAEAE4]/75 px-3.5 py-2.5 text-xs space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#221E18] truncate">
                      {req.familyName}{" "}
                      <span className="text-[#625A4C] font-medium">
                        ({req.area})
                      </span>
                    </span>
                    <span className="font-bold text-[#A9391C] shrink-0">
                      {req.failureReason}
                    </span>
                  </div>
                  <p className="text-[#625A4C]">
                    Driver:{" "}
                    {req.assignedDriverId
                      ? driverNameMap.get(req.assignedDriverId) ??
                        req.assignedDriverId
                      : "Unassigned"}
                    {req.failureNotes ? ` · "${req.failureNotes}"` : ""}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Quick Action Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          href="/prioritization"
          className="tz-card rounded-2xl p-4 hover:border-[#C94A29] transition-colors flex items-center justify-between gap-3 group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-[#FAEAE4] border border-[#E8B7A5] text-[#C94A29] flex items-center justify-center shrink-0">
              <SlidersHorizontal className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-[#221E18] truncate">
                Smart Prioritization
              </p>
              <p className="text-xs text-[#625A4C] truncate">
                Transparent rule-based ranking
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-[#8A806F] group-hover:text-[#C94A29] group-hover:translate-x-0.5 transition-all shrink-0" />
        </Link>

        <Link
          href="/routes"
          className="tz-card rounded-2xl p-4 hover:border-[#2F6B46] transition-colors flex items-center justify-between gap-3 group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-[#E6F0E9] border border-[#B6D1BF] text-[#2F6B46] flex items-center justify-center shrink-0">
              <RouteIcon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-[#221E18] truncate">
                Route Optimization
              </p>
              <p className="text-xs text-[#625A4C] truncate">
                {savedRoute
                  ? `Active: ${savedRoute.optimizedDistanceKm} km (saved ${savedRoute.distanceSavedKm} km)`
                  : "Optimize nearest-neighbor stops"}
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-[#8A806F] group-hover:text-[#2F6B46] group-hover:translate-x-0.5 transition-all shrink-0" />
        </Link>

        <Link
          href="/whatsapp"
          className="tz-card rounded-2xl p-4 hover:border-[#253425] transition-colors flex items-center justify-between gap-3 group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-[#F0EADC] border border-[#D6CBB8] text-[#221E18] flex items-center justify-center shrink-0">
              <Package className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-[#221E18] truncate">
                WhatsApp Import
              </p>
              <p className="text-xs text-[#625A4C] truncate">
                Parse &amp; review incoming requests
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-[#8A806F] group-hover:text-[#221E18] group-hover:translate-x-0.5 transition-all shrink-0" />
        </Link>
      </section>

      {/* Recent Activity + Top Priority Cases */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 tz-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-dashed border-[#D6CBB8] bg-[#F0EADC]/50 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-[#221E18]">
                Recent Activity Ledger
              </h2>
              <p className="text-xs text-[#625A4C] mt-0.5">
                Latest family ration slips logged in Safar Saathi
              </p>
            </div>
            <Link
              href="/requests"
              className="text-xs font-bold text-[#C94A29] hover:underline"
            >
              View all ({requests.length}) →
            </Link>
          </div>
          <div className="overflow-x-auto">
            {recentRequests.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#625A4C]">
                No ration requests found. Click &ldquo;New Request&rdquo; to add
                one.
              </div>
            ) : (
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F0EADC] text-[10px] font-bold text-[#625A4C] uppercase tracking-[0.12em] border-b border-[#DBD1BE]">
                  <tr>
                    <th className="px-5 py-3">Family</th>
                    <th className="px-4 py-3">Area</th>
                    <th className="px-4 py-3">Packs</th>
                    <th className="px-4 py-3">Urgency</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dashed divide-[#DFD5C2]">
                  {recentRequests.map(({ request, breakdown }) => (
                    <tr
                      key={request.id}
                      className="hover:bg-[#F6F1E6]/80 transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className="font-bold text-[#221E18]">
                          {request.familyName}
                        </div>
                        <div className="text-xs text-[#625A4C] mt-0.5">
                          {request.id} · {formatShortDate(request.createdAt)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-[#4D4538] whitespace-nowrap">
                        {request.area}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums font-bold text-[#221E18]">
                        {request.packagesNeeded}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <UrgencyBadge urgency={request.urgency} />
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusBadge status={request.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        {request.status !== "Completed" ? (
                          <button
                            type="button"
                            onClick={() => handleQuickComplete(request.id)}
                            className="text-xs font-bold text-[#2F6B46] hover:text-[#245638] hover:underline cursor-pointer"
                            title={
                              breakdown
                                ? `Priority score: ${breakdown.totalScore}/100`
                                : undefined
                            }
                          >
                            Mark Delivered
                          </button>
                        ) : (
                          <span className="text-xs text-[#8A806F]">
                            Fulfilled
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Top Priority Families */}
        <div className="tz-card rounded-2xl p-5 flex flex-col">
          <div className="mb-4 pb-3 border-b border-dashed border-[#D6CBB8]">
            <p className="tz-kicker">Urgent Queue</p>
            <h2 className="text-sm font-extrabold text-[#221E18] mt-0.5">
              Top Priority Active Cases
            </h2>
          </div>

          {topUrgent.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-[#625A4C] py-8">
              All requests have been fulfilled.
            </div>
          ) : (
            <div className="space-y-3 flex-1">
              {topUrgent.map(({ request, breakdown, rank }) => (
                <div
                  key={request.id}
                  className="rounded-xl border border-[#DDD3C0] p-3.5 bg-[#F6F1E6]/65 hover:border-[#C94A29]/60 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#C94A29]">
                        Rank #{rank} · {request.area}
                      </p>
                      <p className="text-sm font-extrabold text-[#221E18] truncate mt-0.5">
                        {request.familyName}
                      </p>
                    </div>
                    <TierBadge
                      tier={breakdown.tier}
                      score={breakdown.totalScore}
                    />
                  </div>
                  <p className="text-xs text-[#625A4C] mt-2 leading-relaxed">
                    {breakdown.explanation}
                  </p>
                </div>
              ))}
            </div>
          )}

          <Link
            href="/prioritization"
            className="mt-4 inline-flex items-center justify-center gap-1.5 w-full rounded-lg bg-[#C94A29] px-3 py-2.5 text-xs font-bold uppercase tracking-wide text-[#FFFDFA] hover:bg-[#AA3C1F] transition-colors"
          >
            Open Smart Prioritization
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>
    </div>
  );
}
