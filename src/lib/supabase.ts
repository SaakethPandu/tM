import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://shgmninybpfahzgqpzsh.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNoZ21uaW55YnBmYWh6Z3FwenNoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTkzOTA0NjYsImV4cCI6MjA3NDk2NjQ2Nn0.Vz-WzQYXqgYkezqqCoL_B1F1Jd8FciyFaOmJ2urri_A';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Profile = {
  id: string;
  username: string | null;
  avatar_url: string | null;
  is_online: boolean | null;
  last_seen: string | null;
  created_at: string;
};

export type Message = {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  created_at: string;
};

export type GlobalMessage = {
  id: string;
  sender_id: string;
  content: string;
  created_at: string;
};

export type GroupMessage = {
  id: string;
  group_id: string;
  sender_id: string;
  content: string;
  created_at: string;
};

export type MessageReaction = {
  id: string;
  message_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
};

export type FriendRequest = {
  id: string;
  sender_id: string;
  receiver_id: string;
  status: 'pending' | 'accepted' | 'rejected';
  created_at: string;
};

export type Friendship = {
  id: string;
  user_id: string;
  friend_id: string;
  created_at: string;
};

export type Group = {
  id: string;
  name: string;
  created_by: string;
  avatar_url: string | null;
  created_at: string;
};

export type GroupMember = {
  id: string;
  group_id: string;
  user_id: string;
  created_at: string;
};

export type ChatListItem = {
  user_id: string;
  username: string | null;
  avatar_url: string | null;
  last_message: string | null;
  last_message_time: string | null;
  unread: boolean;
};
