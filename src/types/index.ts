// Transaction status enum
export type TransactionStatus = 'POSTED' | 'SUPPRESSED' | 'FLAGGED';

// Match tier enum
export type MatchTier = 'EXACT' | 'PROBABLE';

// Resolution status enum
export type ResolutionStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

// User roles
export type UserRole = 'ANALYST' | 'ADMIN';

// Currency codes
export type Currency = 'USD' | 'EUR' | 'GBP' | 'JPY' | 'CAD' | 'AUD' | 'CHF';

// Transaction entity
export interface Transaction {
  id: string;
  payer_id: string;
  payee_id: string;
  amount: number;
  currency: string;
  idempotency_ref: string | null;
  status: TransactionStatus;
  user_id: string;
  created_at: string;
}

// Transaction key for duplicate detection
export interface TransactionKey {
  payerId: string;
  payeeId: string;
  amount: string;
  currency: string;
  idempotencyRef?: string;
}

// Duplicate record entity
export interface DuplicateRecord {
  id: string;
  original_txn_id: string;
  duplicate_txn_id: string | null;
  match_tier: MatchTier;
  matched_fields: string[];
  time_delta_ms: number;
  resolution: ResolutionStatus;
  resolved_by: string | null;
  resolved_at: string | null;
  detected_at: string;
  user_id: string;
}

// Duplicate record with joined transaction data
export interface DuplicateRecordWithTransactions extends DuplicateRecord {
  original_transaction?: Transaction;
  duplicate_transaction?: Transaction;
}

// Submit transaction request
export interface SubmitTransactionRequest {
  payer_id: string;
  payee_id: string;
  amount: number;
  currency: string;
  idempotency_ref?: string;
}

// Submit transaction response
export interface SubmitTransactionResponse {
  transaction: Transaction | null;
  duplicate_record: DuplicateRecord | null;
  status: 'CREATED' | 'ACCEPTED' | 'CONFLICT';
  message: string;
}

// Resolve duplicate request
export interface ResolveDuplicateRequest {
  resolution: 'APPROVED' | 'REJECTED';
  note?: string;
}

// System configuration
export interface SystemConfig {
  key: string;
  value: string;
  updated_at: string;
  updated_by: string | null;
}

// Window status response
export interface WindowStatus {
  window_size: number;
  oldest_entry_age_seconds: number;
  store_type: 'database';
  window_duration_seconds: number;
}

// Pagination params
export interface PaginationParams {
  page: number;
  size: number;
}

// Paginated response
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  size: number;
  total_pages: number;
}

// Report data point
export interface ReportDataPoint {
  period: string;
  exact_count: number;
  probable_count: number;
  total_count: number;
}

// Report query params
export interface ReportQueryParams {
  from: string;
  to: string;
  groupBy: 'day' | 'hour';
}

// Auth user
export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
}

// Auth state
export interface AuthState {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}
