"use client";

import React from "react";
import { LucideIcon } from "lucide-react";

interface StatCardProps {
  label: string;
  value: string | number;
  helper?: string;
  icon: LucideIcon;
  tone?: "default" | "terracotta" | "green" | "amber" | "red" | "olive";
  trend?: {
    label: string;
    tone?: "success" | "warning" | "danger" | "terracotta";
  };
}

export function StatCard({
  label,
  value,
  helper,
  icon: Icon,
  tone = "default",
  trend,
}: StatCardProps) {
  const isOlive = tone === "olive";

  const iconStyles = {
    default: "bg-[#F0EADC] text-[#221E18] border-[#D6CBB8]",
    terracotta: "bg-[#FAEAE4] text-[#C94A29] border-[#E8B7A5]",
    green: "bg-[#E6F0E9] text-[#2F6B46] border-[#B6D1BF]",
    amber: "bg-[#FAF0DA] text-[#B37314] border-[#E5CAA0]",
    red: "bg-[#FAEAE4] text-[#A9391C] border-[#E8B7A5]",
    olive: "bg-[#314431] text-[#9FE0B4] border-[#435943]",
  }[tone];

  const accentBar = {
    default: "bg-[#221E18]",
    terracotta: "bg-[#C94A29]",
    green: "bg-[#2F6B46]",
    amber: "bg-[#B37314]",
    red: "bg-[#C94A29]",
    olive: "bg-[#9FE0B4]",
  }[tone];

  const trendStyles = isOlive
    ? {
        success: "bg-[#334A34] text-[#9FE0B4] border-[#49664A]",
        warning: "bg-[#4A3B22] text-[#F5D08A] border-[#66502D]",
        danger: "bg-[#4D2A24] text-[#F3B09F] border-[#6E3B32]",
        terracotta: "bg-[#C94A29] text-[#FFFDFA] border-[#C94A29]",
      }
    : {
        success: "bg-[#E6F0E9] text-[#245638] border-[#B6D1BF]",
        warning: "bg-[#FAF0DA] text-[#8F590B] border-[#E5CAA0]",
        danger: "bg-[#FAEAE4] text-[#A9391C] border-[#E8B7A5]",
        terracotta: "bg-[#FAEAE4] text-[#A9391C] border-[#E8B7A5]",
      };

  return (
    <div
      className={`relative overflow-hidden rounded-2xl p-5 flex flex-col justify-between gap-4 transition-all duration-150 ${
        isOlive
          ? "tz-card-olive"
          : "tz-card hover:border-[#C4B79F]"
      }`}
    >
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 h-[3px] ${accentBar}`}
        aria-hidden="true"
      />
      <div className="flex items-start justify-between gap-3">
        <p
          className={`text-[10px] font-bold uppercase tracking-[0.13em] ${
            isOlive ? "text-[#B5C6B7]" : "text-[#625A4C]"
          }`}
        >
          {label}
        </p>
        <div
          className={`h-8 w-8 rounded-lg border flex items-center justify-center shrink-0 ${iconStyles}`}
        >
          <Icon className="h-4 w-4" strokeWidth={2} />
        </div>
      </div>

      <div>
        <div className="flex items-baseline justify-between gap-2 flex-wrap">
          <div
            className={`text-3xl font-extrabold tabular-nums tracking-tight leading-none ${
              isOlive ? "text-[#F6F1E6]" : "text-[#221E18]"
            }`}
          >
            {value}
          </div>
          {trend && (
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border ${
                trendStyles[trend.tone ?? "terracotta"]
              }`}
            >
              {trend.label}
            </span>
          )}
        </div>
        {helper && (
          <p
            className={`text-xs mt-2.5 pt-2 border-t border-dashed leading-snug ${
              isOlive
                ? "text-[#B5C6B7] border-[#3A4C3A]"
                : "text-[#625A4C] border-[#DDD3C0]"
            }`}
          >
            {helper}
          </p>
        )}
      </div>
    </div>
  );
}
