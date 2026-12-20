"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  FileText,
  FolderOpen,
  Plus,
  Save,
  Sparkles,
  Upload,
  Users,
  X,
} from "lucide-react";
import { CopyPromptButton } from "@/components/interests/CopyPromptButton";
import { computeGroupMatch } from "@/lib/matching";
import {
  PERSONAL_AI_PROMPT,
  parseMeDocument,
  type ParsedMeImport,
} from "@/lib/me-parser";
import type { AIProfile, GroupCardData } from "@/lib/types";

export const PENDING_ME_IMPORT_KEY = "mycircle_pending_me_import";

export function PersonalAIImportCard({
  mode,
  isSignedIn = false,
  currentInterests = [],
  currentAIProfile,
  allGroups = [],
}: {
  mode: "landing" | "dashboard";
  isSignedIn?: boolean;
  currentInterests?: string[];
  currentAIProfile?: AIProfile;
  allGroups?: GroupCardData[];
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [rawText, setRawText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);

  const [interests, setInterests] = useState<string[]>(currentInterests);
  const [parsedAI, setParsedAI] = useState<AIProfile | null>(
    currentAIProfile?.headline || currentAIProfile?.summary
      ? currentAIProfile
      : null
  );
  const [parsedBio, setParsedBio] = useState<string | undefined>(undefined);
  const [formatDetected, setFormatDetected] = useState<string | null>(null);
  const [manualTag, setManualTag] = useState("");

  const [parseError, setParseError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  // Restore any me.md / JSON imported on the landing page before login/signup
  useEffect(() => {
    if (mode !== "dashboard") return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const savedDraft = window.localStorage.getItem(PENDING_ME_IMPORT_KEY);
        if (!savedDraft) return;
        const { data } = parseMeDocument(savedDraft);
        if (data && data.interests.length > 0) {
          setRawText(savedDraft);
          setInterests(data.interests);
          setParsedAI(data.ai_profile);
          setParsedBio(data.bio);
          setFormatDetected(data.formatDetected);
        }
        window.localStorage.removeItem(PENDING_ME_IMPORT_KEY);
      } catch {
        // Ignore storage errors
      }
    });
    return () => {
      active = false;
    };
  }, [mode]);

  function applyRawInput(content: string, sourceFileName?: string) {
    setRawText(content);
    if (sourceFileName) setFileName(sourceFileName);
    setSavedMessage(null);

    if (!content.trim()) {
      setParseError(null);
      setFormatDetected(null);
      return;
    }

    const { data, error } = parseMeDocument(content, sourceFileName);
    if (error || !data) {
      setParseError(error || "Could not parse input.");
      return;
    }

    setParseError(null);
    setInterests(data.interests);
    setParsedAI(data.ai_profile);
    setParsedBio(data.bio);
    setFormatDetected(data.formatDetected);

    if (mode === "landing") {
      try {
        window.localStorage.setItem(PENDING_ME_IMPORT_KEY, content);
      } catch {
        // Ignore storage errors
      }
    }
  }

  async function handleFileSelect(file: File | undefined | null) {
    if (!file) return;
    const text = await file.text();
    applyRawInput(text, file.name);
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFileSelect(file);
    } else {
      const droppedText = e.dataTransfer.getData("text/plain");
      if (droppedText) {
        applyRawInput(droppedText);
      }
    }
  }

  function removeInterest(tag: string) {
    setInterests((prev) => prev.filter((item) => item !== tag));
    setSavedMessage(null);
  }

  function addManualInterest() {
    const clean = manualTag.trim();
    if (!clean || interests.includes(clean) || interests.length >= 12) return;
    setInterests((prev) => [...prev, clean]);
    setManualTag("");
    setSavedMessage(null);
  }

  // Live calculation: how many circles the user can enter based on current/imported interests
  const circleStats = useMemo(() => {
    const scored = allGroups.map((group) => {
      const { score, shared } = computeGroupMatch(
        interests,
        group.interests ?? [],
        group.category
      );
      const canEnter =
        !group.is_member &&
        !group.is_private &&
        group.member_count < group.max_members;

      return {
        ...group,
        liveScore: score,
        liveShared: shared,
        canEnter,
      };
    });

    const enterable = scored.filter((g) => g.canEnter);
    const matchedEnterable = enterable
      .filter((g) => g.liveScore > 0)
      .sort((a, b) => b.liveScore - a.liveScore);
    const joined = scored.filter((g) => g.is_member);

    return {
      enterableCount: enterable.length,
      matchedEnterable,
      matchedCount: matchedEnterable.length,
      joinedCount: joined.length,
      enterableList: enterable.sort((a, b) => b.liveScore - a.liveScore),
    };
  }, [allGroups, interests]);

  async function handleSaveToProfile() {
    setSaving(true);
    setParseError(null);
    setSavedMessage(null);

    try {
      const payload: {
        interests: string[];
        ai_profile?: ParsedMeImport["ai_profile"];
        bio?: string;
        display_name?: string;
      } = {
        interests,
      };

      if (parsedAI) payload.ai_profile = parsedAI;
      if (parsedBio) payload.bio = parsedBio;

      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setParseError(body.error || "Failed to save interests.");
        return;
      }

      setSavedMessage(
        `Saved ${interests.length} interests! You can enter ${circleStats.enterableCount} open circle${circleStats.enterableCount === 1 ? "" : "s"} (${circleStats.matchedCount} matched to your interests).`
      );
      router.refresh();
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : "Failed to save interests."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="nb-card p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-4 border-b-3 border-black pb-5 lg:flex-row lg:items-center dark:border-[#3F4368]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="nb-badge bg-[#FFEB3B] text-black">
              <Sparkles className="h-3.5 w-3.5" />
              STEP 1 → ASK YOUR PERSONAL AI
            </span>
            <span className="nb-badge bg-[#2196F3] text-black">
              ME.MD / JSON IMPORT
            </span>
          </div>
          <h2 className="mt-2.5 text-2xl font-bold sm:text-3xl">
            Import Your Interests From Your Personal AI
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-neutral-800 dark:text-[#C5C7E0]">
            Copy our prompt into ChatGPT, Claude, or Gemini to generate your{" "}
            <code className="border border-black bg-[#FFFBEB] px-1.5 py-0.5 text-xs font-bold text-black dark:border-[#4D517A] dark:bg-[#1E2136] dark:text-[#FFEB3B]">
              me.md
            </code>{" "}
            or{" "}
            <code className="border border-black bg-[#FFFBEB] px-1.5 py-0.5 text-xs font-bold text-black dark:border-[#4D517A] dark:bg-[#1E2136] dark:text-[#FFEB3B]">
              .json
            </code>{" "}
            profile, then paste, drag &amp; drop, or browse the file below to set
            your interests and see how many circles you can enter.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <CopyPromptButton className="px-4 py-2.5 text-sm" />
          <button
            type="button"
            onClick={() => setShowPrompt((prev) => !prev)}
            className="nb-btn nb-btn-surface px-3.5 py-2.5 text-xs"
            aria-expanded={showPrompt}
          >
            <Eye className="h-4 w-4" />
            {showPrompt ? "Hide Prompt" : "View Prompt"}
            {showPrompt ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {showPrompt && (
        <div className="mt-4 border-3 border-black bg-[#FFFBEB] p-4 shadow-[4px_4px_0_#000000] dark:border-[#4D517A] dark:bg-[#1E2136]">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider">
              Prompt for your Personal AI
            </span>
            <CopyPromptButton
              label="Copy"
              variant="primary"
              className="px-3 py-1 text-xs"
            />
          </div>
          <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap break-words border-2 border-black bg-white p-3 text-xs leading-relaxed text-black dark:border-[#4D517A] dark:bg-[#0D0E18] dark:text-[#E8E9FA]">
            {PERSONAL_AI_PROMPT}
          </pre>
        </div>
      )}

      <div className="mt-5 grid gap-6 lg:grid-cols-12">
        {/* Paste / Drag & Drop / Browse Input */}
        <div className="space-y-3 lg:col-span-6">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`border-3 border-black p-4 transition-colors dark:border-[#4D517A] ${
              isDragging
                ? "bg-[#FFEB3B] text-black shadow-[6px_6px_0_#000000]"
                : "bg-[#FFFBEB] shadow-[4px_4px_0_#000000] dark:bg-[#1E2136]"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Upload className="h-4 w-4 stroke-[2.5]" />
                <span className="text-sm font-bold">
                  Drag &amp; drop <code>me.md</code> / <code>.json</code> or
                  paste below
                </span>
              </div>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="nb-btn nb-btn-surface px-3 py-1.5 text-xs"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                Browse File
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".md,.markdown,.json,.txt,application/json,text/markdown,text/plain"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  void handleFileSelect(file);
                  e.target.value = "";
                }}
              />
            </div>

            {fileName && (
              <div className="mt-2.5 flex items-center justify-between border-2 border-black bg-white px-2.5 py-1.5 text-xs font-bold text-black dark:border-[#4D517A] dark:bg-[#151726] dark:text-[#F5F5FF]">
                <span className="flex items-center gap-1.5 truncate">
                  <FileText className="h-3.5 w-3.5 shrink-0" />
                  Loaded: {fileName}
                  {formatDetected && ` (${formatDetected})`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setFileName(null);
                    setRawText("");
                    setFormatDetected(null);
                  }}
                  aria-label="Clear loaded file"
                  className="ml-2 p-0.5 hover:bg-[#FFEB3B]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <textarea
              value={rawText}
              onChange={(e) => applyRawInput(e.target.value)}
              rows={7}
              aria-label="Paste me.md or JSON content"
              placeholder={`Paste your AI-generated me.md or JSON here...\n\nExample:\n{\n  "headline": "Indie builder & synth nerd",\n  "interests": ["Design Systems", "AI & Agents", "Indie Hacking"]\n}`}
              className="nb-textarea mt-3 p-3 text-xs leading-relaxed"
            />
          </div>

          {parseError && (
            <div
              role="alert"
              className="border-3 border-black bg-[#FF5252] p-3 text-xs font-bold shadow-[4px_4px_0_#000000]"
            >
              {parseError}
            </div>
          )}

          {savedMessage && (
            <div className="flex items-center gap-2 border-3 border-black bg-[#4CAF50] p-3 text-xs font-bold shadow-[4px_4px_0_#000000]">
              <Check className="h-4 w-4 shrink-0 stroke-[3]" />
              <span>{savedMessage}</span>
            </div>
          )}
        </div>

        {/* Parsed Interests + Circles You Can Enter */}
        <div className="flex flex-col justify-between space-y-4 lg:col-span-6">
          <div className="space-y-4">
            <div className="border-3 border-black bg-[#FFFBEB] p-4 shadow-[4px_4px_0_#000000] dark:border-[#4D517A] dark:bg-[#1E2136]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider">
                  Extracted Interests ({interests.length} / 12)
                </span>
                {formatDetected && (
                  <span className="nb-badge bg-[#4CAF50] text-black">
                    PARSED {formatDetected.toUpperCase()}
                  </span>
                )}
              </div>

              {interests.length === 0 ? (
                <p className="mt-2.5 text-xs text-neutral-700 dark:text-[#B8BAD4]">
                  No interests set yet. Paste or upload your <code>me.md</code>{" "}
                  / JSON on the left, or add tags below.
                </p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  {interests.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1.5 border-2 border-black bg-[#FFEB3B] px-2.5 py-1 text-xs font-bold text-black shadow-[2px_2px_0_#000000]"
                    >
                      #{tag}
                      <button
                        type="button"
                        onClick={() => removeInterest(tag)}
                        aria-label={`Remove ${tag}`}
                        className="hover:bg-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={manualTag}
                  onChange={(e) => setManualTag(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addManualInterest();
                    }
                  }}
                  placeholder="Add or tweak an interest tag..."
                  className="nb-input px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={addManualInterest}
                  className="nb-btn nb-btn-surface px-3 py-1.5 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>

              {parsedAI?.headline && (
                <div className="mt-3 border-t-2 border-black pt-2.5 text-xs dark:border-[#4D517A]">
                  <span className="font-bold">AI Headline:</span>{" "}
                  {parsedAI.headline}
                </div>
              )}
            </div>

            {/* Circles You Can Enter Counter */}
            {mode === "dashboard" || isSignedIn ? (
              <div className="border-3 border-black bg-[#2196F3] p-4 text-black shadow-[4px_4px_0_#000000]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Users className="h-5 w-5 stroke-[2.5]" />
                    <span className="text-sm font-bold uppercase">
                      Circles You Can Enter
                    </span>
                  </div>
                  <span className="border-2 border-black bg-[#FFEB3B] px-3 py-1 text-lg font-bold leading-none text-black">
                    {circleStats.enterableCount} OPEN
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <div className="border-2 border-black bg-white p-2.5 text-black dark:border-[#4D517A] dark:bg-[#151726] dark:text-[#F5F5FF]">
                    <span className="block text-[11px] font-bold uppercase text-neutral-700 dark:text-[#B8BAD4]">
                      Interest Matches
                    </span>
                    <span className="text-2xl font-bold">
                      {circleStats.matchedCount}
                    </span>
                    <span className="ml-1 text-xs font-medium">
                      circle{circleStats.matchedCount === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="border-2 border-black bg-white p-2.5 text-black dark:border-[#4D517A] dark:bg-[#151726] dark:text-[#F5F5FF]">
                    <span className="block text-[11px] font-bold uppercase text-neutral-700 dark:text-[#B8BAD4]">
                      Already Joined
                    </span>
                    <span className="text-2xl font-bold">
                      {circleStats.joinedCount}
                    </span>
                    <span className="ml-1 text-xs font-medium">
                      circle{circleStats.joinedCount === 1 ? "" : "s"}
                    </span>
                  </div>
                </div>

                {circleStats.matchedEnterable.length > 0 ? (
                  <div className="mt-3 space-y-1.5">
                    <span className="block text-xs font-bold uppercase">
                      Top Matches Ready to Enter:
                    </span>
                    {circleStats.matchedEnterable.slice(0, 3).map((g) => (
                      <Link
                        key={g.id}
                        href={`/groups/${g.id}`}
                        className="flex items-center justify-between border-2 border-black bg-white px-3 py-2 text-xs font-bold text-black hover:bg-[#FFEB3B] dark:border-[#4D517A] dark:bg-[#151726] dark:text-[#F5F5FF] dark:hover:bg-[#FFEB3B] dark:hover:text-black"
                      >
                        <span className="truncate">{g.name}</span>
                        <span className="ml-2 shrink-0 border border-black bg-[#4CAF50] px-1.5 py-0.5 text-[11px] text-black">
                          {g.liveScore}% MATCH
                        </span>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 border-2 border-black bg-white p-2.5 text-xs font-medium text-black dark:border-[#4D517A] dark:bg-[#151726] dark:text-[#F5F5FF]">
                    {circleStats.enterableCount > 0
                      ? `No exact interest overlap yet, but ${circleStats.enterableCount} open circle${circleStats.enterableCount === 1 ? " is" : "s are"} available to enter in Discover.`
                      : "All existing circles are joined or none are open yet — create a new circle below!"}
                  </p>
                )}
              </div>
            ) : (
              <div className="border-3 border-black bg-[#FF9800] p-4 text-black shadow-[4px_4px_0_#000000]">
                <p className="text-sm font-bold">
                  See exactly how many circles you can enter right after login
                </p>
                <p className="mt-1 text-xs font-medium">
                  Your pasted <code>me.md</code> / JSON draft is saved locally
                  so it will pre-load automatically on your Dashboard once you
                  sign in.
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3">
            {mode === "dashboard" ? (
              <button
                type="button"
                onClick={handleSaveToProfile}
                disabled={saving || interests.length === 0}
                className="nb-btn nb-btn-primary w-full px-5 py-3 text-sm sm:w-auto"
              >
                <Save className="h-4 w-4" />
                {saving
                  ? "Saving Interests..."
                  : `Save ${interests.length} Interests & Sync`}
              </button>
            ) : isSignedIn ? (
              <Link
                href="/dashboard"
                className="nb-btn nb-btn-primary w-full px-5 py-3 text-sm sm:w-auto"
              >
                Apply in Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <Link
                href="/signup"
                className="nb-btn nb-btn-primary w-full px-5 py-3 text-sm sm:w-auto"
              >
                Sign Up &amp; See Matching Circles
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
