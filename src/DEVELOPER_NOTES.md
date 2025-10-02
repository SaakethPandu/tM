# Textinger - Enhanced Messenger App - Developer Handoff Notes

## 🔗 Supabase Integration

### Project Configuration
- **Project URL**: `https://shgmninybpfahzgqpzsh.supabase.co`
- **Anon Public Key**: Already configured in `/lib/supabase.ts`

---

## 🗄️ Database Schema Required

### 1. `profiles` table (UPDATED)
```sql
CREATE TABLE profiles (
  id UUID REFERENCES auth.users(id) PRIMARY KEY,
  username TEXT,
  avatar_url TEXT,
  is_online BOOLEAN DEFAULT false,
  last_seen TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX profiles_is_online_idx ON profiles(is_online);
CREATE INDEX profiles_last_seen_idx ON profiles(last_seen);

-- Enable Row Level Security (optional - currently disabled for testing)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Policies (optional)
CREATE POLICY "Public profiles are viewable by everyone"
  ON profiles FOR SELECT
  USING (true);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id);
```

### 2. `messages` table (Private Messages)
```sql
CREATE TABLE messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sender_id UUID REFERENCES profiles(id) NOT NULL,
  receiver_id UUID REFERENCES profiles(id) NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for faster queries
CREATE INDEX messages_sender_receiver_idx ON messages(sender_id, receiver_id, created_at);
CREATE INDEX messages_receiver_idx ON messages(receiver_id, created_at);

-- Enable RLS (optional)
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own messages"
  ON messages FOR SELECT
  USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

CREATE POLICY "Users can insert their own messages"
  ON messages FOR INSERT
  WITH CHECK (auth.uid() = sender_id);
```

### 3. `global_messages` table (NEW - Global Chat)
```sql
CREATE TABLE global_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sender_id UUID REFERENCES profiles(id) NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for chronological ordering
CREATE INDEX global_messages_created_at_idx ON global_messages(created_at DESC);

-- Enable RLS (optional)
ALTER TABLE global_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view global messages"
  ON global_messages FOR SELECT
  USING (true);

CREATE POLICY "Authenticated users can send global messages"
  ON global_messages FOR INSERT
  WITH CHECK (auth.uid() = sender_id);
```

### 4. `groups` table (NEW - Group Chats / "Gangs")
```sql
CREATE TABLE groups (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  created_by UUID REFERENCES profiles(id) NOT NULL,
  avatar_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS (optional)
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view groups they're a member of"
  ON groups FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_members.group_id = groups.id
      AND group_members.user_id = auth.uid()
    )
  );

CREATE POLICY "Authenticated users can create groups"
  ON groups FOR INSERT
  WITH CHECK (auth.uid() = created_by);
```

### 5. `group_members` table (NEW - Group Membership)
```sql
CREATE TABLE group_members (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  group_id UUID REFERENCES groups(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(group_id, user_id)
);

-- Indexes
CREATE INDEX group_members_group_idx ON group_members(group_id);
CREATE INDEX group_members_user_idx ON group_members(user_id);

-- Enable RLS (optional)
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view group members"
  ON group_members FOR SELECT
  USING (true);

CREATE POLICY "Group creators can add members"
  ON group_members FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM groups
      WHERE groups.id = group_members.group_id
      AND groups.created_by = auth.uid()
    )
  );
```

### 6. `group_messages` table (NEW - Group Chat Messages)
```sql
CREATE TABLE group_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  group_id UUID REFERENCES groups(id) ON DELETE CASCADE NOT NULL,
  sender_id UUID REFERENCES profiles(id) NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes
CREATE INDEX group_messages_group_created_idx ON group_messages(group_id, created_at);

-- Enable RLS (optional)
ALTER TABLE group_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Group members can view messages"
  ON group_messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_members.group_id = group_messages.group_id
      AND group_members.user_id = auth.uid()
    )
  );

CREATE POLICY "Group members can send messages"
  ON group_messages FOR INSERT
  WITH CHECK (
    auth.uid() = sender_id AND
    EXISTS (
      SELECT 1 FROM group_members
      WHERE group_members.group_id = group_messages.group_id
      AND group_members.user_id = auth.uid()
    )
  );
```

### 7. `message_reactions` table (NEW - Emoji Reactions)
```sql
CREATE TABLE message_reactions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  message_id UUID NOT NULL, -- Can reference messages, global_messages, or group_messages
  user_id UUID REFERENCES profiles(id) NOT NULL,
  emoji TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(message_id, user_id, emoji)
);

-- Indexes
CREATE INDEX message_reactions_message_idx ON message_reactions(message_id);

-- Enable RLS (optional)
ALTER TABLE message_reactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view reactions"
  ON message_reactions FOR SELECT
  USING (true);

CREATE POLICY "Users can add their own reactions"
  ON message_reactions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can remove their own reactions"
  ON message_reactions FOR DELETE
  USING (auth.uid() = user_id);
```

### 8. `friend_requests` table (NEW - Friend System)
```sql
CREATE TABLE friend_requests (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sender_id UUID REFERENCES profiles(id) NOT NULL,
  receiver_id UUID REFERENCES profiles(id) NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(sender_id, receiver_id)
);

-- Indexes
CREATE INDEX friend_requests_receiver_status_idx ON friend_requests(receiver_id, status);
CREATE INDEX friend_requests_sender_idx ON friend_requests(sender_id);

-- Enable RLS (optional)
ALTER TABLE friend_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view requests involving them"
  ON friend_requests FOR SELECT
  USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

CREATE POLICY "Users can send friend requests"
  ON friend_requests FOR INSERT
  WITH CHECK (auth.uid() = sender_id);

CREATE POLICY "Receivers can update request status"
  ON friend_requests FOR UPDATE
  USING (auth.uid() = receiver_id);
```

### 9. `friendships` table (NEW - Accepted Friends)
```sql
CREATE TABLE friendships (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  friend_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, friend_id)
);

-- Indexes
CREATE INDEX friendships_user_idx ON friendships(user_id);
CREATE INDEX friendships_friend_idx ON friendships(friend_id);

-- Enable RLS (optional)
ALTER TABLE friendships ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own friendships"
  ON friendships FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create friendships from accepted requests"
  ON friendships FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM friend_requests
      WHERE (
        (friend_requests.sender_id = user_id AND friend_requests.receiver_id = friend_id) OR
        (friend_requests.sender_id = friend_id AND friend_requests.receiver_id = user_id)
      )
      AND friend_requests.status = 'accepted'
    )
  );
```

---

## 🔄 Enable Realtime

Enable realtime for the following tables in your Supabase dashboard:

1. Go to **Database → Replication**
2. Enable replication for:
   - `messages`
   - `global_messages`
   - `group_messages`
   - `message_reactions`
   - `friend_requests`
   - `profiles` (for online status updates)

---

## 🤖 Auto-create Profile on Signup (Trigger)

```sql
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, username, is_online)
  VALUES (new.id, new.email, false);
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();
```

---

## 🏗️ Application Architecture

### Tech Stack
- **React** - UI framework with hooks
- **TypeScript** - Type safety
- **Tailwind CSS v4** - Modern styling
- **Supabase** - Backend (Auth + Database + Realtime)
- **Shadcn/UI** - Component library
- **Web Audio API** - Notification sounds

### File Structure
```
/lib/
  supabase.ts              # Supabase client & all type definitions
  notificationSound.ts     # Web Audio API notification sound

/components/
  AuthScreen.tsx           # Login/Signup screen
  ChatListScreen.tsx       # List of all chats (private, global, groups)
  ChatScreen.tsx           # Universal chat screen (handles all chat types)
  ProfileScreen.tsx        # User profile & settings (own + others)
  FriendRequestsScreen.tsx # Manage friend requests
  CreateGroupDialog.tsx    # Dialog to create new groups
  MessageReactions.tsx     # Emoji reaction picker & display
  TypingIndicator.tsx      # Animated typing indicator
  /ui/                     # Shadcn components

/App.tsx                   # Main app with routing logic
/styles/globals.css        # Custom Tailwind theme
```

---

## 🎨 Design System

### Colors
- **Primary**: `#4361ee` (Blue)
- **Accent**: `#4cc9f0` (Cyan)
- **Danger**: `#f72585` (Pink)
- **Light**: `#f8f9fa` (Light gray)
- **Dark**: `#1a1a2e` (Dark blue-gray)

### Bubble Styles by Chat Type

#### Private Chat
- **Outgoing**: Blue-to-cyan gradient (`#4361ee` → `#4cc9f0`)
- **Incoming**: White with subtle shadow

#### Global Chat
- **Outgoing**: Blue-cyan-blue gradient (animated)
- **Incoming**: White with blue border
- **Header**: Animated gradient background
- **Icon**: Globe

#### Group Chat ("Gang")
- **Outgoing**: Cyan-to-blue gradient (`#4cc9f0` → `#4361ee`)
- **Incoming**: White with cyan border
- **Header**: Cyan-blue gradient
- **Icon**: Users (group)
- **Badge**: "Gang" label

---

## ✨ Enhanced Features

### 🌍 Global Chat
- Public chat room visible to all users
- Distinct animated gradient bubble style
- Real-time updates for all participants
- Globe icon in header
- Permanent position at top of chat list

### 👥 Group Chats ("Gang")
- Users can create groups with friends
- Requires accepting friend requests first
- Group creator selects members from friend list
- Distinct cyan-blue gradient styling
- Shows member count in header
- Group messages show sender avatar and name

### 🎭 Message Reactions
- Tap smile icon on any message to add emoji
- Default emojis: 👍 ❤️ 😂 😮 😢 🔥
- Reactions grouped by emoji with count
- User's own reactions highlighted
- Real-time reaction updates

### ⌨️ Typing Indicators
- Shows "User is typing..." with animated dots
- Triggered when user types in input
- Disappears after 2 seconds of no input
- Different styling for private/global/group chats

### 🟢 Online/Offline Status
- Green dot = Online
- Gray dot = Offline
- Shown on avatars in chat list and profiles
- Updates in real-time
- Heartbeat system updates status every 30 seconds
- Status set to offline on app close/unmount

### 👫 Friend Requests & Friends
- Users can send friend requests to others
- Requests show in dedicated screen with badge count
- Accept/Reject buttons for pending requests
- Accepting creates bidirectional friendship
- Only friends can be added to groups
- Friend status shown on profiles

### 🔔 Notification Sounds
- Web Audio API generates simple beep sound
- Plays on new message arrival (private, global, group)
- Only plays for messages from others (not own messages)
- Non-intrusive 800Hz sine wave tone (0.3s duration)

### 🎨 UI/UX Enhancements
- Animated message send/receive (fade-in from bottom)
- Gradient animations on headers
- Smooth transitions between screens
- Visual unread indicators
- Badge notifications for friend requests
- Different icons for chat types
- Rounded bubble design with tail indicators

---

## 🔄 Real-time Features

### How Real-time Works

#### Message Updates
```typescript
// Subscribe to new messages
const channel = supabase
  .channel('message-channel')
  .on('postgres_changes', {
    event: 'INSERT',
    schema: 'public',
    table: 'messages', // or global_messages, group_messages
  }, (payload) => {
    // Handle new message
    if (payload.new.sender_id !== currentUserId) {
      playNotificationSound();
    }
    loadMessages();
  })
  .subscribe();
```

#### Online Status
- Client updates `is_online` and `last_seen` every 30 seconds via heartbeat
- Sets `is_online = false` on component unmount
- Other clients subscribe to profile updates to see status changes

#### Friend Requests
- Real-time subscription on `friend_requests` table
- Badge count updates automatically
- Toast notifications on new requests

---

## 🔒 Security Notes

### Current State (Testing)
- **RLS is mentioned but DISABLED** for easier testing
- **Open access** to all tables
- **No data validation** beyond basic constraints

### Production Recommendations

1. **Enable RLS** on all tables
2. **Implement Policies**:
   - Users can only see their own private messages
   - Users can only see global messages (public)
   - Users can only see group messages for groups they're in
   - Users can only send messages as themselves
   - Users can only manage their own reactions
   - Users can only accept/reject requests sent to them

3. **Add Validation**:
   - Message length limits (prevent spam)
   - Rate limiting on message sends
   - Friend request limits per day
   - Group size limits

4. **Best Practices**:
   - Never expose service role key
   - Add email verification for signups
   - Implement proper error logging
   - Add analytics for abuse detection
   - Consider content moderation for global chat

---

## 📱 Complete Feature List

### ✅ Implemented

#### Authentication
- [x] Email/password signup
- [x] Email/password login
- [x] Auto-create profile on signup
- [x] Logout functionality
- [x] Session persistence

#### Messaging
- [x] Private 1-on-1 messaging
- [x] Global public chat
- [x] Group chats (gangs)
- [x] Real-time message delivery
- [x] Message timestamps
- [x] Auto-scroll to newest message
- [x] Different bubble styles per chat type

#### Social Features
- [x] Friend request system
- [x] Accept/reject requests
- [x] Friend list (via friendships)
- [x] View other user profiles
- [x] Send friend request from profile

#### Interactions
- [x] Message reactions (6 emoji options)
- [x] Add/remove reactions
- [x] Reaction counts
- [x] Typing indicators (UI ready)

#### Presence
- [x] Online/offline status
- [x] Last seen timestamp
- [x] Green/gray dot indicators
- [x] Real-time status updates
- [x] Heartbeat system (30s intervals)

#### Groups
- [x] Create group with friends
- [x] Select multiple members
- [x] Group name and avatar
- [x] Group message history
- [x] Member count display

#### UI/UX
- [x] Toast notifications
- [x] Loading states
- [x] Empty states
- [x] Search functionality
- [x] Badge notifications
- [x] Gradient themes
- [x] Animated transitions
- [x] Notification sounds

#### Profile Management
- [x] Edit username
- [x] Edit avatar URL
- [x] View email
- [x] Online status display

### 🔮 Future Enhancements (Not Implemented)

- [ ] Actual typing indicator presence (using Supabase Presence)
- [ ] Push notifications (browser/mobile)
- [ ] File/image uploads
- [ ] Voice messages
- [ ] Video calls
- [ ] Message search
- [ ] Message deletion
- [ ] Edit messages
- [ ] Message read receipts
- [ ] User blocking
- [ ] Group admin roles
- [ ] Remove group members
- [ ] Leave group
- [ ] Mute notifications per chat
- [ ] Archive chats
- [ ] Custom emoji reactions
- [ ] Reply to specific message
- [ ] Forward messages
- [ ] Export chat history
- [ ] Dark mode
- [ ] Multiple device sync
- [ ] End-to-end encryption

---

## 🚀 Getting Started

### 1. Set up Supabase

1. Create all tables using the SQL above (in order)
2. Enable realtime on: `messages`, `global_messages`, `group_messages`, `message_reactions`, `friend_requests`, `profiles`
3. Set up the auto-profile trigger
4. (Optional) Enable RLS and create policies for production

### 2. Test the App

#### Basic Flow:
1. Create two accounts (User A & User B)
2. Log in as User A
3. Search for User B by username
4. Send a friend request
5. Log in as User B
6. Accept friend request
7. Create a group chat with User A
8. Try global chat
9. Test message reactions
10. Test real-time updates (open two browser windows)

#### Testing Checklist:
- [ ] Sign up creates profile
- [ ] Can search for users
- [ ] Can send/receive private messages
- [ ] Can post to global chat
- [ ] Can send friend request
- [ ] Can accept/reject friend request
- [ ] Can create group with friends
- [ ] Can send group messages
- [ ] Reactions work on all message types
- [ ] Online status updates in real-time
- [ ] Notification sound plays on new messages
- [ ] Chat list updates automatically
- [ ] Can edit profile

### 3. Production Deployment

1. **Enable RLS** on all tables
2. **Create policies** for proper access control
3. **Set up email verification** in Supabase Auth
4. **Configure custom domain**
5. **Set up error monitoring** (e.g., Sentry)
6. **Add analytics** (e.g., Google Analytics, Mixpanel)
7. **Implement rate limiting** (Supabase Edge Functions)
8. **Add content moderation** for global chat
9. **Set up backup strategy**
10. **Test thoroughly** with real users

---

## 💡 Development Tips

### Debugging Real-time

If real-time isn't working:
1. Check Supabase dashboard → Database → Replication
2. Ensure tables are enabled for replication
3. Check browser console for subscription errors
4. Verify channel names are unique
5. Make sure to call `.subscribe()` on channels

### Performance Optimization

**For large chat histories:**
- Implement pagination (load last 50 messages, load more on scroll)
- Use virtual scrolling for very long conversations
- Cache messages locally (IndexedDB)

**For many groups:**
- Lazy load group members
- Cache group metadata
- Debounce search queries

### Testing Presence Features

To test typing indicators with real Supabase Presence:
```typescript
const channel = supabase.channel(`typing:${chatId}`);

// Broadcast typing status
channel.send({
  type: 'broadcast',
  event: 'typing',
  payload: { user_id: currentUserId, is_typing: true }
});

// Listen for typing status
channel.on('broadcast', { event: 'typing' }, (payload) => {
  // Update UI
});
```

---

## 🐛 Known Issues / Limitations

1. **Typing Indicator**: UI is ready but uses simulated presence (not real Supabase Presence)
2. **Attachments**: UI button exists but doesn't function
3. **No Pagination**: All messages load at once (performance issue for long chats)
4. **No Message Search**: Can only search for users/chats
5. **Notification Sound**: Simple beep only, no custom sound selection
6. **Avatar Upload**: URL input only, no file upload to Supabase Storage
7. **Group Management**: Can't remove members or leave group after creation
8. **No Read Receipts**: Can't see if message was read
9. **No Edit/Delete**: Messages are permanent once sent
10. **Single Device**: No sync across multiple devices

---

## 📚 Reference

### Supabase Documentation
- [Supabase Docs](https://supabase.com/docs)
- [Realtime](https://supabase.com/docs/guides/realtime)
- [Auth](https://supabase.com/docs/guides/auth)
- [RLS](https://supabase.com/docs/guides/auth/row-level-security)
- [Discord](https://discord.supabase.com)

### App-specific Code
- All types defined in `/lib/supabase.ts`
- Notification sound in `/lib/notificationSound.ts`
- Chat logic in `/components/ChatScreen.tsx`
- Real-time subscriptions in `ChatListScreen.tsx` and `ChatScreen.tsx`

---

## 🎯 Quick Command Reference

### Create All Tables (Run in Supabase SQL Editor)

Run the SQL blocks above in this order:
1. profiles (updated with is_online, last_seen)
2. messages
3. global_messages
4. groups
5. group_members
6. group_messages
7. message_reactions
8. friend_requests
9. friendships
10. Trigger: handle_new_user()

### Enable Realtime

Dashboard → Database → Replication → Enable for:
- `messages`
- `global_messages`
- `group_messages`
- `message_reactions`
- `friend_requests`
- `profiles`

---

**Ready to build the next generation of real-time messaging! 🚀**
