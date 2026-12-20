import { CheckCircle2, Search } from 'lucide-react';
import React, { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { apiFetch, BrandCandidate, ScanItemResult } from '../api/client';
import { DemoBadge } from '../components/Layout';

export function ReviewPage() {
  const { memberId } = useParams<{ memberId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as { items?: ScanItemResult[]; privacyMasked?: boolean } | null) ?? {};

  const [items] = useState<ScanItemResult[]>(state.items ?? []);
  const [confirmedIndexes, setConfirmedIndexes] = useState<Record<number, string>>({});
  const [prescriber, setPrescriber] = useState('');
  const [correctionQuery, setCorrectionQuery] = useState('');
  const [correctionResults, setCorrectionResults] = useState<BrandCandidate[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const confirmBrand = async (index: number, candidate: BrandCandidate) => {
    setError('');
    setSaving(true);
    try {
      await apiFetch(`/members/${memberId}/medicines`, {
        method: 'POST',
        body: JSON.stringify({
          brandId: candidate.id,
          prescriber: prescriber.trim() || 'Not specified',
        }),
      });
      setConfirmedIndexes((prev) => ({ ...prev, [index]: candidate.brandName }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to confirm medicine');
    } finally {
      setSaving(false);
    }
  };

  const runCorrectionSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctionQuery.trim()) return;
    setError('');
    try {
      const results = await apiFetch<BrandCandidate[]>(
        `/scan/search?q=${encodeURIComponent(correctionQuery.trim())}`,
      );
      setCorrectionResults(results);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Confirm Medicines</h1>
          <p className="text-base text-slate-600">
            Nothing is added until you tap to confirm the exact brand and salts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate(`/members/${memberId}/medicines`)}
          className="rounded-xl bg-brand-700 px-5 py-3 text-lg font-bold text-white"
        >
          View Medicine List
        </button>
      </div>

      {state.privacyMasked && (
        <div className="rounded-xl border-2 border-teal-500 bg-teal-50 px-4 py-3 text-base font-semibold text-teal-950">
          PrivacyGuard active: personal identifiers were masked before AI text processing.
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl border-2 border-red-400 bg-red-50 p-4 text-base font-bold text-red-900">
          {error}
        </div>
      )}

      <div className="rounded-2xl border-2 border-slate-200 bg-white p-4">
        <label htmlFor="prescriber" className="block text-base font-bold text-slate-800">
          Doctor / Clinic Name (optional, helps track prescriptions)
        </label>
        <input
          id="prescriber"
          value={prescriber}
          onChange={(e) => setPrescriber(e.target.value)}
          placeholder="e.g. Dr. Sharma"
          className="mt-1 w-full rounded-xl border-2 border-slate-300 px-3 py-2 text-lg"
        />
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-8 text-center space-y-3">
          <p className="text-xl font-bold">No scan results to review</p>
          <Link
            to={`/members/${memberId}/scan`}
            className="inline-block rounded-xl bg-brand-700 px-5 py-3 text-lg font-bold text-white"
          >
            Go to Scan
          </Link>
        </div>
      ) : (
        items.map((item, idx) => (
          <section
            key={`${item.extracted.brand_text}-${idx}`}
            className="rounded-2xl border-2 border-slate-300 bg-white p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold uppercase tracking-wide text-slate-500">
                  Detected text
                </p>
                <h2 className="text-2xl font-extrabold text-slate-900">
                  {item.extracted.brand_text}{' '}
                  {item.extracted.strength_text ? `(${item.extracted.strength_text})` : ''}
                </h2>
              </div>
              {confirmedIndexes[idx] && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-base font-bold text-emerald-900">
                  <CheckCircle2 className="h-5 w-5" />
                  Added {confirmedIndexes[idx]}
                </span>
              )}
            </div>

            {item.candidates.length === 0 ? (
              <p className="rounded-xl bg-amber-50 p-3 text-base font-semibold text-amber-950">
                No close brand match found above 35% similarity. Use the manual search box below.
              </p>
            ) : (
              <div className="space-y-3">
                <p className="text-base font-bold text-slate-700">
                  Top matches — tap one to confirm &amp; add:
                </p>
                {item.candidates.map((cand) => (
                  <div
                    key={cand.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border-2 border-slate-200 p-4 hover:border-brand-600"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xl font-extrabold text-slate-900">
                          {cand.brandName}
                        </span>
                        <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-sm font-bold text-slate-700">
                          {cand.dosageForm}
                        </span>
                        <span className="rounded-lg bg-brand-100 px-2.5 py-0.5 text-sm font-bold text-brand-800">
                          {Math.round(cand.score * 100)}% match
                        </span>
                        {cand.isDemoData && <DemoBadge />}
                      </div>
                      <p className="mt-1 text-base font-semibold text-brand-800">
                        Salts: {cand.saltsRaw}
                      </p>
                      <p className="text-sm text-slate-600">{cand.manufacturer}</p>
                    </div>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void confirmBrand(idx, cand)}
                      className="rounded-xl bg-brand-700 px-5 py-3 text-base font-bold text-white hover:bg-brand-800 disabled:opacity-50"
                    >
                      Confirm &amp; Add
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        ))
      )}

      <section className="rounded-2xl border-2 border-slate-300 bg-white p-5 space-y-4">
        <h2 className="text-xl font-extrabold">Type a Correction / Search Brands</h2>
        <form onSubmit={(e) => void runCorrectionSearch(e)} className="flex flex-col sm:flex-row gap-2">
          <input
            value={correctionQuery}
            onChange={(e) => setCorrectionQuery(e.target.value)}
            placeholder="Type brand or salt name..."
            className="flex-1 rounded-xl border-2 border-slate-300 px-4 py-3 text-lg"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-lg font-bold text-white"
          >
            <Search className="h-5 w-5" />
            Search
          </button>
        </form>

        {correctionResults.map((cand, idx) => (
          <div
            key={cand.id}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border-2 border-slate-200 p-4"
          >
            <div>
              <p className="text-xl font-extrabold">{cand.brandName}</p>
              <p className="text-base font-semibold text-brand-800">Salts: {cand.saltsRaw}</p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => void confirmBrand(100 + idx, cand)}
              className="rounded-xl bg-brand-700 px-5 py-3 text-base font-bold text-white"
            >
              Confirm &amp; Add
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}
