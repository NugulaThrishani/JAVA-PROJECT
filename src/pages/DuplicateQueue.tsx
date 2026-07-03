import { useState } from 'react';
import { Filter, Search, ChevronDown } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getDuplicateRecords, resolveDuplicate } from '../lib/duplicates-api';
import { DuplicateCard } from '../components/DuplicateCard';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ErrorMessage } from '../components/ErrorMessage';
import { WindowStatusBadge } from '../components/WindowStatusBadge';
import type { MatchTier, ResolutionStatus } from '../types';

export function DuplicateQueue() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState({
    tier: '',
    resolution: '',
    page: 0,
    size: 10,
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['duplicates', filters],
    queryFn: () =>
      getDuplicateRecords({
        tier: filters.tier || undefined,
        resolution: filters.resolution || undefined,
        page: filters.page,
        size: filters.size,
      }),
  });

  const resolveMutation = useMutation({
    mutationFn: ({
      id,
      resolution,
    }: {
      id: string;
      resolution: 'APPROVED' | 'REJECTED';
    }) => resolveDuplicate(id, { resolution }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['duplicates'] });
    },
  });

  const handleApprove = async (id: string) => {
    await resolveMutation.mutateAsync({ id, resolution: 'APPROVED' });
  };

  const handleReject = async (id: string) => {
    await resolveMutation.mutateAsync({ id, resolution: 'REJECTED' });
  };

  const handleFilterChange = (key: string, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value, page: 0 }));
  };

  const pageCount = data?.total_pages || 1;

  return (
    <div className="max-w-6xl mx-auto py-8 px-4">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Duplicate Queue</h1>
        <p className="text-gray-500 mt-1">
          Review and resolve flagged duplicate transactions
        </p>
      </div>

      <div className="mb-6">
        <WindowStatusBadge />
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-gray-400" />
            <span className="text-sm font-medium text-gray-700">Filters:</span>
          </div>

          <div className="relative">
            <select
              value={filters.tier}
              onChange={(e) => handleFilterChange('tier', e.target.value)}
              className="appearance-none pl-3 pr-8 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-cyan-500 focus:border-transparent outline-none"
            >
              <option value="">All Tiers</option>
              <option value="EXACT">Exact</option>
              <option value="PROBABLE">Probable</option>
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          </div>

          <div className="relative">
            <select
              value={filters.resolution}
              onChange={(e) => handleFilterChange('resolution', e.target.value)}
              className="appearance-none pl-3 pr-8 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-cyan-500 focus:border-transparent outline-none"
            >
              <option value="">All Resolutions</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          </div>

          <div className="ml-auto text-sm text-gray-500">
            {data && (
              <span>
                {data.total} record{data.total !== 1 ? 's' : ''} found
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <LoadingSpinner label="Loading duplicates..." />
        </div>
      ) : error ? (
        <ErrorMessage
          message="Failed to load duplicate records"
          onRetry={() => refetch()}
        />
      ) : data?.data.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 bg-gray-50 rounded-xl border-2 border-dashed border-gray-200">
          <Search className="w-12 h-12 text-gray-300 mb-4" />
          <p className="text-gray-500 text-lg">No duplicate records found</p>
          <p className="text-gray-400 text-sm mt-1">
            Try adjusting your filters or submit a duplicate transaction
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {data?.data.map((record) => (
            <DuplicateCard
              key={record.id}
              record={record}
              onApprove={handleApprove}
              onReject={handleReject}
              showActions={true}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {data && data.total_pages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-8">
          <button
            onClick={() => setFilters((prev) => ({ ...prev, page: Math.max(0, prev.page - 1) }))}
            disabled={filters.page === 0}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Previous
          </button>
          <span className="px-4 py-2 text-sm text-gray-600">
            Page {filters.page + 1} of {pageCount}
          </span>
          <button
            onClick={() =>
              setFilters((prev) => ({
                ...prev,
                page: Math.min(pageCount - 1, prev.page + 1),
              }))
            }
            disabled={filters.page >= pageCount - 1}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
