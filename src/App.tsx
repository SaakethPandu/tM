import { useEffect, useState } from 'react';
import { supabase, Profile } from './lib/supabase';
import { AuthScreen } from './components/AuthScreen';
import { ChatListScreen } from './components/ChatListScreen';
import { ChatScreen } from './components/ChatScreen';
import { ProfileScreen } from './components/ProfileScreen';
import { FriendRequestsScreen } from './components/FriendRequestsScreen';
import { SetupChecker } from './components/SetupChecker';
import { Toaster } from './components/ui/sonner';

type Screen = 'auth' | 'chatList' | 'chat' | 'profile' | 'friendRequests' | 'setup';

export default function App() {
  const [screen, setScreen] = useState<Screen>('setup');
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentUserProfile, setCurrentUserProfile] = useState<Profile | null>(null);
  const [selectedChat, setSelectedChat] = useState<{
    type: 'private' | 'global' | 'group';
    id: string;
    name: string;
    avatarUrl: string | null;
  } | null>(null);
  const [viewingUserId, setViewingUserId] = useState<string | null>(null);
  const [previousScreen, setPreviousScreen] = useState<Screen>('chatList');
  const [loading, setLoading] = useState(true);
  const [setupComplete, setSetupComplete] = useState(false);

  useEffect(() => {
    // Show setup instructions in console
    console.log(`
%c━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
%c
  🚀 TEXTINGER - SETUP REQUIRED 🚀
%c
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

%c⚠️  ERROR YOU'RE SEEING:
   "Could not find the table 'public.message_reactions'"

%c💡 WHAT THIS MEANS:
   Database tables haven't been created yet.
   This is normal! Just follow the steps below.

%c📋 STEP 1: Open this link
   👉 https://supabase.com/dashboard/project/shgmninybpfahzgqpzsh/sql/new

%c📋 STEP 2: Copy file
   Open /database-setup.sql and copy ALL content

%c📋 STEP 3: Paste & Run
   Paste into SQL Editor and click "Run"

%c🔄 STEP 4: Enable Realtime
   👉 https://supabase.com/dashboard/project/shgmninybpfahzgqpzsh/database/replication
   Toggle ON: profiles, messages, global_messages, 
              group_messages, message_reactions, friend_requests

%c✅ STEP 5: Refresh & Recheck
   Come back here and press Ctrl+Shift+R

%c━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

%c📖 Need help? Check these files:
   • /START_HERE.md - Overview
   • /QUICK_FIX.md - Step-by-step guide
   • /SETUP_GUIDE.md - Complete manual

%cTime needed: 3 minutes ⏱️
    `,
      'color: #4361ee;',
      'color: #4361ee; font-size: 20px; font-weight: bold;',
      'color: #4361ee;',
      'color: #f72585; font-size: 13px; font-weight: bold;',
      'color: #1a1a2e; font-size: 12px;',
      'color: #4cc9f0; font-size: 12px; font-weight: bold;',
      'color: #4cc9f0; font-size: 12px; font-weight: bold;',
      'color: #4cc9f0; font-size: 12px; font-weight: bold;',
      'color: #4cc9f0; font-size: 12px; font-weight: bold;',
      'color: #4cc9f0; font-size: 12px; font-weight: bold;',
      'color: #4361ee;',
      'color: #1a1a2e; font-size: 11px;',
      'color: #717182; font-size: 11px; font-style: italic;'
    );

    checkAuth();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (session?.user && setupComplete) {
          setCurrentUserId(session.user.id);
          loadUserProfile(session.user.id);
          setScreen('chatList');
        } else if (!session?.user && setupComplete) {
          setCurrentUserId(null);
          setCurrentUserProfile(null);
          setScreen('auth');
        }
      }
    );

    return () => {
      authListener?.subscription.unsubscribe();
    };
  }, [setupComplete]);

  const checkAuth = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (session?.user) {
        setCurrentUserId(session.user.id);
        await loadUserProfile(session.user.id);
        if (setupComplete) {
          setScreen('chatList');
        }
      } else {
        if (setupComplete) {
          setScreen('auth');
        }
      }
    } catch (error) {
      console.error('Auth check failed:', error);
      if (setupComplete) {
        setScreen('auth');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSetupComplete = () => {
    setSetupComplete(true);
    checkAuth();
  };

  const loadUserProfile = async (userId: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (!error && data) {
      setCurrentUserProfile(data);
    }
  };

  const handleAuthSuccess = () => {
    // Auth state change will handle navigation
  };

  const handleSelectChat = (
    type: 'private' | 'global' | 'group',
    id: string,
    name: string,
    avatarUrl: string | null
  ) => {
    setSelectedChat({ type, id, name, avatarUrl });
    setScreen('chat');
  };

  const handleBackToList = () => {
    setSelectedChat(null);
    setScreen('chatList');
  };

  const handleNavigateToProfile = () => {
    setPreviousScreen(screen);
    setViewingUserId(null); // Viewing own profile
    setScreen('profile');
  };

  const handleViewUserProfile = (userId: string) => {
    setPreviousScreen(screen);
    setViewingUserId(userId);
    setScreen('profile');
  };

  const handleNavigateToFriendRequests = () => {
    setPreviousScreen(screen);
    setScreen('friendRequests');
  };

  const handleBackFromProfile = () => {
    setViewingUserId(null);
    setScreen(previousScreen);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setCurrentUserId(null);
    setCurrentUserProfile(null);
    setScreen('auth');
  };

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gradient-to-br from-[#4361ee] to-[#4cc9f0]">
        <div className="text-white text-center">
          <div className="w-16 h-16 border-4 border-white border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen overflow-hidden">
      {screen === 'setup' && <SetupChecker onComplete={handleSetupComplete} />}
      
      {screen === 'auth' && <AuthScreen onAuthSuccess={handleAuthSuccess} />}
      
      {screen === 'chatList' && currentUserId && (
        <ChatListScreen
          currentUserId={currentUserId}
          onSelectChat={handleSelectChat}
          onNavigateToProfile={handleNavigateToProfile}
          onNavigateToFriendRequests={handleNavigateToFriendRequests}
          currentUserProfile={currentUserProfile}
        />
      )}
      
      {screen === 'chat' && currentUserId && selectedChat && (
        <ChatScreen
          currentUserId={currentUserId}
          chatType={selectedChat.type}
          chatId={selectedChat.id}
          chatName={selectedChat.name}
          chatAvatarUrl={selectedChat.avatarUrl}
          onBack={handleBackToList}
          onViewProfile={handleViewUserProfile}
        />
      )}
      
      {screen === 'profile' && currentUserId && (
        <ProfileScreen
          currentUserId={currentUserId}
          viewingUserId={viewingUserId || undefined}
          onBack={handleBackFromProfile}
          onLogout={handleLogout}
        />
      )}

      {screen === 'friendRequests' && currentUserId && (
        <FriendRequestsScreen
          currentUserId={currentUserId}
          onBack={handleBackToList}
        />
      )}

      <Toaster position="top-center" />
    </div>
  );
}
