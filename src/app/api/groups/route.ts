import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile, loadGroupsWithMeta } from "@/lib/groups/server";
import {
  ensureGroupStreamChannel,
  getChannelIdForGroup,
  getStreamEnv,
} from "@/lib/stream/server";
import type { Group } from "@/lib/types";

export async function GET() {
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

    return NextResponse.json({ groups });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to load groups.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as {
      name?: string;
      description?: string;
      category?: string;
      interests?: string[];
      is_private?: boolean;
      max_members?: number;
      requires_approval?: boolean;
      location_name?: string;
      latitude?: number | null;
      longitude?: number | null;
    };

    const name = (body.name ?? "").trim();
    if (name.length < 2 || name.length > 80) {
      return NextResponse.json(
        { error: "Circle name must be between 2 and 80 characters." },
        { status: 400 }
      );
    }

    const description = (body.description ?? "").trim().slice(0, 500);
    const category = (body.category ?? "General").trim().slice(0, 40) || "General";
    const interests = Array.isArray(body.interests)
      ? Array.from(
          new Set(
            body.interests
              .map((tag) => String(tag).trim())
              .filter((tag) => tag.length > 0 && tag.length <= 40)
          )
        ).slice(0, 10)
      : [];
    const isPrivate = Boolean(body.is_private);
    const requiresApproval = body.requires_approval !== false;
    const locationName = (body.location_name ?? "").trim().slice(0, 120) || null;
    const latitude = typeof body.latitude === "number" && Number.isFinite(body.latitude) ? Math.max(-90, Math.min(90, body.latitude)) : null;
    const longitude = typeof body.longitude === "number" && Number.isFinite(body.longitude) ? Math.max(-180, Math.min(180, body.longitude)) : null;
    const maxMembers = Math.min(
      500,
      Math.max(2, Number(body.max_members) || 25)
    );

    const profile = await ensureUserProfile(supabase, user);

    const groupId = crypto.randomUUID();
    const streamChannelId = getChannelIdForGroup(groupId);

    const { data: createdGroup, error: createError } = await supabase
      .from("groups")
      .insert({
        id: groupId,
        name,
        description,
        category,
        interests,
        is_private: isPrivate,
        requires_approval: requiresApproval,
        location_name: locationName,
        latitude,
        longitude,
        max_members: maxMembers,
        created_by: user.id,
        stream_channel_id: streamChannelId,
      })
      .select("*")
      .single();

    if (createError || !createdGroup) {
      return NextResponse.json(
        { error: createError?.message || "Could not create group." },
        { status: 400 }
      );
    }

    const { error: memberError } = await supabase
      .from("group_members")
      .insert({
        group_id: createdGroup.id,
        user_id: user.id,
        role: "owner",
      });

    if (memberError) {
      await supabase.from("groups").delete().eq("id", createdGroup.id);
      return NextResponse.json(
        { error: memberError.message },
        { status: 400 }
      );
    }

    if (getStreamEnv().isConfigured) {
      try {
        await ensureGroupStreamChannel({
          group: createdGroup as Group,
          memberProfiles: [profile],
        });
      } catch (streamError) {
        // Roll back group creation if Stream channel sync fails so DB & Stream stay consistent.
        await supabase.from("groups").delete().eq("id", createdGroup.id);
        throw streamError;
      }
    }

    return NextResponse.json({ group: createdGroup }, { status: 201 });
  } catch (error) {
    console.error("Group creation failed:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to create circle.",
      },
      { status: 500 }
    );
  }
}
