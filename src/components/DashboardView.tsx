import React, { useMemo } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Camera,
  CheckCircle2,
  ChefHat,
  MessageSquare,
  Plus,
  ShoppingCart,
  TrendingUp,
} from 'lucide-react';
import { useSprout } from '../context/SproutContext';
import {
  computeExpiryStatus,
  formatCreatedAt,
  isSafeForRecipe,
} from '../types/sprout';
import { TOMATO_RICE_IMAGE, ALOO_PALAK_IMAGE } from '../data/indianSeedData';

export const DashboardView: React.FC = () => {
  const {
    household,
    inventory,
    shopping,
    activities,
    savedRecipes,
    setRoute,
    consumeOrDisposeItem,
    myRole,
  } = useSprout();

  const canEdit = myRole === 'owner' || myRole === 'editor';

  const activeItems = useMemo(
    () => inventory.filter((i) => i.status === 'active'),
    [inventory]
  );

  const annotatedItems = useMemo(() => {
    return activeItems
      .map((item) => ({
        item,
        expiry: computeExpiryStatus(item),
      }))
      .sort((a, b) => (a.expiry.daysLeft ?? 999) - (b.expiry.daysLeft ?? 999));
  }, [activeItems]);

  const expiringSoon = useMemo(
    () =>
      annotatedItems.filter(
        (x) =>
          x.expiry.status === 'Use soon' ||
          x.expiry.status === 'Approaching best-before date'
      ),
    [annotatedItems]
  );

  const needsAttention = useMemo(
    () =>
      annotatedItems.filter(
        (x) =>
          x.expiry.status === 'Date reached – inspect label and product guidance' ||
          x.expiry.status === 'Past use-by/expiry date'
      ),
    [annotatedItems]
  );

  const useTheseFirst = useMemo(
    () =>
      annotatedItems
        .filter((x) => x.expiry.status !== 'Fresh')
        .slice(0, 5),
    [annotatedItems]
  );

  const metrics = useMemo(() => {
    const savedInr = activities
      .filter((a) => a.action === 'consumed' || a.action === 'donated')
      .reduce((acc, a) => acc + (a.estimatedSavedInr || 0), 0);
    const savedKg = activities
      .filter((a) => a.action === 'consumed' || a.action === 'donated' || a.action === 'composted')
      .reduce((acc, a) => acc + (a.estimatedWeightKg || 0), 0);
    const avoidedCount = activities.filter(
      (a) => a.action === 'consumed' || a.action === 'donated' || a.action === 'composted'
    ).length;
    const wastedCount = activities.filter((a) => a.action === 'discarded').length;
    const score = avoidedCount + wastedCount > 0
      ? Math.round((avoidedCount / (avoidedCount + wastedCount)) * 100)
      : 100;

    return {
      savedInr,
      savedKg: Number(savedKg.toFixed(2)),
      score,
    };
  }, [activities]);

  // Dynamic smart food usage suggestion based on safe active items
  const smartSuggestions = useMemo(() => {
    const safeNames = activeItems.filter((i) => isSafeForRecipe(i)).map((i) => i.name.toLowerCase());
    const out: string[] = [];
    if (safeNames.some((n) => n.includes('tomato')) && safeNames.some((n) => n.includes('rice'))) {
      out.push('Cook South Indian Tomato Rice (Thakkali Sadam) using your ripening tomatoes and stored rice.');
    }
    if (safeNames.some((n) => n.includes('spinach') || n.includes('palak')) && safeNames.some((n) => n.includes('potato') || n.includes('aloo'))) {
      out.push('Pair Fresh Spinach and Potatoes into Homestyle Aloo Palak before leafy greens wilt.');
    }
    if (safeNames.some((n) => n.includes('curd') || n.includes('dahi'))) {
      out.push('Whisk today’s Homestyle Curd with chopped coriander for raita or spiced buttermilk (chaas).');
    }
    if (safeNames.some((n) => n.includes('banana'))) {
      out.push('Blend ripening bananas into whole-wheat banana pancakes or a quick milkshake.');
    }
    if (out.length === 0) {
      out.push('Add your current fridge and pantry items to unlock tailored Indian meal ideas.');
    }
    return out;
  }, [activeItems]);

  const todaysRecipe = useMemo(() => {
    if (savedRecipes.length > 0) return savedRecipes[0];
    return {
      title: 'South Indian Tomato Rice & Coriander Raita',
      cuisine: 'South Indian',
      prepTimeMinutes: 25,
      difficulty: 'Easy' as const,
      imageUrl: TOMATO_RICE_IMAGE,
      usesExpiringItems: ['Tomatoes', 'Coriander Leaves'],
    };
  }, [savedRecipes]);

  const pendingShopping = useMemo(
    () => shopping.filter((s) => !s.purchased).slice(0, 5),
    [shopping]
  );

  // Weekly sustainability bar heights calculated from activity log
  const weeklyBars = useMemo(() => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const totals = new Array(7).fill(0);
    activities.forEach((act, idx) => {
      if (act.action === 'consumed' || act.action === 'composted' || act.action === 'donated') {
        totals[idx % 7] += act.estimatedWeightKg || 0.25;
      }
    });
    const maxVal = Math.max(1, ...totals);
    return days.map((label, i) => ({
      label,
      kg: Number(totals[i].toFixed(2)),
      pct: Math.round((totals[i] / maxVal) * 100),
    }));
  }, [activities]);

  return (
    <div className="space-y-6">
      {/* Page Header & Quick Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#3D6A51] mb-1">
            {household?.name || 'Kitchen Overview'} · {household?.size || 4} Members · {household?.dietaryPreference || 'Vegetarian'}
          </p>
          <h1 className="text-2xl font-bold text-[#16221B] tracking-tight">Kitchen Command Centre</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {canEdit && (
            <button
              type="button"
              onClick={() => setRoute('inventory')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1E4D35] text-white text-xs font-semibold hover:bg-[#163A28] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Food Item
            </button>
          )}
          <button
            type="button"
            onClick={() => setRoute('scanner')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#DCE4DC] text-[#16221B] text-xs font-semibold hover:bg-[#F3F6F3] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5 text-[#1E4D35]" />
            Scan Food / Receipt
          </button>
          <button
            type="button"
            onClick={() => setRoute('recipes')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#DCE4DC] text-[#16221B] text-xs font-semibold hover:bg-[#F3F6F3] transition-colors whitespace-nowrap cursor-pointer"
          >
            <ChefHat className="w-3.5 h-3.5 text-[#1E4D35]" />
            AI Recipe Studio
          </button>
          <button
            type="button"
            onClick={() => setRoute('assistant')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#DCE4DC] text-[#16221B] text-xs font-semibold hover:bg-[#F3F6F3] transition-colors whitespace-nowrap cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#1E4D35]" />
            Ask Sprout
          </button>
        </div>
      </div>

      {/* 5 Live Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <div className="bg-white border border-[#DCE4DC] rounded-xl p-4">
          <p className="text-xs font-medium text-[#54665B] mb-1">Active Food Items</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#16221B]">{activeItems.length}</p>
          <p className="text-xs text-[#54665B] mt-1">Across pantry &amp; fridge</p>
        </div>

        <button
          type="button"
          onClick={() => setRoute('expiry')}
          className="text-left bg-white border border-[#DCE4DC] rounded-xl p-4 hover:border-[#9EB4A4] transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-[#54665B] mb-1">Expiring Soon</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-amber-700">{expiringSoon.length}</p>
          <p className="text-xs text-amber-700 mt-1">Use within 1–5 days</p>
        </button>

        <button
          type="button"
          onClick={() => setRoute('expiry')}
          className="text-left bg-white border border-[#DCE4DC] rounded-xl p-4 hover:border-[#9EB4A4] transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-[#54665B] mb-1">Immediate Attention</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-red-700">{needsAttention.length}</p>
          <p className="text-xs text-red-700 mt-1">Inspect or dispose safely</p>
        </button>

        <div className="bg-white border border-[#DCE4DC] rounded-xl p-4">
          <p className="text-xs font-medium text-[#54665B] mb-1">Est. Money Saved</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#1E4D35]">₹{metrics.savedInr}</p>
          <p className="text-xs text-[#54665B] mt-1">From logged consumption</p>
        </div>

        <div className="col-span-2 md:col-span-1 bg-white border border-[#DCE4DC] rounded-xl p-4">
          <p className="text-xs font-medium text-[#54665B] mb-1">Est. Food Saved</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#1E4D35]">{metrics.savedKg} kg</p>
          <p className="text-xs text-[#54665B] mt-1">Consumed &amp; composted</p>
        </div>
      </div>

      {/* Main Content Split: Use These First + Today's Recipe */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Use These First */}
        <section className="lg:col-span-7 bg-white border border-[#DCE4DC] rounded-xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-bold text-[#16221B]">Use These First</h2>
              <p className="text-xs text-[#54665B]">
                Prioritized by use-by and best-before dates with food-safety status
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRoute('expiry')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E4D35] hover:underline cursor-pointer whitespace-nowrap"
            >
              <span>View Expiry Tracker</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {useTheseFirst.length === 0 ? (
            <div className="py-8 text-center text-sm text-[#54665B]">
              All active items are currently fresh. Keep checking labels regularly!
            </div>
          ) : (
            <div className="divide-y divide-[#EDF2ED]">
              {useTheseFirst.map(({ item, expiry }) => {
                const isPast = expiry.status === 'Past use-by/expiry date';
                const isInspect = expiry.status === 'Date reached – inspect label and product guidance';
                return (
                  <div key={item.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#16221B] truncate">{item.name}</span>
                        <span className="text-xs font-mono tabular-nums text-[#54665B]">
                          {item.quantity} {item.unit}
                        </span>
                      </div>
                      <p className="text-xs text-[#54665B] mt-0.5">
                        {item.storageLocation} ·{' '}
                        <span className={isPast ? 'text-red-700 font-semibold' : isInspect ? 'text-amber-800 font-semibold' : 'text-amber-700 font-medium'}>
                          {expiry.status}
                        </span>
                      </p>
                    </div>
                    {canEdit && (
                      <div className="flex items-center gap-2 shrink-0">
                        {!isPast ? (
                          <button
                            type="button"
                            onClick={() =>
                              consumeOrDisposeItem(item, 'consumed', item.quantity, 'Used promptly from Use These First')
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EEF4EF] text-[#1E4D35] text-xs font-semibold hover:bg-[#DFECE1] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Mark Used
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              consumeOrDisposeItem(item, 'discarded', item.quantity, 'Safely disposed past use-by date')
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <AlertCircle className="w-3.5 h-3.5" />
                            Safe Dispose
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Today's Recipe Recommendation */}
        <section className="lg:col-span-5 bg-white border border-[#DCE4DC] rounded-xl overflow-hidden flex flex-col">
          <div className="h-44 bg-[#E9F0EA] relative">
            <img
              src={todaysRecipe.imageUrl || ALOO_PALAK_IMAGE}
              alt={todaysRecipe.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-5 flex-1 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#3D6A51] mb-1">
                Today&apos;s Recipe Recommendation · {todaysRecipe.cuisine}
              </p>
              <h2 className="text-base font-bold text-[#16221B] mb-2">{todaysRecipe.title}</h2>
              <p className="text-xs text-[#54665B] mb-4">
                {todaysRecipe.prepTimeMinutes} mins · {todaysRecipe.difficulty}
                {todaysRecipe.usesExpiringItems?.length
                  ? ` · Prioritizes ${todaysRecipe.usesExpiringItems.slice(0, 2).join(', ')}`
                  : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRoute('recipes')}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E4D35] text-white text-xs font-semibold hover:bg-[#163A28] transition-colors cursor-pointer"
            >
              <span>Open in AI Recipe Studio</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      </div>

      {/* Bottom Grid: Smart Suggestions + Weekly Sustainability + Shopping Preview + Recent Activity */}
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-6">
        {/* Smart Suggestions */}
        <section className="bg-white border border-[#DCE4DC] rounded-xl p-5">
          <h2 className="text-sm font-bold text-[#16221B] mb-3">Smart Food Usage Suggestions</h2>
          <ul className="space-y-3">
            {smartSuggestions.map((tip, i) => (
              <li key={i} className="text-xs text-[#43564B] leading-relaxed pb-3 border-b border-[#EDF2ED] last:border-b-0 last:pb-0">
                {tip}
              </li>
            ))}
          </ul>
        </section>

        {/* Weekly Sustainability Progress */}
        <section className="bg-white border border-[#DCE4DC] rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-[#16221B]">Weekly Progress (Est.)</h2>
              <p className="text-xs text-[#54665B]">Score: {metrics.score}% waste avoided</p>
            </div>
            <button
              type="button"
              onClick={() => setRoute('sustainability')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E4D35] hover:underline cursor-pointer"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              Details
            </button>
          </div>
          <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
            {weeklyBars.map((b) => (
              <div key={b.label} className="flex flex-col items-center gap-1.5 h-full justify-end">
                <div className="w-full bg-[#EEF4EF] rounded-md h-20 flex items-end overflow-hidden">
                  <div
                    className="w-full bg-[#1E4D35] rounded-md transition-all"
                    style={{ height: `${Math.max(10, b.pct)}%` }}
                    title={`${b.kg} kg saved/composted`}
                  />
                </div>
                <span className="text-[11px] font-mono text-[#54665B]">{b.label}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Shopping List Preview & Recent Activity */}
        <section className="bg-white border border-[#DCE4DC] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-[#16221B]">Shopping List Preview</h2>
              <button
                type="button"
                onClick={() => setRoute('shopping')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E4D35] hover:underline cursor-pointer"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                Open List
              </button>
            </div>
            {pendingShopping.length === 0 ? (
              <p className="text-xs text-[#54665B] py-2">No pending items to buy right now.</p>
            ) : (
              <ul className="space-y-2 mb-4">
                {pendingShopping.map((s) => (
                  <li key={s.id} className="flex items-center justify-between text-xs text-[#16221B]">
                    <span className="truncate">{s.name}</span>
                    <span className="font-mono tabular-nums text-[#54665B] shrink-0 ml-2">
                      {s.quantity} {s.unit}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="pt-3 border-t border-[#EDF2ED]">
            <p className="text-xs font-semibold text-[#16221B] mb-2">Recent Kitchen Activity</p>
            {activities.slice(0, 3).map((a) => (
              <div key={a.id} className="flex items-center justify-between text-xs text-[#54665B] py-1">
                <span className="truncate">
                  {a.actorName.split(' ')[0]} {a.action} {a.itemName}
                </span>
                <span className="font-mono text-[11px] shrink-0 ml-2">{formatCreatedAt(a.createdAt)}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
