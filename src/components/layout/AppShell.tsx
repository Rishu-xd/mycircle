"use client";

import React, { createContext, useContext, useState } from "react";
import { StreamChatProvider } from "@/components/providers/StreamChatProvider";
import { AppNavbar } from "@/components/layout/AppNavbar";
import type { Profile } from "@/lib/types";

interface FullScreenChatContextValue {
  isFullScreenChat: boolean;
  setIsFullScreenChat: (active: boolean) => void;
}

const FullScreenChatContext = createContext<FullScreenChatContextValue>({
  isFullScreenChat: false,
  setIsFullScreenChat: () => {},
});

export function useFullScreenChat() {
  return useContext(FullScreenChatContext);
}

export function AppShell({
  apiKey,
  profile,
  children,
}: {
  apiKey: string;
  profile: Profile;
  children: React.ReactNode;
}) {
  const [isFullScreenChat, setIsFullScreenChat] = useState(false);

  return (
    <StreamChatProvider
      apiKey={apiKey}
      user={{
        id: profile.id,
        name: profile.display_name,
        image: profile.avatar_url || undefined,
      }}
    >
      <FullScreenChatContext.Provider
        value={{ isFullScreenChat, setIsFullScreenChat }}
      >
        <div
          className={
            isFullScreenChat
              ? "h-dvh w-full overflow-hidden bg-[#FFFBEB] text-black dark:bg-[#0B0C14] dark:text-[#F5F5FF]"
              : "flex min-h-screen flex-col bg-[#FFFBEB] text-black dark:bg-[#0B0C14] dark:text-[#F5F5FF]"
          }
        >
          {!isFullScreenChat && <AppNavbar profile={profile} />}
          <main
            className={
              isFullScreenChat
                ? "h-full w-full"
                : "mx-auto w-full max-w-7xl flex-1 px-4 py-4 sm:px-6"
            }
          >
            {children}
          </main>
        </div>
      </FullScreenChatContext.Provider>
    </StreamChatProvider>
  );
}
