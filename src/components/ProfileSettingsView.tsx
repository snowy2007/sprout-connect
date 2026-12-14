import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Award,
  Check,
  ChefHat,
  Download,
  Flame,
  Globe2,
  Lock,
  LogOut,
  MessageSquarePlus,
  Recycle,
  RefreshCw,
  Scale,
  Shield,
  Sprout,
  UserCheck,
} from 'lucide-react';
import { useSprout } from '../context/SproutContext';
import { DietaryPreference, FeedbackEntry, LANGUAGES, REGIONAL_CUISINES } from '../types/sprout';
import { AchievementBadge, BadgeTier, computeAchievements } from '../utils/achievements';

type ProfileSectionTab = 'all' | 'achievements' | 'preferences' | 'data';
type BadgeFilter = 'all' | 'earned' | 'upcoming';

const TIER_STYLES: Record<
  BadgeTier,
  {
    badgeBg: string;
    badgeText: string;
    barColor: string;
    ringClass: string;
  }
> = {
  Locked: {
    badgeBg: 'bg-[#F3F6F3]',
    badgeText: 'text-[#54665B]',
    barColor: '#9EB4A4',
    ringClass: 'border-[#DCE4DC]',
  },
  Bronze: {
    badgeBg: 'bg-[#FBF3EB]',
    badgeText: 'text-[#9A5B25]',
    barColor: '#B87333',
    ringClass: 'border-[#E6C7A8]',
  },
  Silver: {
    badgeBg: 'bg-[#F1F5F9]',
    badgeText: 'text-[#475569]',
    barColor: '#64748B',
    ringClass: 'border-[#CBD5E1]',
  },
  Gold: {
    badgeBg: 'bg-[#FEF9E7]',
    badgeText: 'text-[#9A6F09]',
    barColor: '#CA8A04',
    ringClass: 'border-[#EBD48B]',
  },
  Emerald: {
    badgeBg: 'bg-[#E9F5EE]',
    badgeText: 'text-[#1E4D35]',
    barColor: '#1E4D35',
    ringClass: 'border-[#9CC7AE]',
  },
};

function renderBadgeIcon(iconKey: AchievementBadge['iconKey'], tier: BadgeTier) {
  const cls = `w-5 h-5 ${TIER_STYLES[tier].badgeText}`;
  switch (iconKey) {
    case 'earth':
      return <Globe2 className={cls} />;
    case 'scale':
      return <Scale className={cls} />;
    case 'sprout':
      return <Sprout className={cls} />;
    case 'recycle':
      return <Recycle className={cls} />;
    case 'flame':
      return <Flame className={cls} />;
    case 'chef':
      return <ChefHat className={cls} />;
  }
}

export const ProfileSettingsView: React.FC = () => {
  const {
    userProfile,
    userPrivate,
    household,
    members,
    myRole,
    inventory,
    shopping,
    activities,
    savedRecipes,
    isDemo,
    updateUserProfileAndPrivacy,
    updateHouseholdPreferences,
    submitFeedback,
    signOutUser,
    resetDemoData,
    showToast,
  } = useSprout();

  const [sectionTab, setSectionTab] = useState<ProfileSectionTab>('all');
  const [badgeFilter, setBadgeFilter] = useState<BadgeFilter>('all');
  const [avatarError, setAvatarError] = useState(false);

  const [displayName, setDisplayName] = useState(userProfile?.displayName || '');
  const [householdSize, setHouseholdSize] = useState(userProfile?.householdSize || 4);
  const [dietaryPreference, setDietaryPreference] = useState<DietaryPreference>(
    userProfile?.dietaryPreference || 'Vegetarian'
  );
  const [cuisines, setCuisines] = useState<string[]>(
    userProfile?.regionalCuisines || ['North Indian', 'South Indian']
  );
  const [language, setLanguage] = useState(userProfile?.preferredLanguage || 'English');
  const [expiryReminders, setExpiryReminders] = useState(userPrivate?.expiryRemindersEnabled ?? true);
  const [leadDays, setLeadDays] = useState(userPrivate?.reminderLeadDays ?? 3);
  const [allowAiContext, setAllowAiContext] = useState(userPrivate?.allowAiInventoryContext ?? true);
  const [saving, setSaving] = useState(false);

  const [fbCategory, setFbCategory] = useState<FeedbackEntry['category']>('feature');
  const [fbSubject, setFbSubject] = useState('');
  const [fbMessage, setFbMessage] = useState('');
  const [fbSending, setFbSending] = useState(false);

  useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName || '');
      setHouseholdSize(userProfile.householdSize || 4);
      setDietaryPreference(userProfile.dietaryPreference || 'Vegetarian');
      setCuisines(userProfile.regionalCuisines?.length ? userProfile.regionalCuisines : ['North Indian', 'South Indian']);
      setLanguage(userProfile.preferredLanguage || 'English');
      setAvatarError(false);
    }
  }, [userProfile]);

  useEffect(() => {
    if (userPrivate) {
      setExpiryReminders(userPrivate.expiryRemindersEnabled ?? true);
      setLeadDays(userPrivate.reminderLeadDays ?? 3);
      setAllowAiContext(userPrivate.allowAiInventoryContext ?? true);
    }
  }, [userPrivate]);

  const achievementSummary = useMemo(
    () =>
      computeAchievements({
        activities,
        inventory,
        shopping,
        savedRecipes,
      }),
    [activities, inventory, shopping, savedRecipes]
  );

  const filteredBadges = useMemo(() => {
    if (badgeFilter === 'earned') {
      return achievementSummary.badges.filter((b) => b.currentTier !== 'Locked');
    }
    if (badgeFilter === 'upcoming') {
      return achievementSummary.badges.filter((b) => b.nextTier !== null);
    }
    return achievementSummary.badges;
  }, [achievementSummary.badges, badgeFilter]);

  const initials = useMemo(() => {
    const raw = (displayName || userProfile?.displayName || 'Sprout').trim();
    const parts = raw.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
  }, [displayName, userProfile?.displayName]);

  const toggleCuisine = (c: string) => {
    setCuisines((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c].slice(0, 10)));
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateUserProfileAndPrivacy(
        {
          displayName: displayName.trim() || 'Sprout User',
          householdSize,
          dietaryPreference,
          regionalCuisines: cuisines,
          preferredLanguage: language,
        },
        {
          expiryRemindersEnabled: expiryReminders,
          reminderLeadDays: leadDays,
          allowAiInventoryContext: allowAiContext,
        }
      );
      if (household) {
        await updateHouseholdPreferences({
          dietaryPreference,
          regionalCuisines: cuisines,
          preferredLanguage: language,
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      mode: isDemo ? 'demo' : 'cloud',
      profile: userProfile,
      household,
      inventory,
      shopping,
      activities,
      achievements: achievementSummary,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sprout-kitchen-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported household data as JSON.', 'success');
  };

  const handleExportCsv = () => {
    const headers = ['Name', 'Category', 'Quantity', 'Unit', 'Storage', 'BestBefore', 'UseBy', 'Condition', 'PriceINR', 'Status'];
    const rows = inventory.map((i) =>
      [i.name, i.category, i.quantity, i.unit, i.storageLocation, i.bestBeforeDate, i.useByDate, i.condition, i.priceInr, i.status]
        .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sprout-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported inventory as CSV.', 'success');
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbSubject.trim() || !fbMessage.trim()) return;
    setFbSending(true);
    try {
      await submitFeedback({
        category: fbCategory,
        subject: fbSubject.trim(),
        message: fbMessage.trim(),
      });
      setFbSubject('');
      setFbMessage('');
    } finally {
      setFbSending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Polished Profile Identity Hero Card */}
      <section className="bg-white border border-[#DCE4DC] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            {userProfile?.photoUrl && !avatarError ? (
              <img
                src={userProfile.photoUrl}
                alt={displayName || 'Profile avatar'}
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
                className="w-16 h-16 rounded-2xl object-cover border border-[#DCE4DC] shrink-0 bg-[#EEF4EF]"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-[#1E4D35] text-white font-bold text-lg flex items-center justify-center shrink-0">
                {initials}
              </div>
            )}

            <div className="min-w-0">
              <p className="text-xs font-medium text-[#3D6A51]">
                {isDemo ? 'Demo Household Profile' : 'Verified Member Account'} · Role: {myRole.charAt(0).toUpperCase() + myRole.slice(1)}
              </p>
              <h1 className="text-2xl font-bold text-[#16221B] tracking-tight truncate mt-0.5">
                {displayName || userProfile?.displayName || 'Sprout Kitchen Member'}
              </h1>
              <p className="text-xs text-[#54665B] truncate mt-0.5">
                {userPrivate?.email || 'No email linked'} · {household?.name || 'Personal Kitchen'} ({members.length || 1} member{members.length === 1 ? '' : 's'})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isDemo && (
              <button
                type="button"
                onClick={resetDemoData}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#DCE4DC] bg-white text-xs font-semibold text-[#16221B] hover:bg-[#F3F6F3] transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#1E4D35]" />
                Reset Demo Data
              </button>
            )}
            <button
              type="button"
              onClick={signOutUser}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              {isDemo ? 'Exit Demo' : 'Sign Out'}
            </button>
          </div>
        </div>

        {/* Clean 4-column Real Activity & Eco Summary */}
        <div className="pt-5 border-t border-[#EDF2ED] grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <p className="text-xs text-[#54665B]">Eco Rank &amp; XP</p>
            <p className="text-base font-bold text-[#16221B] mt-0.5">
              Lv {achievementSummary.levelNumber} · {achievementSummary.levelTitle}
            </p>
            <p className="text-xs font-mono tabular-nums text-[#1E4D35] mt-0.5">
              {achievementSummary.ecoXp} XP total
            </p>
          </div>

          <div>
            <p className="text-xs text-[#54665B]">Milestones Earned</p>
            <p className="text-base font-bold font-mono tabular-nums text-[#16221B] mt-0.5">
              {achievementSummary.earnedBadgeCount} / {achievementSummary.badges.length} Badges
            </p>
            <p className="text-xs font-mono tabular-nums text-[#54665B] mt-0.5">
              {achievementSummary.unlockedTierSlots} / {achievementSummary.totalTierSlots} tiers unlocked
            </p>
          </div>

          <div>
            <p className="text-xs text-[#54665B]">Kitchen Streak</p>
            <p className="text-base font-bold font-mono tabular-nums text-[#16221B] mt-0.5">
              {achievementSummary.currentStreakDays} day{achievementSummary.currentStreakDays === 1 ? '' : 's'} active
            </p>
            <p className="text-xs font-mono tabular-nums text-[#54665B] mt-0.5">
              Best streak: {achievementSummary.bestStreakDays} days
            </p>
          </div>

          <div>
            <p className="text-xs text-[#54665B]">Recorded Impact</p>
            <p className="text-base font-bold font-mono tabular-nums text-[#1E4D35] mt-0.5">
              ₹{achievementSummary.totalSavedInr} · {achievementSummary.totalDivertedKg} kg
            </p>
            <p className="text-xs font-mono tabular-nums text-[#54665B] mt-0.5">
              {achievementSummary.totalEcoActions} eco actions logged
            </p>
          </div>
        </div>
      </section>

      {/* Section Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#EDF2ED] rounded-xl w-fit">
        {[
          { id: 'all', label: 'Overview' },
          { id: 'achievements', label: 'Achievements & Rewards' },
          { id: 'preferences', label: 'Profile & Preferences' },
          { id: 'data', label: 'Data & Feedback' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSectionTab(t.id as ProfileSectionTab)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              sectionTab === t.id ? 'bg-white text-[#16221B] shadow-xs' : 'text-[#54665B] hover:text-[#16221B]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* DEDICATED ACHIEVEMENTS & REWARDS SECTION */}
      {(sectionTab === 'all' || sectionTab === 'achievements') && (
        <section className="bg-white border border-[#DCE4DC] rounded-2xl p-6 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="w-10 h-10 rounded-xl bg-[#EEF4EF] border border-[#C8DACB] flex items-center justify-center shrink-0"
              >
                <Award className="w-5 h-5 text-[#1E4D35]" />
              </motion.div>
              <div>
                <h2 className="text-lg font-bold text-[#16221B] tracking-tight">Achievements &amp; Environmental Rewards</h2>
                <p className="text-xs text-[#54665B] mt-0.5">
                  Dynamic Bronze, Silver, Gold, and Emerald milestones computed strictly from your real household actions
                </p>
              </div>
            </div>

            <div className="inline-flex items-center p-1 bg-[#EDF2ED] rounded-lg w-fit">
              {[
                { id: 'all', label: `All (${achievementSummary.badges.length})` },
                { id: 'earned', label: `Earned (${achievementSummary.earnedBadgeCount})` },
                {
                  id: 'upcoming',
                  label: `Upcoming (${achievementSummary.badges.filter((b) => b.nextTier !== null).length})`,
                },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setBadgeFilter(f.id as BadgeFilter)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                    badgeFilter === f.id ? 'bg-white text-[#16221B] shadow-xs' : 'text-[#54665B]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Level Progression Banner */}
          <div className="p-4 sm:p-5 rounded-xl bg-[#F5F8F5] border border-[#DCE4DC] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-[#3D6A51]">
                  Level {achievementSummary.levelNumber} Progression
                </p>
                <p className="text-base font-bold text-[#16221B]">{achievementSummary.levelTitle}</p>
              </div>
              <div className="text-right font-mono tabular-nums">
                <p className="text-sm font-bold text-[#1E4D35]">{achievementSummary.ecoXp} XP</p>
                <p className="text-[11px] text-[#54665B]">
                  {achievementSummary.nextLevelTitle
                    ? `${achievementSummary.xpToNextLevel} XP to ${achievementSummary.nextLevelTitle}`
                    : 'Top Eco Rank Achieved'}
                </p>
              </div>
            </div>

            <div className="h-2.5 w-full bg-[#DCE4DC] rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-[#1E4D35] rounded-full"
                style={{ originX: 0 }}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: Math.max(0.03, achievementSummary.levelProgressPct / 100) }}
                transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>

            <p className="text-xs text-[#1E3B2B] leading-relaxed">
              {achievementSummary.highlightMessage}
            </p>
            <p className="text-[11px] font-mono tabular-nums text-[#54665B]">
              Recorded activity: {achievementSummary.totalEcoActions} eco actions · {achievementSummary.compostedCount} composted · {achievementSummary.recycledCount} recycled · {achievementSummary.totalDivertedKg} kg diverted
            </p>
          </div>

          {/* Badges Grid */}
          {filteredBadges.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#54665B]">
              No badges match this filter yet. Log consumed items, composting, or recycling in your pantry to start earning milestones!
            </div>
          ) : (
            <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredBadges.map((badge, index) => {
                const tierStyle = TIER_STYLES[badge.currentTier];
                const isUnlocked = badge.currentTier !== 'Locked';
                const targetValue = badge.nextTarget ?? badge.thresholds.Emerald;

                return (
                  <motion.article
                    key={badge.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.25,
                      delay: Math.min(index * 0.04, 0.2),
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    whileHover={{ y: -2 }}
                    className={`rounded-xl border p-5 bg-white flex flex-col justify-between gap-4 transition-colors ${tierStyle.ringClass}`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <motion.div
                            whileHover={{ scale: 1.08 }}
                            transition={{ duration: 0.16 }}
                            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border ${tierStyle.badgeBg} ${tierStyle.ringClass}`}
                          >
                            {renderBadgeIcon(badge.iconKey, badge.currentTier)}
                          </motion.div>
                          <div className="min-w-0">
                            <p className="text-[11px] font-medium text-[#54665B]">{badge.categoryLabel}</p>
                            <h3 className="text-sm font-bold text-[#16221B] mt-0.5">{badge.title}</h3>
                          </div>
                        </div>

                        <span className={`text-xs font-bold shrink-0 inline-flex items-center gap-1 ${tierStyle.badgeText}`}>
                          {!isUnlocked && <Lock className="w-3 h-3" />}
                          {badge.currentTier === 'Locked' ? 'Starter' : badge.currentTier}
                        </span>
                      </div>

                      <p className="text-xs text-[#54665B] leading-relaxed">{badge.description}</p>

                      {/* 4-Tier Ladder */}
                      <div className="grid grid-cols-4 gap-1.5 pt-1 text-[11px]">
                        {(['Bronze', 'Silver', 'Gold', 'Emerald'] as const).map((tier) => {
                          const reached = badge.unlockedTiers.includes(tier);
                          return (
                            <div
                              key={tier}
                              className={`px-2 py-1 rounded-md border text-center font-medium ${
                                reached
                                  ? `${TIER_STYLES[tier].badgeBg} ${TIER_STYLES[tier].badgeText} ${TIER_STYLES[tier].ringClass}`
                                  : 'bg-[#F9FAF7] text-[#839489] border-[#EDF2ED]'
                              }`}
                            >
                              <span className="inline-flex items-center justify-center gap-0.5">
                                {reached && <Check className="w-2.5 h-2.5" />}
                                {tier}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-[#EDF2ED]">
                      <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                        <span className="font-semibold text-[#16221B]">
                          {badge.currentValue} / {targetValue} {badge.unitLabel}
                        </span>
                        <span className="text-[#54665B]">{badge.progressPct}%</span>
                      </div>
                      <div className="h-2 w-full bg-[#EDF2ED] rounded-full overflow-hidden">
                        <motion.div
                          className="h-full rounded-full"
                          style={{ originX: 0, backgroundColor: tierStyle.barColor }}
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: Math.max(0.03, badge.progressPct / 100) }}
                          transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                        />
                      </div>
                      <p className="text-[11px] text-[#54665B] leading-relaxed">{badge.encouragement}</p>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}

          <p className="text-[11px] text-[#54665B]">
            Transparent Tracking: Every tier, XP point, and streak day updates live from your logged pantry items, consumption, composting, recycling, and saved recipes.
          </p>
        </section>
      )}

      {/* POLISHED PROFILE & PREFERENCES SECTION */}
      {(sectionTab === 'all' || sectionTab === 'preferences') && (
        <form onSubmit={handleSaveSettings} className="bg-white border border-[#DCE4DC] rounded-2xl p-6 space-y-6">
          <div className="flex items-center gap-2.5 pb-4 border-b border-[#EDF2ED]">
            <UserCheck className="w-4 h-4 text-[#1E4D35]" />
            <div>
              <h2 className="text-base font-bold text-[#16221B]">Kitchen Profile &amp; Household Preferences</h2>
              <p className="text-xs text-[#54665B]">
                Used to tailor AI recipe portions, regional dishes, shopping suggestions, and expiry alerts
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#16221B] mb-1">Display Name</label>
              <input
                type="text"
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] focus:outline-none focus:border-[#1E4D35]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#16221B] mb-1">Email (Private)</label>
              <input
                type="text"
                disabled
                value={userPrivate?.email || 'Not available'}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8E2] bg-[#F5F8F5] text-[#54665B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#16221B] mb-1">Household Size</label>
              <input
                type="number"
                min={1}
                max={30}
                value={householdSize}
                onChange={(e) => setHouseholdSize(Number(e.target.value) || 1)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] tabular-nums focus:outline-none focus:border-[#1E4D35]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#16221B] mb-1">Dietary Preference</label>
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
              <label className="block text-xs font-semibold text-[#16221B] mb-1">Preferred Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] bg-white focus:outline-none focus:border-[#1E4D35]"
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#16221B] mb-1">Reminder Lead Time (Days)</label>
              <input
                type="number"
                min={1}
                max={14}
                value={leadDays}
                onChange={(e) => setLeadDays(Number(e.target.value) || 3)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] tabular-nums focus:outline-none focus:border-[#1E4D35]"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#EDF2ED]">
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

          <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-[#EDF2ED]">
            <label className="flex items-start gap-3 p-4 rounded-xl bg-[#F9FAF7] border border-[#E2E8E2] cursor-pointer">
              <input
                type="checkbox"
                checked={expiryReminders}
                onChange={(e) => setExpiryReminders(e.target.checked)}
                className="mt-0.5 accent-[#1E4D35]"
              />
              <div>
                <span className="block text-xs font-semibold text-[#16221B]">Enable Expiry Reminders</span>
                <span className="block text-[11px] text-[#54665B] mt-0.5">
                  Highlight items approaching use-by or best-before dates.
                </span>
              </div>
            </label>

            <label className="flex items-start gap-3 p-4 rounded-xl bg-[#F9FAF7] border border-[#E2E8E2] cursor-pointer">
              <input
                type="checkbox"
                checked={allowAiContext}
                onChange={(e) => setAllowAiContext(e.target.checked)}
                className="mt-0.5 accent-[#1E4D35]"
              />
              <div>
                <span className="block text-xs font-semibold text-[#16221B]">Share Inventory with Sprout Assistant</span>
                <span className="block text-[11px] text-[#54665B] mt-0.5">
                  Privacy control: allow the Sprout AI assistant to read your active pantry list.
                </span>
              </div>
            </label>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-lg bg-[#1E4D35] text-white text-xs font-semibold hover:bg-[#163A28] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
        </form>
      )}

      {/* DATA PORTABILITY & FEEDBACK SECTION */}
      {(sectionTab === 'all' || sectionTab === 'data') && (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Data Export & Privacy */}
          <section className="bg-white border border-[#DCE4DC] rounded-2xl p-6 space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#1E4D35]" />
                <h2 className="text-base font-bold text-[#16221B]">Data Portability &amp; Export</h2>
              </div>
              <p className="text-xs text-[#54665B] leading-relaxed">
                Download a complete copy of your household inventory, shopping list, sustainability ledger, and achievement milestones for offline records or presentations.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EEF4EF] text-[#1E4D35] text-xs font-semibold hover:bg-[#DFECE1] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export Full JSON
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#DCE4DC] text-xs font-semibold text-[#16221B] hover:bg-[#F3F6F3] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export Inventory CSV
              </button>
            </div>
          </section>

          {/* Feedback Form */}
          <section className="bg-white border border-[#DCE4DC] rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2">
              <MessageSquarePlus className="w-4 h-4 text-[#1E4D35]" />
              <h2 className="text-base font-bold text-[#16221B]">Send Feedback</h2>
            </div>
            <form onSubmit={handleSubmitFeedback} className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={fbCategory}
                  onChange={(e) => setFbCategory(e.target.value as FeedbackEntry['category'])}
                  className="px-2.5 py-2 text-xs rounded-lg border border-[#DCE4DC] bg-white"
                >
                  <option value="feature">Feature Idea</option>
                  <option value="content">Recipe / Guide</option>
                  <option value="bug">Issue Report</option>
                  <option value="general">General</option>
                </select>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={fbSubject}
                  onChange={(e) => setFbSubject(e.target.value)}
                  placeholder="Subject"
                  className="col-span-2 px-3 py-2 text-xs rounded-lg border border-[#DCE4DC]"
                />
              </div>
              <textarea
                rows={2}
                required
                maxLength={1000}
                value={fbMessage}
                onChange={(e) => setFbMessage(e.target.value)}
                placeholder="Share suggestions or report an issue..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#DCE4DC]"
              />
              <button
                type="submit"
                disabled={fbSending}
                className="px-4 py-2 rounded-lg bg-[#1E4D35] text-white text-xs font-semibold hover:bg-[#163A28] disabled:opacity-60 cursor-pointer"
              >
                {fbSending ? 'Submitting...' : 'Submit Feedback'}
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};
