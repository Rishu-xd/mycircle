"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { Compass, MapPin, Plus, Search, ShieldCheck, Users, X, Check, Map as MapIcon } from "lucide-react";
import { GROUP_CATEGORIES } from "@/lib/matching";
import { GroupCard } from "@/components/groups/GroupCard";
import { CreateGroupModal } from "@/components/groups/CreateGroupModal";
import { LocalCircleMap } from "@/components/discover/LocalCircleMap";
import type { GroupCardData } from "@/lib/types";

type RequestItem = { id: string; user_id: string; created_at: string; profile?: { display_name?: string; username?: string | null; avatar_url?: string | null } | null };

export function DiscoverClient({ initialGroups }: { initialGroups: GroupCardData[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("ALL");
  const [mode, setMode] = useState<"map" | "list">("map");
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [requestsByGroup, setRequestsByGroup] = useState<Record<string, RequestItem[]>>({});
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const router = useRouter();

  const ownerGroups = useMemo(() => initialGroups.filter((group) => group.user_role === "owner"), [initialGroups]);
  useEffect(() => {
    let active = true;
    Promise.all(ownerGroups.map(async (group) => {
      const response = await fetch(`/api/groups/${group.id}/members`);
      if (!response.ok) return [group.id, []] as const;
      const payload = await response.json() as { requests?: RequestItem[] };
      return [group.id, payload.requests ?? []] as const;
    })).then((rows) => { if (active) setRequestsByGroup(Object.fromEntries(rows)); });
    return () => { active = false; };
  }, [ownerGroups]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialGroups.filter((group) => {
      if (category !== "ALL" && group.category !== category) return false;
      if (!q) return true;
      return [group.name, group.description, group.category, group.location_name ?? "", ...(group.interests ?? [])].join(" ").toLowerCase().includes(q);
    }).sort((a, b) => b.match_score - a.match_score);
  }, [category, initialGroups, query]);

  const handleSelect = useCallback((id: string) => setSelectedId(id), []);
  async function review(groupId: string, requestId: string, decision: "approve" | "reject") {
    setReviewing(requestId);
    const response = await fetch(`/api/groups/${groupId}/members`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ request_id: requestId, decision }) });
    const payload = await response.json() as { error?: string };
    if (!response.ok) setNotice(payload.error ?? "Could not review request.");
    else setRequestsByGroup((previous) => ({ ...previous, [groupId]: previous[groupId]?.filter((item) => item.id !== requestId) ?? [] }));
    setReviewing(null);
  }

  return <div className="h-full min-h-0 overflow-y-auto overscroll-contain px-3 py-4 sm:px-5 lg:px-7">
    <div className="mx-auto max-w-[1500px] space-y-5 pb-8 sm:space-y-6">
    <motion.section initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .55, ease: [.22, 1, .36, 1] }} className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#25283a] p-5 text-white shadow-xl sm:p-7 lg:p-8">
      <div className="pointer-events-none absolute -right-12 -top-24 h-72 w-72 rounded-full bg-[#a99cff]/20 blur-3xl" />
      <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div><span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.16em] text-[#c4bbff] sm:text-xs"><Compass size={14}/> The neighborhood server</span><h1 className="mt-3 max-w-2xl text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl">Your people are <span className="text-[#c0f477]">closer</span> than you think.</h1><p className="mt-2 max-w-xl text-sm leading-6 text-white/65 sm:text-base">Find a tiny corner of the internet that feels like your corner of town.</p></div>
        <motion.button whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: .98 }} onClick={() => setModalOpen(true)} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#c0f477] px-5 py-3 font-bold text-[#24263a] shadow-lg shadow-black/20"><Plus size={18}/> Start a circle</motion.button>
      </div>
      <div className="relative mt-8 grid grid-cols-3 gap-3 border-t border-white/10 pt-5 text-sm"><div><strong className="block text-xl">{initialGroups.length}</strong><span className="text-white/50">circles to explore</span></div><div><strong className="block text-xl">{initialGroups.filter((g) => g.location_name).length}</strong><span className="text-white/50">with a local spot</span></div><div><strong className="block text-xl">∞</strong><span className="text-white/50">new friends nearby</span></div></div>
    </motion.section>

    <section className="rounded-[1.75rem] border border-[#2b2e41] bg-[#1c1e2d] p-4 sm:p-5">
      <div className="flex flex-col gap-3 lg:flex-row"><div className="relative flex-1"><Search className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" size={18}/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search a vibe, topic, or neighborhood…" aria-label="Search local circles" className="w-full rounded-2xl border border-white/10 bg-[#12131e] py-3 pl-11 pr-4 text-sm text-white outline-none transition focus:border-[#a99cff]/60"/></div><select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category" className="rounded-2xl border border-white/10 bg-[#12131e] px-4 py-3 text-sm font-semibold text-white"><option value="ALL">All vibes</option>{GROUP_CATEGORIES.map((cat) => <option key={cat}>{cat}</option>)}</select><div className="flex rounded-2xl bg-[#12131e] p-1"><button onClick={() => setMode("map")} className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold ${mode === "map" ? "bg-[#a99cff] text-[#202235]" : "text-white/60"}`}><MapIcon size={16}/> Map</button><button onClick={() => setMode("list")} className={`rounded-xl px-4 py-2 text-sm font-bold ${mode === "list" ? "bg-[#a99cff] text-[#202235]" : "text-white/60"}`}>List</button></div></div>
      {mode === "map" && <div className="mt-4 overflow-hidden rounded-3xl border border-white/10 bg-[#e9e7e2]"><LocalCircleMap groups={filtered} onSelect={handleSelect}/><div className="flex items-center justify-between px-4 py-3 text-xs text-white/60"><span>Explore circles pinned to their local hangout</span><span>{filtered.filter((g) => typeof g.latitude === "number").length} mapped</span></div></div>}
    </section>

    {ownerGroups.some((group) => requestsByGroup[group.id]?.length) && <section className="rounded-[1.75rem] border border-[#c0f477]/25 bg-[#222635] p-5 sm:p-6"><div className="mb-4 flex items-center gap-3"><span className="rounded-xl bg-[#c0f477]/15 p-2 text-[#c0f477]"><ShieldCheck size={19}/></span><div><h2 className="font-bold text-white">Your front door</h2><p className="text-xs text-white/50">People asking to join your circles</p></div></div><div className="grid gap-3 md:grid-cols-2">{ownerGroups.flatMap((group) => (requestsByGroup[group.id] ?? []).map((request) => <div key={request.id} className="flex items-center justify-between gap-3 rounded-2xl bg-[#141622] p-3"><div className="min-w-0"><p className="truncate text-sm font-bold text-white">{request.profile?.display_name ?? "New neighbor"}</p><p className="truncate text-xs text-white/50">wants in · {group.name}</p></div><div className="flex gap-2"><button disabled={reviewing === request.id} onClick={() => review(group.id, request.id, "approve")} aria-label="Approve member" className="rounded-xl bg-[#c0f477] p-2 text-[#171a22]"><Check size={16}/></button><button disabled={reviewing === request.id} onClick={() => review(group.id, request.id, "reject")} aria-label="Decline request" className="rounded-xl bg-white/10 p-2 text-white/70"><X size={16}/></button></div></div>))}</div></section>}
    {notice && <p role="alert" className="rounded-xl bg-[#ff879a]/15 p-3 text-sm text-[#ffb1bd]">{notice}</p>}

    <section><div className="mb-4 flex items-end justify-between"><div><h2 className="text-2xl font-bold text-white">Little worlds, right around here</h2><p className="mt-1 text-sm text-white/50">The ones that match your kind of weird.</p></div><span className="hidden items-center gap-1.5 text-xs font-semibold text-white/40 sm:flex"><Users size={14}/>{filtered.length} circles</span></div><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"><AnimatePresence mode="popLayout">{filtered.map((group, index) => <motion.div key={group.id} layout initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: .96 }} transition={{ delay: Math.min(index * .035, .28), duration: .3 }} className="rounded-[1.6rem] border border-[#2b2e41] bg-[#1c1e2d] [&_.nb-card-interactive]:h-full [&_.nb-card-interactive]:rounded-[1.6rem] [&_.nb-card-interactive]:border-0 [&_.nb-card-interactive]:bg-transparent [&_.nb-card-interactive]:text-white [&_.nb-card-interactive]:shadow-none"><GroupCard group={group}/>{group.location_name && <div className="px-5 pb-4 text-xs font-semibold text-white/50"><MapPin className="mr-1 inline" size={13}/>{group.location_name}</div>}</motion.div>)}</AnimatePresence></div>{filtered.length === 0 && <div className="rounded-3xl border border-dashed border-white/15 p-12 text-center text-white/60">No circles on this wavelength yet. Try another search or make one.</div>}</section>
    <CreateGroupModal open={modalOpen} onClose={() => setModalOpen(false)}/>
    {selectedId && <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/55 p-4 sm:items-center" onClick={() => setSelectedId(null)}><motion.div initial={{ opacity: 0, y: 18, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} onClick={(event) => event.stopPropagation()} className="w-full max-w-md rounded-3xl border border-white/10 bg-[#1c1e2d] p-6 text-white shadow-2xl"><button className="float-right text-white/50" onClick={() => setSelectedId(null)} aria-label="Close circle details"><X size={18}/></button><MapPin className="mb-3 text-[#c0f477]"/><h3 className="text-2xl font-bold">{initialGroups.find((group) => group.id === selectedId)?.name}</h3><p className="mt-2 text-sm text-white/60">{initialGroups.find((group) => group.id === selectedId)?.location_name}</p><button onClick={() => router.push(`/groups/${selectedId}`)} className="mt-5 rounded-xl bg-[#c0f477] px-4 py-2.5 text-sm font-bold text-[#202235]">Check it out</button></motion.div></div>}
    </div>
  </div>;
}
