import { STORAGE_VERSION, createDefaultDrivers } from "./karachi-data";
import { AppPersistedState } from "./types";

const STORAGE_KEY_V2 = "safar-saathi-state-v2";
const LEGACY_STORAGE_KEY_V1 = "safar-saathi-state-v1";

function hasValidCoreState(parsed: Partial<AppPersistedState> | null): boolean {
  if (!parsed) return false;
  return Boolean(
    Array.isArray(parsed.requests) &&
      parsed.inventory &&
      Number.isFinite(parsed.inventory.totalReceived) &&
      Number.isFinite(parsed.inventory.distributed) &&
      Number.isFinite(parsed.inventory.lowStockThreshold) &&
      parsed.inventory.totalReceived >= 0 &&
      parsed.inventory.distributed >= 0 &&
      parsed.inventory.totalReceived >= parsed.inventory.distributed &&
      Array.isArray(parsed.transactions) &&
      parsed.scoringWeights &&
      Number.isFinite(parsed.scoringWeights.urgency) &&
      Number.isFinite(parsed.scoringWeights.familySize) &&
      Number.isFinite(parsed.scoringWeights.waitingTime)
  );
}

/**
 * Safely migrates persisted v1 state (without drivers/deadlines) to v2
 * while preserving all existing requests, inventory, ledger, weights, and savedRoute.
 */
export function migrateV1ToV2(
  v1: Partial<AppPersistedState>
): AppPersistedState | null {
  if (!hasValidCoreState(v1) || v1.version !== 1) return null;

  const defaultDeadline = new Date(
    Date.now() + 24 * 60 * 60 * 1000
  ).toISOString();

  return {
    version: STORAGE_VERSION,
    requests: (v1.requests ?? []).map((req) => ({
      ...req,
      assignedDriverId: req.assignedDriverId ?? null,
      scheduledDeadline: req.scheduledDeadline ?? defaultDeadline,
    })),
    drivers: createDefaultDrivers(),
    driverRoutes: {},
    inventory: v1.inventory!,
    transactions: v1.transactions!,
    scoringWeights: v1.scoringWeights!,
    savedRoute: v1.savedRoute ?? null,
  };
}

export function loadAppState(): AppPersistedState | null {
  if (typeof window === "undefined") return null;
  try {
    // 1. Try current v2 state first
    const rawV2 = window.localStorage.getItem(STORAGE_KEY_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<AppPersistedState>;
      if (
        parsed.version === STORAGE_VERSION &&
        hasValidCoreState(parsed) &&
        Array.isArray(parsed.drivers)
      ) {
        return {
          ...(parsed as AppPersistedState),
          driverRoutes:
            parsed.driverRoutes && typeof parsed.driverRoutes === "object"
              ? parsed.driverRoutes
              : {},
        };
      }
      return null;
    }

    // 2. Fallback: migrate legacy v1 state seamlessly without losing data
    const rawV1 = window.localStorage.getItem(LEGACY_STORAGE_KEY_V1);
    if (rawV1) {
      const parsedV1 = JSON.parse(rawV1) as Partial<AppPersistedState>;
      const migrated = migrateV1ToV2(parsedV1);
      if (migrated) {
        saveAppState(migrated);
        return migrated;
      }
    }

    return null;
  } catch {
    return null;
  }
}

export function saveAppState(
  state: AppPersistedState
): { ok: boolean; error?: string } {
  if (typeof window === "undefined") return { ok: true };
  try {
    window.localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(state));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Unable to save changes to LocalStorage.",
    };
  }
}

export function clearAppState(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY_V2);
    window.localStorage.removeItem(LEGACY_STORAGE_KEY_V1);
  } catch {
    // ignore storage removal errors
  }
}
