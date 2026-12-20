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
  MessageSquarePlus,
  RefreshCw,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useStreamConnection } from "@/components/providers/StreamChatProvider";
import type { Group, GroupMember } from "@/lib/types";

function EmptyConversationState() {
  return (
    <div className="flex h-full min-h-[280px] flex-col items-center justify-center p-6 text-center">
      <div className="border-3 border-black bg-[#FFEB3B] p-4 shadow-[5px_5px_0_#000000]">
        <MessageSquarePlus className="h-8 w-8 stroke-[2.5]" />
      </div>
      <h3 className="mt-4 text-xl font-bold">Start the conversation</h3>
      <p className="mt-1 max-w-sm text-sm text-neutral-700">
        No messages here yet. Say hello, share what you&apos;re working on, or
        drop an icebreaker below.
      </p>
    </div>
  );
}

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
    <div className="flex h-full flex-col justify-between gap-4">
      <div className="space-y-4">
        <div className="border-3 border-black bg-[#FFEB3B] p-4 shadow-[4px_4px_0_#000000]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="nb-badge bg-white text-black">
              {group.category}
            </span>
            {group.is_private && (
              <span className="nb-badge bg-[#FF5252] text-black">
                <Lock className="h-3 w-3" />
                PRIVATE
              </span>
            )}
          </div>
          <p className="mt-3 text-sm leading-relaxed">
            {group.description || "Real-time group circle."}
          </p>
          {group.interests.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {group.interests.map((tag) => (
                <span
                  key={tag}
                  className="border-2 border-black bg-white px-2 py-0.5 text-xs font-bold"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="border-3 border-black bg-white p-4 shadow-[4px_4px_0_#000000]">
          <div className="flex items-center justify-between border-b-2 border-black pb-2.5">
            <h2 className="text-sm font-bold uppercase tracking-wide">
              Members ({members.length} / {group.max_members})
            </h2>
            <span className="nb-badge bg-[#4CAF50] text-black">
              {onlineCount} ONLINE
            </span>
          </div>

          <ul className="mt-3 max-h-[300px] space-y-2.5 overflow-y-auto pr-1">
            {members.map((member) => {
              const isOnline =
                onlineUserIds.has(member.user_id) ||
                (member.user_id === currentUserId && Boolean(client));
              const name = member.profile?.display_name || "Member";

              return (
                <li
                  key={member.id}
                  className="flex items-start justify-between gap-2 border-2 border-black bg-[#FFFBEB] p-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-block h-2.5 w-2.5 shrink-0 border border-black ${
                          isOnline ? "bg-[#4CAF50]" : "bg-neutral-400"
                        }`}
                        title={isOnline ? "Online" : "Offline"}
                      />
                      <span className="truncate text-sm font-bold">
                        {name}
                        {member.user_id === currentUserId ? " (You)" : ""}
                      </span>
                    </div>
                    {member.profile?.username && (
                      <p className="mt-0.5 text-xs text-neutral-700">
                        @{member.profile.username}
                      </p>
                    )}
                  </div>

                  {member.role === "owner" ? (
                    <span className="nb-badge shrink-0 bg-[#FFEB3B] text-black">
                      <Crown className="h-3 w-3" />
                      OWNER
                    </span>
                  ) : (
                    <span className="nb-badge shrink-0 bg-white text-black">
                      {isOnline ? "ONLINE" : "OFFLINE"}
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
            className="border-3 border-black bg-white p-4 shadow-[4px_4px_0_#000000]"
          >
            <label
              htmlFor="add-member-input"
              className="block text-xs font-bold uppercase"
            >
              Add Member (Handle or Name)
            </label>
            {inviteError && (
              <p className="mt-2 border-2 border-black bg-[#FF5252] px-2 py-1 text-xs font-bold">
                {inviteError}
              </p>
            )}
            <div className="mt-2 flex gap-2">
              <input
                id="add-member-input"
                type="text"
                value={inviteIdentifier}
                onChange={(e) => setInviteIdentifier(e.target.value)}
                placeholder="@username or name"
                className="nb-input px-2.5 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={inviting}
                className="nb-btn nb-btn-blue shrink-0 px-3 py-2 text-xs"
                aria-label="Add member"
              >
                <UserPlus className="h-4 w-4" />
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="border-t-3 border-black pt-3">
        {userRole === "owner" ? (
          <button
            type="button"
            onClick={handleDeleteGroup}
            disabled={actionLoading}
            className="nb-btn nb-btn-red w-full px-4 py-2.5 text-xs"
          >
            <Trash2 className="h-4 w-4" />
            {actionLoading ? "Deleting..." : "Delete Circle"}
          </button>
        ) : (
          <button
            type="button"
            onClick={handleLeaveGroup}
            disabled={actionLoading}
            className="nb-btn nb-btn-red w-full px-4 py-2.5 text-xs"
          >
            <LogOut className="h-4 w-4" />
            {actionLoading ? "Leaving..." : "Leave Circle"}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="nb-card flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/dashboard"
            className="nb-btn nb-btn-surface p-2"
            aria-label="Back to dashboard"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-bold sm:text-2xl">
                {group.name}
              </h1>
              <span className="nb-badge bg-[#4CAF50] text-black">
                {onlineCount} ONLINE
              </span>
            </div>
            <p className="truncate text-xs text-neutral-700 sm:text-sm">
              {group.description || `${members.length} members in this circle`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setMobileMembersOpen(true)}
          className="nb-btn nb-btn-accent-yellow px-3.5 py-2 text-xs lg:hidden"
        >
          <Users className="h-4 w-4" />
          Members ({members.length})
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <section className="nb-card flex h-[72vh] min-h-[520px] flex-col overflow-hidden bg-[#fffdf7] lg:col-span-8">
          {connectionError ? (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
              <div className="border-3 border-black bg-[#FF5252] p-4 shadow-[5px_5px_0_#000000]">
                <AlertTriangle className="h-8 w-8" />
              </div>
              <h2 className="mt-4 text-xl font-bold">
                Stream Chat Connection Failed
              </h2>
              <p className="mt-1 max-w-md text-sm">{connectionError}</p>
              <button
                type="button"
                onClick={retryConnection}
                className="nb-btn nb-btn-primary mt-5 px-5 py-2.5 text-sm"
              >
                <RefreshCw className="h-4 w-4" />
                Retry Connection
              </button>
            </div>
          ) : isConnecting || channelLoading ? (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
              <div className="border-3 border-black bg-[#FFEB3B] px-4 py-2 text-sm font-bold shadow-[4px_4px_0_#000000]">
                SYNCING CIRCLE CHANNEL...
              </div>
              <p className="mt-3 text-xs text-neutral-700">
                Verifying membership and loading message history.
              </p>
            </div>
          ) : channelError || !channel ? (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
              <div className="border-3 border-black bg-[#FF5252] p-4 shadow-[5px_5px_0_#000000]">
                <AlertTriangle className="h-8 w-8" />
              </div>
              <h2 className="mt-4 text-xl font-bold">Unable to Open Chat</h2>
              <p className="mt-1 max-w-md text-sm">
                {channelError || "Channel unavailable."}
              </p>
              <button
                type="button"
                onClick={triggerChannelReload}
                className="nb-btn nb-btn-primary mt-5 px-5 py-2.5 text-sm"
              >
                <RefreshCw className="h-4 w-4" />
                Try Again
              </button>
            </div>
          ) : (
            <Channel channel={channel}>
              <div className="flex items-center justify-between border-b-3 border-black bg-[#FFFBEB] px-4 py-2">
                <span className="text-xs font-bold uppercase tracking-wider">
                  # {group.name}
                </span>
                <div className="min-h-[18px] text-xs font-bold text-neutral-800">
                  <TypingIndicatorHeader />
                </div>
              </div>

              <div className="flex-1 overflow-hidden">
                <WithComponents
                  overrides={{ ListEmptyUI: EmptyConversationState }}
                >
                  <MessageList returnAllReadData />
                </WithComponents>
              </div>

              <MessageComposer
                minRows={1}
                maxRows={5}
                additionalTextareaProps={{
                  placeholder: `Message #${group.name}...`,
                }}
              />
            </Channel>
          )}
        </section>

        <aside className="hidden lg:col-span-4 lg:block">{memberSidebar}</aside>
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
              <h2 className="text-xl font-bold">Circle Info</h2>
              <button
                type="button"
                onClick={() => setMobileMembersOpen(false)}
                className="nb-btn nb-btn-surface p-2"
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
