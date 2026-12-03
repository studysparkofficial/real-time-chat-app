import React from 'react';
import { Menu, ArrowLeft, Hash, Moon, Sun, Users, Phone, Video, Clock, Ban, Flag, Search, PanelRight } from 'lucide-react';
import { ChatRoom, ChatUser, GroupConversation } from '../../types/chat.types';
import { Avatar } from '../common/Avatar';

interface HeaderProps {
  currentRoom: ChatRoom;
  directUser?: ChatUser | null;
  activeGroup?: GroupConversation | null;
  isDirectPeerBlocked?: boolean;
  onlineCount: number;
  currentUser: ChatUser | null;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onToggleSidebar: () => void;
  onOpenChannelInfo: () => void;
  onOpenGroupInfo?: () => void;
  onOpenAccountModal: () => void;
  onStartVoiceCall?: (peer: ChatUser) => void;
  onStartVideoCall?: (peer: ChatUser) => void;
  onToggleBlockUser?: (peer: ChatUser) => void;
  onReportUser?: (peer: ChatUser) => void;
  onOpenCallHistory?: () => void;
  onOpenQuickSwitcher?: () => void;
  showInfoPane?: boolean;
  onToggleInfoPane?: () => void;
  notificationCenter?: React.ReactNode;
}

export const Header: React.FC<HeaderProps> = ({
  currentRoom,
  directUser = null,
  activeGroup = null,
  isDirectPeerBlocked = false,
  onlineCount,
  currentUser,
  theme,
  onToggleTheme,
  onToggleSidebar,
  onOpenChannelInfo,
  onOpenGroupInfo,
  onOpenAccountModal,
  onStartVoiceCall,
  onStartVideoCall,
  onToggleBlockUser,
  onReportUser,
  onOpenCallHistory,
  onOpenQuickSwitcher,
  showInfoPane = false,
  onToggleInfoPane,
  notificationCenter
}) => {
  const isEmoji = currentRoom.icon && currentRoom.icon !== '#';
  const [isMobileViewport, setIsMobileViewport] = React.useState(
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  React.useEffect(() => {
    const onResize = () => setIsMobileViewport(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return (
    <header className="chat-header">
      {/* Left: Back Button (Android) / Sidebar Toggle (Desktop) + Channel Info */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
        <button
          type="button"
          onClick={onToggleSidebar}
          className="header-action-btn header-btn-menu"
          aria-label={isMobileViewport ? 'Back to chats list' : 'Toggle navigation drawer'}
          title={isMobileViewport ? 'Back to Chats' : 'Toggle Channels Menu'}
        >
          {isMobileViewport ? <ArrowLeft size={22} /> : <Menu size={22} />}
        </button>

        {/* JNU Official Logo Thumbnail (hidden on narrow mobile to keep title readable) */}
        <img
          src="/jnu-logo.png"
          alt="JNU"
          className="header-jnu-logo"
          onClick={onToggleSidebar}
          style={{
            width: '38px',
            height: '38px',
            borderRadius: '50%',
            objectFit: 'cover',
            border: '2px solid var(--accent-gold, #f59e0b)',
            cursor: 'pointer',
            flexShrink: 0
          }}
          title="JNUverse Campus Hub"
        />

        {/* Channel details, active private group, or active 1:1 chat */}
        <div
          className="chat-header-left"
          onClick={activeGroup ? onOpenGroupInfo : directUser ? undefined : onOpenChannelInfo}
          role={directUser && !activeGroup ? undefined : 'button'}
          tabIndex={directUser && !activeGroup ? undefined : 0}
          title={activeGroup ? `Manage group ${activeGroup.name}` : directUser ? `Private chat with ${directUser.displayName}` : 'Click to view Channel Details & Active Members'}
        >
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '12px',
              background: 'var(--bg-tertiary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: activeGroup ? '20px' : isEmoji ? '20px' : '17px',
              color: 'var(--accent-primary)',
              flexShrink: 0
            }}
          >
            {activeGroup
              ? (activeGroup.icon || '👥')
              : directUser
              ? <Avatar src={directUser.photoURL} name={directUser.displayName} status={directUser.status} size="sm" />
              : isEmoji ? currentRoom.icon : <Hash size={20} />}
          </div>

          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <h2
                style={{
                  fontSize: '17px',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  letterSpacing: '-0.3px',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                {activeGroup?.name || directUser?.displayName || currentRoom.name}
              </h2>
            </div>
            <div
              style={{
                fontSize: '12.5px',
                color: 'var(--text-muted)',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              {activeGroup ? (
                <span>Private Group · {activeGroup.participants.length} members (tap to manage)</span>
              ) : directUser ? (
                <>
                  <span
                    style={{
                      display: 'inline-block',
                      width: '7px',
                      height: '7px',
                      borderRadius: '50%',
                      background: isDirectPeerBlocked ? '#ef4444' : directUser.status === 'online' ? 'var(--status-online, #10b981)' : 'var(--text-muted)'
                    }}
                  />
                  <span>{isDirectPeerBlocked ? 'Blocked' : directUser.status === 'online' ? 'Online' : directUser.status === 'offline' ? 'Offline' : directUser.status}</span>
                </>
              ) : (
                <>
                  <span
                    style={{
                      display: 'inline-block',
                      width: '7px',
                      height: '7px',
                      borderRadius: '50%',
                      background: 'var(--status-online, #10b981)'
                    }}
                  />
                  <span>{onlineCount} {onlineCount === 1 ? 'scholar' : 'scholars'} online</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Right Action Icons: Calling, Channel Info, Call History, Theme Toggle, Profile */}
      <div className="chat-header-right">
        {notificationCenter}
        {directUser && onStartVoiceCall && (
          <button
            type="button"
            onClick={() => onStartVoiceCall(directUser)}
            className="header-action-btn header-btn-voice"
            title={`Start Voice Call with ${directUser.displayName}`}
            aria-label={`Start Voice Call with ${directUser.displayName}`}
            style={{ color: '#10b981' }}
          >
            <Phone size={22} />
          </button>
        )}

        {directUser && onStartVideoCall && (
          <button
            type="button"
            onClick={() => onStartVideoCall(directUser)}
            className="header-action-btn header-btn-video"
            title={`Start Video Call with ${directUser.displayName}`}
            aria-label={`Start Video Call with ${directUser.displayName}`}
            style={{ color: 'var(--accent-primary, #6366f1)' }}
          >
            <Video size={22} />
          </button>
        )}

        {directUser && onToggleBlockUser && (
          <button
            type="button"
            onClick={() => onToggleBlockUser(directUser)}
            className="header-action-btn"
            title={isDirectPeerBlocked ? `Unblock ${directUser.displayName}` : `Block ${directUser.displayName}`}
            aria-label={isDirectPeerBlocked ? `Unblock ${directUser.displayName}` : `Block ${directUser.displayName}`}
            style={{ color: isDirectPeerBlocked ? '#ef4444' : undefined }}
          >
            <Ban size={20} />
          </button>
        )}

        {directUser && onReportUser && (
          <button
            type="button"
            onClick={() => onReportUser(directUser)}
            className="header-action-btn"
            title={`Report ${directUser.displayName}`}
            aria-label={`Report ${directUser.displayName}`}
          >
            <Flag size={20} />
          </button>
        )}

        {currentUser && onOpenCallHistory && (
          <button
            type="button"
            onClick={onOpenCallHistory}
            className="header-action-btn header-btn-history"
            title="Recent Call History"
            aria-label="Recent Call History"
          >
            <Clock size={22} />
          </button>
        )}

        {!directUser && (
          <button
            type="button"
            onClick={onOpenChannelInfo}
            className="header-action-btn header-btn-info"
            title="Channel Info & Members"
            aria-label="Channel Info and Members"
          >
            <Users size={22} />
          </button>
        )}

        {onOpenQuickSwitcher && (
          <button
            type="button"
            onClick={onOpenQuickSwitcher}
            className="header-action-btn"
            title="Quick Jump (Ctrl+K)"
            aria-label="Quick Jump (Ctrl+K)"
          >
            <Search size={20} />
          </button>
        )}

        {onToggleInfoPane && (
          <button
            type="button"
            onClick={onToggleInfoPane}
            className="header-action-btn"
            title="Toggle Conversation Info"
            aria-label="Toggle Conversation Info"
            style={{ color: showInfoPane ? 'var(--accent-primary)' : undefined }}
          >
            <PanelRight size={20} />
          </button>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          className="header-action-btn header-btn-theme"
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
          aria-label={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
        >
          {theme === 'dark' ? <Sun size={22} /> : <Moon size={22} />}
        </button>

        {currentUser && (
          <button
            type="button"
            onClick={onOpenAccountModal}
            className="header-action-btn header-btn-avatar"
            title="Account & Profile Settings"
            aria-label="Account and Profile Settings"
          >
            <Avatar
              src={currentUser.photoURL}
              name={currentUser.displayName}
              status={currentUser.status}
              size="md"
            />
          </button>
        )}
      </div>
    </header>
  );
};
