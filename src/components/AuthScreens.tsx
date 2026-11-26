import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileText,
  Globe,
  Keyboard,
  Loader2,
  Mail,
  Mic,
  Moon,
  PenTool,
  RefreshCw,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthScreensProps {
  initialStage?: 'welcome' | 'onboarding' | 'auth';
}

export const AuthScreens: React.FC<AuthScreensProps> = ({ initialStage = 'welcome' }) => {
  const {
    user,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    sendVerification,
    refreshUser,
    resetPassword,
    logout,
    settings,
    toggleTheme,
  } = useAuth();

  const [stage, setStage] = useState<'welcome' | 'onboarding' | 'auth'>(initialStage);
  const [onboardingStep, setOnboardingStep] = useState(0);
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const onboardingSlides = [
    {
      title: 'Real-Time Voice & Conversation Studio',
      description:
        'Speak naturally in Amharic, Afaan Oromo, Tigrinya, Somali, English, Arabic, and 15+ global languages with dual-speaker conversation support and studio-quality speech synthesis.',
      icon: Mic,
      accent: 'text-[#1746A2] dark:text-[#FFBE3D]',
    },
    {
      title: 'Documents, OCR & AI Writing Workspace',
      description:
        'Import PDF, DOCX, TXT, RTF, and scanned images. Translate full documents cleanly, polish drafts side-by-side, and listen with the AI Reader.',
      icon: PenTool,
      accent: 'text-[#12B886]',
    },
    {
      title: 'Multilingual Keyboard & Offline Packs',
      description:
        "Type fluently with Ge'ez Fidel, Qubee, and Arabic keyboards inside VAvus, and download offline dictionary packs so essential lookups work anywhere.",
      icon: Keyboard,
      accent: 'text-[#FFBE3D]',
    },
  ];

  // If signed in with Email/Password but awaiting email verification
  if (user && !user.emailVerified) {
    return (
      <div className="min-h-screen bg-white dark:bg-slate-950 flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 space-y-5">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/Vavus_Global_Voice_Translator_Icon_6ea89db8.png"
              alt="VAvus Icon"
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-xl object-cover"
            />
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">Verify Your Email</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">{user.email}</p>
            </div>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            We sent a verification link to your inbox. Please verify your email address before accessing your private translations, documents, and cloud sync.
          </p>
          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
          {info && <p className="text-xs text-[#12B886] font-medium">{info}</p>}
          <div className="space-y-2.5">
            <button
              onClick={async () => {
                setBusy(true);
                setError('');
                try {
                  await refreshUser();
                } catch (e) {
                  setError(e instanceof Error ? e.message : 'Refresh failed.');
                } finally {
                  setBusy(false);
                }
              }}
              disabled={busy}
              className="w-full min-h-[44px] rounded-xl bg-[#1746A2] text-white text-sm font-semibold hover:bg-[#123882] transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              <span>I Have Verified — Continue</span>
            </button>
            <button
              onClick={async () => {
                setBusy(true);
                setError('');
                try {
                  await sendVerification();
                  setInfo('Verification email sent again. Please check your inbox.');
                } catch (e) {
                  setError(e instanceof Error ? e.message : 'Unable to send email.');
                } finally {
                  setBusy(false);
                }
              }}
              disabled={busy}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Resend Verification Email
            </button>
            <button
              onClick={logout}
              className="w-full min-h-[44px] text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              Sign out and use another account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      if (authMode === 'login') {
        await signInWithEmail(email, password);
      } else if (authMode === 'register') {
        await registerWithEmail(email, password, displayName);
        setInfo('Account created! Please check your email to verify your address.');
      } else {
        await resetPassword(email);
        setInfo('Password reset link sent to your email.');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('operation-not-allowed')) {
        setError(
          'Email/Password sign-in is not yet enabled in Firebase Console (Authentication -> Sign-in method -> Email/Password). You can sign in immediately with Google below, or enable Email/Password in Firebase Console.'
        );
      } else {
        setError(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Clean 3-Zone Top Bar */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            onClick={() => setStage('welcome')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src="/assets/aistudio/Vavus_Global_Voice_Translator_Icon_6ea89db8.png"
              alt="VAvus"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-xl object-cover"
            />
            <span className="font-display text-xl font-bold tracking-tight text-[#1746A2] dark:text-white">
              VAvus
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <button onClick={() => setStage('welcome')} className="hover:text-[#1746A2] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer">
              Overview
            </button>
            <button onClick={() => setStage('onboarding')} className="hover:text-[#1746A2] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer">
              Tour
            </button>
            <button onClick={() => setStage('auth')} className="hover:text-[#1746A2] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer">
              Sign In
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors cursor-pointer"
            >
              {settings.theme === 'dark' ? <Sun className="w-4 h-4 text-[#FFBE3D]" /> : <Moon className="w-4 h-4 text-slate-600" />}
            </button>
            <PWAInstallButton compact />
            <button
              onClick={() => setStage('auth')}
              className="px-4 py-2 rounded-xl bg-[#1746A2] text-white text-xs font-semibold hover:bg-[#123882] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      {stage === 'welcome' && (
        <main className="flex-1">
          <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-16 grid lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <p className="text-xs font-semibold tracking-wide text-[#12B886]">
                Multilingual Translation & Writing Platform
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
                Speak Any Language. Anywhere, Anytime.
              </h1>
              <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                VAvus unites real-time voice conversation, instant text & image OCR translation, full-document processing, Ge&apos;ez &amp; Qubee multilingual typing, dictionary packs, and an intelligent writing assistant in one cross-device workspace.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  onClick={() => setStage('auth')}
                  className="min-h-[48px] px-6 py-3 rounded-xl bg-[#1746A2] text-white text-sm font-semibold hover:bg-[#123882] transition-colors inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Sign In or Create Account</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setStage('onboarding')}
                  className="min-h-[48px] px-5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors cursor-pointer"
                >
                  Interactive Tour
                </button>
              </div>
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-4 text-left">
                <div>
                  <div className="text-xl font-bold text-[#1746A2] dark:text-[#FFBE3D] tabular-nums">20+</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Priority & global languages</div>
                </div>
                <div>
                  <div className="text-xl font-bold text-[#12B886] tabular-nums">8 Packs</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Offline dictionary lexicons</div>
                </div>
                <div>
                  <div className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">24 Tools</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Voice, OCR, Writer & Reader</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 flex items-stretch">
              <div className="w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex flex-col">
                <img
                  src="/assets/aistudio/Vavus_Translation_App_Branding_Mockup__1__152959a6.png"
                  alt="VAvus Branding Showcase"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover min-h-[280px]"
                />
              </div>
            </div>
          </section>

          <section className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 py-12">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                { icon: Mic, title: 'Voice & Conversation', desc: 'Dual-speaker live conversation, audio recording, transcription, and WAV export.' },
                { icon: FileText, title: 'Document & OCR Studio', desc: 'Upload PDF, DOCX, TXT, RTF, or photos and export translated files cleanly.' },
                { icon: BookOpen, title: 'Dictionary & Offline', desc: 'Definitions, phonetics, personal vocabulary notebooks, and offline packs.' },
                { icon: ShieldCheck, title: 'Private Cloud Sync', desc: 'Encrypted transmission, per-user Firestore ownership rules, and full data export.' },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-2.5"
                >
                  <item.icon className="w-6 h-6 text-[#1746A2] dark:text-[#FFBE3D]" />
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">{item.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </section>
        </main>
      )}

      {stage === 'onboarding' && (
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-2xl w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 space-y-8">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                Step {onboardingStep + 1} of {onboardingSlides.length}
              </span>
              <button
                onClick={() => setStage('auth')}
                className="text-xs font-semibold text-[#1746A2] dark:text-[#FFBE3D] hover:underline cursor-pointer"
              >
                Skip to Sign In
              </button>
            </div>

            {(() => {
              const SlideIcon = onboardingSlides[onboardingStep].icon;
              return (
                <div className="space-y-4 py-4">
                  <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                    <SlideIcon className={`w-7 h-7 ${onboardingSlides[onboardingStep].accent}`} />
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                    {onboardingSlides[onboardingStep].title}
                  </h2>
                  <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                    {onboardingSlides[onboardingStep].description}
                  </p>
                </div>
              );
            })()}

            <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                {onboardingSlides.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setOnboardingStep(idx)}
                    aria-label={`Go to step ${idx + 1}`}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === onboardingStep ? 'w-8 bg-[#1746A2]' : 'w-2 bg-slate-300 dark:bg-slate-700'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-3">
                {onboardingStep > 0 && (
                  <button
                    onClick={() => setOnboardingStep((s) => s - 1)}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium cursor-pointer"
                  >
                    Back
                  </button>
                )}
                {onboardingStep < onboardingSlides.length - 1 ? (
                  <button
                    onClick={() => setOnboardingStep((s) => s + 1)}
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-[#1746A2] text-white text-sm font-semibold hover:bg-[#123882] transition-colors cursor-pointer"
                  >
                    Next
                  </button>
                ) : (
                  <button
                    onClick={() => setStage('auth')}
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-[#12B886] text-white text-sm font-semibold hover:bg-[#0ea376] transition-colors inline-flex items-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Continue to Sign In</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </main>
      )}

      {stage === 'auth' && (
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 space-y-6">
            <div className="flex items-center gap-3">
              <img
                src="/assets/aistudio/Vavus_Global_Voice_Translator_Icon_6ea89db8.png"
                alt="VAvus"
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-xl object-cover"
              />
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {authMode === 'login'
                    ? 'Sign in to VAvus'
                    : authMode === 'register'
                    ? 'Create your VAvus account'
                    : 'Reset your password'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Sync translations, vocabulary, and documents across devices
                </p>
              </div>
            </div>

            <button
              onClick={handleGoogleSignIn}
              disabled={busy}
              className="w-full min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-sm font-semibold text-slate-800 dark:text-white flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
            >
              <Globe className="w-4 h-4 text-[#1746A2] dark:text-[#FFBE3D]" />
              <span>Continue with Google</span>
            </button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
              <span className="px-3 text-xs text-slate-400">or use email</span>
              <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-4">
              {authMode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Abebe Bikila"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1746A2]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1746A2]"
                />
              </div>

              {authMode !== 'reset' && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1746A2]"
                  />
                </div>
              )}

              {error && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-3 text-xs text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}
              {info && (
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 text-xs text-emerald-700 dark:text-emerald-300">
                  {info}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[46px] rounded-xl bg-[#1746A2] text-white text-sm font-semibold hover:bg-[#123882] transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                <span>
                  {authMode === 'login'
                    ? 'Sign In'
                    : authMode === 'register'
                    ? 'Create Account & Verify Email'
                    : 'Send Password Reset Link'}
                </span>
              </button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800">
              {authMode === 'login' ? (
                <>
                  <button onClick={() => setAuthMode('register')} className="text-[#1746A2] dark:text-[#FFBE3D] font-semibold hover:underline cursor-pointer">
                    Create an account
                  </button>
                  <button onClick={() => setAuthMode('reset')} className="hover:underline cursor-pointer">
                    Forgot password?
                  </button>
                </>
              ) : (
                <button onClick={() => setAuthMode('login')} className="text-[#1746A2] dark:text-[#FFBE3D] font-semibold hover:underline cursor-pointer">
                  Back to sign in
                </button>
              )}
            </div>
          </div>
        </main>
      )}
    </div>
  );
};
