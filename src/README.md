# 💬 Textinger - Real-Time Messenger App

A modern, feature-rich messaging application built with React, Tailwind CSS, and Supabase.

---

## 🔴 SEEING ERRORS? START HERE! 🔴

If you're seeing errors like:
```
"Could not find the table 'public.message_reactions' in the schema cache"
```

**👉 This means you need to set up the database first!**

### Quick Fix (3 minutes):

1. **Run SQL:** Open [`/database-setup.sql`](/database-setup.sql) → Copy all → Paste at [Supabase SQL Editor](https://supabase.com/dashboard/project/shgmninybpfahzgqpzsh/sql/new) → Click "Run"

2. **Enable Realtime:** Go to [Database Replication](https://supabase.com/dashboard/project/shgmninybpfahzgqpzsh/database/replication) → Enable: `profiles`, `messages`, `global_messages`, `group_messages`, `message_reactions`, `friend_requests`

3. **Refresh:** Press Ctrl+Shift+R → Click "Recheck Database" → Done! ✅

**📖 Detailed guide:** See [`/START_HERE.md`](/START_HERE.md) or [`/QUICK_FIX.md`](/QUICK_FIX.md)

---

## ✨ Features

### 🌍 Global Chat
- Public chat room for all users
- Unique blue-cyan-blue gradient styling
- Real-time message updates

### 💬 Private Messaging
- One-on-one conversations
- Real-time message delivery
- Click chat header to view friend's profile

### 👥 Group Chats ("Gangs")
- Create groups with friends
- Multi-user conversations
- Distinct cyan-blue gradient styling

### 🎭 Message Reactions
- Add emoji reactions to any message (👍❤️😂😮😢🔥)
- Real-time reaction updates
- Remove your own reactions

### 👫 Friend System
- Send/receive friend requests
- Accept or reject requests
- Badge notifications for pending requests
- Only friends can be added to groups

### 🟢 Presence System
- Real-time online/offline status
- Green dot for online users
- Gray dot for offline users
- 30-second heartbeat updates

### 🔔 Notifications
- Sound plays on new messages
- Visual badge for friend requests
- Real-time UI updates

### 🎨 Beautiful UI
- Gradient backgrounds and headers
- Animated message transitions
- Different bubble styles per chat type
- Custom scrollbars
- Smooth animations throughout

## 🚀 Quick Setup

### Prerequisites
- Node.js installed
- Supabase account (already configured)

### Step 1: Install Dependencies
```bash
npm install
```

### Step 2: Set Up Database
1. Open [Supabase Dashboard](https://supabase.com/dashboard/project/shgmninybpfahzgqpzsh)
2. Go to **SQL Editor**
3. Copy and paste entire content of `/database-setup.sql`
4. Click **Run**

### Step 3: Enable Realtime
1. Go to **Database** → **Replication**
2. Enable these tables:
   - profiles
   - messages
   - global_messages
   - group_messages
   - message_reactions
   - friend_requests

### Step 4: Run the App
```bash
npm run dev
```

## 📖 Documentation

- **[QUICK_FIX.md](/QUICK_FIX.md)** - Fast setup guide (3 minutes)
- **[SETUP_GUIDE.md](/SETUP_GUIDE.md)** - Complete setup & troubleshooting
- **[DEVELOPER_NOTES.md](/DEVELOPER_NOTES.md)** - Technical documentation
- **[database-setup.sql](/database-setup.sql)** - Complete SQL schema

## 🎯 How to Use

### Create an Account
1. Enter email, password, and username
2. Click "Sign Up"
3. You're in!

### Try Global Chat
1. Click "Global Chat" at top of list
2. Send a message
3. Everyone sees it instantly!

### Send Friend Request
1. Search for a user
2. Click on their name to open chat
3. Click their avatar/name in chat header
4. Click "Send Friend Request"

### Create a Group
1. Accept a friend request first
2. Click "Create New Gang"
3. Enter group name
4. Select friends
5. Start chatting!

### React to Messages
1. Hover over any message
2. Click the smile icon
3. Choose an emoji
4. See it appear below the message!

## 🛠️ Tech Stack

- **Frontend:** React + TypeScript
- **Styling:** Tailwind CSS v4
- **UI Components:** Shadcn/UI
- **Backend:** Supabase (PostgreSQL)
- **Real-time:** Supabase Realtime
- **Auth:** Supabase Auth
- **Icons:** Lucide React
- **Notifications:** Sonner (Toast) + Web Audio API

## 📁 Project Structure

```
/components/
  AuthScreen.tsx              # Login/Signup
  ChatListScreen.tsx          # List of all chats
  ChatScreen.tsx              # Universal chat interface
  ProfileScreen.tsx           # User profile view/edit
  FriendRequestsScreen.tsx    # Friend request management
  CreateGroupDialog.tsx       # Group creation dialog
  MessageReactions.tsx        # Reaction picker
  TypingIndicator.tsx         # Typing animation
  /ui/                        # Shadcn components

/lib/
  supabase.ts                 # Supabase client & types
  notificationSound.ts        # Web Audio notification

/styles/
  globals.css                 # Custom theme & animations

App.tsx                       # Main app router
database-setup.sql            # Complete database schema
```

## 🔧 Configuration

### Database Tables
- `profiles` - User accounts
- `messages` - Private messages
- `global_messages` - Public chat
- `groups` - Group metadata
- `group_members` - Group membership
- `group_messages` - Group chat messages
- `message_reactions` - Emoji reactions
- `friend_requests` - Friend request system
- `friendships` - Accepted friendships

### Environment
Supabase credentials are hardcoded in `/lib/supabase.ts`:
- Project URL: `https://shgmninybpfahzgqpzsh.supabase.co`
- Anon Key: Already configured

## 🎨 Color Scheme

- **Primary:** `#4361ee` (Blue)
- **Accent:** `#4cc9f0` (Cyan)
- **Danger:** `#f72585` (Pink)
- **Light:** `#f8f9fa` (Light gray)
- **Dark:** `#1a1a2e` (Dark blue-gray)

## 🐛 Common Issues

### "Failed to add reaction"
→ Run `/database-setup.sql` and enable Realtime for `message_reactions`

### "Online status not working"
→ Enable Realtime for `profiles` table

### "Friend requests not showing"
→ Enable Realtime for `friend_requests` table

### "Input box moves"
→ Hard refresh (Ctrl+Shift+R)

See [SETUP_GUIDE.md](/SETUP_GUIDE.md) for detailed troubleshooting.

## ✅ Testing Checklist

- [ ] Sign up creates account
- [ ] Can send private messages
- [ ] Can use global chat
- [ ] Can send friend request
- [ ] Can accept/reject request
- [ ] Can create group
- [ ] Can send group messages
- [ ] Can add reactions
- [ ] Online status shows correctly
- [ ] Notification sound plays
- [ ] Real-time updates work
- [ ] Can view friend's profile from chat

## 🚧 Future Features

- Typing indicators (Supabase Presence)
- File/image uploads
- Message editing & deletion
- Read receipts
- Push notifications
- Voice/video calls
- End-to-end encryption

## 📄 License

This project is open source and available for personal and commercial use.

## 🤝 Contributing

Feel free to fork, modify, and improve this project!

---

**Built with ❤️ using React, Tailwind CSS, and Supabase**
