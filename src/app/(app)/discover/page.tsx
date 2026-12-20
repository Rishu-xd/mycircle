import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile, loadGroupsWithMeta } from "@/lib/groups/server";
import { DiscoverClient } from "@/components/discover/DiscoverClient";

export default async function DiscoverPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const profile = await ensureUserProfile(supabase, user);
  const groups = await loadGroupsWithMeta(
    supabase,
    user.id,
    profile.interests
  );

  return <DiscoverClient initialGroups={groups} />;
}
