import { useState, useEffect, useCallback } from 'react';
import {
  auth,
  db,
  doc,
  getDoc,
  setDoc,
  onAuthStateChanged,
  updateProfile,
  signInGoogle,
  checkRedirectAuth,
  signInEmail,
  signUpEmail,
  signInGuest,
  logOut,
  functions,
  httpsCallable
} from '../services/firebase';
import { ChatUser, UserPreferences, UserPresenceStatus } from '../types/chat.types';

const PREFS_KEY = 'pulsechat_user_preferences';

const DEFAULT_PREFS: UserPreferences = {
  theme: 'dark',
  soundEnabled: true,
  hapticsEnabled: true,
  readReceiptsEnabled: true,
};

function getBrowserDeviceId(): string {
  const key = 'pulsechat_browser_device_id';
  try {
    const existing = localStorage.getItem(key);
    if (existing) return existing;
    const id = typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `device_${Date.now()}_${Math.random().toString(36).slice(2, 18)}`;
    localStorage.setItem(key, id);
    return id;
  } catch {
    try {
      const sessionKey = `${key}_session`;
      const existing = sessionStorage.getItem(sessionKey);
      if (existing) return existing;
      const id = `device_${Date.now()}_${Math.random().toString(36).slice(2, 18)}`;
      sessionStorage.setItem(sessionKey, id);
      return id;
    } catch {
      return `device_${Date.now()}_${Math.random().toString(36).slice(2, 18)}`;
    }
  }
}

function browserDeviceLabel(): string {
  const agent = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(agent)) return 'Apple mobile browser';
  if (/Android/i.test(agent)) return 'Android browser';
  if (/Edg\//i.test(agent)) return 'Edge browser';
  if (/Firefox\//i.test(agent)) return 'Firefox browser';
  if (/Chrome\//i.test(agent)) return 'Chrome browser';
  if (/Safari\//i.test(agent)) return 'Safari browser';
  return 'Browser';
}

const GUEST_SESSION_KEY = 'pulsechat_guest_session';

function readGuestSession(): ChatUser | null {
  try {
    const raw = sessionStorage.getItem(GUEST_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ChatUser;
    return parsed?.uid && parsed.isAnonymous ? parsed : null;
  } catch {
    return null;
  }
}

function writeGuestSession(guest: ChatUser | null): void {
  try {
    if (guest) {
      sessionStorage.setItem(GUEST_SESSION_KEY, JSON.stringify(guest));
    } else {
      sessionStorage.removeItem(GUEST_SESSION_KEY);
    }
  } catch {
    // storage unavailable
  }
}

export function useAuth() {
  const [user, setUser] = useState<ChatUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [preferences, setPreferences] = useState<UserPreferences>(() => {
    try {
      const saved = localStorage.getItem(PREFS_KEY);
      return saved ? { ...DEFAULT_PREFS, ...JSON.parse(saved) } : DEFAULT_PREFS;
    } catch {
      return DEFAULT_PREFS;
    }
  });

  // Apply theme class to document element
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', preferences.theme);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(preferences));
    } catch {
      // storage unavailable
    }
  }, [preferences]);

  // Check initial auth state & redirect results
  useEffect(() => {
    let unsubscribe: () => void;

    async function initAuth() {
      // Check if arriving from mobile Google redirect
      await checkRedirectAuth();

      unsubscribe = onAuthStateChanged(auth, (fbUser) => {
        if (fbUser) {
          const isGuest = Boolean(fbUser.isAnonymous);
          if (!isGuest) {
            writeGuestSession(null);
          }
          const chatUser: ChatUser = {
            uid: fbUser.uid,
            displayName: fbUser.displayName || (isGuest ? 'Guest Scholar' : 'JNU Scholar'),
            email: fbUser.email,
            photoURL: fbUser.photoURL || '👤',
            isAnonymous: isGuest,
            status: 'online',
            bio: isGuest ? 'Read-only Guest Pass' : 'Scholar at JNUverse',
            lastSeen: Date.now()
          };
          setUser(chatUser);
          if (!isGuest) {
            const recordSession = httpsCallable(functions, 'recordNewSession');
            void recordSession({ deviceId: getBrowserDeviceId(), deviceLabel: browserDeviceLabel() })
              .catch((error) => console.warn('[Security] Session notification could not be recorded:', error));
            void getDoc(doc(db, 'user_profiles', fbUser.uid))
              .then((profileSnap) => {
                const profileData = profileSnap.exists() ? profileSnap.data() : null;
                const resolvedBio = typeof profileData?.bio === 'string' && profileData.bio
                  ? profileData.bio
                  : chatUser.bio;
                const resolvedPrivate = Boolean(profileData?.isPrivate);
                if (profileData) {
                  setUser((prev) => prev && prev.uid === fbUser.uid
                    ? { ...prev, bio: resolvedBio, isPrivate: resolvedPrivate }
                    : prev);
                }
                return setDoc(
                  doc(db, 'user_profiles', fbUser.uid),
                  {
                    uid: fbUser.uid,
                    displayName: chatUser.displayName,
                    displayNameLower: chatUser.displayName.toLocaleLowerCase(),
                    photoURL: chatUser.photoURL || '👤',
                    isAnonymous: false,
                    status: 'online',
                    bio: resolvedBio || '',
                    isPrivate: resolvedPrivate,
                    updatedAt: Date.now()
                  },
                  { merge: true }
                );
              })
              .catch((error) => {
                console.warn('[Profiles] Profile sync failed:', error);
              });
          }
        } else {
          setUser(readGuestSession());
        }
        setLoading(false);
      });
    }

    initAuth();

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const loginWithGoogle = useCallback(async () => {
    setLoading(true);
    try {
      await signInGoogle();
    } finally {
      setLoading(false);
    }
  }, []);

  const loginWithEmail = useCallback(async (email: string, pass: string) => {
    setLoading(true);
    try {
      await signInEmail(email, pass);
    } finally {
      setLoading(false);
    }
  }, []);

  const registerWithEmail = useCallback(async (email: string, pass: string, name: string) => {
    setLoading(true);
    try {
      await signUpEmail(email, pass, name);
    } finally {
      setLoading(false);
    }
  }, []);

  const loginAsGuest = useCallback(async (name?: string) => {
    setLoading(true);
    try {
      const fbUser = await signInGuest(name);
      if (!fbUser) {
        const guestName = name?.trim() || `Guest_${Math.floor(1000 + Math.random() * 9000)}`;
        const localGuest: ChatUser = {
          uid: `guest_${Math.random().toString(36).slice(2, 10)}`,
          displayName: guestName,
          email: null,
          photoURL: '👤',
          isAnonymous: true,
          status: 'online',
          bio: 'Read-only Guest Pass',
          lastSeen: Date.now()
        };
        writeGuestSession(localGuest);
        setUser(localGuest);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    writeGuestSession(null);
    if (user && !user.isAnonymous) {
      try {
        // Mark status offline in Firestore
        await setDoc(
          doc(db, 'online_users', user.uid),
          { status: 'offline', lastSeen: Date.now() },
          { merge: true }
        );
      } catch {
        // Ignore
      }
    }
    if (auth.currentUser) {
      await logOut();
    }
    setUser(null);
  }, [user]);

  const updateUserProfile = useCallback(
    async (updates: { displayName?: string; photoURL?: string; bio?: string; status?: UserPresenceStatus; isPrivate?: boolean }) => {
      if (!auth.currentUser || !user || user.isAnonymous) return;

      const fbUpdates: { displayName?: string; photoURL?: string } = {};
      if (updates.displayName !== undefined) fbUpdates.displayName = updates.displayName;
      if (updates.photoURL !== undefined) fbUpdates.photoURL = updates.photoURL;

      if (Object.keys(fbUpdates).length > 0) {
        await updateProfile(auth.currentUser, fbUpdates);
      }

      const updatedUser: ChatUser = {
        ...user,
        ...updates
      };
      setUser(updatedUser);

      // Sync the public directory profile and live presence separately.
      await Promise.all([
        setDoc(
          doc(db, 'online_users', user.uid),
          {
            uid: user.uid,
            displayName: updatedUser.displayName,
            photoURL: updatedUser.photoURL,
            status: updatedUser.status,
            bio: updatedUser.bio,
            isPrivate: Boolean(updatedUser.isPrivate),
            lastSeen: Date.now()
          },
          { merge: true }
        ),
        setDoc(
          doc(db, 'user_profiles', user.uid),
          {
            uid: user.uid,
            displayName: updatedUser.displayName,
            displayNameLower: updatedUser.displayName.toLocaleLowerCase(),
            photoURL: updatedUser.photoURL,
            isAnonymous: Boolean(updatedUser.isAnonymous),
            status: updatedUser.status,
            bio: updatedUser.bio || '',
            isPrivate: Boolean(updatedUser.isPrivate),
            updatedAt: Date.now()
          },
          { merge: true }
        )
      ]);
    },
    [user]
  );

  const updatePreferences = useCallback((newPrefs: Partial<UserPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...newPrefs }));
  }, []);

  return {
    user,
    loading,
    preferences,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    loginAsGuest,
    logout,
    updateUserProfile,
    updatePreferences
  };
}
