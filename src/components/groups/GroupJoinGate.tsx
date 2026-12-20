"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Lock, Users } from "lucide-react";
import type { Group } from "@/lib/types";

export function GroupJoinGate({
  group,
  memberCount,
}: {
  group: Group;
  memberCount: number;
}) {
  const router = useRouter();
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isFull = memberCount >= group.max_members;

  async function handleJoin() {
    setJoining(true);
    setError(null);
    try {
      const res = await fetch(`/api/groups/${group.id}/join`, {
        method: "POST",
      });
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!res.ok) {
        setError(payload.error || "Unable to join circle.");
        return;
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to join circle.");
    } finally {
      setJoining(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl py-8">
      <div className="nb-card p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="nb-badge bg-[#FFEB3B] text-black">
            {group.category}
          </span>
          <span className="nb-badge bg-[#2196F3] text-black">
            <Users className="h-3.5 w-3.5" />
            {memberCount} / {group.max_members} MEMBERS
          </span>
        </div>

        <h1 className="mt-4 text-3xl font-bold">{group.name}</h1>
        <p className="mt-2 text-sm leading-relaxed text-neutral-800 dark:text-[#C5C7E0]">
          {group.description ||
            "Join this circle to unlock real-time chat and member presence."}
        </p>

        {group.interests.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {group.interests.map((tag) => (
              <span
                key={tag}
                className="border-2 border-black bg-[#FFFBEB] px-2.5 py-1 text-xs font-bold text-black dark:border-[#4D517A] dark:bg-[#1E2136] dark:text-[#E7E8FA]"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        <div className="mt-6 border-3 border-black bg-[#FFFBEB] p-4 dark:border-[#4D517A] dark:bg-[#1E2136]">
          <p className="text-sm font-bold">
            Members-Only Stream Channel
          </p>
          <p className="mt-1 text-xs text-neutral-700 dark:text-[#B8BAD4]">
            Conversations and member presence are restricted to verified
            circle members.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 border-3 border-black bg-[#FF5252] p-3 text-sm font-bold"
          >
            {error}
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/discover"
            className="nb-btn nb-btn-surface px-4 py-2.5 text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Discover
          </Link>

          {group.is_private ? (
            <span className="nb-badge bg-[#FF5252] px-4 py-2.5 text-sm text-black">
              <Lock className="h-4 w-4" />
              Invite Required
            </span>
          ) : (
            <button
              type="button"
              onClick={handleJoin}
              disabled={joining || isFull}
              className="nb-btn nb-btn-primary px-5 py-2.5 text-sm"
            >
              {joining
                ? "Joining Circle..."
                : isFull
                  ? "Circle Full"
                  : "Join Circle & Enter Chat"}
              {!joining && !isFull && <ArrowRight className="h-4 w-4" />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
