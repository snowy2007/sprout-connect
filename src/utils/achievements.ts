import {
  ActivityRecord,
  InventoryItem,
  RecipeSuggestion,
  ShoppingItem,
  todayIsoDate,
} from '../types/sprout';

export type BadgeTier = 'Locked' | 'Bronze' | 'Silver' | 'Gold' | 'Emerald';

export interface AchievementBadge {
  id: string;
  title: string;
  categoryLabel: string;
  description: string;
  currentValue: number;
  unitLabel: string;
  currentTier: BadgeTier;
  nextTier: BadgeTier | null;
  nextTarget: number | null;
  progressPct: number;
  thresholds: {
    Bronze: number;
    Silver: number;
    Gold: number;
    Emerald: number;
  };
  unlockedTiers: Array<'Bronze' | 'Silver' | 'Gold' | 'Emerald'>;
  encouragement: string;
  iconKey: 'earth' | 'scale' | 'sprout' | 'recycle' | 'flame' | 'chef';
}

export interface AchievementSummary {
  ecoXp: number;
  levelNumber: number;
  levelTitle: string;
  levelProgressPct: number;
  xpToNextLevel: number;
  nextLevelTitle: string | null;
  earnedBadgeCount: number;
  totalTierSlots: number;
  unlockedTierSlots: number;
  currentStreakDays: number;
  bestStreakDays: number;
  totalDivertedKg: number;
  totalSavedInr: number;
  totalEcoActions: number;
  recycledCount: number;
  compostedCount: number;
  badges: AchievementBadge[];
  highlightMessage: string;
}

const LEVELS = [
  { minXp: 0, title: 'Seedling Starter' },
  { minXp: 150, title: 'Pantry Steward' },
  { minXp: 350, title: 'Zero-Waste Cook' },
  { minXp: 700, title: 'Green Guardian' },
  { minXp: 1200, title: 'Earth Saver Champion' },
] as const;

const TIER_ORDER: Array<'Bronze' | 'Silver' | 'Gold' | 'Emerald'> = [
  'Bronze',
  'Silver',
  'Gold',
  'Emerald',
];

function extractIsoDay(val: unknown): string | null {
  if (!val) return null;
  if (typeof val === 'string') {
    const day = val.slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
  }
  if (
    typeof val === 'object' &&
    val !== null &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    const d = (val as { toDate: () => Date }).toDate();
    if (!Number.isNaN(d.getTime())) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    }
  }
  return null;
}

function addCalendarDays(isoDay: string, delta: number): string {
  const dt = new Date(`${isoDay}T00:00:00`);
  dt.setDate(dt.getDate() + delta);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function computeStreaks(days: Set<string>): { currentStreakDays: number; bestStreakDays: number } {
  if (days.size === 0) return { currentStreakDays: 0, bestStreakDays: 0 };

  const sorted = Array.from(days).sort();
  let best = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    if (addCalendarDays(sorted[i - 1], 1) === sorted[i]) {
      run += 1;
      if (run > best) best = run;
    } else {
      run = 1;
    }
  }

  const today = todayIsoDate();
  const yesterday = addCalendarDays(today, -1);
  let anchor = days.has(today) ? today : days.has(yesterday) ? yesterday : '';
  let current = 0;
  while (anchor && days.has(anchor)) {
    current += 1;
    anchor = addCalendarDays(anchor, -1);
  }

  return { currentStreakDays: current, bestStreakDays: Math.max(best, current) };
}

function evaluateBadge(params: {
  id: string;
  title: string;
  categoryLabel: string;
  description: string;
  currentValue: number;
  unitLabel: string;
  thresholds: { Bronze: number; Silver: number; Gold: number; Emerald: number };
  iconKey: AchievementBadge['iconKey'];
  actionHint: string;
}): AchievementBadge {
  const { currentValue, thresholds } = params;
  const unlockedTiers = TIER_ORDER.filter((t) => currentValue >= thresholds[t]);
  const currentTier: BadgeTier =
    unlockedTiers.length > 0 ? unlockedTiers[unlockedTiers.length - 1] : 'Locked';
  const nextTier =
    TIER_ORDER.find((t) => currentValue < thresholds[t]) ?? null;
  const nextTarget = nextTier ? thresholds[nextTier] : null;

  let progressPct = 100;
  if (nextTarget !== null) {
    const prevThreshold =
      currentTier === 'Locked' ? 0 : thresholds[currentTier];
    const span = Math.max(0.01, nextTarget - prevThreshold);
    const doneInTier = Math.max(0, currentValue - prevThreshold);
    progressPct = Math.min(99, Math.max(0, Math.round((doneInTier / span) * 100)));
  }

  const remaining = nextTarget !== null ? Math.max(0, Number((nextTarget - currentValue).toFixed(2))) : 0;
  const encouragement =
    nextTier === null
      ? `Maximum Emerald tier achieved — outstanding household impact!`
      : currentTier === 'Locked'
      ? `${remaining} ${params.unitLabel} to unlock Bronze · ${params.actionHint}`
      : `${remaining} more ${params.unitLabel} to reach ${nextTier} · ${params.actionHint}`;

  return {
    id: params.id,
    title: params.title,
    categoryLabel: params.categoryLabel,
    description: params.description,
    currentValue: Number(currentValue.toFixed(2)),
    unitLabel: params.unitLabel,
    currentTier,
    nextTier,
    nextTarget,
    progressPct,
    thresholds,
    unlockedTiers,
    encouragement,
    iconKey: params.iconKey,
  };
}

export function computeAchievements(input: {
  activities: ActivityRecord[];
  inventory: InventoryItem[];
  shopping: ShoppingItem[];
  savedRecipes: RecipeSuggestion[];
}): AchievementSummary {
  const { activities, inventory, shopping, savedRecipes } = input;

  let consumedCount = 0;
  let compostedCount = 0;
  let recycledCount = 0;
  let donatedCount = 0;
  let safeDisposedCount = 0;
  let totalDivertedKg = 0;
  let totalSavedInr = 0;

  const activeDays = new Set<string>();

  for (const act of activities) {
    const day = extractIsoDay(act.createdAt);
    if (day) activeDays.add(day);

    const w = act.estimatedWeightKg || 0;
    if (act.action === 'consumed') {
      consumedCount += 1;
      totalDivertedKg += w;
      totalSavedInr += act.estimatedSavedInr || 0;
    } else if (act.action === 'composted') {
      compostedCount += 1;
      totalDivertedKg += w;
    } else if (act.action === 'donated') {
      donatedCount += 1;
      totalDivertedKg += w;
      totalSavedInr += act.estimatedSavedInr || 0;
    } else if (act.action === 'recycled') {
      recycledCount += 1;
    } else if (act.action === 'discarded') {
      safeDisposedCount += 1;
    }
  }

  for (const inv of inventory) {
    const day = extractIsoDay(inv.createdAt) || extractIsoDay(inv.purchaseDate);
    if (day) activeDays.add(day);
  }
  for (const sh of shopping) {
    const day = extractIsoDay(sh.createdAt);
    if (day) activeDays.add(day);
  }

  const { currentStreakDays, bestStreakDays } = computeStreaks(activeDays);
  const smartShoppingMoved = shopping.filter((s) => s.addedToInventory).length;
  const totalEcoActions = consumedCount + compostedCount + recycledCount + donatedCount;
  const circularDisposalCount = recycledCount + safeDisposedCount;
  const plannerActionsCount = savedRecipes.length + smartShoppingMoved;

  const badges: AchievementBadge[] = [
    evaluateBadge({
      id: 'earth-saver',
      title: 'Earth Saver',
      categoryLabel: 'Waste Diversion Milestone',
      description: 'Logs food consumed before waste, composted scraps, donations, and recycled items across household categories.',
      currentValue: totalEcoActions,
      unitLabel: 'eco actions',
      thresholds: { Bronze: 3, Silver: 10, Gold: 20, Emerald: 50 },
      iconKey: 'earth',
      actionHint: 'Log usage, composting, or recycling in Inventory.',
    }),
    evaluateBadge({
      id: 'waste-reducer',
      title: 'Waste Reducer',
      categoryLabel: 'Landfill Weight Diverted',
      description: 'Total estimated food weight saved through timely cooking, safe donation, and composting.',
      currentValue: Number(totalDivertedKg.toFixed(2)),
      unitLabel: 'kg saved',
      thresholds: { Bronze: 1, Silver: 3, Gold: 10, Emerald: 25 },
      iconKey: 'scale',
      actionHint: 'Use ripening produce from Expiry Tracker.',
    }),
    evaluateBadge({
      id: 'compost-champion',
      title: 'Compost Champion',
      categoryLabel: 'Organic Scraps & Khamba',
      description: 'Raw fruit peels, vegetable trimmings, and greens diverted into household compost.',
      currentValue: compostedCount,
      unitLabel: 'compost logs',
      thresholds: { Bronze: 1, Silver: 4, Gold: 10, Emerald: 25 },
      iconKey: 'sprout',
      actionHint: 'Record composted kitchen peels in Inventory.',
    }),
    evaluateBadge({
      id: 'circular-recycler',
      title: 'Circular Recycler',
      categoryLabel: 'Packaging & Safe Disposal',
      description: 'Clean dry packaging recycled and expired perishables segregated safely.',
      currentValue: circularDisposalCount,
      unitLabel: 'disposals',
      thresholds: { Bronze: 1, Silver: 4, Gold: 10, Emerald: 25 },
      iconKey: 'recycle',
      actionHint: 'Mark packaging recycled or expired items safely disposed.',
    }),
    evaluateBadge({
      id: 'kitchen-streak',
      title: 'Consistent Kitchen Streak',
      categoryLabel: 'Consecutive Activity',
      description: 'Consecutive days actively tracking pantry items, recipes, or sustainability logs.',
      currentValue: bestStreakDays,
      unitLabel: 'day streak',
      thresholds: { Bronze: 2, Silver: 5, Gold: 14, Emerald: 30 },
      iconKey: 'flame',
      actionHint: 'Log an item or meal update daily.',
    }),
    evaluateBadge({
      id: 'mindful-planner',
      title: 'Mindful Kitchen Planner',
      categoryLabel: 'Zero-Waste Planning',
      description: 'Saved AI regional recipes and grocery trips moved cleanly into household inventory.',
      currentValue: plannerActionsCount,
      unitLabel: 'plans',
      thresholds: { Bronze: 2, Silver: 6, Gold: 15, Emerald: 30 },
      iconKey: 'chef',
      actionHint: 'Save recipes or move bought items to pantry.',
    }),
  ];

  const ecoXp =
    totalEcoActions * 25 +
    compostedCount * 20 +
    circularDisposalCount * 20 +
    plannerActionsCount * 15 +
    bestStreakDays * 20 +
    Math.round(totalDivertedKg * 10);

  let levelIdx = 0;
  for (let i = 0; i < LEVELS.length; i++) {
    if (ecoXp >= LEVELS[i].minXp) levelIdx = i;
  }
  const currentLvl = LEVELS[levelIdx];
  const nextLvl = LEVELS[levelIdx + 1] || null;
  const levelProgressPct = nextLvl
    ? Math.min(
        99,
        Math.round(((ecoXp - currentLvl.minXp) / Math.max(1, nextLvl.minXp - currentLvl.minXp)) * 100)
      )
    : 100;
  const xpToNextLevel = nextLvl ? Math.max(0, nextLvl.minXp - ecoXp) : 0;

  const earnedBadgeCount = badges.filter((b) => b.currentTier !== 'Locked').length;
  const unlockedTierSlots = badges.reduce((sum, b) => sum + b.unlockedTiers.length, 0);
  const totalTierSlots = badges.length * TIER_ORDER.length;

  // Pick closest upcoming badge for personalized encouragement
  const upcoming = badges
    .filter((b) => b.nextTier !== null)
    .sort((a, b) => b.progressPct - a.progressPct)[0];

  const highlightMessage = upcoming
    ? `Next milestone: ${upcoming.title} (${upcoming.nextTier}) — ${upcoming.encouragement}`
    : 'Every Emerald milestone unlocked! Your household leads zero-waste living.';

  return {
    ecoXp,
    levelNumber: levelIdx + 1,
    levelTitle: currentLvl.title,
    levelProgressPct,
    xpToNextLevel,
    nextLevelTitle: nextLvl?.title || null,
    earnedBadgeCount,
    totalTierSlots,
    unlockedTierSlots,
    currentStreakDays,
    bestStreakDays,
    totalDivertedKg: Number(totalDivertedKg.toFixed(2)),
    totalSavedInr: Math.round(totalSavedInr),
    totalEcoActions,
    recycledCount,
    compostedCount,
    badges,
    highlightMessage,
  };
}
