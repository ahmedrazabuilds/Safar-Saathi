import { computeRouteOptimization } from "./routing";
import {
  DepotLocation,
  Driver,
  FailureReason,
  RationRequest,
  RouteStop,
  SavedRoute,
  ScoringWeights,
} from "./types";

export const FAILURE_REASONS: FailureReason[] = [
  "Family Not Available",
  "Incorrect Address",
  "Phone Unreachable",
  "Area Access Blocked",
  "Refused Package",
  "Other",
];

export const DRIVER_COLORS = [
  "#2F6B46",
  "#C94A29",
  "#B37314",
  "#2D5D7B",
  "#7A3E52",
  "#485B4C",
];

export function isDeliveryDelayed(
  request: RationRequest,
  now = new Date()
): boolean {
  if (!request.scheduledDeadline) return false;
  const deadlineMs = new Date(request.scheduledDeadline).getTime();
  if (Number.isNaN(deadlineMs)) return false;

  if (request.status === "Completed") {
    if (!request.completedAt) return false;
    const completedMs = new Date(request.completedAt).getTime();
    return !Number.isNaN(completedMs) && completedMs > deadlineMs;
  }

  return now.getTime() > deadlineMs;
}

export function getDelayMinutes(
  request: RationRequest,
  now = new Date()
): number {
  if (!isDeliveryDelayed(request, now) || !request.scheduledDeadline) return 0;
  const deadlineMs = new Date(request.scheduledDeadline).getTime();
  const compareMs =
    request.status === "Completed" && request.completedAt
      ? new Date(request.completedAt).getTime()
      : now.getTime();
  return Math.max(1, Math.round((compareMs - deadlineMs) / 60000));
}

export function formatDelayDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m late`;
  const hours = Math.floor(minutes / 60);
  const remMin = minutes % 60;
  if (hours < 24) return remMin > 0 ? `${hours}h ${remMin}m late` : `${hours}h late`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h late`;
}

export interface DriverMetrics {
  driver: Driver;
  depot: DepotLocation;
  assignedRequests: RationRequest[];
  orderedStops: RouteStop[];
  originalStops: RouteStop[];
  returnLegKm: number;
  savedRoute: SavedRoute | null;
  assignedCount: number;
  completedCount: number;
  failedCount: number;
  pendingCount: number;
  inTransitCount: number;
  delayedCount: number;
  totalPackages: number;
  capacityUsedPct: number;
  overCapacity: boolean;
  progressPct: number;
  plannedDistanceKm: number;
  completedDistanceKm: number;
}

/**
 * Computes independent Haversine + Nearest-Neighbor route metrics and live
 * progress counters for a single driver's assigned stops.
 */
export function computeDriverMetrics(
  driver: Driver,
  depot: DepotLocation,
  allRequests: RationRequest[],
  weights: ScoringWeights,
  returnToDepot = true,
  now = new Date()
): DriverMetrics {
  const assignedRequests = allRequests.filter(
    (r) => r.assignedDriverId === driver.id
  );

  const completedCount = assignedRequests.filter(
    (r) => r.status === "Completed"
  ).length;
  const failedCount = assignedRequests.filter(
    (r) => r.status === "Failed"
  ).length;
  const pendingCount = assignedRequests.filter(
    (r) => r.status === "Pending"
  ).length;
  const inTransitCount = assignedRequests.filter(
    (r) => r.status === "In Transit"
  ).length;
  const delayedCount = assignedRequests.filter((r) =>
    isDeliveryDelayed(r, now)
  ).length;

  const totalPackages = assignedRequests.reduce(
    (sum, r) => sum + r.packagesNeeded,
    0
  );
  const capacityUsedPct =
    driver.capacity > 0
      ? Math.round((totalPackages / driver.capacity) * 100)
      : 0;
  const assignedCount = assignedRequests.length;
  const progressPct =
    assignedCount > 0 ? Math.round((completedCount / assignedCount) * 100) : 0;

  if (assignedRequests.length === 0) {
    return {
      driver,
      depot,
      assignedRequests,
      orderedStops: [],
      originalStops: [],
      returnLegKm: 0,
      savedRoute: null,
      assignedCount,
      completedCount,
      failedCount,
      pendingCount,
      inTransitCount,
      delayedCount,
      totalPackages,
      capacityUsedPct,
      overCapacity: totalPackages > driver.capacity,
      progressPct,
      plannedDistanceKm: 0,
      completedDistanceKm: 0,
    };
  }

  const optimization = computeRouteOptimization(
    depot,
    assignedRequests,
    weights,
    returnToDepot
  );

  // Completed distance = sum of straight-line leg distances for completed stops
  // (includes return leg only when all assigned stops are Completed).
  const completedLegSum = optimization.optimizedStops
    .filter((stop) => stop.status === "Completed")
    .reduce((sum, stop) => sum + stop.legDistanceKm, 0);
  const includeReturn =
    returnToDepot && assignedCount > 0 && completedCount === assignedCount;
  const rawCompleted =
    completedLegSum + (includeReturn ? optimization.optimizedReturnLegKm : 0);
  const plannedDistanceKm = optimization.savedRoute.optimizedDistanceKm;
  const completedDistanceKm = Number(
    Math.min(plannedDistanceKm, rawCompleted).toFixed(2)
  );

  return {
    driver,
    depot,
    assignedRequests,
    orderedStops: optimization.optimizedStops,
    originalStops: optimization.originalStops,
    returnLegKm: optimization.optimizedReturnLegKm,
    savedRoute: optimization.savedRoute,
    assignedCount,
    completedCount,
    failedCount,
    pendingCount,
    inTransitCount,
    delayedCount,
    totalPackages,
    capacityUsedPct,
    overCapacity: totalPackages > driver.capacity,
    progressPct,
    plannedDistanceKm,
    completedDistanceKm,
  };
}
