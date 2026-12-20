"use client";

import { useEffect, useRef } from "react";

interface SparkleBurst {
  id: number;
  x: number;
  y: number;
  color: string;
}

const SPARKLE_COLORS = ["#FFEB3B", "#FF1493", "#2196F3", "#7EE248", "#FFFFFF"];

export function AnimeCursorEffects() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const idRef = useRef(0);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mediaQuery.matches) return;

    function spawnBurst(burst: SparkleBurst) {
      const container = containerRef.current;
      if (!container) return;

      const root = document.createElement("div");
      root.className = "anime-click-burst";
      root.style.left = `${burst.x}px`;
      root.style.top = `${burst.y}px`;
      root.setAttribute("aria-hidden", "true");

      // Crisp manga pop ring
      const ring = document.createElement("span");
      ring.className = "anime-click-ring";
      ring.style.borderColor = burst.color === "#FFFFFF" ? "#000000" : burst.color;
      root.appendChild(ring);

      // 4 radiating anime four-point sparkles
      const angles = [-45, 45, 135, 225];
      angles.forEach((deg, idx) => {
        const star = document.createElement("span");
        star.className = "anime-click-star";
        const rad = (deg * Math.PI) / 180;
        const dist = idx % 2 === 0 ? 16 : 13;
        star.style.setProperty("--tx", `${Math.cos(rad) * dist}px`);
        star.style.setProperty("--ty", `${Math.sin(rad) * dist}px`);
        star.style.setProperty(
          "--star-color",
          SPARKLE_COLORS[(burst.id + idx) % SPARKLE_COLORS.length]
        );
        star.style.setProperty("--star-scale", idx % 2 === 0 ? "1" : "0.78");
        root.appendChild(star);
      });

      container.appendChild(root);
      window.setTimeout(() => {
        root.remove();
      }, 460);
    }

    function handlePointerDown(event: PointerEvent) {
      if (event.pointerType === "touch") return;
      idRef.current += 1;
      spawnBurst({
        id: idRef.current,
        x: event.clientX,
        y: event.clientY,
        color: SPARKLE_COLORS[idRef.current % SPARKLE_COLORS.length],
      });
    }

    window.addEventListener("pointerdown", handlePointerDown, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden"
      aria-hidden="true"
    />
  );
}
