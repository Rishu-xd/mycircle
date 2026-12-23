import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile, loadGroupsWithMeta } from "@/lib/groups/server";
import { DashboardClient } from "@/components/dashboard/DashboardClient";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const profile = await ensureUserProfile(supabase, user);
  const allGroups = await loadGroupsWithMeta(
    supabase,
    user.id,
    profile.interests
  );

  const firstCircle = allGroups.find((group) => group.is_member);
  if (firstCircle) redirect(`/groups/${firstCircle.id}`);

  const myGroups = allGroups.filter((g) => g.is_member);
  const recommendedGroups = allGroups
    .filter(
      (g) => !g.is_member && !g.is_private && g.member_count < g.max_members
    )
    .sort((a, b) => b.match_score - a.match_score);

  return (
    <DashboardClient
      profile={profile}
      allGroups={allGroups}
      myGroups={myGroups}
      recommendedGroups={recommendedGroups}
    />
  );
}
