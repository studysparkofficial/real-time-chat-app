import React, { useState, useEffect, useMemo } from 'react';
import {
  Download,
  Smartphone,
  WifiOff,
  MessageSquare,
  Hash,
  Phone,
  Search,
  Sun,
  Moon,
  User,
  Pin,
  BellOff,
  Bell,
  Video,
  FileText,
  UploadCloud,
  X,
  Compass,
  SlidersHorizontal
} from 'lucide-react';
import { OceanEnvironment } from '../ocean/OceanEnvironment';
import { OceanHome } from '../ocean/OceanHome';
import { ControlCentreModal } from '../ocean/ControlCentreModal';
import {
  ExperienceMode,
  loadExperienceMode,
  oceanAudio,
  OceanAudioPreferences,
  saveExperienceMode
} from '../../services/oceanAudio';
import { Header } from './Header';
import { MobileDrawerBackdrop } from './MobileDrawerBackdrop';
import { ChannelsSidebar } from '../sidebar/ChannelsSidebar';
import { VirtualizedMessageList } from '../chat/VirtualizedMessageList';
import { ChatInputBar } from '../chat/ChatInputBar';
import { TypingIndicator } from '../chat/TypingIndicator';
import { ToastContainer, ToastMessage } from '../common/Toast';
import { ErrorBoundary } from '../common/ErrorBoundary';
import {
  ChatRoom,
  ChatUser,
  ChatMessage,
  ChatRequest,
  MessageReplyReference,
  UserPreferences,
  DirectConversation,
  GroupConversation
} from '../../types/chat.types';

interface AppLayoutProps {
  rooms: ChatRoom[];
  activeRoom: ChatRoom;
  activeDirectUser: ChatUser | null;
  activeGroup?: GroupConversation | null;
  isDirectPeerBlocked?: boolean;
  activeDirectConversationId: string | null;
  directConversations: DirectConversation[];
  groupConversations?: GroupConversation[];
  unreadDirectConversationIds: Set<string>;
  onSelectRoom: (roomId: string) => void;
  onSelectDirectConversation: (conversation: DirectConversation) => void;
  onSelectGroupConversation?: (group: GroupConversation) => void;
  onOpenNewDirectMessage: () => void;
  onOpenCreateGroup?: () => void;
  onOpenGroupInfo?: () => void;
  pinnedRoomIds?: Set<string>;
  archivedRoomIds?: Set<string>;
  mutedRoomIds?: Set<string>;
  onTogglePinChat?: (roomId: string) => void;
  onToggleArchiveChat?: (roomId: string) => void;
  onToggleMuteChat?: (roomId: string) => void;
  onToggleBlockUser?: (peer: ChatUser) => void;
  onReportUser?: (peer: ChatUser) => void;
  onViewProfile?: (user: ChatUser) => void;
  incomingChatRequests?: ChatRequest[];
  onAcceptChatRequest?: (req: ChatRequest) => void;
  onDeclineChatRequest?: (req: ChatRequest) => void;
  currentUser: ChatUser | null;
  preferences: UserPreferences;
  onToggleTheme: () => void;
  onlineCount: number;
  isOnline: boolean;
  messages: ChatMessage[];
  initialLoading: boolean;
  hasMoreMessages?: boolean;
  loadingOlder?: boolean;
  onLoadOlder?: () => void;
  typingUsers: { uid: string; displayName: string; timestamp: number }[];
  onSendMessage: (text: string, file?: File | null, mentions?: string[]) => Promise<void>;
  onTyping: () => void;
  replyTo: MessageReplyReference | null;
  onSetReplyTo: (ref: MessageReplyReference | null) => void;
  stagedFile: File | null;
  stagedPreview: string | null;
  isUploading: boolean;
  uploadError: string | null;
  isRecording: boolean;
  recordingSeconds: number;
  onStageFile: (file: File) => boolean;
  onClearStagedFile: () => void;
  onClipboardPaste: (e: React.ClipboardEvent) => void;
  onStartRecording: () => void;
  onStopRecording: () => Promise<File | null>;
  onCancelRecording: () => void;
  onRetryMessage: (clientTempId: string) => void;
  onReaction: (messageId: string, emoji: string) => void;
  onDeleteMessage: (messageId: string) => void;
  onImageClick: (url: string, fileName?: string) => void;
  onOpenCreateChannel: () => void;
  onOpenAccountModal: () => void;
  onOpenAuthModal: () => void;
  onOpenChannelInfo: () => void;
  isSidebarOpenMobile: boolean;
  setIsSidebarOpenMobile: (open: boolean) => void;
  isDesktopSidebarOpen: boolean;
  setIsDesktopSidebarOpen: (open: boolean) => void;
  toasts: ToastMessage[];
  onDismissToast: (id: string) => void;
  unreadCounts: Record<string, number>;
  canInstallApp: boolean;
  onInstallApp: () => Promise<void>;
  onStartVoiceCall?: (peer: ChatUser) => void;
  onStartVideoCall?: (peer: ChatUser) => void;
  onOpenCallHistory?: () => void;
  notificationCenter: React.ReactNode;
  mentionUsers: ChatUser[];
  jumpToMessageId?: string | null;
  onJumpMessageComplete?: () => void;
}

export const AppLayout: React.FC<AppLayoutProps> = ({
  rooms,
  activeRoom,
  activeDirectUser,
  activeGroup = null,
  isDirectPeerBlocked = false,
  activeDirectConversationId,
  directConversations,
  groupConversations = [],
  unreadDirectConversationIds,
  onSelectRoom,
  onSelectDirectConversation,
  onSelectGroupConversation,
  onOpenNewDirectMessage,
  onOpenCreateGroup,
  onOpenGroupInfo,
  pinnedRoomIds,
  archivedRoomIds,
  mutedRoomIds,
  onTogglePinChat,
  onToggleArchiveChat,
  onToggleMuteChat,
  onToggleBlockUser,
  onReportUser,
  onViewProfile,
  incomingChatRequests,
  onAcceptChatRequest,
  onDeclineChatRequest,
  currentUser,
  preferences,
  onToggleTheme,
  onlineCount,
  isOnline,
  messages,
  initialLoading,
  hasMoreMessages,
  loadingOlder,
  onLoadOlder,
  typingUsers,
  onSendMessage,
  onTyping,
  replyTo,
  onSetReplyTo,
  stagedFile,
  stagedPreview,
  isUploading,
  uploadError,
  isRecording,
  recordingSeconds,
  onStageFile,
  onClearStagedFile,
  onClipboardPaste,
  onStartRecording,
  onStopRecording,
  onCancelRecording,
  onRetryMessage,
  onReaction,
  onDeleteMessage,
  onImageClick,
  onOpenCreateChannel,
  onOpenAccountModal,
  onOpenAuthModal,
  onOpenChannelInfo,
  isSidebarOpenMobile,
  setIsSidebarOpenMobile,
  isDesktopSidebarOpen,
  setIsDesktopSidebarOpen,
  toasts,
  onDismissToast,
  unreadCounts,
  canInstallApp,
  onInstallApp,
  onStartVoiceCall,
  onStartVideoCall,
  onOpenCallHistory,
  notificationCenter,
  mentionUsers,
  jumpToMessageId,
  onJumpMessageComplete
}) => {
  const [activeNavTab, setActiveNavTab] = useState<'chats' | 'channels'>('chats');
  const [activeDestination, setActiveDestination] = useState<'ocean' | 'chat'>('ocean');
  const [showInfoPane, setShowInfoPane] = useState(false);
  const [quickSwitcherOpen, setQuickSwitcherOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [quickSelectedIndex, setQuickSelectedIndex] = useState(0);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [experienceMode, setExperienceMode] = useState<ExperienceMode>(() => loadExperienceMode());
  const [audioPrefs, setAudioPrefs] = useState<OceanAudioPreferences>(() => oceanAudio.getPreferences());
  const [controlCentreOpen, setControlCentreOpen] = useState(false);
  const [pulseSignal, setPulseSignal] = useState(0);
  const [explore3DReef, setExplore3DReef] = useState(false);

  const handleChangeExperienceMode = (nextMode: ExperienceMode) => {
    setExperienceMode(nextMode);
    saveExperienceMode(nextMode);
    if (nextMode !== 'immersive') setExplore3DReef(false);
  };

  const handleUpdateAudioPrefs = (next: Partial<OceanAudioPreferences>) => {
    setAudioPrefs(oceanAudio.updatePreferences(next));
  };

  const handleSelectRoomAndDive = (roomId: string) => {
    setExplore3DReef(false);
    setActiveDestination('chat');
    onSelectRoom(roomId);
  };

  const handleSelectDirectAndDive = (conv: DirectConversation) => {
    setExplore3DReef(false);
    setActiveDestination('chat');
    onSelectDirectConversation(conv);
  };

  const handleSelectGroupAndDive = (group: GroupConversation) => {
    setExplore3DReef(false);
    setActiveDestination('chat');
    onSelectGroupConversation?.(group);
  };

  const handleToggleSidebar = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsSidebarOpenMobile(!isSidebarOpenMobile);
    } else {
      setIsDesktopSidebarOpen(!isDesktopSidebarOpen);
    }
  };

  const handleCloseSidebar = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsSidebarOpenMobile(false);
    } else {
      setIsDesktopSidebarOpen(false);
    }
  };

  useEffect(() => {
    const handleResize = () => {
      if (typeof window !== 'undefined' && window.innerWidth >= 768 && isSidebarOpenMobile) {
        setIsSidebarOpenMobile(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isSidebarOpenMobile, setIsSidebarOpenMobile]);

  // Ctrl+K / Cmd+K Quick Switcher shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickSwitcherOpen((prev) => !prev);
        setQuickQuery('');
        setQuickSelectedIndex(0);
      } else if (e.key === 'Escape' && quickSwitcherOpen) {
        setQuickSwitcherOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quickSwitcherOpen]);

  const quickSwitcherItems = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    const items: Array<{
      id: string;
      label: string;
      sub: string;
      kind: 'channel' | 'dm' | 'group';
      onPick: () => void;
    }> = [];

    rooms.forEach((r) => {
      if (!q || r.name.toLowerCase().includes(q)) {
        items.push({
          id: `room-${r.id}`,
          label: `# ${r.name}`,
          sub: 'Campus Channel',
          kind: 'channel',
          onPick: () => handleSelectRoomAndDive(r.id)
        });
      }
    });

    groupConversations.forEach((g) => {
      if (!q || g.name.toLowerCase().includes(q)) {
        items.push({
          id: `grp-${g.id}`,
          label: g.name,
          sub: `Secret Cave · ${g.participants.length} members`,
          kind: 'group',
          onPick: () => handleSelectGroupAndDive(g)
        });
      }
    });

    directConversations.forEach((d) => {
      if (!q || d.peer.displayName.toLowerCase().includes(q)) {
        items.push({
          id: `dm-${d.id}`,
          label: d.peer.displayName,
          sub: d.peer.status === 'online' ? 'Online · Jellyfish Garden' : 'Jellyfish Garden',
          kind: 'dm',
          onPick: () => handleSelectDirectAndDive(d)
        });
      }
    });

    return items.slice(0, 12);
  }, [quickQuery, rooms, groupConversations, directConversations]);

  const sharedAttachments = useMemo(
    () => messages.filter((m) => Boolean(m.attachment)).slice(-8).reverse(),
    [messages]
  );

  const activeConversationKey = activeGroup?.id || activeDirectConversationId || activeRoom.id;
  const isCurrentPinned = Boolean(pinnedRoomIds?.has(activeConversationKey));
  const isCurrentMuted = Boolean(mutedRoomIds?.has(activeConversationKey));

  return (
    <>
      <OceanEnvironment
        mode={experienceMode}
        theme={preferences.theme}
        pulseSignal={pulseSignal}
        rooms={rooms}
        directConversations={directConversations}
        onSelectRoom={handleSelectRoomAndDive}
        onSelectDirectConversation={handleSelectDirectAndDive}
        interactiveReef={explore3DReef && activeDestination === 'ocean'}
      />
      {explore3DReef && activeDestination === 'ocean' && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 50,
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '8px 16px',
            borderRadius: '9999px',
            background: 'rgba(9, 36, 61, 0.85)',
            backdropFilter: 'blur(18px)',
            border: '1px solid rgba(113, 237, 223, 0.45)',
            color: '#E5F7FF',
            fontSize: '13px',
            fontWeight: 600,
            boxShadow: '0 12px 30px rgba(2, 11, 24, 0.6)'
          }}
        >
          <span>Drag to orbit · Tap any 3D Coral, Pearl, or Jellyfish</span>
          <button
            type="button"
            onClick={() => setExplore3DReef(false)}
            style={{
              padding: '5px 12px',
              borderRadius: '9999px',
              border: 'none',
              background: '#71EDDF',
              color: '#020B18',
              fontWeight: 700,
              fontSize: '12px',
              cursor: 'pointer'
            }}
          >
            Back to UI
          </button>
        </div>
      )}
      <div className="pulse-app">
      {/* Offline Status Top Banner */}
      {!isOnline && (
        <div className="offline-banner">
          <div className="offline-pulse-dot" />
          <WifiOff size={18} />
          <span>Connecting to JNUverse… Outbox queued locally</span>
        </div>
      )}

      {/* Mobile Off-canvas Drawer Backdrop */}
      <MobileDrawerBackdrop
        isOpen={isSidebarOpenMobile}
        onClose={() => setIsSidebarOpenMobile(false)}
      />

      {/* Desktop Slim Navigation Rail (Windows / >= 768px) */}
      <nav className="nav-rail" aria-label="Workspace navigation">
        <div className="nav-rail-top">
          <button
            type="button"
            className="nav-rail-brand"
            onClick={() => setIsDesktopSidebarOpen(!isDesktopSidebarOpen)}
            title="Toggle JNUverse Sidebar"
            aria-label="Toggle JNUverse Sidebar"
          >
            J
          </button>
          <div className="nav-rail-divider" />

          <button
            type="button"
            className={`nav-rail-btn ${activeDestination === 'ocean' ? 'active' : ''}`}
            onClick={() => setActiveDestination('ocean')}
            title="The Ocean (Home)"
          >
            <Compass size={20} />
            <span>Ocean</span>
          </button>

          <button
            type="button"
            className={`nav-rail-btn ${activeDestination === 'chat' && activeNavTab === 'chats' ? 'active' : ''}`}
            onClick={() => {
              setActiveDestination('chat');
              setActiveNavTab('chats');
              if (!isDesktopSidebarOpen) setIsDesktopSidebarOpen(true);
            }}
            title="Jellyfish Garden (Personal Messages)"
          >
            <MessageSquare size={20} />
            <span>Garden</span>
          </button>

          <button
            type="button"
            className={`nav-rail-btn ${activeDestination === 'chat' && activeNavTab === 'channels' ? 'active' : ''}`}
            onClick={() => {
              setActiveDestination('chat');
              setActiveNavTab('channels');
              if (!isDesktopSidebarOpen) setIsDesktopSidebarOpen(true);
            }}
            title="Coral Communities (Channels)"
          >
            <Hash size={20} />
            <span>Corals</span>
          </button>

          {onOpenCallHistory && (
            <button
              type="button"
              className="nav-rail-btn"
              onClick={onOpenCallHistory}
              title="Whale Sanctuary (Calls)"
            >
              <Phone size={20} />
              <span>Calls</span>
            </button>
          )}

          <button
            type="button"
            className="nav-rail-btn"
            onClick={() => {
              setQuickSwitcherOpen(true);
              setQuickQuery('');
              setQuickSelectedIndex(0);
            }}
            title="Explore Ocean (Ctrl+K)"
          >
            <Search size={20} />
            <span>Explore</span>
          </button>
        </div>

        <div className="nav-rail-bottom">
          <button
            type="button"
            className="nav-rail-btn"
            onClick={() => setControlCentreOpen(true)}
            title="Control Centre (Experience Mode & Audio)"
          >
            <SlidersHorizontal size={20} />
            <span>Control</span>
          </button>

          <button
            type="button"
            className="nav-rail-btn"
            onClick={onToggleTheme}
            title={`Switch to ${preferences.theme === 'dark' ? 'Light' : 'Dark'} Mode`}
          >
            {preferences.theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
            <span>Theme</span>
          </button>

          <button
            type="button"
            className="nav-rail-btn"
            onClick={currentUser && !currentUser.isAnonymous ? onOpenAccountModal : onOpenAuthModal}
            title="Personal Reef (Profile)"
          >
            <User size={20} />
            <span>Reef</span>
          </button>
        </div>
      </nav>

      {/* Channels Sidebar: Works seamlessly on both Desktop & Mobile */}
      <ChannelsSidebar
        rooms={rooms}
        activeRoomId={activeRoom.id}
        onSelectRoom={handleSelectRoomAndDive}
        directConversations={directConversations}
        groupConversations={groupConversations}
        activeDirectConversationId={activeDirectConversationId}
        unreadDirectConversationIds={unreadDirectConversationIds}
        onSelectDirectConversation={handleSelectDirectAndDive}
        onSelectGroupConversation={handleSelectGroupAndDive}
        onOpenNewDirectMessage={onOpenNewDirectMessage}
        onOpenCreateGroup={onOpenCreateGroup}
        currentUser={currentUser}
        unreadCounts={unreadCounts}
        onOpenCreateChannel={onOpenCreateChannel}
        onOpenAccountModal={onOpenAccountModal}
        onOpenAuthModal={onOpenAuthModal}
        pinnedRoomIds={pinnedRoomIds}
        archivedRoomIds={archivedRoomIds}
        mutedRoomIds={mutedRoomIds}
        onTogglePinChat={onTogglePinChat}
        onToggleArchiveChat={onToggleArchiveChat}
        onToggleMuteChat={onToggleMuteChat}
        incomingChatRequests={incomingChatRequests}
        onAcceptChatRequest={onAcceptChatRequest}
        onDeclineChatRequest={onDeclineChatRequest}
        isOpenMobile={isSidebarOpenMobile}
        isDesktopOpen={isDesktopSidebarOpen}
        onCloseSidebar={handleCloseSidebar}
        activeNavTab={activeNavTab}
        onChangeNavTab={(tab) => {
          setActiveNavTab(tab);
          setActiveDestination('chat');
        }}
        onOpenCallHistory={onOpenCallHistory}
        onOpenOceanHome={() => setActiveDestination('ocean')}
      />

      {/* Main Chat Area */}
      <main
        className="chat-main"
        onDragEnter={(e) => {
          if (e.dataTransfer?.types?.includes('Files')) {
            e.preventDefault();
            setIsDraggingFile(true);
          }
        }}
        onDragOver={(e) => {
          if (e.dataTransfer?.types?.includes('Files')) {
            e.preventDefault();
          }
        }}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target) {
            setIsDraggingFile(false);
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingFile(false);
          const droppedFile = e.dataTransfer?.files?.[0];
          if (droppedFile) {
            onStageFile(droppedFile);
          }
        }}
      >
        {isDraggingFile && (
          <div className="drop-zone-overlay">
            <UploadCloud size={36} style={{ color: 'var(--accent-primary)' }} />
            <div style={{ fontSize: '15px', fontWeight: 700 }}>Drop file to attach</div>
            <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>Images, PDFs, or documents</div>
          </div>
        )}
        {/* JNUverse Header */}
        <Header
          currentRoom={activeRoom}
          directUser={activeDirectUser}
          activeGroup={activeGroup}
          isDirectPeerBlocked={isDirectPeerBlocked}
          onlineCount={onlineCount}
          currentUser={currentUser}
          theme={preferences.theme}
          onToggleTheme={onToggleTheme}
          onToggleSidebar={handleToggleSidebar}
          onOpenChannelInfo={onOpenChannelInfo}
          onOpenGroupInfo={onOpenGroupInfo}
          onOpenAccountModal={onOpenAccountModal}
          onStartVoiceCall={onStartVoiceCall}
          onStartVideoCall={onStartVideoCall}
          onToggleBlockUser={onToggleBlockUser}
          onReportUser={onReportUser}
          onOpenCallHistory={onOpenCallHistory}
          onOpenQuickSwitcher={() => {
            setQuickSwitcherOpen(true);
            setQuickQuery('');
            setQuickSelectedIndex(0);
          }}
          showInfoPane={showInfoPane}
          onToggleInfoPane={() => setShowInfoPane((prev) => !prev)}
          notificationCenter={notificationCenter}
        />

        {canInstallApp && (
          <div className="pwa-install-banner">
            <div className="pwa-install-copy">
              <Smartphone size={18} aria-hidden="true" />
              <span>Add JNUverse to your home screen</span>
            </div>
            <button
              type="button"
              className="pwa-install-button"
              onClick={() => void onInstallApp()}
              aria-label="Install JNUverse App"
            >
              <Download size={16} aria-hidden="true" />
              <span>Install JNUverse App</span>
            </button>
          </div>
        )}

        {/* Virtualized Message Stream or The Ocean Home */}
        {activeDestination === 'ocean' ? (
          explore3DReef ? (
            <div style={{ flex: 1, pointerEvents: 'none' }} />
          ) : (
            <OceanHome
            currentUser={currentUser}
            onlineCount={onlineCount}
            rooms={rooms}
            directConversations={directConversations}
            groupConversations={groupConversations}
            unreadCounts={unreadCounts}
            unreadDirectConversationIds={unreadDirectConversationIds}
            onSelectRoom={handleSelectRoomAndDive}
            onSelectDirectConversation={handleSelectDirectAndDive}
            onSelectGroupConversation={handleSelectGroupAndDive}
            onOpenNewDirectMessage={onOpenNewDirectMessage}
            onOpenCreateChannel={onOpenCreateChannel}
            onOpenQuickSwitcher={() => {
              setQuickSwitcherOpen(true);
              setQuickQuery('');
              setQuickSelectedIndex(0);
            }}
            onOpenControlCentre={() => setControlCentreOpen(true)}
            onOpenCallHistory={onOpenCallHistory}
            onOpenAccountModal={onOpenAccountModal}
            onExplore3DReef={() => {
              if (experienceMode !== 'immersive') {
                handleChangeExperienceMode('immersive');
              }
              setExplore3DReef(true);
            }}
          />
          )
        ) : (
          <>
            <ErrorBoundary fallbackMessage="Unable to render message stream">
              <VirtualizedMessageList
                messages={messages}
                currentUser={currentUser}
                initialLoading={initialLoading}
                hasMoreMessages={hasMoreMessages}
                loadingOlder={loadingOlder}
                onLoadOlder={onLoadOlder}
                jumpToMessageId={jumpToMessageId}
                onJumpMessageComplete={onJumpMessageComplete}
                onRetry={onRetryMessage}
                onReply={(msg) => {
                  if (currentUser?.isAnonymous) {
                    onOpenAuthModal();
                    return;
                  }
                  onSetReplyTo({
                    id: msg.id,
                    text: msg.text || (msg.attachment ? `[${msg.attachment.category}]` : ''),
                    senderName: msg.sender.displayName,
                    senderUid: msg.sender.uid
                  });
                }}
                onReaction={(messageId, emoji) => {
                  oceanAudio.playWaterRipple();
                  setPulseSignal((s) => s + 1);
                  onReaction(messageId, emoji);
                }}
                onDelete={onDeleteMessage}
                onImageClick={onImageClick}
                onCopySuccess={(txt) => onDismissToast(txt)}
                onViewProfile={onViewProfile}
              />
            </ErrorBoundary>

            {/* Room Typing Indicator */}
            <TypingIndicator typingUsers={typingUsers} />

            {/* WhatsApp-Style Pill Input Bar (or Blocked User Notice) */}
            {isDirectPeerBlocked && activeDirectUser ? (
              <div
                style={{
                  padding: '14px 20px',
                  margin: '8px 16px 16px 16px',
                  borderRadius: '16px',
                  background: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.25)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  fontSize: '13.5px',
                  color: 'var(--text-primary)'
                }}
              >
                <span>You blocked {activeDirectUser.displayName}. Unblock to send messages or call.</span>
                {onToggleBlockUser && (
                  <button
                    type="button"
                    onClick={() => onToggleBlockUser(activeDirectUser)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-secondary)',
                      color: 'var(--text-primary)',
                      fontWeight: 700,
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                  >
                    Unblock
                  </button>
                )}
              </div>
            ) : (
              <ChatInputBar
                key={activeDirectConversationId || activeRoom.id}
                onSendMessage={async (txt, file, mentions) => {
                  oceanAudio.playBubbleSend();
                  setPulseSignal((s) => s + 1);
                  await onSendMessage(txt, file, mentions);
                  onSetReplyTo(null);
                }}
                mentionUsers={mentionUsers}
                onTyping={onTyping}
                replyTo={replyTo}
                placeholder={
                  activeGroup
                    ? `Message ${activeGroup.name}…`
                    : activeDirectUser
                    ? `Message ${activeDirectUser.displayName}…`
                    : 'Release a glowing bubble into #JNUverse…'
                }
                onCancelReply={() => onSetReplyTo(null)}
                stagedFile={stagedFile}
                stagedPreview={stagedPreview}
                isUploading={isUploading}
                uploadError={uploadError}
                isRecording={isRecording}
                recordingSeconds={recordingSeconds}
                onStageFile={onStageFile}
                onClearStagedFile={onClearStagedFile}
                onClipboardPaste={onClipboardPaste}
                onStartRecording={onStartRecording}
                onStopRecording={onStopRecording}
                onCancelRecording={onCancelRecording}
                isReadOnlyGuest={Boolean(currentUser?.isAnonymous)}
                onRequireAuth={onOpenAuthModal}
              />
            )}
          </>
        )}
      </main>

      {/* Collapsible Right Info Pane (Desktop >= 1024px) */}
      {showInfoPane && (
        <aside className="right-info-pane" aria-label="Conversation details">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Conversation Info
            </span>
            <button
              type="button"
              onClick={() => setShowInfoPane(false)}
              aria-label="Close info pane"
              style={{ border: 'none', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex' }}
            >
              <X size={18} />
            </button>
          </div>

          <div className="info-pane-card" style={{ textAlign: 'center', padding: '16px 12px' }}>
            <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
              {activeGroup?.name || activeDirectUser?.displayName || `# ${activeRoom.name}`}
            </div>
            <div style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginTop: '4px' }}>
              {activeGroup
                ? `${activeGroup.participants.length} members · Private Group`
                : activeDirectUser
                ? activeDirectUser.status === 'online' ? 'Online now' : 'Direct Message'
                : `${onlineCount} scholars online`}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
            {onTogglePinChat && (
              <button
                type="button"
                onClick={() => onTogglePinChat(activeConversationKey)}
                className="info-pane-card"
                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', color: 'var(--text-primary)', fontSize: '12.5px', fontWeight: 600 }}
              >
                <Pin size={15} />
                <span>{isCurrentPinned ? 'Unpin' : 'Pin'}</span>
              </button>
            )}
            {onToggleMuteChat && (
              <button
                type="button"
                onClick={() => onToggleMuteChat(activeConversationKey)}
                className="info-pane-card"
                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', color: 'var(--text-primary)', fontSize: '12.5px', fontWeight: 600 }}
              >
                {isCurrentMuted ? <Bell size={15} /> : <BellOff size={15} />}
                <span>{isCurrentMuted ? 'Unmute' : 'Mute'}</span>
              </button>
            )}
            {activeDirectUser && onStartVoiceCall && (
              <button
                type="button"
                onClick={() => onStartVoiceCall(activeDirectUser)}
                className="info-pane-card"
                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', color: '#10b981', fontSize: '12.5px', fontWeight: 600 }}
              >
                <Phone size={15} />
                <span>Audio</span>
              </button>
            )}
            {activeDirectUser && onStartVideoCall && (
              <button
                type="button"
                onClick={() => onStartVideoCall(activeDirectUser)}
                className="info-pane-card"
                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', color: 'var(--accent-primary)', fontSize: '12.5px', fontWeight: 600 }}
              >
                <Video size={15} />
                <span>Video</span>
              </button>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Recent Shared Files ({sharedAttachments.length})
            </span>
            {sharedAttachments.length === 0 ? (
              <div className="info-pane-card" style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                No files shared in this view yet.
              </div>
            ) : (
              sharedAttachments.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => m.attachment?.url && onImageClick(m.attachment.url, m.attachment.fileName)}
                  className="info-pane-card"
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', textAlign: 'left', color: 'var(--text-primary)' }}
                >
                  <FileText size={16} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} />
                  <span style={{ fontSize: '12.5px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {m.attachment?.fileName || 'Attachment'}
                  </span>
                </button>
              ))
            )}
          </div>
        </aside>
      )}

      {/* Ctrl+K Quick Switcher Modal */}
      {quickSwitcherOpen && (
        <div
          className="quick-switcher-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setQuickSwitcherOpen(false);
          }}
        >
          <div className="quick-switcher-modal" role="dialog" aria-label="Quick Switcher">
            <div className="quick-switcher-input-row">
              <Search size={18} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
              <input
                type="text"
                autoFocus
                value={quickQuery}
                onChange={(e) => {
                  setQuickQuery(e.target.value);
                  setQuickSelectedIndex(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setQuickSelectedIndex((i) => Math.min(i + 1, Math.max(quickSwitcherItems.length - 1, 0)));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setQuickSelectedIndex((i) => Math.max(i - 1, 0));
                  } else if (e.key === 'Enter' && quickSwitcherItems[quickSelectedIndex]) {
                    e.preventDefault();
                    quickSwitcherItems[quickSelectedIndex].onPick();
                    setQuickSwitcherOpen(false);
                  }
                }}
                placeholder="Jump to channel, group, or person…"
              />
              <button
                type="button"
                onClick={() => setQuickSwitcherOpen(false)}
                style={{ border: '1px solid var(--border-color)', background: 'var(--bg-tertiary)', color: 'var(--text-muted)', borderRadius: '8px', padding: '4px 8px', fontSize: '11.5px', cursor: 'pointer' }}
              >
                Esc
              </button>
            </div>
            <div className="quick-switcher-list">
              {quickSwitcherItems.length === 0 ? (
                <div style={{ padding: '20px', textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)' }}>
                  No matching conversations
                </div>
              ) : (
                quickSwitcherItems.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`quick-switcher-item ${idx === quickSelectedIndex ? 'selected' : ''}`}
                    onClick={() => {
                      item.onPick();
                      setQuickSwitcherOpen(false);
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '13.5px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.label}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{item.sub}</div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Ocean Control Centre (Experience Modes & Ambient Audio) */}
      <ControlCentreModal
        isOpen={controlCentreOpen}
        onClose={() => setControlCentreOpen(false)}
        experienceMode={experienceMode}
        onChangeExperienceMode={handleChangeExperienceMode}
        audioPrefs={audioPrefs}
        onUpdateAudioPrefs={handleUpdateAudioPrefs}
        theme={preferences.theme}
        onToggleTheme={onToggleTheme}
      />

      {/* Global Toast Alerts */}
      <ToastContainer toasts={toasts} onDismiss={onDismissToast} />
    </div>
    </>
  );
};
