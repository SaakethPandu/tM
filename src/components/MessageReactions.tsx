import { useState } from 'react';
import { Button } from './ui/button';
import { Smile } from 'lucide-react';

type MessageReactionsProps = {
  messageId: string;
  reactions: { emoji: string; count: number; userReacted: boolean }[];
  onReact: (emoji: string) => void;
  onRemoveReaction: (emoji: string) => void;
};

const EMOJI_OPTIONS = ['👍', '❤️', '😂', '😮', '😢', '🔥'];

export function MessageReactions({
  messageId,
  reactions,
  onReact,
  onRemoveReaction,
}: MessageReactionsProps) {
  const [showPicker, setShowPicker] = useState(false);

  return (
    <div className="flex items-center gap-1 mt-1">
      {/* Existing reactions */}
      {reactions.map((reaction) => (
        <button
          key={reaction.emoji}
          onClick={() => {
            if (reaction.userReacted) {
              onRemoveReaction(reaction.emoji);
            } else {
              onReact(reaction.emoji);
            }
          }}
          className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs transition-all ${
            reaction.userReacted
              ? 'bg-[#4361ee]/20 border border-[#4361ee]'
              : 'bg-gray-100 hover:bg-gray-200 border border-gray-200'
          }`}
        >
          <span>{reaction.emoji}</span>
          <span className="text-xs">{reaction.count}</span>
        </button>
      ))}

      {/* Add reaction button */}
      <div className="relative">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setShowPicker(!showPicker)}
          className="h-6 w-6 rounded-full"
        >
          <Smile className="h-3.5 w-3.5 text-gray-400" />
        </Button>

        {showPicker && (
          <>
            <div
              className="fixed inset-0 z-10"
              onClick={() => setShowPicker(false)}
            />
            <div className="absolute bottom-full mb-1 left-0 bg-white rounded-xl shadow-lg border border-gray-200 p-2 flex gap-1 z-20">
              {EMOJI_OPTIONS.map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => {
                    onReact(emoji);
                    setShowPicker(false);
                  }}
                  className="text-xl hover:scale-125 transition-transform p-1"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
