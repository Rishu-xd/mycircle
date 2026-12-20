"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Channel as StreamChannel } from "stream-chat";
import {
  Channel,
  MessageComposer,
  MessageList,
  TypingIndicatorHeader,
  WithComponents,
} from "stream-chat-react";
import {
  AlertTriangle,
  ArrowLeft,
  Compass,
  Crown,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  MessageSquarePlus,
  Minus,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  Square,
  Trash2,
  UserCircle2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useStreamConnection } from "@/components/providers/StreamChatProvider";
import { useFullScreenChat } from "@/components/layout/AppShell";
import { ThemeSwitcher } from "@/components/layout/ThemeSwitcher";
import {
  Y2KAvatarBox,
  Y2KChatMetaContext,
  Y2KDateSeparator,
  Y2KMessageUI,
} from "@/components/groups/Y2KMessageUI";
import type { Group, GroupMember } from "@/lib/types";

function EmptyConversationState() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
      <div className="rounded-[14px] border-3 border-black bg-[#FCE4F4] p-4 shadow-[4px_4px_0_#000000]">
        <MessageSquarePlus className="h-8 w-8 stroke-[2.5] text-[#C81978]" />
      </div>
      <h3 className="y2k-mono mt-4 text-base font-bold uppercase tracking-tight dark:text-[#F5F5FF]">
        &gt; message.exe ready!
      </h3>
      <p className="y2k-mono mt-1.5 max-w-sm text-xs leading-relaxed text-neutral-700 dark:text-[#A9ACD0]">
        No messages in this room yet. Say hey, drop an icebreaker, or kick off
        the cozy chat below.
      </p>
    </div>
  );
}

const Y2K_STREAM_OVERRIDES = {
  ListEmptyUI: EmptyConversationState,
  MessageUI: Y2KMessageUI,
  DateSeparator: Y2KDateSeparator,
};

export function GroupChatWorkspace({
  initialGroup,
  initialMembers,
  currentUserId,
  userRole,
}: {
  initialGroup: Group;
  initialMembers: GroupMember[];
  currentUserId: string;
  userRole: "owner" | "moderator" | "member";
}) {
  const router = useRouter();
  const { client, isConnecting, connectionError, retryConnection } =
    useStreamConnection();
  const { setIsFullScreenChat } = useFullScreenChat();

  const [group, setGroup] = useState<Group>(initialGroup);
  const [members, setMembers] = useState<GroupMember[]>(initialMembers);
  const [channel, setChannel] = useState<StreamChannel | null>(null);
  const [channelLoading, setChannelLoading] = useState(true);
  const [channelError, setChannelError] = useState<string | null>(null);
  const [syncNonce, setSyncNonce] = useState(0);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());
  const [mobileMembersOpen, setMobileMembersOpen] = useState(false);

  // Retro window chrome & sidebar controls
  const [statusStripHidden, setStatusStripHidden] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const [inviteIdentifier, setInviteIdentifier] = useState("");
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    setIsFullScreenChat(true);
    return () => setIsFullScreenChat(false);
  }, [setIsFullScreenChat]);

  const syncOnlineMapFromChannel = useCallback((ch: StreamChannel) => {
    const nextOnline = new Set<string>();
    const channelMembers = ch.state?.members ?? {};
    for (const [uid, memberObj] of Object.entries(channelMembers)) {
      if (memberObj?.user?.online) {
        nextOnline.add(uid);
      }
    }
    setOnlineUserIds(nextOnline);
  }, []);

  const triggerChannelReload = useCallback(() => {
    setChannelLoading(true);
    setChannelError(null);
    setSyncNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!client) return;
    let cancelled = false;

    async function initChannel() {
      try {
        // 1. Server-side authorization & Stream channel/member sync
        const res = await fetch(`/api/groups/${initialGroup.id}/chat`, {
          cache: "no-store",
        });
        const payload = (await res.json().catch(() => ({}))) as {
          channelId?: string;
          channelType?: string;
          group?: Group;
          members?: GroupMember[];
          error?: string;
        };

        if (!res.ok || !payload.channelId) {
          throw new Error(
            payload.error || "You do not have access to this circle chat."
          );
        }

        if (cancelled) return;
        if (payload.group) setGroup(payload.group);
        if (payload.members) setMembers(payload.members);

        // 2. Watch the Stream channel (loads message history + subscribes to presence/typing/read receipts)
        const streamChannel = client!.channel(
          payload.channelType || "messaging",
          payload.channelId
        );
        await streamChannel.watch({ presence: true });
        if (cancelled) return;

        syncOnlineMapFromChannel(streamChannel);
        setChannel(streamChannel);
        setChannelError(null);
      } catch (err) {
        if (cancelled) return;
        setChannelError(
          err instanceof Error ? err.message : "Failed to load channel."
        );
        setChannel(null);
      } finally {
        if (!cancelled) {
          setChannelLoading(false);
        }
      }
    }

    void initChannel();

    return () => {
      cancelled = true;
    };
  }, [client, initialGroup.id, syncNonce, syncOnlineMapFromChannel]);

  useEffect(() => {
    if (!client || !channel) return;

    const handlePresence = () => syncOnlineMapFromChannel(channel);
    const sub1 = client.on("user.presence.changed", (event) => {
      if (!event.user?.id) return;
      setOnlineUserIds((prev) => {
        const next = new Set(prev);
        if (event.user?.online) {
          next.add(event.user.id);
        } else {
          next.delete(event.user.id);
        }
        return next;
      });
    });
    const sub2 = channel.on("member.added", handlePresence);
    const sub3 = channel.on("member.removed", handlePresence);

    return () => {
      sub1.unsubscribe();
      sub2.unsubscribe();
      sub3.unsubscribe();
    };
  }, [channel, client, syncOnlineMapFromChannel]);

  const onlineCount = useMemo(() => {
    let count = 0;
    for (const m of members) {
      if (m.user_id === currentUserId && client) count += 1;
      else if (onlineUserIds.has(m.user_id)) count += 1;
    }
    return count;
  }, [client, currentUserId, members, onlineUserIds]);

  const ownerIds = useMemo(() => {
    const set = new Set<string>();
    for (const m of members) {
      if (m.role === "owner") set.add(m.user_id);
    }
    return set;
  }, [members]);

  const y2kMetaValue = useMemo(
    () => ({ ownerIds, currentUserId }),
    [ownerIds, currentUserId]
  );

  const statusBadge = client
    ? { label: "LIVE", bg: "bg-[#7CE04A]" }
    : connectionError
      ? { label: "ERROR", bg: "bg-[#FF5252]" }
      : isConnecting
        ? { label: "SYNCING", bg: "bg-[#FF9800]" }
        : { label: "OFFLINE", bg: "bg-[#FF5252]" };

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteIdentifier.trim()) return;
    setInviting(true);
    setInviteError(null);

    try {
      const res = await fetch(`/api/groups/${group.id}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: inviteIdentifier }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!res.ok) {
        setInviteError(payload.error || "Could not add member.");
        return;
      }
      setInviteIdentifier("");
      triggerChannelReload();
    } catch (err) {
      setInviteError(
        err instanceof Error ? err.message : "Could not add member."
      );
    } finally {
      setInviting(false);
    }
  }

  async function handleLeaveGroup() {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/groups/${group.id}/leave`, {
        method: "POST",
      });
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!res.ok) {
        setChannelError(payload.error || "Could not leave circle.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDeleteGroup() {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/groups/${group.id}`, {
        method: "DELETE",
      });
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!res.ok) {
        setChannelError(payload.error || "Could not delete circle.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } finally {
      setActionLoading(false);
    }
  }

  const memberSidebar = (
    <div className="flex h-full min-h-0 flex-col justify-between gap-3">
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <div className="shrink-0 rounded-[10px] border-2 border-black bg-[#FCE4F4] p-3 shadow-[3px_3px_0_#000000] dark:border-[#5D3D70] dark:bg-[#261830]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="nb-badge rounded-[5px] bg-white px-2 py-1 text-[11px] text-black dark:border-[#555988] dark:bg-[#181A2C] dark:text-[#F5F5FF]">
              {group.category}
            </span>
            {group.is_private && (
              <span className="nb-badge rounded-[5px] bg-[#FF5252] px-2 py-1 text-[11px] text-black">
                <Lock className="h-3 w-3" />
                PRIVATE
              </span>
            )}
          </div>
          <p className="y2k-mono mt-2 line-clamp-3 text-[11.5px] leading-snug text-neutral-900 dark:text-[#EBDCF5]">
            {group.description || "Real-time group circle."}
          </p>
          {group.interests.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {group.interests.slice(0, 6).map((tag) => (
                <span
                  key={tag}
                  className="y2k-mono rounded-[4px] border-[1.5px] border-black bg-white px-1.5 py-0.5 text-[10px] font-bold text-black dark:border-[#555988] dark:bg-[#181A2C] dark:text-[#F5F5FF]"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex min-h-0 flex-1 flex-col rounded-[10px] border-2 border-black bg-white p-3 shadow-[3px_3px_0_#000000] dark:border-[#3F4368] dark:bg-[#161827]">
          <div className="flex shrink-0 items-center justify-between border-b-2 border-black pb-2 dark:border-[#3F4368]">
            <h2 className="y2k-mono text-[11px] font-bold uppercase tracking-wide">
              Members ({members.length}/{group.max_members})
            </h2>
            <span className="nb-badge rounded-[5px] bg-[#7CE04A] px-1.5 py-1 text-[10px] text-black">
              {onlineCount} ONLINE
            </span>
          </div>

          <ul className="mt-2 min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
            {members.map((member, idx) => {
              const isOnline =
                onlineUserIds.has(member.user_id) ||
                (member.user_id === currentUserId && Boolean(client));
              const name = member.profile?.display_name || "Member";
              const rowBg =
                idx % 2 === 0
                  ? "bg-[#FCE4F4] dark:bg-[#24182E]"
                  : "bg-[#E8D8FC] dark:bg-[#1C1B36]";

              return (
                <li
                  key={member.id}
                  className={`flex items-center justify-between gap-2 rounded-[8px] border-2 border-black ${rowBg} px-2.5 py-1.5 shadow-[2px_2px_0_#000000] dark:border-[#494D78]`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Y2KAvatarBox
                      userId={member.user_id}
                      name={name}
                      image={member.profile?.avatar_url || undefined}
                      size="sm"
                      isOnline={isOnline}
                    />
                    <div className="min-w-0">
                      <span className="y2k-mono block truncate text-[11.5px] font-bold">
                        {name}
                        {member.user_id === currentUserId ? " (you)" : ""}
                      </span>
                      {member.profile?.username && (
                        <p className="y2k-mono truncate text-[10px] text-neutral-700 dark:text-[#A9ACD0]">
                          @{member.profile.username}
                        </p>
                      )}
                    </div>
                  </div>

                  {member.role === "owner" ? (
                    <span className="nb-badge shrink-0 rounded-[4px] bg-[#FFEB3B] px-1.5 py-0.5 text-[9.5px] text-black">
                      <Crown className="h-2.5 w-2.5" />
                      OWNER
                    </span>
                  ) : (
                    <span className="y2k-mono shrink-0 rounded-[4px] border-[1.5px] border-black bg-white px-1.5 py-0.5 text-[9.5px] font-bold text-black dark:border-[#555988] dark:bg-[#111322] dark:text-[#D5D7F2]">
                      {isOnline ? "ON" : "OFF"}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        {userRole === "owner" && (
          <form
            onSubmit={handleAddMember}
            className="shrink-0 rounded-[10px] border-2 border-black bg-[#E8D8FC] p-3 shadow-[3px_3px_0_#000000] dark:border-[#4B4580] dark:bg-[#1D1B38]"
          >
            <label
              htmlFor="add-member-input"
              className="y2k-mono block text-[10.5px] font-bold uppercase"
            >
              Add Member
            </label>
            {inviteError && (
              <p className="mt-1.5 rounded-[5px] border-2 border-black bg-[#FF5252] px-2 py-1 text-[11px] font-bold text-black">
                {inviteError}
              </p>
            )}
            <div className="mt-1.5 flex gap-2">
              <input
                id="add-member-input"
                type="text"
                value={inviteIdentifier}
                onChange={(e) => setInviteIdentifier(e.target.value)}
                placeholder="@username or name"
                className="nb-input y2k-mono rounded-[7px] px-2 py-1.5 text-xs shadow-[2px_2px_0_#000]"
              />
              <button
                type="submit"
                disabled={inviting}
                className="nb-btn nb-btn-blue shrink-0 rounded-[7px] px-2.5 py-1.5 text-xs shadow-[2px_2px_0_#2196F3]"
                aria-label="Add member"
              >
                <UserPlus className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="shrink-0 pt-1">
        {userRole === "owner" ? (
          <button
            type="button"
            onClick={handleDeleteGroup}
            disabled={actionLoading}
            className="nb-btn nb-btn-red w-full rounded-[8px] px-3 py-2 text-xs"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {actionLoading ? "Deleting..." : "Delete Circle"}
          </button>
        ) : (
          <button
            type="button"
            onClick={handleLeaveGroup}
            disabled={actionLoading}
            className="nb-btn nb-btn-red w-full rounded-[8px] px-3 py-2 text-xs"
          >
            <LogOut className="h-3.5 w-3.5" />
            {actionLoading ? "Leaving..." : "Leave Circle"}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-40 flex h-dvh w-full flex-col overflow-hidden bg-[#FFFBEB] dark:bg-[#0B0C14]">
      {/* Top full-bleed header bar — zero outer gap above chat */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b-[3px] border-black bg-[#FFFBEB] px-3 py-2 sm:px-4 dark:border-[#3F4368] dark:bg-[#121322]">
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <Link
            href="/dashboard"
            className="nb-btn nb-btn-surface shrink-0 rounded-[7px] border-2 px-2 py-1.5 text-xs shadow-[2px_2px_0_#000]"
            aria-label="Back to dashboard"
          >
            <ArrowLeft className="h-3.5 w-3.5 stroke-[2.5]" />
            <span className="hidden sm:inline">Circles</span>
          </Link>

          <div className="flex min-w-0 items-center gap-2">
            <span className="y2k-mono hidden shrink-0 rounded-[5px] border-2 border-black bg-[#7C4DFF] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-[2px_2px_0_#000000] sm:inline-block">
              MYCIRCLE
            </span>
            <h1 className="truncate text-sm font-bold sm:text-base">
              # {group.name}
            </h1>
            <span className="nb-badge shrink-0 rounded-[5px] bg-[#7CE04A] px-2 py-1 text-[10px] text-black">
              {onlineCount} ONLINE
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span
            className={`nb-badge hidden rounded-[5px] ${statusBadge.bg} px-2 py-1 text-[10px] text-black sm:inline-flex`}
            title={connectionError ?? "Stream Chat connection status"}
          >
            <span className="inline-block h-1.5 w-1.5 bg-black" />
            {statusBadge.label}
          </span>

          <nav className="hidden items-center gap-1.5 md:flex" aria-label="Quick navigation">
            <Link
              href="/dashboard"
              className="nb-btn nb-btn-surface rounded-[7px] border-2 px-2.5 py-1 text-xs shadow-[2px_2px_0_#000]"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              Dashboard
            </Link>
            <Link
              href="/discover"
              className="nb-btn nb-btn-surface rounded-[7px] border-2 px-2.5 py-1 text-xs shadow-[2px_2px_0_#000]"
            >
              <Compass className="h-3.5 w-3.5" />
              Discover
            </Link>
            <Link
              href="/profile"
              className="nb-btn nb-btn-surface rounded-[7px] border-2 px-2.5 py-1 text-xs shadow-[2px_2px_0_#000]"
            >
              <UserCircle2 className="h-3.5 w-3.5" />
              Profile
            </Link>
          </nav>

          {/* Desktop sidebar toggle */}
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="nb-btn nb-btn-accent-yellow hidden rounded-[7px] border-2 px-2.5 py-1 text-xs shadow-[2px_2px_0_#000] lg:inline-flex"
            title={isExpanded ? "Show members sidebar" : "Full-width chat"}
          >
            {isExpanded ? (
              <PanelRightOpen className="h-3.5 w-3.5" />
            ) : (
              <PanelRightClose className="h-3.5 w-3.5" />
            )}
            <span>{isExpanded ? `Members (${members.length})` : "Hide Info"}</span>
          </button>

          {/* Mobile members drawer button */}
          <button
            type="button"
            onClick={() => setMobileMembersOpen(true)}
            className="nb-btn nb-btn-accent-yellow rounded-[7px] border-2 px-2.5 py-1 text-xs shadow-[2px_2px_0_#000] lg:hidden"
          >
            <Users className="h-3.5 w-3.5" />
            <span>({members.length})</span>
          </button>

          {/* Top-right Dark / Light mode switcher */}
          <ThemeSwitcher />
        </div>
      </header>

      {/* Full-screen chat + optional docked sidebar (100% remaining viewport height) */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-white dark:bg-[#0F101D]">
          {/* Full-width Y2K message.exe window titlebar */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b-[3px] border-black bg-[#FF1493] px-3 py-1.5 dark:border-[#3F4368] dark:bg-[#B80D6B]">
            <div className="flex min-w-0 items-center gap-2 text-white">
              <Mail className="h-3.5 w-3.5 shrink-0 stroke-[2.6]" />
              <span className="y2k-mono truncate text-xs font-bold tracking-tight">
                message.exe
              </span>
              <span className="y2k-mono hidden truncate rounded-[4px] border-[1.5px] border-black bg-white px-1.5 py-[1px] text-[10px] font-bold text-black sm:inline-block dark:bg-[#181A2C] dark:text-[#F5F5FF]">
                #{group.name}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setStatusStripHidden((prev) => !prev)}
                className="y2k-win-btn"
                title={statusStripHidden ? "Show status bar" : "Minimize status bar"}
                aria-label={statusStripHidden ? "Show status bar" : "Minimize status bar"}
              >
                <Minus className="h-3 w-3 stroke-[3]" />
              </button>
              <button
                type="button"
                onClick={() => setIsExpanded((prev) => !prev)}
                className="y2k-win-btn hidden lg:inline-flex"
                title={isExpanded ? "Show members sidebar" : "Expand chat full width"}
                aria-label={isExpanded ? "Show members sidebar" : "Expand chat full width"}
              >
                <Square className="h-2.5 w-2.5 stroke-[3]" />
              </button>
              <button
                type="button"
                onClick={() => router.push("/dashboard")}
                className="y2k-win-btn"
                title="Close chat and return to dashboard"
                aria-label="Close chat and return to dashboard"
              >
                <X className="h-3 w-3 stroke-[3]" />
              </button>
            </div>
          </div>

          {connectionError ? (
            <div className="flex flex-1 flex-col items-center justify-center bg-white p-6 text-center dark:bg-[#0F101D]">
              <div className="rounded-[12px] border-3 border-black bg-[#FF5252] p-4 text-black shadow-[5px_5px_0_#000000]">
                <AlertTriangle className="h-8 w-8" />
              </div>
              <h2 className="y2k-mono mt-4 text-lg font-bold">
                Stream Chat Connection Failed
              </h2>
              <p className="y2k-mono mt-1 max-w-md text-xs text-neutral-700 dark:text-[#A9ACD0]">
                {connectionError}
              </p>
              <button
                type="button"
                onClick={retryConnection}
                className="nb-btn nb-btn-primary mt-5 rounded-[8px] px-5 py-2.5 text-sm"
              >
                <RefreshCw className="h-4 w-4" />
                Retry Connection
              </button>
            </div>
          ) : isConnecting || channelLoading ? (
            <div className="flex flex-1 flex-col items-center justify-center bg-white p-6 text-center dark:bg-[#0F101D]">
              <div className="y2k-mono rounded-[10px] border-3 border-black bg-[#FCE4F4] px-4 py-2.5 text-xs font-bold text-black shadow-[4px_4px_0_#000000] dark:border-[#6C3F7A] dark:bg-[#2B1830] dark:text-[#F9ECF7]">
                LOADING message.exe...
              </div>
              <p className="y2k-mono mt-3 text-[11px] text-neutral-600 dark:text-[#A9ACD0]">
                Verifying membership and syncing chat history.
              </p>
            </div>
          ) : channelError || !channel ? (
            <div className="flex flex-1 flex-col items-center justify-center bg-white p-6 text-center dark:bg-[#0F101D]">
              <div className="rounded-[12px] border-3 border-black bg-[#FF5252] p-4 text-black shadow-[5px_5px_0_#000000]">
                <AlertTriangle className="h-8 w-8" />
              </div>
              <h2 className="y2k-mono mt-4 text-lg font-bold">
                Unable to Open Chat
              </h2>
              <p className="y2k-mono mt-1 max-w-md text-xs text-neutral-700 dark:text-[#A9ACD0]">
                {channelError || "Channel unavailable."}
              </p>
              <button
                type="button"
                onClick={triggerChannelReload}
                className="nb-btn nb-btn-primary mt-5 rounded-[8px] px-5 py-2.5 text-sm"
              >
                <RefreshCw className="h-4 w-4" />
                Try Again
              </button>
            </div>
          ) : (
            <Y2KChatMetaContext.Provider value={y2kMetaValue}>
              <Channel channel={channel}>
                {!statusStripHidden && (
                  <div className="flex shrink-0 items-center justify-between gap-2 border-b-2 border-black bg-[#FBF0FF] px-3 py-1 dark:border-[#3F4368] dark:bg-[#191730]">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="y2k-mono truncate text-[10.5px] font-bold uppercase tracking-wider text-[#5E38D6] dark:text-[#C4B5FD]">
                        ● #{group.name} · {members.length} members
                      </span>
                      <span className="y2k-mono hidden rounded-[4px] border border-black bg-white px-1.5 py-[1px] text-[9.5px] font-bold uppercase text-black sm:inline-block dark:border-[#555988] dark:bg-[#111322] dark:text-[#F5F5FF]">
                        {group.category}
                      </span>
                    </div>
                    <div className="y2k-mono min-h-[14px] shrink-0 text-[10.5px] font-bold text-[#C81978] dark:text-[#FF70C0]">
                      <TypingIndicatorHeader />
                    </div>
                  </div>
                )}

                <div className="relative min-h-0 flex-1 overflow-hidden bg-white dark:bg-[#0F101D]">
                  <WithComponents overrides={Y2K_STREAM_OVERRIDES}>
                    <MessageList returnAllReadData />
                  </WithComponents>
                </div>

                <div className="shrink-0">
                  <MessageComposer
                    minRows={1}
                    maxRows={4}
                    additionalTextareaProps={{
                      placeholder: `> type a message in #${group.name}...`,
                    }}
                  />
                </div>
              </Channel>
            </Y2KChatMetaContext.Provider>
          )}
        </section>

        {!isExpanded && (
          <aside className="hidden h-full w-[320px] shrink-0 flex-col overflow-hidden border-l-[3px] border-black bg-[#FFFBEB] p-3.5 xl:w-[348px] lg:flex dark:border-[#3F4368] dark:bg-[#121322]">
            {memberSidebar}
          </aside>
        )}
      </div>

      {mobileMembersOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Circle details and members"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMembersOpen(false);
          }}
        >
          <div className="flex h-full w-full max-w-sm flex-col overflow-y-auto border-l-4 border-black bg-[#FFFBEB] p-4 dark:border-[#3F4368] dark:bg-[#121322]">
            <div className="mb-3 flex shrink-0 items-center justify-between border-b-3 border-black pb-2.5 dark:border-[#3F4368]">
              <h2 className="y2k-mono text-base font-bold uppercase">
                Circle Info
              </h2>
              <button
                type="button"
                onClick={() => setMobileMembersOpen(false)}
                className="nb-btn nb-btn-surface rounded-[8px] p-1.5"
                aria-label="Close drawer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1">{memberSidebar}</div>
          </div>
        </div>
      )}
    </div>
  );
}
