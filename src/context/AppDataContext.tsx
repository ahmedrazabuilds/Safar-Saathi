"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  DEFAULT_SCORING_WEIGHTS,
  DEPOT_LOCATIONS,
  STORAGE_VERSION,
  createSeedData,
  getDemoCoordinatesForArea,
} from "@/lib/karachi-data";
import {
  DRIVER_COLORS,
  DriverMetrics,
  computeDriverMetrics,
} from "@/lib/delivery";
import { rankRequestsByPriority } from "@/lib/prioritization";
import { computeRouteOptimization } from "@/lib/routing";
import { clearAppState, loadAppState, saveAppState } from "@/lib/storage";
import {
  AppPersistedState,
  Driver,
  DriverAvailability,
  FailureReason,
  InventoryState,
  InventoryTransaction,
  KarachiArea,
  PrioritizedRequest,
  RationRequest,
  RequestStatus,
  SavedRoute,
  ScoringWeights,
  ToastMessage,
  UrgencyLevel,
  VehicleType,
} from "@/lib/types";

export interface NewRequestInput {
  familyName: string;
  contactPhone: string;
  area: KarachiArea;
  addressNote: string;
  familySize: number;
  packagesNeeded: number;
  urgency: UrgencyLevel;
  status: RequestStatus;
  scheduledDeadline?: string;
  assignedDriverId?: string | null;
  failureReason?: FailureReason;
  failureNotes?: string;
  notes?: string;
  isDemoData?: boolean;
}

export interface DriverInput {
  name: string;
  phone: string;
  vehicleType: VehicleType;
  capacity: number;
  availability: DriverAvailability;
  homeDepotId: string;
  color?: string;
}

interface ActionResult {
  ok: boolean;
  error?: string;
}

interface AppDataContextValue {
  isHydrated: boolean;
  storageError: string | null;
  dismissStorageError: () => void;
  requests: RationRequest[];
  drivers: Driver[];
  driverRoutes: Record<string, SavedRoute>;
  driverMetricsList: DriverMetrics[];
  prioritizedRequests: PrioritizedRequest[];
  inventory: InventoryState;
  remainingStock: number;
  transactions: InventoryTransaction[];
  scoringWeights: ScoringWeights;
  savedRoute: SavedRoute | null;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (
    kind: ToastMessage["kind"],
    title: string,
    description?: string
  ) => void;
  addRequest: (input: NewRequestInput) => ActionResult;
  addRequests: (inputs: NewRequestInput[]) => ActionResult;
  updateRequest: (id: string, input: Partial<NewRequestInput>) => ActionResult;
  updateRequestStatus: (id: string, nextStatus: RequestStatus) => ActionResult;
  markDeliveryCompleted: (id: string) => ActionResult;
  markDeliveryFailed: (
    id: string,
    reason: FailureReason,
    notes?: string
  ) => ActionResult;
  deleteRequest: (id: string) => ActionResult;
  addDriver: (input: DriverInput) => ActionResult;
  updateDriver: (id: string, input: Partial<DriverInput>) => ActionResult;
  deleteDriver: (id: string) => ActionResult;
  assignRequestToDriver: (
    requestId: string,
    driverId: string,
    allowReassign?: boolean
  ) => ActionResult;
  unassignRequest: (requestId: string) => ActionResult;
  optimizeDriverRoute: (
    driverId: string,
    depotId?: string,
    returnToDepot?: boolean
  ) => { ok: boolean; error?: string; route?: SavedRoute };
  completeRouteStops: (requestIds: string[]) => ActionResult;
  restockInventory: (amount: number, note: string) => ActionResult;
  adjustInventory: (delta: number, note: string) => ActionResult;
  updateLowStockThreshold: (threshold: number) => ActionResult;
  updateScoringWeights: (weights: ScoringWeights) => void;
  resetScoringWeights: () => void;
  saveOptimizedRoute: (
    depotId: string,
    requestIds: string[],
    returnToDepot: boolean
  ) => { ok: boolean; error?: string; route?: SavedRoute };
  clearSavedRoute: () => void;
  resetDemoData: () => void;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

function nextId(prefix: string, items: { id: string }[], startAt = 1000): string {
  const max = items.reduce((acc, item) => {
    const match = item.id.match(/(\d+)$/);
    const num = match ? Number(match[1]) : 0;
    return Math.max(acc, num);
  }, startAt);
  return `${prefix}-${max + 1}`;
}

function recomputeDriverRoutesMap(
  drivers: Driver[],
  requests: RationRequest[],
  existingRoutes: Record<string, SavedRoute>,
  weights: ScoringWeights,
  affectedDriverIds?: Set<string>
): Record<string, SavedRoute> {
  const next: Record<string, SavedRoute> = { ...existingRoutes };
  const driverMap = new Map(drivers.map((d) => [d.id, d]));

  const targets = affectedDriverIds
    ? Array.from(affectedDriverIds)
    : Object.keys(existingRoutes);

  targets.forEach((driverId) => {
    const driver = driverMap.get(driverId);
    if (!driver) {
      delete next[driverId];
      return;
    }
    const existing = existingRoutes[driverId];
    const assigned = requests.filter((r) => r.assignedDriverId === driverId);
    if (assigned.length === 0) {
      delete next[driverId];
      return;
    }
    const depot =
      DEPOT_LOCATIONS.find((d) => d.id === (existing?.depotId ?? driver.homeDepotId)) ??
      DEPOT_LOCATIONS[0];
    const returnToDepot = existing?.returnToDepot ?? true;
    next[driverId] = computeRouteOptimization(
      depot,
      assigned,
      weights,
      returnToDepot
    ).savedRoute;
  });

  return next;
}

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppPersistedState | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Hydrate strictly on the client (supports seamless v1 -> v2 migration)
  useEffect(() => {
    const loaded = loadAppState();
    if (loaded) {
      setState(loaded);
    } else {
      const seed = createSeedData();
      setState(seed);
      const saved = saveAppState(seed);
      if (!saved.ok) {
        setStorageError(saved.error ?? "LocalStorage is unavailable.");
      }
    }
  }, []);

  const persist = useCallback((next: AppPersistedState) => {
    setState(next);
    const saved = saveAppState(next);
    if (!saved.ok) {
      setStorageError(saved.error ?? "Unable to save data to LocalStorage.");
    } else {
      setStorageError(null);
    }
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (kind: ToastMessage["kind"], title: string, description?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, kind, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismissStorageError = useCallback(() => setStorageError(null), []);

  const requests = useMemo(() => state?.requests ?? [], [state]);
  const drivers = useMemo(() => state?.drivers ?? [], [state]);
  const driverRoutes = useMemo(() => state?.driverRoutes ?? {}, [state]);
  const inventory = useMemo<InventoryState>(
    () =>
      state?.inventory ?? {
        totalReceived: 0,
        distributed: 0,
        lowStockThreshold: 15,
        lastUpdated: "",
      },
    [state]
  );
  const remainingStock = Math.max(
    0,
    inventory.totalReceived - inventory.distributed
  );
  const transactions = useMemo(() => state?.transactions ?? [], [state]);
  const scoringWeights = useMemo(
    () => state?.scoringWeights ?? DEFAULT_SCORING_WEIGHTS,
    [state]
  );
  const savedRoute = state?.savedRoute ?? null;

  const prioritizedRequests = useMemo(
    () => rankRequestsByPriority(requests, scoringWeights),
    [requests, scoringWeights]
  );

  const driverMetricsList = useMemo<DriverMetrics[]>(() => {
    const now = new Date();
    return drivers.map((driver) => {
      const storedRoute = driverRoutes[driver.id];
      const depot =
        DEPOT_LOCATIONS.find(
          (d) => d.id === (storedRoute?.depotId ?? driver.homeDepotId)
        ) ?? DEPOT_LOCATIONS[0];
      const returnToDepot = storedRoute?.returnToDepot ?? true;
      return computeDriverMetrics(
        driver,
        depot,
        requests,
        scoringWeights,
        returnToDepot,
        now
      );
    });
  }, [drivers, driverRoutes, requests, scoringWeights]);

  const addRequest = useCallback(
    (input: NewRequestInput): ActionResult => {
      if (!state) return { ok: false, error: "Data is still loading." };

      const available =
        state.inventory.totalReceived - state.inventory.distributed;
      if (input.status === "Completed" && available < input.packagesNeeded) {
        return {
          ok: false,
          error: `Insufficient stock: need ${input.packagesNeeded} package(s), only ${available} remaining.`,
        };
      }

      if (input.status === "Failed" && !input.failureReason) {
        return {
          ok: false,
          error: "A failure reason is required when marking a delivery Failed.",
        };
      }

      const id = nextId("REQ", state.requests);
      const coordinates = getDemoCoordinatesForArea(
        input.area,
        `${id}-${input.familyName}`
      );
      const nowIso = new Date().toISOString();

      const validDriverId =
        input.assignedDriverId &&
        state.drivers.some((d) => d.id === input.assignedDriverId)
          ? input.assignedDriverId
          : null;

      const newReq: RationRequest = {
        id,
        familyName: input.familyName.trim(),
        contactPhone: input.contactPhone.trim(),
        area: input.area,
        addressNote: input.addressNote.trim() || `${input.area} (Demo Pin)`,
        familySize: input.familySize,
        packagesNeeded: input.packagesNeeded,
        urgency: input.urgency,
        status: input.status,
        createdAt: nowIso,
        scheduledDeadline:
          input.scheduledDeadline ||
          new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        assignedDriverId: validDriverId,
        completedAt: input.status === "Completed" ? nowIso : undefined,
        failedAt: input.status === "Failed" ? nowIso : undefined,
        failureReason:
          input.status === "Failed" ? input.failureReason : undefined,
        failureNotes:
          input.status === "Failed" ? input.failureNotes?.trim() || undefined : undefined,
        notes: input.notes?.trim() || undefined,
        coordinates,
        isDemoData: input.isDemoData ?? true,
      };

      let nextInventory = state.inventory;
      let nextTransactions = state.transactions;

      if (input.status === "Completed") {
        const nextDistributed =
          state.inventory.distributed + input.packagesNeeded;
        const nextRemaining = state.inventory.totalReceived - nextDistributed;
        nextInventory = {
          ...state.inventory,
          distributed: nextDistributed,
          lastUpdated: nowIso,
        };
        nextTransactions = [
          {
            id: nextId("TXN", state.transactions),
            type: "deduction",
            amount: -input.packagesNeeded,
            resultingStock: nextRemaining,
            note: `Completed request for ${newReq.familyName} (${newReq.area})`,
            relatedRequestId: newReq.id,
            timestamp: nowIso,
          },
          ...state.transactions,
        ];
      }

      const nextRequests = [newReq, ...state.requests];
      const nextDriverRoutes = validDriverId
        ? recomputeDriverRoutesMap(
            state.drivers,
            nextRequests,
            state.driverRoutes,
            state.scoringWeights,
            new Set([validDriverId])
          )
        : state.driverRoutes;

      persist({
        ...state,
        requests: nextRequests,
        driverRoutes: nextDriverRoutes,
        inventory: nextInventory,
        transactions: nextTransactions,
      });

      notify(
        "success",
        "Request added",
        `${newReq.familyName} (${newReq.area}) saved with ID ${newReq.id}.`
      );
      return { ok: true };
    },
    [state, persist, notify]
  );

  const addRequests = useCallback(
    (inputs: NewRequestInput[]): ActionResult => {
      if (!state) return { ok: false, error: "Data is still loading." };
      if (inputs.length === 0) return { ok: false, error: "Add at least one request." };
      if (inputs.some((input) => !input.familyName.trim() || !input.addressNote.trim() || !Number.isInteger(input.packagesNeeded) || input.packagesNeeded < 1)) {
        return { ok: false, error: "Every request needs a name, address, and positive whole package quantity." };
      }
      const nowIso = new Date().toISOString();
      const requestsWithIds: RationRequest[] = [];
      for (const input of inputs) {
        const id = nextId("REQ", [...state.requests, ...requestsWithIds]);
        requestsWithIds.push({
          id,
          familyName: input.familyName.trim(),
          contactPhone: input.contactPhone.trim(),
          area: input.area,
          addressNote: input.addressNote.trim(),
          familySize: input.familySize,
          packagesNeeded: input.packagesNeeded,
          urgency: input.urgency,
          status: "Pending",
          createdAt: nowIso,
          scheduledDeadline: input.scheduledDeadline || (input.isDemoData === false ? undefined : new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()),
          assignedDriverId: null,
          notes: input.notes?.trim() || undefined,
          coordinates: getDemoCoordinatesForArea(input.area, `${id}-${input.familyName}`),
          isDemoData: input.isDemoData ?? true,
        });
      }
      const nextRequests = [...requestsWithIds.reverse(), ...state.requests];
      persist({ ...state, requests: nextRequests });
      notify("success", "WhatsApp requests saved", `${requestsWithIds.length} request(s) added for manager review.`);
      return { ok: true };
    },
    [state, persist, notify]
  );

  const updateRequest = useCallback(
    (id: string, input: Partial<NewRequestInput>): ActionResult => {
      if (!state) return { ok: false, error: "Data is still loading." };
      const existing = state.requests.find((r) => r.id === id);
      if (!existing) return { ok: false, error: "Request not found." };

      const targetStatus = input.status ?? existing.status;
      const targetPackages = input.packagesNeeded ?? existing.packagesNeeded;
      const available =
        state.inventory.totalReceived - state.inventory.distributed;

      if (
        targetStatus === "Failed" &&
        !(input.failureReason ?? existing.failureReason)
      ) {
        return {
          ok: false,
          error: "Please select a failure reason before marking Failed.",
        };
      }

      let distributedDelta = 0;
      if (existing.status !== "Completed" && targetStatus === "Completed") {
        distributedDelta = targetPackages;
      } else if (
        existing.status === "Completed" &&
        targetStatus !== "Completed"
      ) {
        distributedDelta = -existing.packagesNeeded;
      } else if (
        existing.status === "Completed" &&
        targetStatus === "Completed"
      ) {
        distributedDelta = targetPackages - existing.packagesNeeded;
      }

      if (distributedDelta > available) {
        return {
          ok: false,
          error: `Insufficient stock: need ${distributedDelta} additional package(s), only ${available} remaining.`,
        };
      }

      const nextArea = input.area ?? existing.area;
      const nextFamilyName = input.familyName?.trim() ?? existing.familyName;
      const areaChanged = nextArea !== existing.area;
      const nowIso = new Date().toISOString();

      const nextDriverId =
        input.assignedDriverId !== undefined
          ? input.assignedDriverId || null
          : existing.assignedDriverId ?? null;

      const updated: RationRequest = {
        ...existing,
        familyName: nextFamilyName,
        contactPhone: input.contactPhone?.trim() ?? existing.contactPhone,
        area: nextArea,
        addressNote: input.addressNote?.trim() ?? existing.addressNote,
        familySize: input.familySize ?? existing.familySize,
        packagesNeeded: targetPackages,
        urgency: input.urgency ?? existing.urgency,
        status: targetStatus,
        scheduledDeadline:
          input.scheduledDeadline !== undefined
            ? input.scheduledDeadline || undefined
            : existing.scheduledDeadline,
        assignedDriverId: nextDriverId,
        completedAt:
          targetStatus === "Completed"
            ? existing.completedAt ?? nowIso
            : undefined,
        failedAt:
          targetStatus === "Failed" ? existing.failedAt ?? nowIso : undefined,
        failureReason:
          targetStatus === "Failed"
            ? input.failureReason ?? existing.failureReason
            : undefined,
        failureNotes:
          targetStatus === "Failed"
            ? input.failureNotes !== undefined
              ? input.failureNotes.trim() || undefined
              : existing.failureNotes
            : undefined,
        notes: input.notes !== undefined ? input.notes.trim() : existing.notes,
        coordinates: areaChanged
          ? getDemoCoordinatesForArea(nextArea, `${id}-${nextFamilyName}`)
          : existing.coordinates,
      };

      let nextInventory = state.inventory;
      let nextTransactions = state.transactions;

      if (distributedDelta !== 0) {
        const nextDistributed = state.inventory.distributed + distributedDelta;
        const nextRemaining = state.inventory.totalReceived - nextDistributed;
        nextInventory = {
          ...state.inventory,
          distributed: nextDistributed,
          lastUpdated: nowIso,
        };
        nextTransactions = [
          {
            id: nextId("TXN", state.transactions),
            type: distributedDelta > 0 ? "deduction" : "reversal",
            amount: -distributedDelta,
            resultingStock: nextRemaining,
            note:
              distributedDelta > 0
                ? `Delivered to ${updated.familyName} (${updated.area})`
                : `Stock restored from ${updated.familyName} (${updated.id})`,
            relatedRequestId: updated.id,
            timestamp: nowIso,
          },
          ...state.transactions,
        ];
      }

      const nextRequests = state.requests.map((r) => (r.id === id ? updated : r));
      let nextSavedRoute = state.savedRoute;

      if (
        state.savedRoute &&
        (state.savedRoute.optimizedOrderIds.includes(id) ||
          state.savedRoute.originalOrderIds.includes(id))
      ) {
        const depot = DEPOT_LOCATIONS.find(
          (d) => d.id === state.savedRoute?.depotId
        );
        const routeReqs = state.savedRoute.originalOrderIds
          .map((rid) => nextRequests.find((r) => r.id === rid))
          .filter((r): r is RationRequest => Boolean(r));
        if (depot && routeReqs.length >= 2) {
          nextSavedRoute = computeRouteOptimization(
            depot,
            routeReqs,
            state.scoringWeights,
            state.savedRoute.returnToDepot
          ).savedRoute;
        } else {
          nextSavedRoute = null;
        }
      }

      const affected = new Set<string>();
      if (existing.assignedDriverId) affected.add(existing.assignedDriverId);
      if (nextDriverId) affected.add(nextDriverId);
      const nextDriverRoutes =
        affected.size > 0
          ? recomputeDriverRoutesMap(
              state.drivers,
              nextRequests,
              state.driverRoutes,
              state.scoringWeights,
              affected
            )
          : state.driverRoutes;

      persist({
        ...state,
        requests: nextRequests,
        driverRoutes: nextDriverRoutes,
        inventory: nextInventory,
        transactions: nextTransactions,
        savedRoute: nextSavedRoute,
      });

      notify("success", "Request updated", `${updated.familyName} saved.`);
      return { ok: true };
    },
    [state, persist, notify]
  );

  const updateRequestStatus = useCallback(
    (id: string, nextStatus: RequestStatus): ActionResult => {
      return updateRequest(id, { status: nextStatus });
    },
    [updateRequest]
  );

  const markDeliveryCompleted = useCallback(
    (id: string): ActionResult => {
      if (!state) return { ok: false, error: "Data is still loading." };
      const existing = state.requests.find((r) => r.id === id);
      if (!existing) return { ok: false, error: "Request not found." };
      if (existing.status === "Completed") {
        return {
          ok: false,
          error: "This delivery is already marked Completed (duplicate prevented).",
        };
      }
      return updateRequest(id, {
        status: "Completed",
        failureReason: undefined,
        failureNotes: undefined,
      });
    },
    [state, updateRequest]
  );

  const markDeliveryFailed = useCallback(
    (id: string, reason: FailureReason, notes?: string): ActionResult => {
      if (!state) return { ok: false, error: "Data is still loading." };
      const existing = state.requests.find((r) => r.id === id);
      if (!existing) return { ok: false, error: "Request not found." };
      if (!reason) {
        return {
          ok: false,
          error: "Please select a reason for the failed delivery.",
        };
      }
      // Failed deliveries never deduct inventory (and reverse only if previously Completed)
      return updateRequest(id, {
        status: "Failed",
        failureReason: reason,
        failureNotes: notes ?? "",
      });
    },
    [state, updateRequest]
  );

  const deleteRequest = useCallback(
    (id: string): ActionResult => {
      if (!state) return { ok: false, error: "Data is still loading." };
      const existing = state.requests.find((r) => r.id === id);
      if (!existing) return { ok: false, error: "Request not found." };

      const nextRequests = state.requests.filter((r) => r.id !== id);
      const nextSavedRoute =
        state.savedRoute &&
        (state.savedRoute.optimizedOrderIds.includes(id) ||
          state.savedRoute.originalOrderIds.includes(id))
          ? null
          : state.savedRoute;

      const nextDriverRoutes = existing.assignedDriverId
        ? recomputeDriverRoutesMap(
            state.drivers,
            nextRequests,
            state.driverRoutes,
            state.scoringWeights,
            new Set([existing.assignedDriverId])
          )
        : state.driverRoutes;

      persist({
        ...state,
        requests: nextRequests,
        driverRoutes: nextDriverRoutes,
        savedRoute: nextSavedRoute,
      });

      notify("info", "Request removed", `${existing.familyName} deleted.`);
      return { ok: true };
    },
    [state, persist, notify]
  );

  const addDriver = useCallback(
    (input: DriverInput): ActionResult => {
      if (!state) return { ok: false, error: "Data is still loading." };
      if (input.name.trim().length < 2) {
        return { ok: false, error: "Enter a valid driver name." };
      }
      const digits = (input.phone.match(/\d/g) ?? []).length;
      if (digits < 7) {
        return { ok: false, error: "Enter a phone number with at least 7 digits." };
      }
      if (!Number.isInteger(input.capacity) || input.capacity < 1 || input.capacity > 200) {
        return { ok: false, error: "Capacity must be a whole number (1–200 packages)." };
      }

      const id = nextId("DRV", state.drivers, 100);
      const color =
        input.color || DRIVER_COLORS[state.drivers.length % DRIVER_COLORS.length];

      const newDriver: Driver = {
        id,
        name: input.name.trim(),
        phone: input.phone.trim(),
        vehicleType: input.vehicleType,
        capacity: input.capacity,
        availability: input.availability,
        color,
        homeDepotId: input.homeDepotId,
        createdAt: new Date().toISOString(),
      };

      persist({
        ...state,
        drivers: [...state.drivers, newDriver],
      });
      notify("success", "Driver added", `${newDriver.name} (${newDriver.id}) created.`);
      return { ok: true };
    },
    [state, persist, notify]
  );

  const updateDriver = useCallback(
    (id: string, input: Partial<DriverInput>): ActionResult => {
      if (!state) return { ok: false, error: "Data is still loading." };
      const existing = state.drivers.find((d) => d.id === id);
      if (!existing) return { ok: false, error: "Driver not found." };

      if (input.name !== undefined && input.name.trim().length < 2) {
        return { ok: false, error: "Enter a valid driver name." };
      }
      if (input.phone !== undefined && (input.phone.match(/\d/g) ?? []).length < 7) {
        return { ok: false, error: "Enter a phone number with at least 7 digits." };
      }
      if (
        input.capacity !== undefined &&
        (!Number.isInteger(input.capacity) || input.capacity < 1 || input.capacity > 200)
      ) {
        return { ok: false, error: "Capacity must be a whole number (1–200 packages)." };
      }

      const updated: Driver = {
        ...existing,
        name: input.name?.trim() ?? existing.name,
        phone: input.phone?.trim() ?? existing.phone,
        vehicleType: input.vehicleType ?? existing.vehicleType,
        capacity: input.capacity ?? existing.capacity,
        availability: input.availability ?? existing.availability,
        homeDepotId: input.homeDepotId ?? existing.homeDepotId,
        color: input.color ?? existing.color,
      };

      const nextDrivers = state.drivers.map((d) => (d.id === id ? updated : d));
      const nextDriverRoutes =
        input.homeDepotId && input.homeDepotId !== existing.homeDepotId
          ? recomputeDriverRoutesMap(
              nextDrivers,
              state.requests,
              state.driverRoutes,
              state.scoringWeights,
              new Set([id])
            )
          : state.driverRoutes;

      persist({
        ...state,
        drivers: nextDrivers,
        driverRoutes: nextDriverRoutes,
      });
      notify("success", "Driver updated", `${updated.name} saved.`);
      return { ok: true };
    },
    [state, persist, notify]
  );

  const deleteDriver = useCallback(
    (id: string): ActionResult => {
      if (!state) return { ok: false, error: "Data is still loading." };
      const existing = state.drivers.find((d) => d.id === id);
      if (!existing) return { ok: false, error: "Driver not found." };

      const nextDrivers = state.drivers.filter((d) => d.id !== id);
      const nextRequests = state.requests.map((r) =>
        r.assignedDriverId === id ? { ...r, assignedDriverId: null } : r
      );
      const nextDriverRoutes = { ...state.driverRoutes };
      delete nextDriverRoutes[id];

      persist({
        ...state,
        drivers: nextDrivers,
        requests: nextRequests,
        driverRoutes: nextDriverRoutes,
      });
      notify(
        "info",
        "Driver removed",
        `${existing.name} removed and assigned stops returned to unassigned pool.`
      );
      return { ok: true };
    },
    [state, persist, notify]
  );

  const assignRequestToDriver = useCallback(
    (
      requestId: string,
      driverId: string,
      allowReassign = false
    ): ActionResult => {
      if (!state) return { ok: false, error: "Data is still loading." };
      const req = state.requests.find((r) => r.id === requestId);
      if (!req) return { ok: false, error: "Request not found." };
      const driver = state.drivers.find((d) => d.id === driverId);
      if (!driver) return { ok: false, error: "Driver not found." };

      if (req.status === "Completed") {
        return {
          ok: false,
          error: "Completed requests cannot be assigned to a driver route.",
        };
      }

      if (req.assignedDriverId === driverId) {
        return {
          ok: false,
          error: `${req.id} is already assigned to ${driver.name}.`,
        };
      }

      if (req.assignedDriverId && req.assignedDriverId !== driverId && !allowReassign) {
        const currentDriver = state.drivers.find(
          (d) => d.id === req.assignedDriverId
        );
        return {
          ok: false,
          error: `Duplicate assignment blocked: ${req.id} is already assigned to ${
            currentDriver?.name ?? req.assignedDriverId
          }. Unassign first or confirm reassignment.`,
        };
      }

      const previousDriverId = req.assignedDriverId;
      const nextRequests = state.requests.map((r) =>
        r.id === requestId ? { ...r, assignedDriverId: driverId } : r
      );

      const affected = new Set<string>([driverId]);
      if (previousDriverId) affected.add(previousDriverId);

      const nextDriverRoutes = recomputeDriverRoutesMap(
        state.drivers,
        nextRequests,
        state.driverRoutes,
        state.scoringWeights,
        affected
      );

      persist({
        ...state,
        requests: nextRequests,
        driverRoutes: nextDriverRoutes,
      });

      notify(
        "success",
        previousDriverId ? "Stop reassigned" : "Stop assigned",
        `${req.familyName} assigned to ${driver.name}.`
      );
      return { ok: true };
    },
    [state, persist, notify]
  );

  const unassignRequest = useCallback(
    (requestId: string): ActionResult => {
      if (!state) return { ok: false, error: "Data is still loading." };
      const req = state.requests.find((r) => r.id === requestId);
      if (!req) return { ok: false, error: "Request not found." };
      if (!req.assignedDriverId) return { ok: true };

      const prevDriverId = req.assignedDriverId;
      const nextRequests = state.requests.map((r) =>
        r.id === requestId ? { ...r, assignedDriverId: null } : r
      );
      const nextDriverRoutes = recomputeDriverRoutesMap(
        state.drivers,
        nextRequests,
        state.driverRoutes,
        state.scoringWeights,
        new Set([prevDriverId])
      );

      persist({
        ...state,
        requests: nextRequests,
        driverRoutes: nextDriverRoutes,
      });
      notify("info", "Stop unassigned", `${req.familyName} returned to unassigned pool.`);
      return { ok: true };
    },
    [state, persist, notify]
  );

  const optimizeDriverRoute = useCallback(
    (
      driverId: string,
      depotId?: string,
      returnToDepot = true
    ): { ok: boolean; error?: string; route?: SavedRoute } => {
      if (!state) return { ok: false, error: "Data is still loading." };
      const driver = state.drivers.find((d) => d.id === driverId);
      if (!driver) return { ok: false, error: "Driver not found." };

      const assigned = state.requests.filter(
        (r) => r.assignedDriverId === driverId
      );
      if (assigned.length === 0) {
        return {
          ok: false,
          error: `${driver.name} has no assigned stops to optimize.`,
        };
      }

      const depot =
        DEPOT_LOCATIONS.find((d) => d.id === (depotId ?? driver.homeDepotId)) ??
        DEPOT_LOCATIONS[0];
      const result = computeRouteOptimization(
        depot,
        assigned,
        state.scoringWeights,
        returnToDepot
      );

      persist({
        ...state,
        driverRoutes: {
          ...state.driverRoutes,
          [driverId]: result.savedRoute,
        },
      });

      notify(
        "success",
        `${driver.name}'s route optimized`,
        `${assigned.length} stop(s) · ${result.savedRoute.optimizedDistanceKm} km straight-line est.`
      );
      return { ok: true, route: result.savedRoute };
    },
    [state, persist, notify]
  );

  const completeRouteStops = useCallback(
    (requestIds: string[]): ActionResult => {
      if (!state) return { ok: false, error: "Data is still loading." };
      const targets = state.requests.filter(
        (r) => requestIds.includes(r.id) && r.status !== "Completed"
      );
      if (targets.length === 0) {
        return {
          ok: false,
          error: "All selected stops are already marked Completed.",
        };
      }

      const packagesRequired = targets.reduce(
        (sum, r) => sum + r.packagesNeeded,
        0
      );
      const available =
        state.inventory.totalReceived - state.inventory.distributed;

      if (packagesRequired > available) {
        return {
          ok: false,
          error: `Cannot complete route: ${packagesRequired} packages needed, but only ${available} available in stock.`,
        };
      }

      const nowIso = new Date().toISOString();
      const targetSet = new Set(targets.map((t) => t.id));
      let runningStock = available;
      const newTransactions: InventoryTransaction[] = [];

      targets.forEach((req, idx) => {
        runningStock -= req.packagesNeeded;
        const txnBase = nextId("TXN", state.transactions);
        const txnNum = Number(txnBase.split("-")[1]) + idx;
        newTransactions.push({
          id: `TXN-${txnNum}`,
          type: "deduction",
          amount: -req.packagesNeeded,
          resultingStock: runningStock,
          note: `Route delivery completed for ${req.familyName} (${req.area})`,
          relatedRequestId: req.id,
          timestamp: nowIso,
        });
      });

      const nextRequests = state.requests.map((r) =>
        targetSet.has(r.id)
          ? {
              ...r,
              status: "Completed" as const,
              completedAt: nowIso,
              failureReason: undefined,
              failureNotes: undefined,
            }
          : r
      );

      let nextSavedRoute = state.savedRoute;
      if (nextSavedRoute) {
        const hasRemainingIncomplete = nextSavedRoute.originalOrderIds.some(
          (rid) => {
            const req = nextRequests.find((r) => r.id === rid);
            return req && req.status !== "Completed";
          }
        );
        if (!hasRemainingIncomplete) {
          nextSavedRoute = null;
        }
      }

      persist({
        ...state,
        requests: nextRequests,
        inventory: {
          ...state.inventory,
          distributed: state.inventory.distributed + packagesRequired,
          lastUpdated: nowIso,
        },
        transactions: [...newTransactions.reverse(), ...state.transactions],
        savedRoute: nextSavedRoute,
      });

      notify(
        "success",
        "Route deliveries completed",
        `${targets.length} stops fulfilled and ${packagesRequired} package(s) deducted from inventory.`
      );
      return { ok: true };
    },
    [state, persist, notify]
  );

  const restockInventory = useCallback(
    (amount: number, note: string): ActionResult => {
      if (!state) return { ok: false, error: "Data is still loading." };
      if (!Number.isInteger(amount) || amount <= 0) {
        return {
          ok: false,
          error: "Enter a whole number greater than 0 to add stock.",
        };
      }

      const nowIso = new Date().toISOString();
      const nextTotal = state.inventory.totalReceived + amount;
      const nextRemaining = nextTotal - state.inventory.distributed;

      persist({
        ...state,
        inventory: {
          ...state.inventory,
          totalReceived: nextTotal,
          lastUpdated: nowIso,
        },
        transactions: [
          {
            id: nextId("TXN", state.transactions),
            type: "restock",
            amount,
            resultingStock: nextRemaining,
            note: note.trim() || "Manual ration package restock",
            timestamp: nowIso,
          },
          ...state.transactions,
        ],
      });

      notify(
        "success",
        "Inventory restocked",
        `Added ${amount} ration package(s). Remaining stock is now ${nextRemaining}.`
      );
      return { ok: true };
    },
    [state, persist, notify]
  );

  const adjustInventory = useCallback(
    (delta: number, note: string): ActionResult => {
      if (!state) return { ok: false, error: "Data is still loading." };
      if (!Number.isInteger(delta) || delta === 0) {
        return {
          ok: false,
          error: "Enter a non-zero whole number for the adjustment.",
        };
      }

      const available =
        state.inventory.totalReceived - state.inventory.distributed;
      if (available + delta < 0) {
        return {
          ok: false,
          error: `Adjustment blocked: inventory cannot go below 0 (current stock: ${available}).`,
        };
      }

      const nowIso = new Date().toISOString();
      const nextTotal = state.inventory.totalReceived + delta;
      const nextRemaining = nextTotal - state.inventory.distributed;

      persist({
        ...state,
        inventory: {
          ...state.inventory,
          totalReceived: nextTotal,
          lastUpdated: nowIso,
        },
        transactions: [
          {
            id: nextId("TXN", state.transactions),
            type: "adjustment",
            amount: delta,
            resultingStock: nextRemaining,
            note: note.trim() || "Manual inventory reconciliation",
            timestamp: nowIso,
          },
          ...state.transactions,
        ],
      });

      notify(
        "info",
        "Inventory adjusted",
        `Stock updated by ${delta > 0 ? `+${delta}` : delta}. Remaining: ${nextRemaining}.`
      );
      return { ok: true };
    },
    [state, persist, notify]
  );

  const updateLowStockThreshold = useCallback(
    (threshold: number): ActionResult => {
      if (!state) return { ok: false, error: "Data is still loading." };
      if (!Number.isInteger(threshold) || threshold < 0) {
        return {
          ok: false,
          error: "Threshold must be a non-negative whole number.",
        };
      }
      persist({
        ...state,
        inventory: {
          ...state.inventory,
          lowStockThreshold: threshold,
          lastUpdated: new Date().toISOString(),
        },
      });
      notify(
        "success",
        "Alert threshold updated",
        `Low-stock warning set to ${threshold} packages.`
      );
      return { ok: true };
    },
    [state, persist, notify]
  );

  const updateScoringWeights = useCallback(
    (weights: ScoringWeights) => {
      if (!state) return;
      persist({
        ...state,
        scoringWeights: weights,
      });
    },
    [state, persist]
  );

  const resetScoringWeights = useCallback(() => {
    if (!state) return;
    persist({
      ...state,
      scoringWeights: { ...DEFAULT_SCORING_WEIGHTS },
    });
    notify("info", "Weights reset", "Default priority scoring weights restored.");
  }, [state, persist, notify]);

  const saveOptimizedRoute = useCallback(
    (
      depotId: string,
      requestIds: string[],
      returnToDepot: boolean
    ): { ok: boolean; error?: string; route?: SavedRoute } => {
      if (!state) return { ok: false, error: "Data is still loading." };
      const depot = DEPOT_LOCATIONS.find((d) => d.id === depotId);
      if (!depot) return { ok: false, error: "Selected hub depot not found." };

      const selected = requestIds
        .map((id) => state.requests.find((r) => r.id === id))
        .filter((r): r is RationRequest => Boolean(r));

      if (selected.length < 2) {
        return {
          ok: false,
          error: "Select at least 2 delivery requests to optimize a route.",
        };
      }

      const result = computeRouteOptimization(
        depot,
        selected,
        state.scoringWeights,
        returnToDepot
      );

      persist({
        ...state,
        savedRoute: result.savedRoute,
      });

      notify(
        "success",
        "Optimized route saved",
        `Estimated distance: ${result.savedRoute.optimizedDistanceKm} km (saved ${result.savedRoute.distanceSavedKm} km).`
      );
      return { ok: true, route: result.savedRoute };
    },
    [state, persist, notify]
  );

  const clearSavedRoute = useCallback(() => {
    if (!state) return;
    persist({ ...state, savedRoute: null });
    notify("info", "Active route cleared");
  }, [state, persist, notify]);

  const resetDemoData = useCallback(() => {
    clearAppState();
    const seed = createSeedData();
    persist({
      ...seed,
      version: STORAGE_VERSION,
    });
    notify(
      "success",
      "Demo data reset",
      "Karachi requests, 3 demo drivers, inventory, and weights restored."
    );
  }, [persist, notify]);

  const value = useMemo<AppDataContextValue>(
    () => ({
      isHydrated: state !== null,
      storageError,
      dismissStorageError,
      requests,
      drivers,
      driverRoutes,
      driverMetricsList,
      prioritizedRequests,
      inventory,
      remainingStock,
      transactions,
      scoringWeights,
      savedRoute,
      toasts,
      dismissToast,
      notify,
      addRequest,
      addRequests,
      updateRequest,
      updateRequestStatus,
      markDeliveryCompleted,
      markDeliveryFailed,
      deleteRequest,
      addDriver,
      updateDriver,
      deleteDriver,
      assignRequestToDriver,
      unassignRequest,
      optimizeDriverRoute,
      completeRouteStops,
      restockInventory,
      adjustInventory,
      updateLowStockThreshold,
      updateScoringWeights,
      resetScoringWeights,
      saveOptimizedRoute,
      clearSavedRoute,
      resetDemoData,
    }),
    [
      state,
      storageError,
      dismissStorageError,
      requests,
      drivers,
      driverRoutes,
      driverMetricsList,
      prioritizedRequests,
      inventory,
      remainingStock,
      transactions,
      scoringWeights,
      savedRoute,
      toasts,
      dismissToast,
      notify,
      addRequest,
      addRequests,
      updateRequest,
      updateRequestStatus,
      markDeliveryCompleted,
      markDeliveryFailed,
      deleteRequest,
      addDriver,
      updateDriver,
      deleteDriver,
      assignRequestToDriver,
      unassignRequest,
      optimizeDriverRoute,
      completeRouteStops,
      restockInventory,
      adjustInventory,
      updateLowStockThreshold,
      updateScoringWeights,
      resetScoringWeights,
      saveOptimizedRoute,
      clearSavedRoute,
      resetDemoData,
    ]
  );

  return (
    <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
  );
}

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error("useAppData must be used inside AppDataProvider");
  }
  return ctx;
}
