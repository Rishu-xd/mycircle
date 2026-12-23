"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Lock, MessageSquare, Sparkles, Users } from "lucide-react";
import type { GroupCardData } from "@/lib/types";

const CATEGORY_COLORS: Record<string, string> = {
  "Tech & Craft": "bg-[#2196F3]",
  "Design & Art": "bg-[#FFEB3B]",
  Founders: "bg-[#FF9800]",
  "Culture & Media": "bg-[#FF5252]",
  "Fitness & Outdoors": "bg-[#4CAF50]",
  General: "bg-[#FFFBEB]",
};

export function GroupCard({
  group,
  onJoined,
}: {
  group: GroupCardData;
  onJoined?: () => void;
}) {
  const router = useRouter();
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestPending, setRequestPending] = useState(false);

  const badgeColor = CATEGORY_COLORS[group.category] ?? "bg-[#FFEB3B]";
  const isFull = group.member_count >= group.max_members;

  async function handleJoin() {
    setJoining(true);
    setError(null);
    try {
      const res = await fetch(`/api/groups/${group.id}/join`, {
        method: "POST",
      });
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
        requested?: boolean;
      };
      if (!res.ok) {
        setError(payload.error || "Could not join circle.");
        return;
      }
      onJoined?.();
      if (payload.requested) {
        setRequestPending(true);
      } else {
        router.push(`/groups/${group.id}`);
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join circle.");
    } finally {
      setJoining(false);
    }
  }

  return (
    <article className="nb-card-interactive flex h-full flex-col justify-between p-5">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={`nb-badge ${badgeColor} text-black`}>
            {group.category}
          </span>

          <div className="flex items-center gap-1.5">
            {group.match_score > 0 && (
              <span className="nb-badge bg-[#4CAF50] text-black">
                <Sparkles className="h-3 w-3" />
                {group.match_score}% MATCH
              </span>
            )}
            {group.is_private && (
              <span className="nb-badge bg-[#FF5252] text-black">
                <Lock className="h-3 w-3" />
                PRIVATE
              </span>
            )}
          </div>
        </div>

        <h3 className="mt-3.5 text-xl font-bold leading-tight">
          {group.name}
        </h3>

        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-neutral-800 dark:text-[#C5C7E0]">
          {group.description || "A focused space to chat and collaborate."}
        </p>

        {group.interests.length > 0 && (
          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {group.interests.slice(0, 4).map((tag) => {
              const isShared = group.shared_interests.includes(tag);
              return (
                <span
                  key={tag}
                  className={`border-2 border-black px-2 py-0.5 text-xs font-bold ${
                    isShared
                      ? "bg-[#FFEB3B] text-black"
                      : "bg-[#FFFBEB] text-black dark:border-[#4D517A] dark:bg-[#1E2136] dark:text-[#E7E8FA]"
                  }`}
                >
                  #{tag}
                </span>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-5 border-t-3 border-black pt-4 dark:border-[#3F4368]">
        {error && (
          <p className="mb-3 border-2 border-black bg-[#FF5252] px-2.5 py-1.5 text-xs font-bold">
            {error}
          </p>
        )}

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-xs font-bold">
            <Users className="h-4 w-4 stroke-[2.5]" />
            <span>
              {group.member_count} / {group.max_members}
            </span>
          </div>

          {group.is_member ? (
            <Link
              href={`/groups/${group.id}`}
              className="nb-btn nb-btn-primary px-4 py-2 text-xs"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Open Chat
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : group.is_private ? (
            <Link
              href={`/groups/${group.id}`}
              className="nb-btn nb-btn-surface px-4 py-2 text-xs"
            >
              <Lock className="h-3.5 w-3.5" />
              View Details
            </Link>
          ) : requestPending ? (
            <span className="rounded-full bg-[#c0f477]/15 px-3 py-2 text-xs font-bold text-[#c0f477]">Request sent</span>
          ) : (
            <button
              type="button"
              onClick={handleJoin}
              disabled={joining || isFull}
              className="nb-btn nb-btn-blue px-4 py-2 text-xs"
            >
              {joining ? "Sending..." : isFull ? "Full" : group.requires_approval ? "Request to Join" : "Join Circle"}
              {!joining && !isFull && <ArrowRight className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
