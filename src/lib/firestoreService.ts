import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';

export function makeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export interface UserProfileData {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  preferredSourceLang: string;
  preferredTargetLang: string;
  preferredVoice?: string;
  bio?: string;
}

export interface UserSettingsData {
  userId: string;
  theme: 'light' | 'dark';
  voiceGender: 'female' | 'male';
  speechRate: number;
  keyboardLayout: string;
  keyboardSize: 'compact' | 'medium' | 'large';
  keyboardTheme: 'royal' | 'emerald' | 'amber' | 'slate';
  autoDetect: boolean;
  consentAudioTraining: boolean;
  downloadedPacks: string[];
}

export interface SubscriptionData {
  userId: string;
  plan: 'free' | 'premium_monthly' | 'premium_yearly';
  status: 'active' | 'canceled' | 'past_due';
  priceUsd: number;
  billingCycle: 'none' | 'monthly' | 'yearly';
  verifiedPaymentRef?: string;
  dailyTranslationLimit: number;
  maxDocSizeMb: number;
}

export interface SystemConfigData {
  id: string;
  monthlyPriceUsd: number;
  yearlyPriceUsd: number;
  freeDailyLimit: number;
  premiumDailyLimit: number;
  freeMaxDocMb: number;
  premiumMaxDocMb: number;
  defaultAiProvider: string;
  enabledLanguages: string[];
}

export const DEFAULT_SYSTEM_CONFIG: SystemConfigData = {
  id: 'global',
  monthlyPriceUsd: 12,
  yearlyPriceUsd: 99,
  freeDailyLimit: 50,
  premiumDailyLimit: 2500,
  freeMaxDocMb: 5,
  premiumMaxDocMb: 25,
  defaultAiProvider: 'gemini',
  enabledLanguages: [
    'am', 'en', 'om', 'ti', 'so', 'ar', 'fr', 'sw', 'es', 'de', 'zh', 'hi', 'it', 'pt', 'tr', 'ja', 'ko',
  ],
};

export async function initializeUserAccount(user: User): Promise<void> {
  if (!user.emailVerified) return;
  const uid = user.uid;
  const isBootstrappedAdmin = user.email === BOOTSTRAPPED_ADMIN_EMAIL && user.emailVerified;

  try {
    const userRef = doc(db, 'users', uid);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      await setDoc(userRef, {
        uid,
        displayName: (user.displayName || user.email?.split('@')[0] || 'VAvus User').slice(0, 100),
        role: 'user',
        plan: 'free',
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const profileRef = doc(db, 'user_profiles', uid);
    const profileSnap = await getDoc(profileRef);
    if (!profileSnap.exists()) {
      await setDoc(profileRef, {
        uid,
        email: (user.email || '').slice(0, 254),
        displayName: (user.displayName || user.email?.split('@')[0] || 'VAvus User').slice(0, 100),
        photoURL: (user.photoURL || '').slice(0, 500),
        preferredSourceLang: 'en',
        preferredTargetLang: 'am',
        preferredVoice: 'Kore',
        bio: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const settingsRef = doc(db, 'user_settings', uid);
    const settingsSnap = await getDoc(settingsRef);
    if (!settingsSnap.exists()) {
      await setDoc(settingsRef, {
        userId: uid,
        theme: 'light',
        voiceGender: 'female',
        speechRate: 1.0,
        keyboardLayout: 'am',
        keyboardSize: 'medium',
        keyboardTheme: 'royal',
        autoDetect: true,
        consentAudioTraining: false,
        downloadedPacks: [],
        updatedAt: serverTimestamp(),
      });
    }

    const subRef = doc(db, 'subscriptions', uid);
    const subSnap = await getDoc(subRef);
    if (!subSnap.exists()) {
      await setDoc(subRef, {
        userId: uid,
        plan: 'free',
        status: 'active',
        priceUsd: 0,
        billingCycle: 'none',
        dailyTranslationLimit: 50,
        maxDocSizeMb: 5,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (isBootstrappedAdmin) {
      const configRef = doc(db, 'system_config', 'global');
      const configSnap = await getDoc(configRef);
      if (!configSnap.exists()) {
        await setDoc(configRef, {
          ...DEFAULT_SYSTEM_CONFIG,
          updatedAt: serverTimestamp(),
        });
      }
      const adminRef = doc(db, 'admin_users', uid);
      const adminSnap = await getDoc(adminRef);
      if (!adminSnap.exists()) {
        await setDoc(adminRef, {
          uid,
          email: user.email || BOOTSTRAPPED_ADMIN_EMAIL,
          role: 'super_admin',
          grantedBy: 'system_bootstrap',
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export function subscribeUserOwnedCollection<T>(
  collectionName: string,
  uid: string,
  onData: (rows: T[]) => void,
  maxRows = 50
): Unsubscribe {
  const q = query(
    collection(db, collectionName),
    where('userId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(maxRows)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ ...d.data(), id: d.id } as T)));
    },
    (error) => {
      // Fallback if composite index is still building or missing on custom fields
      if (error.message.includes('index')) {
        const simpleQ = query(collection(db, collectionName), where('userId', '==', uid), limit(maxRows));
        onSnapshot(
          simpleQ,
          (snap2) => onData(snap2.docs.map((d) => ({ ...d.data(), id: d.id } as T))),
          (err2) => handleFirestoreError(err2, OperationType.LIST, collectionName)
        );
        return;
      }
      handleFirestoreError(error, OperationType.LIST, collectionName);
    }
  );
}

export async function saveTranslationRecord(params: {
  uid: string;
  sourceLang: string;
  targetLang: string;
  detectedLang?: string;
  sourceText: string;
  translatedText: string;
  style: 'neutral' | 'formal' | 'informal';
  alternatives?: string[];
  mode?: 'text' | 'voice' | 'conversation' | 'image' | 'document';
  isFavorite?: boolean;
}): Promise<string> {
  const id = makeId('tr');
  const histId = makeId('hist');
  try {
    await setDoc(doc(db, 'translations', id), {
      id,
      userId: params.uid,
      sourceLang: params.sourceLang.slice(0, 32),
      targetLang: params.targetLang.slice(0, 32),
      detectedLang: (params.detectedLang || params.sourceLang).slice(0, 32),
      sourceText: params.sourceText.slice(0, 10000),
      translatedText: params.translatedText.slice(0, 10000),
      style: params.style,
      alternatives: (params.alternatives || []).slice(0, 10).map((s) => String(s).slice(0, 500)),
      isFavorite: Boolean(params.isFavorite),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'translation_history', histId), {
      id: histId,
      userId: params.uid,
      mode: params.mode || 'text',
      sourceLang: params.sourceLang.slice(0, 32),
      targetLang: params.targetLang.slice(0, 32),
      sourceText: params.sourceText.slice(0, 10000),
      translatedText: params.translatedText.slice(0, 10000),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `translations/${id}`);
  }
}

export async function toggleFavoriteTranslation(params: {
  uid: string;
  sourceLang: string;
  targetLang: string;
  sourceText: string;
  translatedText: string;
  translationId?: string;
}): Promise<string> {
  const favId = params.translationId ? `fav_${params.translationId}` : makeId('fav');
  try {
    const ref = doc(db, 'favorite_translations', favId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await deleteDoc(ref);
      if (params.translationId) {
        await updateDoc(doc(db, 'translations', params.translationId), {
          isFavorite: false,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
      return '';
    }
    await setDoc(ref, {
      id: favId,
      userId: params.uid,
      sourceLang: params.sourceLang.slice(0, 32),
      targetLang: params.targetLang.slice(0, 32),
      sourceText: params.sourceText.slice(0, 10000),
      translatedText: params.translatedText.slice(0, 10000),
      createdAt: serverTimestamp(),
    });
    if (params.translationId) {
      await updateDoc(doc(db, 'translations', params.translationId), {
        isFavorite: true,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
    return favId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `favorite_translations/${favId}`);
  }
}

export async function saveVocabularyWord(params: {
  uid: string;
  listId?: string;
  word: string;
  language: string;
  targetLanguage: string;
  translation: string;
  phonetic?: string;
  partOfSpeech?: string;
  definition?: string;
  notes?: string;
  isFavorite?: boolean;
}): Promise<string> {
  const id = makeId('vocab');
  try {
    await setDoc(doc(db, 'vocabulary_words', id), {
      id,
      userId: params.uid,
      listId: (params.listId || 'default').slice(0, 128),
      word: params.word.slice(0, 150),
      language: params.language.slice(0, 32),
      targetLanguage: params.targetLanguage.slice(0, 32),
      translation: params.translation.slice(0, 300),
      phonetic: (params.phonetic || '').slice(0, 150),
      partOfSpeech: (params.partOfSpeech || '').slice(0, 50),
      definition: (params.definition || '').slice(0, 2000),
      notes: (params.notes || '').slice(0, 1000),
      isFavorite: params.isFavorite ?? true,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `vocabulary_words/${id}`);
  }
}

export async function saveVocabularyList(params: {
  uid: string;
  title: string;
  description: string;
  language: string;
}): Promise<string> {
  const id = makeId('vlist');
  try {
    await setDoc(doc(db, 'vocabulary_lists', id), {
      id,
      userId: params.uid,
      title: params.title.slice(0, 120),
      description: params.description.slice(0, 400),
      language: params.language.slice(0, 32),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `vocabulary_lists/${id}`);
  }
}

export async function saveWritingProject(params: {
  id?: string;
  uid: string;
  title: string;
  style: string;
  language: string;
  originalText: string;
  improvedText?: string;
  outline?: string;
  feedback?: string;
  action?: string;
}): Promise<string> {
  const projectId = params.id || makeId('wp');
  try {
    const ref = doc(db, 'writing_projects', projectId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        title: params.title.slice(0, 200),
        style: params.style.slice(0, 64),
        language: params.language.slice(0, 32),
        originalText: params.originalText.slice(0, 50000),
        improvedText: (params.improvedText || '').slice(0, 50000),
        outline: (params.outline || '').slice(0, 10000),
        feedback: (params.feedback || '').slice(0, 10000),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: projectId,
        userId: params.uid,
        title: params.title.slice(0, 200),
        style: params.style.slice(0, 64),
        language: params.language.slice(0, 32),
        originalText: params.originalText.slice(0, 50000),
        improvedText: (params.improvedText || '').slice(0, 50000),
        outline: (params.outline || '').slice(0, 10000),
        feedback: (params.feedback || '').slice(0, 10000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (params.improvedText) {
      const histId = makeId('wh');
      await setDoc(doc(db, 'writing_history', histId), {
        id: histId,
        userId: params.uid,
        projectId,
        action: (params.action || 'improve').slice(0, 64),
        style: params.style.slice(0, 64),
        beforeText: params.originalText.slice(0, 30000),
        afterText: params.improvedText.slice(0, 30000),
        createdAt: serverTimestamp(),
      });
    }
    return projectId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `writing_projects/${projectId}`);
  }
}

export async function saveQuickReplyRecord(params: {
  uid: string;
  category: string;
  language: string;
  tone: string;
  purpose: string;
  replyText: string;
  translatedReply: string;
}): Promise<string> {
  const id = makeId('qr');
  try {
    await setDoc(doc(db, 'quick_replies', id), {
      id,
      userId: params.uid,
      category: params.category.slice(0, 64),
      language: params.language.slice(0, 32),
      tone: params.tone.slice(0, 64),
      purpose: params.purpose.slice(0, 200),
      replyText: params.replyText.slice(0, 4000),
      translatedReply: params.translatedReply.slice(0, 4000),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `quick_replies/${id}`);
  }
}

export async function saveDocumentRecord(params: {
  uid: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  detectedLanguage: string;
  extractedText: string;
  readingProgress?: number;
}): Promise<string> {
  const id = makeId('doc');
  try {
    await setDoc(doc(db, 'documents', id), {
      id,
      userId: params.uid,
      fileName: params.fileName.slice(0, 255),
      fileType: params.fileType.slice(0, 64),
      fileSize: params.fileSize,
      detectedLanguage: params.detectedLanguage.slice(0, 32),
      extractedText: params.extractedText.slice(0, 100000),
      wordCount: params.extractedText.trim() ? params.extractedText.trim().split(/\s+/).length : 0,
      readingProgress: params.readingProgress ?? 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `documents/${id}`);
  }
}

export async function saveDocumentTranslationRecord(params: {
  uid: string;
  documentId: string;
  fileName: string;
  sourceLang: string;
  targetLang: string;
  translatedText: string;
}): Promise<string> {
  const id = makeId('doctr');
  try {
    await setDoc(doc(db, 'document_translations', id), {
      id,
      userId: params.uid,
      documentId: params.documentId.slice(0, 128),
      fileName: params.fileName.slice(0, 255),
      sourceLang: params.sourceLang.slice(0, 32),
      targetLang: params.targetLang.slice(0, 32),
      translatedText: params.translatedText.slice(0, 120000),
      status: 'completed',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `document_translations/${id}`);
  }
}

export async function saveVoiceRecordingRecord(params: {
  uid: string;
  title: string;
  language: string;
  durationSeconds: number;
  mimeType: string;
  audioBase64?: string;
}): Promise<string> {
  const id = makeId('rec');
  try {
    const payload: Record<string, unknown> = {
      id,
      userId: params.uid,
      title: params.title.slice(0, 150),
      language: params.language.slice(0, 32),
      durationSeconds: Math.max(0, Math.min(3600, params.durationSeconds)),
      mimeType: params.mimeType.slice(0, 64),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (params.audioBase64 && params.audioBase64.length <= 700000) {
      payload.audioBase64 = params.audioBase64;
    }
    await setDoc(doc(db, 'voice_recordings', id), payload);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `voice_recordings/${id}`);
  }
}

export async function saveVoiceTranscriptionRecord(params: {
  uid: string;
  recordingId: string;
  language: string;
  targetLanguage?: string;
  transcript: string;
  translatedTranscript?: string;
}): Promise<string> {
  const id = makeId('vtr');
  try {
    await setDoc(doc(db, 'voice_transcriptions', id), {
      id,
      userId: params.uid,
      recordingId: params.recordingId.slice(0, 128),
      language: params.language.slice(0, 32),
      targetLanguage: (params.targetLanguage || '').slice(0, 32),
      transcript: params.transcript.slice(0, 20000),
      translatedTranscript: (params.translatedTranscript || '').slice(0, 20000),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `voice_transcriptions/${id}`);
  }
}

export async function updateUserSettings(uid: string, patch: Partial<UserSettingsData>): Promise<void> {
  try {
    const ref = doc(db, 'user_settings', uid);
    await updateDoc(ref, {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `user_settings/${uid}`);
  }
}

export async function updateUserProfile(uid: string, patch: Partial<UserProfileData>): Promise<void> {
  try {
    await updateDoc(doc(db, 'user_profiles', uid), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
    if (patch.displayName) {
      await updateDoc(doc(db, 'users', uid), {
        displayName: patch.displayName.slice(0, 100),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `user_profiles/${uid}`);
  }
}

export async function logUsage(params: {
  uid: string;
  feature: string;
  provider: string;
  model: string;
  tokensEstimate: number;
  status: 'success' | 'error';
  errorMessage?: string;
  latencyMs: number;
}): Promise<void> {
  const id = makeId('log');
  try {
    const payload: Record<string, unknown> = {
      id,
      userId: params.uid,
      feature: params.feature.slice(0, 64),
      provider: params.provider.slice(0, 64),
      model: params.model.slice(0, 64),
      tokensEstimate: Math.max(0, Math.round(params.tokensEstimate)),
      status: params.status,
      latencyMs: Math.max(0, Math.round(params.latencyMs)),
      createdAt: serverTimestamp(),
    };
    if (params.errorMessage) {
      payload.errorMessage = params.errorMessage.slice(0, 500);
    }
    await setDoc(doc(db, 'usage_logs', id), payload);
  } catch {
    // Do not interrupt user operation if telemetry logging fails
  }
}

export async function createSupportMessage(params: {
  uid: string;
  email: string;
  subject: string;
  message: string;
}): Promise<string> {
  const id = makeId('sup');
  try {
    await setDoc(doc(db, 'support_messages', id), {
      id,
      userId: params.uid,
      email: params.email.slice(0, 254),
      subject: params.subject.slice(0, 200),
      message: params.message.slice(0, 4000),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `support_messages/${id}`);
  }
}

export async function createUserNotification(params: {
  uid: string;
  title: string;
  message: string;
  category?: 'system' | 'translation' | 'subscription' | 'admin';
}): Promise<string> {
  const id = makeId('notif');
  try {
    await setDoc(doc(db, 'notifications', id), {
      id,
      userId: params.uid,
      title: params.title.slice(0, 160),
      message: params.message.slice(0, 1000),
      category: params.category || 'system',
      isRead: false,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `notifications/${id}`);
  }
}

export async function deleteUserDocument(collectionName: string, docId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, collectionName, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${collectionName}/${docId}`);
  }
}

export async function exportAllUserData(uid: string): Promise<Record<string, unknown>> {
  const collectionsToExport = [
    'translations',
    'translation_history',
    'favorite_translations',
    'vocabulary_lists',
    'vocabulary_words',
    'voice_recordings',
    'voice_transcriptions',
    'documents',
    'document_translations',
    'writing_projects',
    'quick_replies',
  ];
  const output: Record<string, unknown> = { exportedAt: new Date().toISOString(), uid };
  try {
    const profileSnap = await getDoc(doc(db, 'user_profiles', uid));
    const settingsSnap = await getDoc(doc(db, 'user_settings', uid));
    const subSnap = await getDoc(doc(db, 'subscriptions', uid));
    output.profile = profileSnap.exists() ? profileSnap.data() : null;
    output.settings = settingsSnap.exists() ? settingsSnap.data() : null;
    output.subscription = subSnap.exists() ? subSnap.data() : null;

    for (const col of collectionsToExport) {
      const snap = await getDocs(query(collection(db, col), where('userId', '==', uid)));
      output[col] = snap.docs.map((d) => d.data());
    }
    return output;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `export/${uid}`);
  }
}

export async function deleteUserWorkspaceData(uid: string): Promise<void> {
  const ownedCols = [
    'translations',
    'translation_history',
    'favorite_translations',
    'vocabulary_lists',
    'vocabulary_words',
    'voice_recordings',
    'voice_transcriptions',
    'documents',
    'document_translations',
    'writing_projects',
    'writing_history',
    'quick_replies',
    'notifications',
    'support_messages',
  ];
  try {
    for (const col of ownedCols) {
      const snap = await getDocs(query(collection(db, col), where('userId', '==', uid)));
      for (const d of snap.docs) {
        await deleteDoc(d.ref);
      }
    }
    await deleteDoc(doc(db, 'user_settings', uid)).catch(() => {});
    await deleteDoc(doc(db, 'subscriptions', uid)).catch(() => {});
    await deleteDoc(doc(db, 'user_profiles', uid)).catch(() => {});
    await deleteDoc(doc(db, 'users', uid)).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `account/${uid}`);
  }
}
