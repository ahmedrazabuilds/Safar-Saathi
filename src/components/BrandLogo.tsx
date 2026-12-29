"use client";

import React, { useState } from "react";

interface BrandLogoProps {
  collapsed?: boolean;
}

/**
 * Renders the official Safar Saathi logo from public/images/safar-saathi-logo.webp
 * without cropping, stretching, or distorting its aspect ratio.
 * Falls back cleanly to editorial wordmark text if the image asset is not present.
 */
export function BrandLogo({ collapsed = false }: BrandLogoProps) {
  const [imgError, setImgError] = useState(false);

  if (collapsed) {
    return (
      <div className="flex items-center justify-center w-full">
        {!imgError ? (
          <img
            src="/images/safar-saathi-logo.webp"
            alt="Safar Saathi"
            onError={() => setImgError(true)}
            className="h-9 w-9 object-contain"
          />
        ) : (
          <span
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#253425] bg-[#253425] text-xs font-extrabold tracking-tight text-[#F6F1E6]"
            title="Safar Saathi (Place official logo at public/images/safar-saathi-logo.webp)"
          >
            SS
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      {!imgError ? (
        <img
          src="/images/safar-saathi-logo.webp"
          alt="Safar Saathi"
          onError={() => setImgError(true)}
          className="h-10 w-auto max-w-[190px] object-contain shrink-0"
        />
      ) : (
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#253425] text-[#F6F1E6] text-[11px] font-extrabold tracking-tight shrink-0">
            SS
          </span>
          <div className="min-w-0 leading-tight">
            <div className="text-[14px] font-extrabold tracking-tight uppercase text-[#221E18] truncate">
              Safar Saathi
            </div>
            <div className="text-[9.5px] font-bold uppercase tracking-[0.13em] text-[#C94A29] truncate mt-0.5">
              Ration Relief Desk
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
