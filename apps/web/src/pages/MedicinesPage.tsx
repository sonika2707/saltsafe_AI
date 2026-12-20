import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Camera, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiFetch, FamilyMember, MemberMedicine } from '../api/client';
import { DemoBadge } from '../components/Layout';

export function MedicinesPage() {
  const { memberId } = useParams<{ memberId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: member } = useQuery({
    queryKey: ['family-member', memberId],
    queryFn: () => apiFetch<FamilyMember>(`/family/members/${memberId}`),
    enabled: Boolean(memberId),
  });

  const {
    data: medicines,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['member-medicines', memberId],
    queryFn: () => apiFetch<MemberMedicine[]>(`/members/${memberId}/medicines`),
    enabled: Boolean(memberId),
  });

  const removeMutation = useMutation({
    mutationFn: (medicineId: string) =>
      apiFetch(`/members/${memberId}/medicines/${medicineId}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['member-medicines', memberId] });
      void queryClient.invalidateQueries({ queryKey: ['family-members'] });
    },
  });

  const runCheckMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/check/${memberId}`, {
        method: 'POST',
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['family-members'] });
      navigate(`/members/${memberId}/alerts`);
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">
            {member ? `${member.name}'s Medicines` : 'Active Medicines'}
          </h1>
          <p className="text-base text-slate-600">
            Stored encrypted at rest. Review active salts before running a safety check.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to={`/members/${memberId}/scan`}
            className="inline-flex items-center gap-2 rounded-xl border-2 border-slate-800 bg-white px-4 py-3 text-base font-bold text-slate-900 hover:bg-slate-100"
          >
            <Camera className="h-5 w-5" />
            Scan / Add
          </Link>
          <button
            type="button"
            disabled={runCheckMutation.isPending}
            onClick={() => runCheckMutation.mutate()}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-5 py-3 text-lg font-bold text-white hover:bg-brand-800 disabled:opacity-50"
          >
            <AlertTriangle className="h-5 w-5" />
            {runCheckMutation.isPending ? 'Checking...' : 'Run Safety Check'}
          </button>
        </div>
      </div>

      {isLoading && (
        <div className="rounded-2xl border-2 border-slate-200 bg-white p-6 text-lg font-semibold">
          Loading medicines...
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-2xl border-2 border-red-400 bg-red-50 p-4 text-lg font-bold text-red-900">
          {error instanceof Error ? error.message : 'Failed to load medicines'}
        </div>
      )}

      {!isLoading && medicines && medicines.length === 0 && (
        <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-8 text-center space-y-3">
          <p className="text-xl font-bold">No active medicines recorded</p>
          <Link
            to={`/members/${memberId}/scan`}
            className="inline-block rounded-xl bg-brand-700 px-5 py-3 text-lg font-bold text-white"
          >
            Scan a Medicine Strip
          </Link>
        </div>
      )}

      <div className="space-y-3">
        {medicines?.map((med) => (
          <div
            key={med.id}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border-2 border-slate-300 bg-white p-5"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-extrabold text-slate-900">{med.brandName}</h2>
                <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-sm font-bold text-slate-700">
                  {med.dosageForm}
                </span>
                {med.isDemoData && <DemoBadge />}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {med.salts.map((s, idx) => (
                  <span
                    key={`${s.ingredient}-${idx}`}
                    className="rounded-lg border border-brand-600 bg-brand-50 px-3 py-1 text-base font-bold text-brand-800"
                  >
                    {s.ingredient} {s.strength}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-sm text-slate-600">Prescriber: {med.prescriber}</p>
            </div>

            <button
              type="button"
              disabled={removeMutation.isPending}
              onClick={() => removeMutation.mutate(med.id)}
              aria-label={`Remove ${med.brandName}`}
              className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-red-300 bg-red-50 px-4 py-3 text-base font-bold text-red-900 hover:bg-red-100"
            >
              <Trash2 className="h-5 w-5" />
              Remove
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
