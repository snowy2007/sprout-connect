import React, { useState } from 'react';
import { Home, LogOut, Users } from 'lucide-react';
import { useSprout } from '../context/SproutContext';
import { SproutLogo } from './SproutLogo';
import { DietaryPreference, LANGUAGES, REGIONAL_CUISINES } from '../types/sprout';

export const OnboardingView: React.FC = () => {
  const { userProfile, createHousehold, joinHouseholdByCode, signOutUser, enterDemoMode } = useSprout();
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [householdName, setHouseholdName] = useState(
    userProfile?.displayName ? `${userProfile.displayName.split(' ')[0]}'s Kitchen` : 'Our Family Kitchen'
  );
  const [size, setSize] = useState(userProfile?.householdSize || 4);
  const [dietaryPreference, setDietaryPreference] = useState<DietaryPreference>(
    userProfile?.dietaryPreference || 'Vegetarian'
  );
  const [cuisines, setCuisines] = useState<string[]>(
    userProfile?.regionalCuisines?.length ? userProfile.regionalCuisines : ['North Indian', 'South Indian']
  );
  const [language, setLanguage] = useState(userProfile?.preferredLanguage || 'English');
  const [seedIndianSample, setSeedIndianSample] = useState(true);

  const [inviteCode, setInviteCode] = useState('');
  const [dietaryNote, setDietaryNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleCuisine = (c: string) => {
    setCuisines((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c].slice(0, 8)));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!householdName.trim()) {
      setError('Please enter a household name.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await createHousehold({
        name: householdName.trim(),
        size,
        dietaryPreference,
        regionalCuisines: cuisines,
        preferredLanguage: language,
        seedIndianSample,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create household.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await joinHouseholdByCode(inviteCode, dietaryNote);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join household.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F9FAF7] flex flex-col">
      <header className="border-b border-[#E2E8E2] bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <SproutLogo size={32} />
            <span className="text-lg font-bold text-[#16221B]">Sprout</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={enterDemoMode}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#DCE4DC] text-[#1E4D35] hover:bg-[#EEF4EF] cursor-pointer"
            >
              View Demo Mode
            </button>
            <button
              type="button"
              onClick={signOutUser}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#54665B] hover:text-[#16221B] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-10">
        <div className="mb-8">
          <p className="text-xs font-medium text-[#3D6A51] mb-1">Welcome, {userProfile?.displayName || 'Friend'}</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#16221B] headline-balance mb-2">
            Set up your shared household kitchen
          </h1>
          <p className="text-sm text-[#54665B]">
            Create a new Indian household workspace or join an existing family kitchen using an invite code.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-[#EDF2ED] rounded-lg mb-6">
          <button
            type="button"
            onClick={() => setMode('create')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'create' ? 'bg-white text-[#16221B] shadow-xs' : 'text-[#54665B] hover:text-[#16221B]'
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            Create New Household
          </button>
          <button
            type="button"
            onClick={() => setMode('join')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'join' ? 'bg-white text-[#16221B] shadow-xs' : 'text-[#54665B] hover:text-[#16221B]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Join Family with Code
          </button>
        </div>

        {error && (
          <div className="mb-5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
        )}

        {mode === 'create' ? (
          <form onSubmit={handleCreate} className="bg-white border border-[#DCE4DC] rounded-2xl p-6 sm:p-8 space-y-5">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#16221B] mb-1.5">Household Name</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={householdName}
                  onChange={(e) => setHouseholdName(e.target.value)}
                  placeholder="e.g. Verma Family Kitchen"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#DCE4DC] focus:outline-none focus:border-[#1E4D35]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#16221B] mb-1.5">Family Members Count</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={size}
                  onChange={(e) => setSize(Number(e.target.value) || 1)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#DCE4DC] tabular-nums focus:outline-none focus:border-[#1E4D35]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#16221B] mb-1.5">Dietary Preference</label>
                <select
                  value={dietaryPreference}
                  onChange={(e) => setDietaryPreference(e.target.value as DietaryPreference)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#DCE4DC] bg-white focus:outline-none focus:border-[#1E4D35]"
                >
                  <option value="Vegetarian">Vegetarian</option>
                  <option value="Eggetarian">Eggetarian</option>
                  <option value="Non-Vegetarian">Non-Vegetarian</option>
                  <option value="Vegan">Vegan</option>
                  <option value="Jain">Jain</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#16221B] mb-1.5">Language Preference</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#DCE4DC] bg-white focus:outline-none focus:border-[#1E4D35]"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-[#16221B] mb-2">Regional Cuisine Preferences</span>
              <div className="flex flex-wrap gap-2">
                {REGIONAL_CUISINES.map((c) => {
                  const active = cuisines.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => toggleCuisine(c)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1E4D35] text-white border-[#1E4D35]'
                          : 'bg-[#F5F8F5] text-[#43564B] border-[#DCE4DC] hover:border-[#9EB4A4]'
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-start gap-3 p-4 rounded-xl bg-[#F5F8F5] border border-[#DCE4DC] cursor-pointer">
              <input
                type="checkbox"
                checked={seedIndianSample}
                onChange={(e) => setSeedIndianSample(e.target.checked)}
                className="mt-0.5 accent-[#1E4D35]"
              />
              <div>
                <span className="block text-sm font-semibold text-[#16221B]">
                  Pre-populate starter Indian pantry items
                </span>
                <span className="block text-xs text-[#54665B]">
                  Adds 10 everyday items (tomatoes, onions, potatoes, spinach, coriander, milk, curd, paneer, rice, toor dal) so you can test recipes &amp; reminders right away.
                </span>
              </div>
            </label>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-xl bg-[#1E4D35] text-white text-sm font-semibold hover:bg-[#163A28] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {busy ? 'Creating Kitchen...' : 'Create Household & Enter Dashboard'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleJoin} className="bg-white border border-[#DCE4DC] rounded-2xl p-6 sm:p-8 space-y-5">
            <div>
              <label className="block text-xs font-semibold text-[#16221B] mb-1.5">Family Invite Code</label>
              <input
                type="text"
                required
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="e.g. SPR-X9K4P2"
                className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-[#DCE4DC] focus:outline-none focus:border-[#1E4D35]"
              />
              <p className="text-xs text-[#54665B] mt-1.5">
                Ask your household owner to share the invite code from their Family Management page.
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#16221B] mb-1.5">Dietary Note (Optional)</label>
              <input
                type="text"
                maxLength={120}
                value={dietaryNote}
                onChange={(e) => setDietaryNote(e.target.value)}
                placeholder="e.g. Avoids peanut oil"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#DCE4DC] focus:outline-none focus:border-[#1E4D35]"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-xl bg-[#1E4D35] text-white text-sm font-semibold hover:bg-[#163A28] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {busy ? 'Joining Household...' : 'Join Shared Household'}
            </button>
          </form>
        )}
      </main>
    </div>
  );
};
