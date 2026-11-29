import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  addDoc,
  collection,
  db,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc
} from '../services/firebase';
import { BlockedUser, ChatItemPreference, ChatUser } from '../types/chat.types';

export function useSafetyAndChatPrefs(currentUser: ChatUser | null) {
  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>([]);
  const [chatPrefs, setChatPrefs] = useState<Record<string, ChatItemPreference>>({});

  useEffect(() => {
    if (!currentUser?.uid || currentUser.isAnonymous) {
      setBlockedUsers([]);
      setChatPrefs({});
      return;
    }

    const blockedCol = collection(db, `user_private/${currentUser.uid}/blocked_users`);
    const unsubBlocked = onSnapshot(
      blockedCol,
      (snapshot) => {
        const list: BlockedUser[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Partial<BlockedUser>;
          list.push({
            uid: docSnap.id,
            displayName: data.displayName || 'Unknown User',
            photoURL: data.photoURL || null,
            blockedAt: typeof data.blockedAt === 'number' ? data.blockedAt : Date.now()
          });
        });
        list.sort((a, b) => b.blockedAt - a.blockedAt);
        setBlockedUsers(list);
      },
      (err) => console.warn('[Safety] Blocked users sync warning:', err)
    );

    const prefsCol = collection(db, `user_private/${currentUser.uid}/chat_preferences`);
    const unsubPrefs = onSnapshot(
      prefsCol,
      (snapshot) => {
        const next: Record<string, ChatItemPreference> = {};
        snapshot.forEach((docSnap) => {
          next[docSnap.id] = docSnap.data() as ChatItemPreference;
        });
        setChatPrefs(next);
      },
      (err) => console.warn('[ChatPrefs] Preferences sync warning:', err)
    );

    return () => {
      unsubBlocked();
      unsubPrefs();
    };
  }, [currentUser?.uid, currentUser?.isAnonymous]);

  const blockedUids = useMemo(
    () => new Set(blockedUsers.map((user) => user.uid)),
    [blockedUsers]
  );

  const pinnedRoomIds = useMemo(
    () => new Set(Object.entries(chatPrefs).filter(([, pref]) => pref.pinned).map(([id]) => id)),
    [chatPrefs]
  );

  const archivedRoomIds = useMemo(
    () => new Set(Object.entries(chatPrefs).filter(([, pref]) => pref.archived).map(([id]) => id)),
    [chatPrefs]
  );

  const blockUser = useCallback(async (target: ChatUser) => {
    if (!currentUser?.uid || currentUser.isAnonymous) {
      throw new Error('Sign in with Google or email to block users.');
    }
    if (target.uid === currentUser.uid) {
      throw new Error('You cannot block yourself.');
    }
    await setDoc(doc(db, `user_private/${currentUser.uid}/blocked_users`, target.uid), {
      uid: target.uid,
      displayName: target.displayName || 'User',
      photoURL: target.photoURL || null,
      blockedAt: Date.now()
    });
  }, [currentUser?.uid, currentUser?.isAnonymous]);

  const unblockUser = useCallback(async (targetUid: string) => {
    if (!currentUser?.uid || currentUser.isAnonymous) return;
    await deleteDoc(doc(db, `user_private/${currentUser.uid}/blocked_users`, targetUid));
  }, [currentUser?.uid, currentUser?.isAnonymous]);

  const reportUser = useCallback(async (
    target: ChatUser,
    reason: string,
    details = '',
    roomId?: string
  ) => {
    if (!currentUser?.uid || currentUser.isAnonymous) {
      throw new Error('Sign in with Google or email to report users.');
    }
    if (target.uid === currentUser.uid) {
      throw new Error('You cannot report yourself.');
    }
    await addDoc(collection(db, 'user_reports'), {
      reporterUid: currentUser.uid,
      reportedUid: target.uid,
      reportedDisplayName: target.displayName || 'User',
      reason: reason.trim().slice(0, 100),
      details: details.trim().slice(0, 1000),
      ...(roomId ? { roomId } : {}),
      createdAt: Date.now()
    });
  }, [currentUser?.uid, currentUser?.isAnonymous]);

  const togglePinChat = useCallback(async (roomId: string) => {
    if (!currentUser?.uid || currentUser.isAnonymous) return;
    const current = chatPrefs[roomId] || {};
    const nextPinned = !current.pinned;
    await setDoc(
      doc(db, `user_private/${currentUser.uid}/chat_preferences`, roomId),
      {
        pinned: nextPinned,
        archived: nextPinned ? false : Boolean(current.archived),
        updatedAt: Date.now()
      },
      { merge: true }
    );
  }, [currentUser?.uid, currentUser?.isAnonymous, chatPrefs]);

  const toggleArchiveChat = useCallback(async (roomId: string) => {
    if (!currentUser?.uid || currentUser.isAnonymous) return;
    const current = chatPrefs[roomId] || {};
    const nextArchived = !current.archived;
    await setDoc(
      doc(db, `user_private/${currentUser.uid}/chat_preferences`, roomId),
      {
        archived: nextArchived,
        pinned: nextArchived ? false : Boolean(current.pinned),
        updatedAt: Date.now()
      },
      { merge: true }
    );
  }, [currentUser?.uid, currentUser?.isAnonymous, chatPrefs]);

  return {
    blockedUsers,
    blockedUids,
    pinnedRoomIds,
    archivedRoomIds,
    blockUser,
    unblockUser,
    reportUser,
    togglePinChat,
    toggleArchiveChat
  };
}
