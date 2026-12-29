"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, X } from "lucide-react";
import { KARACHI_AREAS } from "@/lib/karachi-data";
import { FAILURE_REASONS } from "@/lib/delivery";
import { toDateTimeLocalValue } from "@/lib/format";
import { NewRequestInput } from "@/context/AppDataContext";
import {
  Driver,
  FailureReason,
  KarachiArea,
  RationRequest,
  RequestStatus,
  UrgencyLevel,
} from "@/lib/types";

interface RequestModalProps {
  open: boolean;
  onClose: () => void;
  editingRequest?: RationRequest | null;
  remainingStock: number;
  drivers?: Driver[];
  onSubmit: (data: NewRequestInput) => { ok: boolean; error?: string };
}

const URGENCY_OPTIONS: UrgencyLevel[] = ["Critical", "High", "Medium", "Low"];
const STATUS_OPTIONS: RequestStatus[] = [
  "Pending",
  "In Transit",
  "Completed",
  "Failed",
];

export function RequestModal({
  open,
  onClose,
  editingRequest,
  remainingStock,
  drivers = [],
  onSubmit,
}: RequestModalProps) {
  const [familyName, setFamilyName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [area, setArea] = useState<KarachiArea>("Lyari");
  const [addressNote, setAddressNote] = useState("");
  const [familySize, setFamilySize] = useState("5");
  const [packagesNeeded, setPackagesNeeded] = useState("2");
  const [urgency, setUrgency] = useState<UrgencyLevel>("High");
  const [status, setStatus] = useState<RequestStatus>("Pending");
  const [deadlineLocal, setDeadlineLocal] = useState("");
  const [assignedDriverId, setAssignedDriverId] = useState<string>("");
  const [failureReason, setFailureReason] = useState<FailureReason>(
    FAILURE_REASONS[0]
  );
  const [failureNotes, setFailureNotes] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    if (editingRequest) {
      setFamilyName(editingRequest.familyName);
      setContactPhone(editingRequest.contactPhone);
      setArea(editingRequest.area);
      setAddressNote(editingRequest.addressNote);
      setFamilySize(String(editingRequest.familySize));
      setPackagesNeeded(String(editingRequest.packagesNeeded));
      setUrgency(editingRequest.urgency);
      setStatus(editingRequest.status);
      setDeadlineLocal(toDateTimeLocalValue(editingRequest.scheduledDeadline));
      setAssignedDriverId(editingRequest.assignedDriverId ?? "");
      setFailureReason(editingRequest.failureReason ?? FAILURE_REASONS[0]);
      setFailureNotes(editingRequest.failureNotes ?? "");
      setNotes(editingRequest.notes ?? "");
    } else {
      const defaultDeadline = new Date(
        Date.now() + 24 * 60 * 60 * 1000
      ).toISOString();
      setFamilyName("");
      setContactPhone("");
      setArea("Lyari");
      setAddressNote("");
      setFamilySize("5");
      setPackagesNeeded("2");
      setUrgency("High");
      setStatus("Pending");
      setDeadlineLocal(toDateTimeLocalValue(defaultDeadline));
      setAssignedDriverId("");
      setFailureReason(FAILURE_REASONS[0]);
      setFailureNotes("");
      setNotes("");
    }
  }, [open, editingRequest]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (familyName.trim().length < 2) {
      setFormError("Please enter a valid family name (at least 2 characters).");
      return;
    }

    const phoneClean = contactPhone.trim();
    const digitCount = (phoneClean.match(/\d/g) ?? []).length;
    if (digitCount < 7) {
      setFormError(
        "Please provide a valid contact phone number (at least 7 digits)."
      );
      return;
    }

    const parsedSize = Number(familySize);
    if (!Number.isInteger(parsedSize) || parsedSize < 1 || parsedSize > 25) {
      setFormError("Family size must be a whole number between 1 and 25.");
      return;
    }

    const parsedPackages = Number(packagesNeeded);
    if (
      !Number.isInteger(parsedPackages) ||
      parsedPackages < 1 ||
      parsedPackages > 20
    ) {
      setFormError(
        "Ration packages needed must be a whole number between 1 and 20."
      );
      return;
    }

    const scheduledDeadline = deadlineLocal
      ? new Date(deadlineLocal).toISOString()
      : undefined;

    const result = onSubmit({
      familyName,
      contactPhone: phoneClean,
      area,
      addressNote,
      familySize: parsedSize,
      packagesNeeded: parsedPackages,
      urgency,
      status,
      scheduledDeadline,
      assignedDriverId: assignedDriverId || null,
      failureReason: status === "Failed" ? failureReason : undefined,
      failureNotes: status === "Failed" ? failureNotes : undefined,
      notes,
    });

    if (!result.ok) {
      setFormError(result.error ?? "Unable to save request.");
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#221E18]/50 backdrop-blur-[2px] p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="request-modal-title"
    >
      <div className="w-full max-w-xl rounded-2xl bg-[#FFFDFA] border border-[#CFC4B0] shadow-2xl my-8 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-dashed border-[#D0C4AE] bg-[#F0EADC]/75">
          <div>
            <p className="tz-kicker">Order Slip · Karachi</p>
            <h2
              id="request-modal-title"
              className="text-base font-extrabold tracking-tight text-[#221E18] mt-0.5"
            >
              {editingRequest
                ? `Edit Request · ${editingRequest.id}`
                : "Add Family Ration Request"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#625A4C] hover:bg-[#E5DCC9] hover:text-[#221E18] transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {formError && (
            <div className="rounded-xl border border-[#E8B7A5] bg-[#FAEAE4] px-3.5 py-2.5 text-sm text-[#A9391C] flex items-start gap-2">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="req-family-name"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
              >
                Family Name *
              </label>
              <input
                id="req-family-name"
                type="text"
                value={familyName}
                onChange={(e) => setFamilyName(e.target.value)}
                placeholder="e.g., Bilal Ahmed Family"
                className="tz-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                required
              />
            </div>

            <div>
              <label
                htmlFor="req-phone"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
              >
                Contact Phone (Demo) *
              </label>
              <input
                id="req-phone"
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="0300-0001234"
                className="tz-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                required
              />
            </div>

            <div>
              <label
                htmlFor="req-area"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
              >
                Karachi Area *
              </label>
              <select
                id="req-area"
                value={area}
                onChange={(e) => setArea(e.target.value as KarachiArea)}
                className="tz-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              >
                {KARACHI_AREAS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="req-family-size"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
              >
                Family Size (members) *
              </label>
              <input
                id="req-family-size"
                type="number"
                min={1}
                max={25}
                value={familySize}
                onChange={(e) => setFamilySize(e.target.value)}
                className="tz-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                required
              />
            </div>

            <div>
              <label
                htmlFor="req-packages"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
              >
                Ration Packages Needed *
              </label>
              <input
                id="req-packages"
                type="number"
                min={1}
                max={20}
                value={packagesNeeded}
                onChange={(e) => setPackagesNeeded(e.target.value)}
                className="tz-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                required
              />
            </div>

            <div>
              <label
                htmlFor="req-urgency"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
              >
                Urgency Level *
              </label>
              <select
                id="req-urgency"
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
                className="tz-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              >
                {URGENCY_OPTIONS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="req-status"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
              >
                Request Status *
              </label>
              <select
                id="req-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as RequestStatus)}
                className="tz-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              {status === "Completed" && (
                <p className="text-[11px] text-[#2F6B46] font-medium mt-1">
                  Will deduct from stock ({remainingStock} remaining).
                </p>
              )}
              {status === "Failed" && (
                <p className="text-[11px] text-[#A9391C] font-medium mt-1">
                  Will NOT deduct inventory.
                </p>
              )}
            </div>

            {status === "Failed" && (
              <>
                <div>
                  <label
                    htmlFor="req-fail-reason"
                    className="block text-[11px] font-bold uppercase tracking-wider text-[#A9391C] mb-1.5"
                  >
                    Failure Reason *
                  </label>
                  <select
                    id="req-fail-reason"
                    value={failureReason}
                    onChange={(e) =>
                      setFailureReason(e.target.value as FailureReason)
                    }
                    className="tz-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  >
                    {FAILURE_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="req-fail-notes"
                    className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
                  >
                    Failure Notes
                  </label>
                  <input
                    id="req-fail-notes"
                    type="text"
                    value={failureNotes}
                    onChange={(e) => setFailureNotes(e.target.value)}
                    placeholder="Optional details"
                    className="tz-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="req-deadline"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
              >
                Scheduled Deadline
              </label>
              <input
                id="req-deadline"
                type="datetime-local"
                value={deadlineLocal}
                onChange={(e) => setDeadlineLocal(e.target.value)}
                className="tz-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="req-driver"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
              >
                Assigned Driver
              </label>
              <select
                id="req-driver"
                value={assignedDriverId}
                onChange={(e) => setAssignedDriverId(e.target.value)}
                className="tz-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              >
                <option value="">Unassigned</option>
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.vehicleType})
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="req-address"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
              >
                Street / Sector Landmark (Demo)
              </label>
              <input
                id="req-address"
                type="text"
                value={addressNote}
                onChange={(e) => setAddressNote(e.target.value)}
                placeholder="e.g., Block 4, Near Community Center"
                className="tz-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="req-notes"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
              >
                Notes
              </label>
              <textarea
                id="req-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional household details or dietary notes"
                className="tz-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-dashed border-[#D0C4AE] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-semibold text-[#625A4C] border border-[#CFC4B0] bg-[#F0EADC] hover:text-[#221E18] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg text-sm font-bold uppercase tracking-wide text-[#FFFDFA] bg-[#C94A29] hover:bg-[#AA3C1F] transition-colors cursor-pointer"
            >
              {editingRequest ? "Save Changes" : "Add Request"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
