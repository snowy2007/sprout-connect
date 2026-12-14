import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Calendar,
  ChefHat,
  Clock,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useSprout } from '../context/SproutContext';
import {
  REGIONAL_CUISINES,
  RecipeSuggestion,
  computeExpiryStatus,
  isSafeForRecipe,
} from '../types/sprout';
import {
  ALOO_PALAK_IMAGE,
  SAMPLE_RECIPES,
  TOMATO_RICE_IMAGE,
  VEG_PULAO_IMAGE,
} from '../data/indianSeedData';

const MEAL_TYPES = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'] as const;
const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

export const RecipeStudioView: React.FC = () => {
  const {
    inventory,
    household,
    savedRecipes,
    curatedRecipes,
    saveRecipe,
    updateRecipePlannedDay,
    deleteSavedRecipe,
    addShoppingItem,
    myRole,
    showToast,
  } = useSprout();

  const canEdit = myRole === 'owner' || myRole === 'editor';

  const [tab, setTab] = useState<'studio' | 'saved' | 'curated'>('studio');
  const [cuisine, setCuisine] = useState<string>(household?.regionalCuisines?.[0] || 'South Indian');
  const [mealType, setMealType] = useState<string>('Lunch');
  const [dietType, setDietType] = useState<string>(household?.dietaryPreference || 'Vegetarian');
  const [customRequest, setCustomRequest] = useState('');
  const [loading, setLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [generatedRecipes, setGeneratedRecipes] = useState<RecipeSuggestion[]>(SAMPLE_RECIPES);
  const [isShowingSample, setIsShowingSample] = useState(true);
  const [selectedRecipe, setSelectedRecipe] = useState<RecipeSuggestion | null>(SAMPLE_RECIPES[0]);

  const safeInventory = useMemo(() => {
    return inventory
      .filter((item) => isSafeForRecipe(item))
      .map((item) => ({
        name: item.name,
        quantity: item.quantity,
        unit: item.unit,
        storageLocation: item.storageLocation,
        useByDate: item.useByDate,
        condition: item.condition,
        expiryStatus: computeExpiryStatus(item).status,
      }));
  }, [inventory]);

  const excludedUnsafeCount = useMemo(
    () => inventory.filter((i) => i.status === 'active' && !isSafeForRecipe(i)).length,
    [inventory]
  );

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (safeInventory.length === 0) {
      setAiError('No safe, active ingredients available in your inventory.');
      return;
    }
    setLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/recipes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          safeInventory,
          cuisine,
          mealType,
          dietType,
          householdSize: household?.size || 4,
          language: household?.preferredLanguage || 'English',
          customRequest: customRequest.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate recipes.');
      }
      const list: RecipeSuggestion[] = (data.recipes || []).map((r: RecipeSuggestion, idx: number) => ({
        ...r,
        id: `ai-${Date.now()}-${idx}`,
        imageUrl: idx === 0 ? TOMATO_RICE_IMAGE : idx === 1 ? ALOO_PALAK_IMAGE : VEG_PULAO_IMAGE,
      }));
      setGeneratedRecipes(list);
      setIsShowingSample(false);
      if (list.length > 0) setSelectedRecipe(list[0]);
      showToast(`Generated ${list.length} ${cuisine} recipes from your inventory!`, 'success');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Recipe generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddMissingToShopping = async (name: string) => {
    await addShoppingItem({
      name,
      category: 'Other food items',
      quantity: 1,
      unit: 'packets',
      estimatedPriceInr: 40,
      notes: 'Missing ingredient from Recipe Studio',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#16221B] tracking-tight">AI Recipe Studio</h1>
          <p className="text-xs text-[#54665B] mt-0.5">
            {safeInventory.length} safe ingredients ready · Prioritizes items approaching best-before or use-by dates
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-[#EDF2ED] rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setTab('studio')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
              tab === 'studio' ? 'bg-white text-[#16221B] shadow-xs' : 'text-[#54665B]'
            }`}
          >
            AI Generator
          </button>
          <button
            type="button"
            onClick={() => setTab('saved')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
              tab === 'saved' ? 'bg-white text-[#16221B] shadow-xs' : 'text-[#54665B]'
            }`}
          >
            Saved &amp; Meal Plan ({savedRecipes.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('curated')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
              tab === 'curated' ? 'bg-white text-[#16221B] shadow-xs' : 'text-[#54665B]'
            }`}
          >
            Curated Library ({curatedRecipes.length})
          </button>
        </div>
      </div>

      {excludedUnsafeCount > 0 && (
        <div className="bg-[#EEF4EF] border border-[#C8DACB] rounded-xl p-4 flex items-center gap-3 text-xs text-[#1E3B2B]">
          <ShieldCheck className="w-4 h-4 text-[#1E4D35] shrink-0" />
          <span>
            Safety filter active: <strong>{excludedUnsafeCount}</strong> expired or spoiled item(s) were automatically excluded from recipe recommendations.
          </span>
        </div>
      )}

      {tab === 'studio' && (
        <>
          <form onSubmit={handleGenerate} className="bg-white border border-[#DCE4DC] rounded-xl p-5 space-y-4">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#16221B] mb-1">Regional Cuisine</label>
                <select
                  value={cuisine}
                  onChange={(e) => setCuisine(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] bg-white focus:outline-none focus:border-[#1E4D35]"
                >
                  <option value="Pan-Indian">Pan-Indian</option>
                  {REGIONAL_CUISINES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#16221B] mb-1">Meal Type</label>
                <select
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] bg-white focus:outline-none focus:border-[#1E4D35]"
                >
                  {MEAL_TYPES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#16221B] mb-1">Dietary Preference</label>
                <select
                  value={dietType}
                  onChange={(e) => setDietType(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] bg-white focus:outline-none focus:border-[#1E4D35]"
                >
                  <option value="Vegetarian">Vegetarian</option>
                  <option value="Eggetarian">Eggetarian</option>
                  <option value="Non-Vegetarian">Non-Vegetarian</option>
                  <option value="Vegan">Vegan</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#16221B] mb-1">Specific Craving / Note</label>
                <input
                  type="text"
                  maxLength={200}
                  value={customRequest}
                  onChange={(e) => setCustomRequest(e.target.value)}
                  placeholder="e.g. Quick 20-min tiffin or one-pot"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] focus:outline-none focus:border-[#1E4D35]"
                />
              </div>
            </div>

            {aiError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{aiError}</div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#54665B]">
                {isShowingSample
                  ? 'Showing sample Indian zero-waste recipes below. Click Generate to tailor fresh recipes with Groq AI from your live pantry.'
                  : 'Generated live with Groq AI using your current safe household inventory.'}
              </p>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1E4D35] text-white text-xs font-semibold hover:bg-[#163A28] disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                <span>{loading ? 'Creating Recipes...' : 'Generate AI Recipes'}</span>
              </button>
            </div>
          </form>

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Recipe List */}
            <div className="lg:col-span-5 space-y-3">
              {generatedRecipes.map((rec, idx) => {
                const isSelected = selectedRecipe?.title === rec.title;
                return (
                  <button
                    key={rec.id || idx}
                    type="button"
                    onClick={() => setSelectedRecipe(rec)}
                    className={`w-full text-left bg-white border rounded-xl overflow-hidden transition-colors cursor-pointer ${
                      isSelected ? 'border-[#1E4D35] ring-1 ring-[#1E4D35]' : 'border-[#DCE4DC] hover:border-[#9EB4A4]'
                    }`}
                  >
                    <div className="flex gap-4 p-4">
                      <img
                        src={rec.imageUrl || TOMATO_RICE_IMAGE}
                        alt={rec.title}
                        referrerPolicy="no-referrer"
                        className="w-20 h-20 rounded-lg object-cover shrink-0 bg-[#E9F0EA]"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-[#3D6A51]">
                          {rec.cuisine} · {rec.mealType}
                        </p>
                        <h3 className="text-sm font-bold text-[#16221B] mt-0.5 line-clamp-2">{rec.title}</h3>
                        <p className="text-xs text-[#54665B] mt-1 font-mono tabular-nums">
                          {rec.prepTimeMinutes} mins · {rec.difficulty}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Recipe Detail */}
            {selectedRecipe && (
              <div className="lg:col-span-7 bg-white border border-[#DCE4DC] rounded-xl p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#EDF2ED]">
                  <div>
                    <p className="text-xs font-medium text-[#3D6A51]">
                      {selectedRecipe.cuisine} · {selectedRecipe.mealType} · {selectedRecipe.dietType}
                    </p>
                    <h2 className="text-xl font-bold text-[#16221B] mt-1">{selectedRecipe.title}</h2>
                    <div className="flex items-center gap-4 text-xs text-[#54665B] mt-2 font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" /> {selectedRecipe.prepTimeMinutes} mins
                      </span>
                      <span>Difficulty: {selectedRecipe.difficulty}</span>
                    </div>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => saveRecipe(selectedRecipe, '')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#EEF4EF] text-[#1E4D35] text-xs font-semibold hover:bg-[#DFECE1] shrink-0 cursor-pointer"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      Save Favorite
                    </button>
                  )}
                </div>

                {selectedRecipe.usesExpiringItems && selectedRecipe.usesExpiringItems.length > 0 && (
                  <p className="text-xs text-[#1E4D35] font-medium">
                    Prioritizes from your kitchen: {selectedRecipe.usesExpiringItems.join(', ')}
                  </p>
                )}

                <div className="grid sm:grid-cols-2 gap-6">
                  <div>
                    <h3 className="text-sm font-bold text-[#16221B] mb-2">Ingredients</h3>
                    <ul className="space-y-1.5 text-xs text-[#43564B] list-disc pl-4">
                      {selectedRecipe.ingredients.map((ing, i) => (
                        <li key={i}>{ing}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-sm font-bold text-[#16221B] mb-2">Smart Substitutions</h3>
                      <ul className="space-y-1 text-xs text-[#54665B] list-disc pl-4">
                        {(selectedRecipe.substitutions || []).map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>

                    {selectedRecipe.missingIngredients && selectedRecipe.missingIngredients.length > 0 && (
                      <div>
                        <h3 className="text-sm font-bold text-[#16221B] mb-2">Missing Ingredients</h3>
                        <div className="space-y-1.5">
                          {selectedRecipe.missingIngredients.map((m, i) => (
                            <div key={i} className="flex items-center justify-between text-xs text-[#54665B]">
                              <span>{m}</span>
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => handleAddMissingToShopping(m)}
                                  className="inline-flex items-center gap-1 text-[#1E4D35] font-semibold hover:underline cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" /> Add to List
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-[#16221B] mb-2">Step-by-Step Instructions</h3>
                  <ol className="space-y-2 text-xs text-[#43564B] list-decimal pl-4 leading-relaxed">
                    {selectedRecipe.steps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>

                {selectedRecipe.safetyNote && (
                  <p className="text-xs text-[#3D6A51] bg-[#F5F8F5] border border-[#DCE4DC] rounded-lg p-3">
                    <strong>Safety Note:</strong> {selectedRecipe.safetyNote}
                  </p>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {tab === 'saved' && (
        <div className="space-y-4">
          {savedRecipes.length === 0 ? (
            <div className="bg-white border border-[#DCE4DC] rounded-xl p-8 text-center">
              <ChefHat className="w-6 h-6 text-[#1E4D35] mx-auto mb-2" />
              <p className="text-sm font-semibold text-[#16221B]">No saved recipes yet</p>
              <p className="text-xs text-[#54665B] mt-1">Save recipes from AI Generator to build your family weekly meal plan.</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {savedRecipes.map((rec) => (
                <article key={rec.id || rec.title} className="bg-white border border-[#DCE4DC] rounded-xl p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#3D6A51] font-medium">
                        {rec.cuisine} · {rec.mealType} · {rec.prepTimeMinutes} mins
                      </p>
                      <h3 className="text-base font-bold text-[#16221B] mt-0.5">{rec.title}</h3>
                    </div>
                    {canEdit && rec.id && (
                      <button
                        type="button"
                        onClick={() => deleteSavedRecipe(rec.id!)}
                        className="p-1.5 text-[#54665B] hover:text-red-700 cursor-pointer"
                        aria-label="Delete saved recipe"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {canEdit && rec.id && (
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-[#54665B]" />
                      <select
                        value={rec.plannedDay || ''}
                        onChange={(e) => updateRecipePlannedDay(rec.id!, e.target.value)}
                        className="px-2.5 py-1 text-xs rounded-lg border border-[#DCE4DC] bg-white"
                      >
                        <option value="">Unscheduled (Favorite)</option>
                        {DAYS_OF_WEEK.map((d) => (
                          <option key={d} value={d}>
                            Plan for {d}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <ul className="text-xs text-[#54665B] list-disc pl-4 space-y-1">
                    {rec.ingredients.slice(0, 4).map((ing, i) => (
                      <li key={i}>{ing}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'curated' && (
        <div className="grid md:grid-cols-2 gap-4">
          {curatedRecipes.map((rec) => (
            <article key={rec.id} className="bg-white border border-[#DCE4DC] rounded-xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-[#3D6A51] font-medium">
                    {rec.cuisine} · {rec.mealType} · {rec.dietType}
                  </p>
                  <h3 className="text-base font-bold text-[#16221B] mt-0.5">{rec.title}</h3>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() =>
                      saveRecipe({
                        title: rec.title,
                        cuisine: rec.cuisine,
                        mealType: rec.mealType,
                        dietType: rec.dietType,
                        prepTimeMinutes: rec.prepTimeMinutes,
                        difficulty: rec.difficulty,
                        ingredients: rec.ingredients,
                        steps: rec.steps,
                        substitutions: [],
                        missingIngredients: [],
                        safetyNote: 'Curated Sprout Indian kitchen recipe.',
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#EEF4EF] text-[#1E4D35] text-xs font-semibold hover:bg-[#DFECE1] cursor-pointer"
                  >
                    Save
                  </button>
                )}
              </div>
              <p className="text-xs font-mono text-[#54665B]">{rec.prepTimeMinutes} mins · {rec.difficulty}</p>
              <ol className="text-xs text-[#43564B] list-decimal pl-4 space-y-1">
                {rec.steps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
