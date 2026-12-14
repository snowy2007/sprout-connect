export type MeasurementUnit = 'kg' | 'g' | 'litre' | 'ml' | 'pieces' | 'packets';

export type ItemCondition = 'Fresh' | 'Opened' | 'Ripening' | 'Inspect Label' | 'Spoiled';

export type InventoryLifecycleStatus =
  | 'active'
  | 'consumed'
  | 'donated'
  | 'composted'
  | 'recycled'
  | 'discarded';

export type DietaryPreference =
  | 'Vegetarian'
  | 'Eggetarian'
  | 'Non-Vegetarian'
  | 'Vegan'
  | 'Jain';

export type HouseholdRole = 'owner' | 'editor' | 'viewer';

export type ExpiryStatus =
  | 'Fresh'
  | 'Use soon'
  | 'Approaching best-before date'
  | 'Date reached – inspect label and product guidance'
  | 'Past use-by/expiry date';

export const FOOD_CATEGORIES = [
  'Vegetables',
  'Fruits',
  'Grains and rice',
  'Pulses and dals',
  'Dairy products',
  'Snacks and namkeen',
  'Masalas and spices',
  'Cooking oils',
  'Bakery products',
  'Packaged foods',
  'Frozen foods',
  'Pickles and sauces',
  'Other food items',
] as const;

export const MEASUREMENT_UNITS: MeasurementUnit[] = [
  'kg',
  'g',
  'litre',
  'ml',
  'pieces',
  'packets',
];

export const STORAGE_LOCATIONS = [
  'Refrigerator',
  'Freezer',
  'Pantry',
  'Countertop',
  'Spice Rack',
] as const;

export const REGIONAL_CUISINES = [
  'North Indian',
  'South Indian',
  'Karnataka',
  'Tamil',
  'Kerala',
  'Andhra',
  'Bengali',
  'Gujarati',
  'Maharashtrian',
  'Rajasthani',
] as const;

export const LANGUAGES = [
  'English',
  'Hindi',
  'Kannada',
  'Tamil',
  'Telugu',
  'Malayalam',
  'Marathi',
  'Gujarati',
  'Bengali',
] as const;

export const FIELD_LIMITS = {
  NAME_MAX: 100,
  CATEGORY_MAX: 50,
  NOTES_MAX: 400,
  HOUSEHOLD_NAME_MAX: 80,
  DISPLAY_NAME_MAX: 80,
  RECIPE_TITLE_MAX: 140,
  CHAT_MAX: 8000,
  FEEDBACK_SUBJECT_MAX: 120,
  FEEDBACK_MSG_MAX: 1000,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
};

export interface UserProfile {
  uid: string;
  displayName: string;
  photoUrl: string;
  activeHouseholdId: string;
  householdSize: number;
  dietaryPreference: DietaryPreference;
  regionalCuisines: string[];
  preferredLanguage: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  expiryRemindersEnabled: boolean;
  reminderLeadDays: number;
  allowAiInventoryContext: boolean;
  updatedAt: unknown;
}

export interface Household {
  id: string;
  name: string;
  ownerId: string;
  size: number;
  dietaryPreference: DietaryPreference;
  regionalCuisines: string[];
  preferredLanguage: string;
  inviteCode: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface HouseholdMember {
  id: string;
  uid: string;
  displayName: string;
  role: HouseholdRole;
  dietaryNote: string;
  inviteCodeUsed: string;
  joinedAt: unknown;
  updatedAt: unknown;
}

export interface InventoryItem {
  id: string;
  householdId: string;
  name: string;
  category: string;
  quantity: number;
  weight: number;
  unit: MeasurementUnit;
  purchaseDate: string;
  bestBeforeDate: string;
  useByDate: string;
  condition: ItemCondition;
  storageLocation: string;
  priceInr: number;
  notes: string;
  status: InventoryLifecycleStatus;
  createdBy: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ShoppingItem {
  id: string;
  householdId: string;
  name: string;
  category: string;
  quantity: number;
  unit: MeasurementUnit;
  purchased: boolean;
  addedToInventory: boolean;
  estimatedPriceInr: number;
  notes: string;
  createdBy: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface RecipeSuggestion {
  id?: string;
  title: string;
  cuisine: string;
  mealType: string;
  dietType: string;
  prepTimeMinutes: number;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  usesExpiringItems?: string[];
  ingredients: string[];
  steps: string[];
  substitutions: string[];
  missingIngredients: string[];
  safetyNote: string;
  plannedDay?: string;
  imageUrl?: string;
}

export interface ActivityRecord {
  id: string;
  householdId: string;
  itemId: string;
  itemName: string;
  action: 'added' | 'consumed' | 'donated' | 'composted' | 'recycled' | 'discarded' | 'updated';
  quantityDelta: number;
  unit: string;
  estimatedWeightKg: number;
  estimatedSavedInr: number;
  actorUid: string;
  actorName: string;
  note: string;
  createdAt: unknown;
}

export interface HouseholdNotification {
  id: string;
  householdId: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'urgent';
  itemId: string;
  read: boolean;
  createdBy: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ChatMessage {
  id: string;
  householdId: string;
  role: 'user' | 'assistant';
  content: string;
  authorUid: string;
  createdAt: unknown;
}

export interface FoodCategoryRecord {
  id: string;
  name: string;
  defaultStorage: string;
  typicalShelfLifeDays: number;
  safetyNote: string;
  sortOrder: number;
  updatedAt: unknown;
}

export interface CuratedRecipeRecord {
  id: string;
  title: string;
  cuisine: string;
  mealType: string;
  dietType: 'Vegetarian' | 'Eggetarian' | 'Non-Vegetarian' | 'Vegan';
  prepTimeMinutes: number;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  ingredients: string[];
  steps: string[];
  published: boolean;
  updatedAt: unknown;
}

export interface WasteGuideRecord {
  id: string;
  section: 'composting' | 'reuse' | 'recycling' | 'safe_disposal';
  title: string;
  summary: string;
  steps: string[];
  safetyWarning: string;
  published: boolean;
  updatedAt: unknown;
}

export interface FeedbackEntry {
  id: string;
  userId: string;
  userName: string;
  category: 'bug' | 'feature' | 'content' | 'general';
  subject: string;
  message: string;
  status: 'open' | 'reviewed' | 'resolved';
  adminNote: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export type AppRoute =
  | 'dashboard'
  | 'inventory'
  | 'expiry'
  | 'recipes'
  | 'assistant'
  | 'scanner'
  | 'waste'
  | 'shopping'
  | 'family'
  | 'sustainability'
  | 'profile'
  | 'admin';

export function todayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function daysBetween(fromIso: string, toIso: string): number | null {
  if (!fromIso || !toIso) return null;
  const from = new Date(`${fromIso}T00:00:00`);
  const to = new Date(`${toIso}T00:00:00`);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return null;
  return Math.round((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

export function computeExpiryStatus(
  item: Pick<InventoryItem, 'useByDate' | 'bestBeforeDate' | 'condition'>,
  referenceDate: string = todayIsoDate()
): { status: ExpiryStatus; daysLeft: number | null; dateType: 'use-by' | 'best-before' | 'none' } {
  if (item.condition === 'Spoiled') {
    return { status: 'Past use-by/expiry date', daysLeft: -1, dateType: 'use-by' };
  }

  // Safety-critical Use-By / Expiry Date always takes precedence over Best-Before
  if (item.useByDate) {
    const diff = daysBetween(referenceDate, item.useByDate);
    if (diff !== null) {
      if (diff < 0) {
        return { status: 'Past use-by/expiry date', daysLeft: diff, dateType: 'use-by' };
      }
      if (diff <= 2) {
        return { status: 'Use soon', daysLeft: diff, dateType: 'use-by' };
      }
      if (!item.bestBeforeDate) {
        return { status: 'Fresh', daysLeft: diff, dateType: 'use-by' };
      }
    }
  }

  if (item.bestBeforeDate) {
    const diff = daysBetween(referenceDate, item.bestBeforeDate);
    if (diff !== null) {
      if (diff <= 0) {
        return {
          status: 'Date reached – inspect label and product guidance',
          daysLeft: diff,
          dateType: 'best-before',
        };
      }
      if (diff <= 2) {
        return { status: 'Use soon', daysLeft: diff, dateType: 'best-before' };
      }
      if (diff <= 5) {
        return { status: 'Approaching best-before date', daysLeft: diff, dateType: 'best-before' };
      }
      return { status: 'Fresh', daysLeft: diff, dateType: 'best-before' };
    }
  }

  return { status: 'Fresh', daysLeft: null, dateType: 'none' };
}

export function isSafeForRecipe(
  item: Pick<InventoryItem, 'useByDate' | 'condition' | 'status'>,
  referenceDate: string = todayIsoDate()
): boolean {
  if (item.status !== 'active') return false;
  if (item.condition === 'Spoiled') return false;
  if (item.useByDate) {
    const diff = daysBetween(referenceDate, item.useByDate);
    if (diff !== null && diff < 0) return false;
  }
  return true;
}

export function estimateItemWeightKg(quantity: number, weight: number, unit: MeasurementUnit): number {
  const baseWeight = weight > 0 ? weight : quantity;
  switch (unit) {
    case 'kg':
    case 'litre':
      return Math.max(0.05, Number((quantity * (weight > 0 ? weight : 1)).toFixed(2)));
    case 'g':
    case 'ml':
      return Math.max(0.02, Number(((baseWeight * (weight > 0 ? quantity : 1)) / 1000).toFixed(2)));
    case 'pieces':
      return Math.max(0.05, Number((quantity * 0.12).toFixed(2)));
    case 'packets':
      return Math.max(0.05, Number((quantity * 0.25).toFixed(2)));
    default:
      return 0.25;
  }
}

export function formatCreatedAt(val: unknown): string {
  if (!val) return 'Just now';
  if (typeof val === 'string') {
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? val : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  }
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  }
  return 'Recent';
}
