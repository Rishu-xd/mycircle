"use client";

import "leaflet/dist/leaflet.css";

import { useEffect, useRef } from "react";
import type { GroupCardData } from "@/lib/types";

export function LocalCircleMap({ groups, onSelect }: { groups: GroupCardData[]; onSelect: (id: string) => void }) {
  const elementRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);

  useEffect(() => {
    let cancelled = false;
    void import("leaflet").then((L) => {
      if (cancelled || !elementRef.current || mapRef.current) return;
      const map = L.map(elementRef.current, { zoomControl: false }).setView([37.7749, -122.4194], 12);
      mapRef.current = map;
      L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", { attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; CARTO', maxZoom: 19 }).addTo(map);
      L.control.zoom({ position: "bottomright" }).addTo(map);
      groups.filter((group) => typeof group.latitude === "number" && typeof group.longitude === "number").forEach((group, index) => {
        const colors = ["#f7b844", "#bbf16c", "#a9a1ff", "#ff879a"];
        const icon = L.divIcon({ className: "circle-map-marker", html: `<span style="--pin:${colors[index % colors.length]}"><b>${group.name.slice(0, 1).toUpperCase()}</b></span>`, iconSize: [42, 50], iconAnchor: [21, 45] });
        L.marker([group.latitude!, group.longitude!], { icon }).addTo(map).bindTooltip(group.name, { direction: "top", offset: [0, -38] }).on("click", () => onSelect(group.id));
      });
      const located = groups.filter((group) => typeof group.latitude === "number" && typeof group.longitude === "number");
      if (located.length > 1) map.fitBounds(L.latLngBounds(located.map((group) => [group.latitude!, group.longitude!])), { padding: [36, 36], maxZoom: 14 });
    });
    return () => { cancelled = true; mapRef.current?.remove(); mapRef.current = null; };
  }, [groups, onSelect]);

  return <div ref={elementRef} className="h-[390px] w-full overflow-hidden rounded-3xl" aria-label="Map of local circles" />;
}
