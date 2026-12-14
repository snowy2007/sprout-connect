import React from 'react';
import { HERO_KITCHEN_IMAGE } from '../data/indianSeedData';

export const RECIPE_IMAGES_FALLBACK = HERO_KITCHEN_IMAGE;

export const EmptyStateCard: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}> = ({ title, description, actionLabel, onAction, icon }) => (
  <div className="bg-white border border-[#DCE4DC] rounded-xl p-8 text-center max-w-lg mx-auto my-6">
    {icon && (
      <div className="w-11 h-11 rounded-xl bg-[#EEF4EF] text-[#1E4D35] flex items-center justify-center mx-auto mb-4">
        {icon}
      </div>
    )}
    <h3 className="text-base font-semibold text-[#16221B] mb-1.5">{title}</h3>
    <p className="text-sm text-[#54665B] leading-relaxed mb-5">{description}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#1E4D35] text-white text-sm font-semibold hover:bg-[#163A28] transition-colors cursor-pointer"
      >
        {actionLabel}
      </button>
    )}
  </div>
);
