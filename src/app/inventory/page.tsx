"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Boxes,
  PackageCheck,
  PackagePlus,
  ShieldAlert,
} from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import { StatCard } from "@/components/StatCard";
import { formatDateTime } from "@/lib/format";

export default function InventoryPage() {
  const {
    requests,
    inventory,
    remainingStock,
    transactions,
    restockInventory,
    adjustInventory,
    updateLowStockThreshold,
  } = useAppData();

  const [restockQty, setRestockQty] = useState("10");
  const [restockNote, setRestockNote] = useState("");
  const [restockError, setRestockError] = useState<string | null>(null);

  const [adjustDelta, setAdjustDelta] = useState("-2");
  const [adjustNote, setAdjustNote] = useState("");
  const [adjustError, setAdjustError] = useState<string | null>(null);

  const [thresholdInput, setThresholdInput] = useState(
    String(inventory.lowStockThreshold)
  );
  const [thresholdError, setThresholdError] = useState<string | null>(null);

  useEffect(() => {
    setThresholdInput(String(inventory.lowStockThreshold));
    setThresholdError(null);
  }, [inventory.lowStockThreshold]);

  const pendingDemand = useMemo(
    () =>
      requests
        .filter((r) => r.status !== "Completed")
        .reduce((sum, r) => sum + r.packagesNeeded, 0),
    [requests]
  );

  const coveragePct =
    pendingDemand > 0
      ? Math.min(100, Math.round((remainingStock / pendingDemand) * 100))
      : 100;

  const isLowStock = remainingStock <= inventory.lowStockThreshold;
  const hasShortage = remainingStock < pendingDemand;

  const handleRestock = (e: React.FormEvent) => {
    e.preventDefault();
    setRestockError(null);
    const parsed = Number(restockQty);
    const res = restockInventory(parsed, restockNote);
    if (!res.ok) {
      setRestockError(res.error ?? "Unable to restock inventory.");
      return;
    }
    setRestockNote("");
  };

  const handleAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    setAdjustError(null);
    if (adjustNote.trim().length < 3) {
      setAdjustError("Please provide a short reason for this stock adjustment.");
      return;
    }
    const parsed = Number(adjustDelta);
    const res = adjustInventory(parsed, adjustNote);
    if (!res.ok) {
      setAdjustError(res.error ?? "Unable to adjust inventory.");
      return;
    }
    setAdjustNote("");
  };

  const handleThresholdSave = (e: React.FormEvent) => {
    e.preventDefault();
    setThresholdError(null);
    if (thresholdInput.trim() === "") {
      setThresholdError("Please enter a valid whole number (0 or greater).");
      return;
    }
    const parsed = Number(thresholdInput);
    const res = updateLowStockThreshold(parsed);
    if (!res.ok) {
      setThresholdError(res.error ?? "Unable to update threshold.");
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Available (Total Received)"
          value={inventory.totalReceived}
          helper="Cumulative ration packs received"
          icon={Boxes}
          tone="olive"
        />
        <StatCard
          label="Distributed Stock"
          value={inventory.distributed}
          helper="Auto-updated on completed deliveries"
          icon={PackageCheck}
          tone="green"
        />
        <StatCard
          label="Remaining Stock"
          value={remainingStock}
          helper={`Low-stock alert at ≤ ${inventory.lowStockThreshold} packs`}
          icon={PackagePlus}
          tone={isLowStock ? "terracotta" : "default"}
        />
        <StatCard
          label="Pending Demand"
          value={pendingDemand}
          helper={
            hasShortage
              ? `Shortfall of ${pendingDemand - remainingStock} pack(s)`
              : `${coveragePct}% of active demand covered`
          }
          icon={ShieldAlert}
          tone={hasShortage ? "amber" : "default"}
        />
      </section>

      {/* Low Stock / Shortage Alert */}
      {(isLowStock || hasShortage) && (
        <div className="rounded-2xl border border-[#E5CAA0] bg-[#FAF0DA] px-4 py-3.5 flex items-start gap-3 text-sm text-[#8F590B]">
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-[#B37314]" />
          <div>
            <p className="font-extrabold">
              {hasShortage
                ? "Inventory shortfall against active ration demand"
                : "Inventory is below the low-stock warning threshold"}
            </p>
            <p className="text-xs text-[#6B4A16] mt-0.5 leading-relaxed">
              Remaining stock is <strong>{remainingStock}</strong> package(s)
              and active pending/in-transit requests require{" "}
              <strong>{pendingDemand}</strong> package(s). Negative inventory is
              automatically blocked when completing deliveries.
            </p>
          </div>
        </div>
      )}

      {/* Forms Row */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Restock Form */}
        <form
          onSubmit={handleRestock}
          className="tz-card rounded-2xl p-5 space-y-3.5 flex flex-col justify-between"
        >
          <div className="space-y-3.5">
            <div className="pb-2.5 border-b border-dashed border-[#D6CBB8]">
              <h2 className="text-sm font-extrabold text-[#221E18]">
                Add / Restock Packages
              </h2>
              <p className="text-xs text-[#625A4C] mt-0.5">
                Log incoming donations or warehouse supply batches.
              </p>
            </div>
            {restockError && (
              <div className="rounded-xl border border-[#E8B7A5] bg-[#FAEAE4] px-3 py-2 text-xs text-[#A9391C] flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {restockError}
              </div>
            )}
            <div>
              <label
                htmlFor="restock-qty"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
              >
                Packages to Add *
              </label>
              <input
                id="restock-qty"
                type="number"
                min={1}
                step={1}
                value={restockQty}
                onChange={(e) => setRestockQty(e.target.value)}
                className="tz-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                required
              />
            </div>
            <div>
              <label
                htmlFor="restock-note"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
              >
                Donor / Batch Note
              </label>
              <input
                id="restock-note"
                type="text"
                value={restockNote}
                onChange={(e) => setRestockNote(e.target.value)}
                placeholder="e.g., Community drive batch #4"
                className="tz-input w-full rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-[#2F6B46] px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-[#FFFDFA] hover:bg-[#245638] transition-colors cursor-pointer"
          >
            + Add to Stock
          </button>
        </form>

        {/* Adjustment Form */}
        <form
          onSubmit={handleAdjust}
          className="tz-card rounded-2xl p-5 space-y-3.5 flex flex-col justify-between"
        >
          <div className="space-y-3.5">
            <div className="pb-2.5 border-b border-dashed border-[#D6CBB8]">
              <h2 className="text-sm font-extrabold text-[#221E18]">
                Stock Reconciliation
              </h2>
              <p className="text-xs text-[#625A4C] mt-0.5">
                Adjust for damaged or counted stock. Negative balances are
                blocked.
              </p>
            </div>
            {adjustError && (
              <div className="rounded-xl border border-[#E8B7A5] bg-[#FAEAE4] px-3 py-2 text-xs text-[#A9391C] flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {adjustError}
              </div>
            )}
            <div>
              <label
                htmlFor="adjust-delta"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
              >
                Adjustment (+ or -) *
              </label>
              <input
                id="adjust-delta"
                type="number"
                step={1}
                value={adjustDelta}
                onChange={(e) => setAdjustDelta(e.target.value)}
                className="tz-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                required
              />
            </div>
            <div>
              <label
                htmlFor="adjust-note"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
              >
                Reason *
              </label>
              <input
                id="adjust-note"
                type="text"
                value={adjustNote}
                onChange={(e) => setAdjustNote(e.target.value)}
                placeholder="e.g., Damaged packaging during transit"
                className="tz-input w-full rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full rounded-lg border border-[#CFC4B0] bg-[#F0EADC] px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-[#221E18] hover:bg-[#E5DCC9] transition-colors cursor-pointer"
          >
            Apply Adjustment
          </button>
        </form>

        {/* Alert Threshold + Progress */}
        <form
          onSubmit={handleThresholdSave}
          className="tz-card rounded-2xl p-5 flex flex-col justify-between gap-4"
        >
          <div className="space-y-3.5">
            <div className="pb-2.5 border-b border-dashed border-[#D6CBB8]">
              <h2 className="text-sm font-extrabold text-[#221E18]">
                Demand Coverage &amp; Alerts
              </h2>
              <p className="text-xs text-[#625A4C] mt-0.5">
                Monitor whether stock can cover active pending requests.
              </p>
            </div>
            <div className="rounded-xl bg-[#F0EADC] border border-[#DDD3C0] p-3.5">
              <div className="flex justify-between text-xs font-bold mb-2">
                <span className="text-[#625A4C]">Coverage ratio</span>
                <span
                  className={`tabular-nums ${
                    hasShortage ? "text-[#C94A29]" : "text-[#2F6B46]"
                  }`}
                >
                  {coveragePct}%
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#DFD5C2] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    hasShortage ? "bg-[#C94A29]" : "bg-[#2F6B46]"
                  }`}
                  style={{ width: `${coveragePct}%` }}
                />
              </div>
            </div>
            <div>
              <label
                htmlFor="threshold-input"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#625A4C] mb-1.5"
              >
                Low-Stock Threshold (packs)
              </label>
              <input
                id="threshold-input"
                type="number"
                min={0}
                step={1}
                value={thresholdInput}
                onChange={(e) => setThresholdInput(e.target.value)}
                className="tz-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                required
              />
              {thresholdError && (
                <p className="text-xs font-semibold text-[#A9391C] mt-1.5">
                  {thresholdError}
                </p>
              )}
            </div>
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-[#C94A29] px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-[#FFFDFA] hover:bg-[#AA3C1F] transition-colors cursor-pointer"
          >
            Update Threshold
          </button>
        </form>
      </section>

      {/* Ledger Table */}
      <section className="tz-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-dashed border-[#D6CBB8] bg-[#F0EADC]/50">
          <h2 className="text-sm font-extrabold text-[#221E18]">
            Inventory Transaction Ledger ({transactions.length})
          </h2>
          <p className="text-xs text-[#625A4C] mt-0.5">
            Every restock, completed delivery deduction, reversal, and manual
            adjustment is recorded here.
          </p>
        </div>

        <div className="overflow-x-auto">
          {transactions.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#625A4C]">
              No inventory movements logged yet.
            </div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F0EADC] border-b border-[#DBD1BE] text-[10px] font-bold text-[#625A4C] uppercase tracking-[0.12em]">
                <tr>
                  <th className="px-5 py-3">Date &amp; Time</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Note</th>
                  <th className="px-4 py-3 text-right">Change</th>
                  <th className="px-5 py-3 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dashed divide-[#DFD5C2]">
                {transactions.map((txn) => {
                  const isPos = txn.amount > 0;
                  return (
                    <tr
                      key={txn.id}
                      className="hover:bg-[#F6F1E6]/80 transition-colors"
                    >
                      <td className="px-5 py-3.5 text-xs text-[#625A4C] whitespace-nowrap">
                        <div className="font-bold text-[#221E18]">{txn.id}</div>
                        {formatDateTime(txn.timestamp)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold capitalize border ${
                            isPos
                              ? "bg-[#E6F0E9] text-[#245638] border-[#B6D1BF]"
                              : "bg-[#FAEAE4] text-[#A9391C] border-[#E8B7A5]"
                          }`}
                        >
                          {isPos ? (
                            <ArrowUpCircle className="h-3.5 w-3.5" />
                          ) : (
                            <ArrowDownCircle className="h-3.5 w-3.5" />
                          )}
                          {txn.type}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-[#221E18]">
                        {txn.note}
                        {txn.relatedRequestId && (
                          <span className="ml-1.5 text-xs text-[#625A4C]">
                            ({txn.relatedRequestId})
                          </span>
                        )}
                      </td>
                      <td
                        className={`px-4 py-3.5 text-right font-extrabold tabular-nums whitespace-nowrap ${
                          isPos ? "text-[#2F6B46]" : "text-[#C94A29]"
                        }`}
                      >
                        {isPos ? `+${txn.amount}` : txn.amount}
                      </td>
                      <td className="px-5 py-3.5 text-right font-extrabold tabular-nums text-[#221E18]">
                        {txn.resultingStock}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
