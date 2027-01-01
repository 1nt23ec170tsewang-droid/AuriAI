import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { API_BASE } from '../utils/config';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../utils/firebase';

// ── Types ──────────────────────────────────────────────────────────────────────
export interface ProfileData {
  name: string;
  email: string;
  phone: string;
  role: string;
  company: string;
  location: string;
  bio: string;
  avatar?: string;
  banner?: string;
}

export interface NotificationSettings {
  emailNotifications: boolean;
  pushNotifications: boolean;
  dailySummary: boolean;
  taskReminders: boolean;
  overdueAlerts: boolean;
  emailAlerts: boolean;
  calendarReminders: boolean;
  morningBriefing: boolean;
  teamTaskAssignments: boolean;
}

export interface AISettings {
  communicationStyle: 'Professional' | 'Casual' | 'Concise';
  proactiveSuggestions: boolean;
  autoScheduleTasks: boolean;
}

export interface AppearanceSettings {
  theme: 'light' | 'dark' | 'auto';
}

export interface SecuritySettings {
  twoFactor: boolean;
  sessionTimeout: boolean;
}

export interface PrivacySettings {
  hideHistory: boolean;
  autoDeleteHistory: boolean;
  incognitoMode: boolean;
}

interface SettingsContextType {
  profile: ProfileData;
  updateProfile: (data: Partial<ProfileData>) => void;
  notifications: NotificationSettings;
  updateNotifications: (data: Partial<NotificationSettings>) => void;
  aiSettings: AISettings;
  updateAISettings: (data: Partial<AISettings>) => void;
  appearance: AppearanceSettings;
  updateAppearance: (data: Partial<AppearanceSettings>) => void;
  security: SecuritySettings;
  updateSecurity: (data: Partial<SecuritySettings>) => void;
  privacy: PrivacySettings;
  updatePrivacy: (data: Partial<PrivacySettings>) => void;
  clearAllHistory: () => void;
  isDark: boolean;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function save<T>(key: string, value: T) {
  localStorage.setItem(key, JSON.stringify(value));
}

// ── Context ───────────────────────────────────────────────────────────────────
const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export function SettingsProvider({ children, userEmail, userName, userCompany, userRole }: {
  children: ReactNode;
  userEmail?: string;
  userName?: string;
  userCompany?: string;
  userRole?: string;
}) {
  const { token, user } = useAuth();

  const [profile, setProfile] = useState<ProfileData>(() =>
    load('ama_profile', {
      name: userName || '',
      email: userEmail || '',
      phone: '',
      role: userRole || '',
      company: userCompany || '',
      location: '',
      bio: '',
    })
  );

  const [notifications, setNotifications] = useState<NotificationSettings>(() =>
    load('ama_notifications', {
      emailNotifications: true,
      pushNotifications: true,
      dailySummary: false,
      taskReminders: true,
      overdueAlerts: true,
      emailAlerts: true,
      calendarReminders: true,
      morningBriefing: false,
      teamTaskAssignments: true
    })
  );

  const [aiSettings, setAISettings] = useState<AISettings>(() =>
    load('ama_ai_settings', {
      communicationStyle: 'Professional',
      proactiveSuggestions: true,
      autoScheduleTasks: false,
    })
  );

  const [appearance, setAppearance] = useState<AppearanceSettings>(() =>
    load('ama_appearance', { theme: 'light' })
  );

  const [security, setSecurity] = useState<SecuritySettings>(() =>
    load('ama_security', {
      twoFactor: false,
      sessionTimeout: false,
    })
  );

  const [privacy, setPrivacy] = useState<PrivacySettings>(() =>
    load('ama_privacy', {
      hideHistory: false,
      autoDeleteHistory: false,
      incognitoMode: false,
    })
  );

  useEffect(() => {
    if (!db || !user?.id) return;
    return onSnapshot(doc(db, 'users', user.id), (snapshot) => {
      const data = snapshot.data();
      if (!data) return;
      if (data.profile) setProfile(prev => ({ ...prev, ...data.profile }));
      if (data.settings?.notifications) setNotifications(prev => ({ ...prev, ...data.settings.notifications }));
      if (data.settings?.aiSettings) setAISettings(prev => ({ ...prev, ...data.settings.aiSettings }));
      if (data.settings?.privacy) setPrivacy(prev => ({ ...prev, ...data.settings.privacy }));
      if (data.settings?.security) setSecurity(prev => ({ ...prev, ...data.settings.security }));
    }, (error) => {
      console.warn('Failed to sync settings from Firestore:', error);
    });
  }, [user?.id]);

  // Dynamically sync profile details from active auth session
  useEffect(() => {
    setProfile(prev => {
      const updates: Partial<ProfileData> = {};
      if (userName && userName !== 'User' && prev.name !== userName) {
        updates.name = userName;
      }
      if (userEmail && userEmail !== 'user@example.com' && prev.email !== userEmail) {
        updates.email = userEmail;
      }
      if (userCompany && prev.company !== userCompany) {
        updates.company = userCompany;
      }
      if (userRole && prev.role !== userRole) {
        updates.role = userRole;
      }
      if (Object.keys(updates).length > 0) {
        return { ...prev, ...updates };
      }
      return prev;
    });
  }, [userName, userEmail, userCompany, userRole]);

  // Persist settings
  useEffect(() => { save('ama_profile', profile); }, [profile]);
  useEffect(() => { save('ama_notifications', notifications); }, [notifications]);
  useEffect(() => { save('ama_ai_settings', aiSettings); }, [aiSettings]);
  useEffect(() => { save('ama_appearance', appearance); }, [appearance]);
  useEffect(() => { save('ama_security', security); }, [security]);
  useEffect(() => { save('ama_privacy', privacy); }, [privacy]);

  // ── Dark mode: reactive state + apply class to <html> ───────────────────────
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const isDark = appearance.theme === 'dark' || (appearance.theme === 'auto' && systemPrefersDark);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // Sync notification settings from server when token becomes available
  useEffect(() => {
    if (!token) return;
    const fetchSettings = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/user/settings`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        if (res.ok) {
          const data = await res.json();
          if (data.settings) {
            setNotifications(prev => ({
              ...prev,
              ...data.settings
            }));
          }
          if (data.aiSettings) {
            setAISettings(prev => ({ ...prev, ...data.aiSettings }));
          }
          if (data.privacy) {
            setPrivacy(prev => ({ ...prev, ...data.privacy }));
          }
          if (data.security) {
            setSecurity(prev => ({ ...prev, ...data.security }));
          }
        }
      } catch (err) {
        console.warn('Failed to load settings from server:', err);
      }
    };
    fetchSettings();
  }, [token]);

  // ── Updaters ─────────────────────────────────────────────────────────────────
  const updateProfile = useCallback((data: Partial<ProfileData>) => {
    setProfile(prev => {
      const updated = { ...prev, ...data };
      if (user?.id && db) {
        setDoc(doc(db, 'users', user.id), { profile: updated }, { merge: true }).catch(err =>
          console.warn('Failed to sync profile to Firestore:', err)
        );
      }
      return updated;
    });
  }, [user?.id]);
  const updateNotifications = useCallback((data: Partial<NotificationSettings>) => {
    setNotifications(prev => {
      const updated = { ...prev, ...data };
      if (user?.id && db) {
        setDoc(doc(db, 'users', user.id), {
          settings: { notifications: updated }
        }, { merge: true }).catch(err => console.warn('Failed to sync notifications:', err));
      }
      if (token) {
        fetch(`${API_BASE}/api/user/settings`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ settings: updated })
        }).catch(err => console.warn('Failed to sync settings with server:', err));
      }
      return updated;
    });
  }, [token, user?.id]);
  const updateAISettings = useCallback((data: Partial<AISettings>) => {
    setAISettings(prev => {
      const updated = { ...prev, ...data };
      if (user?.id && db) {
        setDoc(doc(db, 'users', user.id), {
          settings: { aiSettings: updated }
        }, { merge: true }).catch(err => console.warn('Failed to sync AI settings:', err));
      }
      if (token) {
        fetch(`${API_BASE}/api/user/settings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify({ aiSettings: updated })
        }).catch(err => console.warn('Failed to sync AI settings:', err));
      }
      return updated;
    });
  }, [token, user?.id]);
  const updateAppearance = useCallback((data: Partial<AppearanceSettings>) => {
    setAppearance(prev => ({ ...prev, ...data }));
  }, []);
  const updateSecurity = useCallback((data: Partial<SecuritySettings>) => {
    setSecurity(prev => {
      const updated = { ...prev, ...data };
      if (user?.id && db) {
        setDoc(doc(db, 'users', user.id), {
          settings: { security: updated }
        }, { merge: true }).catch(err => console.warn('Failed to sync security settings:', err));
      }
      if (token) {
        fetch(`${API_BASE}/api/user/settings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify({ security: { sessionTimeout: updated.sessionTimeout } })
        }).catch(err => console.warn('Failed to sync security settings:', err));
      }
      return updated;
    });
  }, [token, user?.id]);
  const updatePrivacy = useCallback((data: Partial<PrivacySettings>) => {
    setPrivacy(prev => {
      const updated = { ...prev, ...data };
      if (user?.id && db) {
        setDoc(doc(db, 'users', user.id), {
          settings: { privacy: updated }
        }, { merge: true }).catch(err => console.warn('Failed to sync privacy settings:', err));
      }
      if (token) {
        fetch(`${API_BASE}/api/user/settings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify({ privacy: updated })
        }).catch(err => console.warn('Failed to sync privacy settings:', err));
      }
      return updated;
    });
  }, [token, user?.id]);
  const clearAllHistory = useCallback(async () => {
    localStorage.removeItem('ama_chat_sessions');
    localStorage.removeItem('ama_active_session_id');
    window.dispatchEvent(new Event('ama_chat_sessions_updated'));
    window.dispatchEvent(new CustomEvent('select_chat_session', { detail: null }));
    if (user?.id) {
      try {
        const { collection, getDocs, deleteDoc } = await import('firebase/firestore');
        const { db } = await import('../utils/firebase');
        if (db) {
          const snap = await getDocs(collection(db, 'users', user.id, 'chats'));
          await Promise.all(snap.docs.map(async chatDoc => {
            const messagesSnapshot = await getDocs(collection(db, 'users', user.id, 'chats', chatDoc.id, 'messages'));
            await Promise.all(messagesSnapshot.docs.map(messageDoc => deleteDoc(messageDoc.ref)));
            await deleteDoc(chatDoc.ref);
          }));
        }
      } catch (err) {
        console.warn('Failed to clear Firestore chat history:', err);
      }
    }
  }, [user?.id]);

  return (
    <SettingsContext.Provider value={{
      profile, updateProfile,
      notifications, updateNotifications,
      aiSettings, updateAISettings,
      appearance, updateAppearance,
      security, updateSecurity,
      privacy, updatePrivacy,
      clearAllHistory,
      isDark,
    }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within a SettingsProvider');
  return ctx;
}
