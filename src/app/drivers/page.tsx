"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  Pencil,
  Plus,
  Route as RouteIcon,
  ShieldAlert,
  Smartphone,
  Trash2,
  Truck,
  UserPlus,
  X,
} from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import { DEPOT_LOCATIONS } from "@/lib/karachi-data";
import { DRIVER_COLORS, isDeliveryDelayed } from "@/lib/delivery";
import { StatCard } from "@/components/StatCard";
import {
  AvailabilityBadge,
  StatusBadge,
  UrgencyBadge,
} from "@/components/StatusBadges";
import { Driver, DriverAvailability, VehicleType } from "@/lib/types";

const VEHICLE_OPTIONS: VehicleType[] = [
  "Motorcycle",
  "Loader Rickshaw",
  "Van",
  "Pickup Truck",
];

const AVAILABILITY_OPTIONS: DriverAvailability[] = [
  "Available",
  "On Route",
  "Unavailable",
];

export default function DriversPage() {
  const {
    drivers,
    driverMetricsList,
    requests,
    addDriver,
    updateDriver,
    deleteDriver,
    assignRequestToDriver,
    unassignRequest,
    optimizeDriverRoute,
    notify,
  } = useAppData();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Driver | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Driver | null>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [vehicleType, setVehicleType] = useState<VehicleType>("Van");
  const [capacity, setCapacity] = useState("10");
  const [availability, setAvailability] =
    useState<DriverAvailability>("Available");
  const [homeDepotId, setHomeDepotId] = useState(DEPOT_LOCATIONS[0].id);
  const [color, setColor] = useState(DRIVER_COLORS[0]);
  const [formError, setFormError] = useState<string | null>(null);

  const [pickDriverMap, setPickDriverMap] = useState<Record<string, string>>(
    {}
  );
  const [assignError, setAssignError] = useState<string | null>(null);

  const openCreateModal = () => {
    setEditing(null);
    setName("");
    setPhone("");
    setVehicleType("Van");
    setCapacity("10");
    setAvailability("Available");
    setHomeDepotId(DEPOT_LOCATIONS[0].id);
    setColor(DRIVER_COLORS[drivers.length % DRIVER_COLORS.length]);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (driver: Driver) => {
    setEditing(driver);
    setName(driver.name);
    setPhone(driver.phone);
    setVehicleType(driver.vehicleType);
    setCapacity(String(driver.capacity));
    setAvailability(driver.availability);
    setHomeDepotId(driver.homeDepotId);
    setColor(driver.color);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveDriver = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsedCap = Number(capacity);
    const payload = {
      name,
      phone,
      vehicleType,
      capacity: parsedCap,
      availability,
      homeDepotId,
      color,
    };
    const res = editing
      ? updateDriver(editing.id, payload)
      : addDriver(payload);
    if (!res.ok) {
      setFormError(res.error ?? "Unable to save driver.");
      return;
    }
    setModalOpen(false);
  };

  const driverNameMap = useMemo(
    () => new Map(drivers.map((d) => [d.id, d])),
    [drivers]
  );

  const activeRequests = useMemo(
    () => requests.filter((r) => r.status !== "Completed"),
    [requests]
  );

  const unassignedActive = useMemo(
    () => activeRequests.filter((r) => !r.assignedDriverId),
    [activeRequests]
  );

  const delayedCount = useMemo(
    () => activeRequests.filter((r) => isDeliveryDelayed(r)).length,
    [activeRequests]
  );

  const activeDriverCount = drivers.filter(
    (d) => d.availability !== "Unavailable"
  ).length;

  const handleAssign = (requestId: string, allowReassign = false) => {
    setAssignError(null);
    const targetDriverId = pickDriverMap[requestId] ?? drivers[0]?.id ?? "";
    if (!targetDriverId) {
      setAssignError("Create a driver before assigning requests.");
      return;
    }
    const res = assignRequestToDriver(requestId, targetDriverId, allowReassign);
    if (!res.ok) {
      setAssignError(res.error ?? "Assignment blocked.");
      notify("error", "Assignment blocked", res.error);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Drivers"
          value={drivers.length}
          helper={`${activeDriverCount} active (Available or On Route)`}
          icon={Truck}
          tone="olive"
        />
        <StatCard
          label="Unassigned Stops"
          value={unassignedActive.length}
          helper="Active requests waiting for a driver"
          icon={UserPlus}
          tone={unassignedActive.length > 0 ? "amber" : "green"}
        />
        <StatCard
          label="Active Assigned Stops"
          value={activeRequests.length - unassignedActive.length}
          helper="Duplicate assignments strictly blocked"
          icon={RouteIcon}
          tone="green"
        />
        <StatCard
          label="Delayed Active Stops"
          value={delayedCount}
          helper="Past scheduled delivery deadline"
          icon={ShieldAlert}
          tone={delayedCount > 0 ? "terracotta" : "default"}
        />
      </section>

      {/* Fleet Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-[#221E18]">
            Delivery Fleet ({drivers.length})
          </h2>
          <p className="text-xs text-[#625A4C]">
            Manage driver details, vehicle capacities, and independent route
            optimization.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wide bg-[#C94A29] text-[#FFFDFA] hover:bg-[#AA3C1F] transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          Add Driver
        </button>
      </div>

      {/* Driver Cards */}
      {driverMetricsList.length === 0 ? (
        <div className="tz-card rounded-2xl p-10 text-center text-sm text-[#625A4C]">
          No drivers configured yet. Click &ldquo;Add Driver&rdquo; to create
          your first delivery driver.
        </div>
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {driverMetricsList.map((m) => (
            <div
              key={m.driver.id}
              className="tz-card rounded-2xl p-5 flex flex-col gap-4 hover:border-[#C4B79F] transition-colors"
            >
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-dashed border-[#D6CBB8]">
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className="h-10 w-10 rounded-xl text-[#FFFDFA] text-xs font-extrabold flex items-center justify-center shrink-0"
                    style={{ backgroundColor: m.driver.color }}
                  >
                    {m.driver.name
                      .split(" ")
                      .map((p) => p[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-extrabold text-[#221E18] truncate">
                      {m.driver.name}
                    </h3>
                    <p className="text-xs text-[#625A4C] truncate">
                      {m.driver.id} · {m.driver.vehicleType} · {m.driver.phone}
                    </p>
                    <p className="text-[11px] text-[#8A806F] mt-0.5 truncate">
                      Hub: {m.depot.name}
                    </p>
                  </div>
                </div>
                <AvailabilityBadge availability={m.driver.availability} />
              </div>

              {/* Counts */}
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="rounded-lg bg-[#F0EADC] border border-[#DDD3C0] p-2">
                  <div className="text-[9px] font-bold uppercase text-[#625A4C]">
                    Asgn
                  </div>
                  <div className="text-sm font-extrabold tabular-nums text-[#221E18] mt-0.5">
                    {m.assignedCount}
                  </div>
                </div>
                <div className="rounded-lg bg-[#E6F0E9] border border-[#B6D1BF] p-2">
                  <div className="text-[9px] font-bold uppercase text-[#245638]">
                    Done
                  </div>
                  <div className="text-sm font-extrabold tabular-nums text-[#245638] mt-0.5">
                    {m.completedCount}
                  </div>
                </div>
                <div className="rounded-lg bg-[#FAEAE4] border border-[#E8B7A5] p-2">
                  <div className="text-[9px] font-bold uppercase text-[#A9391C]">
                    Fail
                  </div>
                  <div className="text-sm font-extrabold tabular-nums text-[#A9391C] mt-0.5">
                    {m.failedCount}
                  </div>
                </div>
                <div className="rounded-lg bg-[#FAF0DA] border border-[#E5CAA0] p-2">
                  <div className="text-[9px] font-bold uppercase text-[#8F590B]">
                    Late
                  </div>
                  <div className="text-sm font-extrabold tabular-nums text-[#8F590B] mt-0.5">
                    {m.delayedCount}
                  </div>
                </div>
              </div>

              {/* Capacity & Distance */}
              <div className="space-y-2.5 text-xs">
                <div>
                  <div className="flex justify-between font-semibold text-[#625A4C] mb-1.5">
                    <span>Vehicle Capacity</span>
                    <span
                      className={`tabular-nums ${
                        m.overCapacity
                          ? "text-[#A9391C] font-bold"
                          : "text-[#221E18]"
                      }`}
                    >
                      {m.totalPackages} / {m.driver.capacity} packs (
                      {m.capacityUsedPct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#ECE5D5] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        m.overCapacity ? "bg-[#C94A29]" : ""
                      }`}
                      style={{
                        width: `${Math.min(100, m.capacityUsedPct)}%`,
                        backgroundColor: m.overCapacity
                          ? undefined
                          : m.driver.color,
                      }}
                    />
                  </div>
                  {m.overCapacity && (
                    <p className="mt-1.5 text-[11px] font-semibold text-[#A9391C] inline-flex items-center gap-1">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Over vehicle capacity by{" "}
                      {m.totalPackages - m.driver.capacity} pack(s)
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between text-[#625A4C] pt-1">
                  <span>Straight-line Distance (est.)</span>
                  <span className="tabular-nums font-extrabold text-[#221E18]">
                    {m.completedDistanceKm} / {m.plannedDistanceKm} km
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div className="mt-auto pt-3 border-t border-dashed border-[#D6CBB8] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const res = optimizeDriverRoute(m.driver.id);
                      if (!res.ok) {
                        notify("error", "Route optimization skipped", res.error);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-[#B6D1BF] bg-[#E6F0E9] text-[#245638] hover:bg-[#D7E8DC] cursor-pointer"
                  >
                    <RouteIcon className="h-3.5 w-3.5" />
                    Optimize
                  </button>
                  <Link
                    href={`/driver?id=${m.driver.id}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-[#CFC4B0] bg-[#F0EADC] text-[#221E18] hover:bg-[#E5DCC9]"
                  >
                    <Smartphone className="h-3.5 w-3.5" />
                    Driver View
                  </Link>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(m.driver)}
                    className="p-2 rounded-lg text-[#625A4C] hover:bg-[#F0EADC] hover:text-[#221E18] cursor-pointer"
                    aria-label={`Edit ${m.driver.name}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(m.driver)}
                    className="p-2 rounded-lg text-[#625A4C] hover:bg-[#FAEAE4] hover:text-[#A9391C] cursor-pointer"
                    aria-label={`Delete ${m.driver.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Request Assignment Manager */}
      <section className="tz-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-dashed border-[#D6CBB8] bg-[#F0EADC]/50">
          <h2 className="text-sm font-extrabold text-[#221E18]">
            Assign Delivery Requests to Drivers
          </h2>
          <p className="text-xs text-[#625A4C] mt-0.5">
            Each active stop can belong to only one driver. Attempting to assign
            an already-assigned stop without explicit reassignment is blocked.
          </p>
        </div>

        {assignError && (
          <div className="mx-5 mt-4 rounded-xl border border-[#E8B7A5] bg-[#FAEAE4] px-3.5 py-2.5 text-xs text-[#A9391C] flex items-start justify-between gap-2">
            <span className="inline-flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              {assignError}
            </span>
            <button
              type="button"
              onClick={() => setAssignError(null)}
              className="text-[#A9391C] hover:text-[#221E18] cursor-pointer"
              aria-label="Dismiss"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="overflow-x-auto mt-2">
          {activeRequests.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#625A4C]">
              All ration requests are completed.
            </div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F0EADC] border-y border-[#DBD1BE] text-[10px] font-bold text-[#625A4C] uppercase tracking-[0.12em]">
                <tr>
                  <th className="px-5 py-3">Request / Family</th>
                  <th className="px-4 py-3">Area &amp; Packs</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Current Driver</th>
                  <th className="px-5 py-3 text-right">Assign / Reassign</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dashed divide-[#DFD5C2]">
                {activeRequests.map((req) => {
                  const currentDriver = req.assignedDriverId
                    ? driverNameMap.get(req.assignedDriverId)
                    : undefined;
                  const selectedDriverId =
                    pickDriverMap[req.id] ?? drivers[0]?.id ?? "";

                  return (
                    <tr
                      key={req.id}
                      className="hover:bg-[#F6F1E6]/80 transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className="font-bold text-[#221E18]">
                          {req.familyName}
                        </div>
                        <div className="text-xs text-[#625A4C] flex items-center gap-2 mt-1">
                          <span>{req.id}</span>
                          <UrgencyBadge urgency={req.urgency} />
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#625A4C] whitespace-nowrap">
                        <div className="font-bold text-[#221E18]">
                          {req.area}
                        </div>
                        <div>{req.packagesNeeded} pack(s)</div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusBadge status={req.status} />
                      </td>
                      <td className="px-4 py-3.5 text-xs whitespace-nowrap">
                        {currentDriver ? (
                          <span className="inline-flex items-center gap-1.5 font-bold text-[#221E18]">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: currentDriver.color }}
                            />
                            {currentDriver.name}
                          </span>
                        ) : (
                          <span className="text-[#8F590B] font-bold">
                            Unassigned
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <select
                            aria-label={`Select driver for ${req.familyName}`}
                            value={selectedDriverId}
                            onChange={(e) =>
                              setPickDriverMap((prev) => ({
                                ...prev,
                                [req.id]: e.target.value,
                              }))
                            }
                            className="tz-input rounded-lg px-2.5 py-1.5 text-xs font-medium"
                          >
                            {drivers.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.name} ({d.capacity} max)
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleAssign(req.id, false)}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wide bg-[#253425] text-[#F6F1E6] hover:bg-[#314431] cursor-pointer"
                          >
                            Assign
                          </button>
                          {currentDriver &&
                            selectedDriverId &&
                            selectedDriverId !== currentDriver.id && (
                              <button
                                type="button"
                                onClick={() => handleAssign(req.id, true)}
                                className="px-3 py-1.5 rounded-lg text-xs font-bold border border-[#E5CAA0] bg-[#FAF0DA] text-[#8F590B] hover:bg-[#F5E4BE] cursor-pointer"
                              >
                                Reassign
                              </button>
                            )}
                          {currentDriver && (
                            <button
                              type="button"
                              onClick={() => unassignRequest(req.id)}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#625A4C] border border-[#CFC4B0] bg-[#F0EADC] hover:text-[#221E18] cursor-pointer"
                            >
                              Unassign
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Add / Edit Driver Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#221E18]/50 backdrop-blur-[2px] p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl bg-[#FFFDFA] border border-[#CFC4B0] shadow-2xl my-8 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-dashed border-[#D6CBB8] bg-[#F0EADC]/70">
              <h2 className="text-base font-extrabold text-[#221E18]">
                {editing ? `Edit Driver · ${editing.id}` : "Add New Driver"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-[#625A4C] hover:bg-[#E5DCC9] hover:text-[#221E18] cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveDriver} className="p-6 space-y-4">
              {formError && (
                <div className="rounded-xl border border-[#E8B7A5] bg-[#FAEAE4] px-3 py-2 text-xs text-[#A9391C]">
                  {formError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="drv-name"
                    className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
                  >
                    Driver Name *
                  </label>
                  <input
                    id="drv-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Imran Qadir"
                    className="tz-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                    required
                  />
                </div>
                <div>
                  <label
                    htmlFor="drv-phone"
                    className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
                  >
                    Phone *
                  </label>
                  <input
                    id="drv-phone"
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0311-0001234"
                    className="tz-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                    required
                  />
                </div>
                <div>
                  <label
                    htmlFor="drv-vehicle"
                    className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
                  >
                    Vehicle Type *
                  </label>
                  <select
                    id="drv-vehicle"
                    value={vehicleType}
                    onChange={(e) =>
                      setVehicleType(e.target.value as VehicleType)
                    }
                    className="tz-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                  >
                    {VEHICLE_OPTIONS.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="drv-capacity"
                    className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
                  >
                    Capacity (packages) *
                  </label>
                  <input
                    id="drv-capacity"
                    type="number"
                    min={1}
                    max={200}
                    step={1}
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                    className="tz-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                    required
                  />
                </div>
                <div>
                  <label
                    htmlFor="drv-availability"
                    className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
                  >
                    Availability *
                  </label>
                  <select
                    id="drv-availability"
                    value={availability}
                    onChange={(e) =>
                      setAvailability(e.target.value as DriverAvailability)
                    }
                    className="tz-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                  >
                    {AVAILABILITY_OPTIONS.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="drv-hub"
                    className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
                  >
                    Starting Hub Depot *
                  </label>
                  <select
                    id="drv-hub"
                    value={homeDepotId}
                    onChange={(e) => setHomeDepotId(e.target.value)}
                    className="tz-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                  >
                    {DEPOT_LOCATIONS.map((hub) => (
                      <option key={hub.id} value={hub.id}>
                        {hub.name} ({hub.area})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-2">
                    Route Map Color
                  </span>
                  <div className="flex items-center gap-2.5">
                    {DRIVER_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setColor(c)}
                        className={`h-7 w-7 rounded-full cursor-pointer border-2 transition-transform ${
                          color === c
                            ? "border-[#221E18] scale-110 ring-2 ring-[#C94A29]"
                            : "border-[#FFFDFA] shadow"
                        }`}
                        style={{ backgroundColor: c }}
                        aria-label={`Select color ${c}`}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <div className="pt-4 border-t border-dashed border-[#D6CBB8] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-sm font-semibold border border-[#CFC4B0] bg-[#F0EADC] text-[#625A4C] hover:text-[#221E18] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg text-sm font-bold uppercase tracking-wide bg-[#C94A29] text-[#FFFDFA] hover:bg-[#AA3C1F] cursor-pointer"
                >
                  {editing ? "Save Driver" : "Add Driver"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#221E18]/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#FFFDFA] border border-[#CFC4B0] shadow-2xl p-6">
            <h3 className="text-base font-extrabold text-[#221E18]">
              Delete driver {deleteTarget.name}?
            </h3>
            <p className="text-sm text-[#625A4C] mt-1 leading-relaxed">
              Any assigned delivery stops will return to the unassigned pool and
              this driver&apos;s saved route will be cleared.
            </p>
            <div className="mt-5 pt-4 border-t border-dashed border-[#D6CBB8] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-lg text-sm font-semibold border border-[#CFC4B0] bg-[#F0EADC] text-[#625A4C] hover:text-[#221E18] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteDriver(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="px-3.5 py-2 rounded-lg text-sm font-bold uppercase tracking-wide bg-[#C94A29] text-[#FFFDFA] hover:bg-[#AA3C1F] cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
