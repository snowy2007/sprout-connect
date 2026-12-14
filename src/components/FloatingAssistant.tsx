import React, { useState } from 'react';
import { MessageSquare, X } from 'lucide-react';
import { useSprout } from '../context/SproutContext';
import { AssistantPanel } from './AssistantView';

export const FloatingAssistant: React.FC = () => {
  const { route } = useSprout();
  const [open, setOpen] = useState(false);

  // Hide floating launcher when already on the full Assistant page
  if (route === 'assistant') return null;

  return (
    <div className="fixed bottom-4 right-4 z-40">
      {open ? (
        <div className="w-[calc(100vw-2rem)] sm:w-[400px] shadow-xl rounded-xl overflow-hidden border border-[#C8DACB] bg-white">
          <div className="bg-[#1E4D35] text-white px-4 py-2.5 flex items-center justify-between">
            <span className="text-xs font-semibold">Sprout Assistant</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Sprout Assistant"
              className="p-1 rounded hover:bg-white/15 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <AssistantPanel compact />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-3 rounded-full bg-[#1E4D35] text-white text-xs font-semibold shadow-lg hover:bg-[#163A28] transition-colors cursor-pointer"
        >
          <MessageSquare className="w-4 h-4" />
          <span>Ask Sprout</span>
        </button>
      )}
    </div>
  );
};
