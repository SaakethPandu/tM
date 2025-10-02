import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Button } from './ui/button';
import { AlertCircle, CheckCircle, Database, Zap } from 'lucide-react';
import { Alert, AlertDescription } from './ui/alert';

type SetupCheckerProps = {
  onComplete: () => void;
};

type TableStatus = {
  name: string;
  exists: boolean;
  realtimeEnabled?: boolean;
};

export function SetupChecker({ onComplete }: SetupCheckerProps) {
  const [checking, setChecking] = useState(true);
  const [tables, setTables] = useState<TableStatus[]>([]);
  const [allTablesExist, setAllTablesExist] = useState(false);

  const requiredTables = [
    'profiles',
    'messages',
    'global_messages',
    'groups',
    'group_members',
    'group_messages',
    'message_reactions',
    'friend_requests',
    'friendships',
  ];

  useEffect(() => {
    checkTables();
  }, []);

  const checkTables = async () => {
    setChecking(true);
    const tableStatuses: TableStatus[] = [];
    let allExist = true;

    for (const tableName of requiredTables) {
      try {
        const { error } = await supabase
          .from(tableName)
          .select('id')
          .limit(1);

        const exists = !error || error.code !== 'PGRST204';
        tableStatuses.push({ name: tableName, exists });

        if (!exists) {
          allExist = false;
        }
      } catch (error) {
        tableStatuses.push({ name: tableName, exists: false });
        allExist = false;
      }
    }

    setTables(tableStatuses);
    setAllTablesExist(allExist);
    setChecking(false);

    // Auto-complete if everything is set up
    if (allExist) {
      setTimeout(() => onComplete(), 1500);
    }
  };

  const missingTables = tables.filter((t) => !t.exists);
  const existingTables = tables.filter((t) => t.exists);

  if (checking) {
    return (
      <div className="h-screen flex items-center justify-center bg-gradient-to-br from-[#4361ee] to-[#4cc9f0]">
        <div className="bg-white rounded-3xl shadow-2xl p-8 max-w-md w-full mx-4">
          <div className="text-center">
            <div className="w-16 h-16 border-4 border-[#4361ee] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <h2 className="mb-2">Checking Database Setup...</h2>
            <p className="text-gray-600">Please wait</p>
          </div>
        </div>
      </div>
    );
  }

  if (allTablesExist) {
    return (
      <div className="h-screen flex items-center justify-center bg-gradient-to-br from-[#4361ee] to-[#4cc9f0]">
        <div className="bg-white rounded-3xl shadow-2xl p-8 max-w-md w-full mx-4 animate-fadeIn">
          <div className="text-center">
            <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-10 h-10 text-white" />
            </div>
            <h2 className="mb-2 text-green-600">Database Ready! ✅</h2>
            <p className="text-gray-600">Loading Textinger...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex items-center justify-center bg-gradient-to-br from-[#4361ee] to-[#4cc9f0] p-4 overflow-auto">
      <div className="bg-white rounded-3xl shadow-2xl p-8 max-w-2xl w-full my-8">
        <div className="text-center mb-6">
          <div className="w-16 h-16 bg-gradient-to-br from-[#4361ee] to-[#4cc9f0] rounded-full flex items-center justify-center mx-auto mb-4">
            <Database className="w-10 h-10 text-white" />
          </div>
          <h1 className="mb-2">Setup Required</h1>
          <p className="text-gray-600">
            Your Textinger database needs to be configured
          </p>
        </div>

        {/* Status */}
        <div className="space-y-4 mb-6">
          <Alert variant={missingTables.length > 0 ? 'destructive' : 'default'}>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              {existingTables.length} of {requiredTables.length} tables found.{' '}
              {missingTables.length > 0 && (
                <strong>{missingTables.length} tables missing.</strong>
              )}
            </AlertDescription>
          </Alert>

          {/* Missing Tables */}
          {missingTables.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-red-800 mb-2">Missing Tables:</p>
              <ul className="list-disc list-inside text-red-700 space-y-1">
                {missingTables.map((table) => (
                  <li key={table.name} className="text-sm">
                    {table.name}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Existing Tables */}
          {existingTables.length > 0 && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <p className="text-green-800 mb-2">✅ Found Tables:</p>
              <ul className="list-disc list-inside text-green-700 space-y-1">
                {existingTables.map((table) => (
                  <li key={table.name} className="text-sm">
                    {table.name}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Setup Instructions */}
        <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-6 mb-6">
          <div className="flex items-start gap-3 mb-4">
            <Zap className="w-6 h-6 text-blue-600 flex-shrink-0 mt-1" />
            <div>
              <h3 className="text-blue-900 mb-2">Quick Setup (2 minutes)</h3>
              <ol className="list-decimal list-inside text-blue-800 space-y-2 text-sm">
                <li>
                  Open{' '}
                  <a
                    href="https://supabase.com/dashboard/project/shgmninybpfahzgqpzsh/sql/new"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-medium hover:text-blue-600"
                  >
                    Supabase SQL Editor
                  </a>
                </li>
                <li>
                  Copy ALL content from <code className="bg-blue-100 px-1 rounded">/database-setup.sql</code>
                </li>
                <li>Paste into SQL Editor and click "Run"</li>
                <li>
                  Go to{' '}
                  <a
                    href="https://supabase.com/dashboard/project/shgmninybpfahzgqpzsh/database/replication"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-medium hover:text-blue-600"
                  >
                    Database → Replication
                  </a>
                </li>
                <li>
                  Enable realtime for: profiles, messages, global_messages,
                  group_messages, message_reactions, friend_requests
                </li>
                <li>Come back here and click "Recheck"</li>
              </ol>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <Button
            onClick={checkTables}
            className="flex-1 bg-gradient-to-r from-[#4361ee] to-[#4cc9f0] hover:opacity-90"
            disabled={checking}
          >
            {checking ? 'Checking...' : 'Recheck Database'}
          </Button>
          <Button
            onClick={onComplete}
            variant="outline"
            className="flex-1"
          >
            Skip (Limited Mode)
          </Button>
        </div>

        <p className="text-xs text-gray-500 text-center mt-4">
          See <code>/QUICK_FIX.md</code> for detailed instructions
        </p>
      </div>
    </div>
  );
}
