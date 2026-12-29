import { calculatePriority } from "./prioritization";
import {
  Coordinates,
  DepotLocation,
  RationRequest,
  RouteStop,
  SavedRoute,
  ScoringWeights,
} from "./types";

const EARTH_RADIUS_KM = 6371;
// Conservative average urban delivery van speed in Karachi (km/h)
export const AVG_KARACHI_SPEED_KMH = 22;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Computes great-circle distance between two coordinates using the Haversine formula.
 */
export function haversineDistanceKm(a: Coordinates, b: Coordinates): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return EARTH_RADIUS_KM * c;
}

export function buildRouteStops(
  depot: DepotLocation,
  orderedRequests: RationRequest[],
  weights: ScoringWeights,
  returnToDepot: boolean
): { stops: RouteStop[]; totalDistanceKm: number; returnLegKm: number } {
  let current: Coordinates = { lat: depot.lat, lng: depot.lng };
  let cumulative = 0;

  const stops: RouteStop[] = orderedRequests.map((req, index) => {
    const leg = haversineDistanceKm(current, req.coordinates);
    cumulative += leg;
    current = req.coordinates;
    const breakdown = calculatePriority(req, weights);

    return {
      requestId: req.id,
      order: index + 1,
      legDistanceKm: Number(leg.toFixed(2)),
      cumulativeDistanceKm: Number(cumulative.toFixed(2)),
      familyName: req.familyName,
      area: req.area,
      packagesNeeded: req.packagesNeeded,
      urgency: req.urgency,
      status: req.status,
      priorityScore: breakdown.totalScore,
      lat: req.coordinates.lat,
      lng: req.coordinates.lng,
    };
  });

  const returnLegKm =
    returnToDepot && orderedRequests.length > 0
      ? haversineDistanceKm(current, depot)
      : 0;

  const totalDistanceKm = Number((cumulative + returnLegKm).toFixed(2));
  return {
    stops,
    totalDistanceKm,
    returnLegKm: Number(returnLegKm.toFixed(2)),
  };
}

/**
 * Nearest-Neighbor route heuristic starting from the selected relief hub.
 * Picks the closest unvisited stop at each step using Haversine distance.
 */
export function optimizeStopsNearestNeighbor(
  depot: DepotLocation,
  selectedRequests: RationRequest[]
): RationRequest[] {
  const unvisited = [...selectedRequests];
  const ordered: RationRequest[] = [];
  let current: Coordinates = { lat: depot.lat, lng: depot.lng };

  while (unvisited.length > 0) {
    let bestIdx = 0;
    let bestDist = Infinity;

    for (let i = 0; i < unvisited.length; i++) {
      const dist = haversineDistanceKm(current, unvisited[i].coordinates);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }

    const [next] = unvisited.splice(bestIdx, 1);
    ordered.push(next);
    current = next.coordinates;
  }

  return ordered;
}

export function estimateMinutes(distanceKm: number, stopCount: number): number {
  const driveMinutes = (distanceKm / AVG_KARACHI_SPEED_KMH) * 60;
  // Assume ~6 minutes hand-off buffer per delivery stop
  const serviceMinutes = stopCount * 6;
  return Math.round(driveMinutes + serviceMinutes);
}

export function computeRouteOptimization(
  depot: DepotLocation,
  selectedRequests: RationRequest[],
  weights: ScoringWeights,
  returnToDepot: boolean
): {
  originalStops: RouteStop[];
  optimizedStops: RouteStop[];
  originalReturnLegKm: number;
  optimizedReturnLegKm: number;
  savedRoute: SavedRoute;
} {
  const original = buildRouteStops(
    depot,
    selectedRequests,
    weights,
    returnToDepot
  );
  const orderedRequests = optimizeStopsNearestNeighbor(depot, selectedRequests);
  const optimized = buildRouteStops(
    depot,
    orderedRequests,
    weights,
    returnToDepot
  );

  const distanceSavedKm = Number(
    Math.max(0, original.totalDistanceKm - optimized.totalDistanceKm).toFixed(2)
  );
  const savingsPercent =
    original.totalDistanceKm > 0
      ? Number(
          ((distanceSavedKm / original.totalDistanceKm) * 100).toFixed(1)
        )
      : 0;

  const totalPackages = selectedRequests.reduce(
    (sum, r) => sum + r.packagesNeeded,
    0
  );

  const savedRoute: SavedRoute = {
    id: `RTE-${Date.now().toString().slice(-5)}`,
    depotId: depot.id,
    returnToDepot,
    originalOrderIds: selectedRequests.map((r) => r.id),
    optimizedOrderIds: orderedRequests.map((r) => r.id),
    originalDistanceKm: original.totalDistanceKm,
    optimizedDistanceKm: optimized.totalDistanceKm,
    distanceSavedKm,
    savingsPercent,
    estimatedMinutesOriginal: estimateMinutes(
      original.totalDistanceKm,
      selectedRequests.length
    ),
    estimatedMinutesOptimized: estimateMinutes(
      optimized.totalDistanceKm,
      orderedRequests.length
    ),
    totalPackages,
    createdAt: new Date().toISOString(),
  };

  return {
    originalStops: original.stops,
    optimizedStops: optimized.stops,
    originalReturnLegKm: original.returnLegKm,
    optimizedReturnLegKm: optimized.returnLegKm,
    savedRoute,
  };
}
