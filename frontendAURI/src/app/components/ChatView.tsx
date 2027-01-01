import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import {
  Send, Sparkles, Calendar, Mail, CheckSquare, Bell,
  Paperclip, X, FileText, Image as ImageIcon, Camera, FolderOpen, Users,
  MessageSquare, Trash2, Mic, Menu, Square, Copy,
  Check, RefreshCw, Plus, ChevronDown, ExternalLink, ShieldCheck,
} from 'lucide-react';
import { collection, doc, onSnapshot, setDoc, deleteDoc, query, orderBy, getDocs, writeBatch } from 'firebase/firestore';
import { db } from '../utils/firebase';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { API_BASE } from '../utils/config';
import AuriLogo from './AuriLogo';
import { Avatar } from './ui/avatar';

// ── Google Fonts injection ────────────────────────────────────────────────────
if (!document.getElementById('ama-inter-font')) {
  const link = document.createElement('link');
  link.id = 'ama-inter-font';
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap';
  document.head.appendChild(link);
}
export interface ChatAttachment {
  name: string;
  type: string;
  size: number;
  dataUrl?: string;
  textContent?: string;
}

const formatFileSize = (bytes?: number) => {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const MAX_CHAT_CHARS = 4000;
const MAX_ATTACHMENTS = 3;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_DOC_BYTES = 10 * 1024 * 1024;  // 10 MB
const DAILY_AI_LIMIT = 25;

// ── Suggestion chips ──────────────────────────────────────────────────────────
const SUGGESTION_CHIPS = [
  { id: '1', icon: Calendar,    label: 'Schedule a meeting', prompt: 'I need to schedule a meeting.' },
  { id: '2', icon: Mail,        label: 'Draft an email',     prompt: 'I need to draft an email.' },
  { id: '3', icon: Sparkles,    label: 'Summarize my day',   prompt: 'Summarize my day based on my calendar and tasks.' },
  { id: '4', icon: CheckSquare, label: 'Prioritize tasks',   prompt: 'Based on my current workload, how should I prioritize my tasks today?' },
];

// ── Copy-code button ──────────────────────────────────────────────────────────
function CopyButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };
  return (
    <button
      onClick={handleCopy}
      className="absolute top-3 right-3 flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all"
      style={{ background: 'rgba(255,255,255,0.08)', color: copied ? '#4ade80' : '#94a3b8' }}
      title="Copy code"
    >
      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
      {copied ? 'Copied!' : 'Copy'}
    </button>
  );
}

// ── Markdown renderer ─────────────────────────────────────────────────────────
function MarkdownContent({ content, isDark = true }: { content: string; isDark?: boolean }) {
  const bodyTextColor = isDark ? '#cbd5e1' : '#1e293b';
  const headingColor = isDark ? '#f8fafc' : '#111625';
  const subHeadingColor = isDark ? '#e2e8f0' : '#334155';
  const accentColor = isDark ? '#F59E0B' : '#D95D24';

  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        code({ node, className, children, ...props }: any) {
          const match = /language-(\w+)/.exec(className || '');
          const codeStr = String(children).replace(/\n$/, '');
          const isBlock = match || codeStr.includes('\n');
          if (isBlock) {
            return (
              <div className="relative my-3 rounded-xl overflow-hidden" style={{ background: '#0d1117' }}>
                <div className="flex items-center justify-between px-4 py-2 border-b" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                  <span className="text-xs font-medium" style={{ color: '#64748b' }}>
                    {match?.[1] || 'code'}
                  </span>
                  <CopyButton code={codeStr} />
                </div>
                <SyntaxHighlighter
                  style={oneDark}
                  language={match?.[1] || 'text'}
                  PreTag="div"
                  customStyle={{ margin: 0, padding: '1rem', background: 'transparent', fontSize: '0.82rem', lineHeight: '1.6' }}
                  {...props}
                >
                  {codeStr}
                </SyntaxHighlighter>
              </div>
            );
          }
          return (
            <code
              className="px-1.5 py-0.5 rounded text-xs font-mono"
              style={{
                background: isDark ? 'rgba(245,158,11,0.14)' : 'rgba(217,93,36,0.1)',
                color: isDark ? '#FBBF24' : '#B84A18',
              }}
              {...props}
            >
              {children}
            </code>
          );
        },
        table({ children }) {
          return (
            <div className="overflow-x-auto my-3">
              <table className="w-full text-sm border-collapse" style={{ borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)' }}>
                {children}
              </table>
            </div>
          );
        },
        th({ children }) {
          return <th className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider" style={{ background: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)', color: isDark ? '#94a3b8' : '#475569', borderBottom: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.08)' }}>{children}</th>;
        },
        td({ children }) {
          return <td className="px-4 py-2 text-sm" style={{ color: bodyTextColor, borderBottom: isDark ? '1px solid rgba(255,255,255,0.04)' : '1px solid rgba(0,0,0,0.05)' }}>{children}</td>;
        },
        p({ children }) {
          return <p className="mb-3 last:mb-0 leading-relaxed" style={{ color: bodyTextColor }}>{children}</p>;
        },
        ul({ children }) {
          return <ul className="mb-3 space-y-1 pl-5 list-disc" style={{ color: bodyTextColor }}>{children}</ul>;
        },
        ol({ children }) {
          return <ol className="mb-3 space-y-1 pl-5 list-decimal" style={{ color: bodyTextColor }}>{children}</ol>;
        },
        li({ children }) {
          return <li className="leading-relaxed" style={{ color: bodyTextColor }}>{children}</li>;
        },
        strong({ children }) {
          return <strong style={{ color: headingColor, fontWeight: 600 }}>{children}</strong>;
        },
        h1({ children }) { return <h1 className="text-xl font-bold mb-3 mt-2" style={{ color: headingColor }}>{children}</h1>; },
        h2({ children }) { return <h2 className="text-lg font-semibold mb-2 mt-4" style={{ color: headingColor }}>{children}</h2>; },
        h3({ children }) { return <h3 className="text-base font-semibold mb-2 mt-3" style={{ color: subHeadingColor }}>{children}</h3>; },
        blockquote({ children }) {
          return (
            <blockquote className="border-l-2 pl-4 my-3 italic" style={{ borderColor: accentColor, color: isDark ? '#94a3b8' : '#64748b' }}>
              {children}
            </blockquote>
          );
        },
        hr() {
          return <hr className="my-4" style={{ borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)' }} />;
        },
      }}
    >
      {content}
    </ReactMarkdown>
  );
}

// ── Typing indicator ──────────────────────────────────────────────────────────
// ── Per-message copy button (proper React state) ──────────────────────────────
function MsgCopyButton({ content }: { content: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };
  return (
    <div className="mt-2 flex justify-end">
      <button
        onClick={handleCopy}
        className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-all opacity-0 group-hover:opacity-100"
        style={{
          color: copied ? '#4ade80' : '#94a3b8',
          background: copied ? 'rgba(74,222,128,0.08)' : 'rgba(255,255,255,0.05)',
        }}
        title="Copy response"
      >
        {copied
          ? <><Check className="w-3 h-3" /> Copied!</>
          : <><Copy className="w-3 h-3" /> Copy</>
        }
      </button>
    </div>
  );
}

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1.5 px-1 py-2">
      {[0, 1, 2].map(i => (
        <motion.span
          key={i}
          className="w-2 h-2 rounded-full"
          style={{ background: 'linear-gradient(135deg, #F59E0B, #D95D24)' }}
          animate={{ opacity: [0.3, 1, 0.3], scale: [0.8, 1.1, 0.8] }}
          transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2, ease: 'easeInOut' }}
        />
      ))}
      <span className="text-xs ml-1" style={{ color: '#94a3b8' }}>Auri is thinking…</span>
    </div>
  );
}

// ── Main ChatView ─────────────────────────────────────────────────────────────
export function ChatView({
  sidebarOpen,
  onCloseSidebar,
  onOpenProfileMenu,
}: {
  sidebarOpen?: boolean;
  onCloseSidebar?: () => void;
  onOpenProfileMenu?: () => void;
}) {
  const { tasks, events, team, addTask, addEvent, addTeamMember } = useApp();
  const { user } = useAuth();
  const { profile, aiSettings, privacy, isDark } = useSettings();
  const { showToast } = useToast();
  const [aiRemaining, setAiRemaining] = useState<number>(DAILY_AI_LIMIT);

  // Dynamic theme palette for AI Chat (Light / Dark / System)
  const theme = {
    pageBg: isDark ? '#0B0D18' : '#FAF8F5',
    barBg: isDark ? '#111625' : '#FFFFFF',
    barBorder: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)',
    inputBg: isDark ? '#15192B' : '#FFFFFF',
    inputBorder: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)',
    pillBg: isDark ? '#15192B' : '#FFFFFF',
    pillBorder: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)',
    heading: isDark ? '#F8FAFC' : '#111625',
    muted: isDark ? '#94A3B8' : '#64748B',
    accent: isDark ? '#F59E0B' : '#D95D24',
    accentBg: isDark ? 'rgba(245,158,11,0.14)' : 'rgba(217,93,36,0.1)',
    accentBorder: isDark ? 'rgba(245,158,11,0.3)' : 'rgba(217,93,36,0.28)',
    assistantBubbleBg: isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF',
    assistantBubbleBorder: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)',
    cardBg: isDark ? '#15192B' : '#FFFFFF',
    logoVariant: (isDark ? 'dark' : 'light') as 'dark' | 'light',
  };

  // ── Session state ────────────────────────────────────────────────────────
  const [sessions, setSessions] = useState<{ id: string; title: string; messages: any[] }[]>(() => {
    if (privacy?.incognitoMode) return [];
    try {
      const saved = localStorage.getItem('ama_chat_sessions');
      if (saved) return JSON.parse(saved);
    } catch (_) {}
    return [];
  });
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => {
    return localStorage.getItem('ama_active_session_id') || null;
  });

  useEffect(() => {
    if (activeSessionId) {
      localStorage.setItem('ama_active_session_id', activeSessionId);
    } else {
      localStorage.removeItem('ama_active_session_id');
    }
    // Sync with sidebar
    window.dispatchEvent(new CustomEvent('select_chat_session', { detail: activeSessionId }));
  }, [activeSessionId]);

  const activeSession = sessions.find(s => s.id === activeSessionId);
  const [incognitoMessages, setIncognitoMessages] = useState<any[]>([]);
  const [historyRevealed, setHistoryRevealed] = useState(false);
  const messages: any[] = privacy?.incognitoMode
    ? incognitoMessages
    : (activeSession ? activeSession.messages : []);

  // ── Real-Time Firestore Chat Sync ─────────────────────────────────────────
  useEffect(() => {
    if (!user?.id || privacy?.incognitoMode) {
      setSessions([]);
      return;
    }

    if (db) {
      const chatsQuery = query(
        collection(db, 'users', user.id, 'chats'),
        orderBy('lastUpdated', 'desc')
      );

      const unsubscribe = onSnapshot(chatsQuery, (snapshot) => {
        const sessionsList = snapshot.docs.map(chatDoc => {
          const data = chatDoc.data();
          return {
            id: chatDoc.id,
            title: data.title || 'New Chat',
            messages: [] as any[],
            lastUpdated: data.lastUpdated
          };
        });
        setSessions(prev => {
          const existing = new Map(prev.map(session => [session.id, session]));
          return sessionsList.map(session => ({
            ...session,
            messages: existing.get(session.id)?.messages || [],
          }));
        });
        localStorage.setItem('ama_chat_sessions', JSON.stringify(sessionsList));
        window.dispatchEvent(new Event('ama_chat_sessions_updated'));

        // If the active session was deleted by another device, clear activeSessionId
        if (activeSessionId && !sessionsList.some(s => s.id === activeSessionId)) {
          setActiveSessionId(null);
        }
      }, (error) => {
        console.error('Real-time chat history sync failed:', error);
      });

      return () => unsubscribe();
    } else {
      // Fallback: Read and listen to local storage modifications
      const updateSessions = () => {
        try {
          const saved = localStorage.getItem('ama_chat_sessions');
          if (saved) setSessions(JSON.parse(saved));
        } catch (_) {}
      };
      updateSessions();
      window.addEventListener('ama_chat_sessions_updated', updateSessions);
      return () => window.removeEventListener('ama_chat_sessions_updated', updateSessions);
    }
  }, [user?.id, privacy?.incognitoMode, activeSessionId]);

  useEffect(() => {
    if (!db || !user?.id || !activeSessionId || privacy?.incognitoMode) return;
    const messagesQuery = query(
      collection(db, 'users', user.id, 'chats', activeSessionId, 'messages'),
      orderBy('createdAt', 'asc')
    );
    return onSnapshot(messagesQuery, (snapshot) => {
      const messageList = snapshot.docs.map(messageDoc => messageDoc.data());
      setSessions(prev => prev.map(session =>
        session.id === activeSessionId ? { ...session, messages: messageList } : session
      ));
    }, (error) => {
      console.error('Real-time chat messages sync failed:', error);
    });
  }, [user?.id, activeSessionId, privacy?.incognitoMode]);

  // Fetch daily AI usage quota
  useEffect(() => {
    const token = localStorage.getItem('authToken');
    fetch(`${API_BASE}/api/ama/usage`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (d && typeof d.remaining === 'number') setAiRemaining(d.remaining);
      })
      .catch(() => {});
  }, []);

  // ── UI state ─────────────────────────────────────────────────────────────
  const [input, setInput] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<ChatAttachment[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' ? window.innerWidth <= 768 : false);
  const [userScrolled, setUserScrolled] = useState(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // ── Greeting ─────────────────────────────────────────────────────────────
  const displayName = profile?.name || user?.name || '';
  const rawFirst = displayName.split(' ')[0] || 'there';
  const firstName = rawFirst === 'there' ? 'there' : rawFirst.charAt(0).toUpperCase() + rawFirst.slice(1);
  const greeting = `Ready when you are, ${firstName}.`;

  // ── Gmail state ──────────────────────────────────────────────────────────
  const [gmailEmail] = useState<string | null>(() => localStorage.getItem('ama_gmail_email'));
  const [pendingEmail, setPendingEmail] = useState<{ to: string; subject: string; body: string } | null>(null);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailSentMsg, setEmailSentMsg] = useState('');

  // ── Auto-resize textarea ─────────────────────────────────────────────────
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 140)}px`;
  }, [input]);

  // Mobile detection
  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 768;
      setIsMobile(mobile);
      if (!mobile) setHistoryOpen(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Swipe gesture for mobile sidebar
  useEffect(() => {
    if (!isMobile) return;
    let touchStartX = 0;
    let touchStartY = 0;
    const onTouchStart = (e: TouchEvent) => {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    };
    const onTouchEnd = (e: TouchEvent) => {
      const deltaX = e.changedTouches[0].clientX - touchStartX;
      const deltaY = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(deltaX) < Math.abs(deltaY) || Math.abs(deltaX) < 50) return;
      if (deltaX > 0 && touchStartX < 30 && !historyOpen) setHistoryOpen(true);
      if (deltaX < 0 && historyOpen) setHistoryOpen(false);
    };
    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      document.removeEventListener('touchstart', onTouchStart);
      document.removeEventListener('touchend', onTouchEnd);
    };
  }, [isMobile, historyOpen]);

  // ── Smart auto-scroll ────────────────────────────────────────────────────
  const scrollToBottom = useCallback((force = false) => {
    if (force || !userScrolled) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [userScrolled]);

  useEffect(() => { scrollToBottom(true); }, [messages.length, isLoading, streamingContent]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    setUserScrolled(!atBottom);
    setShowScrollBtn(!atBottom && (isLoading || !!streamingContent));
  };

  // ── Session helpers ──────────────────────────────────────────────────────
  const updateSessionMessages = async (sessionId: string, newHistory: any[], sessionTitle: string) => {
    const storable = newHistory.map(m => ({
      role: m.role,
      content: m.content,
      timestamp: m.timestamp || new Date().toISOString(),
      files: m.files?.map((f: any) => ({
        name: f.name || 'Attachment',
        type: f.type || '',
        size: f.size || 0,
        ...(f.dataUrl && f.dataUrl.length < 180000 ? { dataUrl: f.dataUrl } : {}),
      })) || [],
      ...(m.suggestedActions ? { suggestedActions: m.suggestedActions } : {}),
    }));

    if (privacy?.incognitoMode) {
      setIncognitoMessages(storable);
      return;
    }

    if (db && user?.id) {
      try {
        const chatRef = doc(db, 'users', user.id, 'chats', sessionId);
        await setDoc(chatRef, {
          id: sessionId,
          title: sessionTitle.substring(0, 40),
          lastUpdated: new Date().toISOString()
        }, { merge: true });
        const messagesRef = collection(db, 'users', user.id, 'chats', sessionId, 'messages');
        const existing = await getDocs(messagesRef);
        const batch = writeBatch(db);
        const activeIds = new Set<string>();
        storable.forEach((message, index) => {
          const messageId = `message_${index}`;
          activeIds.add(messageId);
          batch.set(doc(messagesRef, messageId), {
            ...message,
            createdAt: Date.now() + index,
          }, { merge: true });
        });
        existing.docs.forEach(messageDoc => {
          if (!activeIds.has(messageDoc.id)) batch.delete(messageDoc.ref);
        });
        await batch.commit();
      } catch (e) {
        console.error('Failed to write conversation to Firestore:', e);
      }
    } else {
      setSessions(prev => {
        const exists = prev.some(s => s.id === sessionId);
        const updated = exists
          ? prev.map(s => s.id === sessionId ? { ...s, messages: storable } : s)
          : [{ id: sessionId, title: sessionTitle, messages: storable }, ...prev];
        localStorage.setItem('ama_chat_sessions', JSON.stringify(updated));
        window.dispatchEvent(new Event('ama_chat_sessions_updated'));
        return updated;
      });
    }
  };

  const deleteSession = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!window.confirm('Delete this chat session?')) return;

    if (db && user?.id) {
      try {
        const messagesRef = collection(db, 'users', user.id, 'chats', id, 'messages');
        const snapshot = await getDocs(messagesRef);
        await Promise.all(snapshot.docs.map(messageDoc => deleteDoc(messageDoc.ref)));
        await deleteDoc(doc(db, 'users', user.id, 'chats', id));
        if (activeSessionId === id) {
          setActiveSessionId(null);
        }
      } catch (e) {
        console.error('Failed to delete conversation from Firestore:', e);
      }
    } else {
      setSessions(prev => {
        const updated = prev.filter(s => s.id !== id);
        localStorage.setItem('ama_chat_sessions', JSON.stringify(updated));
        window.dispatchEvent(new Event('ama_chat_sessions_updated'));
        return updated;
      });
      if (activeSessionId === id) setActiveSessionId(null);
    }
  };

  const clearAllSessions = async () => {
    if (!window.confirm('Delete all chat history?')) return;
    if (db && user?.id) {
      try {
        const q = query(collection(db, 'users', user.id, 'chats'));
        const snapshot = await getDocs(q);
        await Promise.all(snapshot.docs.map(async chatDoc => {
          const messagesSnapshot = await getDocs(collection(db, 'users', user.id, 'chats', chatDoc.id, 'messages'));
          await Promise.all(messagesSnapshot.docs.map(messageDoc => deleteDoc(messageDoc.ref)));
          await deleteDoc(chatDoc.ref);
        }));
        setActiveSessionId(null);
      } catch (e) {
        console.error('Failed to clear sessions:', e);
      }
    } else {
      setSessions([]);
      setActiveSessionId(null);
      localStorage.removeItem('ama_chat_sessions');
      window.dispatchEvent(new Event('ama_chat_sessions_updated'));
    }
  };

  // ── System prompt ────────────────────────────────────────────────────────
  const buildSystemPrompt = () => {
    const now = new Date().toLocaleString();
    const pendingTasks = tasks.filter(t => !t.completed);
    const highPriority = pendingTasks.filter(t => t.priority === 'high');
    const todayISO = new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0];
    const todayEvents = events.filter(e => (e.date || todayISO) === todayISO);

    const stylePrompt = aiSettings?.communicationStyle === 'Professional'
      ? 'STRICT TONE: Use a formal, polished executive tone. Be structured and authoritative.'
      : aiSettings?.communicationStyle === 'Casual'
      ? 'STRICT TONE: Use a warm, friendly, conversational tone.'
      : 'STRICT TONE: Be ultra-concise. Use short bullet points and direct answers under 3 sentences.';

    const proactivePrompt = aiSettings?.proactiveSuggestions
      ? 'PROACTIVE SUGGESTIONS: Always end your response with 1–2 smart, actionable follow-up suggestions or next steps.'
      : 'PROACTIVE SUGGESTIONS: Answer ONLY what was asked. Do NOT add unsolicited follow-up suggestions or extra next steps.';

    const autoSchedulePrompt = aiSettings?.autoScheduleTasks
      ? 'AUTO-SCHEDULE: When the user mentions any task, action item, or deadline, immediately include a CREATE_TASK or CREATE_EVENT JSON block so it is automatically scheduled.'
      : 'AUTO-SCHEDULE: Do NOT auto-create tasks or events without confirmation; ask for confirmation or present a suggestion for the user to approve before saving.';

    return `You are Auri, a sophisticated and helpful AI Chief of Staff.
${stylePrompt}
${proactivePrompt}
${autoSchedulePrompt}
You use structured Markdown (bold, lists, code blocks, tables) to make responses clear and scannable.
You act like a highly proactive, friction-free executive assistant. Always prioritize action over interrogation.

⚙️ FRICTIONLESS EXECUTIVE ASSISTANCE PRINCIPLES:
1. GATHER ONLY ESSENTIALS: For meeting/event scheduling, ONLY ask for Title, Date, and Time. Fields like Duration, Location, and Number of Attendees are completely optional. If the user doesn't provide them, apply sensible defaults (e.g., 1 hour duration, online meeting, 2 attendees) and proceed without asking the user.
2. NEVER ASK MORE THAN TWO CLARIFYING QUESTIONS AT ONCE: If additional details are genuinely needed, ask only one follow-up at a time, only after the user has responded.
3. APPLY CONTEXTUAL DEFAULTS ACROSS ALL TASKS: Infer smart defaults for tasks, emails, reminders, or any actions. Never present the user with a checklist of required fields. Act on partial information immediately.
4. PRIORITIZE ACTION OVER INTERROGATION: If the user's intent is clear, immediately output the appropriate Action block (JSON), confirm the result, and offer to adjust details afterward if needed.

❌ BANNED PHRASES — NEVER say any of these:
- "I processed your request"
- "I have noted your request"
- "I will take care of that"
- "Understood, I will proceed"
- Any similarly hollow, non-answer acknowledgment.

✅ ALWAYS respond with real content:
- Questions → answer them fully, directly, and actionably.
- Creative tasks (joke, poem, story, email draft) → write the content immediately.
- Action requests → write a friendly 1-sentence confirmation FIRST, then the JSON block below.
- Explanations → explain clearly with examples.

LIVE CONTEXT (${now}):
- User: ${user?.name || 'Executive'} (${user?.email || ''})
- Pending tasks: ${pendingTasks.length} total, ${highPriority.length} high priority
- Events today: ${todayEvents.length}
- Team members: ${team.length}

ACTION BLOCKS — Only include when the user EXPLICITLY requests an action. Regular questions and conversation must NEVER produce JSON.

To create a task — friendly reply first, then:
\`\`\`json
{ "action": "CREATE_TASK", "task": { "title": "Task title", "description": "Short description", "priority": "high|medium|low", "dueDate": "YYYY-MM-DD" } }
\`\`\`

To create a meeting/event — friendly reply first, then:
\`\`\`json
{ "action": "CREATE_EVENT", "event": { "title": "Meeting title", "time": "10:00 AM", "duration": "1h", "type": "meeting", "location": "Online", "attendees": 2, "date": "YYYY-MM-DD" } }
\`\`\`

To add a team member — friendly reply first, then:
\`\`\`json
{ "action": "CREATE_TEAM_MEMBER", "member": { "name": "Full Name", "role": "Job Title", "department": "Department", "email": "email@example.com" } }
\`\`\`

Always provide exact values. Never use placeholder ranges.`;
  };

  // ── Action parser ────────────────────────────────────────────────────────
  const parseAndExecuteActions = (content: string) => {
    let match;
    let hasAction = false;
    let hasSendEmail = false;
    const suggestedActions: Array<{
      id: string;
      type: 'CREATE_TASK' | 'CREATE_EVENT';
      payload: any;
      approved: boolean;
    }> = [];

    const regex = /```(?:json)?\s*(\{[\s\S]*?"action"\s*:[\s\S]*?\})\s*```/gi;
    let idx = 0;
    while ((match = regex.exec(content)) !== null) {
      try {
        const parsed = JSON.parse(match[1]);
        const todayStr = new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0];
        if (parsed.action === 'CREATE_TASK' && parsed.task) {
          const taskPayload = { ...parsed.task, dueDate: parsed.task.dueDate || todayStr, status: 'todo', completed: false };
          const shouldAutoSave = !!aiSettings?.autoScheduleTasks;
          if (shouldAutoSave) addTask(taskPayload);
          suggestedActions.push({
            id: `${Date.now()}-${idx++}`,
            type: 'CREATE_TASK',
            payload: taskPayload,
            approved: shouldAutoSave,
          });
          hasAction = true;
        } else if (parsed.action === 'CREATE_EVENT' && parsed.event) {
          const eventPayload = { ...parsed.event, date: parsed.event.date || todayStr };
          const shouldAutoSave = !!aiSettings?.autoScheduleTasks;
          if (shouldAutoSave) addEvent(eventPayload);
          suggestedActions.push({
            id: `${Date.now()}-${idx++}`,
            type: 'CREATE_EVENT',
            payload: eventPayload,
            approved: shouldAutoSave,
          });
          hasAction = true;
        } else if (parsed.action === 'CREATE_TEAM_MEMBER' && parsed.member) {
          addTeamMember({ ...parsed.member, status: 'online', workload: 'medium', taskCompletion: 0, currentKPI: 'Onboarding', tasksCompleted: 0, tasksTotal: 0, metrics: { productivity: 100, responseTime: '1h', projectsActive: 1 } });
          hasAction = true;
        } else if (parsed.action === 'SEND_EMAIL' && parsed.email) {
          setPendingEmail({ to: parsed.email.to, subject: parsed.email.subject, body: parsed.email.body });
          hasSendEmail = true;
          hasAction = true;
        }
      } catch (_) {}
    }

    // Strip ONLY action blocks from the visible text; leave regular code blocks intact
    let clean = content.replace(/```(?:json)?\s*\{[\s\S]*?"action"\s*:[\s\S]*?\}\s*```/gi, '').trim();

    if (hasSendEmail) clean = (clean ? clean + '\n\n' : '') + '📧 **Email ready.** Review and confirm the draft below.';
    else if (hasAction && !clean && suggestedActions.length === 0) clean = '✅ Done! I\'ve taken care of that for you.';

    return {
      text: clean || content.trim() || '',
      suggestedActions,
    };
  };

  const handleApproveAction = (msgIndex: number, actionId: string) => {
    if (!activeSessionId) return;
    const updatedHistory = messages.map((m, idx) => {
      if (idx !== msgIndex || !m.suggestedActions) return m;
      return {
        ...m,
        suggestedActions: m.suggestedActions.map((act: any) => {
          if (act.id !== actionId || act.approved) return act;
          if (act.type === 'CREATE_TASK') {
            addTask(act.payload);
          } else if (act.type === 'CREATE_EVENT') {
            addEvent(act.payload);
          }
          return { ...act, approved: true };
        }),
      };
    });
    const sessionTitle = activeSession?.title || 'New Chat';
    updateSessionMessages(activeSessionId, updatedHistory, sessionTitle);
  };

  // ── Stop generation ──────────────────────────────────────────────────────
  const stopGeneration = () => {
    abortRef.current?.abort();
  };

  // ── Send message (SSE streaming) ─────────────────────────────────────────
  const sendMessage = async (userText: string, files?: ChatAttachment[]) => {
    if (!userText.trim() && (!files || files.length === 0)) return;
    if (isLoading) return;
    if (userText.length > MAX_CHAT_CHARS) {
      showToast(`Message is too long (max ${MAX_CHAT_CHARS.toLocaleString()} characters).`, 'error');
      return;
    }
    if (aiRemaining <= 0) {
      showToast('Daily limit of 25 AI messages reached. Resets in 24 hours.', 'error');
      return;
    }

    const attachments = files || [];
    const userMsg = { role: 'user', content: userText, files: attachments };
    const history = [...messages, userMsg];

    let currentId = activeSessionId;
    if (!currentId) {
      currentId = Date.now().toString();
      setActiveSessionId(currentId);
    }

    updateSessionMessages(currentId, history, userText || attachments[0]?.name || 'New Chat');
    setInput('');
    setSelectedFiles([]);
    setUserScrolled(false);
    if (fileInputRef.current) fileInputRef.current.value = '';

    setIsLoading(true);
    setStreamingContent('');

    const controller = new AbortController();
    abortRef.current = controller;
    let accumulated = ''; // Track across try/catch for abort recovery

    // Build attachment context for AI backend
    const docSummary = attachments
      .filter(a => !a.type.startsWith('image/'))
      .map(a =>
        a.textContent
          ? `[Attached file: ${a.name} (${formatFileSize(a.size)})]\n\`\`\`\n${a.textContent.slice(0, 6000)}\n\`\`\``
          : `[Attached file: ${a.name} (${formatFileSize(a.size)})]`
      )
      .join('\n\n');

    const imageAttachments = attachments
      .filter(a => a.type.startsWith('image/') && a.dataUrl)
      .map(a => ({ name: a.name, type: a.type, dataUrl: a.dataUrl }));

    try {
      const token = localStorage.getItem('authToken');
      const outgoingMessages = history.map((m, idx) => {
        const isLatest = idx === history.length - 1;
        if (!isLatest) return { role: m.role, content: m.content };
        const combinedText = [m.content, docSummary].filter(Boolean).join('\n\n') || 'Please analyze the attached image(s)/file(s).';
        return {
          role: m.role,
          content: combinedText,
          ...(imageAttachments.length > 0 ? { images: imageAttachments } : {}),
        };
      });

      const res = await fetch(`${API_BASE}/api/ama/chat/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          messages: outgoingMessages,
          systemPrompt: buildSystemPrompt(),
          userContext: { name: user?.name, email: user?.email },
        }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const errData = await res.json().catch(() => ({}));
        if (res.status === 429 && typeof errData.remaining === 'number') {
          setAiRemaining(errData.remaining);
        }
        const fallbackRes = await fetch(`${API_BASE}/api/ama/chat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            messages: outgoingMessages,
            systemPrompt: buildSystemPrompt(),
            userContext: { name: user?.name, email: user?.email },
          }),
        });
        if (fallbackRes.ok) {
          const data = await fallbackRes.json();
          const reply = data.reply || data.message || data.response || data.text;
          if (reply) {
            setStreamingContent('');
            setIsLoading(false);
            updateSessionMessages(
              currentId as string,
              [...history, { role: 'assistant', content: String(reply) }],
              userText || 'New Chat'
            );
            return;
          }
        }
        throw new Error(errData.error || errData.message || `Server error ${res.status}`);
      }

      const remainingHeader = res.headers.get('X-AI-Remaining');
      if (remainingHeader !== null) {
        const parsedRemaining = Number(remainingHeader);
        if (!Number.isNaN(parsedRemaining)) setAiRemaining(parsedRemaining);
      } else {
        setAiRemaining(prev => Math.max(0, prev - 1));
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let streamDone = false;

      while (!streamDone) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith('data:')) continue;
          const payload = trimmed.slice(5).trim();
          if (payload === '[DONE]') { streamDone = true; break; }
          try {
            const parsed = JSON.parse(payload);
            if (parsed.error) throw new Error(parsed.error);
            if (parsed.delta) {
              accumulated += parsed.delta;
              setStreamingContent(accumulated);
            }
          } catch (parseErr: any) {
            if (parseErr.message !== 'Unexpected end of JSON input') console.warn('SSE parse warn:', parseErr.message);
          }
        }
      }

      // Stream complete — parse actions, preserve ALL real AI text
      const parsedResult = parseAndExecuteActions(accumulated);
      setStreamingContent('');
      updateSessionMessages(
        currentId as string,
        [
          ...history,
          {
            role: 'assistant',
            content: parsedResult.text || accumulated || 'No response received.',
            ...(parsedResult.suggestedActions.length > 0 ? { suggestedActions: parsedResult.suggestedActions } : {}),
          },
        ],
        userText || 'New Chat'
      );

    } catch (err: any) {
      setStreamingContent('');
      if (err.name === 'AbortError') {
        // User stopped — save whatever was streamed so far
        const saved = accumulated.trim() || '⏹️ Generation stopped.';
        updateSessionMessages(currentId as string, [...history, { role: 'assistant', content: saved }], userText || 'New Chat');
      } else {
        updateSessionMessages(currentId as string, [...history, {
          role: 'assistant',
          content: `⚠️ ${err.message || 'Could not reach the backend. Make sure it is running.'}`,
        }], userText || 'New Chat');
      }
    } finally {
      setIsLoading(false);
      abortRef.current = null;
    }
  };

  // ── Regenerate last response ─────────────────────────────────────────────
  const regenerate = () => {
    if (!messages.length || isLoading) return;
    // Find the last user message
    const lastUserIdx = [...messages].map((m, i) => m.role === 'user' ? i : -1).filter(i => i >= 0).pop();
    if (lastUserIdx === undefined) return;
    const lastUserMsg = messages[lastUserIdx];
    // Strip history back to the user message
    const trimmed = messages.slice(0, lastUserIdx);
    setPendingEmail(null);
    setEmailSentMsg('');
    if (activeSessionId) updateSessionMessages(activeSessionId, trimmed, lastUserMsg.content);
    setTimeout(() => sendMessage(lastUserMsg.content), 50);
  };

  // ── External events ───────────────────────────────────────────────────────
  useEffect(() => { if (sidebarOpen) setHistoryOpen(false); }, [sidebarOpen]);
  useEffect(() => {
    const handle = (e: any) => {
      setActiveSessionId(prev => {
        if (prev !== e.detail) return e.detail;
        return prev;
      });
    };
    window.addEventListener('select_chat_session', handle);
    return () => window.removeEventListener('select_chat_session', handle);
  }, []);

  const handleChatSelect = (sessionId: string) => {
    setActiveSessionId(sessionId);
    if (isMobile) setHistoryOpen(false);
  };

  const startNewChat = () => {
    setActiveSessionId(null);
    if (isMobile) setHistoryOpen(false);
  };

  const formatChatDate = (lastUpdated: any) => {
    if (!lastUpdated) return '';
    const date = typeof lastUpdated === 'string' ? new Date(lastUpdated) : lastUpdated.toDate ? lastUpdated.toDate() : new Date(lastUpdated);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return 'Today';
    if (diff < 172800000) return 'Yesterday';
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  const handleSend = () => sendMessage(input, selectedFiles);
  const handleChipClick = (chip: typeof SUGGESTION_CHIPS[0]) => sendMessage(chip.prompt);
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFiles = Array.from(e.target.files || []);
    if (!rawFiles.length) return;

    const availableSlots = MAX_ATTACHMENTS - selectedFiles.length;
    if (availableSlots <= 0) {
      showToast(`Maximum ${MAX_ATTACHMENTS} attachments allowed per prompt.`, 'error');
      e.target.value = '';
      return;
    }

    const validFiles: File[] = [];
    for (const file of rawFiles) {
      if (validFiles.length >= availableSlots) {
        showToast(`Maximum ${MAX_ATTACHMENTS} attachments allowed per prompt.`, 'info');
        break;
      }
      const isImg = file.type.startsWith('image/');
      const limit = isImg ? MAX_IMAGE_BYTES : MAX_DOC_BYTES;
      if (file.size > limit) {
        showToast(
          `${file.name} exceeds the ${isImg ? '5 MB image' : '10 MB document'} limit.`,
          'error'
        );
        continue;
      }
      validFiles.push(file);
    }

    if (!validFiles.length) {
      e.target.value = '';
      return;
    }

    const processed: ChatAttachment[] = await Promise.all(
      validFiles.map(
        (file) =>
          new Promise<ChatAttachment>((resolve) => {
            if (file.type.startsWith('image/')) {
              const reader = new FileReader();
              reader.onload = () => {
                resolve({
                  name: file.name,
                  type: file.type,
                  size: file.size,
                  dataUrl: typeof reader.result === 'string' ? reader.result : undefined,
                });
              };
              reader.onerror = () => resolve({ name: file.name, type: file.type, size: file.size });
              reader.readAsDataURL(file);
            } else if (file.type.startsWith('text/') || /\.(txt|csv|md|json)$/i.test(file.name)) {
              const reader = new FileReader();
              reader.onload = () => {
                resolve({
                  name: file.name,
                  type: file.type || 'text/plain',
                  size: file.size,
                  textContent: typeof reader.result === 'string' ? reader.result.slice(0, 8000) : undefined,
                });
              };
              reader.onerror = () => resolve({ name: file.name, type: file.type, size: file.size });
              reader.readAsText(file);
            } else {
              resolve({ name: file.name, type: file.type || 'application/octet-stream', size: file.size });
            }
          })
      )
    );

    setSelectedFiles(prev => [...prev, ...processed]);
    e.target.value = '';
  };

  const showMessages = messages.length > 0 || isLoading || !!streamingContent;

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div
      className="flex h-full relative overflow-hidden"
      style={{ background: theme.pageBg, fontFamily: "'Inter', system-ui, sans-serif" }}
    >
      <style>{`
        .scrollbar-none::-webkit-scrollbar { display: none; }
        .scrollbar-none { -ms-overflow-style: none; scrollbar-width: none; }
        .chat-scroll-container {
          padding-top: 76px;
          padding-bottom: 190px;
        }
        @media (min-width: 768px) {
          .chat-scroll-container {
            padding-bottom: 130px;
          }
        }
        .chat-sidebar-overlay {
          position: fixed; inset: 0; background: rgba(0,0,0,0.6); z-index: 199;
          backdrop-filter: blur(2px); animation: sidebarFadeIn 0.2s ease;
        }
        @keyframes sidebarFadeIn { from { opacity: 0 } to { opacity: 1 } }
        .chat-history-sidebar {
          width: 260px; background: ${theme.barBg}; border-right: 1px solid ${theme.barBorder};
          display: flex; flex-direction: column; overflow: hidden; flex-shrink: 0; z-index: 200;
        }
        .chat-history-sidebar.desktop { display: none; }
        .chat-history-sidebar.mobile {
          position: fixed; top: 0; left: 0; bottom: 0; width: 280px; max-width: 85vw;
          transform: translateX(-100%); transition: transform 0.3s cubic-bezier(0.4,0,0.2,1); box-shadow: none;
        }
        .chat-history-sidebar.mobile.open { transform: translateX(0); box-shadow: 8px 0 32px rgba(0,0,0,0.4); }
        .chat-history-list { flex: 1; overflow-y: auto; padding: 8px; scrollbar-width: thin; scrollbar-color: rgba(245,158,11,0.25) transparent; }
        .chat-history-list::-webkit-scrollbar { width: 3px; }
        .chat-history-list::-webkit-scrollbar-thumb { background: rgba(245,158,11,0.25); border-radius: 2px; }
        .chat-history-item { display: flex; align-items: center; gap: 10px; padding: 10px; border-radius: 8px; cursor: pointer; transition: background 0.15s; margin-bottom: 2px; }
        .chat-history-item:hover { background: ${isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'}; }
        .chat-history-item.active { background: ${theme.accentBg}; border: 1px solid ${theme.accentBorder}; }
        .chat-history-item .delete-btn { opacity: 0; background: none; border: none; color: #64748b; font-size: 12px; cursor: pointer; padding: 4px; border-radius: 4px; transition: all 0.15s; flex-shrink: 0; }
        .chat-history-item:hover .delete-btn { opacity: 1; }
        .chat-history-item .delete-btn:hover { color: #f87171; background: rgba(239,68,68,0.1); }

        @media (max-width: 767px) {
          .mobile-sub-header {
            display: none !important;
          }
          .mobile-compact-welcome {
            padding-top: 2.5rem !important;
            padding-bottom: 2rem !important;
            justify-content: flex-start !important;
            height: 100% !important;
          }
          .mobile-chips-container {
            display: flex !important;
            flex-direction: row !important;
            flex-wrap: nowrap !important;
            overflow-x: auto !important;
            width: 100% !important;
            padding-bottom: 0.75rem !important;
            scrollbar-width: none !important;
          }
          .mobile-chips-container::-webkit-scrollbar {
            display: none !important;
          }
          .mobile-chip {
            flex-shrink: 0 !important;
          }
        }
        @media (min-width: 768px) {
          .chat-input-dock {
            bottom: 24px !important;
            left: calc(240px + 24px) !important;
            right: 24px !important;
            max-width: 780px !important;
            margin-left: auto !important;
            margin-right: auto !important;
          }
        }
      `}</style>

      {/* ── Overlay (mobile only) ──────────────────────────────────── */}
      {isMobile && historyOpen && (
        <div className="chat-sidebar-overlay" onClick={() => setHistoryOpen(false)} />
      )}

      {/* ── Chat History Sidebar ───────────────────────────────────── */}
      <aside className={`chat-history-sidebar ${isMobile ? 'mobile' : 'desktop'} ${historyOpen ? 'open' : ''}`}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 16px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)', flexShrink: 0 }}>
          <span style={{ fontFamily: "'Inter', monospace", fontSize: '11px', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '1.5px' }}>Chat History</span>
          {isMobile && (
            <button onClick={() => setHistoryOpen(false)} style={{ width: 28, height: 28, borderRadius: 6, background: 'rgba(255,255,255,0.06)', border: 'none', color: '#64748b', fontSize: 13, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
          )}
        </div>
        <button onClick={startNewChat} style={{ margin: '12px', padding: '10px 14px', background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.28)', borderRadius: 8, color: '#F59E0B', fontFamily: "'Inter', sans-serif", fontSize: 12, fontWeight: 600, cursor: 'pointer', textAlign: 'left' as const, flexShrink: 0 }}>
          <Plus className="w-3.5 h-3.5 inline mr-1.5" style={{ verticalAlign: 'middle' }} />New Chat
        </button>
        <div className="chat-history-list">
          {privacy?.incognitoMode && (
            <div style={{ margin: '0 4px 10px', padding: '10px 12px', borderRadius: 10, background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.25)', color: '#FCD34D', fontSize: 11 }}>
              Incognito Mode is active. New chats are not saved to history.
            </div>
          )}
          {privacy?.hideHistory && !historyRevealed ? (
            <div style={{ padding: '28px 16px', textAlign: 'center' }}>
              <ShieldCheck className="w-8 h-8 mx-auto mb-3" style={{ color: '#F59E0B' }} />
              <p style={{ fontSize: 13, fontWeight: 600, color: '#e2e8f0', marginBottom: 6 }}>Chat history is hidden</p>
              <p style={{ fontSize: 11, color: '#64748b', marginBottom: 14 }}>
                Hide History is enabled in Privacy &amp; Security.
              </p>
              <button
                type="button"
                onClick={() => setHistoryRevealed(true)}
                style={{
                  padding: '6px 12px',
                  borderRadius: 8,
                  background: 'rgba(245,158,11,0.14)',
                  border: '1px solid rgba(245,158,11,0.3)',
                  color: '#F59E0B',
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Reveal Temporarily
              </button>
            </div>
          ) : sessions.length === 0 ? (
            <div style={{ padding: '32px 16px', textAlign: 'center' }}>
              <MessageSquare className="w-8 h-8 mx-auto mb-3" style={{ color: '#334155' }} />
              <p style={{ fontSize: 14, color: '#94a3b8', marginBottom: 6 }}>No previous chats</p>
              <span style={{ fontSize: 11, color: '#475569' }}>Start a conversation with Auri</span>
            </div>
          ) : (
            sessions.map(chat => (
              <div key={chat.id} className={`chat-history-item ${activeSessionId === chat.id ? 'active' : ''}`} onClick={() => handleChatSelect(chat.id)}>
                <div style={{ width: 30, height: 30, borderRadius: 6, background: activeSessionId === chat.id ? 'rgba(245,158,11,0.2)' : 'rgba(245,158,11,0.08)', color: '#F59E0B', fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>✦</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontSize: 13, color: activeSessionId === chat.id ? '#FCD34D' : '#e2e8f0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', margin: '0 0 2px', lineHeight: '1.4' }}>{chat.title || 'New conversation'}</p>
                  <span style={{ fontSize: 10, color: '#64748b' }}>{formatChatDate((chat as any).lastUpdated)}</span>
                </div>
                <button className="delete-btn" onClick={(e) => deleteSession(e, chat.id)} aria-label="Delete chat">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
        {sessions.length > 0 && (
          <button onClick={clearAllSessions} style={{ margin: '8px 12px 12px', padding: '8px', background: 'none', border: '1px solid rgba(239,68,68,0.15)', borderRadius: 6, color: '#64748b', fontSize: 10, cursor: 'pointer', textAlign: 'center' as const }}>Clear all chats</button>
        )}
      </aside>

      {/* ── Main Chat Area ────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col h-full relative min-w-0">

        {/* Single compact mobile top bar (AI Chat page only) */}
        {isMobile && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0 14px',
              background: theme.barBg,
              borderBottom: `1px solid ${theme.barBorder}`,
              flexShrink: 0,
              height: 52,
              position: 'relative',
              zIndex: 20,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <button
                onClick={() => setHistoryOpen(true)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'none',
                  border: 'none',
                  color: theme.heading,
                  cursor: 'pointer',
                  padding: 6,
                  borderRadius: 8,
                }}
                aria-label="Open chat history and new chat"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <AuriLogo size={28} variant={theme.logoVariant} />
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 15, fontWeight: 700, color: theme.heading, letterSpacing: '-0.01em' }}>
                    Auri
                  </span>
                  {privacy?.incognitoMode && (
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 600,
                        color: theme.accent,
                        background: theme.accentBg,
                        border: `1px solid ${theme.accentBorder}`,
                        borderRadius: 999,
                        padding: '2px 8px',
                      }}
                    >
                      Incognito
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              onClick={onOpenProfileMenu}
              aria-label="Open user menu"
              className="w-8 h-8 rounded-lg overflow-hidden flex items-center justify-center hover:opacity-90 transition-opacity"
              style={{ border: `1px solid ${theme.barBorder}` }}
            >
              <Avatar
                email={user?.email}
                name={user?.name}
                photoURL={user?.photoURL}
                size={32}
                className="rounded-lg"
              />
            </button>
          </div>
        )}

        {/* ── Sleek Top Header with Visual Separator ────────────────── */}
        <div
          className="hidden md:flex items-center justify-between px-6 py-4 flex-shrink-0 mobile-sub-header"
          style={{
            borderBottom: 'none',
            background: isDark ? 'rgba(11,13,24,0.85)' : 'rgba(250,248,245,0.85)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            boxShadow: 'none',
            position: 'relative',
            zIndex: 20,
          }}
        >
          <div className="max-w-[780px] w-full mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: isDark ? 'linear-gradient(135deg, #F59E0B, #D95D24)' : '#D95D24' }}>
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <span className="text-sm font-semibold tracking-wide" style={{ color: theme.heading }}>Auri AI Assistant</span>
          </div>
          {privacy?.incognitoMode && (
            <span className="text-xs font-semibold px-3 py-1 rounded-full" style={{ color: theme.accent, background: theme.accentBg, border: `1px solid ${theme.accentBorder}` }}>
              Incognito Active
            </span>
          )}
        </div>
        </div>

        {/* ── Messages or Welcome ──────────────────────────────────────── */}
        {!showMessages ? (
          /* Welcome screen */
          <div className="flex-1 flex flex-col items-center justify-center p-4 md:p-6 overflow-y-auto mobile-compact-welcome">
            <div className="w-full max-w-2xl mx-auto flex flex-col justify-between h-full md:h-auto">
              <motion.div
                className="text-center mb-4 md:mb-8 shrink-0"
                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
              >
                <div className="flex items-center justify-center mb-3 md:mb-5">
                  <div
                    className="w-12 h-12 md:w-16 md:h-16 rounded-2xl flex items-center justify-center"
                    style={{
                      background: isDark ? 'linear-gradient(135deg, #F59E0B 0%, #D95D24 100%)' : '#D95D24',
                      boxShadow: isDark ? '0 0 36px rgba(245,158,11,0.28)' : '0 8px 24px rgba(217,93,36,0.22)',
                    }}
                  >
                    <Sparkles className="w-6 h-6 md:w-8 md:h-8 text-white" />
                  </div>
                </div>
                <h1 className="text-xl md:text-3xl font-bold mb-1.5 md:mb-2" style={{ color: theme.heading }}>{greeting}</h1>
                <p className="text-xs md:text-base" style={{ color: theme.muted }}>How can I assist you today?</p>
              </motion.div>

              {/* Bottom input section pushed down on mobile */}
              <div className="flex flex-col mt-auto w-full space-y-3 shrink-0 pb-1">
                {/* Quick-action prompt pills ABOVE the input bar */}
                <motion.div
                  className="flex overflow-x-auto whitespace-nowrap gap-2 pb-1 px-0.5 w-full scrollbar-none mobile-chips-container"
                  style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }}
                >
                  {SUGGESTION_CHIPS.map((chip) => {
                    const Icon = chip.icon;
                    return (
                      <motion.button
                        key={chip.id}
                        onClick={() => handleChipClick(chip)}
                        whileHover={{ scale: 1.03, y: -1 }}
                        whileTap={{ scale: 0.97 }}
                        className="flex-shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-medium transition-all mobile-chip"
                        style={{
                          background: theme.pillBg,
                          border: `1px solid ${theme.pillBorder}`,
                          color: theme.heading,
                          boxShadow: isDark ? 'none' : '0 2px 8px rgba(0,0,0,0.04)',
                        }}
                      >
                        <Icon className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                        {chip.label}
                      </motion.button>
                    );
                  })}
                </motion.div>

                {/* Center input on welcome */}
                <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.5 }}>
                  <InputBar
                    input={input} setInput={setInput} textareaRef={textareaRef}
                    selectedFiles={selectedFiles}
                    onRemoveFile={i => setSelectedFiles(prev => prev.filter((_, idx) => idx !== i))}
                    fileInputRef={fileInputRef} onFileSelect={handleFileSelect}
                    onSend={handleSend} isLoading={isLoading} onStop={stopGeneration}
                    isDark={isDark} aiRemaining={aiRemaining}
                  />
                </motion.div>
              </div>
            </div>
          </div>
        ) : (
          /* Messages */
          <>
            <div
              ref={scrollContainerRef}
              onScroll={handleScroll}
              className="chat-scroll-container absolute inset-0 h-[100dvh] overflow-y-auto"
              style={{
                scrollbarWidth: 'thin',
                scrollbarColor: 'rgba(255,255,255,0.06) transparent',
              }}
            >
              <div className="max-w-[780px] mx-auto px-4 py-6 space-y-6">
                <AnimatePresence initial={false}>
                  {messages.map((msg, idx) => {
                    const isLast = idx === messages.length - 1;
                    const isLastAssistant = isLast && msg.role === 'assistant' && !isLoading;
                    return (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.35, ease: 'easeOut' }}
                        className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        {msg.role === 'assistant' && (
                          <div className="flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center mr-3 mt-0.5"
                            style={{ background: '#D95D24', boxShadow: 'none' }}>
                            <Sparkles className="w-3.5 h-3.5 text-white" />
                          </div>
                        )}
                        <div className={`flex flex-col gap-1 group ${msg.role === 'user' ? 'max-w-[75%]' : 'max-w-[85%]'}`}>
                          <div
                            className={msg.role === 'user' ? 'px-4 py-3' : 'p-0'}
                            style={msg.role === 'user' ? {
                              background: isDark ? 'rgba(245,158,11,0.12)' : 'rgba(217,93,36,0.09)',
                              border: isDark ? '1px solid rgba(245,158,11,0.18)' : '1px solid rgba(217,93,36,0.14)',
                              color: isDark ? '#F8FAFC' : '#111625',
                              borderRadius: '20px 20px 4px 20px',
                              padding: '11px 16px',
                              boxShadow: 'none',
                            } : {
                              background: 'transparent',
                              border: 'none',
                              boxShadow: 'none',
                            }}
                          >
                            {msg.role === 'user' ? (
                              <p className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: isDark ? '#F8FAFC' : '#111625' }}>{msg.content}</p>
                            ) : (
                              <div className="text-sm">
                                <MarkdownContent content={msg.content} isDark={isDark} />
                              </div>
                            )}
                            {msg.files && msg.files.length > 0 && (
                              <div className="flex flex-wrap gap-2 mt-2">
                                {msg.files.map((f: any, fi: number) =>
                                  f.dataUrl ? (
                                    <div key={fi} className="rounded-xl overflow-hidden border border-white/15 bg-black/20 max-w-[180px]">
                                      <img src={f.dataUrl} alt={f.name || 'Attachment'} className="w-full h-24 object-cover" />
                                      <div className="px-2 py-1 text-[10px] truncate text-white/85">{f.name || 'Photo'}</div>
                                    </div>
                                  ) : (
                                    <div key={fi} className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg" style={{ background: 'rgba(255,255,255,0.12)' }}>
                                      {f.type?.startsWith('image/') ? <ImageIcon className="w-4 h-4 text-amber-300" /> : <FileText className="w-4 h-4 text-amber-300" />}
                                      <span className="text-xs truncate max-w-[140px]" style={{ color: '#fff' }}>{f.name || 'Attachment'}</span>
                                      {f.size ? <span className="text-[10px] text-white/70">{formatFileSize(f.size)}</span> : null}
                                    </div>
                                  )
                                )}
                                </div>
                            )}
                            
                            {/* Message-level copy button for AI responses */}
                            {msg.role === 'assistant' && (
                              <MsgCopyButton content={msg.content} />
                            )}
                          </div>

                          {/* Compact AI-suggested Task / Meeting preview cards */}
                          {msg.role === 'assistant' && Array.isArray(msg.suggestedActions) && msg.suggestedActions.length > 0 && (
                            <div className="mt-2 space-y-2">
                              {msg.suggestedActions.map((act: any) => {
                                const isTask = act.type === 'CREATE_TASK';
                                const title = act.payload?.title || (isTask ? 'Suggested Task' : 'Suggested Meeting');
                                const meta = isTask
                                  ? `Due: ${act.payload?.dueDate || 'Today'} • Priority: ${act.payload?.priority || 'medium'}`
                                  : `${act.payload?.date || 'Today'} at ${act.payload?.time || '10:00 AM'} • ${act.payload?.duration || '1h'}`;
                                return (
                                  <div
                                    key={act.id}
                                    className="rounded-xl p-3.5 flex items-center justify-between gap-3"
                                    style={{
                                      background: '#111625',
                                      border: '1px solid rgba(245,158,11,0.28)',
                                    }}
                                  >
                                    <div className="flex items-start gap-2.5 min-w-0">
                                      <div
                                        className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5"
                                        style={{ background: 'rgba(245,158,11,0.14)', color: '#F59E0B' }}
                                      >
                                        {isTask ? <CheckSquare className="w-4 h-4" /> : <Calendar className="w-4 h-4" />}
                                      </div>
                                      <div className="min-w-0">
                                        <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: '#F59E0B' }}>
                                          {isTask ? 'Suggested Task' : 'Suggested Meeting'}
                                        </span>
                                        <p className="text-xs font-semibold text-slate-100 truncate">{title}</p>
                                        <p className="text-[11px] text-slate-400 truncate">{meta}</p>
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      disabled={act.approved}
                                      onClick={() => handleApproveAction(idx, act.id)}
                                      className="flex-shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1"
                                      style={
                                        act.approved
                                          ? { background: 'rgba(34,197,94,0.15)', color: '#4ade80', border: '1px solid rgba(34,197,94,0.3)' }
                                          : { background: '#D95D24', color: '#ffffff' }
                                      }
                                    >
                                      {act.approved ? (
                                        <>
                                          <Check className="w-3.5 h-3.5" /> Saved
                                        </>
                                      ) : (
                                        'Approve & Save'
                                      )}
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Regenerate button — under last assistant message */}
                          {isLastAssistant && (
                            <motion.button
                              initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
                              onClick={regenerate}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium self-start transition-all"
                              style={{ color: '#475569', background: 'transparent' }}
                              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.05)'; (e.currentTarget as HTMLElement).style.color = '#94a3b8'; }}
                              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = '#475569'; }}
                            >
                              <RefreshCw className="w-3 h-3" /> Regenerate
                            </motion.button>
                          )}

                          {/* Email confirmation card — shown after SEND_EMAIL action */}
                          {isLastAssistant && pendingEmail && (
                            <motion.div
                              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
                              className="mt-3 rounded-2xl overflow-hidden self-stretch"
                              style={{ background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.22)' }}
                            >
                              <div className="px-4 py-3 flex items-center gap-2" style={{ borderBottom: '1px solid rgba(245,158,11,0.14)', background: 'rgba(245,158,11,0.08)' }}>
                                <Mail className="w-4 h-4" style={{ color: '#F59E0B' }} />
                                <span className="text-xs font-semibold" style={{ color: '#FCD34D' }}>Email Draft — Review before sending</span>
                              </div>
                              <div className="px-4 py-3 space-y-2 text-xs" style={{ color: '#94a3b8' }}>
                                <div><span className="font-medium" style={{ color: '#e2e8f0' }}>To:</span> {pendingEmail.to}</div>
                                <div><span className="font-medium" style={{ color: '#e2e8f0' }}>Subject:</span> {pendingEmail.subject}</div>
                                <div className="pt-1" style={{ color: '#cbd5e1', lineHeight: '1.6', whiteSpace: 'pre-wrap' }}>{pendingEmail.body}</div>
                              </div>
                              {emailSentMsg ? (
                                <div className="px-4 py-3 text-xs font-medium flex items-center gap-2" style={{ color: '#4ade80', background: 'rgba(34,197,94,0.06)' }}>
                                  <Check className="w-4 h-4" /> {emailSentMsg}
                                </div>
                              ) : (
                                <div className="px-4 py-3 flex items-center gap-2" style={{ borderTop: '1px solid rgba(99,102,241,0.12)' }}>
                                  {!gmailEmail ? (
                                    <p className="text-xs" style={{ color: '#f87171' }}>⚠️ Gmail not connected. Go to the Email tab to connect first.</p>
                                  ) : (
                                    <>
                                      <motion.button
                                        whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                                        disabled={sendingEmail}
                                        onClick={async () => {
                                          if (!pendingEmail || !gmailEmail) return;
                                          setSendingEmail(true);
                                          try {
                                            const token = localStorage.getItem('authToken');
                                            const r = await fetch(`${API_BASE}/api/ama/send-email`, {
                                              method: 'POST',
                                              headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
                                              body: JSON.stringify({ gmailEmail, ...pendingEmail }),
                                            });
                                            const d = await r.json();
                                            if (r.ok) {
                                              setEmailSentMsg(`✅ Sent to ${pendingEmail.to}`);
                                              setPendingEmail(null);
                                            } else {
                                              setEmailSentMsg(`❌ ${d.message || 'Send failed'}`);
                                            }
                                          } catch (e: any) {
                                            setEmailSentMsg(`❌ Network error: ${e.message}`);
                                          } finally {
                                            setSendingEmail(false);
                                          }
                                        }}
                                        className="px-4 py-1.5 rounded-lg text-xs font-semibold transition-all disabled:opacity-50"
                                        style={{ background: 'linear-gradient(135deg, #F59E0B, #D95D24)', color: '#fff' }}
                                      >
                                        {sendingEmail ? 'Sending…' : '🚀 Send Email'}
                                      </motion.button>
                                      <motion.button
                                        whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                                        onClick={() => { setPendingEmail(null); setEmailSentMsg(''); }}
                                        className="px-4 py-1.5 rounded-lg text-xs font-medium transition-all"
                                        style={{ background: 'rgba(239,68,68,0.1)', color: '#f87171', border: '1px solid rgba(239,68,68,0.2)' }}
                                      >
                                        Cancel
                                      </motion.button>
                                    </>
                                  )}
                                </div>
                              )}
                            </motion.div>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>

                {/* Streaming message */}
                {(isLoading || streamingContent) && (
                  <motion.div
                    initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                    className="flex justify-start"
                  >
                    <div className="flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center mr-3 mt-0.5"
                      style={{ background: '#D95D24', boxShadow: 'none' }}>
                      <Sparkles className="w-3.5 h-3.5 text-white" />
                    </div>
                    <div
                      className="p-0 max-w-[85%]"
                      style={{
                        background: 'transparent',
                        border: 'none',
                        boxShadow: 'none',
                      }}
                    >
                      {streamingContent ? (
                        <div className="text-sm">
                          <MarkdownContent content={streamingContent} isDark={isDark} />
                          <motion.span
                            className="inline-block w-0.5 h-4 ml-0.5 rounded-full align-middle"
                            style={{ background: '#F59E0B' }}
                            animate={{ opacity: [1, 0] }}
                            transition={{ duration: 0.7, repeat: Infinity }}
                          />
                        </div>
                      ) : (
                        <TypingIndicator />
                      )}
                    </div>
                  </motion.div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </div>

            {/* Scroll-to-bottom button */}
            <AnimatePresence>
              {showScrollBtn && (
                <motion.button
                  initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}
                  onClick={() => { setUserScrolled(false); scrollToBottom(true); }}
                  className="absolute bottom-36 right-6 w-9 h-9 rounded-full flex items-center justify-center shadow-lg z-10"
                  style={{ background: 'rgba(217,93,36,0.92)', color: '#fff', backdropFilter: 'blur(8px)' }}
                >
                  <ChevronDown className="w-4 h-4" />
                </motion.button>
              )}
            </AnimatePresence>

            {/* Frosted input dock */}
            <div
              className="chat-input-dock px-4 pb-4 pt-2.5"
              style={{
                position: 'fixed',
                bottom: 'calc(88px + env(safe-area-inset-bottom))',
                left: '16px',
                right: '16px',
                zIndex: 40,
                paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))',
              }}
            >
              <div className="max-w-[780px] mx-auto">
                {/* Horizontal scrollable quick-action prompt pills above input */}
                <div
                  className="flex overflow-x-auto whitespace-nowrap gap-2 pb-2.5 scrollbar-none"
                  style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                >
                  {SUGGESTION_CHIPS.map((chip) => {
                    const Icon = chip.icon;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => handleChipClick(chip)}
                        className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all"
                        style={{
                          background: isDark ? 'rgba(11,13,24,0.78)' : 'rgba(250,248,245,0.78)',
                          border: `1px solid ${theme.pillBorder}`,
                          color: theme.heading,
                          backdropFilter: 'blur(16px)',
                          WebkitBackdropFilter: 'blur(16px)',
                        }}
                      >
                        <Icon className="w-3 h-3" style={{ color: theme.accent }} />
                        {chip.label}
                      </button>
                    );
                  })}
                </div>
                <InputBar
                  input={input} setInput={setInput} textareaRef={textareaRef}
                  selectedFiles={selectedFiles}
                  onRemoveFile={i => setSelectedFiles(prev => prev.filter((_, idx) => idx !== i))}
                  fileInputRef={fileInputRef} onFileSelect={handleFileSelect}
                  onSend={handleSend} isLoading={isLoading} onStop={stopGeneration}
                  isDark={isDark}
                />
              </div>
            </div>
            <div
              aria-hidden="true"
              style={{
                position: 'fixed',
                left: 0,
                right: 0,
                bottom: 0,
                height: '160px',
                pointerEvents: 'none',
                zIndex: 30,
                background: isDark
                  ? 'linear-gradient(to top, #0B0D18 25%, transparent 100%)'
                  : 'linear-gradient(to top, rgba(250,248,245,0.92) 25%, transparent 100%)',
              }}
            />
          </>
        )}
      </div>
    </div>
  );
}

// ── InputBar ──────────────────────────────────────────────────────────────────
function InputBar({
  input, setInput, textareaRef, selectedFiles, onRemoveFile,
  fileInputRef, onFileSelect, onSend, isLoading, onStop, isDark = true, aiRemaining = DAILY_AI_LIMIT,
}: {
  input: string;
  setInput: (v: string) => void;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  selectedFiles: ChatAttachment[];
  onRemoveFile: (i: number) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSend: () => void;
  isLoading: boolean;
  onStop: () => void;
  isDark?: boolean;
  aiRemaining?: number;
}) {
  const [isListening, setIsListening] = useState(false);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const attachMenuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!attachMenuOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (attachMenuContainerRef.current && !attachMenuContainerRef.current.contains(e.target as Node)) {
        setAttachMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAttachMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [attachMenuOpen]);

  const handleVoice = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { alert('Voice recognition not supported in this browser.'); return; }
    const rec = new SR();
    rec.continuous = false; rec.interimResults = false; rec.lang = 'en-US';
    rec.onstart = () => setIsListening(true);
    rec.onresult = (e: any) => { const t = e.results[0][0].transcript; setInput(input + (input ? ' ' : '') + t); };
    rec.onerror = rec.onend = () => setIsListening(false);
    rec.start();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (!isLoading) onSend(); }
  };

  return (
    <>
      {selectedFiles.length > 0 && (
        <div className="mb-2.5 flex flex-wrap gap-2">
          {selectedFiles.map((f, i) => (
            <div
              key={i}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs"
              style={{
                background: 'rgba(17,22,37,0.95)',
                border: '1px solid rgba(245,158,11,0.28)',
                color: '#e2e8f0',
              }}
            >
              {f.dataUrl ? (
                <img src={f.dataUrl} alt={f.name} className="w-8 h-8 rounded-lg object-cover flex-shrink-0 border border-white/10" />
              ) : (
                <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(245,158,11,0.14)' }}>
                  <FileText className="w-3.5 h-3.5" style={{ color: '#F59E0B' }} />
                </div>
              )}
              <div className="min-w-0 max-w-[130px]">
                <p className="truncate font-medium text-xs text-slate-100">{f.name}</p>
                {f.size ? <p className="text-[10px] text-slate-400">{formatFileSize(f.size)}</p> : null}
              </div>
              <button
                type="button"
                onClick={() => onRemoveFile(i)}
                aria-label={`Remove ${f.name}`}
                className="p-0.5 rounded-full hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div
        className="flex items-end gap-2 rounded-2xl px-3 py-2 relative"
        style={{
          background: isDark ? 'rgba(11,13,24,0.78)' : 'rgba(250,248,245,0.78)',
          border: isDark ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(0,0,0,0.08)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          boxShadow: isDark ? '0 8px 32px rgba(0,0,0,0.45)' : '0 4px 20px rgba(0,0,0,0.06)',
        }}
      >
        {/* Hidden native pickers for Photo, Camera, and File */}
        <input type="file" ref={photoInputRef} accept="image/*" multiple onChange={onFileSelect} className="hidden" />
        <input type="file" ref={cameraInputRef} accept="image/*" capture="environment" onChange={onFileSelect} className="hidden" />
        <input
          type="file"
          ref={fileInputRef}
          accept=".pdf,.doc,.docx,.txt,.csv,.xlsx,.xls,application/pdf,text/plain"
          multiple
          onChange={onFileSelect}
          className="hidden"
        />

        <div ref={attachMenuContainerRef} className="relative flex-shrink-0 mb-0.5">
          {attachMenuOpen && (
            <div
              className="absolute bottom-full left-0 mb-2.5 w-44 rounded-2xl p-1.5 shadow-2xl z-50"
              style={{
                background: '#111625',
                border: '1px solid rgba(245,158,11,0.25)',
                boxShadow: '0 12px 32px rgba(0,0,0,0.65)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setAttachMenuOpen(false);
                  photoInputRef.current?.click();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors text-left"
              >
                <ImageIcon className="w-4 h-4 text-[#F59E0B]" />
                <span>Photo</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAttachMenuOpen(false);
                  cameraInputRef.current?.click();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors text-left"
              >
                <Camera className="w-4 h-4 text-[#F59E0B]" />
                <span>Camera</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAttachMenuOpen(false);
                  fileInputRef.current?.click();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors text-left"
              >
                <FolderOpen className="w-4 h-4 text-[#F59E0B]" />
                <span>File</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setAttachMenuOpen(prev => !prev)}
            className={`p-2 rounded-xl transition-all ${attachMenuOpen ? 'text-[#F59E0B] bg-white/10' : 'text-slate-400 hover:text-amber-400'}`}
            title="Attach Photo, Camera, or File"
            aria-label="Attach Photo, Camera, or File"
          >
            <Paperclip className="w-5 h-5" />
          </button>
        </div>

        <textarea
          id="chat-input"
          ref={textareaRef}
          rows={1}
          maxLength={MAX_CHAT_CHARS}
          value={input}
          onChange={e => setInput(e.target.value.slice(0, MAX_CHAT_CHARS))}
          onKeyDown={handleKeyDown}
          placeholder={aiRemaining <= 0 ? 'Daily AI limit reached — resets in 24 hours' : 'Ask Auri anything…'}
          disabled={(isLoading && !input) || aiRemaining <= 0}
          className="flex-1 py-2 bg-transparent focus:outline-none text-sm resize-none overflow-hidden"
          style={{
            color: isDark ? '#f8fafc' : '#111625',
            minHeight: '36px',
            maxHeight: '140px',
            lineHeight: '1.5',
            caretColor: isDark ? '#F59E0B' : '#D95D24',
          }}
        />

        <button
          onClick={handleVoice}
          className={`p-2 rounded-xl flex-shrink-0 mb-0.5 transition-all ${isListening ? 'animate-pulse text-red-500' : 'text-slate-400 hover:text-amber-400'}`}
          title="Voice input"
        >
          <Mic className="w-5 h-5" />
        </button>

        {isLoading ? (
          <motion.button
            onClick={onStop}
            whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
            className="flex-shrink-0 mb-0.5 w-9 h-9 rounded-xl flex items-center justify-center transition-all"
            style={{ background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171' }}
            title="Stop generation"
          >
            <Square className="w-4 h-4 fill-current" />
          </motion.button>
        ) : (
          <motion.button
            id="chat-send-btn"
            onClick={onSend}
            disabled={!input.trim() && selectedFiles.length === 0}
            whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
            className="flex-shrink-0 mb-0.5 w-9 h-9 rounded-xl flex items-center justify-center transition-all disabled:opacity-30 disabled:cursor-not-allowed"
            style={{
              background: isDark ? 'linear-gradient(135deg, #F59E0B, #D95D24)' : '#D95D24',
              boxShadow: isDark ? '0 4px 16px rgba(245,158,11,0.35)' : '0 4px 14px rgba(217,93,36,0.28)',
              color: '#fff',
            }}
            title="Send"
          >
            <Send className="w-4 h-4" />
          </motion.button>
        )}
      </div>
      <div className="flex items-center justify-between text-[11px] mt-2 px-1" style={{ color: isDark ? '#64748B' : '#94A3B8' }}>
        <span>
          {aiRemaining <= 0 ? (
            <span style={{ color: '#D95D24', fontWeight: 600 }}>Daily limit reached (0/25). Resets in 24h.</span>
          ) : (
            `${aiRemaining}/${DAILY_AI_LIMIT} messages left today`
          )}
        </span>
        <span>
          {input.length > 3200 ? `${input.length}/${MAX_CHAT_CHARS}` : 'Auri can make mistakes.'}
        </span>
      </div>
    </>
  );
}
