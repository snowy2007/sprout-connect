import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  HeartHandshake,
  Recycle,
  ShieldAlert,
  Sprout,
  Trash2,
} from 'lucide-react';
import { useSprout } from '../context/SproutContext';
import {
  ExpiryStatus,
  InventoryItem,
  computeExpiryStatus,
} from '../types/sprout';

const STATUS_ORDER: ExpiryStatus[] = [
  'Past use-by/expiry date',
  'Date reached – inspect label and product guidance',
  'Use soon',
  'Approaching best-before date',
  'Fresh',
];

export const ExpiryTrackerView: React.FC = () => {
  const {
    inventory,
    notifications,
    myRole,
    consumeOrDisposeItem,
    generateExpiryReminders,
    markNotificationRead,
    showToast,
  } = useSprout();

  const canEdit = myRole === 'owner' || myRole === 'editor';
  const [selectedStatus, setSelectedStatus] = useState<'All' | ExpiryStatus>('All');
  const [generating, setGenerating] = useState(false);

  const grouped = useMemo(() => {
    const active = inventory.filter((i) => i.status === 'active');
    const map = new Map<ExpiryStatus, Array<{ item: InventoryItem; daysLeft: number | null; dateType: string }>>();
    for (const s of STATUS_ORDER) map.set(s, []);
    for (const item of active) {
      const info = computeExpiryStatus(item);
      map.get(info.status)?.push({ item, daysLeft: info.daysLeft, dateType: info.dateType });
    }
    return map;
  }, [inventory]);

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.read),
    [notifications]
  );

  const handleSyncReminders = async () => {
    setGenerating(true);
    try {
      const count = await generateExpiryReminders();
      showToast(
        count > 0 ? `Created ${count} household expiry reminder(s).` : 'All active expiry alerts are already synced.',
        'info'
      );
    } finally {
      setGenerating(false);
    }
  };

  const getGuidance = (status: ExpiryStatus, item: InventoryItem): string => {
    switch (status) {
      case 'Past use-by/expiry date':
        return 'Safety limit passed or marked spoiled. Do not taste, cook, or donate—dispose safely in wet waste and wash containers.';
      case 'Date reached – inspect label and product guidance':
        return `Best-before reached (${item.storageLocation}). Never rely on appearance or smell alone; inspect packaging seals, manufacturer guidance, and storage history before deciding.`;
      case 'Use soon':
        return 'Prioritize in today or tomorrow’s meals while stored safely.';
      case 'Approaching best-before date':
        return 'Plan into this week’s menu to prevent quality loss or waste.';
      default:
        return 'Stored within expected window. Maintain recommended storage conditions.';
    }
  };

  const visibleStatuses = selectedStatus === 'All' ? STATUS_ORDER : [selectedStatus];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#16221B] tracking-tight">Expiry Tracker &amp; Food Safety</h1>
          <p className="text-xs text-[#54665B] mt-0.5">
            Automatically separates quality Best-Before dates from safety-critical Use-By deadlines
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            disabled={generating}
            onClick={handleSyncReminders}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1E4D35] text-white text-xs font-semibold hover:bg-[#163A28] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>{generating ? 'Checking...' : 'Sync Household Reminders'}</span>
          </button>
        )}
      </div>

      {/* Mandatory Food-Safety Rules Card */}
      <div className="bg-[#EEF4EF] border border-[#C8DACB] rounded-xl p-5">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-[#1E4D35] shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs text-[#1E3B2B] leading-relaxed">
            <p className="font-bold text-sm text-[#16221B]">Sprout Food Safety Protocol</p>
            <p>
              <strong>Use-By / Expiry Date</strong> is a food-safety limit (common on fresh milk, curd, paneer, and perishables)—never consume food past its use-by date.{' '}
              <strong>Best-Before Date</strong> indicates peak quality; when reached, always inspect packaging integrity, product label instructions, and storage history—never rely solely on look or smell.
            </p>
          </div>
        </div>
      </div>

      {/* Active Household Reminders */}
      {unreadNotifications.length > 0 && (
        <section className="bg-white border border-[#DCE4DC] rounded-xl p-5">
          <h2 className="text-sm font-bold text-[#16221B] mb-3">Active Reminders ({unreadNotifications.length})</h2>
          <div className="divide-y divide-[#EDF2ED]">
            {unreadNotifications.map((n) => (
              <div key={n.id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#16221B]">{n.title}</p>
                  <p className="text-xs text-[#54665B] mt-0.5">{n.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => markNotificationRead(n.id)}
                  className="px-3 py-1.5 rounded-lg border border-[#DCE4DC] text-xs font-medium text-[#54665B] hover:text-[#16221B] shrink-0 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#EDF2ED] rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setSelectedStatus('All')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
            selectedStatus === 'All' ? 'bg-white text-[#16221B] shadow-xs' : 'text-[#54665B]'
          }`}
        >
          All Statuses
        </button>
        {STATUS_ORDER.map((status) => {
          const count = grouped.get(status)?.length ?? 0;
          const shortLabel =
            status === 'Date reached – inspect label and product guidance'
              ? 'Date reached'
              : status === 'Approaching best-before date'
              ? 'Approaching BB'
              : status === 'Past use-by/expiry date'
              ? 'Past use-by'
              : status;
          return (
            <button
              key={status}
              type="button"
              onClick={() => setSelectedStatus(status)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
                selectedStatus === status ? 'bg-white text-[#16221B] shadow-xs' : 'text-[#54665B]'
              }`}
            >
              {shortLabel} ({count})
            </button>
          );
        })}
      </div>

      {/* Status Sections */}
      <div className="space-y-5">
        {visibleStatuses.map((status) => {
          const rows = grouped.get(status) || [];
          const isPast = status === 'Past use-by/expiry date';
          const isInspect = status === 'Date reached – inspect label and product guidance';

          return (
            <section key={status} className="bg-white border border-[#DCE4DC] rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className={`text-sm font-bold ${isPast ? 'text-red-700' : isInspect ? 'text-amber-800' : 'text-[#16221B]'}`}>
                  {status}
                </h2>
                <span className="text-xs font-mono tabular-nums text-[#54665B]">{rows.length} items</span>
              </div>

              {rows.length === 0 ? (
                <p className="text-xs text-[#54665B] py-2">No items in this category.</p>
              ) : (
                <div className="divide-y divide-[#EDF2ED]">
                  {rows.map(({ item, daysLeft, dateType }) => (
                    <div key={item.id} className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="space-y-1 max-w-2xl">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="text-sm font-bold text-[#16221B]">{item.name}</span>
                          <span className="text-xs font-mono tabular-nums text-[#54665B]">
                            {item.quantity} {item.unit} · {item.storageLocation}
                          </span>
                          {daysLeft !== null && (
                            <span className="text-xs font-mono text-[#54665B]">
                              ({dateType === 'use-by' ? 'Use-by' : 'Best-before'}:{' '}
                              {daysLeft < 0 ? `${Math.abs(daysLeft)}d ago` : daysLeft === 0 ? 'Today' : `in ${daysLeft}d`})
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#54665B] leading-relaxed">{getGuidance(status, item)}</p>
                      </div>

                      {canEdit && (
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {!isPast && (
                            <>
                              <button
                                type="button"
                                onClick={() => consumeOrDisposeItem(item, 'consumed', item.quantity, 'Consumed safely')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EEF4EF] text-[#1E4D35] text-xs font-semibold hover:bg-[#DFECE1] cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Consumed
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  consumeOrDisposeItem(
                                    item,
                                    'donated',
                                    item.quantity,
                                    'Donated sealed item within safe date'
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DCE4DC] text-xs font-medium text-[#16221B] hover:bg-[#F3F6F3] cursor-pointer"
                              >
                                <HeartHandshake className="w-3.5 h-3.5 text-[#1E4D35]" />
                                Donate
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              consumeOrDisposeItem(
                                item,
                                'composted',
                                item.quantity,
                                'Composted suitable raw plant matter'
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DCE4DC] text-xs font-medium text-[#16221B] hover:bg-[#F3F6F3] cursor-pointer"
                          >
                            <Sprout className="w-3.5 h-3.5 text-[#1E4D35]" />
                            Compost
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              consumeOrDisposeItem(
                                item,
                                'recycled',
                                item.quantity,
                                'Clean packaging segregated for recycling'
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DCE4DC] text-xs font-medium text-[#16221B] hover:bg-[#F3F6F3] cursor-pointer"
                          >
                            <Recycle className="w-3.5 h-3.5 text-[#1E4D35]" />
                            Recycle
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              consumeOrDisposeItem(
                                item,
                                'discarded',
                                item.quantity,
                                'Disposed safely in municipal wet waste'
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 cursor-pointer"
                          >
                            {isPast ? <AlertTriangle className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
                            Safe Discard
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
};
