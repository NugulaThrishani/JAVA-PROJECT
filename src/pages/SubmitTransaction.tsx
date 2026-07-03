import { useState, type FormEvent } from 'react';
import { Send, CheckCircle, AlertTriangle, Ban, Loader2 } from 'lucide-react';
import { submitTransaction } from '../lib/transactions-api';
import { useAuth } from '../context/AuthContext';
import { WindowStatusBadge } from '../components/WindowStatusBadge';
import type { SubmitTransactionResponse, Currency } from '../types';

const currencies: Currency[] = ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'CHF'];

export function SubmitTransaction() {
  const { user } = useAuth();
  const [formData, setFormData] = useState({
    payer_id: '',
    payee_id: '',
    amount: '',
    currency: 'USD',
    idempotency_ref: '',
  });
  const [response, setResponse] = useState<SubmitTransactionResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setResponse(null);
    setIsLoading(true);

    try {
      const result = await submitTransaction({
        payer_id: formData.payer_id,
        payee_id: formData.payee_id,
        amount: parseFloat(formData.amount),
        currency: formData.currency,
        idempotency_ref: formData.idempotency_ref || undefined,
      });
      setResponse(result);

      if (result.status === 'CREATED') {
        setFormData({
          payer_id: '',
          payee_id: '',
          amount: '',
          currency: 'USD',
          idempotency_ref: '',
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit transaction');
    } finally {
      setIsLoading(false);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  return (
    <div className="max-w-4xl mx-auto py-8 px-4">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Submit Transaction</h1>
        <p className="text-gray-500 mt-1">
          Submit a new transaction for duplicate detection analysis
        </p>
      </div>

      <div className="mb-6">
        <WindowStatusBadge />
      </div>

      <div className="grid md:grid-cols-2 gap-8">
        {/* Form */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="payer_id"
                  className="block text-sm font-medium text-gray-700 mb-1.5"
                >
                  Payer ID
                </label>
                <input
                  id="payer_id"
                  name="payer_id"
                  type="text"
                  value={formData.payer_id}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-transparent outline-none"
                  placeholder="PAYER001"
                  required
                />
              </div>
              <div>
                <label
                  htmlFor="payee_id"
                  className="block text-sm font-medium text-gray-700 mb-1.5"
                >
                  Payee ID
                </label>
                <input
                  id="payee_id"
                  name="payee_id"
                  type="text"
                  value={formData.payee_id}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-transparent outline-none"
                  placeholder="PAYEE001"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="amount"
                  className="block text-sm font-medium text-gray-700 mb-1.5"
                >
                  Amount
                </label>
                <input
                  id="amount"
                  name="amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={formData.amount}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-transparent outline-none"
                  placeholder="100.00"
                  required
                />
              </div>
              <div>
                <label
                  htmlFor="currency"
                  className="block text-sm font-medium text-gray-700 mb-1.5"
                >
                  Currency
                </label>
                <select
                  id="currency"
                  name="currency"
                  value={formData.currency}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-transparent outline-none bg-white"
                >
                  {currencies.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="idempotency_ref"
                className="block text-sm font-medium text-gray-700 mb-1.5"
              >
                Idempotency Reference{' '}
                <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <input
                id="idempotency_ref"
                name="idempotency_ref"
                type="text"
                value={formData.idempotency_ref}
                onChange={handleChange}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-transparent outline-none"
                placeholder="Unique reference for this transaction"
              />
              <p className="text-xs text-gray-500 mt-1">
                Provide a unique reference to prevent exact duplicate submissions
              </p>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-2 py-3 bg-cyan-600 text-white font-medium rounded-lg hover:bg-cyan-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  <Send className="w-5 h-5" />
                  <span>Submit Transaction</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Result */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Detection Result
          </h2>

          {error && (
            <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-lg">
              <Ban className="w-5 h-5 text-red-500 mt-0.5" />
              <div>
                <p className="font-medium text-red-700">Error</p>
                <p className="text-sm text-red-600 mt-1">{error}</p>
              </div>
            </div>
          )}

          {response && (
            <div
              className={`p-5 rounded-lg border ${
                response.status === 'CREATED'
                  ? 'bg-green-50 border-green-200'
                  : response.status === 'ACCEPTED'
                  ? 'bg-amber-50 border-amber-200'
                  : 'bg-red-50 border-red-200'
              }`}
            >
              <div className="flex items-start gap-3">
                {response.status === 'CREATED' ? (
                  <CheckCircle className="w-6 h-6 text-green-500" />
                ) : response.status === 'ACCEPTED' ? (
                  <AlertTriangle className="w-6 h-6 text-amber-500" />
                ) : (
                  <Ban className="w-6 h-6 text-red-500" />
                )}

                <div className="flex-1">
                  <p
                    className={`font-semibold ${
                      response.status === 'CREATED'
                        ? 'text-green-800'
                        : response.status === 'ACCEPTED'
                        ? 'text-amber-800'
                        : 'text-red-800'
                    }`}
                  >
                    {response.status === 'CREATED' && 'Transaction Created'}
                    {response.status === 'ACCEPTED' && 'Flagged for Review'}
                    {response.status === 'CONFLICT' && 'Blocked: Exact Duplicate Detected'}
                  </p>
                  <p
                    className={`text-sm mt-1 ${
                      response.status === 'CREATED'
                        ? 'text-green-700'
                        : response.status === 'ACCEPTED'
                        ? 'text-amber-700'
                        : 'text-red-700'
                    }`}
                  >
                    {response.message}
                  </p>

                  {response.transaction && (
                    <div className="mt-4 pt-4 border-t border-gray-200 space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-500">Transaction ID:</span>
                        <span className="font-mono text-gray-900">
                          {response.transaction.id.slice(0, 8)}...
                        </span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-500">Status:</span>
                        <span
                          className={`font-medium ${
                            response.transaction.status === 'POSTED'
                              ? 'text-green-600'
                              : 'text-amber-600'
                          }`}
                        >
                          {response.transaction.status}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-500">Amount:</span>
                        <span className="font-medium text-gray-900">
                          {response.transaction.currency}{' '}
                          {response.transaction.amount.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  )}

                  {response.duplicate_record && (
                    <div className="mt-4 pt-4 border-t border-gray-200">
                      <p className="text-sm text-gray-600">
                        Match Tier:{' '}
                        <span
                          className={`font-semibold ${
                            response.duplicate_record.match_tier === 'EXACT'
                              ? 'text-red-600'
                              : 'text-amber-600'
                          }`}
                        >
                          {response.duplicate_record.match_tier}
                        </span>
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {!response && !error && (
            <div className="flex flex-col items-center justify-center py-12 text-gray-400">
              <Send className="w-10 h-10 mb-3 opacity-30" />
              <p>Submit a transaction to see the detection result</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
