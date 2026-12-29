"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  Package,
  Phone,
  Truck,
  X,
  XCircle,
} from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import {
  FAILURE_REASONS,
  formatDelayDuration,
  getDelayMinutes,
  isDeliveryDelayed,
} from "@/lib/delivery";
import { formatDateTime } from "@/lib/format";
import {
  AvailabilityBadge,
  DelayedBadge,
  StatusBadge,
  UrgencyBadge,
} from "@/components/StatusBadges";
import { FailureReason, RationRequest } from "@/lib/types";

function DriverMobileContent() {
  const searchParams = useSearchParams();
  const {
    drivers,
    driverMetricsList,
    requests,
    markDeliveryCompleted,
    markDeliveryFailed,
    notify,
  } = useAppData();

  const paramId = searchParams.get("id");
  const [selectedDriverId, setSelectedDriverId] = useState<string>("");
  const [failTarget, setFailTarget] = useState<RationRequest | null>(null);
  const [failureReason, setFailureReason] = useState<FailureReason>(
    FAILURE_REASONS[0]
  );
  const [failureNotes, setFailureNotes] = useState("");
  const [failError, setFailError] = useState<string | null>(null);

  useEffect(() => {
    if (paramId && drivers.some((d) => d.id === paramId)) {
      setSelectedDriverId(paramId);
      return;
    }
    if (!selectedDriverId && drivers.length > 0) {
      setSelectedDriverId(drivers[0].id);
    } else if (
      selectedDriverId &&
      !drivers.some((d) => d.id === selectedDriverId)
    ) {
      setSelectedDriverId(drivers[0]?.id ?? "");
    }
  }, [paramId, drivers, selectedDriverId]);

  const activeMetrics = useMemo(
    () =>
      driverMetricsList.find((m) => m.driver.id === selectedDriverId) ??
      driverMetricsList[0] ??
      null,
    [driverMetricsList, selectedDriverId]
  );

  const reqMap = useMemo(
    () => new Map(requests.map((r) => [r.id, r])),
    [requests]
  );

  const handleComplete = (requestId: string) => {
    const res = markDeliveryCompleted(requestId);
    if (!res.ok) {
      notify("error", "Cannot complete delivery", res.error);
    }
  };

  const openFailModal = (req: RationRequest) => {
    setFailTarget(req);
    setFailureReason(req.failureReason ?? FAILURE_REASONS[0]);
    setFailureNotes(req.failureNotes ?? "");
    setFailError(null);
  };

  const handleFailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!failTarget) return;
    setFailError(null);
    if (!failureReason) {
      setFailError("Please select a reason for this failed delivery.");
      return;
    }
    const res = markDeliveryFailed(failTarget.id, failureReason, failureNotes);
    if (!res.ok) {
      setFailError(res.error ?? "Unable to record failed delivery.");
      return;
    }
    setFailTarget(null);
  };

  if (drivers.length === 0 || !activeMetrics) {
    return (
      <div className="max-w-md mx-auto tz-card rounded-2xl p-8 text-center space-y-3">
        <Truck className="h-8 w-8 text-[#8A806F] mx-auto" />
        <h2 className="text-base font-extrabold text-[#221E18]">
          No demo drivers found
        </h2>
        <p className="text-xs text-[#625A4C]">
          Create a driver and assign delivery requests first.
        </p>
        <Link
          href="/drivers"
          className="inline-flex items-center px-4 py-2 rounded-lg text-sm font-bold uppercase tracking-wide bg-[#C94A29] text-[#FFFDFA]"
        >
          Go to Drivers
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto space-y-4 pb-8">
      {/* Honest Demo Banner */}
      <div className="rounded-xl border border-[#B6D1BF] bg-[#E6F0E9] p-3.5 text-xs text-[#1D3E29] flex items-start gap-2.5">
        <Info className="h-4 w-4 text-[#2F6B46] shrink-0 mt-0.5" />
        <span>
          <strong className="font-extrabold">Demo Driver Mobile View:</strong>{" "}
          Simulates a driver&apos;s phone using LocalStorage. No live GPS
          tracking or multi-device sync is enabled.
        </span>
      </div>

      {/* Driver Selector Slip */}
      <div className="tz-card rounded-2xl p-4 space-y-3">
        <label
          htmlFor="mobile-driver-select"
          className="block tz-kicker text-[#625A4C]"
        >
          Pocket Counter · Select Driver
        </label>
        <select
          id="mobile-driver-select"
          value={activeMetrics.driver.id}
          onChange={(e) => setSelectedDriverId(e.target.value)}
          className="tz-input w-full rounded-xl px-3.5 py-3 text-sm font-bold"
        >
          {drivers.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} ({d.vehicleType} · {d.capacity} packs)
            </option>
          ))}
        </select>

        <div className="flex items-center justify-between pt-2 border-t border-dashed border-[#D6CBB8]">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#4D4538]">
            <span
              className="h-3 w-3 rounded-full"
              style={{ backgroundColor: activeMetrics.driver.color }}
            />
            <span>{activeMetrics.depot.name}</span>
          </div>
          <AvailabilityBadge availability={activeMetrics.driver.availability} />
        </div>
      </div>

      {/* Dark Olive Route Progress Hero (TEZGAH Producer Style!) */}
      <div className="tz-card-olive rounded-2xl p-5 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#9FE0B4]">
              Active Run · Progress
            </p>
            <p className="text-xl font-extrabold text-[#F6F1E6] tabular-nums mt-0.5">
              {activeMetrics.completedCount} / {activeMetrics.assignedCount}{" "}
              stops done
            </p>
          </div>
          <span className="text-2xl font-extrabold text-[#9FE0B4] tabular-nums">
            {activeMetrics.progressPct}%
          </span>
        </div>

        <div className="h-2.5 rounded-full bg-[#192319] overflow-hidden border border-[#3A4C3A]">
          <div
            className="h-full rounded-full transition-all duration-300 bg-[#9FE0B4]"
            style={{ width: `${activeMetrics.progressPct}%` }}
          />
        </div>

        <div className="grid grid-cols-3 gap-2 text-center text-xs pt-1">
          <div className="rounded-xl bg-[#1D291D] border border-[#3A4C3A] p-2.5">
            <div className="text-[#B5C6B7] text-[9px] font-bold uppercase tracking-wider">
              Planned (est.)
            </div>
            <div className="font-extrabold text-[#F6F1E6] tabular-nums mt-0.5">
              {activeMetrics.plannedDistanceKm} km
            </div>
          </div>
          <div className="rounded-xl bg-[#1D291D] border border-[#3A4C3A] p-2.5">
            <div className="text-[#9FE0B4] text-[9px] font-bold uppercase tracking-wider">
              Done (est.)
            </div>
            <div className="font-extrabold text-[#9FE0B4] tabular-nums mt-0.5">
              {activeMetrics.completedDistanceKm} km
            </div>
          </div>
          <div className="rounded-xl bg-[#1D291D] border border-[#3A4C3A] p-2.5">
            <div className="text-[#F3B09F] text-[9px] font-bold uppercase tracking-wider">
              Failed
            </div>
            <div className="font-extrabold text-[#F3B09F] tabular-nums mt-0.5">
              {activeMetrics.failedCount}
            </div>
          </div>
        </div>
      </div>

      {/* Ordered Assigned Stop Slips */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-extrabold uppercase tracking-wide text-[#221E18]">
            Assigned Order Slips
          </h2>
          <Link
            href="/map"
            className="text-xs font-bold text-[#C94A29] hover:underline"
          >
            View Map →
          </Link>
        </div>

        {activeMetrics.orderedStops.length === 0 ? (
          <div className="tz-card rounded-2xl p-8 text-center text-sm text-[#625A4C]">
            No stops are assigned to {activeMetrics.driver.name} yet.
          </div>
        ) : (
          activeMetrics.orderedStops.map((stop) => {
            const req = reqMap.get(stop.requestId);
            if (!req) return null;
            const delayed = isDeliveryDelayed(req);
            const delayMins = getDelayMinutes(req);

            return (
              <div
                key={stop.requestId}
                className="tz-card rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-dashed border-[#D6CBB8]">
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className="h-9 w-9 rounded-full text-[#FFFDFA] text-sm font-extrabold flex items-center justify-center shrink-0 tabular-nums"
                      style={{ backgroundColor: activeMetrics.driver.color }}
                    >
                      {stop.order}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold text-[#221E18]">
                        {req.familyName}
                      </h3>
                      <p className="text-xs text-[#625A4C] mt-0.5 flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-[#C94A29] shrink-0" />
                        <span>
                          {req.area} · {req.addressNote}
                        </span>
                      </p>
                    </div>
                  </div>
                  <UrgencyBadge urgency={req.urgency} />
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-[#625A4C]">
                  <StatusBadge status={req.status} />
                  {delayed && (
                    <DelayedBadge label={formatDelayDuration(delayMins)} />
                  )}
                  <span className="inline-flex items-center gap-1 font-semibold text-[#221E18]">
                    <Package className="h-3.5 w-3.5 text-[#8A806F]" />
                    {req.packagesNeeded} pack(s)
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5 text-[#8A806F]" />
                    {req.contactPhone}
                  </span>
                </div>

                <div className="text-xs text-[#625A4C] flex flex-wrap items-center justify-between gap-1 pt-2 border-t border-dashed border-[#DFD5C2]">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[#8A806F]" />
                    {req.scheduledDeadline
                      ? formatDateTime(req.scheduledDeadline)
                      : "No deadline set"}
                  </span>
                  <span className="tabular-nums font-bold text-[#221E18]">
                    +{stop.legDistanceKm} km est.
                  </span>
                </div>

                {req.status === "Completed" && (
                  <div className="rounded-xl bg-[#E6F0E9] border border-[#B6D1BF] px-3.5 py-2.5 text-xs font-semibold text-[#245638] flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      Delivered
                      {req.completedAt
                        ? ` at ${formatDateTime(req.completedAt)}`
                        : ""}
                      . Stock deducted once.
                    </span>
                  </div>
                )}

                {req.status === "Failed" && (
                  <div className="rounded-xl bg-[#FAEAE4] border border-[#E8B7A5] px-3.5 py-2.5 text-xs text-[#A9391C] space-y-0.5">
                    <div className="font-bold inline-flex items-center gap-1.5">
                      <XCircle className="h-4 w-4 shrink-0" />
                      Failed: {req.failureReason}
                    </div>
                    {req.failureNotes && (
                      <p className="text-[#873019] pl-5">{req.failureNotes}</p>
                    )}
                    <p className="text-[11px] text-[#625A4C] pl-5">
                      Inventory was NOT deducted.
                    </p>
                  </div>
                )}

                {/* Large Mobile Tap Actions */}
                {req.status !== "Completed" && (
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleComplete(req.id)}
                      className="min-h-[48px] rounded-xl bg-[#2F6B46] text-[#FFFDFA] text-sm font-bold uppercase tracking-wide flex items-center justify-center gap-2 active:scale-[0.98] hover:bg-[#245638] transition-all cursor-pointer"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Completed
                    </button>
                    <button
                      type="button"
                      onClick={() => openFailModal(req)}
                      className="min-h-[48px] rounded-xl border border-[#E8B7A5] bg-[#FAEAE4] text-[#A9391C] text-sm font-bold uppercase tracking-wide flex items-center justify-center gap-2 active:scale-[0.98] hover:bg-[#F5DDD4] transition-all cursor-pointer"
                    >
                      <XCircle className="h-4 w-4" />
                      Failed
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Failed Delivery Modal */}
      {failTarget && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#221E18]/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#FFFDFA] border border-[#CFC4B0] shadow-2xl p-5">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-dashed border-[#D6CBB8]">
              <div>
                <h3 className="text-base font-extrabold text-[#221E18]">
                  Record Failed Delivery
                </h3>
                <p className="text-xs text-[#625A4C] mt-0.5">
                  {failTarget.familyName} ({failTarget.area}) — stock will NOT
                  be deducted.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFailTarget(null)}
                className="p-1 text-[#625A4C] hover:text-[#221E18] cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleFailSubmit} className="mt-4 space-y-4">
              {failError && (
                <div className="rounded-xl border border-[#E8B7A5] bg-[#FAEAE4] px-3 py-2 text-xs text-[#A9391C] flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {failError}
                </div>
              )}
              <div>
                <label
                  htmlFor="fail-reason"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
                >
                  Failure Reason *
                </label>
                <select
                  id="fail-reason"
                  value={failureReason}
                  onChange={(e) =>
                    setFailureReason(e.target.value as FailureReason)
                  }
                  className="tz-input w-full rounded-lg px-3.5 py-2.5 text-sm font-medium"
                  required
                >
                  {FAILURE_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="fail-notes"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
                >
                  Notes (Optional)
                </label>
                <textarea
                  id="fail-notes"
                  rows={3}
                  value={failureNotes}
                  onChange={(e) => setFailureNotes(e.target.value)}
                  placeholder="Add gate landmark, retry time, or caller update..."
                  className="tz-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-dashed border-[#D6CBB8]">
                <button
                  type="button"
                  onClick={() => setFailTarget(null)}
                  className="px-4 py-2.5 rounded-lg text-sm font-semibold border border-[#CFC4B0] bg-[#F0EADC] text-[#625A4C] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-lg text-sm font-bold uppercase tracking-wide bg-[#C94A29] text-[#FFFDFA] hover:bg-[#AA3C1F] cursor-pointer"
                >
                  Save Failed Status
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DriverMobilePage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-lg mx-auto h-72 rounded-2xl bg-[#FFFDFA] border border-[#DBD1BE] animate-pulse" />
      }
    >
      <DriverMobileContent />
    </Suspense>
  );
}
