"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ThemeSwitcher } from "@/components/layout/ThemeSwitcher";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (authError) {
        setError(authError.message);
        return;
      }

      router.push(nextPath);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sign in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="nb-card w-full max-w-md p-7">
      <div className="inline-flex items-center gap-2 border-2 border-black bg-[#FFEB3B] px-2.5 py-1 text-xs font-bold uppercase text-black">
        <Lock className="h-3.5 w-3.5" />
        Member Login
      </div>

      <h1 className="mt-4 text-3xl font-bold">Welcome back to MyCircle</h1>
      <p className="mt-1 text-sm">
        Sign in with your Supabase account to rejoin your group chats.
      </p>

      {error && (
        <div
          role="alert"
          className="mt-4 border-3 border-black bg-[#FF5252] p-3 text-sm font-bold text-black shadow-[4px_4px_0_#000000]"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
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
          <label htmlFor="password" className="mb-1.5 block text-sm font-bold">
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="nb-input px-3.5 py-2.5 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="nb-btn nb-btn-primary w-full px-5 py-3 text-sm"
        >
          {loading ? "Signing in..." : "Sign In"}
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      <div className="mt-6 border-t-3 border-black pt-4 text-sm dark:border-[#3F4368]">
        New to MyCircle?{" "}
        <Link href="/signup" className="font-bold underline decoration-2">
          Create an account
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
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
      <Suspense
        fallback={
          <div className="nb-card w-full max-w-md p-7">
            Loading login...
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </div>
  );
}
