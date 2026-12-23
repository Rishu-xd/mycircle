"use client";

import React, { createContext, useContext, useState } from "react";
import { StreamChatProvider } from "@/components/providers/StreamChatProvider";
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
        <div className="h-dvh w-full overflow-hidden bg-[#171824] text-[#f6f5ff]">{children}</div>
      </FullScreenChatContext.Provider>
    </StreamChatProvider>
  );
}
