import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { AppLayout } from './components/layout/AppLayout';
import { AuthModal } from './components/modals/AuthModal';
import { AccountModal } from './components/modals/AccountModal';
import { ChannelInfoModal } from './components/modals/ChannelInfoModal';
import { CreateChannelModal } from './components/modals/CreateChannelModal';
import { LightboxModal } from './components/modals/LightboxModal';
import { PwaInstallModal } from './components/modals/PwaInstallModal';
import { NewDirectMessageModal } from './components/modals/NewDirectMessageModal';
import { CreateGroupModal } from './components/modals/CreateGroupModal';
import { GroupInfoModal } from './components/modals/GroupInfoModal';
import { ReportUserModal } from './components/modals/ReportUserModal';
import { UserProfileModal } from './components/modals/UserProfileModal';
import { ToastMessage } from './components/common/Toast';
import { IncomingCallModal } from './components/calling/IncomingCallModal';
import { OutgoingCallModal } from './components/calling/OutgoingCallModal';
import { CallWindow } from './components/calling/CallWindow';
import { CallHistoryModal } from './components/calling/CallHistoryModal';
import { NotificationCenter } from './components/notifications/NotificationCenter';

import { useAuth } from './hooks/useAuth';
import { usePresence } from './hooks/usePresence';
import { useMessages } from './hooks/useMessages';
import { useAttachments } from './hooks/useAttachments';
import { useAudio } from './hooks/useAudio';
import { useHaptics } from './hooks/useHaptics';
import { usePwaInstall } from './hooks/usePwaInstall';
import { useDirectMessages } from './hooks/useDirectMessages';
import { useCalling } from './hooks/useCalling';
import { useNotifications } from './hooks/useNotifications';
import { useSafetyAndChatPrefs } from './hooks/useSafetyAndChatPrefs';
import { useChatRequests } from './hooks/useChatRequests';

import { db, collection, addDoc, onSnapshot } from './services/firebase';
import { localCache } from './services/indexedDbCache';
import { validateAttachment } from './services/s3Service';
import { AppNotification, ChatRequest, ChatRoom, ChatUser, DirectConversation, GroupConversation, MessageAttachment, MessageReplyReference } from './types/chat.types';
import { isPrivateConversationId, toChatUser } from './services/directMessages';

// Official JNU Campus Channels
const JNU_DEFAULT_ROOMS: ChatRoom[] = [
  {
    id: 'campus-central',
    name: 'campus-central',
    slug: 'campus-central',
    icon: '🏛️',
    topic: 'Official JNU announcements, academic schedules, administrative circulars, and university news.'
  },
  {
    id: 'ganga-dhaba',
    name: 'ganga-dhaba',
    slug: 'ganga-dhaba',
    icon: '☕',
    topic: 'Late-night chai charcha, student council discussions, debates, philosophy, and gatherings.'
  },
  {
    id: 'hostels-mess',
    name: 'hostels-mess',
    slug: 'hostels-mess',
    icon: '🛏️',
    topic: 'Ganga, Yamuna, Jhelum, Sutlej, Mahi-Mandavi, Kaveri, Periyar, Tapti hostel & mess queries.'
  },
  {
    id: 'library-research',
    name: 'library-research',
    slug: 'library-research',
    icon: '📚',
    topic: 'Dr. B.R. Ambedkar Central Library seating, research methodology, MPhil/PhD thesis discussions.'
  },
  {
    id: 'school-academics',
    name: 'school-academics',
    slug: 'school-academics',
    icon: '🎓',
    topic: 'SIS, SL, SSS, SPS, SES, SBT, SC&IS department seminars, assignments, and study materials.'
  },
  {
    id: 'lost-and-found',
    name: 'lost-and-found',
    slug: 'lost-and-found',
    icon: '🔍',
    topic: 'Lost identity cards, hostel keys, books, electronics, and documents across campus.'
  },
  {
    id: 'cultural-sports',
    name: 'cultural-sports',
    slug: 'cultural-sports',
    icon: '🎭',
    topic: 'PSR (Parthasarathy Rocks) evening jams, theatrical plays, sports stadium events, and fests.'
  }
];

function wasInstallOnboardingDismissed(userId: string): boolean {
  try {
    return sessionStorage.getItem(`jnuverse-install-dismissed:${userId}`) === 'true';
  } catch {
    return false;
  }
}

function rememberInstallOnboardingDismissal(userId: string): void {
  try {
    sessionStorage.setItem(`jnuverse-install-dismissed:${userId}`, 'true');
  } catch {
    // The dialog can still be dismissed for the current render if storage is disabled.
  }
}

export const App: React.FC = () => {
  const { canInstall, isInstalled, promptInstall } = usePwaInstall();

  // 1. Auth & Preferences
  const {
    user: currentUser,
    loading: authLoading,
    preferences,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    loginAsGuest,
    logout,
    updateUserProfile,
    updatePreferences
  } = useAuth();

  const notificationState = useNotifications(currentUser);

  // 2. Audio & Haptics
  const { playSent, playReceived, playReaction } = useAudio(preferences.soundEnabled && notificationState.settings.sounds);
  const { lightTap } = useHaptics(preferences.hapticsEnabled);

  // 3. Channels State
  const [rooms, setRooms] = useState<ChatRoom[]>(JNU_DEFAULT_ROOMS);
  const [activeRoomId, setActiveRoomId] = useState<string>('campus-central');
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [activeDirectConversationId, setActiveDirectConversationId] = useState<string | null>(null);
  const [activeDirectPeer, setActiveDirectPeer] = useState<ChatUser | null>(null);
  const [pendingNotificationRoute, setPendingNotificationRoute] = useState<{ roomId?: string; messageId?: string; callId?: string } | null>(null);
  const [notificationMessageId, setNotificationMessageId] = useState<string | null>(null);

  // 4. Modals and Overlays State
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authPromptMessage, setAuthPromptMessage] = useState<string | null>(null);

  const requireFullAuth = useCallback((reason?: string) => {
    setAuthPromptMessage(
      reason || 'Guest Pass is read-only. Sign in with Google to send messages, media, and interact.'
    );
    setAuthModalOpen(true);
  }, []);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [channelInfoModalOpen, setChannelInfoModalOpen] = useState(false);
  const [createChannelModalOpen, setCreateChannelModalOpen] = useState(false);
  const [createGroupModalOpen, setCreateGroupModalOpen] = useState(false);
  const [groupInfoModalOpen, setGroupInfoModalOpen] = useState(false);
  const [reportTargetUser, setReportTargetUser] = useState<ChatUser | null>(null);
  const [profileTargetUser, setProfileTargetUser] = useState<ChatUser | null>(null);
  const [newDirectMessageModalOpen, setNewDirectMessageModalOpen] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [lightboxName, setLightboxName] = useState<string | undefined>(undefined);
  const [installOnboardingOpen, setInstallOnboardingOpen] = useState(false);
  const [callHistoryModalOpen, setCallHistoryModalOpen] = useState(false);
  const localPreviewUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => () => {
    localPreviewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    localPreviewUrlsRef.current.clear();
  }, []);

  // Keep the chat shell fitted to the visible viewport while the mobile keyboard
  // is open, without unwanted page zooming or horizontal/vertical shifting.
  useEffect(() => {
    const root = document.documentElement;
    const visualViewport = window.visualViewport;
    const updateViewportHeight = () => {
      let height = window.innerHeight;
      if (visualViewport) {
        // When Android soft keyboard opens, visualViewport.scale may become > 1 if auto-zoomed.
        // Multiplying by scale restores the unscaled physical layout height and cancels distortion.
        height = visualViewport.scale > 1.01
          ? visualViewport.height * visualViewport.scale
          : visualViewport.height;
      }
      root.style.setProperty('--app-viewport-height', `${Math.round(height)}px`);
      if (window.scrollY !== 0 || window.scrollX !== 0) {
        window.scrollTo(0, 0);
      }
      if (document.body.scrollTop !== 0) {
        document.body.scrollTop = 0;
      }
    };

    updateViewportHeight();
    visualViewport?.addEventListener('resize', updateViewportHeight);
    visualViewport?.addEventListener('scroll', updateViewportHeight);
    window.addEventListener('resize', updateViewportHeight);
    window.addEventListener('orientationchange', updateViewportHeight);

    // Prevent multi-touch pinch to zoom from scaling the chat layout
    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
      }
    };
    document.addEventListener('touchmove', handleTouchMove, { passive: false });

    return () => {
      visualViewport?.removeEventListener('resize', updateViewportHeight);
      visualViewport?.removeEventListener('scroll', updateViewportHeight);
      window.removeEventListener('resize', updateViewportHeight);
      window.removeEventListener('orientationchange', updateViewportHeight);
      document.removeEventListener('touchmove', handleTouchMove);
      root.style.removeProperty('--app-viewport-height');
    };
  }, []);

  // Automatically prompt new / unauthenticated visitors with the Authentication Modal
  useEffect(() => {
    if (!authLoading && !currentUser) {
      setAuthModalOpen(true);
    }
  }, [authLoading, currentUser]);

  // Show install onboarding once per signed-in session until the app is
  // installed. Browsers without a native prompt get platform-specific steps.
  useEffect(() => {
    if (authLoading) return;
    if (!currentUser || isInstalled) {
      setInstallOnboardingOpen(false);
      return;
    }

    setAuthModalOpen(false);
    setInstallOnboardingOpen(!wasInstallOnboardingDismissed(currentUser.uid));
  }, [authLoading, currentUser?.uid, isInstalled]);

  // Sidebar Open States: Mobile Drawer + Desktop Collapsible
  const [isSidebarOpenMobile, setIsSidebarOpenMobile] = useState(false);
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);

  // 5. Reply Reference State
  const [replyTo, setReplyTo] = useState<MessageReplyReference | null>(null);

  // 6. Toasts State
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback((text: string, type: ToastMessage['type'] = 'info') => {
    const id = `${Date.now()}_${Math.random()}`;
    setToasts((prev) => [...prev, { id, text, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const {
    blockedUsers,
    blockedUids,
    pinnedRoomIds,
    archivedRoomIds,
    blockUser,
    unblockUser,
    reportUser,
    togglePinChat,
    toggleArchiveChat
  } = useSafetyAndChatPrefs(currentUser);

  const {
    incomingRequests: incomingChatRequests,
    pendingOutgoingToUids,
    sendChatRequest,
    acceptChatRequest,
    declineChatRequest
  } = useChatRequests(currentUser);

  // WebRTC calls use Firestore for call setup and ICE signaling.
  const {
    activeCall,
    incomingCall,
    localStream,
    remoteStream,
    callHistory,
    startCall,
    acceptCall,
    rejectCall,
    endCall
  } = useCalling(currentUser, addToast, blockedUids);

  const handleStartVoiceCall = useCallback(
    (peer: ChatUser) => {
      if (!currentUser || currentUser.isAnonymous) {
        requireFullAuth('Sign in with Google to start a voice call.');
        return;
      }
      void startCall(peer, 'voice');
    },
    [currentUser, requireFullAuth, startCall]
  );

  const handleStartVideoCall = useCallback(
    (peer: ChatUser) => {
      if (!currentUser || currentUser.isAnonymous) {
        requireFullAuth('Sign in with Google to start a video call.');
        return;
      }
      void startCall(peer, 'video');
    },
    [currentUser, requireFullAuth, startCall]
  );

  // Sync custom channels from Firestore & cache in IndexedDB.
  // Wait for auth — an early listener is rejected and does not reconnect.
  useEffect(() => {
    if (!currentUser?.uid) return;

    localCache.getCachedRooms().then((cached) => {
      if (cached && cached.length > 0) {
        setRooms(cached);
      }
    });

    const col = collection(db, 'custom_rooms');
    const unsub = onSnapshot(
      col,
      (snapshot) => {
        const custom: ChatRoom[] = [];
        snapshot.forEach((d) => {
          custom.push(d.data() as ChatRoom);
        });

        const mergedMap = new Map<string, ChatRoom>();
        JNU_DEFAULT_ROOMS.forEach((r) => mergedMap.set(r.id, r));
        custom.forEach((r) => mergedMap.set(r.id, r));

        const fullList = Array.from(mergedMap.values());
        setRooms(fullList);
        localCache.cacheRooms(fullList);
      },
      (err) => {
        console.warn('[Channels] Snapshot error:', err);
      }
    );

    return () => unsub();
  }, [currentUser?.uid]);

  // Active Room Definition
  const activeRoom = useMemo(() => {
    return rooms.find((r) => r.id === activeRoomId) || rooms[0] || JNU_DEFAULT_ROOMS[0];
  }, [rooms, activeRoomId]);

  const {
    conversations: directConversations,
    groups: groupConversations,
    unreadConversationIds: unreadDirectConversationIds,
    startConversation,
    markRead: markDirectConversationRead,
    createGroup,
    addGroupMembers,
    removeGroupMember,
    toggleGroupAdmin,
    updateGroupInfo,
    leaveGroup
  } = useDirectMessages(currentUser, preferences.readReceiptsEnabled !== false);

  const activeGroup = useMemo(
    () => groupConversations.find((g) => g.id === activeDirectConversationId) || null,
    [groupConversations, activeDirectConversationId]
  );

  // Clear unread count for newly selected room
  const handleSelectRoom = useCallback((roomId: string) => {
    setReplyTo(null);
    setActiveDirectConversationId(null);
    setActiveDirectPeer(null);
    setActiveRoomId(roomId);
    setUnreadCounts((prev) => {
      if (!prev[roomId]) return prev;
      const copy = { ...prev };
      delete copy[roomId];
      return copy;
    });
  }, []);

  const handleSelectDirectConversation = useCallback((conversation: DirectConversation) => {
    setReplyTo(null);
    setActiveDirectConversationId(conversation.id);
    setActiveDirectPeer(conversation.peer);
    void markDirectConversationRead(conversation.id);
  }, [markDirectConversationRead]);

  const handleSelectGroupConversation = useCallback((group: GroupConversation) => {
    setReplyTo(null);
    setActiveDirectConversationId(group.id);
    setActiveDirectPeer(null);
    void markDirectConversationRead(group.id);
  }, [markDirectConversationRead]);

  const handleStartDirectConversation = useCallback(async (peer: ChatUser) => {
    if (blockedUids.has(peer.uid)) {
      addToast(`You have blocked ${peer.displayName}. Unblock them in settings to chat.`, 'info');
      return;
    }
    const conversationId = await startConversation(peer);
    setReplyTo(null);
    setActiveDirectConversationId(conversationId);
    setActiveDirectPeer(peer);
    await markDirectConversationRead(conversationId);
  }, [startConversation, markDirectConversationRead, blockedUids, addToast]);

  const handleToggleBlockUser = useCallback(async (peer: ChatUser) => {
    if (blockedUids.has(peer.uid)) {
      await unblockUser(peer.uid);
      addToast(`Unblocked ${peer.displayName}`, 'success');
    } else {
      await blockUser(peer);
      addToast(`Blocked ${peer.displayName}`, 'info');
    }
  }, [blockedUids, blockUser, unblockUser, addToast]);

  const handleSendChatRequest = useCallback(async (peer: ChatUser) => {
    if (!currentUser || currentUser.isAnonymous) {
      requireFullAuth('Sign in with Google to send chat requests.');
      return;
    }
    await sendChatRequest(peer);
    addToast(`Chat request sent to ${peer.displayName}`, 'success');
  }, [currentUser, requireFullAuth, sendChatRequest, addToast]);

  const handleAcceptChatRequest = useCallback(async (request: ChatRequest) => {
    await acceptChatRequest(request);
    const peer = toChatUser(request.fromUser);
    const conversationId = await startConversation(peer);
    setReplyTo(null);
    setActiveDirectConversationId(conversationId);
    setActiveDirectPeer(peer);
    await markDirectConversationRead(conversationId);
    addToast(`Accepted chat request from ${peer.displayName}`, 'success');
  }, [acceptChatRequest, startConversation, markDirectConversationRead, addToast]);

  const handleDeclineChatRequest = useCallback(async (request: ChatRequest) => {
    await declineChatRequest(request);
    addToast(`Declined chat request from ${request.fromUser.displayName}`, 'info');
  }, [declineChatRequest, addToast]);

  const existingConversationPeerUids = useMemo(
    () => new Set(directConversations.map((c) => c.peer.uid)),
    [directConversations]
  );

  // 7. Presence Hook (Heartbeat, Typing Indicator debouncing, Stream Latency)
  const { onlineMembers, typingUsers, latencyMs, sendTyping } = usePresence(
    currentUser,
    activeDirectConversationId || activeRoom.id
  );

  const liveDirectConversations = useMemo(() => directConversations.map((conversation) => {
    const livePeer = onlineMembers.find((member) => member.uid === conversation.peer.uid);
    return {
      ...conversation,
      peer: {
        ...conversation.peer,
        status: livePeer?.status || 'offline'
      }
    };
  }), [directConversations, onlineMembers]);

  const activeDirectUser = useMemo(() => {
    if (!activeDirectPeer) return null;
    const livePeer = onlineMembers.find((member) => member.uid === activeDirectPeer.uid);
    return { ...activeDirectPeer, status: livePeer?.status || 'offline' };
  }, [activeDirectPeer, onlineMembers]);

  useEffect(() => {
    if (!currentUser?.uid) {
      setActiveDirectConversationId(null);
      setActiveDirectPeer(null);
      setNewDirectMessageModalOpen(false);
      return;
    }

    if (!activeDirectConversationId) return;
    void markDirectConversationRead(activeDirectConversationId);
  }, [
    currentUser?.uid,
    activeDirectConversationId,
    directConversations.find((item) => item.id === activeDirectConversationId)?.lastMessageAt,
    markDirectConversationRead
  ]);

  const activeMessageRoomId = activeDirectConversationId || activeRoom.id;

  const handleOpenNotification = useCallback((notification: AppNotification) => {
    if (notification.roomId) {
      if (isPrivateConversationId(notification.roomId)) {
        const conversation = directConversations.find((item) => item.id === notification.roomId);
        if (conversation) {
          handleSelectDirectConversation(conversation);
          setNotificationMessageId(notification.messageId || null);
          return;
        }
        const group = groupConversations.find((item) => item.id === notification.roomId);
        if (group) {
          handleSelectGroupConversation(group);
          setNotificationMessageId(notification.messageId || null);
          return;
        }
        setPendingNotificationRoute({ roomId: notification.roomId, messageId: notification.messageId });
        return;
      } else {
        if (!rooms.some((room) => room.id === notification.roomId)) {
          setPendingNotificationRoute({ roomId: notification.roomId, messageId: notification.messageId });
          return;
        }
        handleSelectRoom(notification.roomId);
      }
      setNotificationMessageId(notification.messageId || null);
      return;
    }
    if (notification.callId) setCallHistoryModalOpen(true);
  }, [directConversations, rooms, handleSelectDirectConversation, handleSelectRoom]);

  const onNotificationJumpComplete = useCallback(() => setNotificationMessageId(null), []);

  useEffect(() => {
    const readRoute = (urlValue: string) => {
      try {
        const url = new URL(urlValue, window.location.origin);
        const roomId = url.searchParams.get('notificationRoom') || undefined;
        const messageId = url.searchParams.get('notificationMessage') || undefined;
        const callId = url.searchParams.get('notificationCall') || undefined;
        if (roomId || callId) setPendingNotificationRoute({ roomId, messageId, callId });
      } catch {
        // Ignore malformed notification links.
      }
    };

    readRoute(window.location.href);
    const handleServiceWorkerMessage = (event: MessageEvent) => {
      if (event.data?.type === 'pulsechat-notification-click' && typeof event.data.url === 'string') {
        readRoute(event.data.url);
      }
    };
    navigator.serviceWorker?.addEventListener('message', handleServiceWorkerMessage);
    return () => navigator.serviceWorker?.removeEventListener('message', handleServiceWorkerMessage);
  }, []);

  useEffect(() => {
    if (!currentUser || !pendingNotificationRoute) return;
    const target = pendingNotificationRoute;
    if (target.roomId) {
      if (isPrivateConversationId(target.roomId)) {
        const conversation = directConversations.find((item) => item.id === target.roomId);
        if (conversation) {
          handleSelectDirectConversation(conversation);
        } else {
          const group = groupConversations.find((item) => item.id === target.roomId);
          if (!group) return;
          handleSelectGroupConversation(group);
        }
      } else {
        if (!rooms.some((room) => room.id === target.roomId)) return;
        handleSelectRoom(target.roomId);
      }
      setNotificationMessageId(target.messageId || null);
    }
    if (target.callId) setCallHistoryModalOpen(true);
    window.history.replaceState(window.history.state, '', window.location.pathname);
    setPendingNotificationRoute(null);
  }, [currentUser?.uid, pendingNotificationRoute, directConversations, rooms, handleSelectDirectConversation, handleSelectRoom]);

  // 8. Messages Hook (Virtualization, Optimistic delivery, Offline IDB cache, Outbox queue)
  const {
    messages,
    isOnline,
    initialLoading,
    hasMoreMessages,
    loadingOlder,
    loadOlderMessages,
    sendMessage,
    beginAttachmentUpload,
    updateAttachmentUploadProgress,
    completeAttachmentUpload,
    failAttachmentUpload,
    retryAttachmentUpload,
    retryMessage,
    toggleReaction,
    deleteMessage
  } = useMessages(
    activeMessageRoomId,
    currentUser,
    playSent,
    playReceived,
    lightTap
  );

  // 9. Media & Attachments Hook (S3 direct upload, voice note recording, clipboard paste)
  const {
    stagedFile,
    stagedPreview,
    isUploading,
    uploadError,
    isRecording,
    recordingSeconds,
    stageFile,
    clearStagedFile,
    handleClipboardPaste,
    startRecording,
    stopRecording,
    cancelRecording,
    uploadCurrentAttachment
  } = useAttachments();

  useEffect(() => {
    clearStagedFile();
    if (isRecording) cancelRecording();
    setReplyTo(null);
    // Staged-file cleanup changes identity with its preview; key this effect to
    // the selected chat so switching conversations cannot carry drafts/media.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMessageRoomId]);

  const pendingUploadFilesRef = useRef<Map<string, File>>(new Map());

  const startBackgroundUpload = useCallback(
    (clientTempId: string, file: File) => {
      pendingUploadFilesRef.current.set(clientTempId, file);
      void uploadCurrentAttachment(file, (progress) => {
        updateAttachmentUploadProgress(clientTempId, progress);
      })
        .then((attachment) => {
          pendingUploadFilesRef.current.delete(clientTempId);
          return completeAttachmentUpload(clientTempId, attachment);
        })
        .catch((uploadErr: unknown) => {
          const message = uploadErr instanceof Error ? uploadErr.message : 'File upload failed';
          console.error('[Upload] S3 upload failed:', uploadErr);
          failAttachmentUpload(clientTempId, `Upload failed: ${message}. Select the file again to retry.`);
          addToast(message, 'error');
        });
    },
    [uploadCurrentAttachment, updateAttachmentUploadProgress, completeAttachmentUpload, failAttachmentUpload, addToast]
  );

  const handleRetryMessage = useCallback(
    (clientTempId: string) => {
      const file = pendingUploadFilesRef.current.get(clientTempId);
      if (!file) {
        retryMessage(clientTempId);
        return;
      }
      retryAttachmentUpload(clientTempId);
      startBackgroundUpload(clientTempId, file);
    },
    [retryMessage, retryAttachmentUpload, startBackgroundUpload]
  );

  // File messages appear immediately and upload in the background. The input is
  // cleared before the transfer starts, so the user can keep chatting or attach
  // another file while this upload runs.
  const handleSendMessage = useCallback(
    async (text: string, file?: File | null, mentions: string[] = []) => {
      if (!currentUser || currentUser.isAnonymous) {
        requireFullAuth('Guest Pass is read-only. Sign in with Google to send messages and media.');
        return;
      }

      if (file) {
        const validation = validateAttachment(file);
        if (!validation.valid || !validation.mimeType || !validation.category) {
          addToast(validation.error || 'This file cannot be uploaded.', 'error');
          return;
        }
        const mimeType = validation.mimeType;
        const previewUrl = validation.category === 'image' || validation.category === 'video'
          ? URL.createObjectURL(file)
          : undefined;
        if (previewUrl) localPreviewUrlsRef.current.add(previewUrl);
        const pendingAttachment: MessageAttachment = {
          key: '',
          fileName: file.name,
          name: file.name,
          fileSize: file.size,
          size: file.size,
          mimeType,
          type: mimeType,
          category: validation.category,
          previewUrl,
          uploadState: 'uploading',
          uploadProgress: 0
        };
        const clientTempId = beginAttachmentUpload(text, pendingAttachment, replyTo, mentions);
        if (!clientTempId) {
          if (pendingAttachment.previewUrl?.startsWith('blob:')) {
            URL.revokeObjectURL(pendingAttachment.previewUrl);
            localPreviewUrlsRef.current.delete(pendingAttachment.previewUrl);
          }
          return;
        }
        clearStagedFile();

        startBackgroundUpload(clientTempId, file);
        return;
      }

      await sendMessage(text, null, replyTo, mentions);
      clearStagedFile();
    },
    [
      currentUser,
      requireFullAuth,
      sendMessage,
      replyTo,
      clearStagedFile,
      beginAttachmentUpload,
      startBackgroundUpload,
      addToast
    ]
  );

  // Toggle Reaction with Haptic & Sound
  const handleToggleReaction = useCallback(
    (messageId: string, emoji: string) => {
      if (!currentUser || currentUser.isAnonymous) {
        requireFullAuth('Sign in with Google to react to messages.');
        return;
      }
      playReaction();
      lightTap();
      toggleReaction(messageId, emoji);
    },
    [currentUser, requireFullAuth, playReaction, lightTap, toggleReaction]
  );

  // Create Channel
  const handleCreateChannel = useCallback(
    async (channelData: { name: string; slug: string; icon: string; topic: string }) => {
      if (!currentUser || currentUser.isAnonymous) {
        requireFullAuth('Sign in with Google to create channels.');
        return;
      }

      const id = channelData.slug;
      const newRoom: ChatRoom = {
        id,
        name: channelData.name,
        slug: channelData.slug,
        icon: channelData.icon,
        topic: channelData.topic,
        isCustom: true,
        createdAt: Date.now(),
        createdBy: currentUser.uid
      };

      const col = collection(db, 'custom_rooms');
      await addDoc(col, newRoom);

      setActiveRoomId(id);
      setIsSidebarOpenMobile(false);
    },
    [currentUser]
  );

  // Toggle Theme
  const handleToggleTheme = useCallback(() => {
    const newTheme = preferences.theme === 'dark' ? 'light' : 'dark';
    updatePreferences({ theme: newTheme });
  }, [preferences.theme, updatePreferences]);

  // Hardware Back Button & Mobile Gesture Support
  const hasActiveOverlay = Boolean(
    authModalOpen ||
    accountModalOpen ||
    channelInfoModalOpen ||
    createChannelModalOpen ||
    createGroupModalOpen ||
    groupInfoModalOpen ||
    Boolean(reportTargetUser) ||
    Boolean(profileTargetUser) ||
    newDirectMessageModalOpen ||
    installOnboardingOpen ||
    callHistoryModalOpen ||
    lightboxUrl ||
    isSidebarOpenMobile
  );

  const notificationCenter = currentUser ? (
    <NotificationCenter
      currentUser={currentUser}
      activeRoomId={activeMessageRoomId}
      notifications={notificationState.notifications}
      unreadCount={notificationState.unreadCount}
      hasMore={notificationState.hasMore}
      loadingMore={notificationState.loadingMore}
      settings={notificationState.settings}
      mutedRoomIds={notificationState.mutedRoomIds}
      pushReady={notificationState.pushReady}
      pushBusy={notificationState.pushBusy}
      pushError={notificationState.pushError}
      onMarkRead={notificationState.markAsRead}
      onMarkAllRead={notificationState.markAllAsRead}
      onLoadMore={notificationState.loadMore}
      onDelete={notificationState.deleteNotification}
      onUpdateSettings={notificationState.updateSettings}
      onToggleMute={notificationState.toggleRoomMute}
      onEnablePush={notificationState.enableBrowserNotifications}
      onDisablePush={notificationState.disableBrowserNotifications}
      onOpenNotification={handleOpenNotification}
    />
  ) : null;

  useEffect(() => {
    if (hasActiveOverlay) {
      window.history.pushState({ modalOpen: true }, '');
    }

    const handlePopState = () => {
      if (lightboxUrl) {
        setLightboxUrl(null);
      } else if (authModalOpen) {
        setAuthModalOpen(false);
      } else if (accountModalOpen) {
        setAccountModalOpen(false);
      } else if (channelInfoModalOpen) {
        setChannelInfoModalOpen(false);
      } else if (createChannelModalOpen) {
        setCreateChannelModalOpen(false);
      } else if (createGroupModalOpen) {
        setCreateGroupModalOpen(false);
      } else if (groupInfoModalOpen) {
        setGroupInfoModalOpen(false);
      } else if (reportTargetUser) {
        setReportTargetUser(null);
      } else if (profileTargetUser) {
        setProfileTargetUser(null);
      } else if (newDirectMessageModalOpen) {
        setNewDirectMessageModalOpen(false);
      } else if (callHistoryModalOpen) {
        setCallHistoryModalOpen(false);
      } else if (installOnboardingOpen) {
        setInstallOnboardingOpen(false);
      } else if (isSidebarOpenMobile) {
        setIsSidebarOpenMobile(false);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [
    hasActiveOverlay,
    lightboxUrl,
    authModalOpen,
    accountModalOpen,
    channelInfoModalOpen,
    createChannelModalOpen,
    newDirectMessageModalOpen,
    callHistoryModalOpen,
    installOnboardingOpen,
    isSidebarOpenMobile
  ]);

  return (
    <>
      <AppLayout
        rooms={rooms}
        activeRoom={activeRoom}
        activeDirectUser={activeDirectUser}
        activeGroup={activeGroup}
        isDirectPeerBlocked={Boolean(activeDirectUser && blockedUids.has(activeDirectUser.uid))}
        activeDirectConversationId={activeDirectConversationId}
        directConversations={liveDirectConversations}
        groupConversations={groupConversations}
        unreadDirectConversationIds={unreadDirectConversationIds}
        onSelectRoom={handleSelectRoom}
        onSelectDirectConversation={handleSelectDirectConversation}
        onSelectGroupConversation={handleSelectGroupConversation}
        onOpenNewDirectMessage={() => {
          if (!currentUser || currentUser.isAnonymous) {
            requireFullAuth('Sign in with Google to start direct messages.');
          } else {
            setNewDirectMessageModalOpen(true);
          }
        }}
        onOpenCreateGroup={() => {
          if (!currentUser || currentUser.isAnonymous) {
            requireFullAuth('Sign in with Google to create a private group.');
          } else {
            setCreateGroupModalOpen(true);
          }
        }}
        onOpenGroupInfo={() => setGroupInfoModalOpen(true)}
        pinnedRoomIds={pinnedRoomIds}
        archivedRoomIds={archivedRoomIds}
        mutedRoomIds={notificationState.mutedRoomIds}
        onTogglePinChat={(roomId) => void togglePinChat(roomId)}
        onToggleArchiveChat={(roomId) => void toggleArchiveChat(roomId)}
        onToggleMuteChat={(roomId) => void notificationState.toggleRoomMute(roomId)}
        onToggleBlockUser={(peer) => void handleToggleBlockUser(peer)}
        onReportUser={(peer) => setReportTargetUser(peer)}
        onViewProfile={(user) => {
          if (!currentUser || currentUser.isAnonymous) {
            requireFullAuth('Sign in with Google to view member profiles.');
            return;
          }
          setProfileTargetUser(user);
        }}
        incomingChatRequests={incomingChatRequests}
        onAcceptChatRequest={(req) => void handleAcceptChatRequest(req)}
        onDeclineChatRequest={(req) => void handleDeclineChatRequest(req)}
        currentUser={currentUser}
        preferences={preferences}
        onToggleTheme={handleToggleTheme}
        onlineCount={onlineMembers.length}
        isOnline={isOnline}
        messages={messages}
        initialLoading={initialLoading}
        hasMoreMessages={hasMoreMessages}
        loadingOlder={loadingOlder}
        onLoadOlder={loadOlderMessages}
        typingUsers={typingUsers}
        onSendMessage={handleSendMessage}
        onTyping={sendTyping}
        replyTo={replyTo}
        onSetReplyTo={setReplyTo}
        stagedFile={stagedFile}
        stagedPreview={stagedPreview}
        isUploading={isUploading}
        uploadError={uploadError}
        isRecording={isRecording}
        recordingSeconds={recordingSeconds}
        onStageFile={(file) => {
          if (!currentUser || currentUser.isAnonymous) {
            requireFullAuth('Sign in with Google to upload media or files.');
            return false;
          }
          return stageFile(file);
        }}
        onClearStagedFile={clearStagedFile}
        onClipboardPaste={(e) => {
          if (!currentUser || currentUser.isAnonymous) {
            e.preventDefault();
            requireFullAuth('Sign in with Google to paste and send media.');
            return;
          }
          handleClipboardPaste(e);
        }}
        onStartRecording={() => {
          if (!currentUser || currentUser.isAnonymous) {
            requireFullAuth('Sign in with Google to record and send voice notes.');
            return;
          }
          void startRecording();
        }}
        onStopRecording={stopRecording}
        onCancelRecording={cancelRecording}
        onRetryMessage={handleRetryMessage}
        onReaction={handleToggleReaction}
        onDeleteMessage={(messageId) => {
          if (!currentUser || currentUser.isAnonymous) {
            requireFullAuth('Sign in with Google to manage messages.');
            return;
          }
          void deleteMessage(messageId);
        }}
        onImageClick={(url, name) => {
          setLightboxUrl(url);
          setLightboxName(name);
        }}
        onOpenCreateChannel={() => {
          if (!currentUser || currentUser.isAnonymous) {
            requireFullAuth('Sign in with Google to create a new channel.');
            return;
          }
          setCreateChannelModalOpen(true);
        }}
        onOpenAccountModal={() => {
          if (!currentUser) setAuthModalOpen(true);
          else setAccountModalOpen(true);
        }}
        onOpenAuthModal={() => requireFullAuth()}
        onOpenChannelInfo={() => setChannelInfoModalOpen(true)}
        isSidebarOpenMobile={isSidebarOpenMobile}
        setIsSidebarOpenMobile={setIsSidebarOpenMobile}
        isDesktopSidebarOpen={isDesktopSidebarOpen}
        setIsDesktopSidebarOpen={setIsDesktopSidebarOpen}
        toasts={toasts}
        onDismissToast={dismissToast}
        unreadCounts={unreadCounts}
        canInstallApp={Boolean(currentUser) && canInstall && !installOnboardingOpen}
        onInstallApp={promptInstall}
        onStartVoiceCall={handleStartVoiceCall}
        onStartVideoCall={handleStartVideoCall}
        onOpenCallHistory={() => {
          if (!currentUser || currentUser.isAnonymous) {
            requireFullAuth('Sign in with Google to view call history.');
            return;
          }
          setCallHistoryModalOpen(true);
        }}
        notificationCenter={notificationCenter}
        mentionUsers={onlineMembers.filter((member) => member.uid !== currentUser?.uid)}
        jumpToMessageId={notificationMessageId}
        onJumpMessageComplete={onNotificationJumpComplete}
      />

      {/* Modals & Overlays */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthPromptMessage(null);
        }}
        onGoogleSignIn={loginWithGoogle}
        onEmailSignIn={loginWithEmail}
        onEmailSignUp={registerWithEmail}
        onGuestSignIn={loginAsGuest}
        promptMessage={authPromptMessage}
        isGuestSession={Boolean(currentUser?.isAnonymous)}
      />

      <AccountModal
        isOpen={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        currentUser={currentUser}
        preferences={preferences}
        onUpdateProfile={updateUserProfile}
        onUpdatePreferences={updatePreferences}
        onLogout={logout}
        onShowToast={(txt) => addToast(txt, 'success')}
        blockedUsers={blockedUsers}
        onUnblockUser={unblockUser}
      />

      <ChannelInfoModal
        isOpen={channelInfoModalOpen && !activeDirectConversationId}
        onClose={() => setChannelInfoModalOpen(false)}
        room={activeRoom}
        onlineMembers={onlineMembers}
        latencyMs={latencyMs}
        currentUser={currentUser}
        onStartCall={startCall}
        onViewProfile={(user) => {
          if (!currentUser || currentUser.isAnonymous) {
            requireFullAuth('Sign in with Google to view member profiles.');
            return;
          }
          setProfileTargetUser(user);
        }}
      />

      <CreateChannelModal
        isOpen={createChannelModalOpen}
        onClose={() => setCreateChannelModalOpen(false)}
        onCreateChannel={handleCreateChannel}
        onShowToast={(txt) => addToast(txt, 'success')}
      />

      <NewDirectMessageModal
        isOpen={newDirectMessageModalOpen}
        currentUser={currentUser}
        onlineUsers={onlineMembers}
        existingConversationPeerUids={existingConversationPeerUids}
        pendingRequestToUids={pendingOutgoingToUids}
        onClose={() => setNewDirectMessageModalOpen(false)}
        onSelectUser={handleStartDirectConversation}
        onSendChatRequest={handleSendChatRequest}
      />

      <UserProfileModal
        isOpen={Boolean(profileTargetUser)}
        onClose={() => setProfileTargetUser(null)}
        targetUser={profileTargetUser}
        currentUser={currentUser}
        hasExistingConversation={Boolean(profileTargetUser && existingConversationPeerUids.has(profileTargetUser.uid))}
        isRequestPending={Boolean(profileTargetUser && pendingOutgoingToUids.has(profileTargetUser.uid))}
        isBlocked={Boolean(profileTargetUser && blockedUids.has(profileTargetUser.uid))}
        onStartDirectChat={handleStartDirectConversation}
        onSendChatRequest={handleSendChatRequest}
        onStartVoiceCall={handleStartVoiceCall}
        onStartVideoCall={handleStartVideoCall}
        onToggleBlock={handleToggleBlockUser}
        onReportUser={(peer) => setReportTargetUser(peer)}
      />

      <CreateGroupModal
        isOpen={createGroupModalOpen}
        onClose={() => setCreateGroupModalOpen(false)}
        currentUser={currentUser}
        onlineUsers={onlineMembers}
        onCreateGroup={async (name, icon, topic, members) => {
          const groupId = await createGroup(name, icon, topic, members);
          setActiveDirectConversationId(groupId);
          setActiveDirectPeer(null);
        }}
        onShowToast={(txt) => addToast(txt, 'success')}
      />

      <GroupInfoModal
        isOpen={groupInfoModalOpen && Boolean(activeGroup)}
        onClose={() => setGroupInfoModalOpen(false)}
        group={activeGroup}
        currentUser={currentUser}
        onlineMembers={onlineMembers}
        onAddMembers={addGroupMembers}
        onRemoveMember={removeGroupMember}
        onToggleAdmin={toggleGroupAdmin}
        onUpdateGroupInfo={updateGroupInfo}
        onLeaveGroup={async (groupId) => {
          await leaveGroup(groupId);
          setActiveDirectConversationId(null);
          setActiveDirectPeer(null);
        }}
        onShowToast={(txt) => addToast(txt, 'info')}
      />

      <ReportUserModal
        isOpen={Boolean(reportTargetUser)}
        onClose={() => setReportTargetUser(null)}
        targetUser={reportTargetUser}
        onSubmitReport={async (target, reason, details, alsoBlock) => {
          await reportUser(target, reason, details, activeDirectConversationId || undefined);
          if (alsoBlock) {
            await blockUser(target);
          }
          addToast(`Report submitted for ${target.displayName}`, 'success');
        }}
      />

      <LightboxModal
        isOpen={Boolean(lightboxUrl)}
        onClose={() => setLightboxUrl(null)}
        imageUrl={lightboxUrl}
        fileName={lightboxName}
      />

      {installOnboardingOpen && currentUser && (
        <PwaInstallModal
          canInstall={canInstall}
          onInstall={promptInstall}
          onClose={() => {
            rememberInstallOnboardingDismissal(currentUser.uid);
            setInstallOnboardingOpen(false);
          }}
        />
      )}

      {/* Real-time Voice & Video Calling Modals & Overlays */}
      <IncomingCallModal
        incomingCall={incomingCall}
        onAccept={acceptCall}
        onReject={rejectCall}
      />

      <OutgoingCallModal
        activeCall={activeCall?.status !== 'connected' ? activeCall : null}
        onCancel={endCall}
      />

      {activeCall && activeCall.status === 'connected' && currentUser && (
        <CallWindow
          activeCall={activeCall}
          currentUserId={currentUser.uid}
          localStream={localStream}
          remoteStream={remoteStream}
          onEndCall={endCall}
          onShowToast={addToast}
        />
      )}

      <CallHistoryModal
        isOpen={callHistoryModalOpen}
        onClose={() => setCallHistoryModalOpen(false)}
        callHistory={callHistory}
        onStartCall={startCall}
      />
    </>
  );
};
export default App;
