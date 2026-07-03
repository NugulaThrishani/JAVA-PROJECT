import { supabase } from '../lib/supabase';
import type { SystemConfig } from '../types';

/**
 * Get all system configuration
 */
export async function getSystemConfig(): Promise<SystemConfig[]> {
  const { data, error } = await supabase.from('system_config').select('*');

  if (error) throw error;
  return data || [];
}

/**
 * Get specific config value
 */
export async function getConfigValue(key: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('system_config')
    .select('value')
    .eq('key', key)
    .maybeSingle();

  if (error) throw error;
  return data?.value || null;
}

/**
 * Update config value
 */
export async function updateConfigValue(
  key: string,
  value: string
): Promise<SystemConfig> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error('Not authenticated');
  }

  const { data, error } = await supabase
    .from('system_config')
    .upsert({
      key,
      value,
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Get window duration in seconds
 */
export async function getWindowDuration(): Promise<number> {
  const value = await getConfigValue('window_duration_seconds');
  return parseInt(value || '300', 10);
}

/**
 * Get identity fields for duplicate detection
 */
export async function getIdentityFields(): Promise<string[]> {
  const value = await getConfigValue('identity_fields');
  return value ? value.split(',') : ['payer_id', 'payee_id', 'amount', 'currency'];
}

/**
 * Get amount tolerance
 */
export async function getAmountTolerance(): Promise<number> {
  const value = await getConfigValue('amount_tolerance');
  return parseFloat(value || '0.00');
}
