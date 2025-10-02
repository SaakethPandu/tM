# 🚀 Textinger Setup Guide

## Quick Start (5 minutes)

### Step 1: Set Up Supabase Database

1. **Go to your Supabase Dashboard**
   - Navigate to: https://supabase.com/dashboard/project/shgmninybpfahzgqpzsh

2. **Open SQL Editor**
   - Click on **SQL Editor** in the left sidebar
   - Click **New query**

3. **Copy and Paste the Entire SQL Script**
   - Open the file `/database-setup.sql` in this project
   - Copy ALL the content (Ctrl+A, Ctrl+C)
   - Paste it into the SQL Editor
   - Click **Run** or press Ctrl+Enter

4. **Wait for Success Message**
   - You should see "Success. No rows returned"
   - This means all tables, indexes, and policies were created!

### Step 2: Enable Realtime

1. **Go to Database > Replication** in Supabase Dashboard

2. **Enable replication for these tables:**
   - ✅ `profiles`
   - ✅ `messages`
   - ✅ `global_messages`
   - ✅ `group_messages`  
   - ✅ `message_reactions`
   - ✅ `friend_requests`

3. **Click "Enable" for each table** (it will turn green)

### Step 3: Test the App!

1. **Create an Account**
   - Enter email and password
   - Click "Sign Up"
   - A profile will be automatically created

2. **Try Global Chat**
   - Click on "Global Chat" at the top of chat list
   - Send a message
   - Open another browser window (incognito) and create a second account
   - See messages appear in real-time!

3. **Test Friend Requests**
   - In the second account, click the profile icon on someone's name
   - Click "Send Friend Request"
   - In the first account, click the friend request icon (top right)
   - Accept the request
   - Now you can create groups together!

4. **Create a Group**
   - After accepting friend request, click "Create New Gang"
   - Enter a name
   - Select your friend
   - Start chatting!

5. **Test Reactions**
   - Click the smile icon on any message
   - Select an emoji
   - See it appear below the message!

---

## ✅ Troubleshooting

### "Failed to add reaction"

**Problem:** The `message_reactions` table wasn't created or RLS is blocking it.

**Solution:**
1. Go to Supabase Dashboard > SQL Editor
2. Run this query:
   ```sql
   SELECT * FROM message_reactions LIMIT 1;
   ```
3. If you get an error, re-run the entire `/database-setup.sql` script
4. Make sure to enable replication for `message_reactions`

### "Online status not working"

**Problem:** The `profiles` table doesn't have `is_online` and `last_seen` columns.

**Solution:**
1. Go to Supabase Dashboard > SQL Editor
2. Run:
   ```sql
   ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_online BOOLEAN DEFAULT false;
   ALTER TABLE profiles ADD COLUMN IF NOT EXISTS last_seen TIMESTAMP WITH TIME ZONE DEFAULT NOW();
   ```
3. Enable replication for `profiles` table in Database > Replication

### "Friend requests not showing"

**Problem:** The `friend_requests` or `friendships` tables don't exist.

**Solution:**
1. Re-run the entire `/database-setup.sql` script
2. Check that both tables exist:
   ```sql
   SELECT table_name FROM information_schema.tables 
   WHERE table_schema = 'public' 
   AND table_name IN ('friend_requests', 'friendships');
   ```

### "Input box disappears or moves"

**Problem:** CSS layout issue (should be fixed now).

**Solution:** The input box is now fixed at the bottom with `flex-shrink-0`. If still having issues, hard refresh the page (Ctrl+Shift+R).

### "Can't send messages"

**Problem:** Supabase tables not created or RLS policies blocking.

**Solution:**
1. Check that tables exist in Supabase Dashboard > Database > Tables
2. Re-run `/database-setup.sql` if any are missing
3. The SQL script includes permissive policies for testing

---

## 🎨 UI Features

### Different Bubble Styles

- **Private Chat:** Blue to cyan gradient for your messages, white for theirs
- **Global Chat:** Blue-cyan-blue animated gradient for yours, white with blue border for others
- **Group Chat:** Cyan to blue gradient for yours, white with cyan border for others

### Click Features

- **Chat Header (Private Chat):** Click to view the other user's profile
- **Message Smile Icon:** Click to add emoji reactions
- **Friend Request Badge:** Shows count of pending requests
- **Online Status:** Green dot = online, gray = offline

### Animations

- Messages fade in from bottom
- Headers have animated gradients
- Typing indicator has bouncing dots
- Smooth transitions between screens

---

## 📊 Database Structure

### Tables Created

1. **profiles** - User accounts (auto-created on signup)
2. **messages** - Private 1-on-1 messages
3. **global_messages** - Public chat for everyone
4. **groups** - Group chat metadata
5. **group_members** - Who's in each group
6. **group_messages** - Messages in groups
7. **message_reactions** - Emoji reactions on messages
8. **friend_requests** - Pending/accepted/rejected requests
9. **friendships** - Bidirectional friend relationships

### Important Notes

- **RLS is enabled** but policies are permissive for testing
- **Auto-profile creation** happens via database trigger
- **Realtime** must be manually enabled in dashboard
- **ON DELETE CASCADE** ensures cleanup when users/groups are deleted

---

## 🔧 Advanced Configuration

### Tighten Security (Production)

The current setup has permissive policies for easy testing. For production:

1. **Restrict message viewing:**
   ```sql
   DROP POLICY "Users can view their messages" ON messages;
   CREATE POLICY "Users can view their messages" ON messages 
   FOR SELECT USING (auth.uid() = sender_id OR auth.uid() = receiver_id);
   ```

2. **Restrict group messages to members only:**
   ```sql
   DROP POLICY "Users can view group messages" ON group_messages;
   CREATE POLICY "Users can view group messages" ON group_messages 
   FOR SELECT USING (
     EXISTS (
       SELECT 1 FROM group_members 
       WHERE group_members.group_id = group_messages.group_id 
       AND group_members.user_id = auth.uid()
     )
   );
   ```

3. **Add rate limiting** (requires Supabase Edge Functions)

### Add Email Verification

1. Go to Supabase Dashboard > Authentication > Settings
2. Enable "Confirm email"
3. Configure email templates
4. Update signup flow to show "Check your email" message

### Custom Domain

1. Go to Supabase Dashboard > Project Settings > Custom Domains
2. Add your domain
3. Update DNS records
4. Update `/lib/supabase.ts` with new URL

---

## 📱 Testing Checklist

Use this checklist to verify everything works:

- [ ] Can create account
- [ ] Profile auto-created with username
- [ ] Can log in
- [ ] Can log out
- [ ] Can edit profile (username, avatar)
- [ ] Can search for users
- [ ] Can send private message
- [ ] Messages appear in real-time (test with 2 browser windows)
- [ ] Can click header to view other user's profile
- [ ] Can send friend request from profile
- [ ] Friend request appears with badge notification
- [ ] Can accept friend request
- [ ] Can reject friend request
- [ ] Friendship created after accepting
- [ ] Can create group chat with friends
- [ ] Can send group messages
- [ ] Group messages show sender name and avatar
- [ ] Can use global chat
- [ ] Global messages visible to all users
- [ ] Can add reactions to messages (all types)
- [ ] Can remove own reactions
- [ ] Reaction counts update in real-time
- [ ] Online status shows green dot
- [ ] Offline status shows gray dot
- [ ] Status updates in real-time
- [ ] Notification sound plays on new messages
- [ ] Sound only plays for others' messages (not own)
- [ ] Input box stays at bottom
- [ ] Scrolling works properly
- [ ] Different bubble colors for each chat type

---

## 🎯 Feature Roadmap

### Currently Working ✅

- Private messaging
- Global chat
- Group chats
- Friend requests & friendships
- Message reactions
- Online/offline status
- Real-time updates
- Notification sounds
- Profile viewing
- Search functionality

### Not Yet Implemented 🔮

- Typing indicators (UI ready, needs Supabase Presence)
- File/image uploads
- Message editing
- Message deletion
- Read receipts
- User blocking
- Group admin controls
- Voice/video calls
- Push notifications
- End-to-end encryption

---

## 💡 Tips

1. **Use Chrome DevTools** to see real-time subscriptions in Network tab
2. **Check Console** for detailed error messages
3. **Use two browser windows** (one regular, one incognito) to test real-time features
4. **Enable Realtime first** - this is the #1 reason for "not updating" issues
5. **Hard refresh** (Ctrl+Shift+R) if styles look wrong after updates

---

## 🆘 Still Having Issues?

1. **Check Supabase Dashboard Logs**
   - Go to Logs > Database
   - Look for errors

2. **Verify Tables Exist**
   - Go to Database > Tables
   - Should see all 9 tables listed above

3. **Check Realtime Status**
   - Go to Database > Replication
   - All required tables should have green "Enabled" badge

4. **Console Errors**
   - Open browser DevTools (F12)
   - Check Console tab for errors
   - Look for Supabase-related errors

5. **Re-run Setup**
   - It's safe to run `/database-setup.sql` multiple times
   - It uses `IF NOT EXISTS` and `DROP POLICY IF EXISTS`

---

**Happy Chatting! 💬**
