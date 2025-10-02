import { useState, useEffect } from 'react';
import { supabase, Profile } from '../lib/supabase';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { ArrowLeft, LogOut, User, Edit2, UserPlus } from 'lucide-react';
import { Badge } from './ui/badge';
import { toast } from 'sonner@2.0.3';

type ProfileScreenProps = {
  currentUserId: string;
  viewingUserId?: string; // Optional: if viewing another user's profile
  onBack: () => void;
  onLogout: () => void;
};

export function ProfileScreen({ currentUserId, viewingUserId, onBack, onLogout }: ProfileScreenProps) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [username, setUsername] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [isFriend, setIsFriend] = useState(false);
  const [friendRequestSent, setFriendRequestSent] = useState(false);
  const isOwnProfile = !viewingUserId || viewingUserId === currentUserId;
  const profileId = viewingUserId || currentUserId;

  useEffect(() => {
    loadProfile();
    if (isOwnProfile) {
      loadEmail();
    } else {
      checkFriendshipStatus();
    }
  }, [profileId]);

  const checkFriendshipStatus = async () => {
    if (isOwnProfile) return;

    // Check if already friends
    const { data: friendship } = await supabase
      .from('friendships')
      .select('id')
      .eq('user_id', currentUserId)
      .eq('friend_id', profileId)
      .single();

    setIsFriend(!!friendship);

    // Check if request already sent
    const { data: request } = await supabase
      .from('friend_requests')
      .select('id')
      .eq('sender_id', currentUserId)
      .eq('receiver_id', profileId)
      .eq('status', 'pending')
      .single();

    setFriendRequestSent(!!request);
  };

  const handleSendFriendRequest = async () => {
    try {
      const { error } = await supabase
        .from('friend_requests')
        .insert({
          sender_id: currentUserId,
          receiver_id: profileId,
          status: 'pending',
        });

      if (error) throw error;

      toast.success('Friend request sent!');
      setFriendRequestSent(true);
    } catch (error: any) {
      toast.error('Failed to send friend request');
    }
  };

  const loadProfile = async () => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', profileId)
      .single();

    if (!error && data) {
      setProfile(data);
      if (isOwnProfile) {
        setUsername(data.username || '');
        setAvatarUrl(data.avatar_url || '');
      }
    }
  };

  const loadEmail = async () => {
    const { data } = await supabase.auth.getUser();
    if (data.user) {
      setEmail(data.user.email || '');
    }
  };

  const handleSave = async () => {
    setSaving(true);

    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          username: username.trim() || null,
          avatar_url: avatarUrl.trim() || null,
        })
        .eq('id', currentUserId);

      if (error) throw error;

      toast.success('Profile updated successfully');
      setIsEditing(false);
      loadProfile();
    } catch (error: any) {
      toast.error('Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    onLogout();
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
          <h2 className="flex-1">Profile</h2>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-6">
        <div className="max-w-md mx-auto bg-white rounded-3xl shadow-2xl p-8">
          {/* Avatar */}
          <div className="flex flex-col items-center mb-6">
            <div className="relative">
              <Avatar className="h-24 w-24 mb-4 border-4 border-gradient-to-br from-[#4361ee] to-[#4cc9f0]">
                <AvatarImage src={isOwnProfile ? (avatarUrl || profile?.avatar_url || undefined) : (profile?.avatar_url || undefined)} />
                <AvatarFallback className="bg-gradient-to-br from-[#4361ee] to-[#4cc9f0] text-white text-2xl">
                  {(isOwnProfile ? (username || profile?.username) : profile?.username) ? getInitials((isOwnProfile ? (username || profile?.username) : profile?.username) || '') : <User className="h-10 w-10" />}
                </AvatarFallback>
              </Avatar>
              {profile?.is_online && (
                <div className="absolute bottom-4 right-0 w-6 h-6 bg-green-500 border-4 border-white rounded-full" />
              )}
              {!profile?.is_online && profile?.last_seen && (
                <div className="absolute bottom-4 right-0 w-6 h-6 bg-gray-400 border-4 border-white rounded-full" />
              )}
            </div>
            
            <div className="flex items-center gap-2 mb-2">
              <h3>{isOwnProfile ? (username || profile?.username || 'You') : (profile?.username || 'Unknown User')}</h3>
              {profile?.is_online && (
                <Badge className="bg-green-500 text-white">Online</Badge>
              )}
              {!profile?.is_online && (
                <Badge variant="outline" className="border-gray-400 text-gray-600">Offline</Badge>
              )}
            </div>
            
            {isOwnProfile && !isEditing && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEditing(true)}
                className="rounded-full border-[#4361ee] text-[#4361ee] hover:bg-[#4361ee]/10"
              >
                <Edit2 className="h-4 w-4 mr-2" />
                Edit Profile
              </Button>
            )}

            {!isOwnProfile && !isFriend && !friendRequestSent && (
              <Button
                onClick={handleSendFriendRequest}
                className="rounded-full bg-gradient-to-r from-[#4361ee] to-[#4cc9f0] hover:opacity-90"
              >
                <UserPlus className="h-4 w-4 mr-2" />
                Send Friend Request
              </Button>
            )}

            {!isOwnProfile && friendRequestSent && (
              <Badge variant="outline" className="border-[#4361ee] text-[#4361ee]">
                Friend request sent
              </Badge>
            )}

            {!isOwnProfile && isFriend && (
              <Badge className="bg-gradient-to-r from-[#4361ee] to-[#4cc9f0] text-white">
                Friends
              </Badge>
            )}
          </div>

          {/* Profile Info */}
          {isOwnProfile && (
            <div className="space-y-4">
              <div>
                <Label htmlFor="username">Username</Label>
                <Input
                  id="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={!isEditing}
                  className="mt-1.5 rounded-xl border-gray-200"
                />
              </div>

              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  value={email}
                  disabled
                  className="mt-1.5 rounded-xl border-gray-200 bg-gray-50"
                />
              </div>

              {isEditing && (
                <div>
                  <Label htmlFor="avatar">Avatar URL (optional)</Label>
                  <Input
                    id="avatar"
                    value={avatarUrl}
                    onChange={(e) => setAvatarUrl(e.target.value)}
                    placeholder="https://example.com/avatar.jpg"
                    className="mt-1.5 rounded-xl border-gray-200"
                  />
                </div>
              )}

              {isEditing ? (
                <div className="flex gap-2 pt-4">
                  <Button
                    onClick={handleSave}
                    disabled={saving}
                    className="flex-1 rounded-xl bg-gradient-to-r from-[#4361ee] to-[#4cc9f0] hover:opacity-90"
                  >
                    {saving ? 'Saving...' : 'Save Changes'}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setIsEditing(false);
                      setUsername(profile?.username || '');
                      setAvatarUrl(profile?.avatar_url || '');
                    }}
                    className="flex-1 rounded-xl border-gray-300"
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  variant="destructive"
                  onClick={handleLogout}
                  className="w-full rounded-xl bg-[#f72585] hover:bg-[#f72585]/90 mt-6"
                >
                  <LogOut className="h-4 w-4 mr-2" />
                  Logout
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
