"use client";

import React, { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { GROUP_CATEGORIES } from "@/lib/matching";
import { GroupCard } from "@/components/groups/GroupCard";
import { CreateGroupModal } from "@/components/groups/CreateGroupModal";
import type { GroupCardData } from "@/lib/types";

export function DiscoverClient({
  initialGroups,
}: {
  initialGroups: GroupCardData[];
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("ALL");
  const [onlyJoined, setOnlyJoined] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialGroups
      .filter((group) => {
        if (onlyJoined && !group.is_member) return false;
        if (category !== "ALL" && group.category !== category) return false;
        if (!q) return true;

        const haystack = [
          group.name,
          group.description,
          group.category,
          ...(group.interests ?? []),
        ]
          .join(" ")
          .toLowerCase();

        return haystack.includes(q);
      })
      .sort((a, b) => b.match_score - a.match_score);
  }, [category, initialGroups, onlyJoined, query]);

  return (
    <div className="space-y-6">
      <div className="nb-card bg-[#2196F3] p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <span className="nb-badge bg-white text-black">DISCOVER</span>
            <h1 className="mt-2 text-3xl font-bold sm:text-4xl">
              Find Your Circle
            </h1>
            <p className="mt-1 text-sm font-medium">
              Search open circles, filter by category, or launch a new group
              chat.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="nb-btn nb-btn-primary px-5 py-3 text-sm"
          >
            <Plus className="h-4 w-4" />
            Create Circle
          </button>
        </div>
      </div>

      <div className="nb-card bg-white p-4">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by circle name, topic, or #interest..."
              aria-label="Search circles"
              className="nb-input py-2.5 pl-10 pr-3.5 text-sm"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Filter by category"
              className="nb-select px-3 py-2.5 text-sm font-bold"
            >
              <option value="ALL">All Categories</option>
              {GROUP_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center md:col-span-3">
            <button
              type="button"
              onClick={() => setOnlyJoined((prev) => !prev)}
              className={`nb-btn w-full px-3 py-2.5 text-sm ${
                onlyJoined
                  ? "bg-[#FFEB3B] text-black shadow-[4px_4px_0_#000000]"
                  : "nb-btn-surface"
              }`}
            >
              {onlyJoined ? "Showing: Joined Only" : "Showing: All Visible"}
            </button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="nb-card bg-white p-10 text-center">
          <h2 className="text-2xl font-bold">No matching circles found</h2>
          <p className="mx-auto mt-2 max-w-md text-sm">
            Try clearing your search filters or create a brand-new circle around
            this topic.
          </p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="nb-btn nb-btn-accent-yellow mt-5 px-5 py-2.5 text-sm"
          >
            <Plus className="h-4 w-4" />
            Create This Circle
          </button>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((group) => (
            <GroupCard key={group.id} group={group} />
          ))}
        </div>
      )}

      <CreateGroupModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
