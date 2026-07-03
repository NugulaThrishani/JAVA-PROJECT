import { supabase } from '../lib/supabase';
import type { ReportDataPoint, ReportQueryParams } from '../types';

/**
 * Get duplicate report data
 */
export async function getDuplicateReport(
  params: ReportQueryParams
): Promise<ReportDataPoint[]> {
  const { data, error } = await supabase
    .from('duplicate_records')
    .select('match_tier, detected_at')
    .gte('detected_at', params.from)
    .lte('detected_at', params.to)
    .order('detected_at', { ascending: true });

  if (error) throw error;

  // Group by period
  const grouped = new Map<string, { exact: number; probable: number }>();

  for (const record of data || []) {
    const date = new Date(record.detected_at);
    let periodKey: string;

    if (params.groupBy === 'hour') {
      periodKey = date.toISOString().slice(0, 13); // YYYY-MM-DDTHH
    } else {
      periodKey = date.toISOString().slice(0, 10); // YYYY-MM-DD
    }

    const existing = grouped.get(periodKey) || { exact: 0, probable: 0 };
    if (record.match_tier === 'EXACT') {
      existing.exact += 1;
    } else {
      existing.probable += 1;
    }
    grouped.set(periodKey, existing);
  }

  // Convert to array format
  const result: ReportDataPoint[] = [];
  grouped.forEach((value, key) => {
    result.push({
      period: key,
      exact_count: value.exact,
      probable_count: value.probable,
      total_count: value.exact + value.probable,
    });
  });

  return result.sort((a, b) => a.period.localeCompare(b.period));
}

/**
 * Export duplicates as CSV
 */
export async function exportDuplicatesCsv(
  params: ReportQueryParams
): Promise<string> {
  const { data, error } = await supabase
    .from('duplicate_records')
    .select(
      `
      id,
      match_tier,
      matched_fields,
      time_delta_ms,
      resolution,
      resolved_by,
      resolved_at,
      detected_at,
      original_transaction:transactions!duplicate_records_original_txn_id_fkey(
        payer_id,
        payee_id,
        amount,
        currency
      )
    `
    )
    .gte('detected_at', params.from)
    .lte('detected_at', params.to)
    .order('detected_at', { ascending: false });

  if (error) throw error;

  const headers = [
    'ID',
    'Match Tier',
    'Matched Fields',
    'Time Delta (ms)',
    'Resolution',
    'Resolved By',
    'Resolved At',
    'Detected At',
    'Payer ID',
    'Payee ID',
    'Amount',
    'Currency',
  ];

  const rows = (data || []).map((record: Record<string, unknown>) => {
    const original = record.original_transaction as Record<string, unknown> | null;
    return [
      record.id,
      record.match_tier,
      (record.matched_fields as string[])?.join(';') || '',
      record.time_delta_ms,
      record.resolution,
      record.resolved_by || '',
      record.resolved_at || '',
      record.detected_at,
      original?.payer_id || '',
      original?.payee_id || '',
      original?.amount || '',
      original?.currency || '',
    ];
  });

  const csvContent = [
    headers.join(','),
    ...rows.map((row) => row.map((cell) => `"${cell}"`).join(',')),
  ].join('\\n');

  return csvContent;
}
