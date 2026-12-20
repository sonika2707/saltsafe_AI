import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, RefreshCw, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiFetch, FamilyMember, SafetyAlert } from '../api/client';
import { DemoBadge } from '../components/Layout';

type Lang = 'en' | 'ta' | 'hi';

const LANG_LABELS: Record<Lang, string> = {
  en: 'English',
  ta: 'தமிழ்',
  hi: 'हिन्दी',
};

const SPEECH_LOCALES: Record<Lang, string> = {
  en: 'en-IN',
  ta: 'ta-IN',
  hi: 'hi-IN',
};

export function AlertsPage() {
  const { memberId } = useParams<{ memberId: string }>();
  const queryClient = useQueryClient();
  const [lang, setLang] = useState<Lang>('en');
  const [speakingAlertId, setSpeakingAlertId] = useState<string | null>(null);
  const [ttsNotice, setTtsNotice] = useState('');

  const { data: member } = useQuery({
    queryKey: ['family-member', memberId],
    queryFn: () => apiFetch<FamilyMember>(`/family/members/${memberId}`),
    enabled: Boolean(memberId),
  });

  const {
    data: alerts,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['member-alerts', memberId],
    queryFn: () => apiFetch<SafetyAlert[]>(`/check/${memberId}/alerts`),
    enabled: Boolean(memberId),
  });

  const explainMutation = useMutation({
    mutationFn: (targetLang: Lang) =>
      apiFetch<{ alerts: SafetyAlert[] }>(`/explain/${memberId}`, {
        method: 'POST',
        body: JSON.stringify({ lang: targetLang }),
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(['member-alerts', memberId], data.alerts);
    },
  });

  const runCheck = useMutation({
    mutationFn: async () => {
      await apiFetch(`/check/${memberId}`, { method: 'POST' });
      return apiFetch<{ alerts: SafetyAlert[] }>(`/explain/${memberId}`, {
        method: 'POST',
        body: JSON.stringify({ lang }),
      });
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['member-alerts', memberId], data.alerts);
      void queryClient.invalidateQueries({ queryKey: ['family-members'] });
    },
  });

  useEffect(() => {
    if (!alerts || alerts.length === 0) return;
    const needsExplain = alerts.some((a) => !a.explanations?.[lang]);
    if (needsExplain && !explainMutation.isPending) {
      explainMutation.mutate(lang);
    }
  }, [alerts, lang]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleLanguageChange = (nextLang: Lang) => {
    setLang(nextLang);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeakingAlertId(null);
    }
  };

  const handleListen = (alert: SafetyAlert) => {
    setTtsNotice('');
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setTtsNotice('Voice playback is not supported in this browser.');
      return;
    }

    if (speakingAlertId === alert.id) {
      window.speechSynthesis.cancel();
      setSpeakingAlertId(null);
      return;
    }

    const text =
      alert.explanations?.[lang] ||
      `${alert.title}. ${alert.summary} Please confirm with your doctor or pharmacist.`;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = SPEECH_LOCALES[lang];
    utterance.rate = 0.95;
    utterance.onend = () => setSpeakingAlertId(null);
    utterance.onerror = () => setSpeakingAlertId(null);

    setSpeakingAlertId(alert.id);
    window.speechSynthesis.speak(utterance);
  };

  const severityStyles = (severity: SafetyAlert['severity']) => {
    if (severity === 'major') {
      return 'border-red-600 bg-red-50 text-red-950';
    }
    if (severity === 'moderate') {
      return 'border-amber-500 bg-amber-50 text-amber-950';
    }
    return 'border-sky-500 bg-sky-50 text-sky-950';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">
            {member ? `${member.name}'s Safety Alerts` : 'Safety Alerts'}
          </h1>
          <p className="text-base text-slate-600">
            Deterministic duplicate-salt and verified interaction checks.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to={`/members/${memberId}/medicines`}
            className="rounded-xl border-2 border-slate-300 bg-white px-4 py-3 text-base font-bold text-slate-800"
          >
            Medicines
          </Link>
          <button
            type="button"
            disabled={runCheck.isPending}
            onClick={() => runCheck.mutate()}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-5 py-3 text-lg font-bold text-white hover:bg-brand-800 disabled:opacity-50"
          >
            <RefreshCw className={`h-5 w-5 ${runCheck.isPending ? 'animate-spin' : ''}`} />
            {runCheck.isPending ? 'Checking...' : 'Run Check'}
          </button>
        </div>
      </div>

      <section aria-label="Explanation language" className="flex flex-wrap items-center gap-2 rounded-2xl border-2 border-slate-200 bg-white p-4">
        <span className="text-base font-bold text-slate-800 mr-2">Language:</span>
        {(['en', 'ta', 'hi'] as Lang[]).map((code) => (
          <button
            key={code}
            type="button"
            onClick={() => handleLanguageChange(code)}
            className={`rounded-xl px-4 py-2.5 text-base font-bold border-2 ${
              lang === code
                ? 'border-brand-700 bg-brand-700 text-white'
                : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
            }`}
          >
            {LANG_LABELS[code]}
          </button>
        ))}
        {explainMutation.isPending && (
          <span className="text-sm font-semibold text-brand-700 ml-2">
            Translating explanation...
          </span>
        )}
      </section>

      {ttsNotice && (
        <div className="rounded-xl border-2 border-amber-400 bg-amber-50 p-3 text-base font-semibold text-amber-950">
          {ttsNotice}
        </div>
      )}

      {isLoading && (
        <div className="rounded-2xl border-2 border-slate-200 bg-white p-6 text-lg font-semibold">
          Checking medicine list...
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-2xl border-2 border-red-400 bg-red-50 p-4 text-lg font-bold text-red-900">
          {error instanceof Error ? error.message : 'Failed to load alerts'}
        </div>
      )}

      {!isLoading && alerts && alerts.length === 0 && (
        <div className="rounded-2xl border-2 border-emerald-400 bg-emerald-50 p-6 space-y-2">
          <div className="flex items-center gap-2 text-emerald-900">
            <ShieldCheck className="h-7 w-7" />
            <h2 className="text-2xl font-extrabold">No alerts found</h2>
          </div>
          <p className="text-base text-emerald-900">
            Tap &quot;Run Check&quot; above to scan active medicines for duplicate salts and known interactions.
          </p>
        </div>
      )}

      <div className="space-y-4">
        {alerts?.map((alert) => {
          const explanation = alert.explanations?.[lang] || alert.summary;
          const isSpeaking = speakingAlertId === alert.id;

          return (
            <article
              key={alert.id}
              className={`rounded-2xl border-2 p-5 space-y-3 ${severityStyles(alert.severity)}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-6 w-6 shrink-0" />
                  <h2 className="text-2xl font-extrabold">{alert.title}</h2>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-white/80 px-3 py-1 text-sm font-extrabold uppercase">
                    {alert.severity} • {alert.alertType}
                  </span>
                  {alert.isDemoData && <DemoBadge />}
                </div>
              </div>

              <p className="text-base font-bold">
                Brands involved: {alert.brands.join(', ')}
                {alert.totalStrength ? ` • Combined strength: ${alert.totalStrength}` : ''}
              </p>

              <p className="text-lg leading-relaxed font-medium">{explanation}</p>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <p className="text-sm font-semibold opacity-80">Source: {alert.source}</p>
                <button
                  type="button"
                  onClick={() => handleListen(alert)}
                  className="inline-flex items-center gap-2 rounded-xl border-2 border-slate-900 bg-white px-4 py-2.5 text-base font-bold text-slate-900 hover:bg-slate-100"
                >
                  {isSpeaking ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                  {isSpeaking ? 'Stop Audio' : `Listen (${LANG_LABELS[lang]})`}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
