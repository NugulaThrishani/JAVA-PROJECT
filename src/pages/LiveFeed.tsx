import { useEffect, useState, useRef } from 'react';
import { Radio, Pause, Play, Ban, AlertTriangle } from 'lucide-react';
import { subscribeToDuplicateAlerts } from '../lib/duplicates-api';
import { DuplicateCard } from '../components/DuplicateCard';
import { useAuth } from '../context/AuthContext';
import type { DuplicateRecordWithTransactions } from '../types';
import { supabase } from '../lib/supabase';

export function LiveFeed() {
  const { user } = useAuth();
  const [records, setRecords] = useState<DuplicateRecordWithTransactions[]>([]);
  const [isPaused, setIsPaused] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pendingRecords = useRef<DuplicateRecordWithTransactions[]>([]);
  const feedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user || isPaused) return;

    setIsConnected(false);
    setError(null);

    const channel = supabase
      .channel('duplicate-alerts-feed')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'duplicate_records',
          filter: `user_id=eq.${user.id}`,
        },
        async (payload) => {
          // Fetch full record with transactions
          const { data: record } = await supabase
            .from('duplicate_records')
            .select(
              `
              *,
              original_transaction:transactions!duplicate_records_original_txn_id_fkey(*),
              duplicate_transaction:transactions!duplicate_records_duplicate_txn_id_fkey(*)
            `
            )
            .eq('id', payload.new.id)
            .single();

          if (record && !isPaused) {
            setRecords((prev) => [record as DuplicateRecordWithTransactions, ...prev]);
          } else if (record && isPaused) {
            pendingRecords.current.push(record as DuplicateRecordWithTransactions);
          }
        }
      )
      .subscribe((status) => {
        setIsConnected(status === 'SUBSCRIBED');
        if (status === 'CHANNEL_ERROR') {
          setError('Connection error. Retrying...');
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, isPaused]);

  const handleResume = () => {
    setIsPaused(false);
    // Add pending records
    if (pendingRecords.current.length > 0) {
      setRecords((prev) => [...pendingRecords.current, ...prev]);
      pendingRecords.current = [];
    }
  };

  const handlePause = () => {
    setIsPaused(true);
  };

  const clearFeed = () => {
    setRecords([]);
  };

  return (
    <div className="max-w-6xl mx-auto py-8 px-4">
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <Radio className="w-7 h-7 text-cyan-600" />
              Live Duplicate Feed
            </h1>
            <p className="text-gray-500 mt-1">
              Real-time stream of detected duplicate transactions
            </p>
          </div>

          <div className="flex items-center gap-4">
            {/* Connection status */}
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-100">
              <div
                className={`w-2 h-2 rounded-full animate-pulse ${
                  isConnected && !isPaused
                    ? 'bg-green-500'
                    : isPaused
                    ? 'bg-amber-500'
                    : 'bg-red-500'
                }`}
              />
              <span className="text-sm text-gray-600">
                {isConnected && !isPaused
                  ? 'Connected'
                  : isPaused
                  ? 'Paused'
                  : 'Connecting...'}
              </span>
            </div>

            {/* Controls */}
            <button
              onClick={isPaused ? handleResume : handlePause}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                isPaused
                  ? 'bg-green-600 text-white hover:bg-green-700'
                  : 'bg-amber-600 text-white hover:bg-amber-700'
              }`}
            >
              {isPaused ? (
                <>
                  <Play className="w-4 h-4" />
                  Resume
                </>
              ) : (
                <>
                  <Pause className="w-4 h-4" />
                  Pause
                </>
              )}
            </button>

            <button
              onClick={clearFeed}
              className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
            >
              Clear Feed
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          {error}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center gap-2 mb-2">
            <Ban className="w-4 h-4 text-red-500" />
            <span className="text-sm font-medium text-gray-600">Exact Duplicates</span>
          </div>
          <p className="text-2xl font-bold text-gray-900">
            {records.filter((r) => r.match_tier === 'EXACT').length}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <span className="text-sm font-medium text-gray-600">Probable Duplicates</span>
          </div>
          <p className="text-2xl font-bold text-gray-900">
            {records.filter((r) => r.match_tier === 'PROBABLE').length}
          </p>
        </div>
      </div>

      {/* Feed */}
      <div
        ref={feedRef}
        className="space-y-4 max-h-[calc(100vh-380px)] overflow-y-auto"
      >
        {records.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 bg-gray-50 rounded-xl border-2 border-dashed border-gray-200">
            <Radio className="w-12 h-12 text-gray-300 mb-4 animate-pulse" />
            <p className="text-gray-500 text-lg">Waiting for duplicates...</p>
            <p className="text-gray-400 text-sm mt-1">
              New duplicate detections will appear here in real-time
            </p>
          </div>
        ) : (
          records.map((record) => (
            <div key={record.id} className="animate-fadeIn">
              <DuplicateCard record={record} showActions={false} />
            </div>
          ))
        )}
      </div>
    </div>
  );
}
