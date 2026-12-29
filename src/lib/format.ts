import {
  DriverAvailability,
  PriorityTier,
  RequestStatus,
  UrgencyLevel,
} from "./types";

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-PK", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-PK", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function toDateTimeLocalValue(iso?: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function getUrgencyStyles(urgency: UrgencyLevel): string {
  switch (urgency) {
    case "Critical":
      return "bg-[#FAEAE4] text-[#A9391C] border-[#E8B7A5]";
    case "High":
      return "bg-[#FAF0DA] text-[#8F590B] border-[#E5CAA0]";
    case "Medium":
      return "bg-[#E6F0E9] text-[#245638] border-[#B6D1BF]";
    case "Low":
      return "bg-[#F0EADC] text-[#625A4C] border-[#D6CBB8]";
  }
}

export function getStatusStyles(status: RequestStatus): string {
  switch (status) {
    case "Completed":
      return "bg-[#E6F0E9] text-[#245638] border-[#B6D1BF]";
    case "In Transit":
      return "bg-[#E8EDE8] text-[#304234] border-[#C1CCC2]";
    case "Pending":
      return "bg-[#FAF0DA] text-[#8F590B] border-[#E5CAA0]";
    case "Failed":
      return "bg-[#FAEAE4] text-[#A9391C] border-[#E8B7A5]";
  }
}

export function getAvailabilityStyles(
  availability: DriverAvailability
): string {
  switch (availability) {
    case "Available":
      return "bg-[#E6F0E9] text-[#245638] border-[#B6D1BF]";
    case "On Route":
      return "bg-[#FAF0DA] text-[#8F590B] border-[#E5CAA0]";
    case "Unavailable":
      return "bg-[#F0EADC] text-[#625A4C] border-[#D6CBB8]";
  }
}

export function getTierStyles(tier: PriorityTier): string {
  switch (tier) {
    case "Critical":
      return "bg-[#FAEAE4] text-[#A9391C] border-[#E8B7A5]";
    case "High":
      return "bg-[#FAF0DA] text-[#8F590B] border-[#E5CAA0]";
    case "Medium":
      return "bg-[#E6F0E9] text-[#245638] border-[#B6D1BF]";
    case "Low":
      return "bg-[#F0EADC] text-[#625A4C] border-[#D6CBB8]";
  }
}

export function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
