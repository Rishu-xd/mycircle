import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  getChannelIdForGroup,
  getStreamEnv,
  removeStreamChannelMember,
} from "@/lib/stream/server";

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

    const { data: group } = await supabase
      .from("groups")
      .select("id, created_by, stream_channel_id")
      .eq("id", groupId)
      .maybeSingle();

    if (!group) {
      return NextResponse.json({ error: "Circle not found." }, { status: 404 });
    }

    if (group.created_by === user.id) {
      return NextResponse.json(
        {
          error:
            "Circle creators cannot leave their own circle. Transfer or delete it instead.",
        },
        { status: 400 }
      );
    }

    const { error: deleteError } = await supabase
      .from("group_members")
      .delete()
      .eq("group_id", groupId)
      .eq("user_id", user.id);

    if (deleteError) {
      return NextResponse.json(
        { error: deleteError.message },
        { status: 400 }
      );
    }

    if (getStreamEnv().isConfigured) {
      const channelId =
        group.stream_channel_id || getChannelIdForGroup(group.id);
      await removeStreamChannelMember({ channelId, userId: user.id });
    }

    return NextResponse.json({ left: true, group_id: groupId });
  } catch (error) {
    console.error("Leave group error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to leave circle.",
      },
      { status: 500 }
    );
  }
}
