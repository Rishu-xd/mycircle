"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Compass, Hash, LayoutDashboard, Plus, Settings2, UserCircle2 } from "lucide-react";
import { CircleLogo } from "@/components/brand/CircleLogo";
import type { GroupCardData, Profile } from "@/lib/types";

export function DiscordWorkspace({ profile, groups, children }: { profile: Profile; groups: GroupCardData[]; children: React.ReactNode }) {
  const pathname = usePathname();
  const joined = groups.filter((group) => group.is_member);
  const active = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  return <div className="flex h-dvh min-h-0 overflow-hidden bg-[#171824] text-[#f6f5ff]">
    <aside className="flex w-[68px] shrink-0 flex-col items-center gap-3 border-r border-white/5 bg-[#14151f] py-4">
      <Link href="/dashboard" aria-label="MyCircle home" className="group grid h-12 w-12 place-items-center rounded-[18px] bg-[#a99cff] text-[#242439] transition-all hover:rounded-2xl"><CircleLogo className="h-8 w-8"/></Link>
      <div className="my-1 h-px w-8 bg-white/10"/>
      <Link href="/discover" title="Discover circles" className={`grid h-11 w-11 place-items-center rounded-2xl transition ${active("/discover") ? "bg-[#c0f477] text-[#202235]" : "bg-[#252738] text-[#c0f477] hover:bg-[#34364a]"}`}><Compass size={20}/></Link>
      {joined.slice(0, 6).map((group) => <Link key={group.id} href={`/groups/${group.id}`} title={group.name} className={`grid h-11 w-11 place-items-center rounded-2xl text-sm font-extrabold transition hover:rounded-2xl ${pathname === `/groups/${group.id}` ? "bg-[#a99cff] text-[#242439]" : "bg-[#252738] text-white/75 hover:bg-[#34364a]"}`}>{group.name.slice(0, 1).toUpperCase()}</Link>)}
      <Link href="/discover" title="Add a circle" className="grid h-11 w-11 place-items-center rounded-2xl bg-[#252738] text-[#c0f477] hover:bg-[#34364a]"><Plus size={20}/></Link>
      <div className="mt-auto flex flex-col items-center gap-3"><Link href="/profile" title="Profile and settings" className={`grid h-10 w-10 place-items-center overflow-hidden rounded-full border border-white/10 bg-[#252738] text-white/70 hover:text-white ${active("/profile") ? "ring-2 ring-[#a99cff]" : ""}`}>{profile.avatar_url ? <Image src={profile.avatar_url} alt="" width={40} height={40} unoptimized className="h-full w-full object-cover"/> : <UserCircle2 size={19}/>}</Link></div>
    </aside>
    <aside className="hidden w-[252px] shrink-0 flex-col border-r border-white/5 bg-[#1d1e2b] sm:flex">
      <div className="flex h-[62px] items-center border-b border-white/5 px-4"><h1 className="truncate font-bold tracking-tight">MyCircle <span className="text-[#a99cff]">community</span></h1><Settings2 className="ml-auto text-white/40" size={17}/></div>
      <nav className="space-y-1 px-2.5 py-3" aria-label="Workspace"><Link href="/dashboard" className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${active("/dashboard") ? "bg-white/10 text-white" : "text-white/55 hover:bg-white/5 hover:text-white"}`}><LayoutDashboard size={17}/> Overview</Link><Link href="/discover" className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${active("/discover") ? "bg-white/10 text-white" : "text-white/55 hover:bg-white/5 hover:text-white"}`}><Compass size={17}/> Discover circles</Link></nav>
      <div className="flex items-center px-4 pb-2 pt-3 text-[11px] font-bold uppercase tracking-[.14em] text-white/35"><span>Your circles</span><Link href="/discover" title="Add circle" className="ml-auto rounded p-1 hover:bg-white/10 hover:text-white"><Plus size={16}/></Link></div>
      <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2.5" aria-label="Circle channels">{joined.length === 0 && <p className="px-3 py-4 text-xs leading-5 text-white/35">No circles yet. Explore nearby communities to find your people.</p>}{joined.map((group) => <Link key={group.id} href={`/groups/${group.id}`} className={`group flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm ${pathname === `/groups/${group.id}` ? "bg-white/10 text-white" : "text-white/55 hover:bg-white/5 hover:text-white"}`}><Hash size={15} className="shrink-0 text-white/35"/><span className="min-w-0 flex-1 truncate">{group.name}</span>{group.user_role === "owner" && <span className="h-1.5 w-1.5 rounded-full bg-[#c0f477]"/>}</Link>)}</nav>
      <Link href="/profile" className="m-2 flex items-center gap-2.5 rounded-xl bg-[#14151f] p-2.5 hover:bg-[#252738]"><span className="grid h-8 w-8 place-items-center overflow-hidden rounded-full bg-[#a99cff]/20 text-[#c9c2ff]">{profile.avatar_url ? <Image src={profile.avatar_url} alt="" width={32} height={32} unoptimized className="h-full w-full object-cover"/> : <UserCircle2 size={18}/>}</span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold">{profile.display_name}</span><span className="block text-[10px] text-white/40">View profile</span></span></Link>
    </aside>
    <main className="flex min-w-0 flex-1 flex-col overflow-hidden">{children}</main>
  </div>;
}
