# ⚡ QUICK FIX - Do This Right Now!

```
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   🔴 DATABASE SETUP REQUIRED - APP WON'T WORK YET! 🔴    ║
║                                                           ║
║   The error means: Database tables don't exist yet       ║
║   Time needed: 3 minutes                                 ║
║   Difficulty: Copy & Paste ✂️                            ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
```

## What's happening?

The error you're seeing: `"Could not find the table 'public.message_reactions'"`

This means **the database tables haven't been created yet**. Follow the steps below!

### Step 1: Run SQL Script (2 minutes)

**Click this link to open Supabase SQL Editor:**
👉 https://supabase.com/dashboard/project/shgmninybpfahzgqpzsh/sql/new

Then:

1. In your code editor, open `/database-setup.sql`

2. **Select ALL the text** (Ctrl+A or Cmd+A)

3. **Copy it** (Ctrl+C or Cmd+C)

4. **Go back to the Supabase SQL Editor tab**

5. **Paste the SQL code** (Ctrl+V or Cmd+V)

6. **Click the green "Run" button** (or press Ctrl+Enter)

7. Wait for "✅ Success. No rows returned"

✅ **This creates all 9 database tables!**

### Step 2: Enable Realtime (1 minute)

**Click this link to open Realtime settings:**
👉 https://supabase.com/dashboard/project/shgmninybpfahzgqpzsh/database/replication

Then:

1. Find the table **`profiles`** in the list

2. Click the toggle to **Enable** it (it will turn green)

3. Repeat for these tables:
   - ✅ `profiles`
   - ✅ `messages`
   - ✅ `global_messages`
   - ✅ `group_messages`
   - ✅ `message_reactions`
   - ✅ `friend_requests`

✅ **This makes real-time updates work!**

### Step 3: Refresh the App!

1. **Go back to your Textinger app**

2. **Hard refresh** (Press Ctrl+Shift+R or Cmd+Shift+R)

3. **Click "Recheck Database"** on the setup screen

4. If everything is green, click **Continue**!

✅ **You're done! The app will now work perfectly!**

---

## 🎉 Now Test It!

1. **Create an account** (email + password + username)

2. **Try Global Chat** - Everyone can see it!

3. **Send a friend request** to another user

4. **Add reactions** 😀❤️😂 to messages

5. **Create a group** chat with friends

## 🐛 If Something Still Doesn't Work

### Reactions not working?
- Make sure you enabled Realtime for **message_reactions** table
- Check browser console (F12) for errors

### Online status not showing?
- Make sure you enabled Realtime for **profiles** table
- Status updates every 30 seconds

### Friend requests not working?
- Make sure you enabled Realtime for **friend_requests** table
- Check that both **friend_requests** and **friendships** tables exist

### Input box moving around?
- Hard refresh the page (Ctrl+Shift+R)
- Clear browser cache

## 📞 Detailed Help

See `/SETUP_GUIDE.md` for complete troubleshooting guide.

---

**That's it! Your app should now work perfectly! 🎉**
