"use client";

import "leaflet/dist/leaflet.css";

import { useEffect, useRef } from "react";
import type { GroupCardData } from "@/lib/types";

export function LocalCircleMap({ groups, onSelect }: { groups: GroupCardData[]; onSelect: (id: string) => void }) {
  const elementRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markersRef = useRef<import("leaflet").LayerGroup | null>(null);
  const latestRef = useRef({ groups, onSelect });

  useEffect(() => { latestRef.current = { groups, onSelect }; }, [groups, onSelect]);

  useEffect(() => {
    let cancelled = false;
    void import("leaflet").then((L) => {
      if (cancelled || !elementRef.current || mapRef.current) return;
      const element = elementRef.current;
      const map = L.map(element, { zoomControl: false, fadeAnimation: false, markerZoomAnimation: false }).setView([37.7749, -122.4194], 12);
      mapRef.current = map;
      const cartoKey = process.env.NEXT_PUBLIC_CARTO_API_KEY?.trim();
      const tileUrl = `https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png${cartoKey ? `?key=${encodeURIComponent(cartoKey)}` : ""}`;
      L.tileLayer(tileUrl, {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
        subdomains: "abcd",
        maxZoom: 20,
      }).addTo(map);
      L.control.zoom({ position: "bottomright" }).addTo(map);
      const markers = L.layerGroup().addTo(map);
      markersRef.current = markers;
      const renderMarkers = (nextGroups: GroupCardData[], select: (id: string) => void) => {
        markers.clearLayers();
        nextGroups.filter((group) => typeof group.latitude === "number" && typeof group.longitude === "number").forEach((group, index) => {
        const colors = ["#f7b844", "#bbf16c", "#a9a1ff", "#ff879a"];
        const icon = L.divIcon({ className: "circle-map-marker", html: `<span style="--pin:${colors[index % colors.length]}"><b>${group.name.slice(0, 1).toUpperCase()}</b></span>`, iconSize: [42, 50], iconAnchor: [21, 45] });
        L.marker([group.latitude!, group.longitude!], { icon }).addTo(markers).bindTooltip(group.name, { direction: "top", offset: [0, -38] }).on("click", () => select(group.id));
        });
        const located = nextGroups.filter((group) => typeof group.latitude === "number" && typeof group.longitude === "number");
        if (located.length > 1) map.fitBounds(L.latLngBounds(located.map((group) => [group.latitude!, group.longitude!])), { padding: [36, 36], maxZoom: 14 });
      };
      renderMarkers(latestRef.current.groups, latestRef.current.onSelect);
      map.whenReady(() => { if (!cancelled) map.invalidateSize({ pan: false }); });
    });
    return () => {
      cancelled = true;
      const map = mapRef.current;
      mapRef.current = null;
      markersRef.current = null;
      if (map) {
        try { map.stop(); map.remove(); } catch { /* React may already have detached the map container. */ }
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void import("leaflet").then((L) => {
      if (cancelled || !mapRef.current || !markersRef.current) return;
      markersRef.current.clearLayers();
      const located = groups.filter((group) => typeof group.latitude === "number" && typeof group.longitude === "number");
      located.forEach((group, index) => {
        const colors = ["#f7b844", "#bbf16c", "#a99cff", "#ff879a"];
        const icon = L.divIcon({ className: "circle-map-marker", html: `<span style="--pin:${colors[index % colors.length]}"><b>${group.name.slice(0, 1).toUpperCase()}</b></span>`, iconSize: [42, 50], iconAnchor: [21, 45] });
        L.marker([group.latitude!, group.longitude!], { icon }).addTo(markersRef.current!).bindTooltip(group.name, { direction: "top", offset: [0, -38] }).on("click", () => latestRef.current.onSelect(group.id));
      });
      if (located.length > 1) mapRef.current.fitBounds(L.latLngBounds(located.map((group) => [group.latitude!, group.longitude!])), { padding: [36, 36], maxZoom: 14 });
      else if (located.length === 1) mapRef.current.setView([located[0].latitude!, located[0].longitude!], 13);
    });
    return () => { cancelled = true; };
  }, [groups]);

  return <div ref={elementRef} className="h-[min(42vh,390px)] min-h-[220px] w-full overflow-hidden rounded-3xl sm:h-[min(46vh,440px)]" aria-label="Map of local circles" />;
}
