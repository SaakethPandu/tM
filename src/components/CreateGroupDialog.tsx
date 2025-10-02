import { useState, useEffect } from 'react';
import { supabase, Profile } from '../lib/supabase';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { Checkbox } from './ui/checkbox';
import { ScrollArea } from './ui/scroll-area';
import { toast } from 'sonner@2.0.3';
import { Users } from 'lucide-react';

type CreateGroupDialogProps = {
  open: boolean;
  onClose: () => void;
  currentUserId: string;
  onGroupCreated: () => void;
};

export function CreateGroupDialog({
  open,
  onClose,
  currentUserId,
  onGroupCreated,
}: CreateGroupDialogProps) {
  const [groupName, setGroupName] = useState('');
  const [friends, setFriends] = useState<Profile[]>([]);
  const [selectedFriends, setSelectedFriends] = useState<Set<string>>(new Set());
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (open) {
      loadFriends();
    }
  }, [open, currentUserId]);

  const loadFriends = async () => {
    // Get user's friendships
    const { data: friendships, error } = await supabase
      .from('friendships')
      .select('friend_id')
      .eq('user_id', currentUserId);

    if (error || !friendships || friendships.length === 0) {
      setFriends([]);
      return;
    }

    const friendIds = friendships.map((f) => f.friend_id);

    // Get friend profiles
    const { data: profiles } = await supabase
      .from('profiles')
      .select('*')
      .in('id', friendIds);

    if (profiles) {
      setFriends(profiles);
    }
  };

  const toggleFriend = (friendId: string) => {
    const newSelected = new Set(selectedFriends);
    if (newSelected.has(friendId)) {
      newSelected.delete(friendId);
    } else {
      newSelected.add(friendId);
    }
    setSelectedFriends(newSelected);
  };

  const handleCreate = async () => {
    if (!groupName.trim()) {
      toast.error('Please enter a group name');
      return;
    }

    if (selectedFriends.size === 0) {
      toast.error('Please select at least one friend');
      return;
    }

    setCreating(true);

    try {
      // Create group
      const { data: group, error: groupError } = await supabase
        .from('groups')
        .insert({
          name: groupName.trim(),
          created_by: currentUserId,
        })
        .select()
        .single();

      if (groupError) throw groupError;

      // Add members (including creator)
      const memberInserts = [
        { group_id: group.id, user_id: currentUserId },
        ...Array.from(selectedFriends).map((friendId) => ({
          group_id: group.id,
          user_id: friendId,
        })),
      ];

      const { error: membersError } = await supabase
        .from('group_members')
        .insert(memberInserts);

      if (membersError) throw membersError;

      toast.success('Group created successfully!');
      setGroupName('');
      setSelectedFriends(new Set());
      onGroupCreated();
      onClose();
    } catch (error: any) {
      toast.error('Failed to create group');
    } finally {
      setCreating(false);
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
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Create a Gang
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label htmlFor="groupName">Gang Name</Label>
            <Input
              id="groupName"
              placeholder="Enter gang name..."
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              className="mt-1.5 rounded-xl"
            />
          </div>

          <div>
            <Label>Select Friends</Label>
            {friends.length === 0 ? (
              <p className="text-sm text-gray-500 mt-2">
                You need friends to create a group. Add some friends first!
              </p>
            ) : (
              <ScrollArea className="h-64 mt-2 border rounded-xl p-2">
                <div className="space-y-2">
                  {friends.map((friend) => (
                    <div
                      key={friend.id}
                      className="flex items-center gap-3 p-2 hover:bg-gray-50 rounded-lg cursor-pointer"
                      onClick={() => toggleFriend(friend.id)}
                    >
                      <Checkbox
                        checked={selectedFriends.has(friend.id)}
                        onCheckedChange={() => toggleFriend(friend.id)}
                      />
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={friend.avatar_url || undefined} />
                        <AvatarFallback className="bg-gradient-to-br from-[#4361ee] to-[#4cc9f0] text-white">
                          {getInitials(friend.username || 'U')}
                        </AvatarFallback>
                      </Avatar>
                      <span className="flex-1">{friend.username || 'Unknown'}</span>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>

          <div className="flex gap-2">
            <Button
              onClick={handleCreate}
              disabled={creating || !groupName.trim() || selectedFriends.size === 0}
              className="flex-1 rounded-xl bg-gradient-to-r from-[#4361ee] to-[#4cc9f0] hover:opacity-90"
            >
              {creating ? 'Creating...' : 'Create Gang'}
            </Button>
            <Button
              variant="outline"
              onClick={onClose}
              className="flex-1 rounded-xl"
            >
              Cancel
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
