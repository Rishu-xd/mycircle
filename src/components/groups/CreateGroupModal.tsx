"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { GROUP_CATEGORIES, SUGGESTED_INTERESTS } from "@/lib/matching";

export function CreateGroupModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated?: () => void;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>(GROUP_CATEGORIES[0]);
  const [interests, setInterests] = useState<string[]>([]);
  const [customTag, setCustomTag] = useState("");
  const [maxMembers, setMaxMembers] = useState(25);
  const [isPrivate, setIsPrivate] = useState(false);
  const [requiresApproval, setRequiresApproval] = useState(true);
  const [locationName, setLocationName] = useState("");
  const [coordinates, setCoordinates] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locationError, setLocationError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  function toggleInterest(tag: string) {
    setInterests((prev) =>
      prev.includes(tag)
        ? prev.filter((t) => t !== tag)
        : prev.length < 10
          ? [...prev, tag]
          : prev
    );
  }

  function addCustomTag() {
    const clean = customTag.trim();
    if (!clean || interests.includes(clean) || interests.length >= 10) return;
    setInterests((prev) => [...prev, clean]);
    setCustomTag("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description,
          category,
          interests,
          is_private: isPrivate,
          requires_approval: requiresApproval,
          location_name: locationName,
          latitude: coordinates?.latitude ?? null,
          longitude: coordinates?.longitude ?? null,
          max_members: maxMembers,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        group?: { id: string };
        error?: string;
      };

      if (!res.ok || !payload.group) {
        setError(payload.error || "Could not create circle.");
        return;
      }

      onCreated?.();
      onClose();
      router.push(`/groups/${payload.group.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create circle.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-circle-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto border-4 border-black bg-[#FFFBEB] p-6 shadow-[8px_8px_0_#000000] dark:border-[#4D517A] dark:bg-[#151726]">
        <div className="flex items-center justify-between border-b-3 border-black pb-4 dark:border-[#3F4368]">
          <div>
            <span className="nb-badge bg-[#FFEB3B] text-black">NEW CIRCLE</span>
            <h2 id="create-circle-title" className="mt-2 text-2xl font-bold">
              Launch a Group Chat Circle
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="nb-btn nb-btn-surface p-2"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 border-3 border-black bg-[#FF5252] p-3 text-sm font-bold shadow-[4px_4px_0_#000000]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="circle-name"
              className="mb-1.5 block text-sm font-bold"
            >
              Circle name
            </label>
            <input
              id="circle-name"
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Tokyo Design Critique"
              className="nb-input px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="circle-description"
              className="mb-1.5 block text-sm font-bold"
            >
              Description
            </label>
            <textarea
              id="circle-description"
              rows={3}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What do members talk about or build together?"
              className="nb-textarea px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="circle-category"
                className="mb-1.5 block text-sm font-bold"
              >
                Category
              </label>
              <select
                id="circle-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="nb-select px-3 py-2.5 text-sm font-bold"
              >
                {GROUP_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="circle-max"
                className="mb-1.5 block text-sm font-bold"
              >
                Max members
              </label>
              <input
                id="circle-max"
                type="number"
                min={2}
                max={500}
                value={maxMembers}
                onChange={(e) => setMaxMembers(Number(e.target.value))}
                className="nb-input px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-bold">
              Interests & topics (up to 10)
            </span>
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_INTERESTS.map((tag) => {
                const selected = interests.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleInterest(tag)}
                    className={`border-2 border-black px-2.5 py-1 text-xs font-bold transition-colors ${
                      selected
                        ? "bg-[#FFEB3B] text-black shadow-[2px_2px_0_#000000]"
                        : "bg-white text-black hover:bg-[#FFF6D6] dark:border-[#4D517A] dark:bg-[#1E2136] dark:text-[#F5F5FF] dark:hover:bg-[#2A2E4A]"
                    }`}
                  >
                    {selected ? "✓ " : "+ "}
                    {tag}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 flex gap-2">
              <input
                type="text"
                value={customTag}
                onChange={(e) => setCustomTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomTag();
                  }
                }}
                placeholder="Add custom tag..."
                className="nb-input px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={addCustomTag}
                className="nb-btn nb-btn-surface px-3 py-2 text-xs"
              >
                <Plus className="h-4 w-4" />
                Add
              </button>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-3 border-3 border-black bg-white p-3 shadow-[3px_3px_0_#000000] dark:border-[#4D517A] dark:bg-[#1E2136]">
            <input
              type="checkbox"
              checked={isPrivate}
              onChange={(e) => setIsPrivate(e.target.checked)}
              className="h-4 w-4 accent-black dark:accent-[#FF1493]"
            />
            <div>
              <span className="block text-sm font-bold">Private Circle</span>
              <span className="block text-xs text-neutral-700 dark:text-[#B8BAD4]">
                Only visible to members you add directly. Stream channel access
                remains locked to members.
              </span>
            </div>
          </label>

          <label className="block text-sm font-bold">Neighborhood or city
            <input value={locationName} onChange={(e) => setLocationName(e.target.value)} placeholder="e.g. Mission District, San Francisco" className="nb-input mt-1 w-full px-3 py-2 font-normal" />
          </label>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button type="button" onClick={() => { setLocationError(""); if (!navigator.geolocation) { setLocationError("Location is not available in this browser."); return; } navigator.geolocation.getCurrentPosition((position) => setCoordinates({ latitude: position.coords.latitude, longitude: position.coords.longitude }), () => setLocationError("Could not read your location. You can still add a neighborhood name."), { enableHighAccuracy: false, timeout: 8000 }); }} className="rounded-xl border border-black/15 px-3 py-2 font-bold hover:bg-[#FFEB3B]">{coordinates ? "✓ Map pin added" : "Add my map pin"}</button>
            <span className="text-neutral-500">The pin is visible on local discovery for this circle.</span>
            {locationError && <span role="alert" className="text-[#d43d55]">{locationError}</span>}
          </div>
          <label className="flex cursor-pointer items-center gap-3 border-3 border-black bg-[#FFEB3B] p-3 text-black shadow-[3px_3px_0_#000000]">
            <input type="checkbox" checked={requiresApproval} onChange={(e) => setRequiresApproval(e.target.checked)} className="h-4 w-4" />
            <span className="text-sm font-bold">Owner approves every new member</span>
          </label>

          <div className="flex justify-end gap-3 border-t-3 border-black pt-4 dark:border-[#3F4368]">
            <button
              type="button"
              onClick={onClose}
              className="nb-btn nb-btn-surface px-4 py-2.5 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="nb-btn nb-btn-primary px-5 py-2.5 text-sm"
            >
              {submitting ? "Creating Circle..." : "Create & Open Chat"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
