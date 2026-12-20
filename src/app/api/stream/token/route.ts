import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile } from "@/lib/groups/server";
import {
  generateStreamUserToken,
  getStreamEnv,
  syncStreamUser,
} from "@/lib/stream/server";

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized: valid Supabase session required." },
        { status: 401 }
      );
    }

    const { apiKey, isConfigured } = getStreamEnv();
    if (!isConfigured) {
      return NextResponse.json(
        { error: "Stream Chat is not configured on the server." },
        { status: 500 }
      );
    }

    const profile = await ensureUserProfile(supabase, user);
    await syncStreamUser(profile);
    const token = generateStreamUserToken(user.id);

    return NextResponse.json({
      token,
      apiKey,
      user: {
        id: profile.id,
        name: profile.display_name,
        image: profile.avatar_url || undefined,
      },
    });
  } catch (error) {
    console.error("Stream token generation failed:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to generate Stream token.",
      },
      { status: 500 }
    );
  }
}
