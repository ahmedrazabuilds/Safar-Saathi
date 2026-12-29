"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import { KARACHI_AREAS } from "@/lib/karachi-data";
import { formatShortDate } from "@/lib/format";
import { RequestModal } from "@/components/RequestModal";
import {
  DelayedBadge,
  StatusBadge,
  UrgencyBadge,
} from "@/components/StatusBadges";
import { isDeliveryDelayed } from "@/lib/delivery";
import {
  KarachiArea,
  RationRequest,
  RequestStatus,
  UrgencyLevel,
} from "@/lib/types";

function RequestsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const {
    requests,
    drivers,
    remainingStock,
    addRequest,
    updateRequest,
    updateRequestStatus,
    deleteRequest,
    notify,
  } = useAppData();

  const driverNameMap = useMemo(
    () => new Map(drivers.map((d) => [d.id, d.name])),
    [drivers]
  );

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<RequestStatus | "All">("All");
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyLevel | "All">("All");
  const [areaFilter, setAreaFilter] = useState<KarachiArea | "All">("All");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RationRequest | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RationRequest | null>(null);

  useEffect(() => {
    const qParam = searchParams.get("q");
    if (qParam !== null) {
      setSearch(qParam);
    }
    if (searchParams.get("new") === "1") {
      setEditing(null);
      setModalOpen(true);
      router.replace("/requests", { scroll: false });
    }
  }, [searchParams, router]);

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests
      .filter((req) => {
        if (statusFilter !== "All" && req.status !== statusFilter) return false;
        if (urgencyFilter !== "All" && req.urgency !== urgencyFilter)
          return false;
        if (areaFilter !== "All" && req.area !== areaFilter) return false;
        if (!q) return true;
        return (
          req.familyName.toLowerCase().includes(q) ||
          req.id.toLowerCase().includes(q) ||
          req.area.toLowerCase().includes(q) ||
          req.contactPhone.toLowerCase().includes(q) ||
          (req.notes ?? "").toLowerCase().includes(q)
        );
      })
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }, [requests, search, statusFilter, urgencyFilter, areaFilter]);

  const hasFilters =
    search.trim() !== "" ||
    statusFilter !== "All" ||
    urgencyFilter !== "All" ||
    areaFilter !== "All";

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("All");
    setUrgencyFilter("All");
    setAreaFilter("All");
  };

  const handleStatusChange = (id: string, nextStatus: RequestStatus) => {
    if (nextStatus === "Failed") {
      const target = requests.find((r) => r.id === id);
      if (target) {
        setEditing({ ...target, status: "Failed" });
        setModalOpen(true);
        notify(
          "info",
          "Select a failure reason",
          "Record why this delivery failed before saving."
        );
      }
      return;
    }
    const res = updateRequestStatus(id, nextStatus);
    if (!res.ok) {
      notify("error", "Status update blocked", res.error);
    }
  };

  const totalFilteredPacks = useMemo(
    () => filteredRequests.reduce((sum, r) => sum + r.packagesNeeded, 0),
    [filteredRequests]
  );

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="tz-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-dashed border-[#D6CBB8]">
          <div>
            <p className="tz-kicker">Intake Slips · Karachi</p>
            <h2 className="text-base font-extrabold text-[#221E18] mt-0.5">
              Family Ration Requests
            </h2>
            <p className="text-xs text-[#625A4C] mt-0.5">
              Showing{" "}
              <span className="text-[#221E18] font-bold">
                {filteredRequests.length}
              </span>{" "}
              of {requests.length} requests · {totalFilteredPacks} packages
              requested ·{" "}
              <span className="text-[#2F6B46] font-bold">
                {remainingStock} in stock
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wide bg-[#C94A29] text-[#FFFDFA] hover:bg-[#AA3C1F] transition-colors cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            Add Family Request
          </button>
        </div>

        {/* Search & Filter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="h-4 w-4 text-[#8A806F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, ID, area, phone, or note..."
              className="tz-input w-full rounded-lg pl-9 pr-3 py-2 text-sm"
            />
          </div>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as RequestStatus | "All")
            }
            className="tz-input rounded-lg px-3 py-2 text-sm font-medium"
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="In Transit">In Transit</option>
            <option value="Completed">Completed</option>
            <option value="Failed">Failed</option>
          </select>

          <select
            aria-label="Filter by urgency"
            value={urgencyFilter}
            onChange={(e) =>
              setUrgencyFilter(e.target.value as UrgencyLevel | "All")
            }
            className="tz-input rounded-lg px-3 py-2 text-sm font-medium"
          >
            <option value="All">All Urgencies</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <div className="flex gap-2">
            <select
              aria-label="Filter by Karachi area"
              value={areaFilter}
              onChange={(e) =>
                setAreaFilter(e.target.value as KarachiArea | "All")
              }
              className="tz-input flex-1 min-w-0 rounded-lg px-3 py-2 text-sm font-medium"
            >
              <option value="All">All Areas</option>
              {KARACHI_AREAS.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                title="Clear all filters"
                className="px-2.5 rounded-lg border border-[#CFC4B0] bg-[#F0EADC] text-[#625A4C] hover:text-[#221E18] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Results Table (Desktop) & Cards (Mobile) */}
      <div className="tz-card rounded-2xl overflow-hidden">
        {filteredRequests.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-extrabold text-[#221E18]">
              No matching ration requests
            </p>
            <p className="text-xs text-[#625A4C] mt-1">
              {hasFilters
                ? "Try adjusting your search keywords or clearing the filters."
                : "Get started by adding your first family ration request."}
            </p>
            {hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 px-4 py-2 rounded-lg text-xs font-bold border border-[#CFC4B0] bg-[#F0EADC] text-[#221E18] hover:bg-[#E5DCC9] cursor-pointer"
              >
                Reset Filters
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setModalOpen(true);
                }}
                className="mt-4 px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wide bg-[#C94A29] text-[#FFFDFA] hover:bg-[#AA3C1F] cursor-pointer"
              >
                + Add Family Request
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F0EADC] border-b border-[#DBD1BE] text-[10px] font-bold text-[#625A4C] uppercase tracking-[0.12em]">
                  <tr>
                    <th className="px-5 py-3.5">Family</th>
                    <th className="px-4 py-3.5">Area &amp; Landmark</th>
                    <th className="px-4 py-3.5">Size</th>
                    <th className="px-4 py-3.5">Packs</th>
                    <th className="px-4 py-3.5">Urgency</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dashed divide-[#DFD5C2]">
                  {filteredRequests.map((req) => (
                    <tr
                      key={req.id}
                      className="hover:bg-[#F6F1E6]/80 transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-[#221E18]">
                            {req.familyName}
                          </span>
                          {isDeliveryDelayed(req) &&
                            req.status !== "Completed" && <DelayedBadge />}
                        </div>
                        <div className="text-xs text-[#625A4C] mt-0.5">
                          {req.id} · {req.contactPhone} ·{" "}
                          {formatShortDate(req.createdAt)}
                        </div>
                        {req.assignedDriverId && (
                          <div className="text-[11px] text-[#2F6B46] font-bold mt-0.5">
                            Driver:{" "}
                            {driverNameMap.get(req.assignedDriverId) ??
                              req.assignedDriverId}
                          </div>
                        )}
                        {req.status === "Failed" && req.failureReason && (
                          <div className="text-[11px] text-[#A9391C] font-semibold mt-0.5">
                            Reason: {req.failureReason}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-[#221E18]">
                          {req.area}
                        </div>
                        <div className="text-xs text-[#625A4C] max-w-[210px] truncate">
                          {req.addressNote}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 tabular-nums text-[#625A4C]">
                        {req.familySize} members
                      </td>
                      <td className="px-4 py-3.5 tabular-nums font-extrabold text-[#221E18]">
                        {req.packagesNeeded}
                      </td>
                      <td className="px-4 py-3.5">
                        <UrgencyBadge urgency={req.urgency} />
                      </td>
                      <td className="px-4 py-3.5">
                        <select
                          aria-label={`Status for ${req.familyName}`}
                          value={req.status}
                          onChange={(e) =>
                            handleStatusChange(
                              req.id,
                              e.target.value as RequestStatus
                            )
                          }
                          className="tz-input rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                        >
                          <option value="Pending">Pending</option>
                          <option value="In Transit">In Transit</option>
                          <option value="Completed">Completed</option>
                          <option value="Failed">Failed</option>
                        </select>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(req);
                              setModalOpen(true);
                            }}
                            className="p-2 rounded-lg text-[#625A4C] hover:bg-[#F0EADC] hover:text-[#221E18] transition-colors cursor-pointer"
                            title="Edit request"
                            aria-label={`Edit ${req.familyName}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(req)}
                            className="p-2 rounded-lg text-[#625A4C] hover:bg-[#FAEAE4] hover:text-[#A9391C] transition-colors cursor-pointer"
                            title="Delete request"
                            aria-label={`Delete ${req.familyName}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-dashed divide-[#D6CBB8]">
              {filteredRequests.map((req) => (
                <div key={req.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-extrabold text-[#221E18]">
                        {req.familyName}
                      </p>
                      <p className="text-xs text-[#625A4C] mt-0.5">
                        {req.id} · {req.area} · {formatShortDate(req.createdAt)}
                      </p>
                    </div>
                    <UrgencyBadge urgency={req.urgency} />
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#625A4C]">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-[#8A806F]" />
                      {req.familySize} members
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Package className="h-3.5 w-3.5 text-[#8A806F]" />
                      {req.packagesNeeded} pack(s)
                    </span>
                    <StatusBadge status={req.status} />
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <select
                      aria-label={`Status for ${req.familyName}`}
                      value={req.status}
                      onChange={(e) =>
                        handleStatusChange(
                          req.id,
                          e.target.value as RequestStatus
                        )
                      }
                      className="tz-input rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                    >
                      <option value="Pending">Pending</option>
                      <option value="In Transit">In Transit</option>
                      <option value="Completed">Completed</option>
                      <option value="Failed">Failed</option>
                    </select>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(req);
                          setModalOpen(true);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-[#CFC4B0] bg-[#F0EADC] text-xs font-bold text-[#221E18]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(req)}
                        className="px-3 py-1.5 rounded-lg border border-[#E8B7A5] bg-[#FAEAE4] text-xs font-bold text-[#A9391C]"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Modal */}
      <RequestModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editingRequest={editing}
        remainingStock={remainingStock}
        drivers={drivers}
        onSubmit={(input) =>
          editing ? updateRequest(editing.id, input) : addRequest(input)
        }
      />

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#221E18]/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#FFFDFA] border border-[#CFC4B0] shadow-2xl p-6">
            <h3 className="text-base font-extrabold text-[#221E18]">
              Delete request {deleteTarget.id}?
            </h3>
            <p className="text-sm text-[#625A4C] mt-1 leading-relaxed">
              This will permanently remove{" "}
              <span className="font-bold text-[#221E18]">
                {deleteTarget.familyName}
              </span>{" "}
              from the request list.
            </p>
            {deleteTarget.status === "Completed" && (
              <p className="mt-3 rounded-xl border border-[#E5CAA0] bg-[#FAF0DA] px-3 py-2 text-xs text-[#8F590B]">
                Note: This request was already marked Completed. Removing it
                will keep historical inventory deductions in the ledger.
              </p>
            )}
            <div className="mt-5 pt-4 border-t border-dashed border-[#D6CBB8] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-lg text-sm font-semibold text-[#625A4C] border border-[#CFC4B0] bg-[#F0EADC] hover:text-[#221E18] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteRequest(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="px-3.5 py-2 rounded-lg text-sm font-bold uppercase tracking-wide text-[#FFFDFA] bg-[#C94A29] hover:bg-[#AA3C1F] cursor-pointer"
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

export default function RequestsPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 rounded-2xl bg-[#FFFDFA] border border-[#DBD1BE] animate-pulse" />
      }
    >
      <RequestsContent />
    </Suspense>
  );
}
