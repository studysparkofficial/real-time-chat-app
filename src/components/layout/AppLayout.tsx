import React from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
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

  React.useEffect(() => {
    const handleResize = () => {
      if (typeof window !== 'undefined' && window.innerWidth >= 768 && isSidebarOpenMobile) {
        setIsSidebarOpenMobile(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isSidebarOpenMobile, setIsSidebarOpenMobile]);

  return (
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

      {/* Channels Sidebar: Works seamlessly on both Desktop & Mobile */}
      <ChannelsSidebar
        rooms={rooms}
        activeRoomId={activeRoom.id}
        onSelectRoom={onSelectRoom}
        directConversations={directConversations}
        groupConversations={groupConversations}
        activeDirectConversationId={activeDirectConversationId}
        unreadDirectConversationIds={unreadDirectConversationIds}
        onSelectDirectConversation={onSelectDirectConversation}
        onSelectGroupConversation={onSelectGroupConversation}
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
      />

      {/* Main Chat Area */}
      <main className="chat-main">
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

        {/* Virtualized Message Stream with Error Boundary */}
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
            onReaction={onReaction}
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
                : 'Message #JNUverse… (paste photos or press Enter)'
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
      </main>

      {/* Global Toast Alerts */}
      <ToastContainer toasts={toasts} onDismiss={onDismissToast} />
    </div>
  );
};
