import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  db,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  where
} from '../services/firebase';
import { ChatUser, DirectConversation, GroupConversation } from '../types/chat.types';
import {
  createGroupConversationId,
  getDirectConversationId,
  toChatUser,
  toConversationParticipant
} from '../services/directMessages';

function toMillis(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value && typeof value === 'object' && typeof (value as { toMillis?: () => number }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export function useDirectMessages(currentUser: ChatUser | null, readReceiptsEnabled = true) {
  const [conversations, setConversations] = useState<DirectConversation[]>([]);
  const [groups, setGroups] = useState<GroupConversation[]>([]);
  const [lastReadAt, setLastReadAt] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!currentUser?.uid || currentUser.isAnonymous) {
      setConversations([]);
      setGroups([]);
      setLastReadAt({});
      return;
    }

    const conversationsQuery = query(
      collection(db, 'rooms'),
      where('type', 'in', ['direct', 'group']),
      where('participants', 'array-contains', currentUser.uid)
    );
    const unsubscribeConversations = onSnapshot(
      conversationsQuery,
      (snapshot) => {
        const nextDirect: DirectConversation[] = [];
        const nextGroups: GroupConversation[] = [];
        snapshot.forEach((conversationDoc) => {
          const data = conversationDoc.data();
          const participants = Array.isArray(data.participants)
            ? data.participants.filter((uid): uid is string => typeof uid === 'string')
            : [];
          const participantInfo = (data.participantInfo || {}) as Record<string, DirectConversation['participantInfo'][string]>;

          if (data.type === 'group') {
            nextGroups.push({
              id: conversationDoc.id,
              type: 'group',
              name: typeof data.name === 'string' ? data.name : 'Private Group',
              icon: typeof data.icon === 'string' ? data.icon : '👥',
              topic: typeof data.topic === 'string' ? data.topic : '',
              createdBy: typeof data.createdBy === 'string' ? data.createdBy : '',
              admins: Array.isArray(data.admins) ? data.admins.filter((u): u is string => typeof u === 'string') : [],
              participants,
              participantInfo,
              lastMessage: typeof data.lastMessage === 'string' ? data.lastMessage : '',
              lastMessageAt: toMillis(data.lastMessageAt),
              lastSenderUid: typeof data.lastSenderUid === 'string' ? data.lastSenderUid : undefined,
              createdAt: toMillis(data.createdAt)
            });
            return;
          }

          const peerUid = participants.find((uid) => uid !== currentUser.uid);
          const peerInfo = peerUid ? participantInfo[peerUid] : undefined;
          if (!peerUid || !peerInfo) return;

          nextDirect.push({
            id: conversationDoc.id,
            type: 'direct',
            participants,
            participantInfo,
            lastMessage: typeof data.lastMessage === 'string' ? data.lastMessage : '',
            lastMessageAt: toMillis(data.lastMessageAt),
            lastSenderUid: typeof data.lastSenderUid === 'string' ? data.lastSenderUid : undefined,
            peer: toChatUser({ ...peerInfo, uid: peerUid })
          });
        });

        nextDirect.sort((a, b) => (b.lastMessageAt || 0) - (a.lastMessageAt || 0));
        nextGroups.sort((a, b) => (b.lastMessageAt || b.createdAt || 0) - (a.lastMessageAt || a.createdAt || 0));
        setConversations(nextDirect);
        setGroups(nextGroups);
      },
      (error) => console.warn('[Direct messages] Conversation sync failed:', error)
    );

    const stateCollection = collection(db, `user_private/${currentUser.uid}/dm_state`);
    const unsubscribeReadState = onSnapshot(
      stateCollection,
      (snapshot) => {
        const state: Record<string, number> = {};
        snapshot.forEach((readDoc) => {
          state[readDoc.id] = toMillis(readDoc.data().lastReadAt);
        });
        setLastReadAt(state);
      },
      (error) => console.warn('[Direct messages] Read-state sync failed:', error)
    );

    return () => {
      unsubscribeConversations();
      unsubscribeReadState();
    };
  }, [currentUser?.uid]);

  const unreadConversationIds = useMemo(() => {
    if (!currentUser) return new Set<string>();
    const unread = new Set<string>();
    conversations.forEach((conversation) => {
      if (
        conversation.lastSenderUid !== currentUser.uid
        && (conversation.lastMessageAt || 0) > (lastReadAt[conversation.id] || 0)
      ) {
        unread.add(conversation.id);
      }
    });
    groups.forEach((group) => {
      if (
        group.lastSenderUid !== currentUser.uid
        && (group.lastMessageAt || 0) > (lastReadAt[group.id] || 0)
      ) {
        unread.add(group.id);
      }
    });
    return unread;
  }, [conversations, groups, currentUser?.uid, lastReadAt]);

  const startConversation = useCallback(async (otherUser: ChatUser): Promise<string> => {
    if (!currentUser?.uid) throw new Error('Sign in to start a private chat.');
    if (otherUser.uid === currentUser.uid) throw new Error('You cannot start a chat with yourself.');

    const id = getDirectConversationId(currentUser.uid, otherUser.uid);
    const roomRef = doc(db, 'rooms', id);
    const participants = [currentUser.uid, otherUser.uid].sort();
    const participantInfo = {
      [currentUser.uid]: toConversationParticipant(currentUser),
      [otherUser.uid]: toConversationParticipant(otherUser)
    };

    await runTransaction(db, async (transaction) => {
      const existing = await transaction.get(roomRef);
      if (existing.exists()) {
        const data = existing.data();
        if (
          data.type !== 'direct'
          || !Array.isArray(data.participants)
          || !data.participants.includes(currentUser.uid)
          || !data.participants.includes(otherUser.uid)
        ) {
          throw new Error('This conversation is unavailable.');
        }
        return;
      }

      transaction.set(roomRef, {
        type: 'direct',
        participants,
        participantInfo,
        createdAt: Date.now(),
        lastMessage: '',
        lastMessageAt: 0
      });
    });

    return id;
  }, [currentUser]);

  const markRead = useCallback(async (conversationId: string) => {
    if (!currentUser?.uid) return;
    const readAt = Date.now();
    setLastReadAt((previous) => ({ ...previous, [conversationId]: readAt }));
    try {
      const batch = writeBatch(db);
      batch.set(
        doc(db, `user_private/${currentUser.uid}/dm_state`, conversationId),
        { lastReadAt: serverTimestamp() },
        { merge: true }
      );
      if (readReceiptsEnabled) {
        batch.set(
          doc(db, `rooms/${conversationId}/read_receipts`, currentUser.uid),
          { lastReadAt: serverTimestamp() },
          { merge: true }
        );
      }
      await batch.commit();
    } catch (error) {
      console.warn('[Direct messages] Could not save read state:', error);
    }
  }, [currentUser?.uid, readReceiptsEnabled]);

  const createGroup = useCallback(async (
    name: string,
    icon: string,
    topic: string,
    members: ChatUser[]
  ): Promise<string> => {
    if (!currentUser?.uid || currentUser.isAnonymous) {
      throw new Error('Sign in with Google or email to create a private group.');
    }
    const cleanName = name.trim().slice(0, 60);
    if (!cleanName) throw new Error('Group name is required.');
    const uniqueMembers = members.filter((m) => m.uid !== currentUser.uid);
    if (uniqueMembers.length === 0) throw new Error('Select at least one member.');

    const id = createGroupConversationId();
    const participants = [currentUser.uid, ...uniqueMembers.map((m) => m.uid)];
    const participantInfo: Record<string, ReturnType<typeof toConversationParticipant>> = {
      [currentUser.uid]: toConversationParticipant(currentUser)
    };
    uniqueMembers.forEach((m) => {
      participantInfo[m.uid] = toConversationParticipant(m);
    });

    await setDoc(doc(db, 'rooms', id), {
      type: 'group',
      name: cleanName,
      icon: (icon || '👥').slice(0, 16),
      topic: topic.trim().slice(0, 200),
      createdBy: currentUser.uid,
      admins: [currentUser.uid],
      participants,
      participantInfo,
      createdAt: Date.now(),
      lastMessage: '',
      lastMessageAt: 0
    });

    return id;
  }, [currentUser]);

  const addGroupMembers = useCallback(async (groupId: string, newMembers: ChatUser[]): Promise<void> => {
    const group = groups.find((g) => g.id === groupId);
    if (!group || !currentUser?.uid) throw new Error('Group not found.');
    if (!group.admins.includes(currentUser.uid)) throw new Error('Only group admins can add members.');

    const nextParticipants = [...group.participants];
    const nextInfo = { ...group.participantInfo };
    newMembers.forEach((member) => {
      if (!nextParticipants.includes(member.uid)) {
        nextParticipants.push(member.uid);
      }
      nextInfo[member.uid] = toConversationParticipant(member);
    });

    await updateDoc(doc(db, 'rooms', groupId), {
      participants: nextParticipants,
      participantInfo: nextInfo
    });
  }, [groups, currentUser?.uid]);

  const removeGroupMember = useCallback(async (groupId: string, targetUid: string): Promise<void> => {
    const group = groups.find((g) => g.id === groupId);
    if (!group || !currentUser?.uid) throw new Error('Group not found.');
    if (!group.admins.includes(currentUser.uid)) throw new Error('Only group admins can remove members.');
    if (targetUid === currentUser.uid) throw new Error('Use Leave Group to exit.');

    const nextParticipants = group.participants.filter((uid) => uid !== targetUid);
    const nextAdmins = group.admins.filter((uid) => uid !== targetUid);
    if (nextParticipants.length === 0 || nextAdmins.length === 0) {
      throw new Error('Group must keep at least one admin.');
    }
    const nextInfo = { ...group.participantInfo };
    delete nextInfo[targetUid];

    await updateDoc(doc(db, 'rooms', groupId), {
      participants: nextParticipants,
      admins: nextAdmins,
      participantInfo: nextInfo
    });
  }, [groups, currentUser?.uid]);

  const toggleGroupAdmin = useCallback(async (groupId: string, targetUid: string, makeAdmin: boolean): Promise<void> => {
    const group = groups.find((g) => g.id === groupId);
    if (!group || !currentUser?.uid) throw new Error('Group not found.');
    if (!group.admins.includes(currentUser.uid)) throw new Error('Only group admins can change admin roles.');

    const nextAdmins = makeAdmin
      ? Array.from(new Set([...group.admins, targetUid]))
      : group.admins.filter((uid) => uid !== targetUid);
    if (nextAdmins.length === 0) throw new Error('Group must have at least one admin.');

    await updateDoc(doc(db, 'rooms', groupId), { admins: nextAdmins });
  }, [groups, currentUser?.uid]);

  const updateGroupInfo = useCallback(async (
    groupId: string,
    updates: { name?: string; icon?: string; topic?: string }
  ): Promise<void> => {
    const group = groups.find((g) => g.id === groupId);
    if (!group || !currentUser?.uid) throw new Error('Group not found.');
    if (!group.admins.includes(currentUser.uid)) throw new Error('Only group admins can edit group details.');

    const payload: Record<string, string> = {};
    if (updates.name !== undefined) payload.name = updates.name.trim().slice(0, 60);
    if (updates.icon !== undefined) payload.icon = (updates.icon || '👥').slice(0, 16);
    if (updates.topic !== undefined) payload.topic = updates.topic.trim().slice(0, 200);
    await updateDoc(doc(db, 'rooms', groupId), payload);
  }, [groups, currentUser?.uid]);

  const leaveGroup = useCallback(async (groupId: string): Promise<void> => {
    const group = groups.find((g) => g.id === groupId);
    if (!group || !currentUser?.uid) throw new Error('Group not found.');

    const nextParticipants = group.participants.filter((uid) => uid !== currentUser.uid);
    let nextAdmins = group.admins.filter((uid) => uid !== currentUser.uid);
    if (nextParticipants.length > 0 && nextAdmins.length === 0) {
      nextAdmins = [nextParticipants[0]];
    }
    const nextInfo = { ...group.participantInfo };
    delete nextInfo[currentUser.uid];

    await updateDoc(doc(db, 'rooms', groupId), {
      participants: nextParticipants,
      admins: nextAdmins,
      participantInfo: nextInfo
    });
  }, [groups, currentUser?.uid]);

  return {
    conversations,
    groups,
    unreadConversationIds,
    startConversation,
    markRead,
    createGroup,
    addGroupMembers,
    removeGroupMember,
    toggleGroupAdmin,
    updateGroupInfo,
    leaveGroup
  };
}
