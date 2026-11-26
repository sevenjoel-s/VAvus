import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc, deleteDoc } from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  DEFAULT_SYSTEM_CONFIG,
  initializeUserAccount,
  type SubscriptionData,
  type SystemConfigData,
  type UserProfileData,
  type UserSettingsData,
} from '../lib/firestoreService';
import { clearPendingSyncItem, getPendingSyncItems } from '../lib/offlineDb';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  isOnline: boolean;
  profile: UserProfileData | null;
  settings: UserSettingsData;
  subscription: SubscriptionData | null;
  systemConfig: SystemConfigData;
  pendingSyncCount: number;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string, displayName: string) => Promise<void>;
  sendVerification: () => Promise<void>;
  refreshUser: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  toggleTheme: () => void;
  setLocalTheme: (theme: 'light' | 'dark') => void;
}

const DEFAULT_SETTINGS: UserSettingsData = {
  userId: '',
  theme: 'light',
  voiceGender: 'female',
  speechRate: 1.0,
  keyboardLayout: 'am',
  keyboardSize: 'medium',
  keyboardTheme: 'royal',
  autoDetect: true,
  consentAudioTraining: false,
  downloadedPacks: [],
};

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [settings, setSettings] = useState<UserSettingsData>(() => {
    const savedTheme = (localStorage.getItem('vavus_theme') as 'light' | 'dark') || 'light';
    return { ...DEFAULT_SETTINGS, theme: savedTheme };
  });
  const [subscription, setSubscription] = useState<SubscriptionData | null>(null);
  const [systemConfig, setSystemConfig] = useState<SystemConfigData>(DEFAULT_SYSTEM_CONFIG);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const isOnline = useOnlineStatus();

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('vavus_theme', settings.theme);
  }, [settings.theme]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        if (currentUser.emailVerified) {
          await initializeUserAccount(currentUser).catch(() => {});
        }
        const emailAdmin =
          currentUser.email === BOOTSTRAPPED_ADMIN_EMAIL && currentUser.emailVerified;
        if (emailAdmin) {
          setIsAdmin(true);
        } else {
          try {
            const adminDoc = await getDoc(doc(db, 'admin_users', currentUser.uid));
            setIsAdmin(adminDoc.exists() && currentUser.emailVerified);
          } catch {
            setIsAdmin(false);
          }
        }
      } else {
        setIsAdmin(false);
        setProfile(null);
        setSubscription(null);
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) return;
    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'user_profiles', user.uid),
        (snap) => {
          if (snap.exists()) setProfile(snap.data() as UserProfileData);
        },
        (err) => {
          if (user.emailVerified) handleFirestoreError(err, OperationType.GET, `user_profiles/${user.uid}`);
        }
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'user_settings', user.uid),
        (snap) => {
          if (snap.exists()) {
            setSettings((prev) => ({ ...prev, ...(snap.data() as UserSettingsData) }));
          }
        },
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'subscriptions', user.uid),
        (snap) => {
          if (snap.exists()) setSubscription(snap.data() as SubscriptionData);
        },
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'system_config', 'global'),
        (snap) => {
          if (snap.exists()) setSystemConfig({ ...DEFAULT_SYSTEM_CONFIG, ...(snap.data() as SystemConfigData) });
        },
        () => {}
      )
    );

    return () => unsubs.forEach((u) => u());
  }, [user]);

  // Sync pending offline items when connectivity returns
  useEffect(() => {
    let active = true;
    async function flushQueue() {
      const items = await getPendingSyncItems().catch(() => []);
      if (!active) return;
      setPendingSyncCount(items.length);
      if (!isOnline || !user || !user.emailVerified || items.length === 0) return;

      for (const item of items) {
        try {
          if (item.action === 'set' && item.payload) {
            await setDoc(doc(db, item.collectionName, item.docId), {
              ...item.payload,
              userId: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else if (item.action === 'delete') {
            await deleteDoc(doc(db, item.collectionName, item.docId));
          }
          await clearPendingSyncItem(item.id);
        } catch {
          // Retain failed item in queue
        }
      }
      const remaining = await getPendingSyncItems().catch(() => []);
      if (active) setPendingSyncCount(remaining.length);
    }
    flushQueue();
    return () => {
      active = false;
    };
  }, [isOnline, user]);

  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const signInWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const registerWithEmail = async (email: string, password: string, displayName: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    if (displayName.trim()) {
      await updateProfile(cred.user, { displayName: displayName.trim() });
    }
    await sendEmailVerification(cred.user);
  };

  const sendVerification = async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const refreshUser = async () => {
    if (auth.currentUser) {
      await auth.currentUser.reload();
      setUser({ ...auth.currentUser } as User);
      if (auth.currentUser.emailVerified) {
        await initializeUserAccount(auth.currentUser);
      }
    }
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
  };

  const logout = async () => {
    await signOut(auth);
  };

  const deleteAccount = async () => {
    if (auth.currentUser) {
      await deleteUser(auth.currentUser);
    }
  };

  const setLocalTheme = (theme: 'light' | 'dark') => {
    setSettings((prev) => ({ ...prev, theme }));
  };

  const toggleTheme = () => {
    setLocalTheme(settings.theme === 'dark' ? 'light' : 'dark');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin,
        isOnline,
        profile,
        settings,
        subscription,
        systemConfig,
        pendingSyncCount,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        sendVerification,
        refreshUser,
        resetPassword,
        logout,
        deleteAccount,
        toggleTheme,
        setLocalTheme,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
