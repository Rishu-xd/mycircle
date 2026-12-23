import { StreamClient } from "@stream-io/node-sdk";
import type { Group, Profile } from "@/lib/types";

let cachedClient: StreamClient | null = null;

export function getStreamEnv() {
  const apiKey = process.env.NEXT_PUBLIC_STREAM_API_KEY;
  const apiSecret = process.env.STREAM_API_SECRET;
  return {
    apiKey: apiKey ?? "",
    apiSecret: apiSecret ?? "",
    isConfigured: Boolean(apiKey && apiSecret),
  };
}

export function getStreamServerClient(): StreamClient {
  if (cachedClient) return cachedClient;

  const { apiKey, apiSecret, isConfigured } = getStreamEnv();
  if (!isConfigured) {
    throw new Error(
      "Stream Chat credentials missing. Set NEXT_PUBLIC_STREAM_API_KEY and STREAM_API_SECRET in .env.local."
    );
  }

  cachedClient = new StreamClient(apiKey, apiSecret);
  return cachedClient;
}

export function getChannelIdForGroup(groupId: string): string {
  return `group-${groupId}`;
}

export async function syncStreamUsers(profiles: Profile[]): Promise<void> {
  if (profiles.length === 0) return;
  const client = getStreamServerClient();

  await client.upsertUsers(
    profiles.map((profile) => ({
      id: profile.id,
      name: profile.display_name,
      image: profile.avatar_url || undefined,
      role: "user",
      custom: {
        bio: profile.bio,
        interests: profile.interests,
      },
    }))
  );
}

export async function syncStreamUser(profile: Profile): Promise<void> {
  await syncStreamUsers([profile]);
}

export function generateStreamUserToken(userId: string): string {
  const client = getStreamServerClient();
  // 4-hour TTL; client refreshes automatically via tokenOrProvider.
  return client.generateUserToken({
    user_id: userId,
    validity_in_seconds: 60 * 60 * 4,
  });
}

export async function ensureGroupStreamChannel(params: {
  group: Group;
  memberProfiles: Profile[];
}): Promise<string> {
  const { group, memberProfiles } = params;
  const client = getStreamServerClient();
  const channelId = group.stream_channel_id || getChannelIdForGroup(group.id);

  if (memberProfiles.length > 0) {
    await syncStreamUsers(memberProfiles);
  }

  const channel = client.chat.channel("messaging", channelId);
  await channel.getOrCreate({
    data: {
      created_by_id: group.created_by,
      members: memberProfiles.map((member) => ({
        user_id: member.id,
        channel_role:
          member.id === group.created_by ? "channel_moderator" : "channel_member",
      })),
      custom: {
        name: group.name,
        description: group.description,
        category: group.category,
        group_id: group.id,
        is_private: group.is_private,
      },
    },
  });

  // getOrCreate only applies `members` when the channel is first created.
  // Existing channels need an explicit update or newly approved members will
  // pass our Supabase check but still be rejected by Stream ReadChannel ACLs.
  const memberIds = memberProfiles.map((member) => member.id);
  if (memberIds.length > 0) {
    await channel.update({
      add_members: memberIds.map((user_id) => ({ user_id })),
    });
  }

  return channelId;
}

export async function addStreamChannelMember(params: {
  channelId: string;
  profile: Profile;
}): Promise<void> {
  const client = getStreamServerClient();
  await syncStreamUser(params.profile);
  const channel = client.chat.channel("messaging", params.channelId);
  await channel.update({
    add_members: [{ user_id: params.profile.id }],
  });
}

export async function removeStreamChannelMember(params: {
  channelId: string;
  userId: string;
}): Promise<void> {
  const client = getStreamServerClient();
  const channel = client.chat.channel("messaging", params.channelId);
  await channel.update({
    remove_members: [params.userId],
  });
}

export async function deleteGroupStreamChannel(channelId: string): Promise<void> {
  const client = getStreamServerClient();
  const channel = client.chat.channel("messaging", channelId);
  await channel.delete({ hard_delete: false });
}
