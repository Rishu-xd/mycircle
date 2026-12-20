import Link from "next/link";
import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { loadGroupMembers } from "@/lib/groups/server";
import { GroupChatWorkspace } from "@/components/groups/GroupChatWorkspace";
import { GroupJoinGate } from "@/components/groups/GroupJoinGate";
import type { Group } from "@/lib/types";

export default async function GroupPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: groupId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: group, error: groupError } = await supabase
    .from("groups")
    .select("*")
    .eq("id", groupId)
    .maybeSingle();

  if (groupError || !group) {
    return (
      <div className="mx-auto max-w-xl py-12">
        <div className="nb-card p-8 text-center">
          <div className="mx-auto inline-flex border-3 border-black bg-[#FF5252] p-3 text-black shadow-[4px_4px_0_#000000]">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-3xl font-bold">
            Circle Locked or Not Found
          </h1>
          <p className="mt-2 text-sm text-neutral-800 dark:text-[#C5C7E0]">
            This circle either does not exist or is private and restricted to
            members only.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/dashboard"
              className="nb-btn nb-btn-primary px-4 py-2.5 text-sm"
            >
              Dashboard
            </Link>
            <Link
              href="/discover"
              className="nb-btn nb-btn-surface px-4 py-2.5 text-sm"
            >
              Discover Circles
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const members = await loadGroupMembers(supabase, groupId);
  const membership = members.find((m) => m.user_id === user.id) ?? null;

  if (!membership) {
    return (
      <GroupJoinGate group={group as Group} memberCount={members.length} />
    );
  }

  return (
    <GroupChatWorkspace
      initialGroup={group as Group}
      initialMembers={members}
      currentUserId={user.id}
      userRole={membership.role}
    />
  );
}
