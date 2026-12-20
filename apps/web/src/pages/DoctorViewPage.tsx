import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Clock, Pill, ShieldCheck } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { apiFetch, ParsedSalt } from '../api/client';
import { DemoBadge } from '../components/Layout';

interface SharedDoctorResponse {
  shareId: string;
  profileLabel: string;
  expiresAt: string;
  disclaimer: string;
  isDemoData: boolean;
  medicines: Array<{
    id: string;
    brandName: string;
    dosageForm: string;
    salts: ParsedSalt[];
    isDemoData: boolean;
  }>;
  alerts: Array<{
    id: string;
    alertType: 'duplicate' | 'interaction';
    severity: 'major' | 'moderate' | 'minor';
    title: string;
    ingredients: string[];
    brands: string[];
    totalStrength?: string;
    summary: string;
    source: string;
    explanations: Record<string, string>;
  }>;
}

export function DoctorViewPage() {
  const { token } = useParams<{ token: string }>();

  const { data, isLoading, error } = useQuery({
    queryKey: ['doctor-shared', token],
    queryFn: () =>
      apiFetch<SharedDoctorResponse>(`/shared/${token}`, {
        skipAuth: true,
      }),
    enabled: Boolean(token),
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="rounded-2xl border-2 border-slate-200 bg-white p-8 text-center text-xl font-bold">
        Loading shared medicine summary...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div role="alert" className="rounded-2xl border-2 border-red-400 bg-red-50 p-6 space-y-2">
        <h1 className="text-2xl font-extrabold text-red-950">Share Link Unavailable</h1>
        <p className="text-lg text-red-900">
          {error instanceof Error ? error.message : 'This share link is invalid, revoked, or expired.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border-2 border-brand-700 bg-white p-5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-7 w-7 text-brand-700" />
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Clinician Read-Only Summary
            </h1>
          </div>
          {data.isDemoData && <DemoBadge />}
        </div>
        <p className="text-base font-semibold text-slate-700">
          Profile: {data.profileLabel} (personal contact details omitted)
        </p>
        <p className="inline-flex items-center gap-1.5 rounded-lg bg-amber-100 px-3 py-1.5 text-base font-bold text-amber-950">
          <Clock className="h-5 w-5" />
          Link expires: {new Date(data.expiresAt).toLocaleString()}
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-extrabold flex items-center gap-2">
          <Pill className="h-6 w-6 text-brand-700" />
          Active Medicines ({data.medicines.length})
        </h2>
        {data.medicines.map((med) => (
          <div
            key={med.id}
            className="rounded-2xl border-2 border-slate-300 bg-white p-4 space-y-2"
          >
            <div className="flex items-center gap-2">
              <span className="text-xl font-extrabold">{med.brandName}</span>
              <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-sm font-bold">
                {med.dosageForm}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {med.salts.map((s, idx) => (
                <span
                  key={`${s.ingredient}-${idx}`}
                  className="rounded-lg border border-brand-600 bg-brand-50 px-3 py-1 text-base font-bold text-brand-800"
                >
                  {s.ingredient} {s.strength}
                </span>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-extrabold flex items-center gap-2">
          <AlertTriangle className="h-6 w-6 text-amber-600" />
          Flagged Safety Alerts ({data.alerts.length})
        </h2>
        {data.alerts.length === 0 ? (
          <p className="rounded-2xl border-2 border-slate-200 bg-white p-4 text-lg">
            No duplicate ingredients or known interactions flagged.
          </p>
        ) : (
          data.alerts.map((alert) => (
            <article
              key={alert.id}
              className={`rounded-2xl border-2 p-5 space-y-2 ${
                alert.severity === 'major'
                  ? 'border-red-600 bg-red-50 text-red-950'
                  : 'border-amber-500 bg-amber-50 text-amber-950'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xl font-extrabold">{alert.title}</h3>
                <span className="rounded-full bg-white/80 px-3 py-0.5 text-sm font-extrabold uppercase">
                  {alert.severity} • {alert.alertType}
                </span>
              </div>
              <p className="text-base font-bold">Brands: {alert.brands.join(', ')}</p>
              <p className="text-lg">{alert.explanations?.en || alert.summary}</p>
              <p className="text-sm font-semibold opacity-80">Source: {alert.source}</p>
            </article>
          ))
        )}
      </section>
    </div>
  );
}
