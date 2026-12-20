"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { StreamChat } from "stream-chat";
import { Chat, useCreateChatClient } from "stream-chat-react";

interface StreamUserInfo {
  id: string;
  name: string;
  image?: string;
}

interface StreamContextValue {
  client: StreamChat | null;
  isConnecting: boolean;
  connectionError: string | null;
  retryConnection: () => void;
}

const StreamContext = createContext<StreamContextValue>({
  client: null,
  isConnecting: false,
  connectionError: null,
  retryConnection: () => {},
});

export function useStreamConnection() {
  return useContext(StreamContext);
}

function StreamChatConnector({
  apiKey,
  initialToken,
  user,
  onError,
  retryConnection,
  children,
}: {
  apiKey: string;
  initialToken: string;
  user: StreamUserInfo;
  onError: (msg: string) => void;
  retryConnection: () => void;
  children: React.ReactNode;
}) {
  const tokenProvider = useCallback(async () => {
    // Reuse the pre-validated initial token on first connect, or refresh from server.
    const res = await fetch("/api/stream/token", {
      method: "POST",
      credentials: "same-origin",
    });

    const payload = (await res.json().catch(() => ({}))) as {
      token?: string;
      error?: string;
    };

    if (!res.ok || !payload.token) {
      const message =
        payload.error ||
        (res.status === 401
          ? "Your session expired. Please log in again."
          : "Could not authenticate with Stream Chat.");
      onError(message);
      return initialToken;
    }

    return payload.token;
  }, [initialToken, onError]);

  const userData = useMemo(
    () => ({
      id: user.id,
      name: user.name,
      image: user.image,
    }),
    [user.id, user.name, user.image]
  );

  const client = useCreateChatClient({
    apiKey,
    tokenOrProvider: tokenProvider,
    userData,
  });

  const value = useMemo<StreamContextValue>(
    () => ({
      client,
      isConnecting: !client,
      connectionError: null,
      retryConnection,
    }),
    [client, retryConnection]
  );

  if (!client) {
    return (
      <StreamContext.Provider value={value}>
        {children}
      </StreamContext.Provider>
    );
  }

  return (
    <StreamContext.Provider value={value}>
      <Chat client={client}>{children}</Chat>
    </StreamContext.Provider>
  );
}

export function StreamChatProvider({
  apiKey,
  user,
  children,
}: {
  apiKey: string;
  user: StreamUserInfo;
  children: React.ReactNode;
}) {
  const [initialToken, setInitialToken] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(
    apiKey ? null : "Stream API key is not configured in .env.local."
  );
  const [retryNonce, setRetryNonce] = useState(0);

  useEffect(() => {
    if (!apiKey) return;
    let cancelled = false;

    async function verifyStreamToken() {
      try {
        const res = await fetch("/api/stream/token", {
          method: "POST",
          credentials: "same-origin",
        });

        const payload = (await res.json().catch(() => ({}))) as {
          token?: string;
          error?: string;
        };

        if (cancelled) return;

        if (!res.ok || !payload.token) {
          setInitialToken(null);
          setConnectionError(
            payload.error ||
              (res.status === 401
                ? "Your session expired. Please log in again."
                : "Could not authenticate with Stream Chat.")
          );
          return;
        }

        setConnectionError(null);
        setInitialToken(payload.token);
      } catch (err) {
        if (cancelled) return;
        setInitialToken(null);
        setConnectionError(
          err instanceof Error
            ? err.message
            : "Could not reach Stream Chat token endpoint."
        );
      }
    }

    void verifyStreamToken();

    return () => {
      cancelled = true;
    };
  }, [apiKey, user.id, retryNonce]);

  const retryConnection = useCallback(() => {
    setConnectionError(null);
    setInitialToken(null);
    setRetryNonce((n) => n + 1);
  }, []);

  if (!apiKey || connectionError || !initialToken) {
    return (
      <StreamContext.Provider
        value={{
          client: null,
          isConnecting: Boolean(apiKey && !connectionError && !initialToken),
          connectionError,
          retryConnection,
        }}
      >
        {children}
      </StreamContext.Provider>
    );
  }

  return (
    <StreamChatConnector
      key={`${user.id}-${retryNonce}`}
      apiKey={apiKey}
      initialToken={initialToken}
      user={user}
      onError={setConnectionError}
      retryConnection={retryConnection}
    >
      {children}
    </StreamChatConnector>
  );
}
