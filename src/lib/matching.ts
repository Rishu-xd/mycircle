export const SUGGESTED_INTERESTS = [
  "Design Systems",
  "Indie Hacking",
  "AI & Agents",
  "Frontend Craft",
  "Open Source",
  "Music Production",
  "Film & Photography",
  "Coffee & Cafes",
  "Running",
  "Gaming",
  "Book Club",
  "Startups",
  "Creative Coding",
  "Travel",
] as const;

export const GROUP_CATEGORIES = [
  "Tech & Craft",
  "Design & Art",
  "Founders",
  "Culture & Media",
  "Fitness & Outdoors",
  "General",
] as const;

export function normalizeTag(tag: string): string {
  return tag.trim().toLowerCase();
}

function tokenizeTag(tag: string): string[] {
  return tag
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2);
}

function tagsMatch(userTag: string, groupTag: string): boolean {
  const a = normalizeTag(userTag);
  const b = normalizeTag(groupTag);
  if (!a || !b) return false;
  if (a === b || a.includes(b) || b.includes(a)) return true;

  const aTokens = tokenizeTag(a);
  const bTokens = new Set(tokenizeTag(b));
  return aTokens.some((token) => bTokens.has(token));
}

export function computeGroupMatch(
  userInterests: string[],
  groupInterests: string[],
  groupCategory: string
): { score: number; shared: string[] } {
  const cleanUser = userInterests.map((i) => i.trim()).filter(Boolean);
  if (cleanUser.length === 0) {
    return { score: 0, shared: [] };
  }

  const shared = groupInterests.filter((gTag) =>
    cleanUser.some((uTag) => tagsMatch(uTag, gTag))
  );

  const categoryMatch = cleanUser.some((uTag) => tagsMatch(uTag, groupCategory))
    ? 1
    : 0;

  if (shared.length === 0 && categoryMatch === 0) {
    return { score: 0, shared: [] };
  }

  const denominator = Math.max(
    1,
    Math.min(cleanUser.length, Math.max(groupInterests.length, 1))
  );
  const rawScore = Math.round(
    ((shared.length + categoryMatch * 0.6) / denominator) * 100
  );

  return {
    score: Math.min(100, Math.max(rawScore, categoryMatch ? 35 : 25)),
    shared,
  };
}

export function buildAIProfileSuggestion(params: {
  displayName: string;
  bio: string;
  interests: string[];
}): {
  headline: string;
  summary: string;
  vibe_tags: string[];
  conversation_starters: string[];
  generated_at: string;
} {
  const { displayName, bio, interests } = params;
  const topInterests = interests.slice(0, 3);
  const interestText =
    topInterests.length > 0
      ? topInterests.join(", ")
      : "curious conversations and community building";

  return {
    headline:
      topInterests.length > 0
        ? `${topInterests[0]} enthusiast & circle regular`
        : "Curious builder looking for the right circle",
    summary: bio.trim()
      ? `${displayName} brings thoughtful energy around ${interestText}. ${bio.trim()}`
      : `${displayName} is here to connect around ${interestText}, swap ideas, and collaborate in focused small circles.`,
    vibe_tags:
      topInterests.length > 0
        ? topInterests.map((i) => i.toUpperCase())
        : ["CURIOUS", "COLLABORATIVE", "BUILDER"],
    conversation_starters: [
      topInterests[0]
        ? `What got you into ${topInterests[0]} lately?`
        : "What project or obsession is taking up your week?",
      topInterests[1]
        ? `Any favorite resources or tools for ${topInterests[1]}?`
        : "What kind of group discussions do you enjoy most?",
    ],
    generated_at: new Date().toISOString(),
  };
}
