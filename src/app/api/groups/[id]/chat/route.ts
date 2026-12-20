import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile, loadGroupMembers } from "@/lib/groups/server";
import {
  ensureGroupStreamChannel,
  getChannelIdForGroup,
  getStreamEnv,
} from "@/lib/stream/server";
import type { Group, Profile } from "@/lib/types";

export async function GET(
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

    // Server-side authorization: verify user belongs to this group in Supabase.
    const { data: membership, error: memberError } = await supabase
      .from("group_members")
      .select("role")
      .eq("group_id", groupId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (memberError) {
      return NextResponse.json(
        { error: memberError.message },
        { status: 400 }
      );
    }

    if (!membership) {
      return NextResponse.json(
        { error: "Forbidden: you are not a member of this circle." },
        { status: 403 }
      );
    }

    const { data: group, error: groupError } = await supabase
      .from("groups")
      .select("*")
      .eq("id", groupId)
      .single();

    if (groupError || !group) {
      return NextResponse.json({ error: "Circle not found." }, { status: 404 });
    }

    await ensureUserProfile(supabase, user);
    const members = await loadGroupMembers(supabase, groupId);
    const memberProfiles = members
      .map((m) => m.profile)
      .filter((p): p is Profile => Boolean(p));

    let channelId = group.stream_channel_id || getChannelIdForGroup(group.id);
    if (getStreamEnv().isConfigured) {
      channelId = await ensureGroupStreamChannel({
        group: group as Group,
        memberProfiles,
      });

      if (!group.stream_channel_id) {
        await supabase
          .from("groups")
          .update({ stream_channel_id: channelId })
          .eq("id", group.id);
      }
    }

    return NextResponse.json({
      channelId,
      channelType: "messaging",
      group,
      members,
      role: membership.role,
    });
  } catch (error) {
    console.error("Group chat sync failed:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to initialize group chat.",
      },
      { status: 500 }
    );
  }
}
