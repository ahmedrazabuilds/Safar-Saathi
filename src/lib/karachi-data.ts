import {
  AppPersistedState,
  Coordinates,
  DepotLocation,
  Driver,
  InventoryTransaction,
  KarachiArea,
  RationRequest,
  ScoringWeights,
} from "./types";

export const STORAGE_VERSION = 2;

export const KARACHI_CENTER: Coordinates = {
  lat: 24.8607,
  lng: 67.0011,
};

export const KARACHI_AREAS: KarachiArea[] = [
  "Lyari",
  "Korangi",
  "Orangi Town",
  "Landhi",
  "Malir",
  "Gulshan-e-Iqbal",
  "North Nazimabad",
  "Baldia Town",
  "Saddar",
  "Clifton",
  "Surjani Town",
  "Shah Faisal Colony",
  "Bin Qasim",
  "Keamari",
];

// Approximate neighborhood center coordinates (demonstration data only)
export const AREA_COORDINATES: Record<KarachiArea, Coordinates> = {
  Lyari: { lat: 24.8669, lng: 66.9936 },
  Korangi: { lat: 24.827, lng: 67.131 },
  "Orangi Town": { lat: 24.9465, lng: 66.9905 },
  Landhi: { lat: 24.8415, lng: 67.197 },
  Malir: { lat: 24.8923, lng: 67.2044 },
  "Gulshan-e-Iqbal": { lat: 24.9207, lng: 67.0931 },
  "North Nazimabad": { lat: 24.9372, lng: 67.0422 },
  "Baldia Town": { lat: 24.918, lng: 66.958 },
  Saddar: { lat: 24.8569, lng: 67.0247 },
  Clifton: { lat: 24.8138, lng: 67.03 },
  "Surjani Town": { lat: 25.025, lng: 67.06 },
  "Shah Faisal Colony": { lat: 24.8781, lng: 67.1525 },
  "Bin Qasim": { lat: 24.864, lng: 67.319 },
  Keamari: { lat: 24.8172, lng: 66.9746 },
};

export const DEPOT_LOCATIONS: DepotLocation[] = [
  {
    id: "depot-saddar",
    name: "Safar Saathi Central Hub",
    area: "Saddar",
    address: "Near Empress Market, Saddar (Demo Hub)",
    lat: 24.8618,
    lng: 67.0285,
  },
  {
    id: "depot-gulshan",
    name: "Gulshan Distribution Depot",
    area: "Gulshan-e-Iqbal",
    address: "Block 7, University Road (Demo Hub)",
    lat: 24.9241,
    lng: 67.0894,
  },
  {
    id: "depot-korangi",
    name: "Korangi Field Warehouse",
    area: "Korangi",
    address: "Sector 32-B, Korangi Crossing (Demo Hub)",
    lat: 24.8342,
    lng: 67.1188,
  },
];

export const DEFAULT_SCORING_WEIGHTS: ScoringWeights = {
  urgency: 40,
  familySize: 36,
  waitingTime: 24,
};

function daysAgoIso(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString();
}

function hoursFromNowIso(hours: number): string {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

export function createDefaultDrivers(): Driver[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: "DRV-101",
      name: "Zeeshan Malik",
      phone: "0311-0002101",
      vehicleType: "Van",
      capacity: 12,
      availability: "On Route",
      color: "#2F6B46",
      homeDepotId: "depot-saddar",
      createdAt: nowIso,
    },
    {
      id: "DRV-102",
      name: "Bilal Siddiqui",
      phone: "0312-0002102",
      vehicleType: "Pickup Truck",
      capacity: 15,
      availability: "On Route",
      color: "#C94A29",
      homeDepotId: "depot-gulshan",
      createdAt: nowIso,
    },
    {
      id: "DRV-103",
      name: "Usman Tariq",
      phone: "0313-0002103",
      vehicleType: "Loader Rickshaw",
      capacity: 8,
      availability: "Available",
      color: "#B37314",
      homeDepotId: "depot-korangi",
      createdAt: nowIso,
    },
  ];
}

/**
 * Generates deterministic synthetic offset coordinates inside a Karachi area
 * so newly created demo requests land visibly near their selected neighborhood.
 */
export function getDemoCoordinatesForArea(
  area: KarachiArea,
  seedString: string
): Coordinates {
  const base = AREA_COORDINATES[area];
  let hash = 0;
  for (let i = 0; i < seedString.length; i++) {
    hash = (hash * 31 + seedString.charCodeAt(i)) % 10000;
  }
  const latOffset = ((hash % 100) / 100 - 0.5) * 0.018;
  const lngOffset = ((Math.floor(hash / 100) % 100) / 100 - 0.5) * 0.022;
  return {
    lat: Number((base.lat + latOffset).toFixed(5)),
    lng: Number((base.lng + lngOffset).toFixed(5)),
  };
}

export function createSeedData(): AppPersistedState {
  const drivers = createDefaultDrivers();

  const requests: RationRequest[] = [
    {
      id: "REQ-1001",
      familyName: "Abdul Rehman Family",
      contactPhone: "0300-0001001",
      area: "Lyari",
      addressNote: "Chakiwara Lane 4 (Demo Pin)",
      familySize: 8,
      packagesNeeded: 3,
      urgency: "Critical",
      status: "Pending",
      createdAt: daysAgoIso(9),
      scheduledDeadline: hoursFromNowIso(-2), // overdue demo deadline
      assignedDriverId: "DRV-101",
      notes: "Elderly parents and four school-going children.",
      coordinates: { lat: 24.8694, lng: 66.9962 },
      isDemoData: true,
    },
    {
      id: "REQ-1002",
      familyName: "Fatima Bibi Household",
      contactPhone: "0300-0001002",
      area: "Orangi Town",
      addressNote: "Sector 11-E, Block 2 (Demo Pin)",
      familySize: 7,
      packagesNeeded: 2,
      urgency: "Critical",
      status: "Pending",
      createdAt: daysAgoIso(7),
      scheduledDeadline: hoursFromNowIso(-1), // overdue demo deadline
      assignedDriverId: "DRV-102",
      notes: "Single-income household affected by temporary work loss.",
      coordinates: { lat: 24.9482, lng: 66.9881 },
      isDemoData: true,
    },
    {
      id: "REQ-1003",
      familyName: "Muhammad Irfan Family",
      contactPhone: "0300-0001003",
      area: "Korangi",
      addressNote: "Sector 51-A, Near Utility Store (Demo Pin)",
      familySize: 6,
      packagesNeeded: 2,
      urgency: "High",
      status: "Pending",
      createdAt: daysAgoIso(6),
      scheduledDeadline: hoursFromNowIso(4),
      assignedDriverId: "DRV-103",
      notes: "Requested monthly staple ration pack.",
      coordinates: { lat: 24.8235, lng: 67.1364 },
      isDemoData: true,
    },
    {
      id: "REQ-1004",
      familyName: "Sajida Parveen Family",
      contactPhone: "0300-0001004",
      area: "Baldia Town",
      addressNote: "Saeedabad Sector 4 (Demo Pin)",
      familySize: 9,
      packagesNeeded: 3,
      urgency: "Critical",
      status: "Pending",
      createdAt: daysAgoIso(10),
      scheduledDeadline: hoursFromNowIso(3),
      assignedDriverId: null, // unassigned demo stop ready to assign
      notes: "Extended joint family needing urgent food support.",
      coordinates: { lat: 24.9212, lng: 66.9548 },
      isDemoData: true,
    },
    {
      id: "REQ-1005",
      familyName: "Kamran Siddiqui Family",
      contactPhone: "0300-0001005",
      area: "Landhi",
      addressNote: "Sector 36-C, Landhi No. 4 (Demo Pin)",
      familySize: 5,
      packagesNeeded: 2,
      urgency: "High",
      status: "In Transit",
      createdAt: daysAgoIso(5),
      scheduledDeadline: hoursFromNowIso(2),
      assignedDriverId: "DRV-103",
      notes: "Assigned to afternoon volunteer van.",
      coordinates: { lat: 24.8448, lng: 67.1932 },
      isDemoData: true,
    },
    {
      id: "REQ-1006",
      familyName: "Zainab Khatoon Household",
      contactPhone: "0300-0001006",
      area: "Keamari",
      addressNote: "Jackson Market Lane (Demo Pin)",
      familySize: 6,
      packagesNeeded: 2,
      urgency: "High",
      status: "Pending",
      createdAt: daysAgoIso(4),
      scheduledDeadline: hoursFromNowIso(5),
      assignedDriverId: "DRV-101",
      notes: "Needs flour, lentils, cooking oil, and infant milk.",
      coordinates: { lat: 24.8199, lng: 66.9794 },
      isDemoData: true,
    },
    {
      id: "REQ-1007",
      familyName: "Nadeem Ahmed Family",
      contactPhone: "0300-0001007",
      area: "Malir",
      addressNote: "Saudabad Block C (Demo Pin)",
      familySize: 4,
      packagesNeeded: 1,
      urgency: "Medium",
      status: "Completed",
      createdAt: daysAgoIso(8),
      scheduledDeadline: daysAgoIso(1),
      completedAt: daysAgoIso(2),
      assignedDriverId: "DRV-103",
      notes: "Delivered and verified by field volunteer.",
      coordinates: { lat: 24.8961, lng: 67.2008 },
      isDemoData: true,
    },
    {
      id: "REQ-1008",
      familyName: "Rubina Yasmeen Family",
      contactPhone: "0300-0001008",
      area: "Surjani Town",
      addressNote: "Sector 7-A, Street 9 (Demo Pin)",
      familySize: 7,
      packagesNeeded: 2,
      urgency: "High",
      status: "Pending",
      createdAt: daysAgoIso(8),
      scheduledDeadline: hoursFromNowIso(6),
      assignedDriverId: "DRV-102",
      notes: "Transport access limited; consolidate with Orangi route.",
      coordinates: { lat: 25.0228, lng: 67.0641 },
      isDemoData: true,
    },
    {
      id: "REQ-1009",
      familyName: "Tariq Mehmood Household",
      contactPhone: "0300-0001009",
      area: "Shah Faisal Colony",
      addressNote: "Colony No. 3, Near Mosque (Demo Pin)",
      familySize: 5,
      packagesNeeded: 2,
      urgency: "Medium",
      status: "Pending",
      createdAt: daysAgoIso(3),
      scheduledDeadline: hoursFromNowIso(8),
      assignedDriverId: "DRV-103",
      notes: "Verified through community focal person.",
      coordinates: { lat: 24.8809, lng: 67.1558 },
      isDemoData: true,
    },
    {
      id: "REQ-1010",
      familyName: "Amina Gul Family",
      contactPhone: "0300-0001010",
      area: "Gulshan-e-Iqbal",
      addressNote: "Block 13-D, Street 6 (Demo Pin)",
      familySize: 4,
      packagesNeeded: 1,
      urgency: "Medium",
      status: "In Transit",
      createdAt: daysAgoIso(4),
      scheduledDeadline: hoursFromNowIso(3),
      assignedDriverId: "DRV-102",
      notes: "Dispatched from Gulshan depot.",
      coordinates: { lat: 24.9182, lng: 67.0902 },
      isDemoData: true,
    },
    {
      id: "REQ-1011",
      familyName: "Rashid Qureshi Family",
      contactPhone: "0300-0001011",
      area: "North Nazimabad",
      addressNote: "Block H, Near Park (Demo Pin)",
      familySize: 3,
      packagesNeeded: 1,
      urgency: "Low",
      status: "Completed",
      createdAt: daysAgoIso(6),
      scheduledDeadline: daysAgoIso(1),
      completedAt: daysAgoIso(1),
      assignedDriverId: "DRV-102",
      notes: "Handed over to family representative.",
      coordinates: { lat: 24.9394, lng: 67.0451 },
      isDemoData: true,
    },
    {
      id: "REQ-1012",
      familyName: "Ghulam Mustafa Family",
      contactPhone: "0300-0001012",
      area: "Saddar",
      addressNote: "Burns Road Side Lane (Demo Pin)",
      familySize: 5,
      packagesNeeded: 2,
      urgency: "Medium",
      status: "Pending",
      createdAt: daysAgoIso(2),
      scheduledDeadline: hoursFromNowIso(2),
      assignedDriverId: "DRV-101",
      notes: "Close to central hub; ideal first stop.",
      coordinates: { lat: 24.8541, lng: 67.0209 },
      isDemoData: true,
    },
    {
      id: "REQ-1013",
      familyName: "Shaista Bano Household",
      contactPhone: "0300-0001013",
      area: "Bin Qasim",
      addressNote: "Steel Town Link Road (Demo Pin)",
      familySize: 6,
      packagesNeeded: 2,
      urgency: "High",
      status: "Pending",
      createdAt: daysAgoIso(5),
      scheduledDeadline: hoursFromNowIso(10),
      assignedDriverId: null, // unassigned demo stop
      notes: "Remote eastern belt delivery.",
      coordinates: { lat: 24.8675, lng: 67.3144 },
      isDemoData: true,
    },
    {
      id: "REQ-1014",
      familyName: "Imran Sheikh Family",
      contactPhone: "0300-0001014",
      area: "Clifton",
      addressNote: "Neelam Colony, Block 2 (Demo Pin)",
      familySize: 4,
      packagesNeeded: 2,
      urgency: "Low",
      status: "Completed",
      createdAt: daysAgoIso(9),
      scheduledDeadline: daysAgoIso(2),
      completedAt: daysAgoIso(3),
      assignedDriverId: "DRV-101",
      notes: "Monthly ration successfully distributed.",
      coordinates: { lat: 24.8159, lng: 67.0268 },
      isDemoData: true,
    },
  ];

  const initialDistributed = requests
    .filter((r) => r.status === "Completed")
    .reduce((sum, r) => sum + r.packagesNeeded, 0);

  const totalReceived = 48;

  const transactions: InventoryTransaction[] = [
    {
      id: "TXN-1001",
      type: "restock",
      amount: 48,
      resultingStock: 48,
      note: "Initial Ramadan relief drive stock allocation (Demo)",
      timestamp: daysAgoIso(10),
    },
    {
      id: "TXN-1002",
      type: "deduction",
      amount: -2,
      resultingStock: 46,
      note: "Delivered to Imran Sheikh Family (Clifton)",
      relatedRequestId: "REQ-1014",
      timestamp: daysAgoIso(3),
    },
    {
      id: "TXN-1003",
      type: "deduction",
      amount: -1,
      resultingStock: 45,
      note: "Delivered to Nadeem Ahmed Family (Malir)",
      relatedRequestId: "REQ-1007",
      timestamp: daysAgoIso(2),
    },
    {
      id: "TXN-1004",
      type: "deduction",
      amount: -1,
      resultingStock: 44,
      note: "Delivered to Rashid Qureshi Family (North Nazimabad)",
      relatedRequestId: "REQ-1011",
      timestamp: daysAgoIso(1),
    },
  ];

  return {
    version: STORAGE_VERSION,
    requests,
    drivers,
    driverRoutes: {},
    inventory: {
      totalReceived,
      distributed: initialDistributed,
      lowStockThreshold: 15,
      lastUpdated: new Date().toISOString(),
    },
    transactions,
    scoringWeights: { ...DEFAULT_SCORING_WEIGHTS },
    savedRoute: null,
  };
}
