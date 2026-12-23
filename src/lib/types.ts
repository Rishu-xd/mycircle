export interface AIProfile {
  headline?: string;
  summary?: string;
  vibe_tags?: string[];
  conversation_starters?: string[];
  generated_at?: string;
}

export interface Profile {
  id: string;
  display_name: string;
  username: string | null;
  avatar_url: string | null;
  bio: string;
  interests: string[];
  ai_profile: AIProfile;
  created_at: string;
  updated_at: string;
}

export interface Group {
  id: string;
  name: string;
  description: string;
  category: string;
  interests: string[];
  is_private: boolean;
  requires_approval?: boolean;
  location_name?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  max_members: number;
  created_by: string;
  stream_channel_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface GroupMember {
  id: string;
  group_id: string;
  user_id: string;
  role: "owner" | "moderator" | "member";
  joined_at: string;
  profile?: Profile;
}

export interface GroupCardData extends Group {
  member_count: number;
  is_member: boolean;
  user_role: "owner" | "moderator" | "member" | null;
  match_score: number;
  shared_interests: string[];
}
