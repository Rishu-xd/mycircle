"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  UserCircle2,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useStreamConnection } from "@/components/providers/StreamChatProvider";
import { ThemeSwitcher } from "@/components/layout/ThemeSwitcher";
import type { Profile } from "@/lib/types";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/discover", label: "Discover", icon: Compass },
  { href: "/profile", label: "Profile & AI", icon: UserCircle2 },
];

export function AppNavbar({ profile }: { profile: Profile }) {
  const pathname = usePathname();
  const router = useRouter();
  const { client, isConnecting, connectionError } = useStreamConnection();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const statusBadge = client
    ? { label: "CHAT LIVE", bg: "bg-[#4CAF50]", dot: "bg-black" }
    : connectionError
      ? { label: "CHAT ERROR", bg: "bg-[#FF5252]", dot: "bg-black" }
      : isConnecting
        ? { label: "SYNCING", bg: "bg-[#FF9800]", dot: "bg-black" }
        : { label: "OFFLINE", bg: "bg-[#FF5252]", dot: "bg-black" };

  return (
    <header className="sticky top-0 z-40 border-b-4 border-black bg-[#FFFBEB] dark:border-[#3F4368] dark:bg-[#121322]">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 border-3 border-black bg-[#FFEB3B] px-3 py-1.5 font-bold tracking-tight text-black shadow-[4px_4px_0_#000000] transition-transform hover:-translate-x-0.5 hover:-translate-y-0.5"
          >
            <span className="inline-block h-3.5 w-3.5 border-2 border-black bg-[#2196F3]" />
            <span className="text-lg leading-none">MYCIRCLE</span>
          </Link>

          <nav className="hidden items-center gap-2 md:flex" aria-label="Main">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`nb-btn px-3.5 py-2 text-sm ${
                    active
                      ? "border-black bg-[#2196F3] text-black shadow-[4px_4px_0_#000000]"
                      : "bg-white text-black shadow-[3px_3px_0_#000000] hover:bg-[#FFEB3B] dark:border-[#4D517A] dark:bg-[#1A1C2E] dark:text-[#F5F5FF] dark:hover:bg-[#FFEB3B] dark:hover:text-black"
                  }`}
                >
                  <Icon className="h-4 w-4 stroke-[2.5]" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          <span
            className={`nb-badge ${statusBadge.bg} text-black`}
            title={connectionError ?? "Stream Chat real-time status"}
          >
            <span className={`inline-block h-2 w-2 ${statusBadge.dot}`} />
            {statusBadge.label}
          </span>

          <Link
            href="/profile"
            className="border-3 border-black bg-white px-3 py-1.5 text-sm font-bold text-black shadow-[3px_3px_0_#000000] hover:bg-[#FFEB3B] dark:border-[#4D517A] dark:bg-[#1A1C2E] dark:text-[#F5F5FF] dark:hover:bg-[#FFEB3B] dark:hover:text-black"
          >
            {profile.display_name}
          </Link>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="nb-btn nb-btn-red px-3 py-1.5 text-sm"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4 stroke-[2.5]" />
            <span>{signingOut ? "Leaving..." : "Logout"}</span>
          </button>

          <ThemeSwitcher />
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <ThemeSwitcher compact />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="nb-btn nb-btn-surface p-2"
            aria-expanded={mobileOpen}
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? (
              <X className="h-5 w-5 stroke-[2.5]" />
            ) : (
              <Menu className="h-5 w-5 stroke-[2.5]" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t-3 border-black bg-[#FFFBEB] px-4 py-4 md:hidden dark:border-[#3F4368] dark:bg-[#121322]">
          <div className="flex flex-col gap-2.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`nb-btn justify-start px-4 py-2.5 text-sm ${
                    active
                      ? "border-black bg-[#2196F3] text-black shadow-[4px_4px_0_#000000]"
                      : "bg-white text-black shadow-[3px_3px_0_#000000] dark:border-[#4D517A] dark:bg-[#1A1C2E] dark:text-[#F5F5FF]"
                  }`}
                >
                  <Icon className="h-4 w-4 stroke-[2.5]" />
                  {item.label}
                </Link>
              );
            })}

            <div className="mt-2 flex items-center justify-between border-t-3 border-black pt-3 dark:border-[#3F4368]">
              <div className="flex items-center gap-2">
                <span className={`nb-badge ${statusBadge.bg} text-black`}>
                  {statusBadge.label}
                </span>
                <span className="text-sm font-bold">{profile.display_name}</span>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="nb-btn nb-btn-red px-3 py-1.5 text-xs"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
