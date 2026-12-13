import { MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useAllRecords } from '../../hooks/usePosStore';
import { buildAssistantReply } from '../../services/assistantService';

interface ChatMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  timestamp: string;
}

const QUICK_PROMPTS = [
  'Check low stock',
  "Today's sales",
  'BIR & tax status',
] as const;

function currentTimeStamp(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

/**
 * Floating bottom-right POS & store assistant chat bubble.
 * Maintains independent conversation state and is excluded from thermal printouts.
 */
export function SupportChatBubble() {
  const store = useAllRecords();
  const session = useAuth();
  const activeRole = session?.role ?? 'Cashier';
  const [open, setOpen] = useState(false);
  const [hasUnread, setHasUnread] = useState(true);
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'chat-welcome',
      sender: 'assistant',
      text: `Hi ${session?.name ?? 'there'}! Need a quick stock check, daily sales summary, or BIR slip status for ${store.settings.branchName}?`,
      timestamp: currentTimeStamp(),
    },
  ]);

  const scrollEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setHasUnread(false);
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    inputRef.current?.focus();
  }, [open, messages.length]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const sendMessage = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    const userMsg: ChatMessage = {
      id: `chat-u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      timestamp: currentTimeStamp(),
    };
    const replyMsg: ChatMessage = {
      id: `chat-a-${Date.now() + 1}`,
      sender: 'assistant',
      text: buildAssistantReply(trimmed, store, activeRole),
      timestamp: currentTimeStamp(),
    };

    setMessages((prev) => [...prev, userMsg, replyMsg]);
    setDraft('');
  };

  return (
    <div className="fixed bottom-4 right-3.5 z-40 flex flex-col items-end gap-2.5 print:hidden">
      {open && (
        <section
          role="dialog"
          aria-label="Store support chat"
          className="flex w-[340px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_20px_50px_-12px_rgba(20,83,45,0.28)] animate-saas-fade"
        >
          {/* Header (Deep Forest 30% structural green) */}
          <div className="flex items-center justify-between gap-3 bg-[#14532D] px-4 py-3 text-white">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15 text-[#DCFCE7]">
                <Sparkles className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <span className="truncate">Store Assistant</span>
                  <span className="inline-block h-2 w-2 rounded-full bg-[#4ADE80]" />
                </div>
                <div className="truncate text-[10.5px] text-[#DCFCE7]/80">
                  {store.settings.branchName} · {store.settings.registerId}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close chat"
              className="rounded-lg p-1 text-[#DCFCE7]/80 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="max-h-[280px] min-h-[190px] space-y-2.5 overflow-y-auto bg-[#F0FDF4]/60 p-3.5 text-xs">
            {messages.map((msg) => {
              const isUser = msg.sender === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] whitespace-pre-line rounded-xl px-3 py-2 leading-relaxed shadow-2xs ${
                      isUser
                        ? 'bg-[#16A34A] text-white'
                        : 'border border-[#E2E8F0] bg-white text-[#1F2937]'
                    }`}
                  >
                    {msg.text}
                  </div>
                  <span className="mt-1 px-1 text-[10px] text-[#64748B] tabular-nums">
                    {msg.timestamp}
                  </span>
                </div>
              );
            })}
            <div ref={scrollEndRef} />
          </div>

          {/* Quick Prompt Chips */}
          <div className="flex flex-wrap gap-1.5 border-t border-[#E2E8F0]/80 bg-white px-3 pt-2.5 pb-1.5">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendMessage(prompt)}
                className="rounded-full border border-[#16A34A]/25 bg-[#DCFCE7]/60 px-2.5 py-1 text-[10.5px] font-medium text-[#14532D] transition-colors hover:bg-[#DCFCE7] cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(draft);
            }}
            className="flex items-center gap-2 border-t border-[#E2E8F0]/70 bg-white px-3 py-2.5"
          >
            <input
              ref={inputRef}
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask about stock, sales, or product..."
              aria-label="Chat message"
              className="h-8.5 min-w-0 flex-1 rounded-lg border border-[#E2E8F0] bg-[#F0FDF4]/40 px-3 text-xs text-[#1F2937] placeholder:text-[#64748B]/75 focus:border-[#16A34A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#16A34A]/15"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              aria-label="Send message"
              className="inline-flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-lg bg-[#16A34A] text-white transition-colors hover:bg-[#15803D] active:bg-[#14532D] disabled:pointer-events-none disabled:opacity-45 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </section>
      )}

      {/* Floating Launcher Bubble */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? 'Close store support chat' : 'Open store support chat'}
        aria-expanded={open}
        className="relative inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#16A34A] text-white shadow-[0_10px_28px_-6px_rgba(20,83,45,0.45)] ring-2 ring-white transition-all duration-150 hover:scale-[1.03] hover:bg-[#15803D] active:scale-[0.97] active:bg-[#14532D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A]/50 cursor-pointer"
      >
        {open ? <X className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
        {hasUnread && !open && (
          <span
            aria-hidden="true"
            className="absolute -right-0.5 -top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#DCFCE7] ring-2 ring-[#16A34A]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" />
          </span>
        )}
      </button>
    </div>
  );
}
