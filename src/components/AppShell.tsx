"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  Bell,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Info,
  LayoutDashboard,
  Map as MapIcon,
  Menu,
  MessageSquareText,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RotateCcw,
  Route,
  Search,
  SlidersHorizontal,
  Smartphone,
  Truck,
  X,
  XCircle,
} from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import { isDeliveryDelayed } from "@/lib/delivery";
import { BrandLogo } from "@/components/BrandLogo";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/requests", label: "Ration Requests", icon: ClipboardList },
  { href: "/prioritization", label: "Smart Prioritization", icon: SlidersHorizontal },
  { href: "/routes", label: "Route Optimization", icon: Route },
  { href: "/map", label: "Delivery Map", icon: MapIcon },
  { href: "/drivers", label: "Drivers", icon: Truck },
  { href: "/driver", label: "Driver Mobile View", icon: Smartphone },
  { href: "/inventory", label: "Inventory", icon: Package },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/whatsapp", label: "WhatsApp Import", icon: MessageSquareText },
];

const PAGE_META: Record<string, { kicker: string; title: string; subtitle: string }> = {
  "/": {
    kicker: "01 · Operations Counter",
    title: "Welcome back, Relief Manager",
    subtitle: "Smarter Routes, Faster Relief, More Lives Helped.",
  },
  "/requests": {
    kicker: "02 · Intake Ledger",
    title: "Ration Requests",
    subtitle: "Manage family slips, driver assignments, and fulfillment status",
  },
  "/prioritization": {
    kicker: "03 · Fair Scoring",
    title: "Smart Prioritization",
    subtitle: "Transparent rule-based priority scoring for families in need",
  },
  "/routes": {
    kicker: "04 · Dispatch Board",
    title: "Route Optimization",
    subtitle: "Multi-driver route planning with Haversine nearest-neighbor logic",
  },
  "/map": {
    kicker: "05 · Field Atlas",
    title: "Delivery Map",
    subtitle: "Warm cartographic Karachi map with relief hubs and route pins",
  },
  "/drivers": {
    kicker: "06 · Fleet Roster",
    title: "Drivers & Fleet",
    subtitle: "Manage vehicles, capacities, and duplicate-safe assignments",
  },
  "/driver": {
    kicker: "07 · Pocket Terminal",
    title: "Driver Mobile View",
    subtitle: "Mobile-first driver workspace · local state (no live GPS)",
  },
  "/inventory": {
    kicker: "08 · Pantry Stock",
    title: "Inventory",
    subtitle: "Track available, distributed, and remaining ration packages",
  },
  "/analytics": {
    kicker: "09 · Impact Summary",
    title: "Analytics",
    subtitle: "Delivery performance, area demand, and estimated route savings",
  },
  "/whatsapp": {
    kicker: "10 · Message Parser",
    title: "WhatsApp Import",
    subtitle: "Extract incoming requests and inspect records before saving",
  },
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [currentDate, setCurrentDate] = useState("");

  const notifRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLDivElement | null>(null);

  const {
    isHydrated,
    remainingStock,
    inventory,
    requests,
    storageError,
    dismissStorageError,
    resetDemoData,
    toasts,
    dismissToast,
  } = useAppData();

  useEffect(() => {
    setCurrentDate(
      new Date().toLocaleDateString("en-PK", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    );
  }, []);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const pendingCount = useMemo(
    () => requests.filter((r) => r.status === "Pending").length,
    [requests]
  );
  const delayedRequests = useMemo(
    () => requests.filter((r) => r.status !== "Completed" && isDeliveryDelayed(r)),
    [requests]
  );
  const failedRequests = useMemo(
    () => requests.filter((r) => r.status === "Failed"),
    [requests]
  );
  const isLowStock =
    isHydrated && remainingStock <= inventory.lowStockThreshold;

  const alertCount =
    (isLowStock ? 1 : 0) + delayedRequests.length + failedRequests.length;

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { pages: [], reqs: [] };
    return {
      pages: NAV_ITEMS.filter((item) => item.label.toLowerCase().includes(q)),
      reqs: requests
        .filter(
          (r) =>
            r.familyName.toLowerCase().includes(q) ||
            r.id.toLowerCase().includes(q) ||
            r.area.toLowerCase().includes(q) ||
            r.contactPhone.toLowerCase().includes(q)
        )
        .slice(0, 5),
    };
  }, [searchQuery, requests]);

  const meta = PAGE_META[pathname] ?? {
    kicker: "Safar Saathi",
    title: "Safar Saathi",
    subtitle: "Smarter Routes, Faster Relief, More Lives Helped.",
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    setSearchFocused(false);
    router.push(`/requests?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F1E6] text-[#221E18]">
      {/* Subtle Market Awning Accent Strip */}
      <div className="tz-awning sticky top-0 z-[60] w-full" aria-hidden="true" />

      <div className="flex-1 flex relative">
        {/* Mobile Backdrop */}
        {mobileOpen && (
          <button
            type="button"
            aria-label="Close navigation menu"
            className="fixed inset-0 z-40 bg-[#221E18]/45 backdrop-blur-[1px] lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
        )}

        {/* Sidebar (Aged Linen Rail) */}
        <aside
          className={`fixed top-[8px] bottom-0 left-0 z-50 bg-[#ECE5D5] border-r border-[#D2C6B0] flex flex-col transition-all duration-200 lg:translate-x-0 ${
            mobileOpen ? "translate-x-0" : "-translate-x-full"
          } ${collapsed ? "lg:w-[78px] w-[264px]" : "w-[264px]"}`}
        >
          {/* Brand Header */}
          <div
            className={`h-[72px] border-b border-dashed border-[#CBBFA8] flex items-center justify-between gap-2 ${
              collapsed ? "lg:px-2.5 px-5" : "px-5"
            }`}
          >
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="flex items-center min-w-0 flex-1"
              aria-label="Safar Saathi Home"
            >
              <BrandLogo collapsed={collapsed} />
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-[#625A4C] hover:bg-[#E1D8C5] hover:text-[#221E18] cursor-pointer"
              aria-label="Close sidebar"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
            {!collapsed && (
              <p className="px-3 mb-2 tz-kicker text-[#8A806F]">
                Paper Counter · Menu
              </p>
            )}
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : item.href === "/driver"
                  ? pathname === "/driver" || pathname.startsWith("/driver/")
                  : item.href === "/drivers"
                  ? pathname === "/drivers" || pathname.startsWith("/drivers/")
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  title={collapsed ? item.label : undefined}
                  className={`group relative flex items-center ${
                    collapsed
                      ? "lg:justify-center lg:px-2 justify-between px-3"
                      : "justify-between px-3"
                  } gap-2.5 py-2.5 rounded-xl text-[13px] transition-all duration-150 ${
                    active
                      ? "bg-[#253425] text-[#F6F1E6] font-bold shadow-xs"
                      : "text-[#4D4538] font-medium hover:bg-[#E2D9C6] hover:text-[#221E18]"
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`h-[17px] w-[17px] shrink-0 transition-colors ${
                        active
                          ? "text-[#9FE0B4]"
                          : "text-[#7A705F] group-hover:text-[#C94A29]"
                      }`}
                      strokeWidth={active ? 2.2 : 1.8}
                    />
                    <span
                      className={`truncate ${collapsed ? "lg:hidden" : "block"}`}
                    >
                      {item.label}
                    </span>
                  </span>
                  {item.href === "/requests" &&
                    isHydrated &&
                    pendingCount > 0 &&
                    !collapsed && (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                          active
                            ? "bg-[#C94A29] text-[#FFFDFA]"
                            : "bg-[#FAEAE4] text-[#A9391C] border border-[#E8B7A5]"
                        }`}
                      >
                        {pendingCount}
                      </span>
                    )}
                </Link>
              );
            })}
          </nav>

          {/* Bottom Stock Counter + Reset + Collapse */}
          <div className="p-3 border-t border-dashed border-[#CBBFA8] space-y-2">
            {!collapsed ? (
              <Link
                href="/inventory"
                onClick={() => setMobileOpen(false)}
                className={`block rounded-xl border px-3.5 py-3 transition-colors ${
                  isLowStock
                    ? "bg-[#FAEAE4] border-[#E8B7A5] hover:bg-[#F5DFD7]"
                    : "bg-[#FFFDFA] border-[#D6CBB8] hover:border-[#2F6B46]"
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                  <span className="text-[#625A4C]">Pantry Stock</span>
                  {isLowStock ? (
                    <span className="inline-flex items-center gap-1 text-[#A9391C]">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Low
                    </span>
                  ) : (
                    <span className="text-[#2F6B46]">Ready</span>
                  )}
                </div>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="text-xl font-extrabold text-[#221E18] tabular-nums">
                    {isHydrated ? remainingStock : "—"}
                  </span>
                  <span className="text-[11px] text-[#625A4C]">
                    ration packs
                  </span>
                </div>
              </Link>
            ) : (
              <Link
                href="/inventory"
                onClick={() => setMobileOpen(false)}
                title={`Pantry Stock: ${isHydrated ? remainingStock : "—"} packs`}
                className={`hidden lg:flex flex-col items-center justify-center rounded-xl border py-2 px-1 transition-colors ${
                  isLowStock
                    ? "bg-[#FAEAE4] border-[#E8B7A5] text-[#A9391C]"
                    : "bg-[#FFFDFA] border-[#D6CBB8] text-[#2F6B46]"
                }`}
              >
                <Package className="h-4 w-4" />
                <span className="text-[10px] font-extrabold tabular-nums mt-0.5">
                  {isHydrated ? remainingStock : "—"}
                </span>
              </Link>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setResetModalOpen(true)}
                title="Reset Demo Data"
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-[#625A4C] border border-[#CFC4B0] bg-[#FFFDFA] hover:bg-[#F0EADC] hover:text-[#221E18] transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                <span className={collapsed ? "lg:hidden" : "inline"}>
                  Reset Demo
                </span>
              </button>
              <button
                type="button"
                onClick={() => setCollapsed((prev) => !prev)}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                className="hidden lg:inline-flex items-center justify-center p-2 rounded-lg text-[#625A4C] border border-[#CFC4B0] bg-[#FFFDFA] hover:bg-[#F0EADC] hover:text-[#221E18] transition-colors cursor-pointer"
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <div
          className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
            collapsed ? "lg:pl-[78px]" : "lg:pl-[264px]"
          }`}
        >
          {/* Top Header */}
          <header className="sticky top-[8px] z-30 min-h-[72px] bg-[#F6F1E6]/95 backdrop-blur-sm border-b border-dashed border-[#CEC2AC] px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-[#CFC4B0] bg-[#FFFDFA] text-[#221E18] hover:bg-[#F0EADC] cursor-pointer"
                aria-label="Open navigation menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-[#C94A29] text-[#FFFDFA] text-[9px] font-extrabold uppercase tracking-wider">
                    {meta.kicker.split(" · ")[0]}
                  </span>
                  <span className="tz-kicker hidden sm:inline">
                    {meta.kicker.split(" · ")[1] ?? "Safar Saathi"}
                  </span>
                </div>
                <h1 className="text-base sm:text-xl font-extrabold text-[#221E18] truncate tracking-tight leading-snug">
                  {meta.title}
                </h1>
                <p className="text-[11px] text-[#625A4C] truncate hidden sm:block">
                  {meta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Quick Search */}
              <div
                ref={searchRef}
                className="relative hidden md:block w-52 xl:w-64"
              >
                <form onSubmit={handleSearchSubmit}>
                  <Search className="h-3.5 w-3.5 text-[#8A806F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onFocus={() => setSearchFocused(true)}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSearchFocused(true);
                    }}
                    placeholder="Search family, area, page..."
                    aria-label="Quick search"
                    className="tz-input w-full rounded-lg pl-8 pr-3 py-2 text-xs"
                  />
                </form>
                {searchFocused &&
                  searchQuery.trim().length > 0 &&
                  (searchMatches.pages.length > 0 ||
                    searchMatches.reqs.length > 0) && (
                    <div className="absolute right-0 mt-2 w-80 rounded-xl border border-[#CFC4B0] bg-[#FFFDFA] shadow-xl overflow-hidden z-50">
                      {searchMatches.pages.length > 0 && (
                        <div className="p-2 border-b border-dashed border-[#D6CBB8]">
                          <p className="px-2 pb-1 tz-kicker">Screens</p>
                          {searchMatches.pages.map((p) => {
                            const Icon = p.icon;
                            return (
                              <Link
                                key={p.href}
                                href={p.href}
                                onClick={() => {
                                  setSearchFocused(false);
                                  setSearchQuery("");
                                }}
                                className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs font-medium text-[#221E18] hover:bg-[#F0EADC]"
                              >
                                <Icon className="h-3.5 w-3.5 text-[#C94A29]" />
                                {p.label}
                              </Link>
                            );
                          })}
                        </div>
                      )}
                      {searchMatches.reqs.length > 0 && (
                        <div className="p-2">
                          <p className="px-2 pb-1 tz-kicker">Requests</p>
                          {searchMatches.reqs.map((r) => (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => {
                                setSearchFocused(false);
                                setSearchQuery("");
                                router.push(
                                  `/requests?q=${encodeURIComponent(r.id)}`
                                );
                              }}
                              className="w-full text-left flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-xs hover:bg-[#F0EADC] cursor-pointer"
                            >
                              <span className="truncate font-semibold text-[#221E18]">
                                {r.familyName}
                              </span>
                              <span className="text-[10px] text-[#625A4C] shrink-0">
                                {r.area}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
              </div>

              {/* Current Date Chip */}
              {currentDate && (
                <span className="hidden xl:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[11px] font-semibold text-[#4D4538] bg-[#FFFDFA] border border-[#D6CBB8] whitespace-nowrap">
                  <Calendar className="h-3.5 w-3.5 text-[#2F6B46]" />
                  {currentDate}
                </span>
              )}

              {/* Notifications */}
              <div ref={notifRef} className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((prev) => !prev)}
                  aria-label="Open notifications"
                  className="relative p-2.5 rounded-lg border border-[#CFC4B0] bg-[#FFFDFA] text-[#221E18] hover:bg-[#F0EADC] transition-colors cursor-pointer"
                >
                  <Bell className="h-4 w-4" />
                  {isHydrated && alertCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C94A29] text-[10px] font-extrabold text-[#FFFDFA] flex items-center justify-center tabular-nums border border-[#F6F1E6]">
                      {alertCount > 9 ? "9+" : alertCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-[#CFC4B0] bg-[#FFFDFA] shadow-xl overflow-hidden z-50">
                    <div className="px-4 py-3 border-b border-dashed border-[#D6CBB8] bg-[#F0EADC]/60 flex items-center justify-between">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-[#221E18]">
                        Counter Alerts ({alertCount})
                      </p>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-[#625A4C] hover:text-[#221E18] cursor-pointer"
                        aria-label="Close alerts"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-dashed divide-[#DED4C2]">
                      {alertCount === 0 ? (
                        <div className="p-5 text-center text-xs text-[#625A4C]">
                          No delayed deliveries, failed drops, or low-stock
                          alerts.
                        </div>
                      ) : (
                        <>
                          {isLowStock && (
                            <Link
                              href="/inventory"
                              onClick={() => setNotifOpen(false)}
                              className="flex items-start gap-2.5 p-3.5 hover:bg-[#FAF0DA]/60 transition-colors"
                            >
                              <AlertTriangle className="h-4 w-4 text-[#B37314] shrink-0 mt-0.5" />
                              <div className="text-xs">
                                <p className="font-bold text-[#8F590B]">
                                  Low ration stock
                                </p>
                                <p className="text-[#625A4C] mt-0.5">
                                  {remainingStock} packs left (threshold:{" "}
                                  {inventory.lowStockThreshold}).
                                </p>
                              </div>
                            </Link>
                          )}
                          {delayedRequests.slice(0, 4).map((req) => (
                            <Link
                              key={`del-${req.id}`}
                              href="/requests"
                              onClick={() => setNotifOpen(false)}
                              className="flex items-start gap-2.5 p-3.5 hover:bg-[#FAF0DA]/50 transition-colors"
                            >
                              <AlertCircle className="h-4 w-4 text-[#B37314] shrink-0 mt-0.5" />
                              <div className="text-xs min-w-0">
                                <p className="font-bold text-[#221E18] truncate">
                                  Delayed: {req.familyName}
                                </p>
                                <p className="text-[#625A4C] mt-0.5">
                                  {req.area} · {req.status}
                                </p>
                              </div>
                            </Link>
                          ))}
                          {failedRequests.slice(0, 4).map((req) => (
                            <Link
                              key={`fail-${req.id}`}
                              href="/requests"
                              onClick={() => setNotifOpen(false)}
                              className="flex items-start gap-2.5 p-3.5 hover:bg-[#FAEAE4]/60 transition-colors"
                            >
                              <XCircle className="h-4 w-4 text-[#C94A29] shrink-0 mt-0.5" />
                              <div className="text-xs min-w-0">
                                <p className="font-bold text-[#A9391C] truncate">
                                  Failed: {req.familyName}
                                </p>
                                <p className="text-[#625A4C] mt-0.5">
                                  {req.failureReason ?? "Review delivery notes"}
                                </p>
                              </div>
                            </Link>
                          ))}
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Primary CTA */}
              <Link
                href="/requests?new=1"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold uppercase tracking-wide bg-[#C94A29] text-[#FFFDFA] hover:bg-[#AA3C1F] transition-colors whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
                <span className="hidden sm:inline">New Request</span>
              </Link>

              {/* Admin Profile */}
              <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-dashed border-[#CBBFA8]">
                <div className="h-9 w-9 rounded-full bg-[#253425] border border-[#1B261B] flex items-center justify-center text-xs font-extrabold text-[#F6F1E6] shrink-0">
                  RM
                </div>
                <div className="hidden lg:block leading-tight">
                  <p className="text-xs font-bold text-[#221E18]">Admin</p>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#625A4C]">
                    Relief Ops
                  </p>
                </div>
              </div>
            </div>
          </header>

          {/* Storage Error Banner */}
          {storageError && (
            <div className="mx-4 sm:mx-6 lg:mx-8 mt-4 rounded-xl border border-[#E8B7A5] bg-[#FAEAE4] px-4 py-3 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 text-sm text-[#A9391C]">
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                <div>
                  <p className="font-bold">LocalStorage persistence issue</p>
                  <p className="text-xs mt-0.5">{storageError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={dismissStorageError}
                className="text-[#A9391C] hover:text-[#221E18] p-1 cursor-pointer"
                aria-label="Dismiss error"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Main Workspace */}
          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1460px] w-full mx-auto">
            {!isHydrated ? (
              <div
                className="space-y-6 animate-pulse"
                aria-label="Loading Safar Saathi data"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[1, 2, 3, 4].map((idx) => (
                    <div
                      key={idx}
                      className="h-32 rounded-2xl bg-[#FFFDFA] border border-[#DBD1BE] p-5"
                    >
                      <div className="h-3 w-24 bg-[#EAE2D1] rounded mb-5" />
                      <div className="h-8 w-16 bg-[#EAE2D1] rounded" />
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="h-72 rounded-2xl bg-[#FFFDFA] border border-[#DBD1BE]" />
                  <div className="h-72 rounded-2xl bg-[#FFFDFA] border border-[#DBD1BE]" />
                </div>
              </div>
            ) : (
              children
            )}
          </main>

          {/* Editorial Footer Strip */}
          <footer className="bg-[#253425] text-[#D8DFD4] px-4 sm:px-6 lg:px-8 py-3 text-[11px] flex flex-wrap items-center justify-between gap-2 border-t border-[#1B261B]">
            <span className="font-bold uppercase tracking-wider text-[#F6F1E6]">
              Safar Saathi — Smarter Routes, Faster Relief, More Lives Helped.
            </span>
            <div className="flex items-center gap-3 text-[#B5C6B7]">
              <span>Demo data saved locally · Synthetic coordinates</span>
              <span className="hidden sm:inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm bg-[#2F6B46]" />
                <span className="h-2 w-2 rounded-sm bg-[#C94A29]" />
                <span className="h-2 w-2 rounded-sm bg-[#B37314]" />
                <span className="h-2 w-2 rounded-sm bg-[#9FE0B4]" />
              </span>
            </div>
          </footer>
        </div>
      </div>

      {/* Reset Demo Confirmation Modal */}
      {resetModalOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#221E18]/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-dialog-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#FFFDFA] border border-[#CFC4B0] shadow-2xl p-6">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-[#FAF0DA] border border-[#E5CAA0] flex items-center justify-center text-[#B37314] shrink-0">
                <RotateCcw className="h-5 w-5" />
              </div>
              <div>
                <p className="tz-kicker">Confirm Reset</p>
                <h2
                  id="reset-dialog-title"
                  className="text-base font-extrabold text-[#221E18] mt-0.5"
                >
                  Reset demonstration data?
                </h2>
                <p className="text-sm text-[#625A4C] mt-1 leading-relaxed">
                  This clears your current LocalStorage entries and restores the
                  original 14 Karachi demo requests, 3 demo drivers, inventory
                  balance, and default scoring weights.
                </p>
              </div>
            </div>
            <div className="mt-6 pt-4 border-t border-dashed border-[#D6CBB8] flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-[#625A4C] border border-[#CFC4B0] bg-[#F0EADC] hover:text-[#221E18] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setResetModalOpen(false);
                }}
                className="px-4 py-2 rounded-lg text-sm font-bold uppercase tracking-wide text-[#FFFDFA] bg-[#C94A29] hover:bg-[#AA3C1F] cursor-pointer"
              >
                Restore Demo Data
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Stack */}
      <div
        className="fixed bottom-12 right-4 z-[80] flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none"
        aria-live="polite"
      >
        {toasts.map((toast) => {
          const Icon =
            toast.kind === "success"
              ? CheckCircle2
              : toast.kind === "error"
              ? AlertCircle
              : Info;
          const borderStyle =
            toast.kind === "success"
              ? "border-[#B6D1BF]"
              : toast.kind === "error"
              ? "border-[#E8B7A5]"
              : "border-[#CFC4B0]";
          const iconColor =
            toast.kind === "success"
              ? "text-[#2F6B46]"
              : toast.kind === "error"
              ? "text-[#C94A29]"
              : "text-[#253425]";

          return (
            <div
              key={toast.id}
              className={`pointer-events-auto rounded-xl border bg-[#FFFDFA] text-[#221E18] shadow-xl px-4 py-3 flex items-start gap-3 ${borderStyle}`}
            >
              <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${iconColor}`} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold leading-snug">{toast.title}</p>
                {toast.description && (
                  <p className="text-xs text-[#625A4C] mt-0.5">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="text-[#8A806F] hover:text-[#221E18] p-0.5 cursor-pointer"
                aria-label="Close notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
