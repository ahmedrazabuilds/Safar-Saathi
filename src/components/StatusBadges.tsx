"use client";

import {
  getAvailabilityStyles,
  getStatusStyles,
  getTierStyles,
  getUrgencyStyles,
} from "@/lib/format";
import {
  DriverAvailability,
  PriorityTier,
  RequestStatus,
  UrgencyLevel,
} from "@/lib/types";

export function UrgencyBadge({ urgency }: { urgency: UrgencyLevel }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border whitespace-nowrap ${getUrgencyStyles(
        urgency
      )}`}
    >
      {urgency}
    </span>
  );
}

export function StatusBadge({ status }: { status: RequestStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold uppercase tracking-wide border whitespace-nowrap ${getStatusStyles(
        status
      )}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          status === "Completed"
            ? "bg-[#2F6B46]"
            : status === "In Transit"
            ? "bg-[#485B4C]"
            : status === "Failed"
            ? "bg-[#C94A29]"
            : "bg-[#B37314]"
        }`}
      />
      {status}
    </span>
  );
}

export function AvailabilityBadge({
  availability,
}: {
  availability: DriverAvailability;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold uppercase tracking-wide border whitespace-nowrap ${getAvailabilityStyles(
        availability
      )}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          availability === "Available"
            ? "bg-[#2F6B46]"
            : availability === "On Route"
            ? "bg-[#B37314]"
            : "bg-[#8A806F]"
        }`}
      />
      {availability}
    </span>
  );
}

export function DelayedBadge({ label }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border bg-[#FAEAE4] text-[#A9391C] border-[#E8B7A5] whitespace-nowrap">
      Delayed{label ? ` · ${label}` : ""}
    </span>
  );
}

export function TierBadge({
  tier,
  score,
}: {
  tier: PriorityTier;
  score?: number;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border whitespace-nowrap ${getTierStyles(
        tier
      )}`}
    >
      {tier}
      {score !== undefined && <span className="tabular-nums">· {score}</span>}
    </span>
  );
}
