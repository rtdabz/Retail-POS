import { DetailsModal } from '../components/ui/modal';
import {
  AlertCircle,
  Bot,
  Loader2,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AiAssistantSkeleton } from '../components/skeletons';
import { AsyncStateBoundary } from '../components/ui/AsyncStateBoundary';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { useAsyncQuery } from '../hooks/useAsyncQuery';
import { useAuth } from '../hooks/useAuth';
import { useAllRecords } from '../hooks/usePosStore';
import {
  getAuthorizedTopicsForRole,
  getSuggestedQuestionsForRole,
  queryAiAssistant,
} from '../services/assistantService';
import { fetchModuleBootstrap } from '../services/dashboardService';
import type { NavItemId } from '../types/dashboard';
import type { StaffRole } from '../types/pos';

interface AiAssistantModuleProps {
  onNavigate?: (id: NavItemId) => void;
  onNotify?: (message: string) => void;
}

interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

interface ConversationThread {
  id: string;
  title: string;
  updatedAt: string;
  messages: AssistantMessage[];
}

const STORAGE_PREFIX = 'rfpos_ai_assistant_threads_v1';

function createEmptyThread(): ConversationThread {
  return {
    id: `conv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: 'New conversation',
    updatedAt: new Date().toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    }),
    messages: [],
  };
}

function getStorageKey(userId?: string, staffRole?: StaffRole): string {
  return `${STORAGE_PREFIX}:${userId ?? 'anon'}:${staffRole ?? 'Cashier'}`;
}

function loadThreads(key: string): ConversationThread[] {
  if (typeof window === 'undefined') return [createEmptyThread()];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [createEmptyThread()];
    const parsed = JSON.parse(raw) as ConversationThread[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [createEmptyThread()];
    }
    return parsed;
  } catch {
    return [createEmptyThread()];
  }
}

export default function AiAssistantModule({ onNotify }: AiAssistantModuleProps) {
  const store = useAllRecords();
  const session = useAuth();
  const activeRole: StaffRole = session?.role ?? 'Cashier';
  const storageKey = getStorageKey(session?.userId, activeRole) + ':' + store.branchId;

  const { status, error, isRefetching, refetch } = useAsyncQuery({
    queryKey: `module-ai-assistant-${activeRole}`,
    fetcher: (signal) => fetchModuleBootstrap('ai-assistant', signal),
    keepPreviousData: true,
  });

  const [{ threads, activeThreadId }, setThreadState] = useState<{
    threads: ConversationThread[];
    activeThreadId: string;
  }>(() => {
    const initial = loadThreads(storageKey);
    return { threads: initial, activeThreadId: initial[0]?.id ?? '' };
  });
  const [historyOpen, setHistoryOpen] = useState(false);
  const [cleared, setCleared] = useState<ConversationThread>();
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  // Reload thread storage when signed-in account changes so sessions never leak across roles
  useEffect(() => {
    setCleared(undefined);
    setHistoryOpen(false);
    const loaded = loadThreads(storageKey);
    setThreadState({ threads: loaded, activeThreadId: loaded[0]?.id ?? '' });
    setSendError(null);
    setDraft('');
  }, [storageKey]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(threads));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [threads, storageKey]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) ?? threads[0],
    [threads, activeThreadId]
  );

  const suggestedQuestions = useMemo(
    () => getSuggestedQuestionsForRole(activeRole),
    [activeRole]
  );
  const authorizedTopics = useMemo(
    () => getAuthorizedTopicsForRole(activeRole),
    [activeRole]
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.messages.length, isSending]);

  const handleNewConversation = () => {
    if (isSending) return;
    const fresh = createEmptyThread();
    setThreadState((prev) => ({
      threads: [fresh, ...prev.threads].slice(0, 15),
      activeThreadId: fresh.id,
    }));
    setSendError(null);
    setDraft('');
    composerRef.current?.focus();
  };

  const handleClearActiveConversation = () => {
    if (isSending || !activeThread) return;
    setCleared(activeThread);
    const now = new Date().toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
    setThreadState((prev) => ({
      ...prev,
      threads: prev.threads.map((t) =>
        t.id === activeThread.id
          ? { ...t, title: 'New conversation', updatedAt: now, messages: [] }
          : t
      ),
    }));
    setSendError(null);
    onNotify?.('Conversation cleared.');
  };

  const handleSendPrompt = async (rawPrompt: string) => {
    const prompt = rawPrompt.trim();
    if (!prompt || isSending || !activeThread) return;

    const targetThreadId = activeThread.id;
    const userTime = new Date().toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });

    const userMsg: AssistantMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content: prompt,
      timestamp: userTime,
    };

    const nextTitle =
      activeThread.messages.length === 0
        ? prompt.length > 42
          ? `${prompt.slice(0, 42)}…`
          : prompt
        : activeThread.title;

    setThreadState((prev) => ({
      ...prev,
      threads: prev.threads.map((t) =>
        t.id === targetThreadId
          ? {
              ...t,
              title: nextTitle,
              updatedAt: userTime,
              messages: [...t.messages, userMsg],
            }
          : t
      ),
    }));
    setDraft('');
    setSendError(null);
    setIsSending(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const { reply, respondedAt } = await queryAiAssistant({
        prompt,
        role: activeRole,
        store,
        signal: controller.signal,
      });

      const assistantMsg: AssistantMessage = {
        id: `msg-a-${Date.now()}`,
        role: 'assistant',
        content: reply,
        timestamp: respondedAt,
      };

      setThreadState((prev) => ({
        ...prev,
        threads: prev.threads.map((t) =>
          t.id === targetThreadId
            ? {
                ...t,
                updatedAt: respondedAt,
                messages: [...t.messages, assistantMsg],
              }
            : t
        ),
      }));
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setSendError(
        err instanceof Error
          ? err.message
          : 'Unable to retrieve authorized store response. Try again.'
      );
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setIsSending(false);
    }
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSendPrompt(draft);
    }
  };

  return (
    <AsyncStateBoundary
      status={status}
      skeleton={<AiAssistantSkeleton />}
      error={error}
      onRetry={refetch}
      isRefetching={isRefetching}
      inlineRefetchBanner
      className="flex flex-1 min-h-0 min-w-0 flex-col overflow-hidden"
    >
      <div className="flex flex-1 min-h-0 min-w-0 flex-col gap-4 overflow-hidden lg:grid lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)]">
        <DetailsModal open={historyOpen} onClose={() => setHistoryOpen(false)} title="Conversation history">
          {threads.map(thread => <button type="button" key={thread.id} disabled={isSending}
            className="block w-full truncate border-b border-slate-100 p-3 text-left text-sm hover:bg-emerald-50"
            onClick={() => {
              setThreadState(prev => ({ ...prev, activeThreadId: thread.id }));
              setSendError(null);
              setHistoryOpen(false);
            }}>{thread.title} · {thread.updatedAt}</button>)}
        </DetailsModal>
        {/* Left 3 cols: Recent Conversations & Role Scope */}
        <aside
          aria-label="Recent assistant conversations"
          className="hidden lg:flex lg:col-span-3 lg:h-full min-h-0 flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(20,83,45,0.04)]"
        >
          <div className="shrink-0 border-b border-[#E2E8F0]/80 p-3.5">
            <Button
              variant="primary"
              size="sm"
              className="w-full"
              disabled={isSending}
              onClick={handleNewConversation}
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              New Conversation
            </Button>
          </div>

          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2.5">
            <div className="px-2 py-1 text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#64748B]">
              Recent Conversations
            </div>
            {threads.map((thread) => {
              const isSelected = thread.id === activeThread?.id;
              return (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => {
                    if (isSending) return;
                    setThreadState((prev) => ({ ...prev, activeThreadId: thread.id }));
                    setSendError(null);
                  }}
                  className={`flex w-full flex-col rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#DCFCE7] text-[#14532D]'
                      : 'text-[#1F2937] hover:bg-[#F0FDF4]'
                  }`}
                >
                  <span className="truncate text-xs font-medium">{thread.title}</span>
                  <span className="mt-0.5 text-[10.5px] text-[#64748B] tabular-nums">
                    {thread.messages.length} msgs · {thread.updatedAt}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="shrink-0 border-t border-[#E2E8F0]/80 bg-[#F0FDF4]/50 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#14532D]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#15803D]" />
              <span>Authorized Scope ({activeRole})</span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#64748B]">
              {authorizedTopics.join(' · ')}
            </p>
          </div>
        </aside>

        {/* Right 9 cols: Full-Page SaaS Chat Workspace */}
        <section
          aria-label="AI Assistant conversation workspace"
          className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(20,83,45,0.04)] lg:col-span-9 lg:h-full"
        >
          {/* Workspace Header */}
          <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0]/80 px-5 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#16A34A]/20 bg-[#DCFCE7] text-[#15803D]">
                <Bot className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="truncate text-sm font-semibold text-[#1F2937]">
                    AI Assistant
                  </h2>
                  <Badge variant="brand">{activeRole}</Badge>
                </div>
                <p className="truncate text-xs text-[#64748B]">
                  Read-only store insights grounded in your authorized POS data
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" className="lg:hidden" disabled={isSending} onClick={() => setHistoryOpen(true)}>History</Button>
              <Button
                variant="outline"
                size="sm"
                className="lg:hidden"
                disabled={isSending}
                onClick={handleNewConversation}
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                New
              </Button>
              {activeThread && activeThread.messages.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isSending}
                  onClick={handleClearActiveConversation}
                >
                  <Trash2 className="h-3.5 w-3.5 text-[#64748B]" />
                  Clear<span className="hidden sm:inline"> Conversation</span>
                </Button>
              )}
            </div>
          </header>
          {cleared && <div role="status" className="flex items-center justify-between gap-2 bg-slate-50 px-4 py-2 text-sm">
            Conversation cleared
            <Button size="sm" disabled={isSending} onClick={() => {
              const restored = { ...cleared, id: createEmptyThread().id };
              setThreadState(prev => ({
                threads: [restored, ...prev.threads.filter(t => t.id !== cleared.id || t.messages.length > 0)].slice(0, 15),
                activeThreadId: restored.id,
              }));
              setCleared(undefined);
            }}>Undo</Button>
          </div>}

          {/* Large Scrollable Message Area */}
          <div className="min-h-0 flex-1 overflow-y-auto bg-[#F0FDF4]/35 px-5 py-5">
            {!activeThread || activeThread.messages.length === 0 ? (
              <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center py-6 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#16A34A]/25 bg-[#DCFCE7] text-[#15803D]">
                  <Bot className="h-5 w-5" />
                </div>
                <h3 className="mt-3.5 text-base font-semibold text-[#1F2937]">
                  How can I help with {store.settings.storeName} today?
                </h3>
                <p className="mt-1 max-w-lg text-xs leading-relaxed text-[#64748B]">
                  Ask questions about authorized store records for{' '}
                  <span className="font-medium text-[#1F2937]">{store.settings.branchName}</span>.
                  Responses strictly follow your {activeRole} role permissions.
                </p>

                <div className="mt-6 grid w-full grid-cols-1 gap-2.5 text-left sm:grid-cols-2">
                  {suggestedQuestions.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      disabled={isSending}
                      onClick={() => void handleSendPrompt(item.prompt)}
                      className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 transition-colors hover:border-[#16A34A]/45 hover:bg-[#F0FDF4] cursor-pointer disabled:pointer-events-none disabled:opacity-50"
                    >
                      <div className="text-xs font-semibold text-[#14532D]">{item.label}</div>
                      <div className="mt-1 text-[11.5px] leading-snug text-[#64748B]">
                        {item.prompt}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mx-auto max-w-3xl space-y-4">
                {activeThread.messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <div className="mb-1 flex items-center gap-2 px-1 text-[11px] text-[#64748B]">
                        <span className="font-medium text-[#1F2937]">
                          {isUser ? session?.name ?? 'You' : 'AI Assistant'}
                        </span>
                        <span className="tabular-nums">{msg.timestamp}</span>
                      </div>
                      <div
                        className={`max-w-[85%] whitespace-pre-line rounded-xl px-4 py-3 text-[13px] leading-relaxed shadow-2xs ${
                          isUser
                            ? 'bg-[#16A34A] text-white'
                            : 'border border-[#E2E8F0] bg-white text-[#1F2937]'
                        }`}
                      >
                        {msg.content}
                      </div>
                    </div>
                  );
                })}

                {isSending && (
                  <div className="flex flex-col items-start">
                    <div className="mb-1 px-1 text-[11px] font-medium text-[#1F2937]">
                      AI Assistant
                    </div>
                    <div className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-xs text-[#64748B] shadow-2xs">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#16A34A]" />
                      Checking authorized store records…
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {/* Inline Error Alert */}
          {sendError && (
            <div
              role="alert"
              className="flex shrink-0 items-center gap-2 border-t border-rose-200 bg-rose-50 px-5 py-2 text-xs font-medium text-rose-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span className="flex-1">{sendError}</span>
              <button
                type="button"
                onClick={() => setSendError(null)}
                className="text-[11px] underline hover:no-underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Fixed Bottom Message Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendPrompt(draft);
            }}
            className="shrink-0 border-t border-[#E2E8F0]/80 bg-white px-5 py-3.5"
          >
            <div className="mx-auto flex max-w-3xl items-end gap-2.5">
              <textarea
                ref={composerRef}
                rows={1}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleComposerKeyDown}
                placeholder="Ask about sales, inventory, products, purchases, suppliers, customers, or reports..."
                aria-label="Message AI Assistant"
                className="max-h-28 min-h-[40px] flex-1 resize-none rounded-lg border border-[#E2E8F0] bg-[#F0FDF4]/40 px-3.5 py-2 text-[13px] text-[#1F2937] placeholder:text-[#64748B]/75 focus:border-[#16A34A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#16A34A]/15"
              />
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={isSending}
                disabled={isSending || !draft.trim()}
                className="h-10 shrink-0 px-4"
              >
                <Send className="h-3.5 w-3.5" />
                Send
              </Button>
            </div>
          </form>
        </section>
      </div>
    </AsyncStateBoundary>
  );
}
