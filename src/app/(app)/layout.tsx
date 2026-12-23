import React from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { ensureUserProfile, loadGroupsWithMeta } from "@/lib/groups/server";
import { AppShell } from "@/components/layout/AppShell";
import { DiscordWorkspace } from "@/components/layout/DiscordWorkspace";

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
  const groups = await loadGroupsWithMeta(supabase, user.id, profile.interests);
  const streamApiKey = process.env.NEXT_PUBLIC_STREAM_API_KEY ?? "";

  return (
    <AppShell apiKey={streamApiKey} profile={profile}>
      <DiscordWorkspace profile={profile} groups={groups}>{children}</DiscordWorkspace>
    </AppShell>
  );
}
