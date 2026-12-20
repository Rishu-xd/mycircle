"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import { PERSONAL_AI_PROMPT } from "@/lib/me-parser";

export function CopyPromptButton({
  className = "",
  label = "Copy AI Prompt",
  variant = "yellow",
}: {
  className?: string;
  label?: string;
  variant?: "yellow" | "primary" | "blue" | "surface";
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(PERSONAL_AI_PROMPT);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = PERSONAL_AI_PROMPT;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }

    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  }

  const variantClass =
    variant === "primary"
      ? "nb-btn-primary"
      : variant === "blue"
        ? "nb-btn-blue"
        : variant === "surface"
          ? "nb-btn-surface"
          : "nb-btn-accent-yellow";

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`nb-btn ${variantClass} ${className}`}
    >
      {copied ? (
        <>
          <Check className="h-4 w-4 stroke-[3]" />
          <span>Prompt Copied!</span>
        </>
      ) : (
        <>
          <Copy className="h-4 w-4 stroke-[2.5]" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}
