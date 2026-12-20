import React from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { ensureUserProfile } from "@/lib/groups/server";
import { AppShell } from "@/components/layout/AppShell";

export const dynamic = "force-dynamic";

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!getSupabaseEnv().isConfigured) {
    redirect("/");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const profile = await ensureUserProfile(supabase, user);
  const streamApiKey = process.env.NEXT_PUBLIC_STREAM_API_KEY ?? "";

  return (
    <AppShell apiKey={streamApiKey} profile={profile}>
      {children}
    </AppShell>
  );
}
