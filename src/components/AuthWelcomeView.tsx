import React, { useState } from 'react';
import { ArrowRight, Check, Leaf, ShieldCheck, Sparkles, UtensilsCrossed } from 'lucide-react';
import { useSprout } from '../context/SproutContext';
import { HERO_KITCHEN_IMAGE } from '../data/indianSeedData';
import { RECIPE_IMAGES_FALLBACK } from './uiHelpers';
import { SproutLogo } from './SproutLogo';
import { DietaryPreference, LANGUAGES, REGIONAL_CUISINES } from '../types/sprout';

export const AuthWelcomeView: React.FC = () => {
  const { signInWithGoogle, enterDemoMode, authError } = useSprout();
  const [authTab, setAuthTab] = useState<'welcome' | 'signup' | 'login'>('welcome');
  const [displayName, setDisplayName] = useState('');
  const [householdSize, setHouseholdSize] = useState(4);
  const [dietaryPreference, setDietaryPreference] = useState<DietaryPreference>('Vegetarian');
  const [selectedCuisines, setSelectedCuisines] = useState<string[]>(['North Indian', 'South Indian']);
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [busy, setBusy] = useState(false);

  const toggleCuisine = (c: string) => {
    setSelectedCuisines((prev) =>
      prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c].slice(0, 6)
    );
  };

  const handleGoogleAuth = async (withDraft: boolean) => {
    setBusy(true);
    try {
      await signInWithGoogle(
        withDraft
          ? {
              displayName: displayName.trim() || undefined,
              householdSize,
              dietaryPreference,
              regionalCuisines: selectedCuisines,
              preferredLanguage,
            }
          : undefined
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F9FAF7] text-[#16221B] flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="border-b border-[#E2E8E2] bg-white/95 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setAuthTab('welcome')}
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#16221B] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SproutLogo size={32} />
            <span>Sprout</span>
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#54665B]">
            <button
              type="button"
              onClick={() => setAuthTab('welcome')}
              className={`hover:text-[#16221B] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${authTab === 'welcome' ? 'text-[#16221B] underline underline-offset-4' : ''}`}
            >
              Overview
            </button>
            <a href="#features" className="hover:text-[#16221B] transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <button
              type="button"
              onClick={() => setAuthTab('signup')}
              className={`hover:text-[#16221B] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${authTab === 'signup' ? 'text-[#16221B] underline underline-offset-4' : ''}`}
            >
              Sign Up
            </button>
            <button
              type="button"
              onClick={() => setAuthTab('login')}
              className={`hover:text-[#16221B] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${authTab === 'login' ? 'text-[#16221B] underline underline-offset-4' : ''}`}
            >
              Sign In
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={enterDemoMode}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#1E4D35] rounded-lg hover:bg-[#163A28] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Try Demo
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-16">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            {/* Left column */}
            <div className="lg:col-span-6 flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-[#3D6A51] mb-3">
                  SDG 12 · Responsible Consumption &amp; Production · Indian Households
                </p>
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#16221B] leading-[1.12] headline-balance mb-4">
                  Save Food. Save Money. Save Earth.
                </h1>
                <p className="text-base text-[#54665B] leading-relaxed max-w-xl mb-8">
                  Manage your Indian pantry, track best-before and safety use-by dates, discover regional recipes from what is already in your kitchen, and cut household food waste together as a family.
                </p>

                {/* Auth Mode Switcher */}
                <div className="inline-flex items-center gap-1 p-1 bg-[#EDF2ED] rounded-lg mb-6">
                  <button
                    type="button"
                    onClick={() => setAuthTab('welcome')}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${authTab === 'welcome' ? 'bg-white text-[#16221B] shadow-xs' : 'text-[#54665B] hover:text-[#16221B]'}`}
                  >
                    Quick Start
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthTab('signup')}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${authTab === 'signup' ? 'bg-white text-[#16221B] shadow-xs' : 'text-[#54665B] hover:text-[#16221B]'}`}
                  >
                    Create Account
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthTab('login')}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${authTab === 'login' ? 'bg-white text-[#16221B] shadow-xs' : 'text-[#54665B] hover:text-[#16221B]'}`}
                  >
                    Family Login
                  </button>
                </div>

                {authTab === 'welcome' && (
                  <div className="bg-white border border-[#DCE4DC] rounded-xl p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row gap-3">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleGoogleAuth(false)}
                        className="flex-1 inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-lg bg-[#1E4D35] text-white text-sm font-semibold hover:bg-[#163A28] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <span>{busy ? 'Connecting...' : 'Continue with Google'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={enterDemoMode}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-[#C8D4C8] bg-[#F5F8F5] text-[#1E4D35] text-sm font-semibold hover:bg-[#EBF2EC] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>Launch Live Demo</span>
                      </button>
                    </div>
                    <p className="text-xs text-[#54665B] leading-relaxed">
                      Sign in with Google to persist inventory, shared family lists, and AI recipes in Cloud Firestore—or launch Live Demo immediately with Sharma Family Kitchen sample data.
                    </p>
                  </div>
                )}

                {authTab === 'signup' && (
                  <div className="bg-white border border-[#DCE4DC] rounded-xl p-6 space-y-4">
                    <h2 className="text-base font-semibold text-[#16221B]">Set your kitchen profile &amp; sign up</h2>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-[#54665B] mb-1">Your Name</label>
                        <input
                          type="text"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder="e.g. Kavita Sharma"
                          maxLength={80}
                          className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] bg-white focus:outline-none focus:border-[#1E4D35]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#54665B] mb-1">Household Size</label>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={householdSize}
                          onChange={(e) => setHouseholdSize(Number(e.target.value) || 1)}
                          className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] bg-white tabular-nums focus:outline-none focus:border-[#1E4D35]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#54665B] mb-1">Dietary Preference</label>
                        <select
                          value={dietaryPreference}
                          onChange={(e) => setDietaryPreference(e.target.value as DietaryPreference)}
                          className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] bg-white focus:outline-none focus:border-[#1E4D35]"
                        >
                          <option value="Vegetarian">Vegetarian</option>
                          <option value="Eggetarian">Eggetarian</option>
                          <option value="Non-Vegetarian">Non-Vegetarian</option>
                          <option value="Vegan">Vegan</option>
                          <option value="Jain">Jain</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#54665B] mb-1">Preferred Language</label>
                        <select
                          value={preferredLanguage}
                          onChange={(e) => setPreferredLanguage(e.target.value)}
                          className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] bg-white focus:outline-none focus:border-[#1E4D35]"
                        >
                          {LANGUAGES.map((lang) => (
                            <option key={lang} value={lang}>
                              {lang}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <span className="block text-xs font-medium text-[#54665B] mb-1.5">Regional Cuisines</span>
                      <div className="flex flex-wrap gap-1.5">
                        {REGIONAL_CUISINES.slice(0, 8).map((c) => {
                          const active = selectedCuisines.includes(c);
                          return (
                            <button
                              key={c}
                              type="button"
                              onClick={() => toggleCuisine(c)}
                              className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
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
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleGoogleAuth(true)}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1E4D35] text-white text-sm font-semibold hover:bg-[#163A28] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <span>{busy ? 'Creating Account...' : 'Create Account with Google'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {authTab === 'login' && (
                  <div className="bg-white border border-[#DCE4DC] rounded-xl p-6 space-y-4">
                    <h2 className="text-base font-semibold text-[#16221B]">Welcome back to your household kitchen</h2>
                    <p className="text-sm text-[#54665B]">
                      Sign in with your Google account to access your synced inventory, shared shopping list, and family alerts.
                    </p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleGoogleAuth(false)}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1E4D35] text-white text-sm font-semibold hover:bg-[#163A28] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <span>{busy ? 'Signing in...' : 'Sign In with Google'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {authError && (
                  <p className="mt-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {authError}
                  </p>
                )}
              </div>

              <div className="mt-8 pt-6 border-t border-[#E2E8E2] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#54665B]">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#1E4D35]" /> Best-before vs Use-by safety separation
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#1E4D35]" /> Shared family pantry sync
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#1E4D35]" /> AI-powered Indian recipes
                </span>
              </div>
            </div>

            {/* Right column: Hero Kitchen Visual */}
            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-2xl overflow-hidden border border-[#DCE4DC] bg-[#E9F0EA] relative min-h-[340px]">
                <img
                  src={HERO_KITCHEN_IMAGE}
                  alt="Sunlit modern Indian kitchen with fresh tomatoes, spinach, coriander, basmati rice, toor dal, and spice bowls"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
                <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-black/80 via-black/40 to-transparent text-white">
                  <p className="text-xs font-medium text-[#CDE6D5] mb-1">
                    Aligned with UN SDG 12 · SDG 2 · SDG 11 · SDG 13
                  </p>
                  <p className="text-base font-semibold">
                    Track everyday Indian staples from fridge to thali—with zero guesswork on expiry safety.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 4-column feature strip below the hero split */}
          <div id="features" className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#DCE4DC] rounded-xl p-5">
              <ShieldCheck className="w-5 h-5 text-[#1E4D35] mb-3" />
              <h3 className="text-sm font-semibold text-[#16221B] mb-1">Expiry Safety Intelligence</h3>
              <p className="text-xs text-[#54665B] leading-relaxed">
                Clearly separates quality best-before dates from safety-critical use-by deadlines with safe disposal guidance.
              </p>
            </div>
            <div className="bg-white border border-[#DCE4DC] rounded-xl p-5">
              <UtensilsCrossed className="w-5 h-5 text-[#1E4D35] mb-3" />
              <h3 className="text-sm font-semibold text-[#16221B] mb-1">AI Indian Recipe Studio</h3>
              <p className="text-xs text-[#54665B] leading-relaxed">
                Generates North, South, Karnataka, Tamil, Bengali, Gujarati, and Maharashtrian dishes using safe items first.
              </p>
            </div>
            <div className="bg-white border border-[#DCE4DC] rounded-xl p-5">
              <Sparkles className="w-5 h-5 text-[#1E4D35] mb-3" />
              <h3 className="text-sm font-semibold text-[#16221B] mb-1">Scanner &amp; Receipt OCR</h3>
              <p className="text-xs text-[#54665B] leading-relaxed">
                Identify produce photos, extract grocery bill items, scan barcodes, or speak entries with mandatory date verification.
              </p>
            </div>
            <div className="bg-white border border-[#DCE4DC] rounded-xl p-5">
              <Leaf className="w-5 h-5 text-[#1E4D35] mb-3" />
              <h3 className="text-sm font-semibold text-[#16221B] mb-1">Compost, Reuse &amp; Impact</h3>
              <p className="text-xs text-[#54665B] leading-relaxed">
                Measure real household ₹ saved and kg food diverted through transparent logs, composting, and smart shopping.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

export { RECIPE_IMAGES_FALLBACK };
