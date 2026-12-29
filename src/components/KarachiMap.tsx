"use client";

import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { AlertTriangle } from "lucide-react";
import { KARACHI_CENTER } from "@/lib/karachi-data";
import { DepotLocation, Driver, RationRequest, RouteStop } from "@/lib/types";

export interface DriverMapLayer {
  driver: Driver;
  depot: DepotLocation;
  stops: RouteStop[];
  returnToDepot: boolean;
}

interface KarachiMapProps {
  depot: DepotLocation;
  allRequests: RationRequest[];
  optimizedStops: RouteStop[];
  originalStops: RouteStop[];
  driverLayers?: DriverMapLayer[];
  showOriginalLine: boolean;
  showAllPins: boolean;
  returnToDepot: boolean;
  focusedRequestId: string | null;
  scoreMap: Map<string, number>;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function createHubIcon() {
  return L.divIcon({
    className: "",
    html: `<div style="width:36px;height:36px;border-radius:9px;background:#253425;color:#F6F1E6;border:2px solid #FFFDFA;box-shadow:0 3px 10px rgba(34,30,24,.32);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:10px;letter-spacing:.05em;">HUB</div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
  });
}

function createStopIcon(
  order: number,
  status: RationRequest["status"],
  color = "#2F6B46"
) {
  const bg = status === "Failed" ? "#C94A29" : color;
  const opacity = status === "Completed" ? "0.88" : "1";
  const ring = status === "Completed" ? "#9FE0B4" : "#FFFDFA";
  return L.divIcon({
    className: "",
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:${bg};opacity:${opacity};color:#FFFDFA;border:2.5px solid ${ring};box-shadow:0 2px 8px rgba(34,30,24,.28);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;">${order}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

function createRequestDotIcon(status: RationRequest["status"]) {
  const bg =
    status === "Completed"
      ? "#2F6B46"
      : status === "In Transit"
      ? "#485B4C"
      : status === "Failed"
      ? "#C94A29"
      : "#B37314";
  return L.divIcon({
    className: "",
    html: `<div style="width:15px;height:15px;border-radius:9999px;background:${bg};border:2.5px solid #FFFDFA;box-shadow:0 2px 6px rgba(34,30,24,.28);"></div>`,
    iconSize: [15, 15],
    iconAnchor: [7.5, 7.5],
    popupAnchor: [0, -10],
  });
}

export default function KarachiMap({
  depot,
  allRequests,
  optimizedStops,
  originalStops,
  driverLayers,
  showOriginalLine,
  showAllPins,
  returnToDepot,
  focusedRequestId,
  scoreMap,
}: KarachiMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const markerMapRef = useRef<Map<string, L.Marker>>(new Map());
  const tileErrorsRef = useRef(0);
  const [tileOffline, setTileOffline] = useState(false);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [KARACHI_CENTER.lat, KARACHI_CENTER.lng],
      zoom: 11,
      zoomControl: true,
    });

    const tiles = L.tileLayer(
      "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 18,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }
    );

    tiles.on("tileerror", () => {
      tileErrorsRef.current += 1;
      if (tileErrorsRef.current >= 3) {
        setTileOffline(true);
      }
    });

    tiles.on("tileload", () => {
      setTileOffline(false);
    });

    tiles.addTo(map);
    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Re-render markers and route polylines whenever inputs change
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    markerMapRef.current.clear();

    const boundsPoints: L.LatLngExpression[] = [];
    const routedIds = new Set<string>();
    const renderedHubIds = new Set<string>();

    const addHubMarker = (hub: DepotLocation) => {
      if (renderedHubIds.has(hub.id)) return;
      renderedHubIds.add(hub.id);
      const marker = L.marker([hub.lat, hub.lng], {
        icon: createHubIcon(),
        zIndexOffset: 500,
      }).bindPopup(
        `<div style="min-width:195px;font-family:inherit;color:#221E18;">
          <div style="font-size:10px;font-weight:800;text-transform:uppercase;color:#2F6B46;letter-spacing:.08em;">Relief Hub</div>
          <div style="font-size:13px;font-weight:800;color:#221E18;margin-top:2px;">${escapeHtml(
            hub.name
          )}</div>
          <div style="font-size:12px;color:#625A4C;margin-top:2px;">${escapeHtml(
            hub.address
          )}</div>
          <div style="font-size:10px;color:#8A806F;margin-top:6px;">Demo coordinates: ${hub.lat.toFixed(
            4
          )}, ${hub.lng.toFixed(4)}</div>
        </div>`
      );
      marker.addTo(group);
      boundsPoints.push([hub.lat, hub.lng]);
    };

    if (driverLayers && driverLayers.length > 0) {
      driverLayers.forEach(({ driver, depot: hub, stops, returnToDepot: ret }) => {
        if (stops.length === 0) return;
        addHubMarker(hub);

        const coords: L.LatLngExpression[] = [
          [hub.lat, hub.lng],
          ...stops.map((s) => [s.lat, s.lng] as L.LatLngExpression),
        ];
        if (ret) coords.push([hub.lat, hub.lng]);

        L.polyline(coords, {
          color: driver.color,
          weight: 4,
          opacity: 0.9,
        }).addTo(group);

        stops.forEach((stop) => {
          routedIds.add(stop.requestId);
          const marker = L.marker([stop.lat, stop.lng], {
            icon: createStopIcon(stop.order, stop.status, driver.color),
            zIndexOffset: 300 - stop.order,
          }).bindPopup(
            `<div style="min-width:215px;font-family:inherit;color:#221E18;">
              <div style="font-size:10px;font-weight:800;text-transform:uppercase;color:${escapeHtml(
                driver.color
              )};letter-spacing:.06em;">${escapeHtml(driver.name)} · Stop #${stop.order}</div>
              <div style="font-size:13px;font-weight:800;color:#221E18;margin-top:2px;">${escapeHtml(
                stop.familyName
              )}</div>
              <div style="font-size:12px;color:#625A4C;margin-top:2px;">${escapeHtml(
                stop.area
              )} · ${stop.packagesNeeded} pack(s)</div>
              <div style="font-size:11px;color:#625A4C;margin-top:4px;">Status: <strong style="color:#221E18;">${escapeHtml(
                stop.status
              )}</strong> · Urgency: <strong style="color:#221E18;">${escapeHtml(
                stop.urgency
              )}</strong></div>
              <div style="font-size:11px;color:#625A4C;">Leg: +${
                stop.legDistanceKm
              } km · Cum: ${stop.cumulativeDistanceKm} km (est.)</div>
              <div style="font-size:10px;color:#8A806F;margin-top:6px;">Synthetic demo coordinates</div>
            </div>`
          );
          marker.addTo(group);
          markerMapRef.current.set(stop.requestId, marker);
          boundsPoints.push([stop.lat, stop.lng]);
        });
      });
    } else {
      addHubMarker(depot);

      if (showOriginalLine && originalStops.length > 0) {
        const origCoords: L.LatLngExpression[] = [
          [depot.lat, depot.lng],
          ...originalStops.map((s) => [s.lat, s.lng] as L.LatLngExpression),
        ];
        if (returnToDepot) {
          origCoords.push([depot.lat, depot.lng]);
        }
        L.polyline(origCoords, {
          color: "#8A806F",
          weight: 2.5,
          opacity: 0.72,
          dashArray: "6 8",
        }).addTo(group);
      }

      if (optimizedStops.length > 0) {
        const optCoords: L.LatLngExpression[] = [
          [depot.lat, depot.lng],
          ...optimizedStops.map((s) => [s.lat, s.lng] as L.LatLngExpression),
        ];
        if (returnToDepot) {
          optCoords.push([depot.lat, depot.lng]);
        }
        L.polyline(optCoords, {
          color: "#C94A29",
          weight: 4,
          opacity: 0.92,
        }).addTo(group);
      }

      optimizedStops.forEach((stop) => {
        routedIds.add(stop.requestId);
        const marker = L.marker([stop.lat, stop.lng], {
          icon: createStopIcon(stop.order, stop.status, "#C94A29"),
          zIndexOffset: 300 - stop.order,
        }).bindPopup(
          `<div style="min-width:210px;font-family:inherit;color:#221E18;">
            <div style="font-size:10px;font-weight:800;text-transform:uppercase;color:#C94A29;letter-spacing:.06em;">Stop #${
              stop.order
            } · ${escapeHtml(stop.requestId)}</div>
            <div style="font-size:13px;font-weight:800;color:#221E18;margin-top:2px;">${escapeHtml(
              stop.familyName
            )}</div>
            <div style="font-size:12px;color:#625A4C;margin-top:2px;">${escapeHtml(
              stop.area
            )} · ${stop.packagesNeeded} pack(s)</div>
            <div style="font-size:11px;color:#625A4C;margin-top:4px;">Leg: +${
              stop.legDistanceKm
            } km · Cum: ${stop.cumulativeDistanceKm} km (est.)</div>
            <div style="font-size:11px;color:#625A4C;">Urgency: <strong style="color:#221E18;">${escapeHtml(
              stop.urgency
            )}</strong> · Score: <strong style="color:#2F6B46;">${
            stop.priorityScore
          }/100</strong></div>
            <div style="font-size:10px;color:#8A806F;margin-top:6px;">Synthetic demo coordinates</div>
          </div>`
        );
        marker.addTo(group);
        markerMapRef.current.set(stop.requestId, marker);
        boundsPoints.push([stop.lat, stop.lng]);
      });
    }

    if (showAllPins) {
      allRequests.forEach((req) => {
        if (routedIds.has(req.id)) return;
        const score = scoreMap.get(req.id) ?? 0;
        const marker = L.marker([req.coordinates.lat, req.coordinates.lng], {
          icon: createRequestDotIcon(req.status),
        }).bindPopup(
          `<div style="min-width:200px;font-family:inherit;color:#221E18;">
            <div style="font-size:10px;font-weight:800;text-transform:uppercase;color:#8A806F;letter-spacing:.06em;">${escapeHtml(
              req.id
            )} · ${escapeHtml(req.status)}</div>
            <div style="font-size:13px;font-weight:800;color:#221E18;margin-top:2px;">${escapeHtml(
              req.familyName
            )}</div>
            <div style="font-size:12px;color:#625A4C;margin-top:2px;">${escapeHtml(
              req.area
            )} · ${req.packagesNeeded} pack(s)</div>
            <div style="font-size:11px;color:#625A4C;margin-top:4px;">Urgency: <strong style="color:#221E18;">${escapeHtml(
              req.urgency
            )}</strong> · Score: <strong style="color:#2F6B46;">${score}/100</strong></div>
            <div style="font-size:10px;color:#8A806F;margin-top:6px;">Synthetic demo pin (${req.coordinates.lat.toFixed(
              4
            )}, ${req.coordinates.lng.toFixed(4)})</div>
          </div>`
        );
        marker.addTo(group);
        markerMapRef.current.set(req.id, marker);
        boundsPoints.push([req.coordinates.lat, req.coordinates.lng]);
      });
    }

    if (boundsPoints.length > 1) {
      map.fitBounds(L.latLngBounds(boundsPoints), {
        padding: [38, 38],
        maxZoom: 13,
      });
    } else {
      map.setView([KARACHI_CENTER.lat, KARACHI_CENTER.lng], 11);
    }
  }, [
    depot,
    allRequests,
    optimizedStops,
    originalStops,
    driverLayers,
    showOriginalLine,
    showAllPins,
    returnToDepot,
    scoreMap,
  ]);

  // Focus & open popup when a stop is clicked in the side list
  useEffect(() => {
    if (!focusedRequestId || !mapRef.current) return;
    const marker = markerMapRef.current.get(focusedRequestId);
    if (!marker) return;
    const latlng = marker.getLatLng();
    mapRef.current.flyTo(latlng, 13, { duration: 0.6 });
    marker.openPopup();
  }, [focusedRequestId]);

  return (
    <div className="relative h-full w-full min-h-[380px] rounded-xl overflow-hidden border border-[#CFC4B0] bg-[#ECE5D5]">
      <div ref={containerRef} className="h-full w-full min-h-[380px] z-0" />
      {tileOffline && (
        <div className="absolute top-3 left-3 right-3 z-[400] rounded-lg border border-[#E5CAA0] bg-[#FAF0DA]/95 px-3.5 py-2.5 text-xs text-[#8F590B] flex items-center gap-2 shadow-sm">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            OpenStreetMap tiles could not load (check internet connection). Stop
            pins and route lines remain plotted accurately.
          </span>
        </div>
      )}
    </div>
  );
}
