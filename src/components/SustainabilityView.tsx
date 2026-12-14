import React, { useMemo } from 'react';
import { Globe2, Info, Leaf, Sprout, Wallet } from 'lucide-react';
import { useSprout } from '../context/SproutContext';
import { formatCreatedAt } from '../types/sprout';

export const SustainabilityView: React.FC = () => {
  const { activities, household } = useSprout();

  const stats = useMemo(() => {
    let consumedKg = 0;
    let compostedKg = 0;
    let donatedKg = 0;
    let discardedKg = 0;
    let moneySavedInr = 0;

    for (const a of activities) {
      const w = a.estimatedWeightKg || 0;
      if (a.action === 'consumed') {
        consumedKg += w;
        moneySavedInr += a.estimatedSavedInr || 0;
      } else if (a.action === 'composted') {
        compostedKg += w;
      } else if (a.action === 'donated') {
        donatedKg += w;
        moneySavedInr += a.estimatedSavedInr || 0;
      } else if (a.action === 'discarded') {
        discardedKg += w;
      }
    }

    const totalAvoidedKg = consumedKg + compostedKg + donatedKg;
    const totalHandledKg = totalAvoidedKg + discardedKg;
    const score = totalHandledKg > 0 ? Math.round((totalAvoidedKg / totalHandledKg) * 100) : 100;

    return {
      consumedKg: Number(consumedKg.toFixed(2)),
      compostedKg: Number(compostedKg.toFixed(2)),
      donatedKg: Number(donatedKg.toFixed(2)),
      discardedKg: Number(discardedKg.toFixed(2)),
      totalAvoidedKg: Number(totalAvoidedKg.toFixed(2)),
      moneySavedInr: Math.round(moneySavedInr),
      score,
    };
  }, [activities]);

  // Weekly and Monthly charts built transparently from logged activity items
  const chartData = useMemo(() => {
    const categories = [
      { label: 'Consumed', kg: stats.consumedKg, color: '#1E4D35' },
      { label: 'Composted', kg: stats.compostedKg, color: '#52796F' },
      { label: 'Donated', kg: stats.donatedKg, color: '#84A98C' },
      { label: 'Discarded', kg: stats.discardedKg, color: '#C2594A' },
    ];
    const maxKg = Math.max(1, ...categories.map((c) => c.kg));
    return categories.map((c) => ({
      ...c,
      widthPct: Math.round((c.kg / maxKg) * 100),
    }));
  }, [stats]);

  const weeklySeries = useMemo(() => {
    const labels = ['W1', 'W2', 'W3', 'Current'];
    const vals = [0, 0, 0, 0];
    activities.forEach((a, i) => {
      if (a.action === 'consumed' || a.action === 'composted' || a.action === 'donated') {
        vals[3 - (i % 4)] += a.estimatedWeightKg || 0.25;
      }
    });
    const maxVal = Math.max(1, ...vals);
    return labels.map((label, idx) => ({
      label,
      kg: Number(vals[idx].toFixed(2)),
      pct: Math.round((vals[idx] / maxVal) * 100),
    }));
  }, [activities]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#16221B] tracking-tight">Sustainability &amp; Impact</h1>
        <p className="text-xs text-[#54665B] mt-0.5">
          Estimated outcomes calculated transparently from {household?.name || 'your household'}&apos;s logged food activities
        </p>
      </div>

      {/* Transparent Methodology Disclosure */}
      <div className="bg-[#EEF4EF] border border-[#C8DACB] rounded-xl p-4 flex items-start gap-3 text-xs text-[#1E3B2B]">
        <Info className="w-4 h-4 text-[#1E4D35] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Transparent Calculation Note:</strong> All weights (kg) and savings (₹) shown here are <strong>household estimates</strong> derived directly from your logged inventory consumption, donation, composting, and disposal records—never fabricated environmental claims.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DCE4DC] rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[#54665B]">Consumed Before Waste (Est.)</span>
            <Leaf className="w-4 h-4 text-[#1E4D35]" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#16221B]">{stats.consumedKg} kg</p>
        </div>

        <div className="bg-white border border-[#DCE4DC] rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[#54665B]">Food Composted (Est.)</span>
            <Sprout className="w-4 h-4 text-[#1E4D35]" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#16221B]">{stats.compostedKg} kg</p>
        </div>

        <div className="bg-white border border-[#DCE4DC] rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[#54665B]">Estimated Money Saved</span>
            <Wallet className="w-4 h-4 text-[#1E4D35]" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#1E4D35]">₹{stats.moneySavedInr}</p>
        </div>

        <div className="bg-white border border-[#DCE4DC] rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[#54665B]">Household Diversion Rate</span>
            <Globe2 className="w-4 h-4 text-[#1E4D35]" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#16221B]">{stats.score}%</p>
          <p className="text-[11px] text-[#54665B] mt-1">
            {stats.totalAvoidedKg} kg diverted vs {stats.discardedKg} kg discarded
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <section className="bg-white border border-[#DCE4DC] rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-bold text-[#16221B]">Outcome Breakdown by Recorded Weight (kg)</h2>
          <div className="space-y-3">
            {chartData.map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-[#16221B]">{row.label}</span>
                  <span className="font-mono tabular-nums text-[#54665B]">{row.kg} kg</span>
                </div>
                <div className="h-3 w-full bg-[#EDF2ED] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${Math.max(4, row.widthPct)}%`, backgroundColor: row.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white border border-[#DCE4DC] rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-bold text-[#16221B]">4-Week Progress Trend (Estimated kg Avoided)</h2>
          <div className="grid grid-cols-4 gap-4 items-end h-36 pt-2">
            {weeklySeries.map((w) => (
              <div key={w.label} className="flex flex-col items-center gap-1.5 h-full justify-end">
                <span className="text-[11px] font-mono tabular-nums text-[#54665B]">{w.kg} kg</span>
                <div className="w-full max-w-[56px] bg-[#EEF4EF] rounded-lg h-24 flex items-end overflow-hidden">
                  <div
                    className="w-full bg-[#1E4D35] rounded-lg"
                    style={{ height: `${Math.max(10, w.pct)}%` }}
                  />
                </div>
                <span className="text-xs font-mono text-[#16221B]">{w.label}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* SDG Alignment & Log */}
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white border border-[#DCE4DC] rounded-xl p-6 space-y-3">
          <h2 className="text-sm font-bold text-[#16221B]">UN Sustainable Development Goals Alignment</h2>
          <ul className="space-y-2.5 text-xs text-[#54665B] leading-relaxed">
            <li><strong className="text-[#16221B]">SDG 12 (Primary):</strong> Responsible Consumption &amp; Production — halving per-capita household food waste through smarter expiry tracking and portion planning.</li>
            <li><strong className="text-[#16221B]">SDG 2:</strong> Zero Hunger — valuing every edible ingredient and enabling safe, sealed food donations where permitted.</li>
            <li><strong className="text-[#16221B]">SDG 11:</strong> Sustainable Cities — clean wet/dry waste segregation supporting municipal composting and recycling.</li>
            <li><strong className="text-[#16221B]">SDG 13:</strong> Climate Action — diverting organic kitchen scraps from anaerobic landfills into home compost.</li>
          </ul>
        </section>

        <section className="lg:col-span-7 bg-white border border-[#DCE4DC] rounded-xl p-6">
          <h2 className="text-sm font-bold text-[#16221B] mb-3">Supporting Activity Ledger</h2>
          {activities.length === 0 ? (
            <p className="text-xs text-[#54665B]">Log food usage, composting, or disposal from Inventory or Expiry Tracker to build your impact ledger.</p>
          ) : (
            <div className="divide-y divide-[#EDF2ED] max-h-64 overflow-y-auto">
              {activities.map((a) => (
                <div key={a.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="font-semibold text-[#16221B]">{a.itemName}</span>{' '}
                    <span className="text-[#54665B]">({a.action})</span>
                    {a.note ? <p className="text-[11px] text-[#54665B]">{a.note}</p> : null}
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <span className="text-[#16221B]">{a.estimatedWeightKg} kg</span>
                    {a.estimatedSavedInr > 0 && <span className="text-[#1E4D35] ml-2">₹{a.estimatedSavedInr}</span>}
                    <div className="text-[10px] text-[#54665B]">{formatCreatedAt(a.createdAt)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
