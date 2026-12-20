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
  Crown,
  Lock,
  LogOut,
  Mail,
  MessageSquarePlus,
  Minus,
  RefreshCw,
  Square,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useStreamConnection } from "@/components/providers/StreamChatProvider";
import {
  Y2KAvatarBox,
  Y2KChatMetaContext,
  Y2KDateSeparator,
  Y2KMessageUI,
} from "@/components/groups/Y2KMessageUI";
import type { Group, GroupMember } from "@/lib/types";

function EmptyConversationState() {
  return (
    <div className="flex h-full min-h-[280px] flex-col items-center justify-center p-6 text-center">
      <div className="rounded-[14px] border-3 border-black bg-[#FCE4F4] p-4 shadow-[4px_4px_0_#000000]">
        <MessageSquarePlus className="h-8 w-8 stroke-[2.5] text-[#C81978]" />
      </div>
      <h3 className="y2k-mono mt-4 text-base font-bold uppercase tracking-tight">
        &gt; message.exe ready!
      </h3>
      <p className="y2k-mono mt-1.5 max-w-sm text-xs leading-relaxed text-neutral-700">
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

  const [group, setGroup] = useState<Group>(initialGroup);
  const [members, setMembers] = useState<GroupMember[]>(initialMembers);
  const [channel, setChannel] = useState<StreamChannel | null>(null);
  const [channelLoading, setChannelLoading] = useState(true);
  const [channelError, setChannelError] = useState<string | null>(null);
  const [syncNonce, setSyncNonce] = useState(0);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());
  const [mobileMembersOpen, setMobileMembersOpen] = useState(false);

  // Retro window chrome controls
  const [statusStripHidden, setStatusStripHidden] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const [inviteIdentifier, setInviteIdentifier] = useState("");
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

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
      if (onlineUserIds.has(m.user_id) || m.user_id === currentUserId) {
        if (m.user_id === currentUserId && client) count += 1;
        else if (onlineUserIds.has(m.user_id)) count += 1;
      }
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
        <div className="shrink-0 rounded-[10px] border-2 border-black bg-[#FCE4F4] p-3 shadow-[3px_3px_0_#000000]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="nb-badge rounded-[5px] bg-white px-2 py-1 text-[11px] text-black">
              {group.category}
            </span>
            {group.is_private && (
              <span className="nb-badge rounded-[5px] bg-[#FF5252] px-2 py-1 text-[11px] text-black">
                <Lock className="h-3 w-3" />
                PRIVATE
              </span>
            )}
          </div>
          <p className="y2k-mono mt-2 line-clamp-2 text-[11.5px] leading-snug text-neutral-900">
            {group.description || "Real-time group circle."}
          </p>
          {group.interests.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {group.interests.slice(0, 5).map((tag) => (
                <span
                  key={tag}
                  className="y2k-mono rounded-[4px] border-[1.5px] border-black bg-white px-1.5 py-0.5 text-[10px] font-bold"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex min-h-0 flex-1 flex-col rounded-[10px] border-2 border-black bg-white p-3 shadow-[3px_3px_0_#000000]">
          <div className="flex shrink-0 items-center justify-between border-b-2 border-black pb-2">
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
              const rowBg = idx % 2 === 0 ? "bg-[#FCE4F4]" : "bg-[#E8D8FC]";

              return (
                <li
                  key={member.id}
                  className={`flex items-center justify-between gap-2 rounded-[8px] border-2 border-black ${rowBg} px-2 py-1.5 shadow-[2px_2px_0_#000000]`}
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
                        <p className="y2k-mono truncate text-[10px] text-neutral-700">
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
                    <span className="y2k-mono shrink-0 rounded-[4px] border-[1.5px] border-black bg-white px-1.5 py-0.5 text-[9.5px] font-bold">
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
            className="shrink-0 rounded-[10px] border-2 border-black bg-[#E8D8FC] p-3 shadow-[3px_3px_0_#000000]"
          >
            <label
              htmlFor="add-member-input"
              className="y2k-mono block text-[10.5px] font-bold uppercase"
            >
              Add Member
            </label>
            {inviteError && (
              <p className="mt-1.5 rounded-[5px] border-2 border-black bg-[#FF5252] px-2 py-1 text-[11px] font-bold">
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
    <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-3">
      {/* Slim single-row header bar (8px grid) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border-2 border-black bg-white px-3 py-2 shadow-[4px_4px_0_#000000]">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href="/dashboard"
            className="nb-btn nb-btn-surface rounded-[7px] border-2 p-1.5 shadow-[2px_2px_0_#000]"
            aria-label="Back to dashboard"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="y2k-mono inline-block rounded-[5px] border-2 border-black bg-[#7C4DFF] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-[2px_2px_0_#000000]">
              Y2K
            </span>
            <h1 className="truncate text-base font-bold sm:text-lg">
              {group.name}
            </h1>
            <span className="nb-badge rounded-[5px] bg-[#7CE04A] px-2 py-1 text-[10.5px] text-black">
              {onlineCount} ONLINE
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setMobileMembersOpen(true)}
          className="nb-btn nb-btn-accent-yellow rounded-[7px] border-2 px-3 py-1.5 text-xs shadow-[2px_2px_0_#000] lg:hidden"
        >
          <Users className="h-3.5 w-3.5" />
          Members ({members.length})
        </button>
      </div>

      {/* Golden-ratio split (1.618fr chat pane : 1fr sidebar) budgeted to viewport height */}
      <div
        className={`grid gap-4 ${
          isExpanded
            ? "grid-cols-1"
            : "lg:grid-cols-[minmax(0,1.618fr)_minmax(260px,1fr)]"
        }`}
      >
        {/* Teal grid Y2K backdrop framing the compact floating message.exe window */}
        <section className="y2k-grid-bg flex h-[clamp(420px,calc(100dvh-164px),580px)] items-center justify-center rounded-[10px] border-2 border-black p-2.5 shadow-[4px_4px_0_#000000] sm:p-3.5">
          {/* Compact centered message.exe window (~540px wide, balanced ~1:1 aspect ratio) */}
          <div
            className={`flex h-full min-h-0 w-full flex-col overflow-hidden rounded-[8px] border-[2.5px] border-black bg-white shadow-[5px_5px_0_#000000] ${
              isExpanded ? "max-w-[740px]" : "max-w-[530px]"
            }`}
          >
            {/* Hot pink title bar (~36px, ~7% height) */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-b-[2.5px] border-black bg-[#FF1493] px-3 py-1.5">
              <div className="flex min-w-0 items-center gap-2 text-white">
                <Mail className="h-3.5 w-3.5 shrink-0 stroke-[2.6]" />
                <span className="y2k-mono truncate text-xs font-bold tracking-tight">
                  message.exe
                </span>
                <span className="y2k-mono hidden truncate rounded-[4px] border-[1.5px] border-black bg-white px-1.5 py-[1px] text-[10px] font-bold text-black sm:inline-block">
                  #{group.name}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1">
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
                  title={isExpanded ? "Show members sidebar" : "Expand chat window"}
                  aria-label={isExpanded ? "Show members sidebar" : "Expand chat window"}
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
              <div className="flex flex-1 flex-col items-center justify-center bg-white p-6 text-center">
                <div className="rounded-[12px] border-3 border-black bg-[#FF5252] p-4 shadow-[5px_5px_0_#000000]">
                  <AlertTriangle className="h-8 w-8" />
                </div>
                <h2 className="y2k-mono mt-4 text-lg font-bold">
                  Stream Chat Connection Failed
                </h2>
                <p className="y2k-mono mt-1 max-w-md text-xs text-neutral-700">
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
              <div className="flex flex-1 flex-col items-center justify-center bg-white p-6 text-center">
                <div className="y2k-mono rounded-[10px] border-3 border-black bg-[#FCE4F4] px-4 py-2.5 text-xs font-bold shadow-[4px_4px_0_#000000]">
                  LOADING message.exe...
                </div>
                <p className="y2k-mono mt-3 text-[11px] text-neutral-600">
                  Verifying membership and syncing chat history.
                </p>
              </div>
            ) : channelError || !channel ? (
              <div className="flex flex-1 flex-col items-center justify-center bg-white p-6 text-center">
                <div className="rounded-[12px] border-3 border-black bg-[#FF5252] p-4 shadow-[5px_5px_0_#000000]">
                  <AlertTriangle className="h-8 w-8" />
                </div>
                <h2 className="y2k-mono mt-4 text-lg font-bold">
                  Unable to Open Chat
                </h2>
                <p className="y2k-mono mt-1 max-w-md text-xs text-neutral-700">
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
                    <div className="flex shrink-0 items-center justify-between border-b-2 border-black bg-[#FBF0FF] px-3 py-1">
                      <span className="y2k-mono text-[10.5px] font-bold uppercase tracking-wider text-[#5E38D6]">
                        ● #{group.name} · {members.length} members
                      </span>
                      <div className="y2k-mono min-h-[14px] text-[10.5px] font-bold text-[#C81978]">
                        <TypingIndicatorHeader />
                      </div>
                    </div>
                  )}

                  <div className="min-h-0 flex-1 overflow-hidden bg-white">
                    <WithComponents overrides={Y2K_STREAM_OVERRIDES}>
                      <MessageList returnAllReadData />
                    </WithComponents>
                  </div>

                  <MessageComposer
                    minRows={1}
                    maxRows={3}
                    additionalTextareaProps={{
                      placeholder: `> type in #${group.name}...`,
                    }}
                  />
                </Channel>
              </Y2KChatMetaContext.Provider>
            )}
          </div>
        </section>

        {!isExpanded && (
          <aside className="hidden h-[clamp(420px,calc(100dvh-164px),580px)] lg:block">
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
          <div className="h-full w-full max-w-sm overflow-y-auto border-l-4 border-black bg-[#FFFBEB] p-5">
            <div className="mb-4 flex items-center justify-between border-b-3 border-black pb-3">
              <h2 className="y2k-mono text-lg font-bold uppercase">
                Circle Info
              </h2>
              <button
                type="button"
                onClick={() => setMobileMembersOpen(false)}
                className="nb-btn nb-btn-surface rounded-[8px] p-2"
                aria-label="Close drawer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {memberSidebar}
          </div>
        </div>
      )}
    </div>
  );
}
