"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Plus, Save, Sparkles, Wand2 } from "lucide-react";
import {
  SUGGESTED_INTERESTS,
  buildAIProfileSuggestion,
} from "@/lib/matching";
import type { Profile } from "@/lib/types";

export function ProfileClient({ initialProfile }: { initialProfile: Profile }) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(initialProfile.display_name);
  const [username, setUsername] = useState(initialProfile.username ?? "");
  const [bio, setBio] = useState(initialProfile.bio ?? "");
  const [interests, setInterests] = useState<string[]>(
    initialProfile.interests ?? []
  );
  const [customInterest, setCustomInterest] = useState("");

  const [aiHeadline, setAiHeadline] = useState(
    initialProfile.ai_profile?.headline ?? ""
  );
  const [aiSummary, setAiSummary] = useState(
    initialProfile.ai_profile?.summary ?? ""
  );
  const [aiVibeTags, setAiVibeTags] = useState(
    (initialProfile.ai_profile?.vibe_tags ?? []).join(", ")
  );
  const [aiStarter, setAiStarter] = useState(
    (initialProfile.ai_profile?.conversation_starters ?? []).join("\n")
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  function toggleInterest(tag: string) {
    setInterests((prev) =>
      prev.includes(tag)
        ? prev.filter((item) => item !== tag)
        : prev.length < 12
          ? [...prev, tag]
          : prev
    );
  }

  function addCustomInterest() {
    const clean = customInterest.trim();
    if (!clean || interests.includes(clean) || interests.length >= 12) return;
    setInterests((prev) => [...prev, clean]);
    setCustomInterest("");
  }

  function handleGenerateAIDraft() {
    const draft = buildAIProfileSuggestion({
      displayName: displayName.trim() || "Member",
      bio,
      interests,
    });
    setAiHeadline(draft.headline);
    setAiSummary(draft.summary);
    setAiVibeTags(draft.vibe_tags.join(", "));
    setAiStarter(draft.conversation_starters.join("\n"));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedNotice(null);

    try {
      const aiProfilePayload = {
        headline: aiHeadline.trim(),
        summary: aiSummary.trim(),
        vibe_tags: aiVibeTags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        conversation_starters: aiStarter
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
        generated_at: new Date().toISOString(),
      };

      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: displayName,
          username: username || null,
          bio,
          interests,
          ai_profile: aiProfilePayload,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!res.ok) {
        setError(payload.error || "Failed to save profile.");
        return;
      }

      setSavedNotice("Profile saved to Supabase and synced to Stream Chat.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="nb-card bg-[#FF9800] p-6 text-black">
        <span className="nb-badge bg-white text-black">IDENTITY & MATCHING</span>
        <h1 className="mt-2 text-3xl font-bold sm:text-4xl">
          Your Profile & AI Circle Card
        </h1>
        <p className="mt-1 text-sm font-medium">
          Your interests and AI-generated profile power circle recommendations
          in Supabase and sync your display name to Stream Chat.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="border-3 border-black bg-[#FF5252] p-4 text-sm font-bold shadow-[4px_4px_0_#000000]"
        >
          {error}
        </div>
      )}

      {savedNotice && (
        <div className="flex items-center gap-2 border-3 border-black bg-[#4CAF50] p-4 text-sm font-bold shadow-[4px_4px_0_#000000]">
          <Check className="h-4 w-4 stroke-[3]" />
          {savedNotice}
        </div>
      )}

      <form onSubmit={handleSave} className="grid gap-6 lg:grid-cols-12">
        <div className="nb-card space-y-5 p-6 lg:col-span-7">
          <h2 className="text-2xl font-bold">Core Profile & Interests</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="display-name"
                className="mb-1.5 block text-sm font-bold"
              >
                Display name
              </label>
              <input
                id="display-name"
                type="text"
                required
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="nb-input px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="username"
                className="mb-1.5 block text-sm font-bold"
              >
                Handle (optional, for private invites)
              </label>
              <input
                id="username"
                type="text"
                maxLength={40}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="alex_rivera"
                className="nb-input px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="bio" className="mb-1.5 block text-sm font-bold">
              Short bio
            </label>
            <textarea
              id="bio"
              rows={3}
              maxLength={400}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="What are you building, learning, or obsessed with right now?"
              className="nb-textarea px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <span className="mb-2 block text-sm font-bold">
              Interests ({interests.length} / 12)
            </span>
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_INTERESTS.map((tag) => {
                const selected = interests.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleInterest(tag)}
                    className={`border-2 border-black px-2.5 py-1 text-xs font-bold ${
                      selected
                        ? "bg-[#FFEB3B] text-black shadow-[2px_2px_0_#000000]"
                        : "bg-[#FFFBEB] text-black hover:bg-white dark:border-[#4D517A] dark:bg-[#1E2136] dark:text-[#F5F5FF] dark:hover:bg-[#2A2E4A]"
                    }`}
                  >
                    {selected ? "✓ " : "+ "}
                    {tag}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={customInterest}
                onChange={(e) => setCustomInterest(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomInterest();
                  }
                }}
                placeholder="Add custom interest..."
                className="nb-input px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={addCustomInterest}
                className="nb-btn nb-btn-surface px-3 py-2 text-xs"
              >
                <Plus className="h-4 w-4" />
                Add
              </button>
            </div>
          </div>
        </div>

        <div className="nb-card-paper flex flex-col justify-between space-y-5 p-6 lg:col-span-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5" />
                <h2 className="text-2xl font-bold">Submitted AI Profile</h2>
              </div>
              <button
                type="button"
                onClick={handleGenerateAIDraft}
                className="nb-btn nb-btn-accent-yellow px-3 py-1.5 text-xs"
              >
                <Wand2 className="h-3.5 w-3.5" />
                Auto-Fill Draft
              </button>
            </div>

            <div>
              <label
                htmlFor="ai-headline"
                className="mb-1.5 block text-xs font-bold uppercase"
              >
                AI Headline
              </label>
              <input
                id="ai-headline"
                type="text"
                value={aiHeadline}
                onChange={(e) => setAiHeadline(e.target.value)}
                placeholder="e.g., Creative technologist & indie maker"
                className="nb-input px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="ai-summary"
                className="mb-1.5 block text-xs font-bold uppercase"
              >
                AI Profile Summary
              </label>
              <textarea
                id="ai-summary"
                rows={4}
                value={aiSummary}
                onChange={(e) => setAiSummary(e.target.value)}
                placeholder="Paste or generate your AI summary..."
                className="nb-textarea px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="ai-vibe"
                className="mb-1.5 block text-xs font-bold uppercase"
              >
                Vibe Tags (comma-separated)
              </label>
              <input
                id="ai-vibe"
                type="text"
                value={aiVibeTags}
                onChange={(e) => setAiVibeTags(e.target.value)}
                placeholder="CURIOUS, BUILDER, NIGHT OWL"
                className="nb-input px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="ai-starters"
                className="mb-1.5 block text-xs font-bold uppercase"
              >
                Conversation Starters (one per line)
              </label>
              <textarea
                id="ai-starters"
                rows={2}
                value={aiStarter}
                onChange={(e) => setAiStarter(e.target.value)}
                placeholder="Ask me about my latest design system experiments"
                className="nb-textarea px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="nb-btn nb-btn-primary w-full px-5 py-3 text-sm"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving & Syncing..." : "Save Profile & Sync"}
          </button>
        </div>
      </form>
    </div>
  );
}
