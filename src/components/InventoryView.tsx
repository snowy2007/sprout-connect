import React, { useMemo, useState } from 'react';
import {
  Edit3,
  LayoutGrid,
  List,
  PackageOpen,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useSprout } from '../context/SproutContext';
import {
  ExpiryStatus,
  FOOD_CATEGORIES,
  InventoryItem,
  InventoryLifecycleStatus,
  ItemCondition,
  MEASUREMENT_UNITS,
  MeasurementUnit,
  STORAGE_LOCATIONS,
  addDaysIso,
  computeExpiryStatus,
  todayIsoDate,
} from '../types/sprout';
import { EmptyStateCard } from './uiHelpers';

interface ItemFormState {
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
}

const DEFAULT_FORM: ItemFormState = {
  name: '',
  category: 'Vegetables',
  quantity: 1,
  weight: 500,
  unit: 'g',
  purchaseDate: todayIsoDate(),
  bestBeforeDate: addDaysIso(5),
  useByDate: '',
  condition: 'Fresh',
  storageLocation: 'Refrigerator',
  priceInr: 40,
  notes: '',
};

export const InventoryView: React.FC = () => {
  const {
    inventory,
    categories,
    myRole,
    addInventoryItem,
    updateInventoryItem,
    consumeOrDisposeItem,
    deleteInventoryItem,
    seedSamplePantryIntoHousehold,
  } = useSprout();

  const canEdit = myRole === 'owner' || myRole === 'editor';

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | ExpiryStatus>('All');
  const [storageFilter, setStorageFilter] = useState('All');
  const [viewMode, setViewMode] = useState<'cards' | 'list'>('cards');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [form, setForm] = useState<ItemFormState>(DEFAULT_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [actionItem, setActionItem] = useState<InventoryItem | null>(null);
  const [actionType, setActionType] = useState<Exclude<InventoryLifecycleStatus, 'active'>>('consumed');
  const [actionQty, setActionQty] = useState<number>(1);
  const [actionNote, setActionNote] = useState('');

  const categoryOptions = useMemo(() => {
    const names = categories.length > 0 ? categories.map((c) => c.name) : [...FOOD_CATEGORIES];
    return Array.from(new Set(names));
  }, [categories]);

  const activeInventory = useMemo(
    () => inventory.filter((i) => i.status === 'active'),
    [inventory]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeInventory
      .map((item) => ({ item, expiry: computeExpiryStatus(item) }))
      .filter(({ item, expiry }) => {
        if (q && !item.name.toLowerCase().includes(q) && !item.notes.toLowerCase().includes(q)) return false;
        if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
        if (storageFilter !== 'All' && item.storageLocation !== storageFilter) return false;
        if (statusFilter !== 'All' && expiry.status !== statusFilter) return false;
        return true;
      });
  }, [activeInventory, searchQuery, categoryFilter, storageFilter, statusFilter]);

  const openAddModal = () => {
    setEditingItem(null);
    setForm({ ...DEFAULT_FORM, purchaseDate: todayIsoDate(), bestBeforeDate: addDaysIso(5) });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: InventoryItem) => {
    setEditingItem(item);
    setForm({
      name: item.name,
      category: item.category,
      quantity: item.quantity,
      weight: item.weight,
      unit: item.unit,
      purchaseDate: item.purchaseDate,
      bestBeforeDate: item.bestBeforeDate,
      useByDate: item.useByDate,
      condition: item.condition,
      storageLocation: item.storageLocation,
      priceInr: item.priceInr,
      notes: item.notes,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError('Food name is required.');
      return;
    }
    if (form.quantity < 0) {
      setFormError('Quantity cannot be negative.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (editingItem) {
        await updateInventoryItem(editingItem.id, form, 'Updated item details');
      } else {
        await addInventoryItem(form);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save item.');
    } finally {
      setSaving(false);
    }
  };

  const openConsumeModal = (item: InventoryItem, defaultAction: Exclude<InventoryLifecycleStatus, 'active'> = 'consumed') => {
    setActionItem(item);
    setActionType(defaultAction);
    setActionQty(item.quantity);
    setActionNote('');
  };

  const handleConfirmAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionItem) return;
    await consumeOrDisposeItem(actionItem, actionType, actionQty, actionNote);
    setActionItem(null);
  };

  const statusTextColor = (status: ExpiryStatus) => {
    switch (status) {
      case 'Past use-by/expiry date':
        return 'text-red-700 font-semibold';
      case 'Date reached – inspect label and product guidance':
        return 'text-amber-800 font-semibold';
      case 'Use soon':
        return 'text-amber-700 font-semibold';
      case 'Approaching best-before date':
        return 'text-amber-600 font-medium';
      default:
        return 'text-[#1E4D35] font-medium';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#16221B] tracking-tight">Food Inventory</h1>
          <p className="text-xs text-[#54665B] mt-0.5">
            {activeInventory.length} active items · Search, filter, update quantities, or log consumption
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center p-1 bg-[#EDF2ED] rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                viewMode === 'cards' ? 'bg-white text-[#16221B] shadow-xs' : 'text-[#54665B]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                viewMode === 'list' ? 'bg-white text-[#16221B] shadow-xs' : 'text-[#54665B]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              List
            </button>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E4D35] text-white text-xs font-semibold hover:bg-[#163A28] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Food Item
            </button>
          )}
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-[#DCE4DC] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#54665B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tomatoes, rice, paneer..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-[#DCE4DC] focus:outline-none focus:border-[#1E4D35]"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] bg-white focus:outline-none focus:border-[#1E4D35]"
        >
          <option value="All">All Categories</option>
          {categoryOptions.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'All' | ExpiryStatus)}
          className="px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] bg-white focus:outline-none focus:border-[#1E4D35]"
        >
          <option value="All">All Expiry Statuses</option>
          <option value="Fresh">Fresh</option>
          <option value="Use soon">Use soon</option>
          <option value="Approaching best-before date">Approaching best-before date</option>
          <option value="Date reached – inspect label and product guidance">Date reached – inspect label</option>
          <option value="Past use-by/expiry date">Past use-by/expiry date</option>
        </select>

        <select
          value={storageFilter}
          onChange={(e) => setStorageFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] bg-white focus:outline-none focus:border-[#1E4D35]"
        >
          <option value="All">All Storage Locations</option>
          {STORAGE_LOCATIONS.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>
      </div>

      {/* Empty State or Data View */}
      {activeInventory.length === 0 ? (
        <EmptyStateCard
          icon={<PackageOpen className="w-5 h-5" />}
          title="Your household pantry is empty"
          description="Add your everyday Indian kitchen items manually, scan a grocery bill, or load sample staples (tomatoes, onions, rice, dal, curd) to explore."
          actionLabel={canEdit ? 'Load Sample Indian Staples' : undefined}
          onAction={canEdit ? seedSamplePantryIntoHousehold : undefined}
        />
      ) : filteredItems.length === 0 ? (
        <EmptyStateCard
          icon={<Search className="w-5 h-5" />}
          title="No matching items"
          description="Try clearing your search text or changing your category and expiry filters."
          actionLabel="Reset Filters"
          onAction={() => {
            setSearchQuery('');
            setCategoryFilter('All');
            setStatusFilter('All');
            setStorageFilter('All');
          }}
        />
      ) : viewMode === 'cards' ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map(({ item, expiry }) => {
            const isPast = expiry.status === 'Past use-by/expiry date';
            return (
              <article
                key={item.id}
                className="bg-white border border-[#DCE4DC] rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-[#16221B] truncate">{item.name}</h3>
                      <p className="text-xs text-[#54665B] mt-0.5">
                        {item.category} · {item.storageLocation}
                      </p>
                    </div>
                    <span className="text-sm font-mono font-semibold tabular-nums text-[#16221B] shrink-0">
                      {item.quantity} {item.unit}
                    </span>
                  </div>

                  <div className="mt-3 pt-3 border-t border-[#EDF2ED] space-y-1.5 text-xs">
                    <p className={statusTextColor(expiry.status)}>{expiry.status}</p>
                    <p className="text-[#54665B] font-mono tabular-nums">
                      {item.useByDate
                        ? `Use-by: ${item.useByDate}`
                        : item.bestBeforeDate
                        ? `Best-before: ${item.bestBeforeDate}`
                        : 'No date set'}
                      {' · '}
                      ₹{item.priceInr || 0}
                    </p>
                    <p className="text-[#54665B]">
                      Condition: {item.condition}
                      {item.notes ? ` · ${item.notes}` : ''}
                    </p>
                  </div>
                </div>

                {canEdit && (
                  <div className="pt-3 border-t border-[#EDF2ED] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => openConsumeModal(item, isPast ? 'discarded' : 'consumed')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        isPast
                          ? 'bg-red-50 text-red-700 hover:bg-red-100'
                          : 'bg-[#EEF4EF] text-[#1E4D35] hover:bg-[#DFECE1]'
                      }`}
                    >
                      {isPast ? 'Dispose Safely' : 'Use / Update Qty'}
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        aria-label={`Edit ${item.name}`}
                        className="p-1.5 rounded-lg text-[#54665B] hover:text-[#16221B] hover:bg-[#F3F6F3] cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteInventoryItem(item)}
                        aria-label={`Delete ${item.name}`}
                        className="p-1.5 rounded-lg text-[#54665B] hover:text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-[#DCE4DC] rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8E2] text-xs font-semibold text-[#54665B]">
                <th className="py-3 px-4">Item</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4 text-right">Qty</th>
                <th className="py-3 px-4">Storage</th>
                <th className="py-3 px-4">Date &amp; Status</th>
                <th className="py-3 px-4 text-right">Price</th>
                {canEdit && <th className="py-3 px-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2ED] text-sm">
              {filteredItems.map(({ item, expiry }) => (
                <tr key={item.id} className="hover:bg-[#F9FAF7]">
                  <td className="py-3 px-4 font-semibold text-[#16221B]">{item.name}</td>
                  <td className="py-3 px-4 text-xs text-[#54665B]">{item.category}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">
                    {item.quantity} {item.unit}
                  </td>
                  <td className="py-3 px-4 text-xs text-[#54665B]">{item.storageLocation}</td>
                  <td className="py-3 px-4 text-xs">
                    <span className={statusTextColor(expiry.status)}>{expiry.status}</span>
                    <div className="text-[11px] font-mono text-[#54665B]">
                      {item.useByDate ? `Use-by ${item.useByDate}` : item.bestBeforeDate ? `BB ${item.bestBeforeDate}` : '—'}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">₹{item.priceInr || 0}</td>
                  {canEdit && (
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openConsumeModal(item, expiry.status === 'Past use-by/expiry date' ? 'discarded' : 'consumed')}
                        className="text-xs font-semibold text-[#1E4D35] hover:underline mr-3 cursor-pointer"
                      >
                        Log Use
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="text-xs text-[#54665B] hover:text-[#16221B] mr-2 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteInventoryItem(item)}
                        className="text-xs text-red-700 hover:underline cursor-pointer"
                      >
                        Delete
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {canEdit && activeInventory.length > 0 && activeInventory.length < 5 && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={seedSamplePantryIntoHousehold}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCE4DC] bg-white text-xs font-medium text-[#1E4D35] hover:bg-[#EEF4EF] cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Add Sample Indian Pantry Staples
          </button>
        </div>
      )}

      {/* Add / Edit Item Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#DCE4DC] rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#16221B]">
                {editingItem ? 'Edit Food Item' : 'Add Food Item'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-[#54665B] hover:text-[#16221B] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{formError}</div>
            )}

            <form onSubmit={handleSaveForm} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#16221B] mb-1">Food Name *</label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Nati Tomatoes"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] focus:outline-none focus:border-[#1E4D35]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#16221B] mb-1">Category *</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] bg-white focus:outline-none focus:border-[#1E4D35]"
                  >
                    {categoryOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#16221B] mb-1">Quantity *</label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    required
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] tabular-nums focus:outline-none focus:border-[#1E4D35]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#16221B] mb-1">Weight/Vol</label>
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      value={form.weight}
                      onChange={(e) => setForm({ ...form, weight: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] tabular-nums focus:outline-none focus:border-[#1E4D35]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#16221B] mb-1">Unit *</label>
                    <select
                      value={form.unit}
                      onChange={(e) => setForm({ ...form, unit: e.target.value as MeasurementUnit })}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] bg-white focus:outline-none focus:border-[#1E4D35]"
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
                  <label className="block text-xs font-semibold text-[#16221B] mb-1">Purchase Date</label>
                  <input
                    type="date"
                    value={form.purchaseDate}
                    onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] font-mono focus:outline-none focus:border-[#1E4D35]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#16221B] mb-1">Best-Before Date (Quality)</label>
                  <input
                    type="date"
                    value={form.bestBeforeDate}
                    onChange={(e) => setForm({ ...form, bestBeforeDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] font-mono focus:outline-none focus:border-[#1E4D35]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#16221B] mb-1">Use-By / Expiry Date (Safety)</label>
                  <input
                    type="date"
                    value={form.useByDate}
                    onChange={(e) => setForm({ ...form, useByDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] font-mono focus:outline-none focus:border-[#1E4D35]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#16221B] mb-1">Storage Location</label>
                  <select
                    value={form.storageLocation}
                    onChange={(e) => setForm({ ...form, storageLocation: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] bg-white focus:outline-none focus:border-[#1E4D35]"
                  >
                    {STORAGE_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#16221B] mb-1">Condition</label>
                  <select
                    value={form.condition}
                    onChange={(e) => setForm({ ...form, condition: e.target.value as ItemCondition })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] bg-white focus:outline-none focus:border-[#1E4D35]"
                  >
                    <option value="Fresh">Fresh</option>
                    <option value="Opened">Opened</option>
                    <option value="Ripening">Ripening</option>
                    <option value="Inspect Label">Inspect Label</option>
                    <option value="Spoiled">Spoiled</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#16221B] mb-1">Approx. Price (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.priceInr}
                    onChange={(e) => setForm({ ...form, priceInr: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] tabular-nums focus:outline-none focus:border-[#1E4D35]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#16221B] mb-1">Notes</label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Storage guidance or meal ideas..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] focus:outline-none focus:border-[#1E4D35]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#DCE4DC] text-xs font-semibold text-[#54665B] hover:text-[#16221B] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-[#1E4D35] text-white text-xs font-semibold hover:bg-[#163A28] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : editingItem ? 'Save Changes' : 'Add to Inventory'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Consume / Update Quantity / Dispose Modal */}
      {actionItem && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#DCE4DC] rounded-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-[#16221B]">Log Usage or Disposal · {actionItem.name}</h2>
              <button type="button" onClick={() => setActionItem(null)} className="p-1 text-[#54665B] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmAction} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#16221B] mb-1">Action</label>
                <select
                  value={actionType}
                  onChange={(e) => setActionType(e.target.value as Exclude<InventoryLifecycleStatus, 'active'>)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] bg-white"
                >
                  <option value="consumed">Consumed / Cooked</option>
                  <option value="donated">Donated (sealed &amp; safe only)</option>
                  <option value="composted">Composted (raw veg/fruit scraps)</option>
                  <option value="recycled">Packaging Recycled</option>
                  <option value="discarded">Safely Discarded (wet waste)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#16221B] mb-1">
                  Quantity ({actionItem.unit}) — available: {actionItem.quantity}
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0.1}
                  max={actionItem.quantity || 1}
                  value={actionQty}
                  onChange={(e) => setActionQty(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#16221B] mb-1">Note</label>
                <input
                  type="text"
                  maxLength={200}
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  placeholder="e.g. Used half for lunch sabzi"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4DC]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActionItem(null)}
                  className="px-4 py-2 rounded-lg border border-[#DCE4DC] text-xs font-semibold text-[#54665B] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#1E4D35] text-white text-xs font-semibold hover:bg-[#163A28] cursor-pointer"
                >
                  Confirm &amp; Log
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
