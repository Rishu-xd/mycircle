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

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id: groupId } = await context.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { data: group } = await supabase.from("groups").select("created_by").eq("id", groupId).maybeSingle();
  if (!group || group.created_by !== user.id) return NextResponse.json({ error: "Owner access required." }, { status: 403 });
  const { data, error } = await supabase.from("group_join_requests").select("id, user_id, created_at, profile:profiles(display_name, username, avatar_url)").eq("group_id", groupId).eq("status", "pending").order("created_at", { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ requests: data ?? [] });
}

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

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id: groupId } = await context.params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { data: group } = await supabase.from("groups").select("*").eq("id", groupId).maybeSingle();
    if (!group || group.created_by !== user.id) return NextResponse.json({ error: "Only the owner can review requests." }, { status: 403 });
    const body = await request.json() as { request_id?: string; decision?: "approve" | "reject" };
    if (!body.request_id || !["approve", "reject"].includes(body.decision ?? "")) return NextResponse.json({ error: "Invalid review." }, { status: 400 });
    const { data: joinRequest, error } = await supabase.from("group_join_requests").select("*").eq("id", body.request_id).eq("group_id", groupId).eq("status", "pending").maybeSingle();
    if (error || !joinRequest) return NextResponse.json({ error: error?.message ?? "Request is no longer pending." }, { status: 404 });
    if (body.decision === "approve") {
      const { count } = await supabase.from("group_members").select("*", { count: "exact", head: true }).eq("group_id", groupId);
      if ((count ?? 0) >= group.max_members) return NextResponse.json({ error: "Circle capacity reached." }, { status: 409 });
      const { error: memberError } = await supabase.from("group_members").insert({ group_id: groupId, user_id: joinRequest.user_id, role: "member" });
      if (memberError && memberError.code !== "23505") return NextResponse.json({ error: memberError.message }, { status: 400 });
    }
    const { error: reviewError } = await supabase.from("group_join_requests").update({ status: body.decision === "approve" ? "approved" : "rejected", reviewed_at: new Date().toISOString() }).eq("id", joinRequest.id);
    if (reviewError) return NextResponse.json({ error: reviewError.message }, { status: 400 });
    return NextResponse.json({ reviewed: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not review request." }, { status: 500 });
  }
}
