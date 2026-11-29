import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  collection,
  db,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where
} from '../services/firebase';
import { toConversationParticipant } from '../services/directMessages';
import { ChatRequest, ChatUser } from '../types/chat.types';

export function getChatRequestId(fromUid: string, toUid: string): string {
  return `${fromUid}_${toUid}`;
}

export function useChatRequests(currentUser: ChatUser | null) {
  const [incomingRequests, setIncomingRequests] = useState<ChatRequest[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<ChatRequest[]>([]);

  useEffect(() => {
    if (!currentUser?.uid || currentUser.isAnonymous) {
      setIncomingRequests([]);
      setOutgoingRequests([]);
      return;
    }

    const incomingQuery = query(
      collection(db, 'chat_requests'),
      where('toUid', '==', currentUser.uid),
      where('status', '==', 'pending')
    );
    const unsubIncoming = onSnapshot(
      incomingQuery,
      (snapshot) => {
        const list: ChatRequest[] = [];
        snapshot.forEach((docSnap) => {
          list.push({ ...(docSnap.data() as ChatRequest), id: docSnap.id });
        });
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setIncomingRequests(list);
      },
      (err) => console.warn('[ChatRequests] Incoming sync warning:', err)
    );

    const outgoingQuery = query(
      collection(db, 'chat_requests'),
      where('fromUid', '==', currentUser.uid)
    );
    const unsubOutgoing = onSnapshot(
      outgoingQuery,
      (snapshot) => {
        const list: ChatRequest[] = [];
        snapshot.forEach((docSnap) => {
          list.push({ ...(docSnap.data() as ChatRequest), id: docSnap.id });
        });
        setOutgoingRequests(list);
      },
      (err) => console.warn('[ChatRequests] Outgoing sync warning:', err)
    );

    return () => {
      unsubIncoming();
      unsubOutgoing();
    };
  }, [currentUser?.uid, currentUser?.isAnonymous]);

  const pendingOutgoingToUids = useMemo(
    () => new Set(outgoingRequests.filter((r) => r.status === 'pending').map((r) => r.toUid)),
    [outgoingRequests]
  );

  const sendChatRequest = useCallback(async (targetUser: ChatUser): Promise<void> => {
    if (!currentUser?.uid || currentUser.isAnonymous) {
      throw new Error('Sign in with Google or email to send chat requests.');
    }
    if (targetUser.uid === currentUser.uid) {
      throw new Error('You cannot send a chat request to yourself.');
    }

    const id = getChatRequestId(currentUser.uid, targetUser.uid);
    const now = Date.now();
    await setDoc(doc(db, 'chat_requests', id), {
      id,
      fromUid: currentUser.uid,
      toUid: targetUser.uid,
      fromUser: toConversationParticipant(currentUser),
      toUser: toConversationParticipant(targetUser),
      status: 'pending',
      createdAt: now,
      updatedAt: now
    });
  }, [currentUser]);

  const acceptChatRequest = useCallback(async (request: ChatRequest): Promise<void> => {
    if (!currentUser?.uid || request.toUid !== currentUser.uid) return;
    await updateDoc(doc(db, 'chat_requests', request.id), {
      status: 'accepted',
      updatedAt: Date.now()
    });
  }, [currentUser?.uid]);

  const declineChatRequest = useCallback(async (request: ChatRequest): Promise<void> => {
    if (!currentUser?.uid || request.toUid !== currentUser.uid) return;
    await updateDoc(doc(db, 'chat_requests', request.id), {
      status: 'declined',
      updatedAt: Date.now()
    });
  }, [currentUser?.uid]);

  return {
    incomingRequests,
    outgoingRequests,
    pendingOutgoingToUids,
    sendChatRequest,
    acceptChatRequest,
    declineChatRequest
  };
}
