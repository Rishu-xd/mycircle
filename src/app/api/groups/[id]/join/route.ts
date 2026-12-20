import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile, loadGroupMembers } from "@/lib/groups/server";
import {
  addStreamChannelMember,
  ensureGroupStreamChannel,
  getChannelIdForGroup,
  getStreamEnv,
} from "@/lib/stream/server";
import type { Group, Profile } from "@/lib/types";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: groupId } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: group, error: groupError } = await supabase
      .from("groups")
      .select("*")
      .eq("id", groupId)
      .maybeSingle();

    if (groupError) {
      return NextResponse.json({ error: groupError.message }, { status: 400 });
    }
    if (!group) {
      return NextResponse.json(
        { error: "Circle not found or access denied." },
        { status: 404 }
      );
    }

    const { data: existingMembership } = await supabase
      .from("group_members")
      .select("id")
      .eq("group_id", groupId)
      .eq("user_id", user.id)
      .maybeSingle();

    const profile = await ensureUserProfile(supabase, user);

    if (!existingMembership) {
      if ((group as Group).is_private && group.created_by !== user.id) {
        return NextResponse.json(
          { error: "This circle is private. Only invited members may join." },
          { status: 403 }
        );
      }

      const { count } = await supabase
        .from("group_members")
        .select("*", { count: "exact", head: true })
        .eq("group_id", groupId);

      if ((count ?? 0) >= group.max_members) {
        return NextResponse.json(
          { error: "This circle has reached its member capacity." },
          { status: 409 }
        );
      }

      const { error: insertError } = await supabase
        .from("group_members")
        .insert({
          group_id: groupId,
          user_id: user.id,
          role: group.created_by === user.id ? "owner" : "member",
        });

      if (insertError) {
        return NextResponse.json(
          { error: insertError.message },
          { status: 400 }
        );
      }
    }

    if (getStreamEnv().isConfigured) {
      const members = await loadGroupMembers(supabase, groupId);
      const memberProfiles = members
        .map((m) => m.profile)
        .filter((p): p is Profile => Boolean(p));
      const channelId =
        group.stream_channel_id || getChannelIdForGroup(group.id);

      await ensureGroupStreamChannel({
        group: group as Group,
        memberProfiles,
      });
      await addStreamChannelMember({ channelId, profile });
    }

    return NextResponse.json({ joined: true, group_id: groupId });
  } catch (error) {
    console.error("Join group error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to join circle.",
      },
      { status: 500 }
    );
  }
}
