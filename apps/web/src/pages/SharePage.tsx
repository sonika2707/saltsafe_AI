import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, ExternalLink, Share2, Trash2 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiFetch, FamilyMember } from '../api/client';

interface ShareLinkItem {
  id: string;
  familyMemberId: string;
  expiresAt: string;
  revokedAt: string | null;
  accessCount: number;
  status: 'active' | 'expired' | 'revoked';
  createdAt: string;
}

export function SharePage() {
  const { memberId } = useParams<{ memberId: string }>();
  const queryClient = useQueryClient();
  const [latestShare, setLatestShare] = useState<{ token: string; expiresAt: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const { data: member } = useQuery({
    queryKey: ['family-member', memberId],
    queryFn: () => apiFetch<FamilyMember>(`/family/members/${memberId}`),
    enabled: Boolean(memberId),
  });

  const { data: shares, isLoading } = useQuery({
    queryKey: ['member-shares', memberId],
    queryFn: () => apiFetch<ShareLinkItem[]>(`/share/${memberId}/links`),
    enabled: Boolean(memberId),
  });

  const createShare = useMutation({
    mutationFn: () =>
      apiFetch<{ shareId: string; token: string; expiresAt: string }>(`/share/${memberId}`, {
        method: 'POST',
      }),
    onSuccess: (data) => {
      setLatestShare({ token: data.token, expiresAt: data.expiresAt });
      void queryClient.invalidateQueries({ queryKey: ['member-shares', memberId] });
    },
  });

  const revokeShare = useMutation({
    mutationFn: (shareId: string) =>
      apiFetch(`/share/${shareId}/revoke`, { method: 'POST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['member-shares', memberId] });
    },
  });

  const shareUrl = latestShare ? `${window.location.origin}/shared/${latestShare.token}` : '';

  const copyLink = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">
            Share {member ? `${member.name}'s` : ''} Medicine List
          </h1>
          <p className="text-base text-slate-600">
            Consent-based read-only link for a doctor or pharmacist. Expires in 24 hours; excludes personal contact details.
          </p>
        </div>
        <Link
          to={`/members/${memberId}/medicines`}
          className="rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-base font-bold"
        >
          Back
        </Link>
      </div>

      <button
        type="button"
        disabled={createShare.isPending}
        onClick={() => createShare.mutate()}
        className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-brand-700 px-5 py-4 text-xl font-bold text-white hover:bg-brand-800 disabled:opacity-50"
      >
        <Share2 className="h-6 w-6" />
        {createShare.isPending ? 'Creating link...' : 'Generate 24-Hour Doctor Share Link'}
      </button>

      {latestShare && (
        <section className="rounded-2xl border-2 border-brand-600 bg-white p-6 space-y-4 text-center">
          <h2 className="text-2xl font-extrabold text-brand-800">Doctor Share Ready</h2>
          <p className="text-base text-slate-700">
            Expires: {new Date(latestShare.expiresAt).toLocaleString()}
          </p>

          <div className="inline-block rounded-2xl border-2 border-slate-200 bg-white p-4">
            <QRCodeSVG value={shareUrl} size={180} />
          </div>

          <div className="rounded-xl bg-slate-100 p-3 text-sm font-mono break-all text-slate-800">
            {shareUrl}
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => void copyLink()}
              className="inline-flex items-center gap-2 rounded-xl border-2 border-slate-800 bg-white px-4 py-2.5 text-base font-bold"
            >
              <Copy className="h-5 w-5" />
              {copied ? 'Copied!' : 'Copy Link'}
            </button>
            <Link
              to={`/shared/${latestShare.token}`}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-base font-bold text-white"
            >
              <ExternalLink className="h-5 w-5" />
              Open Doctor View
            </Link>
          </div>
        </section>
      )}

      <section className="rounded-2xl border-2 border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-xl font-extrabold">Share History &amp; Active Links</h2>
        {isLoading && <p className="text-base">Loading shares...</p>}
        {!isLoading && shares && shares.length === 0 && (
          <p className="text-base text-slate-600">No share links created yet.</p>
        )}
        <div className="space-y-3">
          {shares?.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-slate-200 p-4"
            >
              <div>
                <span
                  className={`inline-block rounded-full px-3 py-0.5 text-sm font-extrabold uppercase ${
                    s.status === 'active'
                      ? 'bg-emerald-100 text-emerald-900'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {s.status}
                </span>
                <p className="mt-1 text-base font-semibold">
                  Expires: {new Date(s.expiresAt).toLocaleString()} • Views: {s.accessCount}
                </p>
              </div>
              {s.status === 'active' && (
                <button
                  type="button"
                  disabled={revokeShare.isPending}
                  onClick={() => revokeShare.mutate(s.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border-2 border-red-400 bg-red-50 px-4 py-2 text-base font-bold text-red-900"
                >
                  <Trash2 className="h-5 w-5" />
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
