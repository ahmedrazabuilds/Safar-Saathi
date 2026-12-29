export type UrgencyLevel = "Critical" | "High" | "Medium" | "Low";

export type RequestStatus = "Pending" | "In Transit" | "Completed" | "Failed";

export type PriorityTier = "Critical" | "High" | "Medium" | "Low";

export type VehicleType =
  | "Motorcycle"
  | "Loader Rickshaw"
  | "Van"
  | "Pickup Truck";

export type DriverAvailability = "Available" | "On Route" | "Unavailable";

export type FailureReason =
  | "Family Not Available"
  | "Incorrect Address"
  | "Phone Unreachable"
  | "Area Access Blocked"
  | "Refused Package"
  | "Other";

export type KarachiArea =
  | "Lyari"
  | "Korangi"
  | "Orangi Town"
  | "Landhi"
  | "Malir"
  | "Gulshan-e-Iqbal"
  | "North Nazimabad"
  | "Baldia Town"
  | "Saddar"
  | "Clifton"
  | "Surjani Town"
  | "Shah Faisal Colony"
  | "Bin Qasim"
  | "Keamari";

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface DepotLocation extends Coordinates {
  id: string;
  name: string;
  area: KarachiArea;
  address: string;
}

export interface Driver {
  id: string;
  name: string;
  phone: string;
  vehicleType: VehicleType;
  capacity: number; // max ration packages per route
  availability: DriverAvailability;
  color: string; // route polyline/badge hex color
  homeDepotId: string;
  createdAt: string;
}

export interface RationRequest {
  id: string;
  familyName: string;
  contactPhone: string;
  area: KarachiArea;
  addressNote: string;
  familySize: number;
  packagesNeeded: number;
  urgency: UrgencyLevel;
  status: RequestStatus;
  createdAt: string; // ISO date string
  completedAt?: string;
  scheduledDeadline?: string; // ISO date string for delay calculation
  assignedDriverId?: string | null;
  failureReason?: FailureReason;
  failureNotes?: string;
  failedAt?: string;
  notes?: string;
  coordinates: Coordinates;
  isDemoData: boolean;
}

export interface ScoringWeights {
  urgency: number; // default 40
  familySize: number; // default 36
  waitingTime: number; // default 24
}

export interface PriorityBreakdown {
  totalScore: number; // 0 - 100
  urgencyPoints: number;
  familySizePoints: number;
  waitingPoints: number;
  daysWaiting: number;
  tier: PriorityTier;
  explanation: string;
}

export interface PrioritizedRequest {
  request: RationRequest;
  breakdown: PriorityBreakdown;
  rank: number;
}

export interface InventoryState {
  totalReceived: number;
  distributed: number;
  lowStockThreshold: number;
  lastUpdated: string;
}

export type TransactionType = "restock" | "deduction" | "adjustment" | "reversal";

export interface InventoryTransaction {
  id: string;
  type: TransactionType;
  amount: number; // positive for additions/reversals, negative for deductions
  resultingStock: number;
  note: string;
  relatedRequestId?: string;
  timestamp: string;
}

export interface RouteStop extends Coordinates {
  requestId: string;
  order: number;
  legDistanceKm: number;
  cumulativeDistanceKm: number;
  familyName: string;
  area: KarachiArea;
  packagesNeeded: number;
  urgency: UrgencyLevel;
  status: RequestStatus;
  priorityScore: number;
}

export interface SavedRoute {
  id: string;
  depotId: string;
  returnToDepot: boolean;
  originalOrderIds: string[];
  optimizedOrderIds: string[];
  originalDistanceKm: number;
  optimizedDistanceKm: number;
  distanceSavedKm: number;
  savingsPercent: number;
  estimatedMinutesOriginal: number;
  estimatedMinutesOptimized: number;
  totalPackages: number;
  createdAt: string;
}

export interface AppPersistedState {
  version: number;
  requests: RationRequest[];
  drivers: Driver[];
  driverRoutes: Record<string, SavedRoute>;
  inventory: InventoryState;
  transactions: InventoryTransaction[];
  scoringWeights: ScoringWeights;
  savedRoute: SavedRoute | null;
}

export interface ToastMessage {
  id: string;
  kind: "success" | "error" | "info";
  title: string;
  description?: string;
}
