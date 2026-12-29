"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  LoaderCircle,
  MessageSquareText,
  Plus,
  Trash2,
} from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import { KARACHI_AREAS } from "@/lib/karachi-data";
import type { KarachiArea } from "@/lib/types";

interface IntakeRecord {
  recipientName: string | null;
  phoneNumber: string | null;
  deliveryAddress: string | null;
  area: KarachiArea | null;
  rationDetails: string | null;
  quantity: number | null;
  deadline: string | null;
}

const emptyRecord = (): IntakeRecord => ({
  recipientName: "",
  phoneNumber: "",
  deliveryAddress: "",
  area: null,
  rationDetails: "",
  quantity: null,
  deadline: null,
});
const clean = (value: string | null | undefined) =>
  (value ?? "").trim().toLocaleLowerCase().replace(/\s+/g, " ");

export default function WhatsAppIntakePage() {
  const { requests, addRequests } = useAppData();
  const [messages, setMessages] = useState("");
  const [records, setRecords] = useState<IntakeRecord[]>([]);
  const [error, setError] = useState("");
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);

  const duplicateFlags = useMemo(
    () =>
      records.map((record, index) => {
        const phone = clean(record.phoneNumber).replace(/\D/g, "");
        const name = clean(record.recipientName);
        const address = clean(record.deliveryAddress);
        const existing = requests.some((request) => {
          const existingPhone = clean(request.contactPhone).replace(/\D/g, "");
          return (
            (phone && existingPhone && phone === existingPhone) ||
            (name &&
              address &&
              name === clean(request.familyName) &&
              address === clean(request.addressNote))
          );
        });
        const earlierDuplicate = records.slice(0, index).some((prior) => {
          const priorPhone = clean(prior.phoneNumber).replace(/\D/g, "");
          return (
            (phone && priorPhone && phone === priorPhone) ||
            (name &&
              address &&
              name === clean(prior.recipientName) &&
              address === clean(prior.deliveryAddress))
          );
        });
        return existing || earlierDuplicate;
      }),
    [records, requests]
  );

  const updateRecord = (index: number, patch: Partial<IntakeRecord>) => {
    setRecords((current) =>
      current.map((record, i) =>
        i === index ? { ...record, ...patch } : record
      )
    );
  };

  const parseMessages = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!messages.trim() || parsing) return;
    setParsing(true);
    setError("");
    setRecords([]);
    try {
      const response = await fetch("/api/parse-whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof result === "object" &&
          result !== null &&
          "error" in result &&
          typeof result.error === "string"
            ? result.error
            : "Unable to parse messages.";
        throw new Error(message);
      }
      if (
        typeof result !== "object" ||
        result === null ||
        !("records" in result) ||
        !Array.isArray(result.records)
      )
        throw new Error("The parser returned an invalid response.");
      setRecords(result.records as IntakeRecord[]);
      if (!result.records.length)
        setError(
          "No delivery requests were found. You can add a record manually below."
        );
    } catch (parseError) {
      setError(
        parseError instanceof Error
          ? parseError.message
          : "Parsing failed. Please try again."
      );
    } finally {
      setParsing(false);
    }
  };

  const approveRecords = () => {
    if (saving) return;
    setError("");
    const invalidIndex = records.findIndex(
      (record, index) =>
        !record.recipientName?.trim() ||
        !record.deliveryAddress?.trim() ||
        !record.area ||
        !record.quantity ||
        record.quantity < 1 ||
        duplicateFlags[index] ||
        (record.deadline?.trim() && Number.isNaN(Date.parse(record.deadline)))
    );
    if (invalidIndex !== -1) {
      setError(
        "Complete the name, address, Karachi area and positive quantity, correct invalid deadlines, and remove duplicate records before saving."
      );
      return;
    }
    setSaving(true);
    const result = addRequests(
      records.map((record) => ({
        familyName: record.recipientName!.trim(),
        contactPhone: record.phoneNumber?.trim() ?? "",
        addressNote: record.deliveryAddress!.trim(),
        area: record.area!,
        familySize: 1,
        packagesNeeded: record.quantity!,
        urgency: "Medium",
        status: "Pending",
        scheduledDeadline: record.deadline?.trim()
          ? new Date(record.deadline.trim()).toISOString()
          : undefined,
        notes: record.rationDetails?.trim()
          ? `WhatsApp intake: ${record.rationDetails.trim()}`
          : "WhatsApp intake",
        isDemoData: false,
      }))
    );
    if (!result.ok) {
      setError(result.error ?? "Unable to save requests.");
    } else {
      setRecords([]);
    }
    setSaving(false);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <section className="tz-card rounded-2xl p-5 sm:p-6">
        <div className="mb-4 pb-4 border-b border-dashed border-[#D6CBB8] flex items-start gap-3">
          <span className="rounded-xl bg-[#253425] p-2.5 text-[#9FE0B4]">
            <MessageSquareText className="h-5 w-5" />
          </span>
          <div>
            <p className="tz-kicker">Message Extraction</p>
            <h2 className="text-base font-extrabold text-[#221E18] mt-0.5">
              Paste WhatsApp messages
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#625A4C]">
              English, Urdu, and Roman Urdu are supported. Parsing runs through
              the secure server-side API route only when you press the button.
            </p>
          </div>
        </div>
        <form onSubmit={parseMessages} className="space-y-4">
          <label className="sr-only" htmlFor="whatsapp-messages">
            Raw WhatsApp messages
          </label>
          <textarea
            id="whatsapp-messages"
            value={messages}
            onChange={(event) => setMessages(event.target.value)}
            maxLength={20000}
            rows={8}
            placeholder="Paste raw WhatsApp messages here… e.g. 'Assalam o Alaikum, Rashid family needs 2 ration bags in Korangi Block 3, phone 0300-1234567'"
            className="tz-input w-full resize-y rounded-xl p-4 text-sm leading-relaxed"
          />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs text-[#625A4C]">
              Missing details remain blank for manager correction. No request is
              created by parsing.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setRecords((current) => [...current, emptyRecord()])
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#CFC4B0] bg-[#F0EADC] px-3.5 py-2.5 text-xs font-bold text-[#221E18] hover:bg-[#E5DCC9] transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Manually
              </button>
              <button
                disabled={parsing || !messages.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#C94A29] px-5 py-2.5 text-xs sm:text-sm font-bold uppercase tracking-wide text-[#FFFDFA] hover:bg-[#AA3C1F] transition-colors disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
              >
                {parsing ? (
                  <>
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                    Parsing…
                  </>
                ) : (
                  "Parse messages"
                )}
              </button>
            </div>
          </div>
        </form>
      </section>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#E5CAA0] bg-[#FAF0DA] p-3.5 text-sm text-[#8F590B]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {records.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-extrabold text-[#221E18]">
                Review extracted slips ({records.length})
              </h2>
              <p className="text-xs text-[#625A4C]">
                Edit or remove records, then approve and save. Duplicate matches
                are blocked automatically.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setRecords((current) => [...current, emptyRecord()])
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#CFC4B0] bg-[#FFFDFA] px-3.5 py-2 text-xs font-bold text-[#221E18] hover:bg-[#F0EADC] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add record
            </button>
          </div>
          {records.map((record, index) => (
            <article
              key={index}
              className={`tz-card rounded-2xl p-4 sm:p-5 ${
                duplicateFlags[index] ? "border-[#C94A29]" : ""
              }`}
            >
              <div className="mb-3.5 pb-2.5 border-b border-dashed border-[#D6CBB8] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-extrabold text-[#221E18]">
                    Request Slip #{index + 1}
                  </h3>
                  {duplicateFlags[index] && (
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border border-[#E8B7A5] bg-[#FAEAE4] text-[#A9391C]">
                      Possible duplicate
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  aria-label={`Remove request ${index + 1}`}
                  onClick={() =>
                    setRecords((current) =>
                      current.filter((_, i) => i !== index)
                    )
                  }
                  className="rounded-lg p-1.5 text-[#625A4C] hover:bg-[#FAEAE4] hover:text-[#A9391C] transition-colors cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#625A4C]">
                  Recipient name
                  <input
                    value={record.recipientName ?? ""}
                    onChange={(e) =>
                      updateRecord(index, { recipientName: e.target.value })
                    }
                    className="tz-input mt-1.5 w-full rounded-lg px-3 py-2 text-sm normal-case tracking-normal font-normal"
                  />
                </label>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#625A4C]">
                  Phone number
                  <input
                    value={record.phoneNumber ?? ""}
                    onChange={(e) =>
                      updateRecord(index, { phoneNumber: e.target.value })
                    }
                    className="tz-input mt-1.5 w-full rounded-lg px-3 py-2 text-sm normal-case tracking-normal font-normal"
                  />
                </label>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#625A4C] sm:col-span-2">
                  Delivery address
                  <textarea
                    rows={2}
                    value={record.deliveryAddress ?? ""}
                    onChange={(e) =>
                      updateRecord(index, { deliveryAddress: e.target.value })
                    }
                    className="tz-input mt-1.5 w-full rounded-lg px-3 py-2 text-sm normal-case tracking-normal font-normal"
                  />
                </label>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#625A4C]">
                  Karachi area
                  <select
                    value={record.area ?? ""}
                    onChange={(e) =>
                      updateRecord(index, {
                        area: (e.target.value || null) as KarachiArea | null,
                      })
                    }
                    className="tz-input mt-1.5 w-full rounded-lg px-3 py-2 text-sm normal-case tracking-normal font-normal"
                  >
                    <option value="">Select area</option>
                    {KARACHI_AREAS.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#625A4C]">
                  Package quantity
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={record.quantity ?? ""}
                    onChange={(e) =>
                      updateRecord(index, {
                        quantity: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="tz-input mt-1.5 w-full rounded-lg px-3 py-2 text-sm normal-case tracking-normal font-normal"
                  />
                </label>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#625A4C]">
                  Ration details
                  <input
                    value={record.rationDetails ?? ""}
                    onChange={(e) =>
                      updateRecord(index, { rationDetails: e.target.value })
                    }
                    className="tz-input mt-1.5 w-full rounded-lg px-3 py-2 text-sm normal-case tracking-normal font-normal"
                  />
                </label>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#625A4C]">
                  Deadline (if stated)
                  <input
                    value={record.deadline ?? ""}
                    onChange={(e) =>
                      updateRecord(index, { deadline: e.target.value })
                    }
                    placeholder="As stated in message"
                    className="tz-input mt-1.5 w-full rounded-lg px-3 py-2 text-sm normal-case tracking-normal font-normal"
                  />
                </label>
              </div>
            </article>
          ))}
          <div className="flex justify-end">
            <button
              type="button"
              disabled={
                saving || records.length === 0 || duplicateFlags.some(Boolean)
              }
              onClick={approveRecords}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2F6B46] px-5 py-2.5 text-sm font-bold uppercase tracking-wide text-[#FFFDFA] hover:bg-[#245638] transition-colors disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
            >
              <Check className="h-4 w-4" strokeWidth={2.5} />
              {saving ? "Saving…" : "Approve and save requests"}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
