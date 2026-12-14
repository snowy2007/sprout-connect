import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightCircle,
  Check,
  History,
  Plus,
  ShoppingCart,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useSprout } from '../context/SproutContext';
import {
  FOOD_CATEGORIES,
  MEASUREMENT_UNITS,
  MeasurementUnit,
  STORAGE_LOCATIONS,
  ShoppingItem,
  addDaysIso,
  computeExpiryStatus,
} from '../types/sprout';
import { EmptyStateCard } from './uiHelpers';

interface AiShoppingSuggestion {
  name: string;
  category: string;
  quantity: number;
  unit: MeasurementUnit;
  estimatedPriceInr: number;
  reason: string;
  recommendationType?: 'replenish_regular' | 'complementary' | 'meal_match';
}

interface RegularPurchaseInsight {
  key: string;
  name: string;
  category: string;
  quantity: number;
  unit: MeasurementUnit;
  estimatedPriceInr: number;
  purchaseCount: number;
  usageCount: number;
  lastSeenDate: string;
  stockState: 'out_of_stock' | 'low_or_expiring' | 'in_stock';
  alreadyOnList: boolean;
}

function normalizeProductName(raw: string): string {
  return raw
    .replace(/\([^)]*\)/g, '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function extractIsoDate(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') {
    const iso = val.slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : '';
  }
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    const d = (val as { toDate: () => Date }).toDate();
    return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
  }
  return '';
}

export const ShoppingListView: React.FC = () => {
  const {
    shopping,
    inventory,
    activities,
    household,
    myRole,
    addShoppingItem,
    updateShoppingItem,
    deleteShoppingItem,
    moveShoppingItemToInventory,
    showToast,
  } = useSprout();

  const canEdit = myRole === 'owner' || myRole === 'editor';

  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>('Vegetables');
  const [quantity, setQuantity] = useState<number>(1);
  const [unit, setUnit] = useState<MeasurementUnit>('kg');
  const [estimatedPriceInr, setEstimatedPriceInr] = useState<number>(50);
  const [notes, setNotes] = useState('');

  const [historyFilter, setHistoryFilter] = useState<'restock' | 'all'>('restock');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSuggestions, setAiSuggestions] = useState<AiShoppingSuggestion[]>([]);
  const [dismissedNames, setDismissedNames] = useState<string[]>([]);

  const [movingItem, setMovingItem] = useState<ShoppingItem | null>(null);
  const [moveBestBefore, setMoveBestBefore] = useState(addDaysIso(7));
  const [moveUseBy, setMoveUseBy] = useState('');
  const [moveStorage, setMoveStorage] = useState('Refrigerator');

  const activeInventory = useMemo(
    () => inventory.filter((i) => i.status === 'active'),
    [inventory]
  );

  // Build real purchase & usage insights from inventory, shopping history, and activities
  const regularPurchases = useMemo<RegularPurchaseInsight[]>(() => {
    const map = new Map<
      string,
      {
        name: string;
        category: string;
        quantity: number;
        unit: MeasurementUnit;
        estimatedPriceInr: number;
        purchaseCount: number;
        usageCount: number;
        lastSeenDate: string;
        seenInventoryIds: Set<string>;
      }
    >();

    const upsert = (
      rawName: string,
      opts: {
        category?: string;
        quantity?: number;
        unit?: MeasurementUnit;
        price?: number;
        date?: string;
        isPurchase?: boolean;
        isUsage?: boolean;
        inventoryId?: string;
      }
    ) => {
      const key = normalizeProductName(rawName);
      if (!key || key.includes('peel') || key.includes('leftover')) return;
      const existing = map.get(key) || {
        name: rawName.replace(/\([^)]*\)/g, '').trim() || rawName.trim(),
        category: opts.category || 'Other food items',
        quantity: opts.quantity || 1,
        unit: opts.unit || 'pieces',
        estimatedPriceInr: opts.price || 40,
        purchaseCount: 0,
        usageCount: 0,
        lastSeenDate: '',
        seenInventoryIds: new Set<string>(),
      };

      if (opts.inventoryId) {
        if (existing.seenInventoryIds.has(opts.inventoryId)) {
          if (opts.isUsage) existing.usageCount += 1;
          if (opts.date && opts.date > existing.lastSeenDate) existing.lastSeenDate = opts.date;
          map.set(key, existing);
          return;
        }
        existing.seenInventoryIds.add(opts.inventoryId);
      }

      if (opts.isPurchase) existing.purchaseCount += 1;
      if (opts.isUsage) existing.usageCount += 1;
      if (opts.category && FOOD_CATEGORIES.includes(opts.category as (typeof FOOD_CATEGORIES)[number])) {
        existing.category = opts.category;
      }
      if (opts.quantity && opts.quantity > 0) existing.quantity = opts.quantity;
      if (opts.unit && MEASUREMENT_UNITS.includes(opts.unit)) existing.unit = opts.unit;
      if (opts.price && opts.price > 0) existing.estimatedPriceInr = Math.round(opts.price);
      if (opts.date && opts.date > existing.lastSeenDate) existing.lastSeenDate = opts.date;

      map.set(key, existing);
    };

    for (const item of inventory) {
      upsert(item.name, {
        category: item.category,
        quantity: item.quantity,
        unit: item.unit,
        price: item.priceInr,
        date: item.purchaseDate || extractIsoDate(item.createdAt),
        isPurchase: true,
        inventoryId: item.id,
      });
    }

    for (const s of shopping) {
      if (s.purchased || s.addedToInventory) {
        upsert(s.name, {
          category: s.category,
          quantity: s.quantity,
          unit: s.unit,
          price: s.estimatedPriceInr,
          date: extractIsoDate(s.updatedAt) || extractIsoDate(s.createdAt),
          isPurchase: true,
        });
      }
    }

    for (const act of activities) {
      if (act.action === 'added') {
        upsert(act.itemName, {
          quantity: act.quantityDelta,
          unit: MEASUREMENT_UNITS.includes(act.unit as MeasurementUnit) ? (act.unit as MeasurementUnit) : 'pieces',
          date: extractIsoDate(act.createdAt),
          isPurchase: true,
          inventoryId: act.itemId,
        });
      } else if (act.action === 'consumed' || act.action === 'donated') {
        upsert(act.itemName, {
          quantity: act.quantityDelta,
          unit: MEASUREMENT_UNITS.includes(act.unit as MeasurementUnit) ? (act.unit as MeasurementUnit) : 'pieces',
          price: act.estimatedSavedInr,
          date: extractIsoDate(act.createdAt),
          isUsage: true,
        });
      }
    }

    const pendingKeys = new Set(
      shopping.filter((s) => !s.purchased).map((s) => normalizeProductName(s.name))
    );

    const out: RegularPurchaseInsight[] = [];
    for (const [key, entry] of map.entries()) {
      const matchingActive = activeInventory.filter((inv) => {
        const invKey = normalizeProductName(inv.name);
        return invKey === key || invKey.includes(key) || key.includes(invKey);
      });

      let stockState: RegularPurchaseInsight['stockState'] = 'out_of_stock';
      if (matchingActive.length > 0) {
        const hasHealthyStock = matchingActive.some((inv) => {
          const exp = computeExpiryStatus(inv).status;
          const isUrgent =
            exp === 'Use soon' ||
            exp === 'Past use-by/expiry date' ||
            exp === 'Date reached – inspect label and product guidance';
          const isLow = inv.quantity <= 0.5 && (inv.unit === 'kg' || inv.unit === 'litre');
          return !isUrgent && !isLow;
        });
        stockState = hasHealthyStock ? 'in_stock' : 'low_or_expiring';
      }

      out.push({
        key,
        name: entry.name,
        category: entry.category,
        quantity: entry.quantity,
        unit: entry.unit,
        estimatedPriceInr: entry.estimatedPriceInr,
        purchaseCount: entry.purchaseCount,
        usageCount: entry.usageCount,
        lastSeenDate: entry.lastSeenDate,
        stockState,
        alreadyOnList: pendingKeys.has(key),
      });
    }

    const stateRank: Record<RegularPurchaseInsight['stockState'], number> = {
      out_of_stock: 0,
      low_or_expiring: 1,
      in_stock: 2,
    };

    return out.sort((a, b) => {
      if (stateRank[a.stockState] !== stateRank[b.stockState]) {
        return stateRank[a.stockState] - stateRank[b.stockState];
      }
      const scoreA = a.purchaseCount * 2 + a.usageCount;
      const scoreB = b.purchaseCount * 2 + b.usageCount;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return b.lastSeenDate.localeCompare(a.lastSeenDate);
    });
  }, [inventory, shopping, activities, activeInventory]);

  const visibleRegularPurchases = useMemo(() => {
    if (historyFilter === 'restock') {
      return regularPurchases
        .filter((r) => r.stockState !== 'in_stock')
        .slice(0, 6);
    }
    return regularPurchases.slice(0, 9);
  }, [regularPurchases, historyFilter]);

  // Check if typed name already exists in active inventory
  const duplicateWarning = useMemo(() => {
    const q = name.trim().toLowerCase();
    if (q.length < 2) return null;
    const match = activeInventory.find((i) => i.name.toLowerCase().includes(q) || q.includes(i.name.toLowerCase()));
    if (!match) return null;
    return `You already have ${match.quantity} ${match.unit} of "${match.name}" in ${match.storageLocation}.`;
  }, [name, activeInventory]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await addShoppingItem({
      name: name.trim(),
      category,
      quantity: Math.max(0.1, quantity),
      unit,
      estimatedPriceInr: Math.max(0, estimatedPriceInr),
      notes: notes.trim(),
    });
    setName('');
    setNotes('');
  };

  const handleGenerateSuggestions = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/smart-shopping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inventory: activeInventory.map((i) => ({
            name: i.name,
            quantity: i.quantity,
            unit: i.unit,
            expiryStatus: computeExpiryStatus(i).status,
          })),
          currentShopping: shopping.map((s) => s.name),
          frequentPurchases: regularPurchases.slice(0, 20).map((r) => ({
            name: r.name,
            category: r.category,
            purchaseCount: r.purchaseCount,
            usageCount: r.usageCount,
            stockState: r.stockState,
            lastSeenDate: r.lastSeenDate,
          })),
          dismissedNames,
          householdSize: household?.size || 4,
          dietaryPreference: household?.dietaryPreference || 'Vegetarian',
          regionalCuisines: household?.regionalCuisines || ['North Indian', 'South Indian'],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not generate suggestions.');

      const pendingSet = new Set(shopping.map((s) => normalizeProductName(s.name)));
      const dismissedSet = new Set(dismissedNames.map((d) => normalizeProductName(d)));
      const incoming: AiShoppingSuggestion[] = (data.suggestions || []).filter((s: AiShoppingSuggestion) => {
        const key = normalizeProductName(s.name || '');
        return Boolean(key) && !pendingSet.has(key) && !dismissedSet.has(key);
      });

      setAiSuggestions(incoming);
      showToast(
        incoming.length > 0
          ? 'Personalized shopping suggestions ready!'
          : 'Your list and pantry already cover these staples.',
        'success'
      );
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to load AI suggestions.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleConfirmMove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!movingItem) return;
    await moveShoppingItemToInventory(movingItem, moveBestBefore, moveUseBy, moveStorage);
    setMovingItem(null);
  };

  const totalEstimated = useMemo(
    () => shopping.filter((s) => !s.purchased).reduce((acc, s) => acc + (s.estimatedPriceInr || 0), 0),
    [shopping]
  );

  const stockLabel = (state: RegularPurchaseInsight['stockState']) => {
    if (state === 'out_of_stock') return 'Out of pantry';
    if (state === 'low_or_expiring') return 'Low / use soon';
    return 'In pantry';
  };

  const stockColor = (state: RegularPurchaseInsight['stockState']) => {
    if (state === 'out_of_stock') return 'text-red-700';
    if (state === 'low_or_expiring') return 'text-amber-700';
    return 'text-[#1E4D35]';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#16221B] tracking-tight">Smart Shopping List</h1>
          <p className="text-xs text-[#54665B] mt-0.5 font-mono tabular-nums">
            Inventory-checked grocery list · Regular history insights · Est. pending total: ₹{totalEstimated}
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            disabled={aiLoading}
            onClick={handleGenerateSuggestions}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1E4D35] text-white text-xs font-semibold hover:bg-[#163A28] disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{aiLoading ? 'Analyzing History & Pantry...' : 'AI Smart Suggestions'}</span>
          </button>
        )}
      </div>

      {/* Add Item Form */}
      {canEdit && (
        <form onSubmit={handleAdd} className="bg-white border border-[#DCE4DC] rounded-xl p-5 space-y-3">
          <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-[#16221B] mb-1">Item Name *</label>
              <input
                type="text"
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Fresh Paneer or Curry Leaves"
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] focus:outline-none focus:border-[#1E4D35]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#16221B] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-2.5 py-2 text-sm rounded-lg border border-[#DCE4DC] bg-white"
              >
                {FOOD_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <label className="block text-xs font-semibold text-[#16221B] mb-1">Qty</label>
                <input
                  type="number"
                  step="0.1"
                  min={0.1}
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="w-full px-2.5 py-2 text-sm rounded-lg border border-[#DCE4DC] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#16221B] mb-1">Unit</label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as MeasurementUnit)}
                  className="w-full px-2 py-2 text-sm rounded-lg border border-[#DCE4DC] bg-white"
                >
                  {MEASUREMENT_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#16221B] mb-1">Est. ₹</label>
              <input
                type="number"
                min={0}
                value={estimatedPriceInr}
                onChange={(e) => setEstimatedPriceInr(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E4D35] text-white text-xs font-semibold hover:bg-[#163A28] cursor-pointer h-[38px]"
            >
              <Plus className="w-4 h-4" />
              Add Item
            </button>
          </div>

          {duplicateWarning && (
            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 flex items-center gap-2 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              <span>Duplicate check: {duplicateWarning}</span>
            </div>
          )}
        </form>
      )}

      {aiError && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{aiError}</div>
      )}

      {/* AI Smart Suggestions */}
      {aiSuggestions.length > 0 && (
        <section className="bg-white border border-[#DCE4DC] rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#16221B]">Personalized AI Recommendations</h2>
              <p className="text-xs text-[#54665B]">
                Tailored from your regular purchases, pantry stock levels, and dietary preferences
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setDismissedNames((prev) => [...prev, ...aiSuggestions.map((s) => s.name)]);
                setAiSuggestions([]);
              }}
              className="text-xs text-[#54665B] hover:text-[#16221B] cursor-pointer"
            >
              Dismiss All
            </button>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {aiSuggestions.map((s, idx) => (
              <div key={`${s.name}-${idx}`} className="p-4 rounded-xl border border-[#DCE4DC] bg-[#F9FAF7] flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-[#3D6A51]">
                        {s.recommendationType === 'replenish_regular'
                          ? 'Regular staple replenishment'
                          : s.recommendationType === 'meal_match'
                          ? 'Meal pairing'
                          : 'Complementary match'}
                      </p>
                      <h3 className="text-sm font-bold text-[#16221B] mt-0.5">{s.name}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDismissedNames((prev) => [...prev, s.name]);
                        setAiSuggestions((prev) => prev.filter((_, i) => i !== idx));
                      }}
                      aria-label={`Dismiss ${s.name}`}
                      className="p-1 text-[#54665B] hover:text-[#16221B] cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs font-mono tabular-nums text-[#54665B] mt-1">
                    {s.category} · {s.quantity} {s.unit} · Est. ₹{s.estimatedPriceInr}
                  </p>
                  <p className="text-xs text-[#43564B] mt-1.5 leading-relaxed">{s.reason}</p>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      void addShoppingItem({
                        name: s.name,
                        category: FOOD_CATEGORIES.includes(s.category as (typeof FOOD_CATEGORIES)[number]) ? s.category : 'Other food items',
                        quantity: s.quantity || 1,
                        unit: MEASUREMENT_UNITS.includes(s.unit) ? s.unit : 'packets',
                        estimatedPriceInr: s.estimatedPriceInr || 40,
                        notes: s.reason,
                      });
                      setDismissedNames((prev) => [...prev, s.name]);
                      setAiSuggestions((prev) => prev.filter((_, i) => i !== idx));
                    }}
                    className="w-full py-2 rounded-lg bg-[#EEF4EF] text-[#1E4D35] text-xs font-semibold hover:bg-[#DFECE1] transition-colors cursor-pointer"
                  >
                    + Add to Shopping List
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Personalized Regular Purchases & Pantry Staples */}
      <section className="bg-white border border-[#DCE4DC] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <History className="w-4 h-4 text-[#1E4D35] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-[#16221B]">Your Regular Purchases</h2>
              <p className="text-xs text-[#54665B]">
                Identified from your past pantry additions, completed shopping trips, and kitchen usage logs
              </p>
            </div>
          </div>

          <div className="inline-flex items-center p-1 bg-[#EDF2ED] rounded-lg w-fit">
            <button
              type="button"
              onClick={() => setHistoryFilter('restock')}
              className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                historyFilter === 'restock' ? 'bg-white text-[#16221B] shadow-xs' : 'text-[#54665B]'
              }`}
            >
              Low / Needs Restock
            </button>
            <button
              type="button"
              onClick={() => setHistoryFilter('all')}
              className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                historyFilter === 'all' ? 'bg-white text-[#16221B] shadow-xs' : 'text-[#54665B]'
              }`}
            >
              All Regular Staples ({regularPurchases.length})
            </button>
          </div>
        </div>

        {visibleRegularPurchases.length === 0 ? (
          <p className="text-xs text-[#54665B] py-2">
            {regularPurchases.length === 0
              ? 'No regular purchase history recorded yet. As you add groceries, move shopping items to your pantry, or log usage, frequent staples will appear here.'
              : 'All your regular staples are currently well-stocked in your pantry.'}
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {visibleRegularPurchases.map((item) => (
              <div
                key={item.key}
                className="p-3.5 rounded-xl border border-[#E2E8E2] bg-[#F9FAF7] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#16221B] truncate">{item.name}</p>
                  <p className="text-xs text-[#54665B] mt-0.5 font-mono tabular-nums">
                    {item.quantity} {item.unit} · Est. ₹{item.estimatedPriceInr}
                  </p>
                  <p className="text-[11px] text-[#54665B] mt-0.5">
                    Logged <span className="font-mono tabular-nums">{item.purchaseCount + item.usageCount}x</span>
                    {' · '}
                    <span className={`font-semibold ${stockColor(item.stockState)}`}>
                      {stockLabel(item.stockState)}
                    </span>
                  </p>
                </div>

                {canEdit && (
                  <button
                    type="button"
                    disabled={item.alreadyOnList}
                    onClick={() =>
                      addShoppingItem({
                        name: item.name,
                        category: item.category,
                        quantity: item.quantity,
                        unit: item.unit,
                        estimatedPriceInr: item.estimatedPriceInr,
                        notes: `Regular purchase (${item.purchaseCount + item.usageCount}x logged)`,
                      })
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 whitespace-nowrap ${
                      item.alreadyOnList
                        ? 'bg-[#EDF2ED] text-[#54665B] cursor-default'
                        : 'bg-[#EEF4EF] text-[#1E4D35] hover:bg-[#DFECE1] cursor-pointer'
                    }`}
                  >
                    {item.alreadyOnList ? 'On List' : '+ Re-add'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Shopping Items List */}
      {shopping.length === 0 ? (
        <EmptyStateCard
          icon={<ShoppingCart className="w-5 h-5" />}
          title="Your shopping list is clear"
          description="Add items manually, re-add regular staples above, or use AI Smart Suggestions to spot missing ingredients without over-buying."
        />
      ) : (
        <div className="bg-white border border-[#DCE4DC] rounded-xl divide-y divide-[#EDF2ED]">
          {shopping.map((item) => (
            <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => updateShoppingItem(item.id, { purchased: !item.purchased })}
                  aria-label={`Mark ${item.name} as ${item.purchased ? 'unpurchased' : 'purchased'}`}
                  className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer ${
                    item.purchased
                      ? 'bg-[#1E4D35] border-[#1E4D35] text-white'
                      : 'border-[#C8D4C8] bg-white'
                  }`}
                >
                  {item.purchased && <Check className="w-3.5 h-3.5" />}
                </button>
                <div>
                  <p className={`text-sm font-semibold ${item.purchased ? 'line-through text-[#54665B]' : 'text-[#16221B]'}`}>
                    {item.name}
                  </p>
                  <p className="text-xs text-[#54665B] mt-0.5">
                    {item.category} · <span className="font-mono tabular-nums">{item.quantity} {item.unit}</span> · Est. ₹{item.estimatedPriceInr}
                    {item.notes ? ` · ${item.notes}` : ''}
                  </p>
                </div>
              </div>

              {canEdit && (
                <div className="flex items-center gap-2 shrink-0 pl-8 sm:pl-0">
                  {!item.addedToInventory ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMovingItem(item);
                        setMoveBestBefore(addDaysIso(7));
                        setMoveUseBy('');
                        setMoveStorage(item.category === 'Dairy products' || item.category === 'Vegetables' ? 'Refrigerator' : 'Pantry');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EEF4EF] text-[#1E4D35] text-xs font-semibold hover:bg-[#DFECE1] cursor-pointer whitespace-nowrap"
                    >
                      <ArrowRightCircle className="w-3.5 h-3.5" />
                      Move to Inventory
                    </button>
                  ) : (
                    <span className="text-xs font-medium text-[#3D6A51]">Added to Pantry</span>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteShoppingItem(item.id)}
                    aria-label={`Remove ${item.name}`}
                    className="p-1.5 rounded-lg text-[#54665B] hover:text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Move Purchased Item to Inventory Modal */}
      {movingItem && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#DCE4DC] rounded-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-[#16221B]">Move to Pantry · {movingItem.name}</h2>
              <button type="button" onClick={() => setMovingItem(null)} className="p-1 text-[#54665B] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmMove} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#16221B] mb-1">Storage Location</label>
                <select
                  value={moveStorage}
                  onChange={(e) => setMoveStorage(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] bg-white"
                >
                  {STORAGE_LOCATIONS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#16221B] mb-1">Printed Best-Before Date</label>
                <input
                  type="date"
                  value={moveBestBefore}
                  onChange={(e) => setMoveBestBefore(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#DCE4DC]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#16221B] mb-1">Printed Use-By Date (for perishables)</label>
                <input
                  type="date"
                  value={moveUseBy}
                  onChange={(e) => setMoveUseBy(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#DCE4DC]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setMovingItem(null)}
                  className="px-4 py-2 rounded-lg border border-[#DCE4DC] text-xs font-semibold text-[#54665B] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#1E4D35] text-white text-xs font-semibold hover:bg-[#163A28] cursor-pointer"
                >
                  Save to Inventory
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
