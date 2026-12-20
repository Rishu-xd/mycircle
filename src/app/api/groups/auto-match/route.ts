import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  ensureUserProfile,
  loadGroupMembers,
  loadGroupsWithMeta,
} from "@/lib/groups/server";
import {
  addStreamChannelMember,
  ensureGroupStreamChannel,
  getChannelIdForGroup,
  getStreamEnv,
} from "@/lib/stream/server";
import type { Group, Profile } from "@/lib/types";

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const profile = await ensureUserProfile(supabase, user);
    const groups = await loadGroupsWithMeta(
      supabase,
      user.id,
      profile.interests
    );

    const eligible = groups
      .filter(
        (g) =>
          !g.is_member &&
          !g.is_private &&
          g.member_count < g.max_members
      )
      .sort((a, b) => b.match_score - a.match_score);

    if (eligible.length === 0) {
      return NextResponse.json(
        {
          error:
            "No open circles left to match into. Create a new circle for your interests!",
        },
        { status: 404 }
      );
    }

    const best = eligible[0];

    const { error: insertErr } = await supabase.from("group_members").insert({
      group_id: best.id,
      user_id: user.id,
      role: "member",
    });

    if (insertErr && insertErr.code !== "23505") {
      return NextResponse.json({ error: insertErr.message }, { status: 400 });
    }

    if (getStreamEnv().isConfigured) {
      const members = await loadGroupMembers(supabase, best.id);
      const memberProfiles = members
        .map((m) => m.profile)
        .filter((p): p is Profile => Boolean(p));
      const channelId =
        best.stream_channel_id || getChannelIdForGroup(best.id);

      await ensureGroupStreamChannel({
        group: best as Group,
        memberProfiles,
      });
      await addStreamChannelMember({ channelId, profile });
    }

    return NextResponse.json({ matchedGroup: best });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Auto-match failed.",
      },
      { status: 500 }
    );
  }
}
