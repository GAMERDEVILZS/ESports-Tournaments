import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronRight,
  Circle,
  Compass,
  Copy,
  ExternalLink,
  Gamepad2,
  KeyRound,
  MessageSquareText,
  Mic,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Swords,
  ThumbsDown,
  ThumbsUp,
  Trophy,
  UserCircle2,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import guideAvatar from '../../assets/images/fraggrid_guide_avatar_1797704314474.jpg';
import { authedFetch } from '../../lib/apiClient';
import type { AppView, LinkedGameAccounts, UserProfile, UserRole } from '../../types/esports';
import { getRoleMeta, isStaffRole } from '../../utils/roles';

interface FragGridGuideProps {
  user: UserProfile;
  activeView: AppView;
  linkedAccounts: LinkedGameAccounts;
  squadCount: number;
  joinedCount: number;
  onNavigate: (view: AppView) => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  failed?: boolean;
  errorText?: string;
  reaction?: 'up' | 'down';
  animate?: boolean;
}

interface QuickActionCard {
  label: string;
  prompt: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
}

interface TourStep {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  bullets: string[];
  actionLabel?: string;
  targetView?: AppView;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
  glowClass: string;
}

const TYPING_PHRASES = [
  'Checking your steps…',
  'Matching your account role…',
  'Preparing quick actions…',
];

const VIEW_LABELS: Record<AppView, string> = {
  feed: 'Tournaments',
  lobby: 'Lobby',
  squads: 'Squads',
  profile: 'Profile',
  admin: 'Staff Panel',
};

const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    title: 'Welcome to FragGrid',
    subtitle: 'Step 1 of 6 · Getting Started',
    description:
      'Your verified esports hub for BGMI, Free Fire MAX, and Clash of Clans custom tournaments, squad rosters, and live match lobbies.',
    bullets: [
      'Every account is secured with verified Google Sign-In.',
      'Your role badge sits right beside your handle in the header.',
      'Open this Guide anytime for instant step-by-step coaching.',
    ],
    actionLabel: 'Browse Tournaments',
    targetView: 'feed',
    icon: ShieldCheck,
    accentClass: 'text-cyan-300 border-cyan-400/40 bg-cyan-400/12',
    glowClass: 'from-cyan-500/25 via-sky-500/10 to-transparent',
  },
  {
    id: 'profile',
    title: 'Complete Profile & Avatar',
    subtitle: 'Step 2 of 6 · Identity Setup',
    description:
      'Set your player handle, city/state, and bio so teammates and organizers spot you fast.',
    bullets: [
      'Pick Initials, your Google photo, or 6 esports avatars.',
      'Paste any direct image link, Google Drive, or Dropbox link.',
      'Hit Save Profile to sync everywhere instantly.',
    ],
    actionLabel: 'Open Profile',
    targetView: 'profile',
    icon: UserCircle2,
    accentClass: 'text-violet-300 border-violet-400/40 bg-violet-500/12',
    glowClass: 'from-violet-500/25 via-indigo-500/10 to-transparent',
  },
  {
    id: 'link-games',
    title: 'Link & Verify Your Game ID',
    subtitle: 'Step 3 of 6 · Required Before Matches',
    description:
      'Bind your real in-game account once so every tournament slot stays fair and duplicate-free.',
    bullets: [
      'BGMI & Free Fire MAX: Copy your Bio Code into your in-game bio, then upload a clear screenshot with UID, IGN, and Bio Code.',
      'Clash of Clans: Enter your #PlayerTag and API Token, then tap Recheck ID anytime to refresh stats.',
      'Switching accounts? Tap Unlink (2-step confirm) to release the ID lock.',
    ],
    actionLabel: 'Link Game IDs',
    targetView: 'profile',
    icon: Gamepad2,
    accentClass: 'text-emerald-300 border-emerald-400/40 bg-emerald-500/12',
    glowClass: 'from-emerald-500/25 via-teal-500/10 to-transparent',
  },
  {
    id: 'squads',
    title: 'Build Your Squad',
    subtitle: 'Step 4 of 6 · Roster Setup',
    description:
      'Save a squad roster once and reuse it whenever you join Solo, Duo, Trio, or Squad tournaments.',
    bullets: [
      'Choose a squad name, short tag (up to 6 chars), and game.',
      'Add up to 4 teammates with their IGN and numeric UID.',
      'Track each teammate’s verification badge on the card.',
    ],
    actionLabel: 'Open Squads',
    targetView: 'squads',
    icon: Users,
    accentClass: 'text-amber-300 border-amber-400/40 bg-amber-400/12',
    glowClass: 'from-amber-500/25 via-orange-500/10 to-transparent',
  },
  {
    id: 'lobby',
    title: 'Join Events & Match Lobby',
    subtitle: 'Step 5 of 6 · Match Day',
    description:
      'Register from the feed, then track live countdowns, room passwords, and points tables inside Lobby.',
    bullets: [
      'Room ID & Password unlock 15 minutes before match start.',
      'Read pinned Official Announcements for rule updates.',
      'Try Voice Translate in Lobby for 25-language squad chat.',
    ],
    actionLabel: 'Open Match Lobby',
    targetView: 'lobby',
    icon: Swords,
    accentClass: 'text-cyan-300 border-cyan-400/40 bg-cyan-400/12',
    glowClass: 'from-cyan-500/25 via-emerald-500/10 to-transparent',
  },
  {
    id: 'audio-help',
    title: 'Audio Console & Assistant',
    subtitle: 'Step 6 of 6 · Ready to Compete',
    description:
      'Toggle tactile clicks and ambient lobby music from the header, and chat with your helper bot anytime about anything.',
    bullets: [
      'Tap Audio in the header to switch Neon Grid, Tactical Lobby, or Arena Hype.',
      'Tap the glowing Guide avatar bottom-left for step-by-step answers.',
      'You’re locked in — good luck out there!',
    ],
    icon: Volume2,
    accentClass: 'text-emerald-300 border-emerald-400/40 bg-emerald-500/12',
    glowClass: 'from-emerald-500/25 via-cyan-500/10 to-transparent',
  },
];

function formatNowTime(): string {
  try {
    return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

function getQuickActionCards(role: UserRole): QuickActionCard[] {
  const playerCards: QuickActionCard[] = [
    {
      label: 'Bio Code Check',
      prompt: 'How do I verify my BGMI or Free Fire UID with the bio code?',
      icon: ShieldCheck,
      tone: 'border-emerald-400/30 bg-emerald-500/[0.08] text-emerald-200 hover:border-emerald-400/60',
    },
    {
      label: 'Link Clash of Clans',
      prompt: 'How do I link and recheck my Clash of Clans account?',
      icon: Gamepad2,
      tone: 'border-cyan-400/30 bg-cyan-400/[0.08] text-cyan-200 hover:border-cyan-400/60',
    },
    {
      label: 'Room ID & Lobby',
      prompt: 'When do Room ID and Password unlock in Lobby?',
      icon: KeyRound,
      tone: 'border-amber-400/30 bg-amber-400/[0.08] text-amber-200 hover:border-amber-400/60',
    },
    {
      label: 'Unlink / Switch ID',
      prompt: 'How do I unlink and switch a game account?',
      icon: RefreshCw,
      tone: 'border-violet-400/30 bg-violet-500/[0.08] text-violet-200 hover:border-violet-400/60',
    },
  ];

  if (role === 'guard') {
    return [
      {
        label: 'Guard UID Queue',
        prompt: 'How do I review and approve pending UIDs as a Guard?',
        icon: ShieldCheck,
        tone: 'border-emerald-400/30 bg-emerald-500/[0.08] text-emerald-200 hover:border-emerald-400/60',
      },
      {
        label: 'Smart Check',
        prompt: 'How do I use Smart Check for player integrity?',
        icon: Sparkles,
        tone: 'border-cyan-400/30 bg-cyan-400/[0.08] text-cyan-200 hover:border-cyan-400/60',
      },
      ...playerCards.slice(0, 2),
    ];
  }

  if (role === 'organizer') {
    return [
      {
        label: 'Host Tournament',
        prompt: 'How do I create a tournament and edit rules?',
        icon: Trophy,
        tone: 'border-amber-400/30 bg-amber-400/[0.08] text-amber-200 hover:border-amber-400/60',
      },
      {
        label: 'Score Matches',
        prompt: 'How do I score custom match screenshots?',
        icon: Swords,
        tone: 'border-cyan-400/30 bg-cyan-400/[0.08] text-cyan-200 hover:border-cyan-400/60',
      },
      {
        label: 'Release Room Key',
        prompt: 'How do I release room credentials early?',
        icon: KeyRound,
        tone: 'border-emerald-400/30 bg-emerald-500/[0.08] text-emerald-200 hover:border-emerald-400/60',
      },
      {
        label: 'Pinned Posts',
        prompt: 'How do I post a pinned announcement?',
        icon: MessageSquareText,
        tone: 'border-violet-400/30 bg-violet-500/[0.08] text-violet-200 hover:border-violet-400/60',
      },
    ];
  }

  if (role === 'admin') {
    return [
      {
        label: 'Bypass Any Player',
        prompt: 'How do I bypass and force-verify any player?',
        icon: ShieldCheck,
        tone: 'border-amber-400/35 bg-amber-400/[0.1] text-amber-200 hover:border-amber-400/65',
      },
      {
        label: 'Assign Staff Roles',
        prompt: 'How do I assign Guard, Organizer, or Admin roles?',
        icon: Users,
        tone: 'border-cyan-400/30 bg-cyan-400/[0.08] text-cyan-200 hover:border-cyan-400/60',
      },
      {
        label: 'Manage Posts/Rules',
        prompt: 'How do I edit or delete rules and official posts?',
        icon: MessageSquareText,
        tone: 'border-violet-400/30 bg-violet-500/[0.08] text-violet-200 hover:border-violet-400/60',
      },
      {
        label: 'Master Bypass',
        prompt: 'How does Master Bypass work in Settings?',
        icon: KeyRound,
        tone: 'border-emerald-400/30 bg-emerald-500/[0.08] text-emerald-200 hover:border-emerald-400/60',
      },
    ];
  }

  return playerCards;
}

function detectSuggestedActions(text: string, canSeeStaff: boolean): Array<{ label: string; view: AppView }> {
  const lower = text.toLowerCase();
  const actions: Array<{ label: string; view: AppView }> = [];
  const push = (label: string, view: AppView) => {
    if (!actions.some((a) => a.view === view)) {
      actions.push({ label, view });
    }
  };

  if (/profile|bio code|avatar|uid|clash of clans|api token|unlink|recheck/.test(lower)) {
    push('Open Profile', 'profile');
  }
  if (/squad|roster|teammate/.test(lower)) {
    push('Open Squads', 'squads');
  }
  if (/lobby|room id|password|voice translate/.test(lower)) {
    push('Open Lobby', 'lobby');
  }
  if (/tournament|announcement|pinned|register|join/.test(lower)) {
    push('Tournaments', 'feed');
  }
  if (canSeeStaff && /guard panel|organizer panel|admin bypass|uid queue|smart check|master bypass|role/.test(lower)) {
    push('Staff Panel', 'admin');
  }
  return actions.slice(0, 3);
}

function renderInlineBold(line: string): React.ReactNode {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderFormattedReply(text: string, showCaret: boolean): React.ReactNode {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 leading-relaxed">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={idx} className="h-0.5" />;
        }

        const isLast = idx === lines.length - 1;
        const stepMatch = line.match(/^(\d+)[.)]\s+(.*)$/);
        if (stepMatch) {
          return (
            <div
              key={idx}
              className="flex items-start gap-2 rounded-xl border border-cyan-400/20 bg-cyan-400/[0.05] px-2.5 py-2"
            >
              <span className="w-5 h-5 rounded-md bg-cyan-400/20 border border-cyan-400/40 text-cyan-200 font-mono text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                {stepMatch[1]}
              </span>
              <p className="text-xs text-slate-100 leading-relaxed flex-1">
                {renderInlineBold(stepMatch[2])}
                {isLast && showCaret && (
                  <span className="inline-block w-1.5 h-3.5 ml-1 bg-cyan-300 align-middle animate-guide-caret" />
                )}
              </p>
            </div>
          );
        }

        const bulletMatch = line.match(/^[-•*]\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0 mt-1.5" />
              <p className="text-xs text-slate-200 leading-relaxed flex-1">
                {renderInlineBold(bulletMatch[1])}
                {isLast && showCaret && (
                  <span className="inline-block w-1.5 h-3.5 ml-1 bg-cyan-300 align-middle animate-guide-caret" />
                )}
              </p>
            </div>
          );
        }

        return (
          <p key={idx} className="text-xs text-slate-200 whitespace-pre-wrap">
            {renderInlineBold(line)}
            {isLast && showCaret && (
              <span className="inline-block w-1.5 h-3.5 ml-1 bg-cyan-300 align-middle animate-guide-caret" />
            )}
          </p>
        );
      })}
    </div>
  );
}

export const FragGridGuide: React.FC<FragGridGuideProps> = ({
  user,
  activeView,
  linkedAccounts,
  squadCount,
  joinedCount,
  onNavigate,
}) => {
  const role: UserRole = user.role || (user.isAdmin ? 'admin' : 'player');
  const roleMeta = getRoleMeta(role);
  const canSeeStaff = isStaffRole(role);
  const tourStorageKey = `fraggrid_tour_done_${user.id}`;

  const createWelcomeMessage = useCallback(
    (): ChatMessage => ({
      id: 'welcome-msg',
      role: 'assistant',
      timestamp: formatNowTime(),
      text: `Hey **${user.handle}**! Need assistance or help with anything?\n\nAsk me **anything at all** — FragGrid setup, Bio Code checks, Clash of Clans, game strategy, sensitivity, lag fixes, writing, coding, or everyday questions.`,
    }),
    [user.handle]
  );

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'chat' | 'tutorial'>('chat');
  const [tourOpen, setTourOpen] = useState(false);
  const [tourIndex, setTourIndex] = useState(0);

  const [messages, setMessages] = useState<ChatMessage[]>(() => [createWelcomeMessage()]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [typingPhraseIdx, setTypingPhraseIdx] = useState(0);
  const [cloudPhraseIdx, setCloudPhraseIdx] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [typingMsgId, setTypingMsgId] = useState<string | null>(null);
  const [revealedChars, setRevealedChars] = useState(0);
  const [unreadPulse, setUnreadPulse] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const linkedGames = useMemo(() => {
    const out: string[] = [];
    if (linkedAccounts.bgmi.status !== 'Unlinked') out.push(`BGMI (${linkedAccounts.bgmi.status})`);
    if (linkedAccounts.freeFire.status !== 'Unlinked') out.push(`Free Fire (${linkedAccounts.freeFire.status})`);
    if (linkedAccounts.coc.status !== 'Unlinked') out.push(`Clash of Clans (${linkedAccounts.coc.status})`);
    return out;
  }, [linkedAccounts]);

  const checklist = useMemo(
    () => [
      {
        id: 'profile',
        label: 'Customize profile & avatar',
        detail: user.avatarUrl ? 'Avatar & identity set' : 'Add avatar, city, or bio (optional)',
        done: Boolean(user.avatarUrl || user.city || user.bio),
        view: 'profile' as AppView,
      },
      {
        id: 'game',
        label: 'Link & verify at least 1 game ID',
        detail:
          linkedGames.length > 0
            ? linkedGames.join(' · ')
            : 'Copy Bio Code for BGMI/Free Fire or use CoC API token',
        done:
          linkedAccounts.bgmi.status === 'Verified & Bound' ||
          linkedAccounts.freeFire.status === 'Verified & Bound' ||
          linkedAccounts.coc.status === 'Verified & Bound',
        view: 'profile' as AppView,
      },
      {
        id: 'squad',
        label: 'Create your first squad',
        detail: squadCount > 0 ? `${squadCount} squad(s) ready` : 'Add teammates or solo entry',
        done: squadCount > 0,
        view: 'squads' as AppView,
      },
      {
        id: 'tournament',
        label: 'Join a tournament',
        detail: joinedCount > 0 ? `${joinedCount} event(s) joined` : 'Pick an open event & check Lobby',
        done: joinedCount > 0,
        view: 'feed' as AppView,
      },
    ],
    [user.avatarUrl, user.city, user.bio, linkedAccounts, linkedGames, squadCount, joinedCount]
  );

  const completedCount = checklist.filter((c) => c.done).length;
  const progressPct = Math.round((completedCount / checklist.length) * 100);
  const quickCards = useMemo(() => getQuickActionCards(role), [role]);
  const hasUserMessages = messages.some((m) => m.role === 'user');

  // Show the first-time tutorial automatically once per user account
  useEffect(() => {
    try {
      const done = window.localStorage.getItem(tourStorageKey);
      if (!done && completedCount < 2) {
        setTourIndex(0);
        setTourOpen(true);
      }
    } catch {
      // Ignore storage access errors
    }
  }, [tourStorageKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Rotate animated typing helper text while AI prepares a response
  useEffect(() => {
    if (!sending) {
      setTypingPhraseIdx(0);
      return;
    }
    const timer = window.setInterval(() => {
      setTypingPhraseIdx((idx) => (idx + 1) % TYPING_PHRASES.length);
    }, 1500);
    return () => window.clearInterval(timer);
  }, [sending]);

  // Gently rotate the floating cloud message while drawer is closed
  useEffect(() => {
    if (drawerOpen || unreadPulse) return;
    const timer = window.setInterval(() => {
      setCloudPhraseIdx((idx) => (idx + 1) % 2);
    }, 3600);
    return () => window.clearInterval(timer);
  }, [drawerOpen, unreadPulse]);

  // Smooth typewriter reveal for newly arrived assistant replies
  useEffect(() => {
    if (!typingMsgId) return;
    const target = messages.find((m) => m.id === typingMsgId);
    if (!target) {
      setTypingMsgId(null);
      return;
    }
    if (revealedChars >= target.text.length) {
      setTypingMsgId(null);
      return;
    }
    const step = Math.max(4, Math.ceil(target.text.length / 42));
    const timer = window.setTimeout(() => {
      setRevealedChars((prev) => Math.min(target.text.length, prev + step));
    }, 18);
    return () => window.clearTimeout(timer);
  }, [typingMsgId, revealedChars, messages]);

  useEffect(() => {
    if (drawerOpen && drawerTab === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: typingMsgId ? 'auto' : 'smooth' });
    }
  }, [messages, sending, drawerOpen, drawerTab, revealedChars, typingMsgId]);

  useEffect(() => {
    if (drawerOpen) {
      setUnreadPulse(false);
      const t = window.setTimeout(() => inputRef.current?.focus(), 140);
      return () => window.clearTimeout(t);
    }
  }, [drawerOpen]);

  useEffect(() => {
    if (!drawerOpen && !tourOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        setTourOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawerOpen, tourOpen]);

  const finishTour = () => {
    try {
      window.localStorage.setItem(tourStorageKey, '1');
    } catch {
      // Ignore storage errors
    }
    setTourOpen(false);
  };

  const skipTypewriter = (msgId: string) => {
    if (typingMsgId === msgId) {
      setTypingMsgId(null);
    }
  };

  const sendQuestion = async (rawText: string, retryMessageId?: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    const nowTime = formatNowTime();
    const userMsgId = retryMessageId || `u_${Date.now()}`;
    let historySnapshot: ChatMessage[];

    if (retryMessageId) {
      historySnapshot = messages.map((m) =>
        m.id === retryMessageId ? { ...m, failed: false, errorText: undefined, timestamp: nowTime } : m
      );
    } else {
      historySnapshot = [
        ...messages,
        { id: userMsgId, role: 'user', text: trimmed, timestamp: nowTime },
      ];
      setInput('');
    }

    setMessages(historySnapshot);
    setSending(true);
    setTypingMsgId(null);

    const payloadMessages = historySnapshot
      .filter((m) => m.id !== 'welcome-msg' && !m.failed)
      .slice(-14)
      .map((m) => ({ role: m.role, text: m.text }));

    try {
      const resp = await authedFetch('/api/gemini/guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: payloadMessages,
          context: {
            activeView,
            linkedGames,
            squadCount,
            joinedCount,
          },
        }),
      });
      const data = (await resp.json()) as { reply?: string; error?: string };
      if (!resp.ok || !data.reply) {
        throw new Error(data.error || 'Unable to get a guide response right now.');
      }

      const replyId = `a_${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        {
          id: replyId,
          role: 'assistant',
          text: data.reply!,
          timestamp: formatNowTime(),
          animate: true,
        },
      ]);
      setRevealedChars(0);
      setTypingMsgId(replyId);
      if (!drawerOpen) setUnreadPulse(true);
    } catch (err) {
      const errMessage = err instanceof Error ? err.message : 'Unable to reach the assistant.';
      setMessages((prev) =>
        prev.map((m) =>
          m.id === userMsgId ? { ...m, failed: true, errorText: errMessage } : m
        )
      );
    } finally {
      setSending(false);
    }
  };

  const handleClearChat = () => {
    setTypingMsgId(null);
    setRevealedChars(0);
    setMessages([createWelcomeMessage()]);
  };

  const handleCopy = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.text);
      setCopiedId(msg.id);
      window.setTimeout(() => setCopiedId((curr) => (curr === msg.id ? null : curr)), 1800);
    } catch {
      // Clipboard blocked in restricted contexts
    }
  };

  const handleReaction = (msgId: string, value: 'up' | 'down') => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId ? { ...m, reaction: m.reaction === value ? undefined : value } : m
      )
    );
  };

  const currentStep = TOUR_STEPS[tourIndex];
  const StepIcon = currentStep.icon;

  return (
    <>
      {/* Mobile drawer backdrop dimmer */}
      {drawerOpen && (
        <div
          aria-hidden="true"
          onClick={() => setDrawerOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px] sm:hidden"
        />
      )}

      {/* Floating Bot Orb + Seamless SVG Thought Cloud */}
      <div className="fixed bottom-[5.25rem] md:bottom-6 left-3.5 md:left-5 z-50 flex items-end">
        <div className="relative">
          {/* Animated floating SVG cloud emerging from top-right of bot orb */}
          {!drawerOpen && (
            <div className="absolute left-[42px] -top-[46px] z-10 pointer-events-auto">
              {/* Two smooth trailing connector bubbles rising out of the bot */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -left-[2px] bottom-[-6px] w-2 h-2 rounded-full bg-[#0c1a30] border border-cyan-300/70 shadow-[0_0_8px_rgba(34,211,238,0.5)] animate-guide-bubble"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-[7px] bottom-[3px] w-3 h-3 rounded-full bg-[#0c1a30] border border-cyan-300/70 shadow-[0_0_10px_rgba(34,211,238,0.5)] animate-guide-bubble"
                style={{ animationDelay: '0.26s' }}
              />

              {/* Single seamless fluffy SVG cloud silhouette */}
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                data-sfx="toggle"
                aria-label="Need assistance or help? Open assistant chat"
                className="group relative block ml-2 w-[172px] h-[58px] max-w-[calc(100vw-5.75rem)] animate-guide-cloud cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-full"
              >
                <svg
                  viewBox="0 0 192 66"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full drop-shadow-[0_10px_22px_rgba(0,0,0,0.68)]"
                >
                  <path
                    d="M36 56C21 56 10 47 10 35C10 25 18 17 29 15C33 8 42 4 53 4C60 4 66 6 71 9C77 4 86 2 96 2C107 2 117 5 123 11C128 8 134 7 141 7C154 7 165 13 169 22C178 24 184 31 184 40C184 50 174 58 160 58H146C141 61 134 62 126 62C119 62 112 60 107 58H83C77 61 69 62 61 62C52 62 43 60 36 56Z"
                    className="fill-[#0c1a30]/96 group-hover:fill-[#142a4b] transition-colors"
                    stroke="rgba(103, 232, 249, 0.72)"
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                </svg>

                <span className="relative z-10 flex items-center justify-center gap-1.5 h-full pt-0.5 px-5 text-[11px] font-bold tracking-wide text-cyan-50 whitespace-nowrap">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                  <span>
                    {unreadPulse
                      ? 'New reply!'
                      : cloudPhraseIdx === 0
                        ? 'Need Assistance?'
                        : 'Need Help?'}
                  </span>
                </span>
              </button>
            </div>
          )}

          {/* Glowing Bot Orb */}
          <div className="relative w-14 h-14">
            {!drawerOpen && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -inset-1 rounded-full border border-cyan-400/55 animate-guide-pulse-ring"
              />
            )}
            <button
              type="button"
              onClick={() => setDrawerOpen((prev) => !prev)}
              aria-label={drawerOpen ? 'Close assistant' : 'Open FragGrid assistant'}
              data-sfx={drawerOpen ? 'close' : 'toggle'}
              className={`relative w-14 h-14 rounded-full border-2 shadow-[0_12px_30px_rgba(0,0,0,0.65),0_0_24px_rgba(34,211,238,0.28)] flex items-center justify-center transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                drawerOpen
                  ? 'border-cyan-200 bg-cyan-400 text-slate-950 scale-[0.94]'
                  : 'border-cyan-300/80 bg-[#0b1322] hover:border-cyan-200 hover:scale-105 animate-guide-float overflow-hidden'
              }`}
            >
              {drawerOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <>
                  <img
                    src={guideAvatar}
                    alt="FragGrid assistant bot"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-1 right-1 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#0b1322]" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Guide Drawer (responsive height & cleanly contained scrolling) */}
      {drawerOpen && (
        <aside
          role="dialog"
          aria-label="FragGrid Assistant"
          className="animate-guide-pop fixed bottom-[9.25rem] md:bottom-24 left-3 right-3 sm:left-5 sm:right-auto sm:w-[400px] h-[min(560px,calc(100dvh-13.5rem))] sm:h-[min(600px,calc(100dvh-7.5rem))] z-50 rounded-2xl border border-cyan-400/35 bg-[#09101c]/98 backdrop-blur-xl shadow-[0_24px_64px_rgba(0,0,0,0.8)] flex flex-col overflow-hidden"
        >
          {/* Glowing Header */}
          <div className="relative px-4 py-3 border-b border-white/[0.08] bg-gradient-to-r from-[#0e192d] via-[#0b1424] to-[#0d1c2e] overflow-hidden">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-cyan-300/10 to-transparent animate-guide-scan"
            />
            <div className="relative flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative w-10 h-10 rounded-xl overflow-hidden border border-cyan-300/50 shadow-[0_0_16px_rgba(34,211,238,0.28)] shrink-0">
                  <img
                    src={guideAvatar}
                    alt="FragGrid Guide avatar"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-sm font-bold text-slate-100 truncate">FragGrid Guide</h2>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-400/15 border border-emerald-400/35 text-[9px] font-semibold text-emerald-300 uppercase tracking-wider">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      Live
                    </span>
                  </div>
                  <p className={`text-[11px] font-medium truncate ${roleMeta.textClass}`}>
                    {roleMeta.label} helper · {VIEW_LABELS[activeView]}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {drawerTab === 'chat' && hasUserMessages && (
                  <button
                    type="button"
                    data-sfx="tap"
                    onClick={handleClearChat}
                    title="Start new chat"
                    aria-label="Clear chat conversation"
                    className="w-8 h-8 rounded-lg hover:bg-white/[0.08] text-slate-400 hover:text-cyan-200 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  data-sfx="close"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close guide"
                  className="w-8 h-8 rounded-lg hover:bg-white/[0.08] text-slate-400 hover:text-slate-100 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Segmented Tabs */}
          <div className="grid grid-cols-2 border-b border-white/[0.08] bg-[#070b12]/80 p-1.5 gap-1.5">
            <button
              type="button"
              role="tab"
              aria-selected={drawerTab === 'chat'}
              data-sfx="nav"
              onClick={() => setDrawerTab('chat')}
              className={`min-h-[36px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                drawerTab === 'chat'
                  ? 'bg-cyan-400/18 text-cyan-200 border border-cyan-400/40 shadow-[0_0_12px_rgba(34,211,238,0.12)]'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              <MessageSquareText className="w-3.5 h-3.5" />
              <span>AI Chat</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={drawerTab === 'tutorial'}
              data-sfx="nav"
              onClick={() => setDrawerTab('tutorial')}
              className={`min-h-[36px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                drawerTab === 'tutorial'
                  ? 'bg-emerald-400/18 text-emerald-200 border border-emerald-400/40 shadow-[0_0_12px_rgba(52,211,153,0.12)]'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Checklist ({completedCount}/{checklist.length})</span>
            </button>
          </div>

          {drawerTab === 'chat' ? (
            <>
              {/* Messages Stream */}
              <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3.5 space-y-3.5 bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.06),transparent_45%),radial-gradient(circle_at_bottom_right,rgba(16,185,129,0.05),transparent_45%)]">
                {messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  const isTypingThis = typingMsgId === msg.id;
                  const visibleText = isTypingThis ? msg.text.slice(0, revealedChars) : msg.text;
                  const suggestedActions =
                    !isUser && !isTypingThis && msg.id !== 'welcome-msg'
                      ? detectSuggestedActions(msg.text, canSeeStaff)
                      : [];

                  return (
                    <div
                      key={msg.id}
                      className={`animate-guide-msg flex gap-2 ${isUser ? 'justify-end' : 'justify-start items-start'}`}
                    >
                      {!isUser && (
                        <img
                          src={guideAvatar}
                          alt=""
                          className="w-7 h-7 rounded-lg object-cover border border-cyan-400/35 shrink-0 mt-0.5"
                        />
                      )}

                      <div className={`max-w-[85%] space-y-1.5 ${isUser ? 'items-end flex flex-col' : ''}`}>
                        <div
                          onClick={!isUser && isTypingThis ? () => skipTypewriter(msg.id) : undefined}
                          title={!isUser && isTypingThis ? 'Tap to show full message' : undefined}
                          className={`rounded-2xl px-3.5 py-2.5 shadow-sm transition-all ${
                            isUser
                              ? msg.failed
                                ? 'bg-rose-500/20 border border-rose-400/45 text-rose-100 text-xs rounded-br-sm'
                                : 'bg-gradient-to-br from-cyan-400 to-sky-300 text-slate-950 text-xs font-medium rounded-br-sm'
                              : 'bg-[#101a2d]/95 border border-white/[0.1] rounded-bl-sm'
                          } ${!isUser && isTypingThis ? 'cursor-pointer hover:border-cyan-400/40' : ''}`}
                        >
                          {isUser ? msg.text : renderFormattedReply(visibleText, isTypingThis)}
                        </div>

                        {/* Meta row: timestamp / read check / copy / thumbs / retry */}
                        <div className={`flex items-center gap-2 px-1 text-[10px] text-slate-500 ${isUser ? 'justify-end' : 'justify-start'}`}>
                          {msg.timestamp && <span>{msg.timestamp}</span>}

                          {isUser && !msg.failed && (
                            <CheckCheck className="w-3 h-3 text-cyan-400/80" aria-label="Sent" />
                          )}

                          {isUser && msg.failed && (
                            <button
                              type="button"
                              onClick={() => void sendQuestion(msg.text, msg.id)}
                              className="inline-flex items-center gap-1 text-rose-300 hover:text-rose-200 font-semibold cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Retry</span>
                            </button>
                          )}

                          {!isUser && !isTypingThis && msg.id !== 'welcome-msg' && (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => void handleCopy(msg)}
                                aria-label="Copy guide reply"
                                className="p-1 rounded hover:bg-white/[0.08] text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                              >
                                {copiedId === msg.id ? (
                                  <Check className="w-3 h-3 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReaction(msg.id, 'up')}
                                aria-label="Helpful reply"
                                className={`p-1 rounded hover:bg-white/[0.08] transition-colors cursor-pointer ${
                                  msg.reaction === 'up' ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                <ThumbsUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReaction(msg.id, 'down')}
                                aria-label="Not helpful"
                                className={`p-1 rounded hover:bg-white/[0.08] transition-colors cursor-pointer ${
                                  msg.reaction === 'down' ? 'text-rose-400' : 'text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                <ThumbsDown className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>

                        {isUser && msg.failed && msg.errorText && (
                          <p className="text-[10px] text-rose-300 px-1 text-right">{msg.errorText}</p>
                        )}

                        {/* Smart Jump-to-Tab Action Pills */}
                        {suggestedActions.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {suggestedActions.map((act) => (
                              <button
                                key={act.view}
                                type="button"
                                data-sfx="nav"
                                onClick={() => {
                                  onNavigate(act.view);
                                  setDrawerOpen(false);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-cyan-400/35 bg-cyan-400/10 hover:bg-cyan-400/20 text-[11px] font-semibold text-cyan-200 transition-colors cursor-pointer"
                              >
                                <span>{act.label}</span>
                                <ExternalLink className="w-3 h-3" />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Fresh chat interactive quick-action grid */}
                {!hasUserMessages && !sending && (
                  <div className="pt-1 space-y-2 animate-guide-msg">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-1">
                      Quick Help Topics
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {quickCards.map((card) => {
                        const CardIcon = card.icon;
                        return (
                          <button
                            key={card.label}
                            type="button"
                            data-sfx="tap"
                            onClick={() => void sendQuestion(card.prompt)}
                            className={`rounded-xl border p-2.5 text-left transition-all hover:-translate-y-0.5 cursor-pointer flex items-center gap-2 ${card.tone}`}
                          >
                            <CardIcon className="w-4 h-4 shrink-0" />
                            <span className="text-[11px] font-semibold leading-tight">{card.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Animated Typing Indicator */}
                {sending && (
                  <div className="flex items-start gap-2 animate-guide-msg">
                    <img
                      src={guideAvatar}
                      alt=""
                      className="w-7 h-7 rounded-lg object-cover border border-cyan-400/45 shrink-0 mt-0.5"
                    />
                    <div className="rounded-2xl rounded-bl-sm bg-[#101a2d] border border-cyan-400/30 px-3.5 py-2.5 inline-flex items-center gap-2.5">
                      <span className="inline-flex items-center gap-1" aria-hidden="true">
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-300 animate-guide-dot" />
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-cyan-300 animate-guide-dot"
                          style={{ animationDelay: '0.16s' }}
                        />
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-guide-dot"
                          style={{ animationDelay: '0.32s' }}
                        />
                      </span>
                      <span className="text-[11px] text-cyan-200 font-medium">
                        {TYPING_PHRASES[typingPhraseIdx]}
                      </span>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Compact Prompt Chips once chatting begins */}
              {hasUserMessages && (
                <div className="px-3 pt-2 pb-1.5 border-t border-white/[0.06] flex gap-1.5 overflow-x-auto no-scrollbar bg-[#080d17]">
                  {quickCards.map((card) => (
                    <button
                      key={card.label}
                      type="button"
                      disabled={sending}
                      data-sfx="tap"
                      onClick={() => void sendQuestion(card.prompt)}
                      className="shrink-0 px-2.5 py-1 rounded-lg border border-white/[0.1] bg-white/[0.03] hover:bg-cyan-400/12 hover:border-cyan-400/40 text-[11px] text-slate-300 hover:text-cyan-200 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {card.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Interactive Composer */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendQuestion(input);
                }}
                className="p-3 border-t border-white/[0.08] bg-[#070b12]/90 space-y-1.5"
              >
                <div className="flex items-center gap-2">
                  <input
                    ref={inputRef}
                    type="text"
                    value={input}
                    maxLength={1000}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask me anything — app, games, or help…"
                    className="flex-1 min-h-[42px] rounded-xl bg-[#0e1522] border border-white/[0.14] px-3.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400/40 transition-all"
                  />
                  <button
                    type="submit"
                    disabled={sending || !input.trim()}
                    data-sfx="confirm"
                    aria-label="Send message"
                    className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 to-sky-300 hover:from-cyan-300 hover:to-sky-200 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-slate-950 flex items-center justify-center shrink-0 transition-transform active:scale-95 cursor-pointer shadow-[0_0_16px_rgba(34,211,238,0.22)] disabled:shadow-none"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center justify-between px-1 text-[10px] text-slate-500">
                  <span>Enter to send · {roleMeta.label} mode</span>
                  {input.length > 700 && (
                    <span className={input.length > 940 ? 'text-amber-300' : 'text-slate-400'}>
                      {input.length}/1000
                    </span>
                  )}
                </div>
              </form>
            </>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
              {/* Animated Setup Progress Card */}
              <div className="rounded-xl border border-emerald-400/25 bg-gradient-to-br from-emerald-500/[0.08] via-[#09121f] to-cyan-500/[0.06] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-100">First-Time Setup Progress</span>
                  <span className="font-mono font-bold text-emerald-300 tabular-nums">
                    {progressPct}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-500"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-300">
                  {completedCount === checklist.length
                    ? 'All set! Jump into open tournaments whenever you’re ready.'
                    : 'Tap any step below to jump straight there.'}
                </p>
              </div>

              {/* Interactive Checklist */}
              <div className="space-y-2">
                {checklist.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-sfx="nav"
                    onClick={() => {
                      onNavigate(item.view);
                      setDrawerOpen(false);
                    }}
                    className={`w-full rounded-xl border p-3 text-left flex items-center gap-3 transition-all hover:translate-x-0.5 cursor-pointer ${
                      item.done
                        ? 'border-emerald-400/30 bg-emerald-500/[0.07]'
                        : 'border-white/[0.09] bg-[#0e1522] hover:border-cyan-400/45'
                    }`}
                  >
                    {item.done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-500 shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs font-semibold ${
                          item.done ? 'text-emerald-200' : 'text-slate-100'
                        }`}
                      >
                        {item.label}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5 truncate">{item.detail}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                  </button>
                ))}
              </div>

              {/* Voice Translate tip + Walkthrough trigger */}
              <div className="rounded-xl border border-cyan-400/30 bg-cyan-400/[0.07] p-3.5 space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <Mic className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Pro Tip: Open <strong className="text-white">Voice Translate</strong> inside any Match Lobby for live squad translation across 25 languages.
                  </p>
                </div>
                <button
                  type="button"
                  data-sfx="confirm"
                  onClick={() => {
                    setTourIndex(0);
                    setDrawerOpen(false);
                    setTourOpen(true);
                  }}
                  className="w-full min-h-[42px] rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.99]"
                >
                  <Compass className="w-4 h-4" />
                  <span>Replay Interactive Walkthrough</span>
                </button>
              </div>
            </div>
          )}
        </aside>
      )}

      {/* Interactive First-Time Player Walkthrough Modal */}
      {tourOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="FragGrid First-Time Tutorial"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="animate-guide-modal w-full max-w-lg max-h-[calc(100dvh-2rem)] flex flex-col rounded-2xl border border-cyan-400/35 bg-[#0a1220] shadow-[0_28px_80px_rgba(0,0,0,0.8)] overflow-hidden">
            {/* Top gradient progress bar */}
            <div className="h-1.5 bg-white/[0.08]">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
                style={{ width: `${((tourIndex + 1) / TOUR_STEPS.length) * 100}%` }}
              />
            </div>

            {/* Hero graphic strip */}
            <div className={`relative px-6 pt-5 pb-4 bg-gradient-to-br ${currentStep.glowClass} border-b border-white/[0.07]`}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="relative shrink-0">
                    <img
                      src={guideAvatar}
                      alt="FragGrid Guide"
                      className="w-13 h-13 rounded-2xl object-cover border border-cyan-300/50 shadow-[0_0_24px_rgba(34,211,238,0.28)]"
                    />
                    <span
                      className={`absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-xl border flex items-center justify-center bg-[#0a1220] ${currentStep.accentClass}`}
                    >
                      <StepIcon className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300/90">
                      {currentStep.subtitle}
                    </p>
                    <h2 className="font-display text-2xl font-bold text-slate-100 mt-0.5">
                      {currentStep.title}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  data-sfx="close"
                  onClick={finishTour}
                  aria-label="Skip tutorial"
                  className="text-xs font-medium text-slate-400 hover:text-slate-100 px-2.5 py-1 rounded-lg hover:bg-white/[0.07] transition-colors cursor-pointer"
                >
                  Skip
                </button>
              </div>
            </div>

            <div key={tourIndex} className="animate-guide-step flex-1 min-h-0 overflow-y-auto p-6 space-y-4">
              <p className="text-sm text-slate-300 leading-relaxed">{currentStep.description}</p>

              <ul className="space-y-2.5 rounded-xl border border-white/[0.09] bg-[#070b12] p-4">
                {currentStep.bullets.map((bullet, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-200 leading-relaxed">
                    <span className="w-5 h-5 rounded-md bg-cyan-400/18 border border-cyan-400/40 text-cyan-200 font-mono text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>

              {currentStep.targetView && currentStep.actionLabel && (
                <button
                  type="button"
                  data-sfx="nav"
                  onClick={() => {
                    onNavigate(currentStep.targetView!);
                    finishTour();
                  }}
                  className="w-full min-h-[40px] rounded-xl border border-cyan-400/35 bg-cyan-400/12 hover:bg-cyan-400/20 text-cyan-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>{currentStep.actionLabel}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Clickable step dots + nav */}
              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  disabled={tourIndex === 0}
                  onClick={() => setTourIndex((i) => Math.max(0, i - 1))}
                  className="min-h-[42px] px-4 rounded-xl border border-white/[0.12] text-xs font-semibold text-slate-300 hover:text-white disabled:opacity-35 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>

                <div className="flex items-center gap-1.5" role="tablist" aria-label="Tutorial steps">
                  {TOUR_STEPS.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      aria-selected={idx === tourIndex}
                      aria-label={`Jump to step ${idx + 1}: ${s.title}`}
                      onClick={() => setTourIndex(idx)}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        idx === tourIndex
                          ? 'w-6 bg-cyan-400'
                          : idx < tourIndex
                            ? 'w-2 bg-emerald-400/70 hover:bg-emerald-300'
                            : 'w-2 bg-white/20 hover:bg-white/40'
                      }`}
                    />
                  ))}
                </div>

                {tourIndex < TOUR_STEPS.length - 1 ? (
                  <button
                    type="button"
                    data-sfx="nav"
                    onClick={() => setTourIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
                    className="min-h-[42px] px-5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Next</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    data-sfx="confirm"
                    onClick={finishTour}
                    className="min-h-[42px] px-5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Finish Tour</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
