import React, { useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  Camera,
  Crown,
  FileAudio,
  FileText,
  Headphones,
  History,
  Home,
  Keyboard,
  Lightbulb,
  Menu,
  MessageSquarePlus,
  Mic,
  Moon,
  PenTool,
  Settings,
  ShieldCheck,
  Star,
  Sun,
  Type,
  User as UserIcon,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from './context/AuthContext';
import { AuthScreens } from './components/AuthScreens';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { HomeDashboard, type ScreenId } from './screens/HomeDashboard';
import { TextTranslatorScreen } from './screens/TextTranslatorScreen';
import { VoiceAndConversationScreen } from './screens/VoiceAndConversationScreen';
import { ImageTranslatorScreen } from './screens/ImageTranslatorScreen';
import { DocumentTranslatorScreen } from './screens/DocumentTranslatorScreen';
import { MultilingualKeyboardScreen } from './screens/MultilingualKeyboardScreen';
import { DictionaryScreen } from './screens/DictionaryScreen';
import { WritingStudioScreen } from './screens/WritingStudioScreen';
import { QuickRepliesScreen } from './screens/QuickRepliesScreen';
import { AIReaderScreen } from './screens/AIReaderScreen';
import { VoiceRecorderScreen } from './screens/VoiceRecorderScreen';
import { OfflineDownloadsScreen } from './screens/OfflineDownloadsScreen';
import { LibraryScreens } from './screens/LibraryScreens';
import { AccountScreens } from './screens/AccountScreens';
import { SubscriptionScreen } from './screens/SubscriptionScreen';
import { AdminDashboardScreen } from './screens/AdminDashboardScreen';
import { subscribeUserOwnedCollection, updateUserSettings } from './lib/firestoreService';
import { getDownloadedOfflinePacks } from './lib/offlineDb';
import type { OfflinePackDefinition } from './data/offlinePacks';

interface NavItem {
  id: ScreenId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'Translate' | 'Create & Learn' | 'Library' | 'Account';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home Dashboard', icon: Home, group: 'Translate' },
  { id: 'voice', label: 'Voice Translator', icon: Mic, group: 'Translate' },
  { id: 'text', label: 'Text Translator', icon: Type, group: 'Translate' },
  { id: 'conversation', label: 'Conversation Mode', icon: Users, group: 'Translate' },
  { id: 'image', label: 'Image OCR', icon: Camera, group: 'Translate' },
  { id: 'document', label: 'Documents', icon: FileText, group: 'Translate' },
  { id: 'keyboard', label: 'Keyboard', icon: Keyboard, group: 'Create & Learn' },
  { id: 'dictionary', label: 'AI Dictionary', icon: BookOpen, group: 'Create & Learn' },
  { id: 'writing', label: 'Writing Assistant', icon: PenTool, group: 'Create & Learn' },
  { id: 'guided', label: 'Guided Writing', icon: Lightbulb, group: 'Create & Learn' },
  { id: 'quick_replies', label: 'Quick Replies', icon: MessageSquarePlus, group: 'Create & Learn' },
  { id: 'reader', label: 'AI Reader', icon: Headphones, group: 'Create & Learn' },
  { id: 'recorder', label: 'Voice Recorder', icon: FileAudio, group: 'Create & Learn' },
  { id: 'history', label: 'History', icon: History, group: 'Library' },
  { id: 'favorites', label: 'Favorites', icon: Star, group: 'Library' },
  { id: 'offline', label: 'Offline Packs', icon: WifiOff, group: 'Library' },
  { id: 'notifications', label: 'Notifications', icon: Bell, group: 'Library' },
  { id: 'profile', label: 'Profile', icon: UserIcon, group: 'Account' },
  { id: 'settings', label: 'Settings', icon: Settings, group: 'Account' },
  { id: 'subscription', label: 'Subscriptions', icon: Crown, group: 'Account' },
];

export default function App() {
  const { user, loading, isAdmin, settings, setLocalTheme, profile } = useAuth();
  const [screen, setScreen] = useState<ScreenId>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [sourceLang, setSourceLang] = useState(profile?.preferredSourceLang || 'en');
  const [targetLang, setTargetLang] = useState(profile?.preferredTargetLang || 'am');
  const [readerSeed, setReaderSeed] = useState<{ title: string; text: string; lang: string }>({
    title: 'Reading Passage',
    text: '',
    lang: 'en',
  });

  // Firestore real-time collections
  const [historyItems, setHistoryItems] = useState<any[]>([]);
  const [favoriteItems, setFavoriteItems] = useState<any[]>([]);
  const [vocabWords, setVocabWords] = useState<any[]>([]);
  const [vocabLists, setVocabLists] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [writingProjects, setWritingProjects] = useState<any[]>([]);
  const [quickReplies, setQuickReplies] = useState<any[]>([]);
  const [recordings, setRecordings] = useState<any[]>([]);
  const [transcriptions, setTranscriptions] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [downloadedPacks, setDownloadedPacks] = useState<OfflinePackDefinition[]>([]);

  const refreshPacks = async () => {
    const packs = await getDownloadedOfflinePacks().catch(() => []);
    setDownloadedPacks(packs);
  };

  useEffect(() => {
    refreshPacks();
  }, []);

  useEffect(() => {
    if (profile?.preferredSourceLang) setSourceLang(profile.preferredSourceLang);
    if (profile?.preferredTargetLang) setTargetLang(profile.preferredTargetLang);
  }, [profile?.preferredSourceLang, profile?.preferredTargetLang]);

  useEffect(() => {
    if (!user || !user.emailVerified) return;
    const uid = user.uid;
    const unsubs = [
      subscribeUserOwnedCollection('translation_history', uid, setHistoryItems, 40),
      subscribeUserOwnedCollection('favorite_translations', uid, setFavoriteItems, 40),
      subscribeUserOwnedCollection('vocabulary_words', uid, setVocabWords, 60),
      subscribeUserOwnedCollection('vocabulary_lists', uid, setVocabLists, 20),
      subscribeUserOwnedCollection('documents', uid, setDocuments, 30),
      subscribeUserOwnedCollection('writing_projects', uid, setWritingProjects, 30),
      subscribeUserOwnedCollection('quick_replies', uid, setQuickReplies, 30),
      subscribeUserOwnedCollection('voice_recordings', uid, setRecordings, 30),
      subscribeUserOwnedCollection('voice_transcriptions', uid, setTranscriptions, 30),
      subscribeUserOwnedCollection('notifications', uid, setNotifications, 30),
    ];
    return () => unsubs.forEach((u) => u());
  }, [user]);

  const handleSwapLanguages = () => {
    if (sourceLang === 'auto') return;
    const prevSource = sourceLang;
    setSourceLang(targetLang);
    setTargetLang(prevSource);
  };

  const navigateTo = (next: ScreenId) => {
    setScreen(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <img
            src="/assets/aistudio/Vavus_Global_Voice_Translator_Icon_6ea89db8.png"
            alt="VAvus"
            referrerPolicy="no-referrer"
            className="w-14 h-14 rounded-2xl object-cover"
          />
          <span className="text-sm font-semibold text-[#1746A2] dark:text-[#FFBE3D]">
            Loading VAvus...
          </span>
        </div>
      </div>
    );
  }

  if (!user || !user.emailVerified) {
    return (
      <>
        <AuthScreens initialStage={user && !user.emailVerified ? 'auth' : 'welcome'} />
        <OfflineIndicator />
      </>
    );
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const activeNavLabel =
    screen === 'admin'
      ? 'Admin Console'
      : NAV_ITEMS.find((n) => n.id === screen)?.label || 'VAvus';

  const SidebarContent = () => (
    <div className="flex flex-col h-full justify-between p-4 space-y-6 overflow-y-auto">
      <div className="space-y-6">
        <button
          onClick={() => navigateTo('home')}
          className="flex items-center gap-2.5 px-2 cursor-pointer"
        >
          <img
            src="/assets/aistudio/Vavus_Global_Voice_Translator_Icon_6ea89db8.png"
            alt="VAvus"
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-xl object-cover"
          />
          <div className="text-left">
            <div className="font-display text-lg font-bold tracking-tight text-[#1746A2] dark:text-white leading-none">
              VAvus
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">Speak Any Language</div>
          </div>
        </button>

        {(['Translate', 'Create & Learn', 'Library', 'Account'] as const).map((group) => (
          <div key={group} className="space-y-1">
            <div className="px-2.5 text-[11px] font-semibold text-slate-400">{group}</div>
            {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
              const Icon = item.icon;
              const isActive = screen === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => navigateTo(item.id)}
                  className={`w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#1746A2] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#FFBE3D]' : ''}`} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === 'notifications' && unreadCount > 0 && (
                    <span className="text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded-md bg-[#FFBE3D] text-slate-950">
                      {unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}

        {isAdmin && (
          <div className="space-y-1 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              onClick={() => navigateTo('admin')}
              className={`w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 cursor-pointer ${
                screen === 'admin'
                  ? 'bg-[#12B886] text-white'
                  : 'text-[#12B886] hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Admin Dashboard</span>
            </button>
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
        <PWAInstallButton />
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50/70 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[82vw] bg-white dark:bg-slate-900 h-full shadow-xl z-10">
            <button
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-3 right-3 p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Top Bar */}
        <header className="sticky top-0 z-30 h-14 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              VAvus <span className="text-slate-400 mx-1">/</span> {activeNavLabel}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                const next = settings.theme === 'dark' ? 'light' : 'dark';
                setLocalTheme(next);
                updateUserSettings(user.uid, { theme: next }).catch(() => {});
              }}
              aria-label="Toggle theme"
              className="min-h-[38px] min-w-[38px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              {settings.theme === 'dark' ? (
                <Sun className="w-4 h-4 text-[#FFBE3D]" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>

            <button
              onClick={() => navigateTo('notifications')}
              aria-label="Notifications"
              className="relative min-h-[38px] min-w-[38px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#FFBE3D] text-slate-950 text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              onClick={() => navigateTo('voice')}
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#1746A2] text-white text-xs font-semibold hover:bg-[#123882] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5 text-[#FFBE3D]" />
              <span>Speak</span>
            </button>
          </div>
        </header>

        {/* Active Screen Viewport */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={screen}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
            >
              {screen === 'home' && (
                <HomeDashboard
                  sourceLang={sourceLang}
                  targetLang={targetLang}
                  setSourceLang={setSourceLang}
                  setTargetLang={setTargetLang}
                  onSwapLanguages={handleSwapLanguages}
                  onNavigate={navigateTo}
                  recentHistory={historyItems}
                  favoriteWords={vocabWords.filter((w) => w.isFavorite)}
                  downloadedPacksCount={downloadedPacks.length}
                />
              )}

              {screen === 'text' && (
                <TextTranslatorScreen
                  sourceLang={sourceLang}
                  targetLang={targetLang}
                  setSourceLang={setSourceLang}
                  setTargetLang={setTargetLang}
                  onSwapLanguages={handleSwapLanguages}
                />
              )}

              {(screen === 'voice' || screen === 'conversation') && (
                <VoiceAndConversationScreen
                  mode={screen}
                  sourceLang={sourceLang}
                  targetLang={targetLang}
                  setSourceLang={setSourceLang}
                  setTargetLang={setTargetLang}
                  onSwapLanguages={handleSwapLanguages}
                />
              )}

              {screen === 'image' && (
                <ImageTranslatorScreen
                  sourceLang={sourceLang}
                  targetLang={targetLang}
                  setSourceLang={setSourceLang}
                  setTargetLang={setTargetLang}
                />
              )}

              {screen === 'document' && (
                <DocumentTranslatorScreen
                  sourceLang={sourceLang}
                  targetLang={targetLang}
                  setSourceLang={setSourceLang}
                  setTargetLang={setTargetLang}
                  savedDocuments={documents}
                  onOpenInReader={(title, text, lang) => {
                    setReaderSeed({ title, text, lang });
                    navigateTo('reader');
                  }}
                />
              )}

              {screen === 'keyboard' && <MultilingualKeyboardScreen />}

              {screen === 'dictionary' && (
                <DictionaryScreen
                  sourceLang={sourceLang}
                  targetLang={targetLang}
                  setSourceLang={setSourceLang}
                  setTargetLang={setTargetLang}
                  vocabularyWords={vocabWords}
                  vocabularyLists={vocabLists}
                  downloadedPacks={downloadedPacks}
                />
              )}

              {(screen === 'writing' || screen === 'guided') && (
                <WritingStudioScreen
                  initialTab={screen === 'guided' ? 'guided' : 'assistant'}
                  savedProjects={writingProjects}
                />
              )}

              {screen === 'quick_replies' && <QuickRepliesScreen savedReplies={quickReplies} />}

              {screen === 'reader' && (
                <AIReaderScreen
                  initialTitle={readerSeed.title}
                  initialText={readerSeed.text}
                  initialLang={readerSeed.lang}
                  savedDocuments={documents}
                />
              )}

              {screen === 'recorder' && (
                <VoiceRecorderScreen recordings={recordings} transcriptions={transcriptions} />
              )}

              {(screen === 'history' || screen === 'favorites' || screen === 'notifications') && (
                <LibraryScreens
                  tab={screen}
                  historyItems={historyItems}
                  favoriteItems={favoriteItems}
                  notifications={notifications}
                />
              )}

              {screen === 'offline' && (
                <OfflineDownloadsScreen
                  downloadedPacks={downloadedPacks}
                  onRefreshPacks={refreshPacks}
                />
              )}

              {(screen === 'profile' || screen === 'settings') && <AccountScreens tab={screen} />}

              {screen === 'subscription' && <SubscriptionScreen />}

              {screen === 'admin' && <AdminDashboardScreen />}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Mobile Bottom Tab Bar (Thumb Zone) */}
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 pb-safe bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center">
          {(
            [
              ['home', 'Home', Home],
              ['voice', 'Voice', Mic],
              ['text', 'Text', Type],
              ['writing', 'Writer', PenTool],
              ['dictionary', 'Dict', BookOpen],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = screen === id;
            return (
              <button
                key={id}
                onClick={() => navigateTo(id)}
                className={`flex flex-col items-center justify-center h-full text-[10px] font-medium cursor-pointer ${
                  active ? 'text-[#1746A2] dark:text-[#FFBE3D]' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-4 h-4 mb-0.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <OfflineIndicator />
    </div>
  );
}
