import type { SupabaseClient, User } from "@supabase/supabase-js";
import { computeGroupMatch } from "@/lib/matching";
import type { Group, GroupCardData, GroupMember, Profile } from "@/lib/types";

export async function ensureUserProfile(
  supabase: SupabaseClient,
  user: User
): Promise<Profile> {
  const { data: existing, error: fetchError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (fetchError) {
    throw new Error(`Failed to fetch profile: ${fetchError.message}`);
  }
  if (existing) {
    return existing as Profile;
  }

  const fallbackName =
    (user.user_metadata?.display_name as string | undefined)?.trim() ||
    user.email?.split("@")[0] ||
    "Member";

  const { data: created, error: insertError } = await supabase
    .from("profiles")
    .insert({
      id: user.id,
      display_name: fallbackName.slice(0, 80),
      avatar_url: (user.user_metadata?.avatar_url as string | undefined) ?? null,
    })
    .select("*")
    .single();

  if (insertError) {
    throw new Error(`Failed to create profile: ${insertError.message}`);
  }
  return created as Profile;
}

export async function loadGroupsWithMeta(
  supabase: SupabaseClient,
  userId: string,
  userInterests: string[]
): Promise<GroupCardData[]> {
  const [{ data: groups, error: groupsErr }, { data: memberships, error: memErr }] =
    await Promise.all([
      supabase
        .from("groups")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase.from("group_members").select("group_id, user_id, role"),
    ]);

  if (groupsErr) {
    throw new Error(`Failed to load groups: ${groupsErr.message}`);
  }
  if (memErr) {
    throw new Error(`Failed to load memberships: ${memErr.message}`);
  }

  const countByGroup = new Map<string, number>();
  const roleByGroup = new Map<string, "owner" | "moderator" | "member">();

  for (const row of memberships ?? []) {
    countByGroup.set(row.group_id, (countByGroup.get(row.group_id) ?? 0) + 1);
    if (row.user_id === userId) {
      roleByGroup.set(
        row.group_id,
        row.role as "owner" | "moderator" | "member"
      );
    }
  }

  return ((groups ?? []) as Group[]).map((group) => {
    const userRole = roleByGroup.get(group.id) ?? null;
    const { score, shared } = computeGroupMatch(
      userInterests,
      group.interests ?? [],
      group.category
    );

    return {
      ...group,
      member_count: countByGroup.get(group.id) ?? 0,
      is_member: userRole !== null,
      user_role: userRole,
      match_score: score,
      shared_interests: shared,
    };
  });
}

export async function loadGroupMembers(
  supabase: SupabaseClient,
  groupId: string
): Promise<GroupMember[]> {
  const { data, error } = await supabase
    .from("group_members")
    .select("id, group_id, user_id, role, joined_at, profile:profiles(*)")
    .eq("group_id", groupId)
    .order("joined_at", { ascending: true });

  if (error) {
    throw new Error(`Failed to load group members: ${error.message}`);
  }

  return (data ?? []).map((row) => {
    const profileValue = Array.isArray(row.profile)
      ? row.profile[0]
      : row.profile;
    return {
      id: row.id,
      group_id: row.group_id,
      user_id: row.user_id,
      role: row.role as GroupMember["role"],
      joined_at: row.joined_at,
      profile: profileValue as Profile | undefined,
    };
  });
}
