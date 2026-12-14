import React, { useMemo, useState } from 'react';
import { AlertTriangle, Leaf, Recycle, RefreshCw, ShieldCheck, Sprout } from 'lucide-react';
import { useSprout } from '../context/SproutContext';
import { WASTE_JARS_IMAGE } from '../data/indianSeedData';
import { WasteGuideRecord } from '../types/sprout';

const SECTIONS: Array<{ id: 'all' | WasteGuideRecord['section']; label: string }> = [
  { id: 'all', label: 'All Guides' },
  { id: 'composting', label: 'Composting' },
  { id: 'reuse', label: 'Reuse & Upcycling' },
  { id: 'recycling', label: 'Recycling' },
  { id: 'safe_disposal', label: 'Safe Disposal' },
];

export const WasteCentreView: React.FC = () => {
  const { wasteGuides } = useSprout();
  const [sectionFilter, setSectionFilter] = useState<'all' | WasteGuideRecord['section']>('all');

  const visibleGuides = useMemo(() => {
    if (sectionFilter === 'all') return wasteGuides;
    return wasteGuides.filter((g) => g.section === sectionFilter);
  }, [wasteGuides, sectionFilter]);

  const sectionIcon = (sec: WasteGuideRecord['section']) => {
    switch (sec) {
      case 'composting':
        return <Sprout className="w-4 h-4 text-[#1E4D35]" />;
      case 'reuse':
        return <RefreshCw className="w-4 h-4 text-[#1E4D35]" />;
      case 'recycling':
        return <Recycle className="w-4 h-4 text-[#1E4D35]" />;
      default:
        return <AlertTriangle className="w-4 h-4 text-amber-700" />;
    }
  };

  const sectionLabel = (sec: WasteGuideRecord['section']) => {
    switch (sec) {
      case 'composting':
        return 'Composting';
      case 'reuse':
        return 'Safe Reuse';
      case 'recycling':
        return 'Recycling';
      case 'safe_disposal':
        return 'Safe Disposal';
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-12 gap-6 bg-white border border-[#DCE4DC] rounded-2xl overflow-hidden">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
          <p className="text-xs font-medium text-[#3D6A51] mb-2">
            SDG 12 · Circular Household Practices
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#16221B] headline-balance mb-3">
            Waste Management Centre
          </h1>
          <p className="text-sm text-[#54665B] leading-relaxed mb-4">
            Practical Indian household guidance for composting raw peels, safely reusing clean glass jars, segregating dry packaging for kabadiwalas and municipal MRFs, and disposing spoiled food hygienically.
          </p>
          <div className="p-3.5 rounded-xl bg-[#EEF4EF] border border-[#C8DACB] flex items-start gap-2.5 text-xs text-[#1E3B2B]">
            <ShieldCheck className="w-4 h-4 text-[#1E4D35] shrink-0 mt-0.5" />
            <span>
              <strong>Hygiene Rule:</strong> Only reuse or craft with clean, washed, uncontaminated jars and containers. Never repurpose spoiled or contaminated food into household products or crafts.
            </span>
          </div>
        </div>
        <div className="lg:col-span-5 min-h-[220px] bg-[#E9F0EA]">
          <img
            src={WASTE_JARS_IMAGE}
            alt="Organized reusable glass Mason jars with dals and spices next to a countertop compost bin"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Segregation Quick Reference */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#DCE4DC] rounded-xl p-5">
          <p className="text-xs font-semibold text-[#1E4D35] mb-1">Green Bin · Wet &amp; Compostable</p>
          <p className="text-xs text-[#54665B] leading-relaxed">
            Fruit peels, raw vegetable scraps, tea leaves, coffee grounds, crushed eggshells, and spoiled solid food wrapped in newspaper.
          </p>
        </div>
        <div className="bg-white border border-[#DCE4DC] rounded-xl p-5">
          <p className="text-xs font-semibold text-sky-800 mb-1">Blue Bin · Clean Dry Recyclables</p>
          <p className="text-xs text-[#54665B] leading-relaxed">
            Rinsed &amp; dried milk pouches, curd cups, cardboard cartons, glass bottles, clean metal tins, and paper bags.
          </p>
        </div>
        <div className="bg-white border border-[#DCE4DC] rounded-xl p-5">
          <p className="text-xs font-semibold text-amber-800 mb-1">Domestic Reject / Sanitary</p>
          <p className="text-xs text-[#54665B] leading-relaxed">
            Oil-soaked tissues, broken glass wrapped safely in thick paper, and expired medicines kept strictly separate from compost.
          </p>
        </div>
      </div>

      {/* Section Filter */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#EDF2ED] rounded-xl w-fit">
        {SECTIONS.map((sec) => (
          <button
            key={sec.id}
            type="button"
            onClick={() => setSectionFilter(sec.id)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
              sectionFilter === sec.id ? 'bg-white text-[#16221B] shadow-xs' : 'text-[#54665B]'
            }`}
          >
            {sec.label}
          </button>
        ))}
      </div>

      {/* Educational Cards */}
      <div className="grid md:grid-cols-2 gap-5">
        {visibleGuides.map((guide) => (
          <article key={guide.id} className="bg-white border border-[#DCE4DC] rounded-xl p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#3D6A51] mb-2">
                {sectionIcon(guide.section)}
                <span>{sectionLabel(guide.section)}</span>
              </div>
              <h2 className="text-base font-bold text-[#16221B] mb-2">{guide.title}</h2>
              <p className="text-xs text-[#54665B] leading-relaxed mb-4">{guide.summary}</p>
              <ol className="space-y-1.5 text-xs text-[#43564B] list-decimal pl-4 leading-relaxed">
                {guide.steps.map((st, idx) => (
                  <li key={idx}>{st}</li>
                ))}
              </ol>
            </div>

            {guide.safetyWarning && (
              <div className="p-3 rounded-lg bg-[#F9FAF7] border border-[#E2E8E2] flex items-start gap-2 text-xs text-[#54665B]">
                <Leaf className="w-3.5 h-3.5 text-[#1E4D35] shrink-0 mt-0.5" />
                <span>{guide.safetyWarning}</span>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
};
