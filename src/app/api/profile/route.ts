import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile } from "@/lib/groups/server";
import { getStreamEnv, syncStreamUser } from "@/lib/stream/server";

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
    return NextResponse.json({ profile });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to load profile.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const existingProfile = await ensureUserProfile(supabase, user);

    const body = (await request.json()) as {
      display_name?: string;
      username?: string | null;
      bio?: string;
      interests?: string[];
      ai_profile?: Record<string, unknown>;
    };

    const updateFields: Record<string, unknown> = {};

    if (body.display_name !== undefined) {
      const displayName = String(body.display_name).trim();
      if (displayName.length < 1 || displayName.length > 80) {
        return NextResponse.json(
          { error: "Display name must be between 1 and 80 characters." },
          { status: 400 }
        );
      }
      updateFields.display_name = displayName;
    }

    if (body.username !== undefined) {
      updateFields.username =
        typeof body.username === "string" && body.username.trim().length > 0
          ? body.username.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "")
          : null;
    }

    if (body.bio !== undefined) {
      updateFields.bio = String(body.bio).trim().slice(0, 400);
    }

    if (body.interests !== undefined) {
      updateFields.interests = Array.isArray(body.interests)
        ? Array.from(
            new Set(
              body.interests
                .map((item) => String(item).trim())
                .filter((item) => item.length > 0 && item.length <= 40)
            )
          ).slice(0, 12)
        : [];
    }

    if (body.ai_profile !== undefined) {
      updateFields.ai_profile = {
        ...(existingProfile.ai_profile ?? {}),
        ...(body.ai_profile ?? {}),
      };
    }

    if (Object.keys(updateFields).length === 0) {
      return NextResponse.json({ profile: existingProfile });
    }

    const { data: updated, error: updateError } = await supabase
      .from("profiles")
      .update(updateFields)
      .eq("id", user.id)
      .select("*")
      .single();

    if (updateError) {
      return NextResponse.json(
        { error: updateError.message },
        { status: 400 }
      );
    }

    if (getStreamEnv().isConfigured) {
      try {
        await syncStreamUser(updated);
      } catch (streamErr) {
        console.warn("Stream profile sync warning:", streamErr);
      }
    }

    return NextResponse.json({ profile: updated });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to update profile.",
      },
      { status: 500 }
    );
  }
}
