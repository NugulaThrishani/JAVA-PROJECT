import { useState } from 'react';
import { BarChart3, Download, Calendar, Clock, Loader2 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { getDuplicateReport, exportDuplicatesCsv } from '../lib/reports-api';
import { DuplicateRateChart } from '../components/DuplicateRateChart';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ErrorMessage } from '../components/ErrorMessage';

export function Reports() {
  const today = new Date();
  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 7);

  const [params, setParams] = useState({
    from: weekAgo.toISOString().slice(0, 10),
    to: today.toISOString().slice(0, 10),
    groupBy: 'day' as 'day' | 'hour',
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['reports', params],
    queryFn: () => getDuplicateReport(params),
  });

  const handleExport = async () => {
    try {
      const csv = await exportDuplicatesCsv(params);
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `duplicates-${params.from}-to-${params.to}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      alert('Failed to export data');
    }
  };

  return (
    <div className="max-w-6xl mx-auto py-8 px-4">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <BarChart3 className="w-7 h-7 text-cyan-600" />
          Duplicate Reports
        </h1>
        <p className="text-gray-500 mt-1">
          Analyze duplicate detection patterns over time
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-6">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label
              htmlFor="from"
              className="block text-sm font-medium text-gray-700 mb-1.5"
            >
              <Calendar className="w-4 h-4 inline mr-1" />
              From
            </label>
            <input
              id="from"
              type="date"
              value={params.from}
              onChange={(e) =>
                setParams((prev) => ({ ...prev, from: e.target.value }))
              }
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-transparent outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="to"
              className="block text-sm font-medium text-gray-700 mb-1.5"
            >
              <Calendar className="w-4 h-4 inline mr-1" />
              To
            </label>
            <input
              id="to"
              type="date"
              value={params.to}
              onChange={(e) =>
                setParams((prev) => ({ ...prev, to: e.target.value }))
              }
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-transparent outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              <Clock className="w-4 h-4 inline mr-1" />
              Group By
            </label>
            <div className="flex gap-2">
              <button
                onClick={() => setParams((prev) => ({ ...prev, groupBy: 'day' }))}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                  params.groupBy === 'day'
                    ? 'bg-cyan-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Day
              </button>
              <button
                onClick={() => setParams((prev) => ({ ...prev, groupBy: 'hour' }))}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                  params.groupBy === 'hour'
                    ? 'bg-cyan-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Hour
              </button>
            </div>
          </div>

          <button
            onClick={handleExport}
            className="ml-auto flex items-center gap-2 px-4 py-2 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 transition-colors"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Chart */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
        {isLoading ? (
          <div className="flex justify-center py-12">
            <LoadingSpinner label="Loading report data..." />
          </div>
        ) : error ? (
          <ErrorMessage
            message="Failed to load report data"
            onRetry={() => refetch()}
          />
        ) : (
          <DuplicateRateChart data={data || []} />
        )}
      </div>

      {/* Summary */}
      {data && !isLoading && (
        <div className="grid md:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h3 className="text-sm font-medium text-gray-500 mb-2">
              Total Duplicates
            </h3>
            <p className="text-3xl font-bold text-gray-900">
              {data.reduce((sum, d) => sum + d.total_count, 0)}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h3 className="text-sm font-medium text-gray-500 mb-2">
              Exact Matches
            </h3>
            <p className="text-3xl font-bold text-red-600">
              {data.reduce((sum, d) => sum + d.exact_count, 0)}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h3 className="text-sm font-medium text-gray-500 mb-2">
              Probable Matches
            </h3>
            <p className="text-3xl font-bold text-amber-600">
              {data.reduce((sum, d) => sum + d.probable_count, 0)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
