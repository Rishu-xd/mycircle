"use client";

import React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/providers/ThemeProvider";

export function ThemeSwitcher({
  compact = false,
  className = "",
}: {
  compact?: boolean;
  className?: string;
}) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={`nb-btn shrink-0 rounded-[8px] border-2 border-black bg-[#1D1F33] px-2.5 py-1.5 text-xs text-[#FFEB3B] shadow-[2.5px_2.5px_0_#000000] transition-transform hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[#2A2D4A] dark:border-[#636896] dark:bg-[#FFEB3B] dark:text-black dark:shadow-[2.5px_2.5px_0_#000000] dark:hover:bg-[#FFF176] ${className}`}
    >
      <Sun className="hidden h-3.5 w-3.5 stroke-[2.5] dark:block" />
      <Moon className="block h-3.5 w-3.5 stroke-[2.5] dark:hidden" />
      {!compact && (
        <>
          <span className="y2k-mono hidden font-bold uppercase tracking-wide sm:inline dark:hidden">
            Dark
          </span>
          <span className="y2k-mono hidden font-bold uppercase tracking-wide dark:sm:inline">
            Light
          </span>
        </>
      )}
    </button>
  );
}
