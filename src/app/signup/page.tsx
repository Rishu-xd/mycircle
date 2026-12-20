"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ThemeSwitcher } from "@/components/layout/ThemeSwitcher";

export default function SignupPage() {
  const router = useRouter();

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (displayName.trim().length < 2) {
      setError("Display name must be at least 2 characters.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            display_name: displayName.trim(),
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (data.session) {
        router.push("/profile");
        router.refresh();
      } else {
        setNotice(
          "Account created! Check your email to confirm your address, then log in."
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sign up.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#FFFBEB] px-4 py-10 dark:bg-[#0B0C14]">
      <div className="fixed right-4 top-4 z-30">
        <ThemeSwitcher />
      </div>
      <Link
        href="/"
        className="mb-6 border-3 border-black bg-[#FFEB3B] px-4 py-1.5 text-lg font-bold text-black shadow-[4px_4px_0_#000000]"
      >
        MYCIRCLE
      </Link>

      <div className="nb-card w-full max-w-md p-7">
        <div className="inline-flex items-center gap-2 border-2 border-black bg-[#2196F3] px-2.5 py-1 text-xs font-bold uppercase text-black">
          <Sparkles className="h-3.5 w-3.5" />
          New Account
        </div>

        <h1 className="mt-4 text-3xl font-bold">Join MyCircle</h1>
        <p className="mt-1 text-sm">
          Create your profile, share your interests, and step into live circles.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 border-3 border-black bg-[#FF5252] p-3 text-sm font-bold text-black shadow-[4px_4px_0_#000000]"
          >
            {error}
          </div>
        )}

        {notice && (
          <div className="mt-4 border-3 border-black bg-[#4CAF50] p-3 text-sm font-bold text-black shadow-[4px_4px_0_#000000]">
            {notice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="displayName"
              className="mb-1.5 block text-sm font-bold"
            >
              Display name
            </label>
            <input
              id="displayName"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Alex Rivera"
              className="nb-input px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-bold">
              Email address
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="nb-input px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-sm font-bold"
            >
              Password (min 6 characters)
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="nb-input px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="nb-btn nb-btn-blue w-full px-5 py-3 text-sm"
          >
            {loading ? "Creating account..." : "Create Account"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-6 border-t-3 border-black pt-4 text-sm">
          Already have an account?{" "}
          <Link href="/login" className="font-bold underline decoration-2">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
