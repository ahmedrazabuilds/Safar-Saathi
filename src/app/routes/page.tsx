"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  MapPin,
  Navigation,
  Package,
  Route as RouteIcon,
  Save,
  Smartphone,
  TrendingDown,
  Truck,
} from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import { DEPOT_LOCATIONS } from "@/lib/karachi-data";
import { computeRouteOptimization } from "@/lib/routing";
import { isDeliveryDelayed } from "@/lib/delivery";
import {
  DelayedBadge,
  StatusBadge,
  TierBadge,
  UrgencyBadge,
} from "@/components/StatusBadges";
import { StatCard } from "@/components/StatCard";

export default function RouteOptimizationPage() {
  const router = useRouter();
  const {
    requests,
    driverMetricsList,
    prioritizedRequests,
    scoringWeights,
    savedRoute,
    remainingStock,
    optimizeDriverRoute,
    saveOptimizedRoute,
    completeRouteStops,
    notify,
  } = useAppData();

  const [viewMode, setViewMode] = useState<"multi" | "single">("multi");

  const reqMap = useMemo(
    () => new Map(requests.map((r) => [r.id, r])),
    [requests]
  );

  const eligibleRequests = useMemo(
    () =>
      prioritizedRequests.filter(
        (p) => p.request.status !== "Completed" && p.request.status !== "Failed"
      ),
    [prioritizedRequests]
  );

  const [depotId, setDepotId] = useState(
    savedRoute?.depotId ?? DEPOT_LOCATIONS[0].id
  );
  const [returnToDepot, setReturnToDepot] = useState(
    savedRoute?.returnToDepot ?? true
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const hasInitializedRef = useRef(false);

  // Initialize selection once from savedRoute or top 6 active requests
  useEffect(() => {
    if (hasInitializedRef.current) return;
    hasInitializedRef.current = true;
    if (savedRoute) {
      const validIds = savedRoute.originalOrderIds.filter((id) =>
        requests.some((r) => r.id === id && r.status !== "Completed")
      );
      if (validIds.length >= 2) {
        setSelectedIds(validIds);
        return;
      }
    }
    const defaults = eligibleRequests.slice(0, 6).map((p) => p.request.id);
    if (defaults.length > 0) setSelectedIds(defaults);
  }, [eligibleRequests, requests, savedRoute]);

  // Keep selectedIds pruned if a request is completed or removed elsewhere
  useEffect(() => {
    const activeSet = new Set(
      requests.filter((r) => r.status !== "Completed").map((r) => r.id)
    );
    setSelectedIds((prev) => {
      const next = prev.filter((id) => activeSet.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [requests]);

  const depot =
    DEPOT_LOCATIONS.find((d) => d.id === depotId) ?? DEPOT_LOCATIONS[0];

  const selectedRequests = useMemo(() => {
    const idMap = new Map(requests.map((r) => [r.id, r]));
    return selectedIds
      .map((id) => idMap.get(id))
      .filter((r): r is NonNullable<typeof r> => Boolean(r));
  }, [selectedIds, requests]);

  const optimization = useMemo(() => {
    if (selectedRequests.length < 2) return null;
    return computeRouteOptimization(
      depot,
      selectedRequests,
      scoringWeights,
      returnToDepot
    );
  }, [depot, selectedRequests, scoringWeights, returnToDepot]);

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectAllPending = () => {
    setSelectedIds(
      eligibleRequests
        .filter((p) => p.request.status === "Pending")
        .map((p) => p.request.id)
    );
  };

  const selectTopPriority = () => {
    setSelectedIds(eligibleRequests.slice(0, 6).map((p) => p.request.id));
  };

  const selectedPackages = selectedRequests.reduce(
    (sum, r) => sum + r.packagesNeeded,
    0
  );

  const handleSaveAndViewMap = () => {
    const res = saveOptimizedRoute(depotId, selectedIds, returnToDepot);
    if (!res.ok) {
      notify("error", "Cannot save route", res.error);
      return;
    }
    router.push("/map");
  };

  const handleSaveOnly = () => {
    const res = saveOptimizedRoute(depotId, selectedIds, returnToDepot);
    if (!res.ok) {
      notify("error", "Cannot save route", res.error);
    }
  };

  const handleCompleteRoute = () => {
    const res = completeRouteStops(selectedIds);
    if (!res.ok) {
      notify("error", "Cannot complete deliveries", res.error);
      return;
    }
    setSelectedIds([]);
  };

  return (
    <div className="space-y-5">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-[#221E18]">
            Delivery Route Optimization
          </h2>
          <p className="text-xs text-[#625A4C]">
            Haversine straight-line estimates using the Nearest-Neighbor
            heuristic. No live traffic or GPS.
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-[#CFC4B0] bg-[#ECE5D5] p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setViewMode("multi")}
            className={`px-3.5 py-1.5 rounded-md cursor-pointer transition-colors ${
              viewMode === "multi"
                ? "bg-[#253425] text-[#F6F1E6]"
                : "text-[#625A4C] hover:text-[#221E18]"
            }`}
          >
            Multi-Driver Routes
          </button>
          <button
            type="button"
            onClick={() => setViewMode("single")}
            className={`px-3.5 py-1.5 rounded-md cursor-pointer transition-colors ${
              viewMode === "single"
                ? "bg-[#253425] text-[#F6F1E6]"
                : "text-[#625A4C] hover:text-[#221E18]"
            }`}
          >
            Single Route Optimizer
          </button>
        </div>
      </div>

      {viewMode === "multi" ? (
        <div className="space-y-4">
          {driverMetricsList.length === 0 ? (
            <div className="tz-card rounded-2xl p-10 text-center text-sm text-[#625A4C]">
              No drivers found. Create drivers on{" "}
              <Link href="/drivers" className="text-[#C94A29] font-bold underline">
                Drivers
              </Link>{" "}
              first.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
              {driverMetricsList.map((m) => (
                <div
                  key={m.driver.id}
                  className="tz-card rounded-2xl p-5 flex flex-col gap-4 hover:border-[#C4B79F] transition-colors"
                >
                  <div className="flex items-start justify-between gap-2 pb-3 border-b border-dashed border-[#D6CBB8]">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="h-9 w-9 rounded-xl text-[#FFFDFA] flex items-center justify-center shrink-0"
                        style={{ backgroundColor: m.driver.color }}
                      >
                        <Truck className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-extrabold text-[#221E18] truncate">
                          {m.driver.name}
                        </h3>
                        <p className="text-xs text-[#625A4C] truncate">
                          Hub: {m.depot.area} · {m.driver.vehicleType}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-extrabold tabular-nums text-[#2F6B46] shrink-0">
                      {m.completedCount}/{m.assignedCount} done
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-center text-xs">
                    <div className="rounded-xl bg-[#F0EADC] border border-[#DDD3C0] p-2.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#625A4C]">
                        Planned (est.)
                      </div>
                      <div className="text-sm font-extrabold text-[#221E18] tabular-nums mt-0.5">
                        {m.plannedDistanceKm} km
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#E6F0E9] border border-[#B6D1BF] p-2.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#245638]">
                        Completed (est.)
                      </div>
                      <div className="text-sm font-extrabold text-[#245638] tabular-nums mt-0.5">
                        {m.completedDistanceKm} km
                      </div>
                    </div>
                  </div>

                  <ol className="space-y-2 flex-1 max-h-64 overflow-y-auto pr-1">
                    {m.orderedStops.length === 0 ? (
                      <li className="text-xs text-[#625A4C] py-4 text-center">
                        No stops assigned yet.
                      </li>
                    ) : (
                      m.orderedStops.map((stop) => {
                        const req = reqMap.get(stop.requestId);
                        const delayed = req ? isDeliveryDelayed(req) : false;
                        return (
                          <li
                            key={stop.requestId}
                            className="flex items-start gap-2.5 text-xs rounded-xl border border-[#DDD3C0] p-2.5 bg-[#F6F1E6]/70"
                          >
                            <span
                              className="h-5 w-5 rounded-full text-[#FFFDFA] text-[11px] font-extrabold flex items-center justify-center shrink-0 tabular-nums mt-0.5"
                              style={{
                                backgroundColor:
                                  stop.status === "Failed"
                                    ? "#C94A29"
                                    : m.driver.color,
                              }}
                            >
                              {stop.order}
                            </span>
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-[#221E18] truncate">
                                  {stop.familyName}
                                </span>
                                <StatusBadge status={stop.status} />
                                {delayed && <DelayedBadge />}
                              </div>
                              <p className="text-[#625A4C] mt-0.5">
                                {stop.area} · +{stop.legDistanceKm} km (cum.{" "}
                                {stop.cumulativeDistanceKm} km)
                              </p>
                            </div>
                          </li>
                        );
                      })
                    )}
                  </ol>

                  <div className="pt-3 border-t border-dashed border-[#D6CBB8] flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const res = optimizeDriverRoute(m.driver.id);
                        if (!res.ok)
                          notify("error", "Cannot optimize", res.error);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold uppercase tracking-wide bg-[#C94A29] text-[#FFFDFA] hover:bg-[#AA3C1F] transition-colors cursor-pointer"
                    >
                      <RouteIcon className="h-3.5 w-3.5" />
                      Optimize
                    </button>
                    <Link
                      href={`/driver?id=${m.driver.id}`}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border border-[#CFC4B0] bg-[#F0EADC] text-[#221E18] hover:bg-[#E5DCC9] transition-colors"
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      Driver View
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 tz-card rounded-2xl px-5 py-3.5 text-xs text-[#625A4C]">
            <span>
              Want to assign or reassign stops between drivers without
              duplicates?
            </span>
            <div className="flex items-center gap-3 font-bold">
              <Link
                href="/drivers"
                className="text-[#C94A29] hover:underline"
              >
                Manage Assignments →
              </Link>
              <span className="text-[#CFC4B0]">|</span>
              <Link
                href="/map"
                className="text-[#2F6B46] hover:underline"
              >
                View Multi-Driver Map →
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* KPI Strip */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Original Order Distance"
              value={
                optimization
                  ? `${optimization.savedRoute.originalDistanceKm} km`
                  : "—"
              }
              helper={
                optimization
                  ? `~${optimization.savedRoute.estimatedMinutesOriginal} min incl. stops`
                  : "Select 2+ stops"
              }
              icon={RouteIcon}
            />
            <StatCard
              label="Optimized Distance"
              value={
                optimization
                  ? `${optimization.savedRoute.optimizedDistanceKm} km`
                  : "—"
              }
              helper={
                optimization
                  ? `~${optimization.savedRoute.estimatedMinutesOptimized} min incl. stops`
                  : "Nearest-neighbor order"
              }
              icon={Navigation}
              tone="olive"
            />
            <StatCard
              label="Estimated Distance Saved"
              value={
                optimization
                  ? `${optimization.savedRoute.distanceSavedKm} km`
                  : "—"
              }
              helper={
                optimization
                  ? `${optimization.savedRoute.savingsPercent}% shorter route (straight-line)`
                  : "Compares against selection order"
              }
              icon={TrendingDown}
              tone="green"
            />
            <StatCard
              label="Packages on Route"
              value={selectedPackages}
              helper={`${remainingStock} currently available in stock`}
              icon={Package}
              tone={selectedPackages > remainingStock ? "red" : "default"}
            />
          </section>

          {/* Main Split: Selector + Comparison */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Left: Controls & Stop Selector */}
            <section className="xl:col-span-5 tz-card rounded-2xl p-5 space-y-4">
              <div className="pb-3 border-b border-dashed border-[#D6CBB8]">
                <h2 className="text-sm font-extrabold text-[#221E18]">
                  1. Configure Hub &amp; Delivery Stops
                </h2>
                <p className="text-xs text-[#625A4C] mt-0.5">
                  Heuristic uses Haversine straight-line distance from synthetic
                  Karachi coordinates.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="depot-select"
                    className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
                  >
                    Starting Relief Hub
                  </label>
                  <select
                    id="depot-select"
                    value={depotId}
                    onChange={(e) => setDepotId(e.target.value)}
                    className="tz-input w-full rounded-lg px-3 py-2.5 text-sm font-medium"
                  >
                    {DEPOT_LOCATIONS.map((hub) => (
                      <option key={hub.id} value={hub.id}>
                        {hub.name} ({hub.area})
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-[#4D4538] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={returnToDepot}
                    onChange={(e) => setReturnToDepot(e.target.checked)}
                    className="rounded accent-[#2F6B46]"
                  />
                  Include return trip back to {depot.name}
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={selectAllPending}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold border border-[#CFC4B0] bg-[#F0EADC] text-[#221E18] hover:bg-[#E5DCC9] cursor-pointer"
                >
                  Select All Pending
                </button>
                <button
                  type="button"
                  onClick={selectTopPriority}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold border border-[#B6D1BF] bg-[#E6F0E9] text-[#245638] hover:bg-[#D7E8DC] cursor-pointer"
                >
                  Top 6 by Priority
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#625A4C] hover:text-[#221E18] cursor-pointer"
                >
                  Clear
                </button>
              </div>

              <div className="border border-[#D6CBB8] rounded-xl divide-y divide-dashed divide-[#DFD5C2] max-h-[380px] overflow-y-auto bg-[#F6F1E6]/45">
                {eligibleRequests.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#625A4C]">
                    No pending or in-transit requests left to route.
                  </div>
                ) : (
                  eligibleRequests.map(({ request, breakdown }) => {
                    const checked = selectedIds.includes(request.id);
                    const orderIdx = selectedIds.indexOf(request.id);
                    return (
                      <label
                        key={request.id}
                        className={`flex items-start gap-3 p-3 cursor-pointer transition-colors ${
                          checked ? "bg-[#E6F0E9]/70" : "hover:bg-[#F0EADC]/60"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleId(request.id)}
                          className="mt-1 rounded accent-[#2F6B46]"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-[#221E18] truncate">
                              {request.familyName}
                            </span>
                            <TierBadge
                              tier={breakdown.tier}
                              score={breakdown.totalScore}
                            />
                          </div>
                          <div className="text-xs text-[#625A4C] mt-0.5 flex flex-wrap items-center gap-x-2">
                            <span>{request.area}</span>
                            <span>· {request.packagesNeeded} pack(s)</span>
                            <span>· {request.status}</span>
                            {checked && (
                              <span className="text-[#2F6B46] font-bold">
                                · Original #{orderIdx + 1}
                              </span>
                            )}
                          </div>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>

              {/* Actions */}
              <div className="space-y-2 pt-2">
                <button
                  type="button"
                  disabled={!optimization}
                  onClick={handleSaveAndViewMap}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#C94A29] px-4 py-2.5 text-sm font-bold uppercase tracking-wide text-[#FFFDFA] hover:bg-[#AA3C1F] transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  <MapPin className="h-4 w-4" />
                  Save Route &amp; View on Map
                </button>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!optimization}
                    onClick={handleSaveOnly}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#CFC4B0] bg-[#F0EADC] px-3 py-2 text-xs font-bold text-[#221E18] hover:bg-[#E5DCC9] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save Route Only
                  </button>
                  <button
                    type="button"
                    disabled={!optimization}
                    onClick={handleCompleteRoute}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#B6D1BF] bg-[#E6F0E9] px-3 py-2 text-xs font-bold text-[#245638] hover:bg-[#D7E8DC] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mark Stops Completed
                  </button>
                </div>
              </div>
            </section>

            {/* Right: Side-by-Side Comparison */}
            <section className="xl:col-span-7 tz-card rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-dashed border-[#D6CBB8]">
                <div>
                  <h2 className="text-sm font-extrabold text-[#221E18]">
                    2. Stop Order Comparison
                  </h2>
                  <p className="text-xs text-[#625A4C] mt-0.5">
                    Comparing your original selection sequence against the
                    Nearest-Neighbor heuristic output
                  </p>
                </div>
                {optimization && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#E6F0E9] text-[#245638] border border-[#B6D1BF]">
                    <Clock className="h-3.5 w-3.5" />
                    Saves{" "}
                    {Math.max(
                      0,
                      optimization.savedRoute.estimatedMinutesOriginal -
                        optimization.savedRoute.estimatedMinutesOptimized
                    )}{" "}
                    min est.
                  </span>
                )}
              </div>

              {!optimization ? (
                <div className="rounded-xl border border-dashed border-[#CFC4B0] bg-[#F6F1E6]/50 p-12 text-center text-sm text-[#625A4C]">
                  Select at least{" "}
                  <strong className="text-[#221E18]">
                    2 delivery requests
                  </strong>{" "}
                  on the left to run the Nearest-Neighbor route optimizer and
                  compare total distances.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Original Order */}
                  <div className="rounded-xl border border-[#DDD3C0] p-4 bg-[#F6F1E6]/70 flex flex-col">
                    <div className="flex items-center justify-between pb-3 border-b border-dashed border-[#CFC4B0]">
                      <div>
                        <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#625A4C]">
                          Original Stop Order
                        </h3>
                        <p className="text-xs text-[#8A806F] mt-0.5">
                          Before optimization
                        </p>
                      </div>
                      <span className="text-base font-extrabold text-[#221E18] tabular-nums">
                        {optimization.savedRoute.originalDistanceKm} km
                      </span>
                    </div>
                    <ol className="mt-3 space-y-2.5 flex-1">
                      {optimization.originalStops.map((stop) => (
                        <li
                          key={`orig-${stop.requestId}`}
                          className="flex items-start gap-2.5 text-xs"
                        >
                          <span className="h-5 w-5 rounded-full bg-[#DFD5C2] text-[#221E18] font-bold flex items-center justify-center shrink-0 tabular-nums">
                            {stop.order}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-[#221E18] truncate">
                              {stop.familyName}
                            </p>
                            <p className="text-[#625A4C]">
                              {stop.area} · +{stop.legDistanceKm} km
                            </p>
                          </div>
                        </li>
                      ))}
                      {returnToDepot && (
                        <li className="flex items-center justify-between pt-2 border-t border-dashed border-[#CFC4B0] text-xs text-[#625A4C]">
                          <span>Return to {depot.area} Hub</span>
                          <span className="tabular-nums font-semibold">
                            +{optimization.originalReturnLegKm} km
                          </span>
                        </li>
                      )}
                    </ol>
                  </div>

                  {/* Optimized Order */}
                  <div className="rounded-xl border border-[#2F6B46] p-4 bg-[#E6F0E9]/65 flex flex-col">
                    <div className="flex items-center justify-between pb-3 border-b border-dashed border-[#B6D1BF]">
                      <div>
                        <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#245638]">
                          Optimized Stop Order
                        </h3>
                        <p className="text-xs text-[#3C6A4C] mt-0.5">
                          Nearest-Neighbor heuristic
                        </p>
                      </div>
                      <span className="text-base font-extrabold text-[#245638] tabular-nums">
                        {optimization.savedRoute.optimizedDistanceKm} km
                      </span>
                    </div>
                    <ol className="mt-3 space-y-2.5 flex-1">
                      {optimization.optimizedStops.map((stop) => (
                        <li
                          key={`opt-${stop.requestId}`}
                          className="flex items-start gap-2.5 text-xs"
                        >
                          <span className="h-5 w-5 rounded-full bg-[#253425] text-[#F6F1E6] font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                            {stop.order}
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-bold text-[#221E18] truncate">
                                {stop.familyName}
                              </p>
                              <UrgencyBadge urgency={stop.urgency} />
                            </div>
                            <p className="text-[#3C6A4C]">
                              {stop.area} · +{stop.legDistanceKm} km (cum.{" "}
                              {stop.cumulativeDistanceKm} km)
                            </p>
                          </div>
                        </li>
                      ))}
                      {returnToDepot && (
                        <li className="flex items-center justify-between pt-2 border-t border-dashed border-[#B6D1BF] text-xs text-[#245638]">
                          <span>Return to {depot.area} Hub</span>
                          <span className="tabular-nums font-bold">
                            +{optimization.optimizedReturnLegKm} km
                          </span>
                        </li>
                      )}
                    </ol>
                  </div>
                </div>
              )}

              {/* Methodology note */}
              <div className="rounded-xl bg-[#F0EADC] border border-[#DDD3C0] p-3.5 text-xs text-[#4D4538] leading-relaxed">
                <strong className="text-[#221E18]">How it works:</strong>{" "}
                Starting at the selected relief hub, the Nearest-Neighbor
                heuristic repeatedly selects the closest unvisited family pin
                computed with the{" "}
                <span className="font-bold text-[#2F6B46]">Haversine</span>{" "}
                great-circle formula. Estimated travel times assume an average
                urban Karachi speed of 22 km/h plus a 6-minute hand-off per
                stop. Actual road distances may differ due to traffic and road
                geometry.
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
