import { useState, useEffect } from 'react';
import { Settings, Clock, Key, Hash, Save, Loader2, AlertCircle } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getSystemConfig, updateConfigValue } from '../lib/config-api';
import { useAuth } from '../context/AuthContext';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ErrorMessage } from '../components/ErrorMessage';
import type { SystemConfig } from '../types';

interface ConfigItem {
  key: string;
  label: string;
  description: string;
  type: 'number' | 'text' | 'textarea' | 'json';
  icon: React.ReactNode;
}

const configItems: ConfigItem[] = [
  {
    key: 'window_duration_seconds',
    label: 'Window Duration',
    description: 'Sliding window duration in seconds for duplicate detection',
    type: 'number',
    icon: <Clock className="w-5 h-5 text-cyan-500" />,
  },
  {
    key: 'identity_fields',
    label: 'Identity Fields',
    description: 'Comma-separated list of fields used for duplicate identity',
    type: 'text',
    icon: <Key className="w-5 h-5 text-cyan-500" />,
  },
  {
    key: 'amount_tolerance',
    label: 'Amount Tolerance',
    description: 'Tolerance for amount comparison (e.g., "0.00" for exact match)',
    type: 'text',
    icon: <Hash className="w-5 h-5 text-cyan-500" />,
  },
];

export function AdminConfig() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [editedValues, setEditedValues] = useState<Record<string, string>>({});
  const [savedKeys, setSavedKeys] = useState<string[]>([]);

  const { data: configs, isLoading, error, refetch } = useQuery({
    queryKey: ['system-config'],
    queryFn: getSystemConfig,
  });

  const updateMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) =>
      updateConfigValue(key, value),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['system-config'] });
      setSavedKeys((prev) => [...prev, variables.key]);
      setTimeout(() => {
        setSavedKeys((prev) => prev.filter((k) => k !== variables.key));
      }, 2000);
    },
  });

  useEffect(() => {
    if (configs) {
      const values: Record<string, string> = {};
      configs.forEach((c) => {
        values[c.key] = c.value;
      });
      setEditedValues(values);
    }
  }, [configs]);

  const handleSave = async (key: string) => {
    const value = editedValues[key];
    if (value !== undefined) {
      await updateMutation.mutateAsync({ key, value });
    }
  };

  const handleInputChange = (key: string, value: string) => {
    setEditedValues((prev) => ({ ...prev, [key]: value }));
    setSavedKeys((prev) => prev.filter((k) => k !== key));
  };

  if (user?.role !== 'ADMIN') {
    return (
      <div className="max-w-4xl mx-auto py-8 px-4">
        <div className="flex items-center gap-3 p-6 bg-red-50 border border-red-200 rounded-xl">
          <AlertCircle className="w-6 h-6 text-red-500" />
          <div>
            <h2 className="font-semibold text-red-700">Access Denied</h2>
            <p className="text-sm text-red-600 mt-1">
              You need admin privileges to access this page.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto py-8 px-4">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Settings className="w-7 h-7 text-cyan-600" />
          Admin Configuration
        </h1>
        <p className="text-gray-500 mt-1">
          Manage duplicate detection system settings
        </p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <LoadingSpinner label="Loading configuration..." />
        </div>
      ) : error ? (
        <ErrorMessage
          message="Failed to load configuration"
          onRetry={() => refetch()}
        />
      ) : (
        <div className="space-y-4">
          {configItems.map((item) => {
            const config = configs?.find((c) => c.key === item.key);
            const currentValue = editedValues[item.key] ?? config?.value ?? '';
            const isSaved = savedKeys.includes(item.key);

            return (
              <div
                key={item.key}
                className="bg-white rounded-xl shadow-sm border border-gray-200 p-6"
              >
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-cyan-50 rounded-lg">{item.icon}</div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold text-gray-900">
                        {item.label}
                      </h3>
                      <span className="text-xs text-gray-500 font-mono">
                        {item.key}
                      </span>
                    </div>
                    <p className="text-sm text-gray-500 mt-1">{item.description}</p>

                    {config?.updated_at && (
                      <p className="text-xs text-gray-400 mt-2">
                        Last updated:{' '}
                        {new Date(config.updated_at).toLocaleString()}
                      </p>
                    )}

                    <div className="mt-4 flex items-center gap-3">
                      {item.type === 'number' ? (
                        <input
                          type="number"
                          value={currentValue}
                          onChange={(e) =>
                            handleInputChange(item.key, e.target.value)
                          }
                          className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-transparent outline-none"
                        />
                      ) : (
                        <input
                          type="text"
                          value={currentValue}
                          onChange={(e) =>
                            handleInputChange(item.key, e.target.value)
                          }
                          className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-transparent outline-none font-mono text-sm"
                        />
                      )}

                      <button
                        onClick={() => handleSave(item.key)}
                        disabled={updateMutation.isPending}
                        className={`flex items-center gap-2 px-4 py-2.5 font-medium rounded-lg transition-all ${
                          isSaved
                            ? 'bg-green-600 text-white'
                            : 'bg-cyan-600 text-white hover:bg-cyan-700'
                        } disabled:opacity-50 disabled:cursor-not-allowed`}
                      >
                        {updateMutation.isPending ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : isSaved ? (
                          <>
                            <Save className="w-4 h-4" />
                            Saved
                          </>
                        ) : (
                          <>
                            <Save className="w-4 h-4" />
                            Save
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
