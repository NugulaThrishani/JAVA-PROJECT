import { supabase } from './supabase';
import type { TransactionKey } from '../types';

const WINDOW_DURATION_SECONDS = 300; // 5 minutes

/**
 * Serializes a TransactionKey to a string for storage
 * Format: payerId:payeeId:amount:currency:ref
 */
export function serializeTransactionKey(key: TransactionKey): string {
  const amount = normalizeAmount(key.amount);
  return `${key.payerId}:${key.payeeId}:${amount}:${key.currency}:${key.idempotencyRef || ''}`;
}

/**
 * Normalizes amount to 2 decimal places
 */
export function normalizeAmount(amount: string | number): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  return num.toFixed(2);
}

/**
 * Generate a hash for transaction request (used when no idempotency ref provided)
 */
export function hashTransactionRequest(
  payerId: string,
  payeeId: string,
  amount: string,
  currency: string
): string {
  const data = `${payerId}:${payeeId}:${amount}:${currency}`;
  let hash = 0;
  for (let i = 0; i < data.length; i++) {
    const char = data.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
}

/**
 * Check for exact duplicate in sliding window
 * Returns the original transaction if found, null otherwise
 */
export async function checkExactDuplicate(
  userId: string,
  key: TransactionKey
): Promise<{ found: boolean; originalId?: string; createdAt?: string }> {
  const serializedKey = serializeTransactionKey(key);
  const expiresAt = new Date(Date.now() - WINDOW_DURATION_SECONDS * 1000);

  const { data, error } = await supabase
    .from('sliding_window_state')
    .select('id, transaction_key, created_at')
    .eq('user_id', userId)
    .eq('transaction_key', serializedKey)
    .gte('expires_at', new Date().toISOString())
    .maybeSingle();

  if (error) {
    console.error('Error checking sliding window:', error);
    return { found: false };
  }

  if (data) {
    return {
      found: true,
      originalId: data.id,
      createdAt: data.created_at,
    };
  }

  return { found: false };
}

/**
 * Add transaction key to sliding window
 */
export async function addToSlidingWindow(
  userId: string,
  key: TransactionKey
): Promise<boolean> {
  const serializedKey = serializeTransactionKey(key);
  const expiresAt = new Date(Date.now() + WINDOW_DURATION_SECONDS * 1000);

  const { error } = await supabase.from('sliding_window_state').insert({
    user_id: userId,
    transaction_key: serializedKey,
    expires_at: expiresAt.toISOString(),
  });

  return !error;
}

/**
 * Check for probable duplicate (same payer/payee/amount, different ref)
 */
export async function checkProbableDuplicate(
  payerId: string,
  payeeId: string,
  amount: string,
  currency: string,
  userId: string
): Promise<{ found: boolean; originalId?: string; idempotencyRef?: string; createdAt?: string }> {
  const { data, error } = await supabase.rpc('check_probable_duplicate', {
    p_payer_id: payerId,
    p_payee_id: payeeId,
    p_amount: parseFloat(amount),
    p_currency: currency,
    p_window_seconds: WINDOW_DURATION_SECONDS,
    p_current_user_id: userId,
  });

  if (error) {
    console.error('Error checking probable duplicate:', error);
    return { found: false };
  }

  if (data && data.length > 0) {
    return {
      found: true,
      originalId: data[0].original_id,
      idempotencyRef: data[0].original_idempotency_ref,
      createdAt: data[0].original_created_at,
    };
  }

  return { found: false };
}

/**
 * Clean up expired window entries (can be called periodically)
 */
export async function evictExpiredWindowEntries(): Promise<void> {
  await supabase
    .from('sliding_window_state')
    .delete()
    .lt('expires_at', new Date().toISOString());
}
