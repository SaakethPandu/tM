import { useState } from 'react';
import { AlertCircle, X, ExternalLink } from 'lucide-react';
import { Button } from './ui/button';

export function SetupBanner() {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-50 bg-gradient-to-r from-[#f72585] to-[#ff006e] text-white shadow-lg animate-slideInDown">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-3">
        <AlertCircle className="h-5 w-5 flex-shrink-0 animate-pulse" />
        
        <div className="flex-1 text-sm">
          <strong>Database Setup Required!</strong>
          <span className="hidden sm:inline"> - Tables are missing. Follow the setup guide to get started.</span>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="https://supabase.com/dashboard/project/shgmninybpfahzgqpzsh/sql/new"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs bg-white text-[#f72585] px-3 py-1 rounded-full hover:bg-gray-100 transition-colors flex items-center gap-1 whitespace-nowrap"
          >
            Run SQL
            <ExternalLink className="h-3 w-3" />
          </a>
          
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setDismissed(true)}
            className="h-6 w-6 text-white hover:bg-white/20 rounded-full flex-shrink-0"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
