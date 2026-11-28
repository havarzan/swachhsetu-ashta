"use client";

import { useEffect, useRef, useState } from "react";
import type * as maplibregl from "maplibre-gl";
import type { DustbinRequest, RequestStatus } from "@/lib/types";

const ASHTA_CENTER: [number, number] = [76.7219, 23.0218];

// Nominatim-verified anchor landmarks in Ashta, Sehore MP
export const ASHTA_LANDMARKS: ReadonlyArray<{
  id: string;
  label: string;
  lat: number;
  lng: number;
}> = [
  { id: "center", label: "Ashta Center", lat: 23.0218, lng: 76.7219 },
  { id: "hospital", label: "Civil Hospital", lat: 23.022689, lng: 76.724514 },
  { id: "budhwara", label: "Budhwara / Shastri Colony", lat: 23.018955, lng: 76.723524 },
  { id: "alipur", label: "Alipur", lat: 23.030252, lng: 76.711506 },
];

const STATUS_COLORS: Record<RequestStatus, string> = {
  pending: "#ef4444",
  under_review: "#f59e0b",
  approved: "#3b82f6",
  installed: "#16a34a",
  rejected: "#64748b",
};

const GOOGLE_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";

// Minimal typings for dynamically loaded Google Maps JS API (avoids requiring @types/google.maps)
interface GLatLng {
  lat: () => number;
  lng: () => number;
}
interface GMapInstance {
  setMapTypeId: (id: string) => void;
  setCenter: (pos: { lat: number; lng: number }) => void;
  panTo: (pos: { lat: number; lng: number }) => void;
  setZoom: (z: number) => void;
  addListener: (event: string, cb: (e: { latLng?: GLatLng }) => void) => void;
}
interface GMarkerInstance {
  getPosition: () => GLatLng | null;
  setPosition: (pos: { lat: number; lng: number } | GLatLng) => void;
  setMap: (map: GMapInstance | null) => void;
  addListener: (event: string, cb: () => void) => void;
}
interface GInfoWindow {
  setContent: (html: string) => void;
  open: (opts: { anchor: GMarkerInstance; map: GMapInstance }) => void;
}
interface GHeatmapInstance {
  setData: (pts: Array<{ location: unknown; weight: number }>) => void;
  setMap: (map: GMapInstance | null) => void;
}
interface GoogleMapsNamespace {
  maps: {
    Map: new (el: HTMLElement, opts: Record<string, unknown>) => GMapInstance;
    Marker: new (opts: Record<string, unknown>) => GMarkerInstance;
    InfoWindow: new () => GInfoWindow;
    LatLng: new (lat: number, lng: number) => unknown;
    SymbolPath: { CIRCLE: unknown };
    visualization?: {
      HeatmapLayer: new (opts: Record<string, unknown>) => GHeatmapInstance;
    };
  };
}

let googleMapsLoader: Promise<GoogleMapsNamespace> | null = null;

function loadGoogleMaps(apiKey: string): Promise<GoogleMapsNamespace> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Window unavailable"));
  }
  const win = window as unknown as { google?: GoogleMapsNamespace };
  if (win.google?.maps) return Promise.resolve(win.google);
  if (googleMapsLoader) return googleMapsLoader;

  googleMapsLoader = new Promise<GoogleMapsNamespace>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      apiKey
    )}&libraries=visualization&v=weekly`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (win.google?.maps) resolve(win.google);
      else reject(new Error("Google Maps namespace missing"));
    };
    script.onerror = () => reject(new Error("Failed to load Google Maps JS API"));
    document.head.appendChild(script);
  });

  return googleMapsLoader;
}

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

function createTactilePinElement(): HTMLDivElement {
  const wrap = document.createElement("div");
  wrap.className = "swachh-drag-pin";
  wrap.style.cursor = "grab";
  wrap.style.display = "flex";
  wrap.style.flexDirection = "column";
  wrap.style.alignItems = "center";
  wrap.style.transform = "translateY(-14px)";
  wrap.title = "Click, hold & drag anywhere to move pin";
  wrap.innerHTML = `
    <span style="background:#064e3b;color:#fff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;box-shadow:0 3px 8px rgba(0,0,0,0.28);margin-bottom:3px;white-space:nowrap;border:1px solid rgba(255,255,255,0.65);">
      Hold &amp; Drag
    </span>
    <span style="position:relative;display:grid;place-items:center;width:30px;height:30px;">
      <span style="position:absolute;inset:-4px;border-radius:999px;background:rgba(22,163,74,0.28);animation:ping 2s cubic-bezier(0,0,0.2,1) infinite;"></span>
      <span style="width:24px;height:24px;border-radius:999px 999px 999px 4px;transform:rotate(-45deg);background:linear-gradient(135deg,#16a34a,#065f46);border:2.5px solid #ffffff;box-shadow:0 5px 14px rgba(6,78,59,0.45);display:grid;place-items:center;">
        <span style="width:7px;height:7px;border-radius:999px;background:#ffffff;transform:rotate(45deg);"></span>
      </span>
    </span>
  `;
  return wrap;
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
  const onPickRef = useRef(onPickLocation);
  const [engine, setEngine] = useState<"google" | "maplibre">(
    GOOGLE_API_KEY ? "google" : "maplibre"
  );

  // MapLibre refs
  const mapRef = useRef<maplibregl.Map | null>(null);
  const pickerMarkerRef = useRef<maplibregl.Marker | null>(null);
  const hotspotMarkersRef = useRef<maplibregl.Marker[]>([]);
  const landmarkMarkersRef = useRef<maplibregl.Marker[]>([]);
  const mlRef = useRef<typeof maplibregl | null>(null);

  // Google Maps refs
  const gMapRef = useRef<GMapInstance | null>(null);
  const gNsRef = useRef<GoogleMapsNamespace | null>(null);
  const gPickerRef = useRef<GMarkerInstance | null>(null);
  const gHotspotMarkersRef = useRef<GMarkerInstance[]>([]);
  const gHeatmapRef = useRef<GHeatmapInstance | null>(null);

  useEffect(() => {
    onPickRef.current = onPickLocation;
  }, [onPickLocation]);

  // ---------- GOOGLE MAPS ENGINE (auto-enabled when NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is set) ----------
  useEffect(() => {
    if (engine !== "google" || !GOOGLE_API_KEY) return;
    let cancelled = false;

    loadGoogleMaps(GOOGLE_API_KEY)
      .then((google) => {
        if (cancelled || !containerRef.current) return;
        gNsRef.current = google;

        const map = new google.maps.Map(containerRef.current, {
          center: mode === "picker" ? { lat, lng } : { lat: ASHTA_CENTER[1], lng: ASHTA_CENTER[0] },
          zoom: mode === "picker" ? 16 : 14,
          mapTypeId: mapStyle === "satellite" ? "hybrid" : "roadmap",
          gestureHandling: "greedy",
          streetViewControl: false,
          mapTypeControl: false,
          fullscreenControl: true,
        });
        gMapRef.current = map;

        if (mode === "picker") {
          const marker = new google.maps.Marker({
            position: { lat, lng },
            map,
            draggable: true,
            title: "Hold & drag or click map to move pin",
          });
          gPickerRef.current = marker;

          const emitPos = (pos: GLatLng | null) => {
            if (!pos) return;
            onPickRef.current?.(Number(pos.lat().toFixed(6)), Number(pos.lng().toFixed(6)));
          };

          marker.addListener("drag", () => emitPos(marker.getPosition()));
          marker.addListener("dragend", () => emitPos(marker.getPosition()));

          map.addListener("click", (e) => {
            if (!e.latLng) return;
            marker.setPosition(e.latLng);
            emitPos(e.latLng);
          });
        }
      })
      .catch(() => {
        if (!cancelled) setEngine("maplibre");
      });

    return () => {
      cancelled = true;
      gHotspotMarkersRef.current.forEach((m) => m.setMap(null));
      gHotspotMarkersRef.current = [];
      gHeatmapRef.current?.setMap(null);
      gHeatmapRef.current = null;
      gPickerRef.current?.setMap(null);
      gPickerRef.current = null;
      gMapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, mode]);

  useEffect(() => {
    if (engine !== "google" || !gMapRef.current) return;
    gMapRef.current.setMapTypeId(mapStyle === "satellite" ? "hybrid" : "roadmap");
  }, [engine, mapStyle]);

  useEffect(() => {
    if (engine !== "google" || mode !== "picker" || !gPickerRef.current || !gMapRef.current) return;
    const cur = gPickerRef.current.getPosition();
    if (!cur || Math.abs(cur.lat() - lat) > 0.000001 || Math.abs(cur.lng() - lng) > 0.000001) {
      gPickerRef.current.setPosition({ lat, lng });
      gMapRef.current.panTo({ lat, lng });
    }
  }, [engine, mode, lat, lng]);

  useEffect(() => {
    if (engine !== "google" || mode !== "hotspots" || !gMapRef.current || !gNsRef.current) return;
    const google = gNsRef.current;
    const map = gMapRef.current;

    gHotspotMarkersRef.current.forEach((m) => m.setMap(null));
    gHotspotMarkersRef.current = [];
    const infoWindow = new google.maps.InfoWindow();

    requests.forEach((item) => {
      const color = STATUS_COLORS[item.status] || "#ef4444";
      const marker = new google.maps.Marker({
        position: { lat: item.latitude, lng: item.longitude },
        map,
        title: `${item.tracking_code} — ${item.locality}`,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: color,
          fillOpacity: 0.95,
          strokeColor: "#ffffff",
          strokeWeight: 2,
        },
      });
      marker.addListener("click", () => {
        const gUrl = `https://www.google.com/maps?q=${item.latitude},${item.longitude}`;
        infoWindow.setContent(
          `<div style="font-size:12px;line-height:1.45;min-width:180px;">
            <div style="font-weight:700;color:#14532d;">${escapeHtml(item.tracking_code)}</div>
            <div style="font-weight:600;margin-top:2px;">${escapeHtml(item.locality)}</div>
            <div style="color:#4b6556;">${escapeHtml(item.landmark)}</div>
            <div style="margin-top:4px;">Status: <b>${escapeHtml(item.status)}</b> · Score: <b>${item.priority_score}</b></div>
            <a href="${gUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:4px;color:#15803d;font-weight:600;text-decoration:underline;">Open in Google Maps ↗</a>
          </div>`
        );
        infoWindow.open({ anchor: marker, map });
      });
      gHotspotMarkersRef.current.push(marker);
    });

    if (google.maps.visualization?.HeatmapLayer) {
      const heatData = requests.map((item) => ({
        location: new google.maps.LatLng(item.latitude, item.longitude),
        weight: Math.max(1, item.priority_score / 10),
      }));
      if (!gHeatmapRef.current) {
        gHeatmapRef.current = new google.maps.visualization.HeatmapLayer({
          data: heatData,
          radius: 36,
          map: showHeatmap ? map : null,
        });
      } else {
        gHeatmapRef.current.setData(heatData);
        gHeatmapRef.current.setMap(showHeatmap ? map : null);
      }
    }
  }, [engine, mode, requests, showHeatmap]);

  useEffect(() => {
    if (engine !== "google" || mode !== "hotspots" || !focusedRequest || !gMapRef.current) return;
    gMapRef.current.panTo({ lat: focusedRequest.latitude, lng: focusedRequest.longitude });
    gMapRef.current.setZoom(17);
  }, [engine, mode, focusedRequest]);

  // ---------- MAPLIBRE ENGINE (OSM + Esri Hybrid Satellite + Tactile Hold-Drag Pin + Landmarks) ----------
  useEffect(() => {
    if (engine !== "maplibre") return;
    let cancelled = false;
    let resizeObs: ResizeObserver | null = null;
    let longPressTimer: ReturnType<typeof setTimeout> | null = null;
    let pressStart: { x: number; y: number } | null = null;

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
        zoom: mode === "picker" ? 15 : 14,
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
            "esri-labels": {
              type: "raster",
              tiles: [
                "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
              ],
              tileSize: 256,
              maxzoom: 17,
            },
            "esri-roads": {
              type: "raster",
              tiles: [
                "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}",
              ],
              tileSize: 256,
              maxzoom: 17,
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
            {
              id: "esri-roads-layer",
              type: "raster",
              source: "esri-roads",
              layout: { visibility: mapStyle === "satellite" ? "visible" : "none" },
            },
            {
              id: "esri-labels-layer",
              type: "raster",
              source: "esri-labels",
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

        // Add subtle reference pills for verified Ashta landmarks
        ASHTA_LANDMARKS.forEach((lm) => {
          const pill = document.createElement("div");
          pill.textContent = lm.label;
          pill.style.fontSize = "10px";
          pill.style.fontWeight = "600";
          pill.style.color = "#064e3b";
          pill.style.background = "rgba(255,255,255,0.88)";
          pill.style.border = "1px solid rgba(21,128,61,0.28)";
          pill.style.borderRadius = "999px";
          pill.style.padding = "1px 6px";
          pill.style.boxShadow = "0 2px 6px rgba(0,0,0,0.12)";
          pill.style.pointerEvents = mode === "picker" ? "auto" : "none";
          pill.style.cursor = mode === "picker" ? "pointer" : "default";
          if (mode === "picker") {
            pill.addEventListener("click", (ev) => {
              ev.stopPropagation();
              pickerMarkerRef.current?.setLngLat([lm.lng, lm.lat]);
              onPickRef.current?.(Number(lm.lat.toFixed(6)), Number(lm.lng.toFixed(6)));
              map.easeTo({ center: [lm.lng, lm.lat], duration: 400 });
            });
          }
          const lmMarker = new ml.Marker({ element: pill, anchor: "bottom" })
            .setLngLat([lm.lng, lm.lat])
            .addTo(map);
          landmarkMarkersRef.current.push(lmMarker);
        });

        if (mode === "picker") {
          const pinEl = createTactilePinElement();
          const marker = new ml.Marker({ element: pinEl, draggable: true, anchor: "bottom" })
            .setLngLat([lng, lat])
            .addTo(map);
          pickerMarkerRef.current = marker;

          const emitMarker = () => {
            const pos = marker.getLngLat();
            onPickRef.current?.(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
          };

          marker.on("dragstart", () => {
            pinEl.style.cursor = "grabbing";
          });
          marker.on("drag", emitMarker);
          marker.on("dragend", () => {
            pinEl.style.cursor = "grab";
            emitMarker();
          });

          const dropAt = (lngLat: { lat: number; lng: number }) => {
            marker.setLngLat([lngLat.lng, lngLat.lat]);
            onPickRef.current?.(
              Number(lngLat.lat.toFixed(6)),
              Number(lngLat.lng.toFixed(6))
            );
          };

          map.on("click", (e: maplibregl.MapMouseEvent) => dropAt(e.lngLat));
          map.on("contextmenu", (e: maplibregl.MapMouseEvent) => dropAt(e.lngLat));

          // Also support click-and-hold / long-press (450ms) anywhere on canvas to snap pin
          const canvas = map.getCanvas();
          const clearHold = () => {
            if (longPressTimer) {
              clearTimeout(longPressTimer);
              longPressTimer = null;
            }
            pressStart = null;
          };
          canvas.addEventListener("pointerdown", (ev) => {
            if (ev.button !== 0) return;
            pressStart = { x: ev.clientX, y: ev.clientY };
            const rect = canvas.getBoundingClientRect();
            const pt: [number, number] = [ev.clientX - rect.left, ev.clientY - rect.top];
            longPressTimer = setTimeout(() => {
              const lngLat = map.unproject(pt);
              dropAt(lngLat);
            }, 450);
          });
          canvas.addEventListener("pointermove", (ev) => {
            if (!pressStart) return;
            if (Math.hypot(ev.clientX - pressStart.x, ev.clientY - pressStart.y) > 6) {
              clearHold();
            }
          });
          canvas.addEventListener("pointerup", clearHold);
          canvas.addEventListener("pointercancel", clearHold);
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
      if (longPressTimer) clearTimeout(longPressTimer);
      resizeObs?.disconnect();
      hotspotMarkersRef.current.forEach((m) => m.remove());
      hotspotMarkersRef.current = [];
      landmarkMarkersRef.current.forEach((m) => m.remove());
      landmarkMarkersRef.current = [];
      pickerMarkerRef.current?.remove();
      pickerMarkerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, mode]);

  useEffect(() => {
    if (engine !== "maplibre") return;
    const map = mapRef.current;
    if (!map) return;

    const applyLayerVisibility = () => {
      const satVis = mapStyle === "satellite" ? "visible" : "none";
      const strVis = mapStyle === "street" ? "visible" : "none";
      if (map.getLayer("osm-street-layer")) map.setLayoutProperty("osm-street-layer", "visibility", strVis);
      if (map.getLayer("esri-sat-layer")) map.setLayoutProperty("esri-sat-layer", "visibility", satVis);
      if (map.getLayer("esri-roads-layer")) map.setLayoutProperty("esri-roads-layer", "visibility", satVis);
      if (map.getLayer("esri-labels-layer")) map.setLayoutProperty("esri-labels-layer", "visibility", satVis);
      if (mapStyle === "satellite" && map.getZoom() > 17) {
        map.setZoom(17);
      }
    };

    if (map.isStyleLoaded()) {
      applyLayerVisibility();
    } else {
      map.once("load", applyLayerVisibility);
    }
  }, [engine, mapStyle]);

  useEffect(() => {
    if (engine !== "maplibre" || mode !== "picker") return;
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
  }, [engine, mode, lat, lng]);

  useEffect(() => {
    if (engine !== "maplibre" || mode !== "hotspots") return;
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
      map.once("load", applyLayerAndHotspots(map, applyHotspots));
    }
  }, [engine, mode, requests, showHeatmap]);

  useEffect(() => {
    if (engine !== "maplibre" || mode !== "hotspots" || !focusedRequest || !mapRef.current) return;
    mapRef.current.flyTo({
      center: [focusedRequest.longitude, focusedRequest.latitude],
      zoom: 16.2,
      speed: 1.4,
    });
  }, [engine, mode, focusedRequest]);

  return (
    <div
      ref={containerRef}
      className={`${heightClass} w-full rounded-2xl border border-white/80 shadow-inner overflow-hidden bg-emerald-50`}
    />
  );
}

function applyLayerAndHotspots(map: maplibregl.Map, fn: () => void) {
  return () => {
    if (map.isStyleLoaded()) fn();
    else setTimeout(fn, 150);
  };
}
