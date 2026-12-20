import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Camera, Pill, Plus, Share2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch, FamilyMember } from '../api/client';
import { DemoBadge } from '../components/Layout';
import { useAuth } from '../context/AuthContext';

export function HomePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [relationship, setRelationship] = useState('');
  const [notes, setNotes] = useState('');
  const [inviteToken, setInviteToken] = useState('');
  const [inviteMsg, setInviteMsg] = useState('');

  const {
    data: members,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['family-members'],
    queryFn: () => apiFetch<FamilyMember[]>('/family/members'),
  });

  const createMember = useMutation({
    mutationFn: () =>
      apiFetch<FamilyMember>('/family/members', {
        method: 'POST',
        body: JSON.stringify({ name, relationship, notes }),
      }),
    onSuccess: () => {
      setName('');
      setRelationship('');
      setNotes('');
      setShowAdd(false);
      void queryClient.invalidateQueries({ queryKey: ['family-members'] });
    },
  });

  const acceptInvite = useMutation({
    mutationFn: () =>
      apiFetch<{ ok: boolean }>('/family/invites/accept', {
        method: 'POST',
        body: JSON.stringify({ token: inviteToken }),
      }),
    onSuccess: () => {
      setInviteToken('');
      setInviteMsg('Invite accepted! You now have caregiver access.');
      void queryClient.invalidateQueries({ queryKey: ['family-members'] });
    },
    onError: (err) => {
      setInviteMsg(err instanceof Error ? err.message : 'Failed to accept invite');
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Family Profiles</h1>
          <p className="text-base text-slate-600">
            Signed in as <span className="font-bold">{user?.displayName}</span> ({user?.role})
          </p>
        </div>
        {user?.role === 'user' && (
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-3 text-lg font-bold text-white hover:bg-brand-800"
          >
            <Plus className="h-5 w-5" />
            Add Family Member
          </button>
        )}
      </div>

      {showAdd && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMember.mutate();
          }}
          className="space-y-4 rounded-2xl border-2 border-brand-600 bg-white p-5"
        >
          <h2 className="text-xl font-bold">New Family Member</h2>
          {createMember.error && (
            <p className="text-base font-semibold text-red-700">
              {createMember.error instanceof Error ? createMember.error.message : 'Error'}
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-base font-bold">Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Appa"
                className="mt-1 w-full rounded-xl border-2 border-slate-300 px-3 py-2.5 text-lg"
              />
            </div>
            <div>
              <label className="block text-base font-bold">Relationship</label>
              <input
                required
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                placeholder="e.g. Father"
                className="mt-1 w-full rounded-xl border-2 border-slate-300 px-3 py-2.5 text-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-base font-bold">Notes (optional)</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Blood pressure & thyroid"
              className="mt-1 w-full rounded-xl border-2 border-slate-300 px-3 py-2.5 text-lg"
            />
          </div>
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={createMember.isPending}
              className="rounded-xl bg-brand-700 px-5 py-3 text-lg font-bold text-white"
            >
              {createMember.isPending ? 'Saving...' : 'Save Profile'}
            </button>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-xl border-2 border-slate-300 px-5 py-3 text-lg font-bold"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {isLoading && (
        <div className="rounded-2xl border-2 border-slate-200 bg-white p-6 text-lg font-semibold">
          Loading family profiles...
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-2xl border-2 border-red-400 bg-red-50 p-5 text-lg font-bold text-red-900">
          {error instanceof Error ? error.message : 'Failed to load profiles'}
        </div>
      )}

      {!isLoading && !error && members && members.length === 0 && (
        <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-xl font-bold text-slate-800">No family profiles yet</p>
          <p className="mt-2 text-base text-slate-600">
            {user?.role === 'user'
              ? 'Tap "Add Family Member" above to start tracking medicines safely.'
              : 'Ask a family member to send you a caregiver invite token and paste it below.'}
          </p>
        </div>
      )}

      <div className="grid gap-4">
        {members?.map((member) => (
          <section
            key={member.id}
            className="rounded-2xl border-2 border-slate-300 bg-white p-5 shadow-sm space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-2xl font-extrabold text-slate-900">{member.name}</h2>
                  {member.isDemoData && <DemoBadge />}
                </div>
                <p className="text-base font-medium text-slate-600">
                  {member.relationship} • {member.medicineCount} active medicines
                  {member.accessRole === 'caregiver' ? ' • Caregiver view' : ''}
                </p>
                {member.notes && <p className="mt-1 text-base text-slate-700">{member.notes}</p>}
              </div>

              <div className="flex flex-wrap gap-2">
                <span className="rounded-xl border-2 border-red-400 bg-red-50 px-3 py-1.5 text-base font-extrabold text-red-900">
                  Major: {member.alertCounts.major}
                </span>
                <span className="rounded-xl border-2 border-amber-400 bg-amber-50 px-3 py-1.5 text-base font-extrabold text-amber-950">
                  Moderate: {member.alertCounts.moderate}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <Link
                to={`/members/${member.id}/scan`}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 py-3 text-base font-bold text-white hover:bg-brand-800"
              >
                <Camera className="h-5 w-5" />
                Scan
              </Link>
              <Link
                to={`/members/${member.id}/medicines`}
                className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-slate-800 bg-white px-4 py-3 text-base font-bold text-slate-900 hover:bg-slate-100"
              >
                <Pill className="h-5 w-5" />
                Medicines
              </Link>
              <Link
                to={`/members/${member.id}/alerts`}
                className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-amber-600 bg-amber-50 px-4 py-3 text-base font-bold text-amber-950 hover:bg-amber-100"
              >
                <AlertTriangle className="h-5 w-5" />
                Alerts
              </Link>
              <Link
                to={`/members/${member.id}/share`}
                className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-slate-400 bg-white px-4 py-3 text-base font-bold text-slate-800 hover:bg-slate-100"
              >
                <Share2 className="h-5 w-5" />
                Share
              </Link>
            </div>
          </section>
        ))}
      </div>

      <section className="rounded-2xl border-2 border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center gap-2">
          <UserPlus className="h-6 w-6 text-brand-700" />
          <h2 className="text-xl font-bold">Accept Caregiver Invite</h2>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={inviteToken}
            onChange={(e) => setInviteToken(e.target.value)}
            placeholder="Paste caregiver invite token"
            className="flex-1 rounded-xl border-2 border-slate-300 px-3 py-2.5 text-base"
          />
          <button
            type="button"
            disabled={!inviteToken.trim() || acceptInvite.isPending}
            onClick={() => acceptInvite.mutate()}
            className="rounded-xl bg-slate-900 px-5 py-3 text-base font-bold text-white disabled:opacity-50"
          >
            Accept Invite
          </button>
        </div>
        {inviteMsg && <p className="text-base font-semibold text-brand-800">{inviteMsg}</p>}
      </section>
    </div>
  );
}
