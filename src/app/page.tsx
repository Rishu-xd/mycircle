import Link from "next/link";
import { ArrowRight, MessageSquare, ShieldCheck, Sparkles, Users } from "lucide-react";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { getStreamEnv } from "@/lib/stream/server";
import { ensureUserProfile, loadGroupsWithMeta } from "@/lib/groups/server";
import { CopyPromptButton } from "@/components/interests/CopyPromptButton";
import { PersonalAIImportCard } from "@/components/interests/PersonalAIImportCard";
import { ThemeSwitcher } from "@/components/layout/ThemeSwitcher";
import type { GroupCardData } from "@/lib/types";
import { CircleLogo } from "@/components/brand/CircleLogo";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabaseEnv = getSupabaseEnv();
  const streamEnv = getStreamEnv();

  let isSignedIn = false;
  let currentInterests: string[] = [];
  let allGroups: GroupCardData[] = [];

  if (supabaseEnv.isConfigured) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    isSignedIn = Boolean(user);

    if (user) {
      const profile = await ensureUserProfile(supabase, user);
      currentInterests = profile.interests ?? [];
      allGroups = await loadGroupsWithMeta(
        supabase,
        user.id,
        currentInterests
      );
    }
  }

  return (
    <div className="min-h-screen overflow-hidden bg-[#171824] text-[#f6f5ff]">
      <header className="border-b border-white/5 bg-[#1d1e2b] text-[#f6f5ff]">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5 rounded-xl bg-[#a99cff] px-3.5 py-2 font-bold text-[#242439]">
            <CircleLogo className="h-6 w-6" />
            <span className="text-xl tracking-tight">MYCIRCLE</span>
          </div>

          <div className="flex items-center gap-3">
            {isSignedIn ? (
              <Link
                href="/dashboard"
              className="rounded-xl bg-[#c0f477] px-4 py-2 text-sm font-bold text-[#242439]"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                className="rounded-xl bg-white/5 px-4 py-2 text-sm font-bold text-white"
                >
                  Login
                </Link>
                <Link
                  href="/signup"
                className="rounded-xl bg-[#a99cff] px-4 py-2 text-sm font-bold text-[#242439]"
                >
                  Join Free
                </Link>
              </>
            )}
            <ThemeSwitcher />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              name: "MyCircle",
              url: process.env.NEXT_PUBLIC_SITE_URL || "https://mycircle.app",
              description: "Discover local circles built around the things you love and meet your people nearby.",
              potentialAction: {
                "@type": "SearchAction",
                target: `${process.env.NEXT_PUBLIC_SITE_URL || "https://mycircle.app"}/discover?q={search_term_string}`,
                "query-input": "required name=search_term_string",
              },
            }).replace(/</g, "\\u003c"),
          }}
        />
        {!supabaseEnv.isConfigured && (
          <div className="mb-10 border-4 border-black bg-[#FF5252] p-5 text-black shadow-[6px_6px_0_#000000]">
            <h2 className="text-xl font-bold">
              Supabase Environment Setup Needed
            </h2>
            <p className="mt-1 break-words text-sm font-medium">
              Add <code className="break-all">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
              <code className="break-all">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> (or{" "}
              <code className="break-all">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>) to{" "}
              <code className="break-all">.env.local</code>, and run{" "}
              <code className="break-all">supabase/migrations/001_initial_schema.sql</code> in your
              Supabase project. Stream Chat is{" "}
              {streamEnv.isConfigured ? "already configured" : "not configured"}.
            </p>
          </div>
        )}

        <section className="relative grid items-start gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="inline-block border-3 border-black bg-[#FF9800] px-3 py-1 text-xs font-bold uppercase tracking-wider text-black shadow-[3px_3px_0_#000000]">
              Interest-Matched Group Chat
            </div>

            <h1 className="mt-5 text-4xl font-bold leading-[1.02] sm:text-6xl">
              SMALL CIRCLES.
              <span className="mt-1 block w-fit border-3 border-black bg-[#FFEB3B] px-2 py-1 text-black shadow-[6px_6px_0_#000000]">
                REAL CONVERSATIONS.
              </span>
            </h1>

            <p className="mt-6 max-w-xl text-lg leading-relaxed">
              MyCircle pairs you with focused interest groups using your profile
              and AI vibe traits, then connects you in fast, real-time group
              chat powered by Stream Chat and Supabase.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href={isSignedIn ? "/dashboard" : "/signup"}
                className="nb-btn nb-btn-primary px-6 py-3.5 text-base"
              >
                {isSignedIn ? "Go to Your Circles" : "Create Your Circle"}
                <ArrowRight className="h-5 w-5" />
              </Link>
              <CopyPromptButton
                label="Copy AI Prompt (me.md)"
                variant="yellow"
                className="px-6 py-3.5 text-base"
              />
              <Link
                href={isSignedIn ? "/discover" : "/login"}
                className="nb-btn nb-btn-surface px-6 py-3.5 text-base"
              >
                {isSignedIn ? "Browse Open Circles" : "Sign In"}
              </Link>
            </div>
          </div>

          <div className="grid gap-5 lg:col-span-5">
            <div className="nb-card bg-[#2196F3] p-6 text-black">
              <div className="flex items-center justify-between">
                <span className="border-2 border-black bg-white px-2.5 py-1 text-xs font-bold uppercase text-black">
                  LIVE DEMO PREVIEW
                </span>
                <span className="border-2 border-black bg-[#4CAF50] px-2.5 py-1 text-xs font-bold text-black">
                  4 ONLINE
                </span>
              </div>
              <h2 className="mt-4 text-2xl font-bold">
                Weekend Indie Builders
              </h2>
              <p className="mt-1 text-sm font-medium">
                Shipping side projects, design critiques, and coffee logs.
              </p>

              <div className="mt-5 space-y-3">
                <div className="border-3 border-black bg-white p-3 text-black shadow-[4px_4px_0_#000000] dark:border-[#4D517A] dark:bg-[#161827] dark:text-[#F5F5FF]">
                  <p className="text-xs font-bold">MAYA · 10:14 AM</p>
                  <p className="mt-0.5 text-sm">
                    Just pushed the sharp-corner UI kit! Who wants to test?
                  </p>
                </div>
                <div className="ml-6 border-3 border-black bg-[#FFEB3B] p-3 text-black shadow-[4px_4px_0_#000000]">
                  <p className="text-xs font-bold">YOU · 10:15 AM</p>
                  <p className="mt-0.5 text-sm">
                    Jumping in right now — loving the bold contrast.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="mt-14">
          <PersonalAIImportCard
            mode="landing"
            isSignedIn={isSignedIn}
            currentInterests={currentInterests}
            allGroups={allGroups}
          />
        </div>

        <section className="mt-16 grid gap-6 md:grid-cols-3">
          <div className="nb-card bg-white p-6 dark:bg-[#151726]">
            <div className="inline-flex border-3 border-black bg-[#FFEB3B] p-2.5 text-black shadow-[3px_3px_0_#000000]">
              <Sparkles className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-xl font-bold">Interest & AI Matching</h3>
            <p className="mt-2 text-sm leading-relaxed dark:text-[#C5C7E0]">
              Define your interests and AI profile summary in Supabase to get
              matched into the most relevant circles automatically.
            </p>
          </div>

          <div className="nb-card bg-white p-6 dark:bg-[#151726]">
            <div className="inline-flex border-3 border-black bg-[#4CAF50] p-2.5 text-black shadow-[3px_3px_0_#000000]">
              <MessageSquare className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-xl font-bold">Real-Time Stream Chat</h3>
            <p className="mt-2 text-sm leading-relaxed dark:text-[#C5C7E0]">
              Instant message delivery, typing indicators, live online presence,
              read receipts, and persistent history out of the box.
            </p>
          </div>

          <div className="nb-card bg-white p-6 dark:bg-[#151726]">
            <div className="inline-flex border-3 border-black bg-[#FF5252] p-2.5 text-black shadow-[3px_3px_0_#000000]">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-xl font-bold">Server-Verified Access</h3>
            <p className="mt-2 text-sm leading-relaxed dark:text-[#C5C7E0]">
              Supabase RLS and server-side token minting keep private group
              channels locked strictly to verified circle members.
            </p>
          </div>
        </section>

        <section className="nb-card mt-12 p-6 sm:flex sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="border-3 border-black bg-[#2196F3] p-3 text-black shadow-[3px_3px_0_#000000]">
              <Users className="h-7 w-7" />
            </div>
            <div>
              <h3 className="text-xl font-bold">
                Ready to start your own circle?
              </h3>
              <p className="text-sm dark:text-[#C5C7E0]">
                Sign up in seconds, pick your interests, and open a live room.
              </p>
            </div>
          </div>
          <Link
            href={isSignedIn ? "/discover" : "/signup"}
            className="nb-btn nb-btn-accent-yellow mt-4 px-5 py-3 text-sm sm:mt-0"
          >
            {isSignedIn ? "Explore Circles" : "Get Started"}
          </Link>
        </section>
      </main>
    </div>
  );
}
