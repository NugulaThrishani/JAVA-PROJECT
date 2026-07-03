import { useEffect, useState } from 'react';
import { Activity, Database, Clock } from 'lucide-react';
import { getWindowStatus } from '../lib/transactions-api';
import type { WindowStatus } from '../types';

export function WindowStatusBadge() {
  const [status, setStatus] = useState<WindowStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const data = await getWindowStatus();
        setStatus(data);
        setError(null);
      } catch (err) {
        setError('Failed to load window status');
      }
    };

    fetchStatus();
    const interval = setInterval(fetchStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  if (error) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 bg-red-50 border border-red-200 rounded-lg">
        <Activity className="w-4 h-4 text-red-500" />
        <span className="text-sm text-red-600">{error}</span>
      </div>
    );
  }

  if (!status) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 bg-gray-100 rounded-lg animate-pulse">
        <div className="w-4 h-4 bg-gray-300 rounded" />
        <div className="w-24 h-4 bg-gray-300 rounded" />
      </div>
    );
  }

  const windowDurationMin = Math.floor(status.window_duration_seconds / 60);

  return (
    <div className="flex flex-wrap items-center gap-4 px-4 py-2 bg-slate-800 rounded-lg">
      <div className="flex items-center gap-2">
        <Activity className="w-4 h-4 text-cyan-400" />
        <span className="text-sm text-gray-300">Window:</span>
        <span className="text-sm font-semibold text-white">{status.window_size}</span>
        <span className="text-sm text-gray-400">entries</span>
      </div>

      <div className="flex items-center gap-2">
        <Clock className="w-4 h-4 text-amber-400" />
        <span className="text-sm text-gray-300">Oldest:</span>
        <span className="text-sm font-semibold text-white">
          {Math.floor(status.oldest_entry_age_seconds / 60)}m{' '}
          {status.oldest_entry_age_seconds % 60}s
        </span>
        <span className="text-sm text-gray-400">ago</span>
      </div>

      <div className="flex items-center gap-2">
        <Database className="w-4 h-4 text-green-400" />
        <span className="text-sm text-gray-300">Store:</span>
        <span className="px-2 py-0.5 text-xs font-medium bg-slate-700 text-gray-200 rounded">
          {status.store_type}
        </span>
        <span className="text-sm text-gray-400">({windowDurationMin}min window)</span>
      </div>
    </div>
  );
}
