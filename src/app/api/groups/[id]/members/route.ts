import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { loadGroupMembers } from "@/lib/groups/server";
import {
  addStreamChannelMember,
  ensureGroupStreamChannel,
  getChannelIdForGroup,
  getStreamEnv,
} from "@/lib/stream/server";
import type { Group, Profile } from "@/lib/types";

export async function POST(
  request: Request,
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

    if (groupError || !group) {
      return NextResponse.json({ error: "Circle not found." }, { status: 404 });
    }

    if (group.created_by !== user.id) {
      return NextResponse.json(
        { error: "Only the circle owner can add members directly." },
        { status: 403 }
      );
    }

    const body = (await request.json()) as { identifier?: string };
    const identifier = (body.identifier ?? "").trim();
    if (!identifier) {
      return NextResponse.json(
        { error: "Provide a username or display name." },
        { status: 400 }
      );
    }

    const cleanUsername = identifier
      .replace(/^@/, "")
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "");

    let targetProfile = null;
    if (cleanUsername) {
      const { data: byUsername, error: usernameErr } = await supabase
        .from("profiles")
        .select("*")
        .eq("username", cleanUsername)
        .limit(1)
        .maybeSingle();
      if (usernameErr) {
        return NextResponse.json({ error: usernameErr.message }, { status: 400 });
      }
      targetProfile = byUsername;
    }

    if (!targetProfile) {
      const { data: byName, error: nameErr } = await supabase
        .from("profiles")
        .select("*")
        .ilike("display_name", identifier)
        .limit(1)
        .maybeSingle();
      if (nameErr) {
        return NextResponse.json({ error: nameErr.message }, { status: 400 });
      }
      targetProfile = byName;
    }
    if (!targetProfile) {
      return NextResponse.json(
        { error: `No member found matching "${identifier}".` },
        { status: 404 }
      );
    }

    const { count } = await supabase
      .from("group_members")
      .select("*", { count: "exact", head: true })
      .eq("group_id", groupId);

    if ((count ?? 0) >= group.max_members) {
      return NextResponse.json(
        { error: "Circle capacity reached." },
        { status: 409 }
      );
    }

    const { error: insertErr } = await supabase.from("group_members").insert({
      group_id: groupId,
      user_id: targetProfile.id,
      role: "member",
    });

    if (insertErr && insertErr.code !== "23505") {
      return NextResponse.json({ error: insertErr.message }, { status: 400 });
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
      await addStreamChannelMember({
        channelId,
        profile: targetProfile as Profile,
      });
    }

    return NextResponse.json({ added: true, member: targetProfile });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to add member.",
      },
      { status: 500 }
    );
  }
}
