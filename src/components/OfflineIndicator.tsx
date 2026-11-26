import React from 'react';
import { CloudOff, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const OfflineIndicator: React.FC = () => {
  const { isOnline, pendingSyncCount } = useAuth();

  if (isOnline && pendingSyncCount === 0) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-4 left-4 z-40 flex items-center gap-2 rounded-xl bg-[#FFBE3D] text-slate-950 px-3.5 py-2 text-xs font-semibold shadow-md border border-amber-400"
    >
      {!isOnline ? (
        <>
          <CloudOff className="w-4 h-4 shrink-0" />
          <span>Offline Mode · Downloaded dictionaries & local drafts active</span>
        </>
      ) : (
        <>
          <RefreshCw className="w-4 h-4 shrink-0 animate-spin" />
          <span>Syncing {pendingSyncCount} offline change(s)...</span>
        </>
      )}
    </div>
  );
};
