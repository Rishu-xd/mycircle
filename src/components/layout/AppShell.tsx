"use client";

import React from "react";
import { StreamChatProvider } from "@/components/providers/StreamChatProvider";
import { AppNavbar } from "@/components/layout/AppNavbar";
import type { Profile } from "@/lib/types";

export function AppShell({
  apiKey,
  profile,
  children,
}: {
  apiKey: string;
  profile: Profile;
  children: React.ReactNode;
}) {
  return (
    <StreamChatProvider
      apiKey={apiKey}
      user={{
        id: profile.id,
        name: profile.display_name,
        image: profile.avatar_url || undefined,
      }}
    >
      <div className="flex min-h-screen flex-col bg-[#FFFBEB] text-black">
        <AppNavbar profile={profile} />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>
    </StreamChatProvider>
  );
}
