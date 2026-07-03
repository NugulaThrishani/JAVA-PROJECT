import { supabase } from '../lib/supabase';
import type {
  DuplicateRecord,
  DuplicateRecordWithTransactions,
  PaginatedResponse,
  ResolveDuplicateRequest,
} from '../types';

/**
 * Get paginated duplicate records
 */
export async function getDuplicateRecords(params: {
  tier?: string;
  resolution?: string;
  page: number;
  size: number;
}): Promise<PaginatedResponse<DuplicateRecordWithTransactions>> {
  const from = params.page * params.size;
  const to = from + params.size - 1;

  let query = supabase
    .from('duplicate_records')
    .select(
      `
      *,
      original_transaction:transactions!duplicate_records_original_txn_id_fkey(*),
      duplicate_transaction:transactions!duplicate_records_duplicate_txn_id_fkey(*)
    `,
      { count: 'exact' }
    )
    .order('detected_at', { ascending: false });

  if (params.tier) {
    query = query.eq('match_tier', params.tier);
  }

  if (params.resolution) {
    query = query.eq('resolution', params.resolution);
  }

  const { data, error, count } = await query.range(from, to);

  if (error) throw error;

  return {
    data: (data as DuplicateRecordWithTransactions[]) || [],
    total: count || 0,
    page: params.page,
    size: params.size,
    total_pages: Math.ceil((count || 0) / params.size),
  };
}

/**
 * Get duplicate record by ID
 */
export async function getDuplicateRecord(
  id: string
): Promise<DuplicateRecordWithTransactions | null> {
  const { data, error } = await supabase
    .from('duplicate_records')
    .select(
      `
      *,
      original_transaction:transactions!duplicate_records_original_txn_id_fkey(*),
      duplicate_transaction:transactions!duplicate_records_duplicate_txn_id_fkey(*)
    `
    )
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  return data as DuplicateRecordWithTransactions | null;
}

/**
 * Resolve a duplicate record
 */
export async function resolveDuplicate(
  id: string,
  request: ResolveDuplicateRequest
): Promise<DuplicateRecord> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error('Not authenticated');
  }

  const { data, error } = await supabase
    .from('duplicate_records')
    .update({
      resolution: request.resolution,
      resolved_by: user.email,
      resolved_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Subscribe to new duplicate alerts
 */
export function subscribeToDuplicateAlerts(
  userId: string,
  callback: (record: DuplicateRecordWithTransactions) => void
) {
  return supabase
    .channel('duplicate-alerts')
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'duplicate_records',
        filter: `user_id=eq.${userId}`,
      },
      async (payload) => {
        // Fetch full record with transactions
        const record = await getDuplicateRecord(payload.new.id);
        if (record) {
          callback(record);
        }
      }
    )
    .subscribe();
}
