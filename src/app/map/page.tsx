"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Info, Navigation, Route as RouteIcon, Truck } from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import { DEPOT_LOCATIONS } from "@/lib/karachi-data";
import { computeRouteOptimization } from "@/lib/routing";
import { StatusBadge, UrgencyBadge } from "@/components/StatusBadges";
import type { DriverMapLayer } from "@/components/KarachiMap";

const KarachiMap = dynamic(() => import("@/components/KarachiMap"), {
  ssr: false,
  loading: () => (
    <div className="h-[540px] rounded-xl border border-[#CFC4B0] bg-[#ECE5D5] animate-pulse flex items-center justify-center text-sm font-medium text-[#625A4C]">
      Loading interactive Karachi atlas...
    </div>
  ),
});

export default function DeliveryMapPage() {
  const {
    requests,
    drivers,
    driverRoutes,
    driverMetricsList,
    prioritizedRequests,
    scoringWeights,
    savedRoute,
  } = useAppData();

  const [mode, setMode] = useState<"drivers" | "single">("drivers");
  const [driverFilter, setDriverFilter] = useState<string>("all");
  const [showOriginalLine, setShowOriginalLine] = useState(true);
  const [showAllPins, setShowAllPins] = useState(true);
  const [focusedRequestId, setFocusedRequestId] = useState<string | null>(null);

  const scoreMap = useMemo(
    () =>
      new Map(
        prioritizedRequests.map((p) => [p.request.id, p.breakdown.totalScore])
      ),
    [prioritizedRequests]
  );

  const driverLayers = useMemo<DriverMapLayer[]>(() => {
    return driverMetricsList
      .filter(
        (m) =>
          (driverFilter === "all" || m.driver.id === driverFilter) &&
          m.orderedStops.length > 0
      )
      .map((m) => ({
        driver: m.driver,
        depot: m.depot,
        stops: m.orderedStops,
        returnToDepot: driverRoutes[m.driver.id]?.returnToDepot ?? true,
      }));
  }, [driverMetricsList, driverFilter, driverRoutes]);

  // Single route view fallback (preserved)
  const activeRouteView = useMemo(() => {
    const reqMap = new Map(requests.map((r) => [r.id, r]));

    if (savedRoute) {
      const depot =
        DEPOT_LOCATIONS.find((d) => d.id === savedRoute.depotId) ??
        DEPOT_LOCATIONS[0];
      const selected = savedRoute.originalOrderIds
        .map((id) => reqMap.get(id))
        .filter((r): r is NonNullable<typeof r> => Boolean(r));
      if (selected.length >= 2) {
        return {
          isSaved: true,
          depot,
          returnToDepot: savedRoute.returnToDepot,
          ...computeRouteOptimization(
            depot,
            selected,
            scoringWeights,
            savedRoute.returnToDepot
          ),
        };
      }
    }

    const fallbackStops = prioritizedRequests
      .filter(
        (p) =>
          p.request.status !== "Completed" && p.request.status !== "Failed"
      )
      .slice(0, 6)
      .map((p) => p.request);
    const depot = DEPOT_LOCATIONS[0];
    if (fallbackStops.length >= 2) {
      return {
        isSaved: false,
        depot,
        returnToDepot: true,
        ...computeRouteOptimization(depot, fallbackStops, scoringWeights, true),
      };
    }

    return null;
  }, [requests, prioritizedRequests, scoringWeights, savedRoute]);

  const depot = activeRouteView?.depot ?? DEPOT_LOCATIONS[0];

  const visibleDriverMetrics = useMemo(
    () =>
      driverMetricsList.filter(
        (m) => driverFilter === "all" || m.driver.id === driverFilter
      ),
    [driverMetricsList, driverFilter]
  );

  return (
    <div className="space-y-4">
      {/* Demo Coordinates Banner & Mode Controls */}
      <div className="rounded-2xl border border-[#B6D1BF] bg-[#E6F0E9] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 text-xs text-[#1D3E29]">
          <Info className="h-4 w-4 text-[#2F6B46] shrink-0 mt-0.5" />
          <span>
            <strong className="font-extrabold">Demonstration Data:</strong>{" "}
            Synthetic Karachi coordinates and straight-line Haversine estimates.
            No live GPS tracking is enabled.
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-[#221E18]">
          <div className="inline-flex rounded-lg border border-[#B6D1BF] bg-[#FFFDFA] p-0.5">
            <button
              type="button"
              onClick={() => setMode("drivers")}
              className={`px-3 py-1 rounded-md cursor-pointer transition-colors ${
                mode === "drivers"
                  ? "bg-[#253425] text-[#F6F1E6]"
                  : "text-[#625A4C] hover:text-[#221E18]"
              }`}
            >
              Multi-Driver Routes
            </button>
            <button
              type="button"
              onClick={() => setMode("single")}
              className={`px-3 py-1 rounded-md cursor-pointer transition-colors ${
                mode === "single"
                  ? "bg-[#253425] text-[#F6F1E6]"
                  : "text-[#625A4C] hover:text-[#221E18]"
              }`}
            >
              Single Route
            </button>
          </div>
          {mode === "single" && (
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#1D3E29]">
              <input
                type="checkbox"
                checked={showOriginalLine}
                onChange={(e) => setShowOriginalLine(e.target.checked)}
                className="accent-[#2F6B46]"
              />
              Original (dashed)
            </label>
          )}
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#1D3E29]">
            <input
              type="checkbox"
              checked={showAllPins}
              onChange={(e) => setShowAllPins(e.target.checked)}
              className="accent-[#2F6B46]"
            />
            All Karachi Pins
          </label>
        </div>
      </div>

      {/* Driver Filter Pills */}
      {mode === "drivers" && drivers.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDriverFilter("all")}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
              driverFilter === "all"
                ? "bg-[#253425] text-[#F6F1E6] border-[#253425]"
                : "bg-[#FFFDFA] text-[#4D4538] border-[#CFC4B0] hover:bg-[#F0EADC]"
            }`}
          >
            All Drivers ({drivers.length})
          </button>
          {driverMetricsList.map((m) => (
            <button
              key={m.driver.id}
              type="button"
              onClick={() => setDriverFilter(m.driver.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                driverFilter === m.driver.id
                  ? "text-[#FFFDFA] border-transparent"
                  : "bg-[#FFFDFA] text-[#4D4538] border-[#CFC4B0] hover:bg-[#F0EADC]"
              }`}
              style={
                driverFilter === m.driver.id
                  ? { backgroundColor: m.driver.color }
                  : undefined
              }
            >
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{
                  backgroundColor:
                    driverFilter === m.driver.id ? "#FFFDFA" : m.driver.color,
                }}
              />
              {m.driver.name} ({m.assignedCount})
            </button>
          ))}
        </div>
      )}

      {/* Map + Side Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-8 h-[520px] sm:h-[600px]">
          <KarachiMap
            depot={depot}
            allRequests={requests}
            optimizedStops={activeRouteView?.optimizedStops ?? []}
            originalStops={activeRouteView?.originalStops ?? []}
            driverLayers={mode === "drivers" ? driverLayers : undefined}
            showOriginalLine={showOriginalLine}
            showAllPins={showAllPins}
            returnToDepot={activeRouteView?.returnToDepot ?? true}
            focusedRequestId={focusedRequestId}
            scoreMap={scoreMap}
          />
        </div>

        {/* Route Stops Panel */}
        <aside className="xl:col-span-4 tz-card rounded-2xl flex flex-col max-h-[600px] overflow-hidden">
          {mode === "drivers" ? (
            <>
              <div className="p-4 border-b border-dashed border-[#D6CBB8] bg-[#F0EADC]/50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Truck className="h-4 w-4 text-[#2F6B46]" />
                  <h2 className="text-sm font-extrabold text-[#221E18]">
                    Driver Routes
                  </h2>
                </div>
                <Link
                  href="/routes"
                  className="text-xs font-bold text-[#C94A29] hover:underline"
                >
                  Optimize →
                </Link>
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-dashed divide-[#D6CBB8]">
                {visibleDriverMetrics.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#625A4C]">
                    No drivers configured yet.
                  </div>
                ) : (
                  visibleDriverMetrics.map((m) => (
                    <div key={m.driver.id} className="p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-3 w-3 rounded-full shrink-0"
                            style={{ backgroundColor: m.driver.color }}
                          />
                          <p className="text-xs font-extrabold text-[#221E18] truncate">
                            {m.driver.name}
                          </p>
                        </div>
                        <span className="text-[11px] font-bold tabular-nums text-[#625A4C] shrink-0">
                          {m.completedDistanceKm}/{m.plannedDistanceKm} km
                        </span>
                      </div>
                      {m.orderedStops.length === 0 ? (
                        <p className="text-[11px] text-[#8A806F] pl-5">
                          No stops assigned.
                        </p>
                      ) : (
                        <div className="space-y-1">
                          {m.orderedStops.map((stop) => (
                            <button
                              key={stop.requestId}
                              type="button"
                              onClick={() =>
                                setFocusedRequestId(stop.requestId)
                              }
                              className={`w-full text-left px-2.5 py-2 rounded-xl flex items-start gap-2.5 cursor-pointer transition-colors border ${
                                focusedRequestId === stop.requestId
                                  ? "bg-[#E6F0E9] border-[#B6D1BF]"
                                  : "hover:bg-[#F6F1E6] border-transparent"
                              }`}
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
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="text-xs font-bold text-[#221E18] truncate">
                                    {stop.familyName}
                                  </span>
                                  <StatusBadge status={stop.status} />
                                </div>
                                <p className="text-[11px] text-[#625A4C] mt-0.5">
                                  {stop.area} · +{stop.legDistanceKm} km (est.)
                                </p>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            <>
              <div className="p-4 border-b border-dashed border-[#D6CBB8] bg-[#F0EADC]/50">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Navigation className="h-4 w-4 text-[#C94A29]" />
                    <h2 className="text-sm font-extrabold text-[#221E18]">
                      {activeRouteView?.isSaved
                        ? "Saved Optimized Route"
                        : "Preview Route (Top 6 Active)"}
                    </h2>
                  </div>
                  <Link
                    href="/routes"
                    className="text-xs font-bold text-[#C94A29] hover:underline"
                  >
                    Edit →
                  </Link>
                </div>
                {activeRouteView && (
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-[#FFFDFA] border border-[#DDD3C0] p-2">
                      <div className="text-[10px] text-[#625A4C] uppercase font-bold">
                        Distance
                      </div>
                      <div className="text-xs font-extrabold text-[#221E18] tabular-nums mt-0.5">
                        {activeRouteView.savedRoute.optimizedDistanceKm} km
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#E6F0E9] border border-[#B6D1BF] p-2">
                      <div className="text-[10px] text-[#245638] uppercase font-bold">
                        Saved
                      </div>
                      <div className="text-xs font-extrabold text-[#245638] tabular-nums mt-0.5">
                        {activeRouteView.savedRoute.distanceSavedKm} km
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#FFFDFA] border border-[#DDD3C0] p-2">
                      <div className="text-[10px] text-[#625A4C] uppercase font-bold">
                        Packs
                      </div>
                      <div className="text-xs font-extrabold text-[#221E18] tabular-nums mt-0.5">
                        {activeRouteView.savedRoute.totalPackages}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-dashed divide-[#DFD5C2]">
                <div className="px-4 py-2.5 bg-[#F6F1E6] text-xs flex items-center gap-2.5">
                  <span className="h-6 w-6 rounded-lg bg-[#253425] text-[#F6F1E6] text-[9px] font-extrabold flex items-center justify-center shrink-0">
                    HUB
                  </span>
                  <div className="min-w-0">
                    <p className="font-extrabold text-[#221E18] truncate">
                      {depot.name}
                    </p>
                    <p className="text-[11px] text-[#625A4C]">{depot.area}</p>
                  </div>
                </div>

                {!activeRouteView ? (
                  <div className="p-8 text-center text-xs text-[#625A4C]">
                    <RouteIcon className="h-6 w-6 text-[#8A806F] mx-auto mb-2" />
                    No route available yet.
                  </div>
                ) : (
                  activeRouteView.optimizedStops.map((stop) => {
                    const isFocused = focusedRequestId === stop.requestId;
                    return (
                      <button
                        key={stop.requestId}
                        type="button"
                        onClick={() => setFocusedRequestId(stop.requestId)}
                        className={`w-full text-left px-4 py-3 flex items-start gap-2.5 transition-colors cursor-pointer ${
                          isFocused ? "bg-[#FAEAE4]" : "hover:bg-[#F6F1E6]"
                        }`}
                      >
                        <span className="h-6 w-6 rounded-full bg-[#C94A29] text-[#FFFDFA] text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                          {stop.order}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-[#221E18] truncate">
                              {stop.familyName}
                            </p>
                            <UrgencyBadge urgency={stop.urgency} />
                          </div>
                          <p className="text-[11px] text-[#625A4C] mt-0.5">
                            {stop.area} · {stop.packagesNeeded} pack(s) · +
                            {stop.legDistanceKm} km (est.)
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </>
          )}

          {/* Legend */}
          <div className="p-3 border-t border-dashed border-[#D6CBB8] bg-[#ECE5D5] flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[11px] font-semibold text-[#4D4538]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#B37314]" />
              Pending
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#485B4C]" />
              In Transit
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#2F6B46]" />
              Completed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#C94A29]" />
              Failed
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
