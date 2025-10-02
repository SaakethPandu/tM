-- =====================================================
-- TEXTINGER DATABASE SETUP - COMPLETE SCHEMA
-- Run this entire script in Supabase SQL Editor
-- =====================================================

-- 1. PROFILES TABLE (Enhanced with online status)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID REFERENCES auth.users(id) PRIMARY KEY,
  username TEXT,
  avatar_url TEXT,
  is_online BOOLEAN DEFAULT false,
  last_seen TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS profiles_is_online_idx ON profiles(is_online);
CREATE INDEX IF NOT EXISTS profiles_last_seen_idx ON profiles(last_seen);

-- 2. PRIVATE MESSAGES TABLE
CREATE TABLE IF NOT EXISTS messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sender_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  receiver_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS messages_sender_receiver_idx ON messages(sender_id, receiver_id, created_at);
CREATE INDEX IF NOT EXISTS messages_receiver_idx ON messages(receiver_id, created_at);

-- 3. GLOBAL MESSAGES TABLE
CREATE TABLE IF NOT EXISTS global_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sender_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS global_messages_created_at_idx ON global_messages(created_at DESC);

-- 4. GROUPS TABLE
CREATE TABLE IF NOT EXISTS groups (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  created_by UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  avatar_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. GROUP MEMBERS TABLE
CREATE TABLE IF NOT EXISTS group_members (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  group_id UUID REFERENCES groups(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(group_id, user_id)
);

CREATE INDEX IF NOT EXISTS group_members_group_idx ON group_members(group_id);
CREATE INDEX IF NOT EXISTS group_members_user_idx ON group_members(user_id);

-- 6. GROUP MESSAGES TABLE
CREATE TABLE IF NOT EXISTS group_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  group_id UUID REFERENCES groups(id) ON DELETE CASCADE NOT NULL,
  sender_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS group_messages_group_created_idx ON group_messages(group_id, created_at);

-- 7. MESSAGE REACTIONS TABLE
CREATE TABLE IF NOT EXISTS message_reactions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  message_id UUID NOT NULL,
  message_type TEXT DEFAULT 'private' CHECK (message_type IN ('private', 'global', 'group')),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  emoji TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(message_id, user_id, emoji)
);

CREATE INDEX IF NOT EXISTS message_reactions_message_idx ON message_reactions(message_id);
CREATE INDEX IF NOT EXISTS message_reactions_type_idx ON message_reactions(message_id, message_type);

-- 8. FRIEND REQUESTS TABLE
CREATE TABLE IF NOT EXISTS friend_requests (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sender_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  receiver_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(sender_id, receiver_id)
);

CREATE INDEX IF NOT EXISTS friend_requests_receiver_status_idx ON friend_requests(receiver_id, status);
CREATE INDEX IF NOT EXISTS friend_requests_sender_idx ON friend_requests(sender_id);

-- 9. FRIENDSHIPS TABLE
CREATE TABLE IF NOT EXISTS friendships (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  friend_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, friend_id)
);

CREATE INDEX IF NOT EXISTS friendships_user_idx ON friendships(user_id);
CREATE INDEX IF NOT EXISTS friendships_friend_idx ON friendships(friend_id);

-- =====================================================
-- AUTO-CREATE PROFILE ON USER SIGNUP
-- =====================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, username, is_online)
  VALUES (new.id, COALESCE(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)), false)
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop trigger if exists and recreate
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- =====================================================
-- ENABLE ROW LEVEL SECURITY (but allow all for now)
-- =====================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE global_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE message_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE friend_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE friendships ENABLE ROW LEVEL SECURITY;

-- Create permissive policies for testing (tighten in production)

-- Profiles
DROP POLICY IF EXISTS "Public profiles are viewable" ON profiles;
CREATE POLICY "Public profiles are viewable" ON profiles FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;
CREATE POLICY "Users can insert own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- Messages
DROP POLICY IF EXISTS "Users can view their messages" ON messages;
CREATE POLICY "Users can view their messages" ON messages FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can send messages" ON messages;
CREATE POLICY "Users can send messages" ON messages FOR INSERT WITH CHECK (auth.uid() = sender_id);

-- Global Messages
DROP POLICY IF EXISTS "Anyone can view global messages" ON global_messages;
CREATE POLICY "Anyone can view global messages" ON global_messages FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can send global messages" ON global_messages;
CREATE POLICY "Users can send global messages" ON global_messages FOR INSERT WITH CHECK (auth.uid() = sender_id);

-- Groups
DROP POLICY IF EXISTS "Users can view groups" ON groups;
CREATE POLICY "Users can view groups" ON groups FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can create groups" ON groups;
CREATE POLICY "Users can create groups" ON groups FOR INSERT WITH CHECK (auth.uid() = created_by);

-- Group Members
DROP POLICY IF EXISTS "Anyone can view group members" ON group_members;
CREATE POLICY "Anyone can view group members" ON group_members FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can add group members" ON group_members;
CREATE POLICY "Users can add group members" ON group_members FOR INSERT WITH CHECK (true);

-- Group Messages
DROP POLICY IF EXISTS "Users can view group messages" ON group_messages;
CREATE POLICY "Users can view group messages" ON group_messages FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can send group messages" ON group_messages;
CREATE POLICY "Users can send group messages" ON group_messages FOR INSERT WITH CHECK (auth.uid() = sender_id);

-- Message Reactions
DROP POLICY IF EXISTS "Anyone can view reactions" ON message_reactions;
CREATE POLICY "Anyone can view reactions" ON message_reactions FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can add reactions" ON message_reactions;
CREATE POLICY "Users can add reactions" ON message_reactions FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can remove reactions" ON message_reactions;
CREATE POLICY "Users can remove reactions" ON message_reactions FOR DELETE USING (auth.uid() = user_id);

-- Friend Requests
DROP POLICY IF EXISTS "Users can view friend requests" ON friend_requests;
CREATE POLICY "Users can view friend requests" ON friend_requests FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can send friend requests" ON friend_requests;
CREATE POLICY "Users can send friend requests" ON friend_requests FOR INSERT WITH CHECK (auth.uid() = sender_id);

DROP POLICY IF EXISTS "Users can update friend requests" ON friend_requests;
CREATE POLICY "Users can update friend requests" ON friend_requests FOR UPDATE USING (auth.uid() = receiver_id OR auth.uid() = sender_id);

-- Friendships
DROP POLICY IF EXISTS "Users can view friendships" ON friendships;
CREATE POLICY "Users can view friendships" ON friendships FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can create friendships" ON friendships;
CREATE POLICY "Users can create friendships" ON friendships FOR INSERT WITH CHECK (true);

-- =====================================================
-- ENABLE REALTIME
-- Note: You must also enable replication in the Supabase Dashboard
-- Go to Database > Replication and enable these tables:
-- - profiles
-- - messages
-- - global_messages
-- - group_messages
-- - message_reactions
-- - friend_requests
-- =====================================================

-- Grant necessary permissions
GRANT ALL ON profiles TO authenticated;
GRANT ALL ON messages TO authenticated;
GRANT ALL ON global_messages TO authenticated;
GRANT ALL ON groups TO authenticated;
GRANT ALL ON group_members TO authenticated;
GRANT ALL ON group_messages TO authenticated;
GRANT ALL ON message_reactions TO authenticated;
GRANT ALL ON friend_requests TO authenticated;
GRANT ALL ON friendships TO authenticated;

-- =====================================================
-- DONE! 
-- Next steps:
-- 1. Enable Realtime in Dashboard > Database > Replication
-- 2. Test the application
-- =====================================================
