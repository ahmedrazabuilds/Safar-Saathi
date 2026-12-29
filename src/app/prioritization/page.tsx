"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Info,
  RotateCcw,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import {
  StatusBadge,
  TierBadge,
  UrgencyBadge,
} from "@/components/StatusBadges";

export default function PrioritizationPage() {
  const {
    prioritizedRequests,
    scoringWeights,
    updateScoringWeights,
    resetScoringWeights,
    updateRequestStatus,
    notify,
  } = useAppData();

  const [activeOnly, setActiveOnly] = useState(true);

  const visible = useMemo(() => {
    const filtered = activeOnly
      ? prioritizedRequests.filter((p) => p.request.status !== "Completed")
      : prioritizedRequests;
    return filtered.map((item, idx) => ({
      ...item,
      displayRank: idx + 1,
    }));
  }, [prioritizedRequests, activeOnly]);

  const weightTotal =
    scoringWeights.urgency +
    scoringWeights.familySize +
    scoringWeights.waitingTime;
  const pct = (val: number) =>
    weightTotal > 0 ? Math.round((val / weightTotal) * 100) : 0;

  const handleWeightChange = (
    key: "urgency" | "familySize" | "waitingTime",
    value: number
  ) => {
    updateScoringWeights({
      ...scoringWeights,
      [key]: value,
    });
  };

  const handleQuickComplete = (id: string) => {
    const res = updateRequestStatus(id, "Completed");
    if (!res.ok) {
      notify("error", "Cannot mark completed", res.error);
    }
  };

  return (
    <div className="space-y-5">
      {/* Transparency Notice */}
      <div className="rounded-2xl border border-[#B6D1BF] bg-[#E6F0E9] p-4 flex items-start gap-3">
        <Info className="h-5 w-5 text-[#2F6B46] shrink-0 mt-0.5" />
        <div className="text-sm text-[#1D3E29]">
          <p className="font-extrabold">
            Transparent rule-based scoring — not a black-box ML model
          </p>
          <p className="text-xs text-[#2D563B] mt-1 leading-relaxed">
            Every family receives an explainable score from 0 to 100 computed
            from three auditable factors:{" "}
            <strong className="text-[#A9391C]">Urgency level</strong> (Critical
            1.0, High 0.7, Medium 0.4, Low 0.2),{" "}
            <strong className="text-[#245638]">Family size</strong> (scaled
            linearly up to 10 members), and{" "}
            <strong className="text-[#8F590B]">Waiting time</strong> (scaled
            linearly up to 10 days). Adjust weights below to reflect field
            policy.
          </p>
        </div>
      </div>

      {/* Interactive Weights Panel */}
      <section className="tz-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b border-dashed border-[#D6CBB8]">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-[#253425] text-[#9FE0B4] flex items-center justify-center">
              <SlidersHorizontal className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#221E18]">
                Scoring Weights
              </h2>
              <p className="text-xs text-[#625A4C]">
                Normalized automatically to a 100-point scale
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetScoringWeights}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-[#625A4C] border border-[#CFC4B0] bg-[#F0EADC] hover:text-[#221E18] transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              key: "urgency" as const,
              label: "Urgency Level",
              value: scoringWeights.urgency,
              barColor: "accent-[#C94A29]",
              chipColor: "bg-[#C94A29]",
              textColor: "text-[#A9391C]",
            },
            {
              key: "familySize" as const,
              label: "Family Size",
              value: scoringWeights.familySize,
              barColor: "accent-[#2F6B46]",
              chipColor: "bg-[#2F6B46]",
              textColor: "text-[#245638]",
            },
            {
              key: "waitingTime" as const,
              label: "Waiting Time",
              value: scoringWeights.waitingTime,
              barColor: "accent-[#B37314]",
              chipColor: "bg-[#B37314]",
              textColor: "text-[#8F590B]",
            },
          ].map((factor) => (
            <div
              key={factor.key}
              className="rounded-xl border border-[#DDD3C0] p-4 bg-[#F6F1E6]/75"
            >
              <div className="flex items-center justify-between text-xs font-bold text-[#221E18] mb-3">
                <span className="inline-flex items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 rounded-sm ${factor.chipColor}`}
                  />
                  {factor.label}
                </span>
                <span className={`tabular-nums ${factor.textColor}`}>
                  {pct(factor.value)}% ({factor.value} pts)
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={60}
                step={2}
                value={factor.value}
                onChange={(e) =>
                  handleWeightChange(factor.key, Number(e.target.value))
                }
                aria-label={`${factor.label} weight`}
                className={`w-full cursor-pointer ${factor.barColor}`}
              />
            </div>
          ))}
        </div>

        {weightTotal === 0 && (
          <p className="text-xs font-bold text-[#A9391C] mt-3">
            At least one weight must be above 0 to differentiate family priority
            scores.
          </p>
        )}
      </section>

      {/* Ranked Queue */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-[#221E18]">
              Ranked Priority Queue ({visible.length})
            </h2>
            <p className="text-xs text-[#625A4C]">
              Ties are broken by longest waiting time, then largest family size.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-[#CFC4B0] bg-[#ECE5D5] p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setActiveOnly(true)}
                className={`px-3 py-1.5 rounded-md cursor-pointer transition-colors ${
                  activeOnly
                    ? "bg-[#253425] text-[#F6F1E6]"
                    : "text-[#625A4C] hover:text-[#221E18]"
                }`}
              >
                Active Only
              </button>
              <button
                type="button"
                onClick={() => setActiveOnly(false)}
                className={`px-3 py-1.5 rounded-md cursor-pointer transition-colors ${
                  !activeOnly
                    ? "bg-[#253425] text-[#F6F1E6]"
                    : "text-[#625A4C] hover:text-[#221E18]"
                }`}
              >
                All Requests
              </button>
            </div>
            <Link
              href="/routes"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold uppercase tracking-wide bg-[#C94A29] text-[#FFFDFA] hover:bg-[#AA3C1F] transition-colors"
            >
              Plan Route
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="tz-card rounded-2xl p-10 text-center text-sm text-[#625A4C]">
            No active requests to prioritize. Switch to &ldquo;All
            Requests&rdquo; or add a new ration request.
          </div>
        ) : (
          <div className="space-y-3">
            {visible.map(({ request, breakdown, displayRank }) => (
              <div
                key={request.id}
                className="tz-card rounded-2xl p-4 sm:p-5 hover:border-[#C4B79F] transition-colors"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="h-10 w-10 rounded-xl bg-[#253425] text-[#F6F1E6] flex items-center justify-center text-sm font-extrabold shrink-0 tabular-nums">
                      #{displayRank}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-extrabold text-[#221E18]">
                          {request.familyName}
                        </h3>
                        <TierBadge
                          tier={breakdown.tier}
                          score={breakdown.totalScore}
                        />
                        <UrgencyBadge urgency={request.urgency} />
                        <StatusBadge status={request.status} />
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#625A4C]">
                        <span className="font-semibold text-[#4D4538]">
                          {request.id} · {request.area}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5 text-[#8A806F]" />
                          {request.familySize} members ({request.packagesNeeded}{" "}
                          pack{request.packagesNeeded === 1 ? "" : "s"})
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-[#8A806F]" />
                          {breakdown.daysWaiting} day
                          {breakdown.daysWaiting === 1 ? "" : "s"} waiting
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-[#625A4C] leading-relaxed">
                        {breakdown.explanation}
                      </p>
                    </div>
                  </div>

                  {/* Score Breakdown Bar */}
                  <div className="lg:w-72 shrink-0 space-y-2 rounded-xl bg-[#F0EADC]/70 border border-[#DDD3C0] p-3.5">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-[#625A4C]">Score Breakdown</span>
                      <span className="text-[#221E18] tabular-nums">
                        {breakdown.totalScore} / 100
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[#DFD5C2] overflow-hidden flex">
                      <div
                        className="bg-[#C94A29] h-full"
                        style={{
                          width: `${Math.min(100, breakdown.urgencyPoints)}%`,
                        }}
                        title={`Urgency: ${breakdown.urgencyPoints} pts`}
                      />
                      <div
                        className="bg-[#2F6B46] h-full"
                        style={{
                          width: `${Math.min(100, breakdown.familySizePoints)}%`,
                        }}
                        title={`Family Size: ${breakdown.familySizePoints} pts`}
                      />
                      <div
                        className="bg-[#B37314] h-full"
                        style={{
                          width: `${Math.min(100, breakdown.waitingPoints)}%`,
                        }}
                        title={`Waiting Time: ${breakdown.waitingPoints} pts`}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
                      <span className="text-[#A9391C]">
                        Urgency: {breakdown.urgencyPoints}
                      </span>
                      <span className="text-[#245638]">
                        Size: {breakdown.familySizePoints}
                      </span>
                      <span className="text-[#8F590B]">
                        Wait: {breakdown.waitingPoints}
                      </span>
                    </div>

                    {request.status !== "Completed" && (
                      <div className="pt-1 border-t border-dashed border-[#D0C4AE] flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleQuickComplete(request.id)}
                          className="text-xs font-bold text-[#2F6B46] hover:text-[#245638] hover:underline cursor-pointer"
                        >
                          Mark Delivered →
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
