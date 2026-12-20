import { useMutation, useQuery } from '@tanstack/react-query';
import { AlertOctagon, CheckCircle2, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../api/client';

interface AuditEntry {
  id: string;
  seq: number;
  eventType: string;
  actorId: string | null;
  resourceType: string;
  resourceId: string | null;
  metadata: Record<string, unknown>;
  prevHash: string;
  hash: string;
  createdAt: string;
}

interface VerifyChainResponse {
  intact: boolean;
  totalRecords: number;
  lastHash: string;
  brokenAtSeq?: number;
  reason?: string;
}

export function AuditPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['audit-entries'],
    queryFn: () => apiFetch<{ entries: AuditEntry[] }>('/audit?limit=50'),
  });

  const verifyMutation = useMutation({
    mutationFn: () => apiFetch<VerifyChainResponse>('/audit/verify'),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Audit Log</h1>
          <p className="text-base text-slate-600">
            Append-only SHA-256 hash-chained log of safety actions.
          </p>
        </div>

        <button
          type="button"
          disabled={verifyMutation.isPending}
          onClick={() => verifyMutation.mutate()}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-5 py-3 text-lg font-bold text-white hover:bg-brand-800 disabled:opacity-50"
        >
          <ShieldCheck className="h-5 w-5" />
          {verifyMutation.isPending ? 'Verifying...' : 'Verify Integrity'}
        </button>
      </div>

      {verifyMutation.data && (
        <section
          className={`rounded-2xl border-2 p-5 flex items-start gap-3 ${
            verifyMutation.data.intact
              ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
              : 'border-red-600 bg-red-50 text-red-950'
          }`}
        >
          {verifyMutation.data.intact ? (
            <CheckCircle2 className="h-8 w-8 text-emerald-700 shrink-0" />
          ) : (
            <AlertOctagon className="h-8 w-8 text-red-700 shrink-0" />
          )}
          <div>
            <h2 className="text-2xl font-extrabold">
              {verifyMutation.data.intact
                ? 'Hash Chain Intact'
                : `Chain Broken at Sequence #${verifyMutation.data.brokenAtSeq ?? '?'}`}
            </h2>
            <p className="text-base font-medium">
              {verifyMutation.data.intact
                ? `Verified ${verifyMutation.data.totalRecords} sequential records. Latest hash: ${verifyMutation.data.lastHash.slice(0, 16)}...`
                : verifyMutation.data.reason}
            </p>
          </div>
        </section>
      )}

      {isLoading && (
        <div className="rounded-2xl border-2 border-slate-200 bg-white p-6 text-lg font-semibold">
          Loading audit history...
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-2xl border-2 border-red-400 bg-red-50 p-4 text-lg font-bold text-red-900">
          {error instanceof Error ? error.message : 'Failed to load audit log'}
        </div>
      )}

      <div className="space-y-3">
        {data?.entries.map((entry) => (
          <div
            key={entry.id}
            className="rounded-2xl border-2 border-slate-200 bg-white p-4 space-y-1"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-lg font-extrabold text-slate-900">
                #{entry.seq} • {entry.eventType}
              </span>
              <span className="text-sm font-semibold text-slate-600">
                {new Date(entry.createdAt).toLocaleString()}
              </span>
            </div>
            <p className="text-base text-slate-700">
              Resource: {entry.resourceType}
              {entry.resourceId ? ` (${entry.resourceId})` : ''}
            </p>
            <p className="text-xs font-mono text-slate-500 break-all">
              Hash: {entry.hash}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
