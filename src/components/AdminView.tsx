import React, { useEffect, useState } from 'react';
import { Lock, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useSprout } from '../context/SproutContext';
import { WasteGuideRecord } from '../types/sprout';

export const AdminView: React.FC = () => {
  const {
    isAdmin,
    adminStats,
    categories,
    curatedRecipes,
    wasteGuides,
    feedbackList,
    loadAdminOverview,
    adminUpsertCategory,
    adminDeleteCategory,
    adminUpsertCuratedRecipe,
    adminDeleteCuratedRecipe,
    adminUpsertWasteGuide,
    adminDeleteWasteGuide,
    adminUpdateFeedback,
  } = useSprout();

  const [tab, setTab] = useState<'overview' | 'categories' | 'recipes' | 'waste' | 'feedback'>('overview');

  const [catName, setCatName] = useState('');
  const [catStorage, setCatStorage] = useState('Pantry');
  const [catDays, setCatDays] = useState(30);
  const [catNote, setCatNote] = useState('');

  const [recTitle, setRecTitle] = useState('');
  const [recCuisine, setRecCuisine] = useState('Karnataka');
  const [recMeal, setRecMeal] = useState('Lunch');
  const [recIngredients, setRecIngredients] = useState('1 cup Rice, 2 Tomatoes, Fresh Coriander');
  const [recSteps, setRecSteps] = useState('Prep ingredients.\nCook together gently.');

  const [guideSection, setGuideSection] = useState<WasteGuideRecord['section']>('composting');
  const [guideTitle, setGuideTitle] = useState('');
  const [guideSummary, setGuideSummary] = useState('');
  const [guideSteps, setGuideSteps] = useState('Step 1\nStep 2');
  const [guideWarning, setGuideWarning] = useState('');

  useEffect(() => {
    if (isAdmin) {
      void loadAdminOverview();
    }
  }, [isAdmin, loadAdminOverview]);

  if (!isAdmin) {
    return (
      <div className="bg-white border border-[#DCE4DC] rounded-xl p-10 text-center max-w-lg mx-auto my-8">
        <Lock className="w-7 h-7 text-red-700 mx-auto mb-3" />
        <h1 className="text-lg font-bold text-[#16221B] mb-1">Administrator Access Required</h1>
        <p className="text-xs text-[#54665B]">
          This area is strictly protected by verified role-based authorization in Firebase Security Rules.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#1E4D35] inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" /> Protected Administrator Console
          </p>
          <h1 className="text-2xl font-bold text-[#16221B] tracking-tight">Sprout Administration</h1>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#EDF2ED] rounded-xl w-fit">
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'categories', label: 'Categories' },
          { id: 'recipes', label: 'Curated Recipes' },
          { id: 'waste', label: 'Waste Guides' },
          { id: 'feedback', label: `Feedback (${feedbackList.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
              tab === t.id ? 'bg-white text-[#16221B] shadow-xs' : 'text-[#54665B]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="bg-white border border-[#DCE4DC] rounded-xl p-5">
            <p className="text-xs text-[#54665B]">Registered Users</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-[#16221B] mt-1">
              {adminStats?.usersCount ?? 0}
            </p>
          </div>
          <div className="bg-white border border-[#DCE4DC] rounded-xl p-5">
            <p className="text-xs text-[#54665B]">Active Households</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-[#16221B] mt-1">
              {adminStats?.householdsCount ?? 0}
            </p>
          </div>
          <div className="bg-white border border-[#DCE4DC] rounded-xl p-5">
            <p className="text-xs text-[#54665B]">Feedback Submissions</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-[#16221B] mt-1">
              {adminStats?.feedbackCount ?? 0}
            </p>
          </div>
        </div>
      )}

      {tab === 'categories' && (
        <div className="space-y-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!catName.trim()) return;
              const slug = catName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50);
              await adminUpsertCategory({
                id: slug || `cat-${Date.now()}`,
                name: catName.trim(),
                defaultStorage: catStorage,
                typicalShelfLifeDays: catDays,
                safetyNote: catNote.trim() || 'Follow label storage instructions.',
                sortOrder: categories.length + 1,
              });
              setCatName('');
              setCatNote('');
            }}
            className="bg-white border border-[#DCE4DC] rounded-xl p-5 grid sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-semibold mb-1">Category Name</label>
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#DCE4DC]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Default Storage</label>
              <input
                type="text"
                value={catStorage}
                onChange={(e) => setCatStorage(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#DCE4DC]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Typical Days</label>
              <input
                type="number"
                min={1}
                value={catDays}
                onChange={(e) => setCatDays(Number(e.target.value) || 7)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#DCE4DC] tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-lg bg-[#1E4D35] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Save Category
            </button>
          </form>

          <div className="bg-white border border-[#DCE4DC] rounded-xl divide-y divide-[#EDF2ED]">
            {categories.map((c) => (
              <div key={c.id} className="p-4 flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-[#16221B]">{c.name}</span> · {c.defaultStorage} · {c.typicalShelfLifeDays}d
                  <p className="text-[#54665B] mt-0.5">{c.safetyNote}</p>
                </div>
                <button
                  type="button"
                  onClick={() => adminDeleteCategory(c.id)}
                  className="p-1.5 text-[#54665B] hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'recipes' && (
        <div className="space-y-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!recTitle.trim()) return;
              await adminUpsertCuratedRecipe({
                id: `cur-${Date.now()}`,
                title: recTitle.trim(),
                cuisine: recCuisine,
                mealType: recMeal,
                dietType: 'Vegetarian',
                prepTimeMinutes: 25,
                difficulty: 'Easy',
                ingredients: recIngredients.split(',').map((s) => s.trim()).filter(Boolean),
                steps: recSteps.split('\n').map((s) => s.trim()).filter(Boolean),
                published: true,
              });
              setRecTitle('');
            }}
            className="bg-white border border-[#DCE4DC] rounded-xl p-5 space-y-3"
          >
            <div className="grid sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={recTitle}
                onChange={(e) => setRecTitle(e.target.value)}
                placeholder="Recipe title"
                className="px-3 py-2 text-xs rounded-lg border border-[#DCE4DC]"
              />
              <input
                type="text"
                value={recCuisine}
                onChange={(e) => setRecCuisine(e.target.value)}
                placeholder="Cuisine"
                className="px-3 py-2 text-xs rounded-lg border border-[#DCE4DC]"
              />
              <input
                type="text"
                value={recMeal}
                onChange={(e) => setRecMeal(e.target.value)}
                placeholder="Meal type"
                className="px-3 py-2 text-xs rounded-lg border border-[#DCE4DC]"
              />
            </div>
            <input
              type="text"
              value={recIngredients}
              onChange={(e) => setRecIngredients(e.target.value)}
              placeholder="Comma-separated ingredients"
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#DCE4DC]"
            />
            <textarea
              rows={2}
              value={recSteps}
              onChange={(e) => setRecSteps(e.target.value)}
              placeholder="Steps (one per line)"
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#DCE4DC]"
            />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#1E4D35] text-white text-xs font-semibold cursor-pointer">
              Publish Curated Recipe
            </button>
          </form>

          <div className="bg-white border border-[#DCE4DC] rounded-xl divide-y divide-[#EDF2ED]">
            {curatedRecipes.map((r) => (
              <div key={r.id} className="p-4 flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-[#16221B]">{r.title}</span> · {r.cuisine} · {r.mealType}
                </div>
                <button type="button" onClick={() => adminDeleteCuratedRecipe(r.id)} className="p-1.5 text-[#54665B] hover:text-red-700 cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'waste' && (
        <div className="space-y-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!guideTitle.trim()) return;
              await adminUpsertWasteGuide({
                id: `wg-${Date.now()}`,
                section: guideSection,
                title: guideTitle.trim(),
                summary: guideSummary.trim() || 'Practical household sustainability guide.',
                steps: guideSteps.split('\n').map((s) => s.trim()).filter(Boolean),
                safetyWarning: guideWarning.trim() || 'Follow hygiene and municipal segregation rules.',
                published: true,
              });
              setGuideTitle('');
              setGuideSummary('');
              setGuideWarning('');
            }}
            className="bg-white border border-[#DCE4DC] rounded-xl p-5 space-y-3"
          >
            <div className="grid sm:grid-cols-2 gap-3">
              <select
                value={guideSection}
                onChange={(e) => setGuideSection(e.target.value as WasteGuideRecord['section'])}
                className="px-3 py-2 text-xs rounded-lg border border-[#DCE4DC] bg-white"
              >
                <option value="composting">Composting</option>
                <option value="reuse">Reuse</option>
                <option value="recycling">Recycling</option>
                <option value="safe_disposal">Safe Disposal</option>
              </select>
              <input
                type="text"
                required
                value={guideTitle}
                onChange={(e) => setGuideTitle(e.target.value)}
                placeholder="Guide title"
                className="px-3 py-2 text-xs rounded-lg border border-[#DCE4DC]"
              />
            </div>
            <input
              type="text"
              value={guideSummary}
              onChange={(e) => setGuideSummary(e.target.value)}
              placeholder="Summary"
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#DCE4DC]"
            />
            <textarea
              rows={2}
              value={guideSteps}
              onChange={(e) => setGuideSteps(e.target.value)}
              placeholder="Steps (one per line)"
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#DCE4DC]"
            />
            <input
              type="text"
              value={guideWarning}
              onChange={(e) => setGuideWarning(e.target.value)}
              placeholder="Safety warning"
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#DCE4DC]"
            />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#1E4D35] text-white text-xs font-semibold cursor-pointer">
              Publish Waste Guide
            </button>
          </form>

          <div className="bg-white border border-[#DCE4DC] rounded-xl divide-y divide-[#EDF2ED]">
            {wasteGuides.map((g) => (
              <div key={g.id} className="p-4 flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-[#16221B]">{g.title}</span> · {g.section}
                </div>
                <button type="button" onClick={() => adminDeleteWasteGuide(g.id)} className="p-1.5 text-[#54665B] hover:text-red-700 cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'feedback' && (
        <div className="bg-white border border-[#DCE4DC] rounded-xl divide-y divide-[#EDF2ED]">
          {feedbackList.length === 0 ? (
            <p className="p-6 text-xs text-[#54665B]">No feedback tickets yet.</p>
          ) : (
            feedbackList.map((f) => (
              <div key={f.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-bold text-[#16221B]">
                    {f.subject} <span className="font-normal text-[#54665B]">· {f.category} · by {f.userName}</span>
                  </p>
                  <p className="text-[#54665B] mt-1">{f.message}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono capitalize text-[#1E4D35]">{f.status}</span>
                  {f.status !== 'resolved' && (
                    <button
                      type="button"
                      onClick={() => adminUpdateFeedback(f.id, 'resolved', 'Reviewed by Sprout Admin')}
                      className="px-3 py-1.5 rounded-lg bg-[#EEF4EF] text-[#1E4D35] font-semibold cursor-pointer"
                    >
                      Mark Resolved
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
