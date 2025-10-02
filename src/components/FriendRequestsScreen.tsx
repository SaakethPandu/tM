import { useEffect, useState } from 'react';
import { supabase, FriendRequest, Profile } from '../lib/supabase';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { Button } from './ui/button';
import { ArrowLeft, Check, X, UserPlus } from 'lucide-react';
import { ScrollArea } from './ui/scroll-area';
import { toast } from 'sonner@2.0.3';

type FriendRequestsScreenProps = {
  currentUserId: string;
  onBack: () => void;
};

type RequestWithProfile = FriendRequest & {
  sender_profile: Profile;
};

export function FriendRequestsScreen({ currentUserId, onBack }: FriendRequestsScreenProps) {
  const [pendingRequests, setPendingRequests] = useState<RequestWithProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadRequests();

    // Subscribe to new friend requests
    const channel = supabase
      .channel('friend-requests')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'friend_requests',
          filter: `receiver_id=eq.${currentUserId}`,
        },
        () => {
          loadRequests();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUserId]);

  const loadRequests = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('friend_requests')
      .select('*, sender_profile:profiles!friend_requests_sender_id_fkey(*)')
      .eq('receiver_id', currentUserId)
      .eq('status', 'pending')
      .order('created_at', { ascending: false });

    if (!error && data) {
      setPendingRequests(data as any);
    }
    setLoading(false);
  };

  const handleAccept = async (requestId: string, senderId: string) => {
    try {
      // Update request status
      const { error: updateError } = await supabase
        .from('friend_requests')
        .update({ status: 'accepted' })
        .eq('id', requestId);

      if (updateError) throw updateError;

      // Create friendship (both directions)
      const { error: friendshipError } = await supabase
        .from('friendships')
        .insert([
          { user_id: currentUserId, friend_id: senderId },
          { user_id: senderId, friend_id: currentUserId },
        ]);

      if (friendshipError) throw friendshipError;

      toast.success('Friend request accepted!');
      loadRequests();
    } catch (error: any) {
      toast.error('Failed to accept request');
    }
  };

  const handleReject = async (requestId: string) => {
    try {
      const { error } = await supabase
        .from('friend_requests')
        .update({ status: 'rejected' })
        .eq('id', requestId);

      if (error) throw error;

      toast.success('Friend request rejected');
      loadRequests();
    } catch (error: any) {
      toast.error('Failed to reject request');
    }
  };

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
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={onBack}
            className="rounded-full"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h2 className="flex-1">Friend Requests</h2>
        </div>
      </div>

      {/* Content */}
      <ScrollArea className="flex-1 bg-white">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-8 h-8 border-4 border-[#4361ee] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : pendingRequests.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#4361ee] to-[#4cc9f0] flex items-center justify-center mb-4">
              <UserPlus className="h-10 w-10 text-white" />
            </div>
            <h3 className="mb-2">No pending requests</h3>
            <p className="text-gray-500 text-sm">You're all caught up!</p>
          </div>
        ) : (
          <div className="divide-y">
            {pendingRequests.map((request) => (
              <div key={request.id} className="p-4 flex items-center gap-3">
                <Avatar className="h-12 w-12">
                  <AvatarImage src={request.sender_profile?.avatar_url || undefined} />
                  <AvatarFallback className="bg-gradient-to-br from-[#4361ee] to-[#4cc9f0] text-white">
                    {getInitials(request.sender_profile?.username || 'U')}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="truncate">{request.sender_profile?.username || 'Unknown User'}</p>
                  <p className="text-sm text-gray-500">Wants to be friends</p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="icon"
                    onClick={() => handleAccept(request.id, request.sender_id)}
                    className="bg-gradient-to-r from-[#4361ee] to-[#4cc9f0] hover:opacity-90 rounded-full h-10 w-10"
                  >
                    <Check className="h-5 w-5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={() => handleReject(request.id)}
                    className="border-[#f72585] text-[#f72585] hover:bg-[#f72585]/10 rounded-full h-10 w-10"
                  >
                    <X className="h-5 w-5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
