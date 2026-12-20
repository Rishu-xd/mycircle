import type { AIProfile } from "@/lib/types";

export const PERSONAL_AI_PROMPT = `Look at everything you know about me from our conversations and ask me 3 quick clarifying questions if anything is missing about what hobbies, topics, skills, or communities I'm excited to talk about right now.

Once you have my answers, generate a single file I can save as \`me.md\` (or \`me.json\`) for MyCircle in this exact format:

\`\`\`json
{
  "display_name": "My Name or Handle",
  "headline": "Short 1-line vibe or role summary",
  "summary": "2-3 sentences describing what I enjoy talking about and building with others.",
  "interests": [
    "Interest 1",
    "Interest 2",
    "Interest 3",
    "Interest 4",
    "Interest 5"
  ],
  "vibe_tags": ["TAG_1", "TAG_2", "TAG_3"],
  "conversation_starters": [
    "A topic I'd love someone to ask me about",
    "Another icebreaker question for a group chat"
  ]
}
\`\`\`

Keep \`interests\` to 4–10 concise, clear topics (e.g. "Design Systems", "Indie Hacking", "AI & Agents", "Coffee & Cafes", "Film & Photography"). Also provide a downloadable or copyable \`me.md\` version if helpful.`;

export interface ParsedMeImport {
  display_name?: string;
  bio?: string;
  interests: string[];
  ai_profile: AIProfile;
  formatDetected: "json" | "me.md" | "text";
}

function cleanInterestList(raw: unknown[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  for (const item of raw) {
    const cleaned = String(item ?? "")
      .replace(/^[-*•\d.)\s#]+/, "")
      .replace(/^["'`]+|["'`]+$/g, "")
      .trim();
    if (!cleaned || cleaned.length > 40) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(cleaned);
    }
    if (out.length >= 12) break;
  }

  return out;
}

function parseListString(value: string): string[] {
  const trimmed = value.trim();
  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    try {
      const parsed = JSON.parse(trimmed.replace(/'/g, '"'));
      if (Array.isArray(parsed)) return cleanInterestList(parsed);
    } catch {
      return cleanInterestList(trimmed.slice(1, -1).split(","));
    }
  }
  return cleanInterestList(trimmed.split(/[,;\n|]+/));
}

function tryBuildFromJsonObject(
  obj: Record<string, unknown>,
  formatDetected: "json" | "me.md"
): ParsedMeImport | null {
  const rawInterests = Array.isArray(obj.interests)
    ? obj.interests
    : Array.isArray(obj.topics)
      ? obj.topics
      : Array.isArray(obj.tags)
        ? obj.tags
        : typeof obj.interests === "string"
          ? parseListString(obj.interests)
          : [];

  const interests = cleanInterestList(rawInterests);
  const aiObj =
    obj.ai_profile && typeof obj.ai_profile === "object"
      ? (obj.ai_profile as Record<string, unknown>)
      : obj;

  const headline =
    typeof aiObj.headline === "string" ? aiObj.headline.trim() : "";
  const summary =
    typeof aiObj.summary === "string"
      ? aiObj.summary.trim()
      : typeof obj.bio === "string"
        ? obj.bio.trim()
        : "";
  const vibeTags = Array.isArray(aiObj.vibe_tags)
    ? cleanInterestList(aiObj.vibe_tags)
    : typeof aiObj.vibe_tags === "string"
      ? parseListString(aiObj.vibe_tags)
      : [];
  const starters = Array.isArray(aiObj.conversation_starters)
    ? aiObj.conversation_starters
        .map((s) => String(s ?? "").trim())
        .filter(Boolean)
        .slice(0, 5)
    : [];

  if (interests.length === 0 && !headline && !summary) {
    return null;
  }

  return {
    display_name:
      typeof obj.display_name === "string" && obj.display_name.trim()
        ? obj.display_name.trim().slice(0, 80)
        : typeof obj.name === "string" && obj.name.trim()
          ? obj.name.trim().slice(0, 80)
          : undefined,
    bio: typeof obj.bio === "string" ? obj.bio.trim().slice(0, 400) : summary.slice(0, 400),
    interests,
    ai_profile: {
      headline: headline || undefined,
      summary: summary || undefined,
      vibe_tags: vibeTags.length > 0 ? vibeTags : undefined,
      conversation_starters: starters.length > 0 ? starters : undefined,
      generated_at: new Date().toISOString(),
    },
    formatDetected,
  };
}

function extractSectionsFromMarkdown(text: string): ParsedMeImport | null {
  const lines = text.split(/\r?\n/);

  let displayName: string | undefined;
  let headline = "";
  let summary = "";
  let interests: string[] = [];
  let vibeTags: string[] = [];
  const starters: string[] = [];

  // 1. Parse optional YAML frontmatter
  let bodyStart = 0;
  if (lines[0]?.trim() === "---") {
    const endIdx = lines.slice(1).findIndex((l) => l.trim() === "---");
    if (endIdx !== -1) {
      const fmLines = lines.slice(1, endIdx + 1);
      bodyStart = endIdx + 2;
      let currentKey = "";
      const collectedList: string[] = [];

      const flushList = () => {
        if (currentKey === "interests" || currentKey === "topics") {
          interests = cleanInterestList([...interests, ...collectedList]);
        } else if (currentKey === "vibe_tags" || currentKey === "vibes") {
          vibeTags = cleanInterestList([...vibeTags, ...collectedList]);
        }
        collectedList.length = 0;
      };

      for (const line of fmLines) {
        const kv = line.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.*)$/);
        if (kv) {
          flushList();
          currentKey = kv[1].toLowerCase();
          const val = kv[2].trim().replace(/^["']|["']$/g, "");
          if (val) {
            if (currentKey === "display_name" || currentKey === "name") {
              displayName = val;
            } else if (currentKey === "headline") {
              headline = val;
            } else if (currentKey === "summary" || currentKey === "bio") {
              summary = val;
            } else if (currentKey === "interests" || currentKey === "topics") {
              interests = cleanInterestList([...interests, ...parseListString(val)]);
            } else if (currentKey === "vibe_tags" || currentKey === "vibes") {
              vibeTags = cleanInterestList([...vibeTags, ...parseListString(val)]);
            }
          }
        } else if (/^\s*-\s+/.test(line) && currentKey) {
          collectedList.push(line.replace(/^\s*-\s+/, ""));
        }
      }
      flushList();
    }
  }

  // 2. Parse Markdown headings + bullets
  let currentSection = "";
  const summaryBuffer: string[] = [];
  const interestLines: string[] = [];
  const vibeLines: string[] = [];

  for (const line of lines.slice(bodyStart)) {
    const headingMatch = line.match(/^#{1,6}\s+(.+)$/);
    if (headingMatch) {
      const heading = headingMatch[1].trim().toLowerCase();
      if (heading.includes("interest") || heading.includes("topic") || heading.includes("hobby") || heading.includes("hobbies")) {
        currentSection = "interests";
      } else if (heading.includes("vibe") || heading.includes("trait")) {
        currentSection = "vibes";
      } else if (heading.includes("starter") || heading.includes("icebreaker") || heading.includes("question")) {
        currentSection = "starters";
      } else if (heading.includes("headline")) {
        currentSection = "headline";
      } else if (heading.includes("summary") || heading.includes("about") || heading.includes("bio")) {
        currentSection = "summary";
      } else {
        if (!displayName && /^#\s+/.test(line)) {
          const maybeName = headingMatch[1].replace(/^me\.md\s*[-–—:]?\s*/i, "").trim();
          if (maybeName && maybeName.length <= 60) {
            displayName = maybeName;
          }
        }
        currentSection = "";
      }
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("```")) continue;

    // Inline key: value lines like "Interests: AI, Design, Coffee"
    const inlineKv = trimmed.match(/^(?:[-*]\s*)?(?:\*\*)?(interests|topics|headline|summary|bio|vibe[_\s-]?tags|name|display[_\s-]?name)(?:\*\*)?\s*:\s*(.+)$/i);
    if (inlineKv) {
      const k = inlineKv[1].toLowerCase().replace(/[\s-]+/g, "_");
      const v = inlineKv[2].trim();
      if (k === "interests" || k === "topics") {
        interestLines.push(...parseListString(v));
        continue;
      }
      if (k === "vibe_tags") {
        vibeLines.push(...parseListString(v));
        continue;
      }
      if (k === "headline") {
        headline = v;
        continue;
      }
      if (k === "summary" || k === "bio") {
        summaryBuffer.push(v);
        continue;
      }
      if (k === "name" || k === "display_name") {
        displayName = v;
        continue;
      }
    }

    if (currentSection === "interests") {
      if (/^[-*•\d.)]+\s+/.test(trimmed)) {
        interestLines.push(trimmed);
      } else {
        interestLines.push(...parseListString(trimmed));
      }
    } else if (currentSection === "vibes") {
      vibeLines.push(...parseListString(trimmed));
    } else if (currentSection === "starters") {
      const cleanStarter = trimmed.replace(/^[-*•\d.)\s]+/, "").trim();
      if (cleanStarter) starters.push(cleanStarter);
    } else if (currentSection === "headline" && !headline) {
      headline = trimmed.replace(/^[-*•\s]+/, "");
    } else if (currentSection === "summary") {
      summaryBuffer.push(trimmed);
    }
  }

  interests = cleanInterestList([...interests, ...interestLines]);
  vibeTags = cleanInterestList([...vibeTags, ...vibeLines]);
  if (!summary && summaryBuffer.length > 0) {
    summary = summaryBuffer.join(" ").slice(0, 400);
  }

  // Fallback: if user pasted simple comma/line-separated interests directly
  if (interests.length === 0 && !summary && !headline) {
    const plainItems = cleanInterestList(
      text
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 2 && s.length <= 40 && !s.startsWith("#"))
    );
    if (plainItems.length > 0) {
      return {
        interests: plainItems,
        ai_profile: {
          generated_at: new Date().toISOString(),
        },
        formatDetected: "text",
      };
    }
    return null;
  }

  return {
    display_name: displayName?.slice(0, 80),
    bio: summary ? summary.slice(0, 400) : undefined,
    interests,
    ai_profile: {
      headline: headline || undefined,
      summary: summary || undefined,
      vibe_tags: vibeTags.length > 0 ? vibeTags : undefined,
      conversation_starters: starters.slice(0, 5),
      generated_at: new Date().toISOString(),
    },
    formatDetected: "me.md",
  };
}

export function parseMeDocument(
  rawText: string,
  fileName?: string
): { data: ParsedMeImport | null; error: string | null } {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      data: null,
      error: "Paste your me.md or JSON output, or upload a file first.",
    };
  }

  // 1. Try direct JSON parse
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const result = tryBuildFromJsonObject(
        parsed as Record<string, unknown>,
        "json"
      );
      if (result) return { data: result, error: null };
    }
    if (Array.isArray(parsed)) {
      const interests = cleanInterestList(parsed);
      if (interests.length > 0) {
        return {
          data: {
            interests,
            ai_profile: { generated_at: new Date().toISOString() },
            formatDetected: "json",
          },
          error: null,
        };
      }
    }
  } catch {
    // Not raw JSON — check fenced JSON inside me.md next.
  }

  // 2. Try fenced ```json ... ``` block inside me.md
  const jsonFence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (jsonFence?.[1]) {
    try {
      const parsed = JSON.parse(jsonFence[1].trim());
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const result = tryBuildFromJsonObject(
          parsed as Record<string, unknown>,
          fileName?.toLowerCase().endsWith(".json") ? "json" : "me.md"
        );
        if (result) return { data: result, error: null };
      }
    } catch {
      // Fall through to markdown parser
    }
  }

  // 3. Parse Markdown (me.md) / frontmatter / plain list
  const mdResult = extractSectionsFromMarkdown(trimmed);
  if (mdResult && (mdResult.interests.length > 0 || mdResult.ai_profile.summary || mdResult.ai_profile.headline)) {
    return { data: mdResult, error: null };
  }

  return {
    data: null,
    error:
      "Could not detect interests in that file or text. Try using the Copy AI Prompt button or include an `interests` list.",
  };
}
