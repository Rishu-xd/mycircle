"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Compass,
  DoorOpen,
  Plus,
  Sparkles,
  UserCheck,
  Users,
  Wand2,
} from "lucide-react";
import { GroupCard } from "@/components/groups/GroupCard";
import { CreateGroupModal } from "@/components/groups/CreateGroupModal";
import { CopyPromptButton } from "@/components/interests/CopyPromptButton";
import { PersonalAIImportCard } from "@/components/interests/PersonalAIImportCard";
import type { GroupCardData, Profile } from "@/lib/types";

export function DashboardClient({
  profile,
  allGroups,
  myGroups,
  recommendedGroups,
}: {
  profile: Profile;
  allGroups: GroupCardData[];
  myGroups: GroupCardData[];
  recommendedGroups: GroupCardData[];
}) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [matching, setMatching] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);

  const interestMatchedCount = recommendedGroups.filter(
    (g) => g.match_score > 0
  ).length;

  async function handleAutoMatch() {
    setMatching(true);
    setMatchError(null);
    try {
      const res = await fetch("/api/groups/auto-match", { method: "POST" });
      const payload = (await res.json().catch(() => ({}))) as {
        matchedGroup?: { id: string };
        error?: string;
      };
      if (!res.ok || !payload.matchedGroup) {
        setMatchError(payload.error || "Could not match into a circle.");
        return;
      }
      router.push(`/groups/${payload.matchedGroup.id}`);
      router.refresh();
    } catch (err) {
      setMatchError(err instanceof Error ? err.message : "Auto-match failed.");
    } finally {
      setMatching(false);
    }
  }

  return (
    <div className="space-y-8">
      <section className="nb-card bg-[#FFEB3B] p-6 text-black sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <span className="nb-badge bg-white text-black">
              <UserCheck className="h-3.5 w-3.5" />
              YOUR COMMAND CENTER
            </span>
            <h1 className="mt-3 text-3xl font-bold sm:text-4xl">
              Hey, {profile.display_name}.
            </h1>
            <p className="mt-2 max-w-2xl text-sm font-medium sm:text-base">
              {profile.ai_profile?.headline
                ? profile.ai_profile.headline
                : "Copy the AI prompt below, drop your me.md or JSON profile, and see how many circles you can enter."}
            </p>

            {profile.interests.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {profile.interests.map((tag) => (
                  <span
                    key={tag}
                    className="border-2 border-black bg-white px-2.5 py-1 text-xs font-bold text-black shadow-[2px_2px_0_#000000]"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <CopyPromptButton
              label="Copy AI Prompt"
              variant="surface"
              className="px-4 py-3 text-sm"
            />
            <button
              type="button"
              onClick={handleAutoMatch}
              disabled={matching}
              className="nb-btn nb-btn-blue px-5 py-3 text-sm"
            >
              <Wand2 className="h-4 w-4" />
              {matching ? "Matching..." : "Match Me Into a Circle"}
            </button>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="nb-btn nb-btn-primary px-5 py-3 text-sm"
            >
              <Plus className="h-4 w-4" />
              New Circle
            </button>
          </div>
        </div>

        {matchError && (
          <div
            role="alert"
            className="mt-4 border-3 border-black bg-[#FF5252] p-3 text-sm font-bold shadow-[4px_4px_0_#000000]"
          >
            {matchError}
          </div>
        )}
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="nb-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider">
              Joined Circles
            </span>
            <Users className="h-5 w-5 stroke-[2.5]" />
          </div>
          <p className="mt-2 text-4xl font-bold">{myGroups.length}</p>
        </div>

        <div className="nb-card bg-[#2196F3] p-5 text-black">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider">
              Circles You Can Enter
            </span>
            <DoorOpen className="h-5 w-5 stroke-[2.5]" />
          </div>
          <p className="mt-2 text-4xl font-bold">{recommendedGroups.length}</p>
        </div>

        <div className="nb-card bg-[#4CAF50] p-5 text-black">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider">
              Interest Matches
            </span>
            <Compass className="h-5 w-5 stroke-[2.5]" />
          </div>
          <p className="mt-2 text-4xl font-bold">{interestMatchedCount}</p>
        </div>

        <div className="nb-card bg-[#FF9800] p-5 text-black">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider">
              Profile Interests
            </span>
            <Sparkles className="h-5 w-5 stroke-[2.5]" />
          </div>
          <p className="mt-2 text-4xl font-bold">{profile.interests.length}</p>
        </div>
      </section>

      <PersonalAIImportCard
        mode="dashboard"
        isSignedIn
        currentInterests={profile.interests}
        currentAIProfile={profile.ai_profile}
        allGroups={allGroups}
      />

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold">Your Active Circles</h2>
            <p className="text-sm">
              Jump straight into your live Stream group conversations.
            </p>
          </div>
          <Link
            href="/discover"
            className="nb-btn nb-btn-surface px-4 py-2 text-xs"
          >
            Explore All Circles
          </Link>
        </div>

        {myGroups.length === 0 ? (
          <div className="nb-card p-8 text-center">
            <h3 className="text-xl font-bold">
              You haven&apos;t joined a circle yet
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm">
              Import your interests above, use Match Me, discover public circles,
              or create your own circle and invite people in.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="nb-btn nb-btn-primary px-5 py-2.5 text-sm"
              >
                <Plus className="h-4 w-4" />
                Create First Circle
              </button>
              <Link
                href="/discover"
                className="nb-btn nb-btn-surface px-5 py-2.5 text-sm"
              >
                Browse Circles
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {myGroups.map((group) => (
              <GroupCard key={group.id} group={group} />
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold">
              Open Circles You Can Enter ({recommendedGroups.length})
            </h2>
            <p className="text-sm">
              Ranked dynamically against your imported interests and AI profile.
            </p>
          </div>
          <Link
            href="/profile"
            className="nb-btn nb-btn-accent-yellow px-4 py-2 text-xs"
          >
            Full Profile Editor
          </Link>
        </div>

        {recommendedGroups.length === 0 ? (
          <div className="nb-card p-6">
            <p className="text-sm font-medium">
              No additional open circles right now. Start a new circle for your
              niche!
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {recommendedGroups.slice(0, 6).map((group) => (
              <GroupCard key={group.id} group={group} />
            ))}
          </div>
        )}
      </section>

      <CreateGroupModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
