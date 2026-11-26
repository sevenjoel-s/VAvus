import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  HelpCircle,
  Loader2,
  Moon,
  Settings,
  Shield,
  Sun,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { LanguageSelect } from '../components/LanguageSelect';
import {
  createSupportMessage,
  deleteUserWorkspaceData,
  exportAllUserData,
  updateUserProfile,
  updateUserSettings,
} from '../lib/firestoreService';

interface AccountScreensProps {
  tab: 'profile' | 'settings';
}

export const AccountScreens: React.FC<AccountScreensProps> = ({ tab }) => {
  const { user, profile, settings, setLocalTheme, deleteAccount, logout } = useAuth();
  const [displayName, setDisplayName] = useState(profile?.displayName || user?.displayName || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [prefSource, setPrefSource] = useState(profile?.preferredSourceLang || 'en');
  const [prefTarget, setPrefTarget] = useState(profile?.preferredTargetLang || 'am');
  const [supportSubject, setSupportSubject] = useState('');
  const [supportBody, setSupportBody] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setNotice('');
    try {
      await updateUserProfile(user.uid, {
        displayName: displayName.trim() || 'VAvus User',
        bio: bio.trim(),
        preferredSourceLang: prefSource,
        preferredTargetLang: prefTarget,
      });
      setNotice('Profile and language preferences saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !supportSubject.trim() || !supportBody.trim()) return;
    setSaving(true);
    setNotice('');
    try {
      await createSupportMessage({
        uid: user.uid,
        email: user.email || '',
        subject: supportSubject.trim(),
        message: supportBody.trim(),
      });
      setSupportSubject('');
      setSupportBody('');
      setNotice('Support message submitted. An administrator will review your request.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send support message.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportData = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const payload = await exportAllUserData(user.uid);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vavus-data-export-${user.uid.slice(0, 8)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setNotice('Your complete VAvus data export has downloaded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user) return;
    setSaving(true);
    setError('');
    try {
      await deleteUserWorkspaceData(user.uid);
      await deleteAccount();
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message} (If Firebase requires recent authentication, please sign out, sign back in, and try again.)`
          : 'Account deletion failed.'
      );
      setSaving(false);
    }
  };

  if (tab === 'profile') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <UserIcon className="w-6 h-6 text-[#1746A2] dark:text-[#FFBE3D]" />
            <span>User Profile &amp; Support</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage your identity, default language pair, and reach VAvus support.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleSaveProfile} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex items-center gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-2xl object-cover"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-[#1746A2] text-white flex items-center justify-center font-bold text-xl">
                  {(displayName || user?.email || 'V')[0].toUpperCase()}
                </div>
              )}
              <div>
                <div className="font-semibold text-slate-900 dark:text-white">{displayName || 'VAvus User'}</div>
                <div className="text-xs text-slate-500">{user?.email}</div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Display Name</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Bio / Role</label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={2}
                placeholder="Translator, educator, traveler..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <LanguageSelect label="Preferred Source" value={prefSource} onChange={setPrefSource} />
              <LanguageSelect label="Preferred Target" value={prefTarget} onChange={setPrefTarget} />
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={logout}
                className="text-xs font-semibold text-slate-500 hover:text-rose-600 cursor-pointer"
              >
                Sign Out
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#1746A2] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save Profile</span>
              </button>
            </div>
          </form>

          <form onSubmit={handleSupportSubmit} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-[#12B886]" />
              <span>Contact Support</span>
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Subject</label>
              <input
                type="text"
                required
                value={supportSubject}
                onChange={(e) => setSupportSubject(e.target.value)}
                placeholder="Question about language packs, documents, or billing"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Message</label>
              <textarea
                required
                rows={4}
                value={supportBody}
                onChange={(e) => setSupportBody(e.target.value)}
                placeholder="Describe how we can help..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#12B886] text-white text-xs font-semibold cursor-pointer"
            >
              Send Support Request
            </button>
          </form>
        </div>

        {notice && (
          <p className="text-xs font-medium text-[#12B886] flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>{notice}</span>
          </p>
        )}
        {error && <p className="text-xs text-rose-600">{error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Settings className="w-6 h-6 text-[#1746A2] dark:text-[#FFBE3D]" />
          <span>App Settings &amp; Privacy</span>
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Customize theme, voice synthesis defaults, privacy controls, data export, and account lifecycle.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Appearance &amp; Speech</h2>

          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-white">Color Theme</div>
              <div className="text-xs text-slate-500">Switch between Light and Dark workspaces</div>
            </div>
            <button
              onClick={() => {
                const next = settings.theme === 'dark' ? 'light' : 'dark';
                setLocalTheme(next);
                if (user) updateUserSettings(user.uid, { theme: next }).catch(() => {});
              }}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              {settings.theme === 'dark' ? <Sun className="w-4 h-4 text-[#FFBE3D]" /> : <Moon className="w-4 h-4 text-[#1746A2]" />}
              <span>{settings.theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>
            </button>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-white">Preferred AI Voice</div>
              <div className="text-xs text-slate-500">Default speaker voice for translations and reader</div>
            </div>
            <select
              value={settings.voiceGender}
              onChange={(e) => {
                const v = e.target.value as 'female' | 'male';
                if (user) updateUserSettings(user.uid, { voiceGender: v }).catch(() => {});
              }}
              className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs"
            >
              <option value="female">Female (Kore)</option>
              <option value="male">Male (Charon)</option>
            </select>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-white">Default Speech Speed</div>
              <div className="text-xs text-slate-500">Playback tempo across voice &amp; reader</div>
            </div>
            <select
              value={settings.speechRate}
              onChange={(e) => {
                const r = Number(e.target.value);
                if (user) updateUserSettings(user.uid, { speechRate: r }).catch(() => {});
              }}
              className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs tabular-nums"
            >
              <option value={0.75}>0.75x</option>
              <option value={1}>1.0x</option>
              <option value={1.25}>1.25x</option>
              <option value={1.5}>1.5x</option>
            </select>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#12B886]" />
            <span>Privacy, Data Export &amp; Account Deletion</span>
          </h2>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.consentAudioTraining}
              onChange={(e) => {
                if (user) updateUserSettings(user.uid, { consentAudioTraining: e.target.checked }).catch(() => {});
              }}
              className="mt-1 rounded border-slate-300"
            />
            <span className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Opt-in consent: Allow anonymized diagnostics to improve speech recognition quality. Private documents and recordings are never used for AI training without this explicit consent.
            </span>
          </label>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <button
              onClick={handleExportData}
              disabled={saving}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#1746A2] dark:text-[#FFBE3D]" />
              <span>Export All My Data (JSON)</span>
            </button>

            {!confirmDelete ? (
              <button
                onClick={() => setConfirmDelete(true)}
                className="w-full min-h-[44px] rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete My Account &amp; Data</span>
              </button>
            ) : (
              <div className="rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/40 p-3 space-y-2">
                <p className="text-xs text-rose-700 dark:text-rose-300 font-medium">
                  This permanently deletes your translations, vocabulary, documents, and account. Confirm?
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={handleDeleteAccount}
                    disabled={saving}
                    className="flex-1 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Confirm Permanent Delete
                  </button>
                  <button
                    onClick={() => setConfirmDelete(false)}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
          {notice && <p className="text-xs text-[#12B886]">{notice}</p>}
          {error && <p className="text-xs text-rose-600">{error}</p>}
        </div>
      </div>
    </div>
  );
};
