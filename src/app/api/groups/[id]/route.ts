import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { loadGroupMembers } from "@/lib/groups/server";
import {
  deleteGroupStreamChannel,
  getChannelIdForGroup,
  getStreamEnv,
} from "@/lib/stream/server";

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

    const { data: group, error: groupError } = await supabase
      .from("groups")
      .select("*")
      .eq("id", groupId)
      .maybeSingle();

    if (groupError) {
      return NextResponse.json({ error: groupError.message }, { status: 400 });
    }
    if (!group) {
      return NextResponse.json({ error: "Circle not found." }, { status: 404 });
    }

    const members = await loadGroupMembers(supabase, groupId);
    const membership = members.find((m) => m.user_id === user.id) ?? null;

    return NextResponse.json({
      group,
      members,
      is_member: Boolean(membership),
      user_role: membership?.role ?? null,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to load circle.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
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
      .select("id, created_by, stream_channel_id")
      .eq("id", groupId)
      .maybeSingle();

    if (groupError) {
      return NextResponse.json({ error: groupError.message }, { status: 400 });
    }
    if (!group) {
      return NextResponse.json({ error: "Circle not found." }, { status: 404 });
    }
    if (group.created_by !== user.id) {
      return NextResponse.json(
        { error: "Only the circle owner can delete this circle." },
        { status: 403 }
      );
    }

    const channelId =
      group.stream_channel_id || getChannelIdForGroup(group.id);

    const { error: deleteError } = await supabase
      .from("groups")
      .delete()
      .eq("id", groupId);

    if (deleteError) {
      return NextResponse.json({ error: deleteError.message }, { status: 400 });
    }

    if (getStreamEnv().isConfigured) {
      try {
        await deleteGroupStreamChannel(channelId);
      } catch (streamErr) {
        console.warn("Stream channel cleanup warning:", streamErr);
      }
    }

    return NextResponse.json({ deleted: true, group_id: groupId });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to delete circle.",
      },
      { status: 500 }
    );
  }
}
