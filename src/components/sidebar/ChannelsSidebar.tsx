import React, { useState } from 'react';
import {
  Archive,
  Bell,
  BellOff,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  MessageSquare,
  MessageSquarePlus,
  MoreVertical,
  Phone,
  Pin,
  PinOff,
  Plus,
  Search,
  User,
  UserPlus,
  Users,
  X
} from 'lucide-react';
import { ChatRequest, ChatRoom, ChatUser, DirectConversation, GroupConversation } from '../../types/chat.types';
import { Avatar } from '../common/Avatar';
import { ChannelItem } from './ChannelItem';
import { UserProfileBar } from './UserProfileBar';

interface ChannelsSidebarProps {
  rooms: ChatRoom[];
  activeRoomId: string;
  onSelectRoom: (roomId: string) => void;
  currentUser: ChatUser | null;
  unreadCounts: Record<string, number>;
  directConversations: DirectConversation[];
  groupConversations?: GroupConversation[];
  activeDirectConversationId: string | null;
  unreadDirectConversationIds: Set<string>;
  onSelectDirectConversation: (conversation: DirectConversation) => void;
  onSelectGroupConversation?: (group: GroupConversation) => void;
  onOpenNewDirectMessage: () => void;
  onOpenCreateGroup?: () => void;
  onOpenCreateChannel: () => void;
  onOpenAccountModal: () => void;
  onOpenAuthModal: () => void;
  pinnedRoomIds?: Set<string>;
  archivedRoomIds?: Set<string>;
  mutedRoomIds?: Set<string>;
  onTogglePinChat?: (roomId: string) => void;
  onToggleArchiveChat?: (roomId: string) => void;
  onToggleMuteChat?: (roomId: string) => void;
  incomingChatRequests?: ChatRequest[];
  onAcceptChatRequest?: (req: ChatRequest) => void;
  onDeclineChatRequest?: (req: ChatRequest) => void;
  isOpenMobile: boolean;
  isDesktopOpen: boolean;
  onCloseSidebar: () => void;
  activeNavTab?: 'chats' | 'channels';
  onChangeNavTab?: (tab: 'chats' | 'channels') => void;
  onOpenCallHistory?: () => void;
  onOpenOceanHome?: () => void;
}

export const ChannelsSidebar: React.FC<ChannelsSidebarProps> = ({
  rooms,
  activeRoomId,
  onSelectRoom,
  currentUser,
  unreadCounts,
  directConversations,
  groupConversations = [],
  activeDirectConversationId,
  unreadDirectConversationIds,
  onSelectDirectConversation,
  onSelectGroupConversation,
  onOpenNewDirectMessage,
  onOpenCreateGroup,
  onOpenCreateChannel,
  onOpenAccountModal,
  onOpenAuthModal,
  pinnedRoomIds = new Set<string>(),
  archivedRoomIds = new Set<string>(),
  mutedRoomIds = new Set<string>(),
  onTogglePinChat,
  onToggleArchiveChat,
  onToggleMuteChat,
  incomingChatRequests = [],
  onAcceptChatRequest,
  onDeclineChatRequest,
  isOpenMobile,
  isDesktopOpen,
  onCloseSidebar,
  activeNavTab = 'chats',
  onChangeNavTab,
  onOpenCallHistory,
  onOpenOceanHome
}) => {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'unread' | 'channels' | 'groups'>('all');

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const effectiveFilter = activeNavTab === 'channels' && activeFilter === 'all' ? 'channels' : activeFilter;

  const filteredRooms = rooms.filter((r) => {
    if (effectiveFilter === 'groups') return false;
    if (effectiveFilter === 'unread' && (unreadCounts[r.id] || 0) === 0) return false;
    if (normalizedQuery && !r.name.toLowerCase().includes(normalizedQuery)) return false;
    return true;
  });

  const filteredGroups = groupConversations.filter((g) => {
    if (archivedRoomIds.has(g.id)) return false;
    if (effectiveFilter === 'channels') return false;
    if (effectiveFilter === 'unread' && !unreadDirectConversationIds.has(g.id)) return false;
    if (normalizedQuery && !g.name.toLowerCase().includes(normalizedQuery)) return false;
    return true;
  });

  const filteredDirects = directConversations.filter((c) => {
    if (archivedRoomIds.has(c.id)) return false;
    if (effectiveFilter === 'channels' || effectiveFilter === 'groups') return false;
    if (effectiveFilter === 'unread' && !unreadDirectConversationIds.has(c.id)) return false;
    if (normalizedQuery && !c.peer.displayName.toLowerCase().includes(normalizedQuery)) return false;
    return true;
  });
  const handleSelect = (roomId: string) => {
    onSelectRoom(roomId);
    if (isOpenMobile) {
      onCloseSidebar();
    }
  };

  const handleSelectDirectConversation = (conversation: DirectConversation) => {
    setOpenMenuId(null);
    onSelectDirectConversation(conversation);
    if (isOpenMobile) onCloseSidebar();
  };

  const handleSelectGroup = (group: GroupConversation) => {
    setOpenMenuId(null);
    onSelectGroupConversation?.(group);
    if (isOpenMobile) onCloseSidebar();
  };

  const handleOpenCreateGroup = () => {
    if (isOpenMobile) onCloseSidebar();
    onOpenCreateGroup?.();
  };

  const handleOpenCreateChannel = () => {
    if (isOpenMobile) onCloseSidebar();
    onOpenCreateChannel();
  };

  const handleOpenNewDM = () => {
    if (isOpenMobile) onCloseSidebar();
    onOpenNewDirectMessage();
  };

  const handleOpenAccount = () => {
    if (isOpenMobile) onCloseSidebar();
    onOpenAccountModal();
  };

  const handleOpenAuth = () => {
    if (isOpenMobile) onCloseSidebar();
    onOpenAuthModal();
  };

  return (
    <aside
      className={`sidebar-container ${isOpenMobile ? 'open' : ''} ${
        !isDesktopOpen ? 'desktop-closed' : ''
      }`}
    >
      {/* Brand Header with JNU Seal */}
      <div
        style={{
          height: 'var(--header-height)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 16px',
          borderBottom: '1px solid var(--border-color)',
          background: 'var(--bg-secondary)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <img
            src="/jnu-logo.png"
            alt="JNU Seal"
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '50%',
              objectFit: 'cover',
              border: '2px solid var(--accent-gold, #f59e0b)',
              boxShadow: 'var(--shadow-sm)'
            }}
          />
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <span className="jnuverse-logo-title">
                JNUverse
              </span>
              <span
                style={{
                  display: 'inline-block',
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: '#10b981',
                  boxShadow: '0 0 8px #10b981'
                }}
              />
            </div>
            <div className="jnuverse-logo-sub">
              JNU CAMPUS HUB
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {/* New Channel Button */}
          <button
            type="button"
            onClick={handleOpenCreateChannel}
            title="Create JNU Channel"
            aria-label="Create JNU Channel"
            style={{
              minWidth: '44px',
              minHeight: '44px',
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              background: 'var(--bg-card-hover)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-primary)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.15s ease'
            }}
          >
            <Plus size={22} />
          </button>

          {/* Dedicated Close Button (X) to close sidebar on all screen sizes */}
          <button
            type="button"
            onClick={onCloseSidebar}
            title="Close Channels Menu"
            aria-label="Close Channels Menu"
            style={{
              minWidth: '44px',
              minHeight: '44px',
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              background: 'var(--bg-card-hover)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.15s ease'
            }}
          >
            <X size={22} />
          </button>
        </div>
      </div>

      {/* Material You Pill Search & Filter Chips */}
      <div className="sidebar-search-wrap">
        <div className="sidebar-search-pill">
          <Search size={15} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search chats & channels…"
            aria-label="Search chats and channels"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              style={{ border: 'none', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', padding: 0 }}
            >
              <X size={14} />
            </button>
          )}
        </div>
        <div className="sidebar-filter-chips" role="tablist" aria-label="Filter conversations">
          {(['all', 'unread', 'channels', 'groups'] as const).map((chip) => (
            <button
              key={chip}
              type="button"
              role="tab"
              aria-selected={effectiveFilter === chip}
              className={`filter-chip ${effectiveFilter === chip ? 'active' : ''}`}
              onClick={() => {
                setActiveFilter(chip);
                if (chip === 'channels' && onChangeNavTab) onChangeNavTab('channels');
                if (chip === 'all' && onChangeNavTab) onChangeNavTab('chats');
              }}
            >
              {chip === 'all' ? 'All' : chip === 'unread' ? 'Unread' : chip === 'channels' ? 'Channels' : 'Groups'}
            </button>
          ))}
        </div>
      </div>

      {/* Channels Section */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '12px 10px',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px'
        }}
      >
        <div
          style={{
            fontSize: '12px',
            fontWeight: 700,
            color: 'var(--text-muted)',
            textTransform: 'uppercase',
            letterSpacing: '0.6px',
            padding: '6px 12px 8px 12px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <MessageSquare size={15} />
          <span>CORAL COMMUNITIES</span>
        </div>

        {filteredRooms.map((room) => (
          <ChannelItem
            key={room.id}
            room={room}
            isActive={room.id === activeRoomId}
            unreadCount={unreadCounts[room.id] || 0}
            onSelect={handleSelect}
          />
        ))}

        {currentUser && !currentUser.isAnonymous && (
          <section style={{ marginTop: '12px' }} aria-label="Private groups">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '4px 8px 8px 12px',
                color: 'var(--text-muted)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', fontWeight: 700, letterSpacing: '0.6px' }}>
                <Users size={15} />
                <span>SECRET CAVES</span>
              </div>
              {onOpenCreateGroup && (
                <button
                  type="button"
                  onClick={handleOpenCreateGroup}
                  aria-label="New private group"
                  title="New private group"
                  style={{
                    display: 'grid',
                    placeItems: 'center',
                    minWidth: '36px',
                    minHeight: '36px',
                    width: '36px',
                    height: '36px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-card-hover)',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer'
                  }}
                >
                  <Plus size={18} />
                </button>
              )}
            </div>

            {filteredGroups.length === 0 ? (
              onOpenCreateGroup && !normalizedQuery && effectiveFilter !== 'channels' && (
                <button
                  type="button"
                  onClick={handleOpenCreateGroup}
                  style={{ width: '100%', minHeight: '40px', padding: '8px 14px', border: 0, borderRadius: '12px', background: 'transparent', color: 'var(--text-muted)', fontSize: '13px', textAlign: 'left', cursor: 'pointer' }}
                >
                  + Create an invite-only group
                </button>
              )
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {[...filteredGroups]
                  .sort((a, b) => Number(pinnedRoomIds.has(b.id)) - Number(pinnedRoomIds.has(a.id)))
                  .map((group) => {
                    const isActive = group.id === activeDirectConversationId;
                    const isUnread = unreadDirectConversationIds.has(group.id);
                    const isPinned = pinnedRoomIds.has(group.id);
                    const isMuted = mutedRoomIds.has(group.id);
                    const preview = group.lastMessage
                      ? `${group.lastSenderUid === currentUser.uid ? 'You: ' : ''}${group.lastMessage}`
                      : `${group.participants.length} members`;
                    return (
                      <div key={group.id} style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                        <button
                          type="button"
                          onClick={() => handleSelectGroup(group)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px',
                            width: '100%',
                            minHeight: '54px',
                            padding: '8px 36px 8px 12px',
                            borderRadius: '12px',
                            border: isActive ? '1px solid rgba(59, 130, 246, 0.4)' : '1px solid transparent',
                            background: isActive ? 'var(--bg-card-hover)' : 'transparent',
                            color: 'var(--text-primary)',
                            textAlign: 'left',
                            cursor: 'pointer'
                          }}
                        >
                          <span style={{ width: '34px', height: '34px', borderRadius: '10px', background: 'var(--bg-tertiary)', display: 'grid', placeItems: 'center', fontSize: '18px', flexShrink: 0 }}>
                            {group.icon || '👥'}
                          </span>
                          <span style={{ flex: 1, minWidth: 0 }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '14.5px', fontWeight: isUnread ? 800 : 650 }}>
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{group.name}</span>
                              {isPinned && <Pin size={12} color="var(--accent-primary)" />}
                              {isMuted && <BellOff size={12} color="var(--text-muted)" />}
                            </span>
                            <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: '2px', color: isUnread ? 'var(--text-secondary)' : 'var(--text-muted)', fontSize: '12.5px' }}>
                              {preview}
                            </span>
                          </span>
                          {isUnread && <span aria-label="Unread message" style={{ width: '9px', height: '9px', flexShrink: 0, borderRadius: '50%', background: 'var(--accent-primary, #2563eb)' }} />}
                        </button>
                        {(onTogglePinChat || onToggleArchiveChat || onToggleMuteChat) && (
                          <button
                            type="button"
                            aria-label={`Options for ${group.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuId((prev) => (prev === group.id ? null : group.id));
                            }}
                            style={{ position: 'absolute', right: '6px', background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '6px', borderRadius: '8px' }}
                          >
                            <MoreVertical size={15} />
                          </button>
                        )}
                        {openMenuId === group.id && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            style={{ position: 'absolute', right: '8px', top: '46px', zIndex: 50, minWidth: '150px', borderRadius: '12px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', boxShadow: '0 10px 25px rgba(0,0,0,0.35)', padding: '4px', display: 'flex', flexDirection: 'column' }}
                          >
                            {onTogglePinChat && (
                              <button type="button" onClick={() => { onTogglePinChat(group.id); setOpenMenuId(null); }} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 10px', border: 'none', background: 'transparent', color: 'var(--text-primary)', fontSize: '13px', cursor: 'pointer', borderRadius: '8px', textAlign: 'left' }}>
                                {isPinned ? <PinOff size={14} /> : <Pin size={14} />} {isPinned ? 'Unpin' : 'Pin chat'}
                              </button>
                            )}
                            {onToggleMuteChat && (
                              <button type="button" onClick={() => { onToggleMuteChat(group.id); setOpenMenuId(null); }} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 10px', border: 'none', background: 'transparent', color: 'var(--text-primary)', fontSize: '13px', cursor: 'pointer', borderRadius: '8px', textAlign: 'left' }}>
                                {isMuted ? <Bell size={14} /> : <BellOff size={14} />} {isMuted ? 'Unmute' : 'Mute'}
                              </button>
                            )}
                            {onToggleArchiveChat && (
                              <button type="button" onClick={() => { onToggleArchiveChat(group.id); setOpenMenuId(null); }} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 10px', border: 'none', background: 'transparent', color: 'var(--text-primary)', fontSize: '13px', cursor: 'pointer', borderRadius: '8px', textAlign: 'left' }}>
                                <Archive size={14} /> Archive
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </section>
        )}

        {currentUser && !currentUser.isAnonymous && incomingChatRequests.length > 0 && (
          <section style={{ marginTop: '12px' }} aria-label="Chat requests">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '4px 12px 8px 12px',
                color: '#f59e0b',
                fontSize: '12px',
                fontWeight: 800,
                letterSpacing: '0.6px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <UserPlus size={15} />
                <span>CHAT REQUESTS ({incomingChatRequests.length})</span>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {incomingChatRequests.map((req) => (
                <div
                  key={req.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 10px',
                    borderRadius: '12px',
                    background: 'rgba(245, 158, 11, 0.08)',
                    border: '1px solid rgba(245, 158, 11, 0.25)'
                  }}
                >
                  <Avatar src={req.fromUser.photoURL} name={req.fromUser.displayName} size="sm" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {req.fromUser.displayName}
                    </div>
                    <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                      Wants to chat with you
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    {onAcceptChatRequest && (
                      <button
                        type="button"
                        onClick={() => onAcceptChatRequest(req)}
                        title="Accept request"
                        aria-label={`Accept chat request from ${req.fromUser.displayName}`}
                        style={{ width: '30px', height: '30px', borderRadius: '8px', border: 'none', background: '#10b981', color: '#ffffff', display: 'grid', placeItems: 'center', cursor: 'pointer' }}
                      >
                        <Check size={15} />
                      </button>
                    )}
                    {onDeclineChatRequest && (
                      <button
                        type="button"
                        onClick={() => onDeclineChatRequest(req)}
                        title="Decline request"
                        aria-label={`Decline chat request from ${req.fromUser.displayName}`}
                        style={{ width: '30px', height: '30px', borderRadius: '8px', border: 'none', background: 'rgba(239, 68, 68, 0.16)', color: '#ef4444', display: 'grid', placeItems: 'center', cursor: 'pointer' }}
                      >
                        <X size={15} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {currentUser && (
          <section style={{ marginTop: '12px' }} aria-label="Personal chats">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '4px 8px 8px 12px',
                color: 'var(--text-muted)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', fontWeight: 700, letterSpacing: '0.6px' }}>
                <MessageSquare size={15} />
                <span>JELLYFISH GARDEN</span>
              </div>
              <button
                type="button"
                onClick={handleOpenNewDM}
                aria-label="New direct message"
                title="New direct message"
                style={{
                  display: 'grid',
                  placeItems: 'center',
                  minWidth: '44px',
                  minHeight: '44px',
                  width: '44px',
                  height: '44px',
                  borderRadius: '12px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-card-hover)',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer'
                }}
              >
                <MessageSquarePlus size={20} />
              </button>
            </div>

            {filteredDirects.length === 0 ? (
              !normalizedQuery && effectiveFilter === 'all' && (
                <button
                  type="button"
                  onClick={handleOpenNewDM}
                  style={{ width: '100%', minHeight: '44px', padding: '12px 14px', border: 0, borderRadius: '12px', background: 'transparent', color: 'var(--text-muted)', fontSize: '13.5px', textAlign: 'left', cursor: 'pointer' }}
                >
                  Start a private conversation
                </button>
              )
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {[...filteredDirects]
                  .sort((a, b) => Number(pinnedRoomIds.has(b.id)) - Number(pinnedRoomIds.has(a.id)))
                  .map((conversation) => {
                  const isActive = conversation.id === activeDirectConversationId;
                  const isUnread = unreadDirectConversationIds.has(conversation.id);
                  const isPinned = pinnedRoomIds.has(conversation.id);
                  const isMuted = mutedRoomIds.has(conversation.id);
                  const preview = conversation.lastMessage
                    ? `${conversation.lastSenderUid === currentUser.uid ? 'You: ' : ''}${conversation.lastMessage}`
                    : 'Start chatting';
                  return (
                    <div key={conversation.id} style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                      <button
                        type="button"
                        onClick={() => handleSelectDirectConversation(conversation)}
                        aria-current={isActive ? 'page' : undefined}
                        aria-label={`Chat with ${conversation.peer.displayName}`}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '12px',
                          width: '100%',
                          minHeight: '58px',
                          padding: '10px 36px 10px 12px',
                          borderRadius: '12px',
                          border: isActive ? '1px solid rgba(59, 130, 246, 0.4)' : '1px solid transparent',
                          background: isActive ? 'var(--bg-card-hover)' : 'transparent',
                          color: 'var(--text-primary)',
                          textAlign: 'left',
                          cursor: 'pointer'
                        }}
                      >
                        <Avatar src={conversation.peer.photoURL} name={conversation.peer.displayName} status={conversation.peer.status} size="sm" />
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '15px', fontWeight: isUnread ? 800 : 650 }}>
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{conversation.peer.displayName}</span>
                            {isPinned && <Pin size={12} color="var(--accent-primary)" />}
                            {isMuted && <BellOff size={12} color="var(--text-muted)" />}
                          </span>
                          <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: '3px', color: isUnread ? 'var(--text-secondary)' : 'var(--text-muted)', fontSize: '13px', fontWeight: isUnread ? 650 : 400 }}>
                            {preview}
                          </span>
                        </span>
                        {isUnread && <span aria-label="Unread message" style={{ width: '10px', height: '10px', flexShrink: 0, borderRadius: '50%', background: 'var(--accent-primary, #2563eb)' }} />}
                      </button>
                      {(onTogglePinChat || onToggleArchiveChat || onToggleMuteChat) && (
                        <button
                          type="button"
                          aria-label={`Options for ${conversation.peer.displayName}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuId((prev) => (prev === conversation.id ? null : conversation.id));
                          }}
                          style={{ position: 'absolute', right: '6px', background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '6px', borderRadius: '8px' }}
                        >
                          <MoreVertical size={15} />
                        </button>
                      )}
                      {openMenuId === conversation.id && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          style={{ position: 'absolute', right: '8px', top: '48px', zIndex: 50, minWidth: '150px', borderRadius: '12px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', boxShadow: '0 10px 25px rgba(0,0,0,0.35)', padding: '4px', display: 'flex', flexDirection: 'column' }}
                        >
                          {onTogglePinChat && (
                            <button type="button" onClick={() => { onTogglePinChat(conversation.id); setOpenMenuId(null); }} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 10px', border: 'none', background: 'transparent', color: 'var(--text-primary)', fontSize: '13px', cursor: 'pointer', borderRadius: '8px', textAlign: 'left' }}>
                              {isPinned ? <PinOff size={14} /> : <Pin size={14} />} {isPinned ? 'Unpin' : 'Pin chat'}
                            </button>
                          )}
                          {onToggleMuteChat && (
                            <button type="button" onClick={() => { onToggleMuteChat(conversation.id); setOpenMenuId(null); }} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 10px', border: 'none', background: 'transparent', color: 'var(--text-primary)', fontSize: '13px', cursor: 'pointer', borderRadius: '8px', textAlign: 'left' }}>
                              {isMuted ? <Bell size={14} /> : <BellOff size={14} />} {isMuted ? 'Unmute' : 'Mute'}
                            </button>
                          )}
                          {onToggleArchiveChat && (
                            <button type="button" onClick={() => { onToggleArchiveChat(conversation.id); setOpenMenuId(null); }} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 10px', border: 'none', background: 'transparent', color: 'var(--text-primary)', fontSize: '13px', cursor: 'pointer', borderRadius: '8px', textAlign: 'left' }}>
                              <Archive size={14} /> Archive
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Archived Chats Collapsible Section */}
            {archivedRoomIds.size > 0 && (
              <div style={{ marginTop: '10px' }}>
                <button
                  type="button"
                  onClick={() => setShowArchived((prev) => !prev)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '8px 12px',
                    borderRadius: '10px',
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--text-muted)',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {showArchived ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                  <Archive size={14} />
                  <span>Archived ({directConversations.filter((c) => archivedRoomIds.has(c.id)).length + groupConversations.filter((g) => archivedRoomIds.has(g.id)).length})</span>
                </button>
                {showArchived && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', paddingLeft: '8px' }}>
                    {groupConversations.filter((g) => archivedRoomIds.has(g.id)).map((group) => (
                      <div key={group.id} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => handleSelectGroup(group)}
                          style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 10px', borderRadius: '10px', border: 'none', background: group.id === activeDirectConversationId ? 'var(--bg-card-hover)' : 'transparent', color: 'var(--text-secondary)', fontSize: '13.5px', cursor: 'pointer', textAlign: 'left' }}
                        >
                          <span>{group.icon || '👥'}</span>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{group.name}</span>
                        </button>
                        {onToggleArchiveChat && (
                          <button type="button" onClick={() => onToggleArchiveChat(group.id)} style={{ padding: '4px 8px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-muted)', fontSize: '11px', cursor: 'pointer' }}>
                            Unarchive
                          </button>
                        )}
                      </div>
                    ))}
                    {directConversations.filter((c) => archivedRoomIds.has(c.id)).map((conversation) => (
                      <div key={conversation.id} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => handleSelectDirectConversation(conversation)}
                          style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 10px', borderRadius: '10px', border: 'none', background: conversation.id === activeDirectConversationId ? 'var(--bg-card-hover)' : 'transparent', color: 'var(--text-secondary)', fontSize: '13.5px', cursor: 'pointer', textAlign: 'left' }}
                        >
                          <Avatar src={conversation.peer.photoURL} name={conversation.peer.displayName} size="sm" />
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{conversation.peer.displayName}</span>
                        </button>
                        {onToggleArchiveChat && (
                          <button type="button" onClick={() => onToggleArchiveChat(conversation.id)} style={{ padding: '4px 8px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-muted)', fontSize: '11px', cursor: 'pointer' }}>
                            Unarchive
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Bottom User Profile Section */}
      <UserProfileBar
        user={currentUser}
        onOpenAccountModal={handleOpenAccount}
        onOpenAuthModal={handleOpenAuth}
      />

      {/* Android Floating Glass Pill Bottom Navigation */}
      <nav className="mobile-bottom-nav" aria-label="Ocean navigation">
        <button
          type="button"
          className="mobile-bottom-tab"
          onClick={() => {
            if (onOpenOceanHome) onOpenOceanHome();
            if (isOpenMobile) onCloseSidebar();
          }}
        >
          <span className="mobile-bottom-tab-pill">
            <Compass size={18} />
          </span>
          <span>Ocean</span>
        </button>

        <button
          type="button"
          className={`mobile-bottom-tab ${activeNavTab === 'chats' ? 'active' : ''}`}
          onClick={() => {
            setActiveFilter('all');
            if (onChangeNavTab) onChangeNavTab('chats');
          }}
        >
          <span className="mobile-bottom-tab-pill">
            <MessageSquare size={18} />
          </span>
          <span>Garden</span>
        </button>

        <button
          type="button"
          className={`mobile-bottom-tab ${activeNavTab === 'channels' ? 'active' : ''}`}
          onClick={() => {
            setActiveFilter('channels');
            if (onChangeNavTab) onChangeNavTab('channels');
          }}
        >
          <span className="mobile-bottom-tab-pill">
            <Users size={18} />
          </span>
          <span>Corals</span>
        </button>

        <button
          type="button"
          className="mobile-bottom-tab"
          onClick={() => {
            if (onOpenCallHistory) onOpenCallHistory();
          }}
        >
          <span className="mobile-bottom-tab-pill">
            <Phone size={18} />
          </span>
          <span>Calls</span>
        </button>

        <button
          type="button"
          className="mobile-bottom-tab"
          onClick={currentUser && !currentUser.isAnonymous ? handleOpenAccount : handleOpenAuth}
        >
          <span className="mobile-bottom-tab-pill">
            <User size={18} />
          </span>
          <span>Reef</span>
        </button>
      </nav>
    </aside>
  );
};
