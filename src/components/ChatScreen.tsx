import { useEffect, useState, useRef } from 'react';
import { supabase, Profile } from '../lib/supabase';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { ArrowLeft, Send, Paperclip, Globe, Users, Info } from 'lucide-react';
import { ScrollArea } from './ui/scroll-area';
import { toast } from 'sonner@2.0.3';
import { MessageReactions } from './MessageReactions';
import { TypingIndicator } from './TypingIndicator';
import { playNotificationSound } from '../lib/notificationSound';
import { Badge } from './ui/badge';

type ChatScreenProps = {
  currentUserId: string;
  chatType: 'private' | 'global' | 'group';
  chatId: string;
  chatName: string;
  chatAvatarUrl: string | null;
  onBack: () => void;
  onViewProfile?: (userId: string) => void;
};

type MessageWithProfile = {
  id: string;
  content: string;
  created_at: string;
  sender_id: string;
  sender?: Profile;
  reactions: { emoji: string; count: number; userReacted: boolean }[];
};

export function ChatScreen({
  currentUserId,
  chatType,
  chatId,
  chatName,
  chatAvatarUrl,
  onBack,
  onViewProfile,
}: ChatScreenProps) {
  const [messages, setMessages] = useState<MessageWithProfile[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [isOnline, setIsOnline] = useState(false);
  const [groupMembers, setGroupMembers] = useState<Profile[]>([]);
  const [reactionsEnabled, setReactionsEnabled] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    loadMessages();
    if (chatType === 'private') {
      loadOnlineStatus();
    } else if (chatType === 'group') {
      loadGroupMembers();
    }

    // Subscribe to new messages based on chat type
    let channel: any;

    if (chatType === 'private') {
      channel = supabase
        .channel('private-chat-messages')
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'messages',
          },
          (payload) => {
            const newMsg = payload.new as any;
            if (
              (newMsg.sender_id === currentUserId && newMsg.receiver_id === chatId) ||
              (newMsg.sender_id === chatId && newMsg.receiver_id === currentUserId)
            ) {
              if (newMsg.sender_id !== currentUserId) {
                playNotificationSound();
              }
              loadMessages();
            }
          }
        )
        .subscribe();
    } else if (chatType === 'global') {
      channel = supabase
        .channel('global-chat-messages')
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
            }
            loadMessages();
          }
        )
        .subscribe();
    } else if (chatType === 'group') {
      channel = supabase
        .channel('group-chat-messages')
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'group_messages',
            filter: `group_id=eq.${chatId}`,
          },
          (payload) => {
            const newMsg = payload.new as any;
            if (newMsg.sender_id !== currentUserId) {
              playNotificationSound();
            }
            loadMessages();
          }
        )
        .subscribe();
    }

    // Subscribe to reactions
    const reactionsChannel = supabase
      .channel('message-reactions')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'message_reactions',
        },
        () => {
          loadMessages();
        }
      )
      .subscribe();

    // Subscribe to typing status (simulated with presence)
    const typingChannel = supabase.channel(`typing:${chatType}:${chatId}`);

    return () => {
      if (channel) supabase.removeChannel(channel);
      supabase.removeChannel(reactionsChannel);
      supabase.removeChannel(typingChannel);
    };
  }, [currentUserId, chatType, chatId]);

  useEffect(() => {
    // Scroll to bottom when messages change
    if (scrollRef.current) {
      const scrollElement = scrollRef.current;
      // Smooth scroll to bottom
      scrollElement.scrollTo({
        top: scrollElement.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [messages]);

  useEffect(() => {
    // Initial scroll to bottom on mount
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, []);

  const loadOnlineStatus = async () => {
    if (chatType !== 'private') return;

    const { data } = await supabase
      .from('profiles')
      .select('is_online')
      .eq('id', chatId)
      .single();

    if (data) {
      setIsOnline(data.is_online || false);
    }

    // Subscribe to online status changes
    const channel = supabase
      .channel('online-status-chat')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${chatId}`,
        },
        (payload) => {
          const updated = payload.new as any;
          setIsOnline(updated.is_online || false);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  };

  const loadGroupMembers = async () => {
    if (chatType !== 'group') return;

    const { data: memberIds } = await supabase
      .from('group_members')
      .select('user_id')
      .eq('group_id', chatId);

    if (!memberIds || memberIds.length === 0) return;

    const { data: profiles } = await supabase
      .from('profiles')
      .select('*')
      .in('id', memberIds.map((m) => m.user_id));

    if (profiles) {
      setGroupMembers(profiles);
    }
  };

  const loadMessages = async () => {
    let messagesData: any[] = [];
    let tableName = '';
    let reactionsAvailable = true;

    if (chatType === 'private') {
      tableName = 'messages';
      const { data } = await supabase
        .from('messages')
        .select('*')
        .or(
          `and(sender_id.eq.${currentUserId},receiver_id.eq.${chatId}),and(sender_id.eq.${chatId},receiver_id.eq.${currentUserId})`
        )
        .order('created_at', { ascending: true });

      messagesData = data || [];
    } else if (chatType === 'global') {
      tableName = 'global_messages';
      const { data } = await supabase
        .from('global_messages')
        .select('*, sender:profiles!global_messages_sender_id_fkey(*)')
        .order('created_at', { ascending: true })
        .limit(100);

      messagesData = data || [];
    } else if (chatType === 'group') {
      tableName = 'group_messages';
      const { data } = await supabase
        .from('group_messages')
        .select('*, sender:profiles!group_messages_sender_id_fkey(*)')
        .eq('group_id', chatId)
        .order('created_at', { ascending: true });

      messagesData = data || [];
    }

    // Load reactions for all messages (with error handling)
    if (messagesData.length > 0) {
      const messageIds = messagesData.map((m) => m.id);
      
      try {
        const { data: reactions, error: reactionsError } = await supabase
          .from('message_reactions')
          .select('*')
          .in('message_id', messageIds);

        // If table doesn't exist, skip reactions
        if (reactionsError && (reactionsError.code === 'PGRST204' || reactionsError.code === 'PGRST205')) {
          console.warn('message_reactions table not found - reactions disabled');
          setReactionsEnabled(false);
          setMessages(messagesData.map((msg) => ({
            ...msg,
            reactions: [],
          })));
          return;
        }

        // Group reactions by message and emoji
        const reactionsByMessage = new Map<string, { emoji: string; count: number; userReacted: boolean }[]>();

        reactions?.forEach((reaction) => {
          if (!reactionsByMessage.has(reaction.message_id)) {
            reactionsByMessage.set(reaction.message_id, []);
          }

          const messageReactions = reactionsByMessage.get(reaction.message_id)!;
          const existing = messageReactions.find((r) => r.emoji === reaction.emoji);

          if (existing) {
            existing.count++;
            if (reaction.user_id === currentUserId) {
              existing.userReacted = true;
            }
          } else {
            messageReactions.push({
              emoji: reaction.emoji,
              count: 1,
              userReacted: reaction.user_id === currentUserId,
            });
          }
        });

        // Attach reactions to messages
        const messagesWithReactions = messagesData.map((msg) => ({
          ...msg,
          reactions: reactionsByMessage.get(msg.id) || [],
        }));

        setMessages(messagesWithReactions);
      } catch (err) {
        console.warn('Error loading reactions:', err);
        // Continue without reactions
        setMessages(messagesData.map((msg) => ({
          ...msg,
          reactions: [],
        })));
      }
    } else {
      setMessages([]);
    }
  };

  const handleSend = async () => {
    if (!newMessage.trim()) return;

    setSending(true);

    try {
      if (chatType === 'private') {
        const { error } = await supabase.from('messages').insert({
          sender_id: currentUserId,
          receiver_id: chatId,
          content: newMessage.trim(),
        });

        if (error) throw error;
      } else if (chatType === 'global') {
        const { error } = await supabase.from('global_messages').insert({
          sender_id: currentUserId,
          content: newMessage.trim(),
        });

        if (error) throw error;
      } else if (chatType === 'group') {
        const { error } = await supabase.from('group_messages').insert({
          group_id: chatId,
          sender_id: currentUserId,
          content: newMessage.trim(),
        });

        if (error) throw error;
      }

      setNewMessage('');
      
      // Clear typing indicator
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    } catch (error: any) {
      toast.error('Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const handleInputChange = (value: string) => {
    setNewMessage(value);

    // Simulate typing indicator (in real app, would use Supabase Presence)
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    if (value.trim()) {
      typingTimeoutRef.current = setTimeout(() => {
        // Typing stopped
      }, 2000);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleReact = async (messageId: string, emoji: string) => {
    try {
      const { error } = await supabase.from('message_reactions').insert({
        message_id: messageId,
        message_type: chatType,
        user_id: currentUserId,
        emoji,
      });

      if (error) {
        console.error('Reaction error:', error);
        
        // Check if table doesn't exist
        if (error.code === 'PGRST204' || error.code === 'PGRST205') {
          setReactionsEnabled(false);
          toast.error('⚠️ Reactions unavailable - Database setup required! See /QUICK_FIX.md', {
            duration: 5000,
          });
          return;
        }
        
        throw error;
      }
    } catch (error: any) {
      console.error('Failed to add reaction:', error);
      
      // More helpful error message
      if (error.code === 'PGRST204' || error.code === 'PGRST205') {
        toast.error('Database setup required! See /QUICK_FIX.md');
      } else {
        toast.error('Failed to add reaction');
      }
    }
  };

  const handleRemoveReaction = async (messageId: string, emoji: string) => {
    try {
      const { error } = await supabase
        .from('message_reactions')
        .delete()
        .eq('message_id', messageId)
        .eq('user_id', currentUserId)
        .eq('emoji', emoji);

      if (error) throw error;
    } catch (error: any) {
      toast.error('Failed to remove reaction');
    }
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const getChatIcon = () => {
    if (chatType === 'global') return <Globe className="h-6 w-6" />;
    if (chatType === 'group') return <Users className="h-6 w-6" />;
    return null;
  };

  const getChatHeaderColor = () => {
    if (chatType === 'global') return 'bg-gradient-to-r from-[#4361ee] via-[#4cc9f0] to-[#4361ee]';
    if (chatType === 'group') return 'bg-gradient-to-r from-[#4cc9f0] to-[#4361ee]';
    return 'bg-gradient-to-r from-[#4361ee] to-[#4cc9f0]';
  };

  const getMessageBubbleStyle = (isOutgoing: boolean) => {
    if (chatType === 'global') {
      return isOutgoing
        ? 'bg-gradient-to-r from-[#4361ee] via-[#4cc9f0] to-[#4361ee] text-white rounded-br-sm'
        : 'bg-white text-[#1a1a2e] shadow-md border border-[#4361ee]/20 rounded-bl-sm';
    }
    
    if (chatType === 'group') {
      return isOutgoing
        ? 'bg-gradient-to-r from-[#4cc9f0] to-[#4361ee] text-white rounded-br-sm'
        : 'bg-white text-[#1a1a2e] shadow-md border border-[#4cc9f0]/20 rounded-bl-sm';
    }

    return isOutgoing
      ? 'bg-gradient-to-r from-[#4361ee] to-[#4cc9f0] text-white rounded-br-sm'
      : 'bg-white text-[#1a1a2e] shadow-sm rounded-bl-sm';
  };

  return (
    <div className="h-screen flex flex-col bg-[#f8f9fa] overflow-hidden">
      {/* Header - Fixed */}
      <div className={`${getChatHeaderColor()} shadow-lg p-4 animate-gradient flex-shrink-0`}>
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={onBack}
            className="text-white hover:bg-white/20 rounded-full flex-shrink-0"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          
          {chatType === 'private' ? (
            <>
              <button
                onClick={() => onViewProfile && onViewProfile(chatId)}
                className="flex items-center gap-3 flex-1 min-w-0 hover:bg-white/10 rounded-lg p-2 -m-2 transition-colors"
              >
                <div className="relative flex-shrink-0">
                  <Avatar className="h-10 w-10 border-2 border-white">
                    <AvatarImage src={chatAvatarUrl || undefined} />
                    <AvatarFallback className="bg-white text-[#4361ee]">
                      {getInitials(chatName)}
                    </AvatarFallback>
                  </Avatar>
                  {isOnline && (
                    <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full" />
                  )}
                  {!isOnline && (
                    <div className="absolute bottom-0 right-0 w-3 h-3 bg-gray-400 border-2 border-white rounded-full" />
                  )}
                </div>
                <div className="flex-1 text-left min-w-0">
                  <p className="text-white truncate">{chatName}</p>
                  <p className="text-xs text-white/80">
                    {isOnline ? 'Online' : 'Offline'}
                  </p>
                </div>
              </button>
            </>
          ) : (
            <>
              <div className="h-10 w-10 rounded-full bg-white/20 backdrop-blur-sm border-2 border-white flex items-center justify-center flex-shrink-0">
                {getChatIcon()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-white truncate">{chatName}</p>
                  {chatType === 'group' && (
                    <Badge className="bg-white/20 text-white border-white/40 flex-shrink-0">
                      {groupMembers.length} members
                    </Badge>
                  )}
                </div>
                {chatType === 'global' && (
                  <p className="text-xs text-white/80">Public chat for everyone</p>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Messages - Scrollable */}
      <div className="flex-1 overflow-y-auto p-4" ref={scrollRef}>
        <div className="space-y-4 pb-4">
          {messages.length === 0 && (
            <div className="text-center py-16 text-gray-500">
              <p>No messages yet</p>
              <p className="text-sm mt-1">
                {chatType === 'global'
                  ? 'Be the first to say something!'
                  : 'Send a message to start the conversation'}
              </p>
            </div>
          )}

          {messages.map((message) => {
            const isOutgoing = message.sender_id === currentUserId;
            const showSender = chatType !== 'private' && !isOutgoing;

            return (
              <div
                key={message.id}
                className={`flex ${isOutgoing ? 'justify-end' : 'justify-start'} animate-fadeIn`}
              >
                {!isOutgoing && chatType !== 'private' && (
                  <Avatar className="h-8 w-8 mr-2 mt-1">
                    <AvatarImage src={message.sender?.avatar_url || undefined} />
                    <AvatarFallback className="bg-gradient-to-br from-[#4361ee] to-[#4cc9f0] text-white text-xs">
                      {getInitials(message.sender?.username || 'U')}
                    </AvatarFallback>
                  </Avatar>
                )}

                <div className={`max-w-[75%] ${isOutgoing ? 'order-2' : 'order-1'}`}>
                  {showSender && (
                    <p className="text-xs text-gray-600 mb-1 px-1">
                      {message.sender?.username || 'Unknown'}
                    </p>
                  )}
                  
                  <div className={`rounded-2xl px-4 py-2.5 ${getMessageBubbleStyle(isOutgoing)}`}>
                    <p className="break-words">{message.content}</p>
                  </div>

                  {/* Reactions */}
                  <MessageReactions
                    messageId={message.id}
                    reactions={message.reactions}
                    onReact={(emoji) => handleReact(message.id, emoji)}
                    onRemoveReaction={(emoji) => handleRemoveReaction(message.id, emoji)}
                  />

                  <p
                    className={`text-xs text-gray-500 mt-1 px-1 ${
                      isOutgoing ? 'text-right' : 'text-left'
                    }`}
                  >
                    {formatTime(message.created_at)}
                  </p>
                </div>
              </div>
            );
          })}

          {/* Typing Indicator */}
          {typingUsers.length > 0 && (
            <TypingIndicator username={typingUsers[0]} />
          )}
        </div>
      </div>

      {/* Input - Fixed at bottom */}
      <div className="bg-white border-t border-gray-200 p-4 flex-shrink-0">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="text-gray-500 hover:text-[#4361ee] rounded-full flex-shrink-0"
          >
            <Paperclip className="h-5 w-5" />
          </Button>
          <Input
            placeholder={
              chatType === 'global'
                ? 'Message to everyone...'
                : chatType === 'group'
                ? 'Message to gang...'
                : 'Type a message...'
            }
            value={newMessage}
            onChange={(e) => handleInputChange(e.target.value)}
            onKeyPress={handleKeyPress}
            disabled={sending}
            className="flex-1 rounded-2xl border-gray-200"
          />
          <Button
            size="icon"
            onClick={handleSend}
            disabled={sending || !newMessage.trim()}
            className={`${
              chatType === 'global'
                ? 'bg-gradient-to-r from-[#4361ee] via-[#4cc9f0] to-[#4361ee]'
                : chatType === 'group'
                ? 'bg-gradient-to-r from-[#4cc9f0] to-[#4361ee]'
                : 'bg-gradient-to-r from-[#4361ee] to-[#4cc9f0]'
            } hover:opacity-90 rounded-full flex-shrink-0 transition-all ${
              sending ? 'scale-95 opacity-70' : 'scale-100'
            }`}
          >
            {sending ? (
              <div className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Send className="h-5 w-5" />
            )}
          </Button>
        </div>
      </div>

      <style jsx>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .animate-fadeIn {
          animation: fadeIn 0.3s ease-out;
        }

        @keyframes gradient {
          0% {
            background-position: 0% 50%;
          }
          50% {
            background-position: 100% 50%;
          }
          100% {
            background-position: 0% 50%;
          }
        }

        .animate-gradient {
          background-size: 200% 200%;
          animation: gradient 3s ease infinite;
        }
      `}</style>
    </div>
  );
}
