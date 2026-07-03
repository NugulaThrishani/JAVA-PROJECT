import { supabase } from '../lib/supabase';
import type {
  Transaction,
  SubmitTransactionRequest,
  SubmitTransactionResponse,
  PaginatedResponse,
  WindowStatus,
} from '../types';
import {
  checkExactDuplicate,
  checkProbableDuplicate,
  addToSlidingWindow,
  normalizeAmount,
  serializeTransactionKey,
} from '../lib/duplicate-detection';

/**
 * Submit a new transaction with duplicate detection
 */
export async function submitTransaction(
  request: SubmitTransactionRequest
): Promise<SubmitTransactionResponse> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error('Not authenticated');
  }

  const amount = normalizeAmount(request.amount);
  const transactionKey = {
    payerId: request.payer_id,
    payeeId: request.payee_id,
    amount,
    currency: request.currency,
    idempotencyRef: request.idempotency_ref,
  };

  // TIER 1: Check for exact duplicate
  const exactMatch = await checkExactDuplicate(user.id, transactionKey);

  if (exactMatch.found && exactMatch.createdAt) {
    // Find the original transaction
    const { data: originalTxns } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', user.id)
      .eq('payer_id', request.payer_id)
      .eq('payee_id', request.payee_id)
      .eq('amount', amount)
      .eq('currency', request.currency)
      .gte('created_at', new Date(Date.now() - 300000).toISOString())
      .order('created_at', { ascending: false })
      .limit(1);

    if (originalTxns && originalTxns.length > 0) {
      const original = originalTxns[0];
      const timeDelta = Date.now() - new Date(original.created_at).getTime();

      // Create duplicate record
      await supabase.from('duplicate_records').insert({
        original_txn_id: original.id,
        duplicate_txn_id: null,
        match_tier: 'EXACT',
        matched_fields: ['payer_id', 'payee_id', 'amount', 'currency', 'idempotency_ref'],
        time_delta_ms: timeDelta,
        user_id: user.id,
        resolution: 'PENDING',
      });

      return {
        transaction: null,
        duplicate_record: null,
        status: 'CONFLICT',
        message: 'Blocked: exact duplicate detected. Transaction suppressed.',
      };
    }
  }

  // TIER 2: Check for probable duplicate
  const probableMatch = await checkProbableDuplicate(
    request.payer_id,
    request.payee_id,
    amount,
    request.currency,
    user.id
  );

  if (probableMatch.found && probableMatch.createdAt) {
    // This is a probable duplicate - same payer/payee/amount but potentially different ref
    // Check if it's truly a different idempotency ref
    const isDifferentRef =
      (!request.idempotency_ref && probableMatch.idempotencyRef) ||
      (request.idempotency_ref && !probableMatch.idempotencyRef) ||
      (request.idempotency_ref &&
        probableMatch.idempotencyRef &&
        request.idempotency_ref !== probableMatch.idempotencyRef);

    if (isDifferentRef || !request.idempotency_ref) {
      // Insert the transaction as FLAGGED
      const { data: transaction, error } = await supabase
        .from('transactions')
        .insert({
          payer_id: request.payer_id,
          payee_id: request.payee_id,
          amount: parseFloat(amount),
          currency: request.currency,
          idempotency_ref: request.idempotency_ref || null,
          status: 'FLAGGED',
          user_id: user.id,
        })
        .select()
        .single();

      if (error) throw error;

      const timeDelta = Date.now() - new Date(probableMatch.createdAt).getTime();

      // Create duplicate record
      const { data: duplicateRecord } = await supabase
        .from('duplicate_records')
        .insert({
          original_txn_id: probableMatch.originalId!,
          duplicate_txn_id: transaction.id,
          match_tier: 'PROBABLE',
          matched_fields: ['payer_id', 'payee_id', 'amount', 'currency'],
          time_delta_ms: timeDelta,
          user_id: user.id,
          resolution: 'PENDING',
        })
        .select()
        .single();

      // Add to sliding window
      await addToSlidingWindow(user.id, transactionKey);

      return {
        transaction,
        duplicate_record: duplicateRecord,
        status: 'ACCEPTED',
        message:
          'Transaction accepted but flagged for review. Similar transaction detected in window.',
      };
    }
  }

  // No duplicate - insert normally
  const { data: transaction, error } = await supabase
    .from('transactions')
    .insert({
      payer_id: request.payer_id,
      payee_id: request.payee_id,
      amount: parseFloat(amount),
      currency: request.currency,
      idempotency_ref: request.idempotency_ref || null,
      status: 'POSTED',
      user_id: user.id,
    })
    .select()
    .single();

  if (error) throw error;

  // Add to sliding window
  await addToSlidingWindow(user.id, transactionKey);

  return {
    transaction,
    duplicate_record: null,
    status: 'CREATED',
    message: 'Transaction created successfully.',
  };
}

/**
 * Get transaction by ID
 */
export async function getTransaction(id: string): Promise<Transaction | null> {
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  return data;
}

/**
 * Get paginated transactions
 */
export async function getTransactions(params: {
  payerId?: string;
  status?: string;
  page: number;
  size: number;
}): Promise<PaginatedResponse<Transaction>> {
  const from = params.page * params.size;
  const to = from + params.size - 1;

  let query = supabase
    .from('transactions')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false });

  if (params.payerId) {
    query = query.eq('payer_id', params.payerId);
  }

  if (params.status) {
    query = query.eq('status', params.status);
  }

  const { data, error, count } = await query.range(from, to);

  if (error) throw error;

  return {
    data: data || [],
    total: count || 0,
    page: params.page,
    size: params.size,
    total_pages: Math.ceil((count || 0) / params.size),
  };
}

/**
 * Get window status
 */
export async function getWindowStatus(): Promise<WindowStatus> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error('Not authenticated');
  }

  const { count } = await supabase
    .from('sliding_window_state')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .gte('expires_at', new Date().toISOString());

  const { data: oldest } = await supabase
    .from('sliding_window_state')
    .select('created_at')
    .eq('user_id', user.id)
    .gte('expires_at', new Date().toISOString())
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  const oldestAge = oldest
    ? Math.floor((Date.now() - new Date(oldest.created_at).getTime()) / 1000)
    : 0;

  return {
    window_size: count || 0,
    oldest_entry_age_seconds: oldestAge,
    store_type: 'database',
    window_duration_seconds: 300,
  };
}
