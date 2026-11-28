"use client";

import { useEffect, useRef } from "react";
import type * as maplibregl from "maplibre-gl";
import type { DustbinRequest, RequestStatus } from "@/lib/types";

const ASHTA_CENTER: [number, number] = [76.7219, 23.0218];

const STATUS_COLORS: Record<RequestStatus, string> = {
  pending: "#ef4444",
  under_review: "#f59e0b",
  approved: "#3b82f6",
  installed: "#16a34a",
  rejected: "#64748b",
};

function escapeHtml(str: string): string {
  return String(str || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function buildGeoJson(requests: DustbinRequest[]): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: requests.map((item) => ({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [item.longitude, item.latitude],
      },
      properties: {
        id: item.id,
        priority_score: item.priority_score,
        status: item.status,
      },
    })),
  };
}

interface AshtaMapProps {
  mode: "picker" | "hotspots";
  mapStyle: "street" | "satellite";
  heightClass?: string;
  lat?: number;
  lng?: number;
  onPickLocation?: (lat: number, lng: number) => void;
  requests?: DustbinRequest[];
  showHeatmap?: boolean;
  focusedRequest?: DustbinRequest | null;
}

export function AshtaMap({
  mode,
  mapStyle,
  heightClass = "h-80",
  lat = 23.0218,
  lng = 76.7219,
  onPickLocation,
  requests = [],
  showHeatmap = true,
  focusedRequest = null,
}: AshtaMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const pickerMarkerRef = useRef<maplibregl.Marker | null>(null);
  const hotspotMarkersRef = useRef<maplibregl.Marker[]>([]);
  const mlRef = useRef<typeof maplibregl | null>(null);
  const onPickRef = useRef(onPickLocation);

  useEffect(() => {
    onPickRef.current = onPickLocation;
  }, [onPickLocation]);

  useEffect(() => {
    let cancelled = false;
    let resizeObs: ResizeObserver | null = null;

    async function init() {
      const ml = await import("maplibre-gl");
      if (cancelled || !containerRef.current) return;
      ml.setWorkerUrl("/maplibre-gl-worker.js");
      mlRef.current = ml;

      const initialCenter: [number, number] =
        mode === "picker" ? [lng, lat] : ASHTA_CENTER;

      const map = new ml.Map({
        container: containerRef.current,
        center: initialCenter,
        zoom: mode === "picker" ? 14.5 : 13.8,
        style: {
          version: 8,
          sources: {
            "osm-street": {
              type: "raster",
              tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
              tileSize: 256,
              maxzoom: 19,
              attribution: "&copy; OpenStreetMap",
            },
            "esri-satellite": {
              type: "raster",
              tiles: [
                "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
              ],
              tileSize: 256,
              maxzoom: 17,
              attribution: "&copy; Esri World Imagery",
            },
          },
          layers: [
            {
              id: "osm-street-layer",
              type: "raster",
              source: "osm-street",
              layout: { visibility: mapStyle === "street" ? "visible" : "none" },
            },
            {
              id: "esri-sat-layer",
              type: "raster",
              source: "esri-satellite",
              layout: { visibility: mapStyle === "satellite" ? "visible" : "none" },
            },
          ],
        },
      });

      map.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");

      resizeObs = new ResizeObserver(() => {
        map.resize();
      });
      resizeObs.observe(containerRef.current);

      map.on("load", () => {
        if (cancelled) return;
        map.resize();

        if (mode === "picker") {
          const marker = new ml.Marker({ color: "#15803d", draggable: true })
            .setLngLat([lng, lat])
            .addTo(map);
          pickerMarkerRef.current = marker;

          marker.on("dragend", () => {
            const pos = marker.getLngLat();
            onPickRef.current?.(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
          });

          map.on("click", (e: maplibregl.MapMouseEvent) => {
            marker.setLngLat(e.lngLat);
            onPickRef.current?.(
              Number(e.lngLat.lat.toFixed(6)),
              Number(e.lngLat.lng.toFixed(6))
            );
          });
        } else {
          map.addSource("hotspots-geo", {
            type: "geojson",
            data: buildGeoJson(requests),
          });

          map.addLayer({
            id: "hotspots-heat",
            type: "heatmap",
            source: "hotspots-geo",
            layout: {
              visibility: showHeatmap ? "visible" : "none",
            },
            paint: {
              "heatmap-weight": [
                "interpolate",
                ["linear"],
                ["get", "priority_score"],
                5,
                0.25,
                30,
                0.65,
                60,
                1,
              ],
              "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 11, 1, 16, 2.2],
              "heatmap-color": [
                "interpolate",
                ["linear"],
                ["heatmap-density"],
                0,
                "rgba(34,197,94,0)",
                0.25,
                "rgba(74,222,128,0.55)",
                0.5,
                "rgba(250,204,21,0.75)",
                0.75,
                "rgba(249,115,22,0.85)",
                1,
                "rgba(220,38,38,0.95)",
              ],
              "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 11, 22, 16, 44],
              "heatmap-opacity": 0.78,
            },
          });
        }
      });

      mapRef.current = map;
    }

    init();

    return () => {
      cancelled = true;
      resizeObs?.disconnect();
      hotspotMarkersRef.current.forEach((m) => m.remove());
      hotspotMarkersRef.current = [];
      pickerMarkerRef.current?.remove();
      pickerMarkerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const applyLayerVisibility = () => {
      if (map.getLayer("osm-street-layer")) {
        map.setLayoutProperty(
          "osm-street-layer",
          "visibility",
          mapStyle === "street" ? "visible" : "none"
        );
      }
      if (map.getLayer("esri-sat-layer")) {
        map.setLayoutProperty(
          "esri-sat-layer",
          "visibility",
          mapStyle === "satellite" ? "visible" : "none"
        );
      }
      if (mapStyle === "satellite" && map.getZoom() > 17) {
        map.setZoom(17);
      }
    };

    if (map.isStyleLoaded()) {
      applyLayerVisibility();
    } else {
      map.once("load", applyLayerVisibility);
    }
  }, [mapStyle]);

  useEffect(() => {
    if (mode !== "picker") return;
    const map = mapRef.current;
    const marker = pickerMarkerRef.current;
    if (marker && map) {
      const current = marker.getLngLat();
      if (
        Math.abs(current.lat - lat) > 0.000001 ||
        Math.abs(current.lng - lng) > 0.000001
      ) {
        marker.setLngLat([lng, lat]);
        map.easeTo({ center: [lng, lat], duration: 450 });
      }
    }
  }, [mode, lat, lng]);

  useEffect(() => {
    if (mode !== "hotspots") return;
    const map = mapRef.current;
    const ml = mlRef.current;
    if (!map || !ml) return;

    const applyHotspots = () => {
      const src = map.getSource("hotspots-geo") as maplibregl.GeoJSONSource | undefined;
      if (src) src.setData(buildGeoJson(requests));

      if (map.getLayer("hotspots-heat")) {
        map.setLayoutProperty(
          "hotspots-heat",
          "visibility",
          showHeatmap ? "visible" : "none"
        );
      }

      hotspotMarkersRef.current.forEach((m) => m.remove());
      hotspotMarkersRef.current = [];

      requests.forEach((item) => {
        const color = STATUS_COLORS[item.status] || "#ef4444";
        const el = document.createElement("button");
        el.type = "button";
        el.ariaLabel = `${item.tracking_code} ${item.locality}`;
        el.style.width = "18px";
        el.style.height = "18px";
        el.style.borderRadius = "9999px";
        el.style.backgroundColor = color;
        el.style.border = "2.5px solid #ffffff";
        el.style.boxShadow = "0 3px 10px rgba(0,0,0,0.32)";
        el.style.cursor = "pointer";

        const gUrl = `https://www.google.com/maps?q=${item.latitude},${item.longitude}`;
        const aUrl = `https://maps.apple.com/?ll=${item.latitude},${item.longitude}&q=${encodeURIComponent(
          item.landmark
        )}`;

        const popup = new ml.Popup({ offset: 14 }).setHTML(
          `<div style="font-size:12px;line-height:1.45;min-width:190px;">
            <div style="font-weight:700;color:#14532d;">${escapeHtml(item.tracking_code)}</div>
            <div style="font-weight:600;margin-top:2px;">${escapeHtml(item.locality)}</div>
            <div style="color:#4b6556;">${escapeHtml(item.landmark)}</div>
            <div style="margin-top:4px;">Status: <b style="text-transform:uppercase;">${escapeHtml(
              item.status
            )}</b> · Score: <b>${item.priority_score}</b></div>
            <div style="margin-top:6px;display:flex;gap:8px;">
              <a href="${gUrl}" target="_blank" rel="noopener noreferrer" style="color:#15803d;font-weight:600;text-decoration:underline;">Google Maps ↗</a>
              <a href="${aUrl}" target="_blank" rel="noopener noreferrer" style="color:#0f766e;font-weight:600;text-decoration:underline;">Apple Maps ↗</a>
            </div>
          </div>`
        );

        const marker = new ml.Marker({ element: el })
          .setLngLat([item.longitude, item.latitude])
          .setPopup(popup)
          .addTo(map);
        hotspotMarkersRef.current.push(marker);
      });
    };

    if (map.isStyleLoaded()) {
      applyHotspots();
    } else {
      map.once("load", applyHotspots);
    }
  }, [mode, requests, showHeatmap]);

  useEffect(() => {
    if (mode !== "hotspots" || !focusedRequest || !mapRef.current) return;
    mapRef.current.flyTo({
      center: [focusedRequest.longitude, focusedRequest.latitude],
      zoom: 16.2,
      speed: 1.4,
    });
  }, [mode, focusedRequest]);

  return (
    <div
      ref={containerRef}
      className={`${heightClass} w-full rounded-2xl border border-white/80 shadow-inner overflow-hidden bg-emerald-50`}
    />
  );
}
