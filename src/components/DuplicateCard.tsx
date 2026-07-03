import type { DuplicateRecordWithTransactions } from '../types';
import { AlertTriangle, Ban, Clock, User, ArrowRight } from 'lucide-react';

interface DuplicateCardProps {
  record: DuplicateRecordWithTransactions;
  onApprove?: (id: string) => void;
  onReject?: (id: string) => void;
  showActions?: boolean;
}

export function DuplicateCard({
  record,
  onApprove,
  onReject,
  showActions = false,
}: DuplicateCardProps) {
  const original = record.original_transaction;
  const duplicate = record.duplicate_transaction;

  const tierColors = {
    EXACT: 'bg-red-500',
    PROBABLE: 'bg-amber-500',
  };

  const resolutionColors = {
    PENDING: 'bg-gray-500',
    APPROVED: 'bg-green-500',
    REJECTED: 'bg-red-500',
  };

  const formatTime = (dateStr: string) => {
    return new Date(dateStr).toLocaleString();
  };

  const formatDelta = (ms: number) => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-b border-gray-200">
        <div className="flex items-center gap-3">
          <span
            className={`px-2.5 py-1 text-xs font-semibold text-white rounded-full ${
              tierColors[record.match_tier]
            }`}
          >
            {record.match_tier}
          </span>
          <span
            className={`px-2.5 py-1 text-xs font-medium text-white rounded-full ${
              resolutionColors[record.resolution]
            }`}
          >
            {record.resolution}
          </span>
        </div>
        <div className="flex items-center gap-2 text-sm text-gray-500">
          <Clock className="w-4 h-4" />
          <span>{formatTime(record.detected_at)}</span>
        </div>
      </div>

      {/* Content */}
      <div className="p-4">
        {/* Transaction comparison */}
        <div className="flex flex-col md:flex-row md:items-center gap-4">
          {/* Original transaction */}
          <div className="flex-1 p-3 bg-slate-50 rounded-lg border border-slate-200">
            <div className="text-xs font-medium text-slate-500 mb-2">
              Original Transaction
            </div>
            {original ? (
              <div className="space-y-1.5 text-sm">
                <div className="flex items-center gap-2">
                  <User className="w-3.5 h-3.5 text-gray-400" />
                  <span className="text-gray-600">Payer:</span>
                  <span className="font-mono text-gray-900">{original.payer_id}</span>
                </div>
                <div className="flex items-center gap-2">
                  <User className="w-3.5 h-3.5 text-gray-400" />
                  <span className="text-gray-600">Payee:</span>
                  <span className="font-mono text-gray-900">{original.payee_id}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-gray-600">Amount:</span>
                  <span className="font-semibold text-gray-900">
                    {original.currency} {original.amount.toLocaleString()}
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-sm text-gray-400">Transaction not found</div>
            )}
          </div>

          {/* Arrow */}
          <div className="hidden md:flex items-center justify-center">
            <ArrowRight className="w-5 h-5 text-gray-400" />
          </div>

          {/* Time delta */}
          <div className="flex items-center justify-center gap-2 px-4 py-2 bg-slate-100 rounded-lg">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <span className="text-sm font-medium text-slate-700">
              Delta: {formatDelta(record.time_delta_ms)}
            </span>
          </div>

          {/* Duplicate transaction */}
          {duplicate && (
            <>
              <div className="hidden md:flex items-center justify-center">
                <ArrowRight className="w-5 h-5 text-gray-400" />
              </div>
              <div className="flex-1 p-3 bg-amber-50 rounded-lg border border-amber-200">
                <div className="text-xs font-medium text-amber-600 mb-2">
                  Duplicate Attempt
                </div>
                <div className="space-y-1.5 text-sm">
                  <div className="flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-gray-400" />
                    <span className="text-gray-600">Payer:</span>
                    <span className="font-mono text-gray-900">{duplicate.payer_id}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-gray-400" />
                    <span className="text-gray-600">Payee:</span>
                    <span className="font-mono text-gray-900">{duplicate.payee_id}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-gray-600">Amount:</span>
                    <span className="font-semibold text-gray-900">
                      {duplicate.currency} {duplicate.amount.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Matched fields */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          <span className="text-xs text-gray-500">Matched fields:</span>
          {record.matched_fields.map((field) => (
            <span
              key={field}
              className="px-2 py-0.5 text-xs bg-slate-100 text-slate-600 rounded"
            >
              {field.replace(/_/g, ' ')}
            </span>
          ))}
        </div>

        {/* Actions */}
        {showActions && record.resolution === 'PENDING' && (
          <div className="mt-4 flex gap-2">
            <button
              onClick={() => onApprove?.(record.id)}
              className="flex-1 px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition-colors"
            >
              Approve
            </button>
            <button
              onClick={() => onReject?.(record.id)}
              className="flex-1 px-4 py-2 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 transition-colors"
            >
              Reject
            </button>
          </div>
        )}

        {/* Resolution info */}
        {record.resolution !== 'PENDING' && record.resolved_by && (
          <div className="mt-3 flex items-center gap-2 text-sm text-gray-500">
            <span>
              Resolved by <span className="font-medium text-gray-700">{record.resolved_by}</span>
            </span>
            {record.resolved_at && (
              <>
                <span>at</span>
                <span>{formatTime(record.resolved_at)}</span>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
