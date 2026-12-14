import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, Send, Square, Trash2 } from 'lucide-react';
import { useSprout } from '../context/SproutContext';
import { SproutLogo } from './SproutLogo';
import { computeExpiryStatus } from '../types/sprout';

const SUGGESTED_QUESTIONS = [
  'What can I cook with potatoes and tomatoes?',
  'Which items in my kitchen need attention today?',
  'How do I store coriander properly?',
  'What can I use instead of paneer?',
  'How do I make compost from suitable kitchen scraps?',
  'Plan three days of meals using my inventory.',
  'How much rice do I need for four people?',
  'Suggest a Karnataka-style vegetarian meal.',
  'How should I separate household wet and dry waste?',
  'How can I reuse clean food containers?',
];

export const AssistantPanel: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const {
    chatMessages,
    inventory,
    household,
    userPrivate,
    appendChatMessage,
    clearChatHistory,
    updateUserProfileAndPrivacy,
  } = useSprout();

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [streamingReply, setStreamingReply] = useState('');
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const allowInventory = userPrivate?.allowAiInventoryContext ?? true;

  const inventoryContext = useMemo(() => {
    if (!allowInventory) return [];
    return inventory
      .filter((i) => i.status === 'active')
      .slice(0, 50)
      .map((i) => ({
        name: i.name,
        quantity: i.quantity,
        unit: i.unit,
        storageLocation: i.storageLocation,
        ...(i.bestBeforeDate ? { bestBeforeDate: i.bestBeforeDate } : {}),
        ...(i.useByDate ? { useByDate: i.useByDate } : {}),
        expiryStatus: computeExpiryStatus(i).status,
      }));
  }, [inventory, allowInventory]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages.length, sending, streamingReply]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const stopGeneration = () => {
    abortRef.current?.abort();
  };

  const sendMessage = async (textToSend?: string) => {
    const content = (textToSend ?? input).trim();
    if (!content || sending) return;

    setInput('');
    setError(null);
    setStreamingReply('');
    setSending(true);

    // Keep last 7 prior messages + current prompt (avoids redundant payload bloat)
    const priorHistory = chatMessages.slice(-7).map((m) => ({ role: m.role, content: m.content }));
    const nextHistory = [...priorHistory, { role: 'user' as const, content }];

    const controller = new AbortController();
    abortRef.current = controller;
    let accumulated = '';

    try {
      await appendChatMessage('user', content);

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          stream: true,
          messages: nextHistory,
          allowInventoryContext: allowInventory,
          inventoryContext,
          householdProfile: {
            size: household?.size ?? 4,
            dietaryPreference: household?.dietaryPreference ?? 'Vegetarian',
            regionalCuisines: household?.regionalCuisines ?? ['North Indian', 'South Indian'],
            preferredLanguage: household?.preferredLanguage ?? 'English',
          },
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('text/event-stream')) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Sprout Assistant could not reply right now.');
      }

      if (!res.body) {
        throw new Error('Streaming response body unavailable.');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const payloadStr = trimmed.slice(5).trim();
          if (!payloadStr) continue;
          let evt: { delta?: string; done?: boolean; error?: string };
          try {
            evt = JSON.parse(payloadStr) as { delta?: string; done?: boolean; error?: string };
          } catch {
            continue;
          }
          if (evt.error) {
            throw new Error(evt.error);
          }
          if (evt.delta) {
            accumulated += evt.delta;
            setStreamingReply(accumulated);
          }
        }
      }

      if (buffer.trim().startsWith('data:')) {
        const trailingPayload = buffer.trim().slice(5).trim();
        if (trailingPayload) {
          try {
            const evt = JSON.parse(trailingPayload) as { delta?: string; error?: string };
            if (evt.error) throw new Error(evt.error);
            if (evt.delta) {
              accumulated += evt.delta;
              setStreamingReply(accumulated);
            }
          } catch (e) {
            if (e instanceof Error && e.message && !e.message.includes('JSON')) {
              throw e;
            }
          }
        }
      }

      const finalText = accumulated.trim();
      if (finalText) {
        await appendChatMessage('assistant', finalText);
      } else {
        throw new Error('No reply received from Sprout Assistant. Please try again.');
      }
      setStreamingReply('');
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        const partial = accumulated.trim();
        if (partial) {
          await appendChatMessage('assistant', partial);
        }
        setStreamingReply('');
      } else {
        setError(err instanceof Error ? err.message : 'Failed to reach Sprout Assistant.');
        setStreamingReply('');
      }
    } finally {
      abortRef.current = null;
      setSending(false);
    }
  };

  return (
    <div className={`bg-white border border-[#DCE4DC] rounded-xl flex flex-col ${compact ? 'h-[500px]' : 'h-[calc(100vh-11rem)] min-h-[520px]'}`}>
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#E2E8E2] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <SproutLogo size={28} />
          <div>
            <h2 className="text-sm font-bold text-[#16221B]">Sprout Assistant</h2>
            <p className="text-[11px] text-[#54665B]">
              {allowInventory
                ? `Inventory context enabled (${inventoryContext.length} items)`
                : 'Inventory context paused by privacy setting'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              updateUserProfileAndPrivacy({}, { allowAiInventoryContext: !allowInventory })
            }
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DCE4DC] text-xs font-medium text-[#54665B] hover:text-[#16221B] cursor-pointer"
            title="Toggle whether Sprout Assistant can read your household inventory"
          >
            {allowInventory ? <Eye className="w-3.5 h-3.5 text-[#1E4D35]" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{allowInventory ? 'Pantry Shared' : 'Pantry Hidden'}</span>
          </button>
          {chatMessages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                abortRef.current?.abort();
                void clearChatHistory();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DCE4DC] text-xs font-medium text-[#54665B] hover:text-red-700 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#F9FAF7]">
        {chatMessages.length === 0 && !streamingReply && (
          <div className="py-4 space-y-4">
            <div className="bg-white border border-[#DCE4DC] rounded-xl p-4 text-xs text-[#43564B] leading-relaxed max-w-xl">
              Namaste! Ask me for Indian meal ideas from your fridge, food safety &amp; expiry guidance, coriander or paneer storage tips, composting, or waste segregation.
            </div>
            <div>
              <p className="text-xs font-semibold text-[#54665B] mb-2">Suggested questions</p>
              <div className="flex flex-wrap gap-2">
                {SUGGESTED_QUESTIONS.slice(0, compact ? 4 : 8).map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={sending}
                    onClick={() => sendMessage(q)}
                    className="text-left px-3 py-1.5 rounded-lg bg-white border border-[#DCE4DC] text-xs text-[#16221B] hover:border-[#1E4D35] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {chatMessages.map((m) => (
          <div
            key={m.id}
            className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'bg-[#1E4D35] text-white'
                  : 'bg-white border border-[#DCE4DC] text-[#16221B]'
              }`}
            >
              {m.content}
            </div>
          </div>
        ))}

        {sending && (
          <div className="flex justify-start">
            <div className="max-w-[85%] bg-white border border-[#DCE4DC] rounded-2xl px-4 py-3 text-sm leading-relaxed text-[#16221B] whitespace-pre-wrap">
              {streamingReply ? streamingReply : <span className="text-xs text-[#54665B]">Sprout Assistant is replying...</span>}
            </div>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Quick chips row when chat already has messages */}
      {chatMessages.length > 0 && !compact && (
        <div className="px-4 py-2 border-t border-[#EDF2ED] bg-white flex items-center gap-2 overflow-x-auto">
          {SUGGESTED_QUESTIONS.slice(0, 5).map((q) => (
            <button
              key={q}
              type="button"
              disabled={sending}
              onClick={() => sendMessage(q)}
              className="px-2.5 py-1 rounded-md bg-[#F5F8F5] border border-[#DCE4DC] text-[11px] text-[#43564B] hover:border-[#1E4D35] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="p-3 border-t border-[#E2E8E2] bg-white flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about recipes, expiry safety, storage, or composting..."
          maxLength={1200}
          className="flex-1 px-3.5 py-2.5 text-sm rounded-xl border border-[#DCE4DC] focus:outline-none focus:border-[#1E4D35]"
        />
        {sending ? (
          <button
            type="button"
            onClick={stopGeneration}
            aria-label="Stop response"
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-[#DCE4DC] bg-[#F5F8F5] text-[#16221B] hover:bg-[#E9F0EA] transition-colors shrink-0 cursor-pointer"
            title="Stop generating"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim()}
            aria-label="Send message"
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#1E4D35] text-white hover:bg-[#163A28] disabled:opacity-50 transition-colors shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        )}
      </form>
    </div>
  );
};

export const AssistantView: React.FC = () => {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-[#16221B] tracking-tight">Sprout Assistant</h1>
        <p className="text-xs text-[#54665B] mt-0.5">
          Your Groq AI-powered Indian kitchen, food safety, composting, and sustainability guide
        </p>
      </div>
      <AssistantPanel />
    </div>
  );
};
