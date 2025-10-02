import { useEffect, useState } from 'react';
import { supabase, Profile, Group } from '../lib/supabase';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { Input } from './ui/input';
import { Search, User, Globe, Users, UserPlus, Plus } from 'lucide-react';
import { Button } from './ui/button';
import { ScrollArea } from './ui/scroll-area';
import { Badge } from './ui/badge';
import { CreateGroupDialog } from './CreateGroupDialog';
import { playNotificationSound } from '../lib/notificationSound';

type ChatListScreenProps = {
  currentUserId: string;
  onSelectChat: (
    type: 'private' | 'global' | 'group',
    id: string,
    name: string,
    avatarUrl: string | null
  ) => void;
  onNavigateToProfile: () => void;
  onNavigateToFriendRequests: () => void;
  currentUserProfile: Profile | null;
};

type ChatItem = {
  type: 'private' | 'group';
  id: string;
  name: string;
  avatarUrl: string | null;
  lastMessage: string;
  lastMessageTime: string;
  unread: boolean;
  isOnline?: boolean;
};

export function ChatListScreen({
  currentUserId,
  onSelectChat,
  onNavigateToProfile,
  onNavigateToFriendRequests,
  currentUserProfile,
}: ChatListScreenProps) {
  const [chats, setChats] = useState<ChatItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [allUsers, setAllUsers] = useState<Profile[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [friendRequestCount, setFriendRequestCount] = useState(0);
  const [globalUnread, setGlobalUnread] = useState(false);
  const [lastGlobalMessageId, setLastGlobalMessageId] = useState<string | null>(null);
  const [showCreateGroup, setShowCreateGroup] = useState(false);

  useEffect(() => {
    loadChats();
    loadAllUsers();
    loadGroups();
    loadFriendRequestCount();
    loadGlobalChat();
    updateOnlineStatus(true);

    // Subscribe to new private messages
    const messagesChannel = supabase
      .channel('messages-list')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
        },
        (payload) => {
          const newMsg = payload.new as any;
          if (newMsg.receiver_id === currentUserId) {
            playNotificationSound();
            loadChats();
          }
        }
      )
      .subscribe();

    // Subscribe to global messages
    const globalChannel = supabase
      .channel('global-messages-list')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'global_messages',
        },
        (payload) => {
          const newMsg = payload.new as any;
          if (newMsg.sender_id !== currentUserId) {
            playNotificationSound();
            setGlobalUnread(true);
          }
        }
      )
      .subscribe();

    // Subscribe to group messages
    const groupChannel = supabase
      .channel('group-messages-list')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'group_messages',
        },
        (payload) => {
          const newMsg = payload.new as any;
          if (newMsg.sender_id !== currentUserId) {
            playNotificationSound();
            loadGroups();
          }
        }
      )
      .subscribe();

    // Subscribe to friend requests
    const friendRequestsChannel = supabase
      .channel('friend-requests-list')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'friend_requests',
          filter: `receiver_id=eq.${currentUserId}`,
        },
        () => {
          loadFriendRequestCount();
        }
      )
      .subscribe();

    // Subscribe to online status changes
    const onlineStatusChannel = supabase
      .channel('online-status')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
        },
        () => {
          loadChats();
          loadAllUsers();
        }
      )
      .subscribe();

    // Set up heartbeat to update online status
    const heartbeat = setInterval(() => {
      updateOnlineStatus(true);
    }, 30000); // Every 30 seconds

    return () => {
      supabase.removeChannel(messagesChannel);
      supabase.removeChannel(globalChannel);
      supabase.removeChannel(groupChannel);
      supabase.removeChannel(friendRequestsChannel);
      supabase.removeChannel(onlineStatusChannel);
      clearInterval(heartbeat);
      updateOnlineStatus(false);
    };
  }, [currentUserId]);

  const updateOnlineStatus = async (isOnline: boolean) => {
    await supabase
      .from('profiles')
      .update({
        is_online: isOnline,
        last_seen: new Date().toISOString(),
      })
      .eq('id', currentUserId);
  };

  const loadFriendRequestCount = async () => {
    const { data, error } = await supabase
      .from('friend_requests')
      .select('id', { count: 'exact' })
      .eq('receiver_id', currentUserId)
      .eq('status', 'pending');

    if (!error && data) {
      setFriendRequestCount(data.length);
    }
  };

  const loadGlobalChat = async () => {
    const { data } = await supabase
      .from('global_messages')
      .select('id')
      .order('created_at', { ascending: false })
      .limit(1);

    if (data && data.length > 0) {
      setLastGlobalMessageId(data[0].id);
    }
  };

  const loadAllUsers = async () => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .neq('id', currentUserId);

    if (!error && data) {
      setAllUsers(data);
    }
  };

  const loadGroups = async () => {
    // Get groups where user is a member
    const { data: memberships } = await supabase
      .from('group_members')
      .select('group_id')
      .eq('user_id', currentUserId);

    if (!memberships || memberships.length === 0) {
      setGroups([]);
      return;
    }

    const groupIds = memberships.map((m) => m.group_id);

    const { data: groupsData } = await supabase
      .from('groups')
      .select('*')
      .in('id', groupIds);

    if (groupsData) {
      setGroups(groupsData);
    }
  };

  const loadChats = async () => {
    // Get all private messages
    const { data: messages, error } = await supabase
      .from('messages')
      .select('*')
      .or(`sender_id.eq.${currentUserId},receiver_id.eq.${currentUserId}`)
      .order('created_at', { ascending: false });

    if (error || !messages) return;

    // Group messages by contact
    const contactMap = new Map<string, any>();

    messages.forEach((msg) => {
      const contactId = msg.sender_id === currentUserId ? msg.receiver_id : msg.sender_id;
      if (!contactMap.has(contactId)) {
        contactMap.set(contactId, msg);
      }
    });

    // Get profiles for all contacts
    const contactIds = Array.from(contactMap.keys());
    if (contactIds.length === 0) {
      setChats([]);
      return;
    }

    const { data: profiles } = await supabase
      .from('profiles')
      .select('*')
      .in('id', contactIds);

    if (!profiles) return;

    // Build private chat list
    const privateChatList: ChatItem[] = profiles.map((profile) => {
      const lastMsg = contactMap.get(profile.id)!;
      return {
        type: 'private' as const,
        id: profile.id,
        name: profile.username || 'Unknown User',
        avatarUrl: profile.avatar_url,
        lastMessage: lastMsg.content,
        lastMessageTime: lastMsg.created_at,
        unread: lastMsg.receiver_id === currentUserId && lastMsg.sender_id !== currentUserId,
        isOnline: profile.is_online || false,
      };
    });

    // Get group chats with last messages
    const groupChatList: ChatItem[] = await Promise.all(
      groups.map(async (group) => {
        const { data: lastMsg } = await supabase
          .from('group_messages')
          .select('*')
          .eq('group_id', group.id)
          .order('created_at', { ascending: false })
          .limit(1);

        return {
          type: 'group' as const,
          id: group.id,
          name: group.name,
          avatarUrl: group.avatar_url,
          lastMessage: lastMsg && lastMsg.length > 0 ? lastMsg[0].content : 'No messages yet',
          lastMessageTime: lastMsg && lastMsg.length > 0 ? lastMsg[0].created_at : group.created_at,
          unread: false, // Can enhance this later
        };
      })
    );

    setChats([...privateChatList, ...groupChatList].sort(
      (a, b) => new Date(b.lastMessageTime).getTime() - new Date(a.lastMessageTime).getTime()
    ));
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  const filteredChats = chats.filter((chat) =>
    chat.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredUsers = allUsers.filter((user) =>
    user.username?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="h-screen flex flex-col bg-gradient-to-br from-[#4361ee] to-[#4cc9f0]">
      {/* Header */}
      <div className="bg-white/95 backdrop-blur-sm shadow-lg p-4">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-3xl bg-gradient-to-r from-[#4361ee] to-[#4cc9f0] bg-clip-text text-transparent">
            Textinger
          </h1>
          <div className="flex items-center gap-2">
            {/* Friend Requests Button */}
            <Button
              variant="ghost"
              size="icon"
              onClick={onNavigateToFriendRequests}
              className="rounded-full relative"
            >
              <UserPlus className="h-5 w-5" />
              {friendRequestCount > 0 && (
                <Badge className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 bg-[#f72585] text-white text-xs">
                  {friendRequestCount}
                </Badge>
              )}
            </Button>

            {/* Profile Button */}
            <Button
              variant="ghost"
              size="icon"
              onClick={onNavigateToProfile}
              className="rounded-full relative"
            >
              <Avatar className="h-10 w-10">
                <AvatarImage src={currentUserProfile?.avatar_url || undefined} />
                <AvatarFallback className="bg-gradient-to-br from-[#4361ee] to-[#4cc9f0] text-white">
                  {currentUserProfile?.username ? getInitials(currentUserProfile.username) : <User className="h-5 w-5" />}
                </AvatarFallback>
              </Avatar>
              {currentUserProfile?.is_online && (
                <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full" />
              )}
            </Button>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
          <Input
            placeholder="Search chats..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 rounded-xl border-gray-200"
          />
        </div>
      </div>

      {/* Chat List */}
      <ScrollArea className="flex-1 bg-white">
        <div className="divide-y">
          {/* Global Chat */}
          <button
            onClick={() => {
              setGlobalUnread(false);
              onSelectChat('global', 'global', 'Global Chat', null);
            }}
            className="w-full flex items-center gap-3 p-4 bg-gradient-to-r from-[#4361ee]/10 to-[#4cc9f0]/10 hover:from-[#4361ee]/20 hover:to-[#4cc9f0]/20 transition-colors relative border-b-2 border-[#4361ee]/20"
          >
            <div className="h-12 w-12 rounded-full bg-gradient-to-br from-[#4361ee] to-[#4cc9f0] flex items-center justify-center">
              <Globe className="h-6 w-6 text-white" />
            </div>
            <div className="flex-1 text-left">
              <p>Global Chat</p>
              <p className="text-sm text-gray-600">Public chat for everyone</p>
            </div>
            {globalUnread && (
              <div className="w-2.5 h-2.5 rounded-full bg-[#4361ee]" />
            )}
          </button>

          {/* Create Group Button */}
          <button
            onClick={() => setShowCreateGroup(true)}
            className="w-full flex items-center gap-3 p-4 hover:bg-gray-50 transition-colors border-b"
          >
            <div className="h-12 w-12 rounded-full bg-gradient-to-br from-[#4cc9f0] to-[#4361ee] flex items-center justify-center">
              <Plus className="h-6 w-6 text-white" />
            </div>
            <div className="flex-1 text-left">
              <p>Create New Gang</p>
              <p className="text-sm text-gray-500">Start a group chat with friends</p>
            </div>
          </button>

          {/* Search Results */}
          {searchQuery && filteredUsers.length > 0 && (
            <div className="p-2 bg-gray-50">
              <p className="px-4 py-2 text-sm text-gray-500">All Users</p>
              {filteredUsers.map((user) => (
                <button
                  key={user.id}
                  onClick={() => onSelectChat('private', user.id, user.username || 'Unknown', user.avatar_url)}
                  className="w-full flex items-center gap-3 p-4 hover:bg-gray-100 transition-colors relative"
                >
                  <div className="relative">
                    <Avatar className="h-12 w-12">
                      <AvatarImage src={user.avatar_url || undefined} />
                      <AvatarFallback className="bg-gradient-to-br from-[#4361ee] to-[#4cc9f0] text-white">
                        {getInitials(user.username || 'U')}
                      </AvatarFallback>
                    </Avatar>
                    {user.is_online && (
                      <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full" />
                    )}
                    {!user.is_online && user.last_seen && (
                      <div className="absolute bottom-0 right-0 w-3 h-3 bg-gray-400 border-2 border-white rounded-full" />
                    )}
                  </div>
                  <div className="flex-1 text-left">
                    <p className="truncate">{user.username || 'Unknown User'}</p>
                    <p className="text-sm text-gray-500">
                      {user.is_online ? 'Online' : 'Start a conversation'}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Existing Chats */}
          {filteredChats.length === 0 && !searchQuery && (
            <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#4361ee] to-[#4cc9f0] flex items-center justify-center mb-4">
                <Plus className="h-10 w-10 text-white" />
              </div>
              <h3 className="mb-2">No conversations yet</h3>
              <p className="text-gray-500 text-sm">
                Try Global Chat or search for users above to start chatting
              </p>
            </div>
          )}

          {filteredChats.map((chat) => (
            <button
              key={`${chat.type}-${chat.id}`}
              onClick={() => onSelectChat(chat.type, chat.id, chat.name, chat.avatarUrl)}
              className="w-full flex items-center gap-3 p-4 hover:bg-gray-50 transition-colors relative"
            >
              <div className="relative">
                <Avatar className="h-12 w-12">
                  <AvatarImage src={chat.avatarUrl || undefined} />
                  <AvatarFallback className={`${
                    chat.type === 'group'
                      ? 'bg-gradient-to-br from-[#4cc9f0] to-[#4361ee]'
                      : 'bg-gradient-to-br from-[#4361ee] to-[#4cc9f0]'
                  } text-white`}>
                    {chat.type === 'group' ? <Users className="h-6 w-6" /> : getInitials(chat.name)}
                  </AvatarFallback>
                </Avatar>
                {chat.type === 'private' && chat.isOnline && (
                  <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full" />
                )}
                {chat.type === 'private' && !chat.isOnline && (
                  <div className="absolute bottom-0 right-0 w-3 h-3 bg-gray-400 border-2 border-white rounded-full" />
                )}
              </div>
              <div className="flex-1 text-left min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate">{chat.name}</p>
                    {chat.type === 'group' && (
                      <Badge variant="outline" className="text-xs border-[#4cc9f0] text-[#4cc9f0]">
                        Gang
                      </Badge>
                    )}
                  </div>
                  <span className="text-xs text-gray-500 ml-2 flex-shrink-0">
                    {formatTime(chat.lastMessageTime)}
                  </span>
                </div>
                <p className="text-sm text-gray-500 truncate">{chat.lastMessage}</p>
              </div>
              {chat.unread && (
                <div className="w-2.5 h-2.5 rounded-full bg-[#4361ee] absolute right-4 top-1/2 -translate-y-1/2" />
              )}
            </button>
          ))}
        </div>
      </ScrollArea>

      <CreateGroupDialog
        open={showCreateGroup}
        onClose={() => setShowCreateGroup(false)}
        currentUserId={currentUserId}
        onGroupCreated={loadGroups}
      />
    </div>
  );
}
