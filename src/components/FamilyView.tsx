import React, { useState } from 'react';
import { Copy, RefreshCw, Trash2, UserPlus, Users } from 'lucide-react';
import { useSprout } from '../context/SproutContext';
import { HouseholdRole, formatCreatedAt } from '../types/sprout';

export const FamilyView: React.FC = () => {
  const {
    household,
    members,
    activities,
    notifications,
    myRole,
    user,
    isDemo,
    regenerateInviteCode,
    joinHouseholdByCode,
    updateMemberRole,
    removeMember,
    updateHouseholdPreferences,
    showToast,
  } = useSprout();

  const isOwner = myRole === 'owner';
  const [joinCode, setJoinCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [editingName, setEditingName] = useState(household?.name || '');
  const [editingSize, setEditingSize] = useState(household?.size || 4);

  const handleCopyInvite = async () => {
    if (!household?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(household.inviteCode);
      showToast(`Copied invite code ${household.inviteCode}`, 'success');
    } catch {
      showToast(`Invite code: ${household.inviteCode}`, 'info');
    }
  };

  const handleJoinOther = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDemo) {
      showToast('Sign in with Google to join a live shared family household.', 'info');
      return;
    }
    setJoining(true);
    try {
      await joinHouseholdByCode(joinCode);
      setJoinCode('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to join household.', 'error');
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#16221B] tracking-tight">Family &amp; Shared Household</h1>
        <p className="text-xs text-[#54665B] mt-0.5">
          Manage family members, access roles, invite codes, and shared kitchen activity
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Household Details & Invite */}
        <section className="lg:col-span-5 bg-white border border-[#DCE4DC] rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-bold text-[#16221B] mb-1">{household?.name}</h2>
            <p className="text-xs text-[#54665B]">
              Your role: <strong className="text-[#1E4D35] capitalize">{myRole}</strong> · {household?.dietaryPreference} · {household?.preferredLanguage}
            </p>
          </div>

          {isOwner && (
            <div className="space-y-3 pt-3 border-t border-[#EDF2ED]">
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-[#54665B] mb-1">Household Name</label>
                  <input
                    type="text"
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm rounded-lg border border-[#DCE4DC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#54665B] mb-1">Size</label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={editingSize}
                    onChange={(e) => setEditingSize(Number(e.target.value) || 1)}
                    className="w-full px-3 py-1.5 text-sm rounded-lg border border-[#DCE4DC] tabular-nums"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => updateHouseholdPreferences({ name: editingName, size: editingSize })}
                className="px-3.5 py-1.5 rounded-lg bg-[#EEF4EF] text-[#1E4D35] text-xs font-semibold hover:bg-[#DFECE1] cursor-pointer"
              >
                Save Household Details
              </button>
            </div>
          )}

          {/* Invite Code Box */}
          <div className="p-4 rounded-xl bg-[#F5F8F5] border border-[#DCE4DC] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#16221B]">Family Invite Code</span>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => void regenerateInviteCode()}
                  className="inline-flex items-center gap-1 text-xs text-[#1E4D35] font-semibold hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" /> Refresh
                </button>
              )}
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-base font-bold tracking-wider text-[#1E4D35]">
                {household?.inviteCode || '—'}
              </span>
              <button
                type="button"
                onClick={handleCopyInvite}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#DCE4DC] text-xs font-semibold text-[#16221B] hover:bg-[#EDF2ED] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> Copy
              </button>
            </div>
            <p className="text-[11px] text-[#54665B]">
              Share this code with family members so they can access this household&apos;s inventory and shopping list.
            </p>
          </div>

          {/* Join Another Household */}
          <form onSubmit={handleJoinOther} className="pt-3 border-t border-[#EDF2ED] space-y-2">
            <label className="block text-xs font-semibold text-[#16221B]">Switch / Join Another Household</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="SPR-XXXXXX"
                className="flex-1 px-3 py-1.5 text-xs font-mono rounded-lg border border-[#DCE4DC]"
              />
              <button
                type="submit"
                disabled={joining || !joinCode.trim()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1E4D35] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Join
              </button>
            </div>
          </form>
        </section>

        {/* Family Members Table */}
        <section className="lg:col-span-7 bg-white border border-[#DCE4DC] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#1E4D35]" />
              <h2 className="text-base font-bold text-[#16221B]">Household Members ({members.length})</h2>
            </div>
            <span className="text-xs text-[#54665B]">Role-based access enforced</span>
          </div>

          <div className="divide-y divide-[#EDF2ED]">
            {members.map((m) => {
              const isSelf = m.uid === user?.uid || (isDemo && m.uid === 'demo-user-ananya');
              return (
                <div key={m.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#16221B]">
                      {m.displayName} {isSelf ? '(You)' : ''}
                    </p>
                    <p className="text-xs text-[#54665B]">
                      Joined {formatCreatedAt(m.joinedAt)}
                      {m.dietaryNote ? ` · ${m.dietaryNote}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {isOwner && !isSelf ? (
                      <>
                        <select
                          value={m.role}
                          onChange={(e) => updateMemberRole(m.id, e.target.value as HouseholdRole)}
                          className="px-2.5 py-1 text-xs rounded-lg border border-[#DCE4DC] bg-white"
                        >
                          <option value="editor">Editor (Full Pantry)</option>
                          <option value="viewer">Viewer (Read &amp; Chat)</option>
                          <option value="owner">Owner</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => removeMember(m.id)}
                          aria-label={`Remove ${m.displayName}`}
                          className="p-1.5 rounded-lg text-[#54665B] hover:text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <span className="text-xs font-semibold text-[#1E4D35] capitalize">{m.role}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Shared Activity & Shared Reminders */}
      <div className="grid md:grid-cols-2 gap-6">
        <section className="bg-white border border-[#DCE4DC] rounded-xl p-5">
          <h2 className="text-sm font-bold text-[#16221B] mb-3">Family Activity History</h2>
          {activities.length === 0 ? (
            <p className="text-xs text-[#54665B]">No activity recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#EDF2ED]">
              {activities.slice(0, 10).map((a) => (
                <div key={a.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="font-semibold text-[#16221B]">{a.actorName}</span>{' '}
                    <span className="text-[#54665B]">{a.action}</span>{' '}
                    <span className="font-medium text-[#16221B]">{a.itemName}</span>
                    {a.note ? <p className="text-[11px] text-[#54665B] truncate">{a.note}</p> : null}
                  </div>
                  <span className="font-mono text-[11px] text-[#54665B] shrink-0">{formatCreatedAt(a.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white border border-[#DCE4DC] rounded-xl p-5">
          <h2 className="text-sm font-bold text-[#16221B] mb-3">Shared Household Reminders</h2>
          {notifications.length === 0 ? (
            <p className="text-xs text-[#54665B]">No shared reminders yet.</p>
          ) : (
            <div className="divide-y divide-[#EDF2ED]">
              {notifications.slice(0, 8).map((n) => (
                <div key={n.id} className="py-2.5 text-xs">
                  <p className="font-semibold text-[#16221B]">{n.title}</p>
                  <p className="text-[#54665B] mt-0.5">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
