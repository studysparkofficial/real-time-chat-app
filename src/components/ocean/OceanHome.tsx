import React, { useState } from 'react';
import {
  Compass,
  Hash,
  MessageCircle,
  Phone,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Users
} from 'lucide-react';
import { ChatRoom, ChatUser, DirectConversation, GroupConversation } from '../../types/chat.types';
import { Avatar } from '../common/Avatar';

interface OceanHomeProps {
  currentUser: ChatUser | null;
  onlineCount: number;
  rooms: ChatRoom[];
  directConversations: DirectConversation[];
  groupConversations: GroupConversation[];
  unreadCounts: Record<string, number>;
  unreadDirectConversationIds: Set<string>;
  onSelectRoom: (roomId: string) => void;
  onSelectDirectConversation: (conv: DirectConversation) => void;
  onSelectGroupConversation?: (group: GroupConversation) => void;
  onOpenNewDirectMessage: () => void;
  onOpenCreateChannel: () => void;
  onOpenQuickSwitcher: () => void;
  onOpenControlCentre: () => void;
  onOpenCallHistory?: () => void;
  onOpenAccountModal: () => void;
  onExplore3DReef?: () => void;
}

function getOceanGreeting(): { title: string; subtitle: string } {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) {
    return {
      title: 'Good Morning',
      subtitle: 'Golden sunlight is warming the turquoise shallows.'
    };
  }
  if (hour >= 12 && hour < 17) {
    return {
      title: 'Good Afternoon',
      subtitle: 'The tropical JNU lagoon is alive with currents.'
    };
  }
  if (hour >= 17 && hour < 21) {
    return {
      title: 'Good Evening',
      subtitle: 'Twilight violet settles across the campus reef.'
    };
  }
  return {
    title: 'Deep Night',
    subtitle: 'Bioluminescent jellyfish illuminate the midnight abyss.'
  };
}

const CORAL_ACCENTS = ['#71EDDF', '#B19CFF', '#FF7597', '#38BDF8', '#F59E0B', '#34D399'];

export const OceanHome: React.FC<OceanHomeProps> = ({
  currentUser,
  onlineCount,
  rooms,
  directConversations,
  groupConversations,
  unreadCounts,
  unreadDirectConversationIds,
  onSelectRoom,
  onSelectDirectConversation,
  onSelectGroupConversation,
  onOpenNewDirectMessage,
  onOpenCreateChannel,
  onOpenQuickSwitcher,
  onOpenControlCentre,
  onOpenCallHistory,
  onOpenAccountModal,
  onExplore3DReef
}) => {
  const [segment, setSegment] = useState<'ocean' | 'corals' | 'jellyfish'>('ocean');
  const greeting = getOceanGreeting();
  const firstName = currentUser?.displayName?.split(' ')[0] || 'Scholar';

  return (
    <div className="ocean-home-scroll">
      <div className="ocean-home-inner">
        {/* Top Floating Header */}
        <div className="ocean-home-topbar">
          <div>
            <div className="ocean-status-pill">
              <span className="ocean-live-dot" />
              <span>{onlineCount} {onlineCount === 1 ? 'scholar' : 'scholars'} beneath the surface</span>
            </div>
            <h1 className="ocean-home-greeting">
              {greeting.title}, {firstName}
            </h1>
            <p className="ocean-home-sub">{greeting.subtitle}</p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={onOpenQuickSwitcher}
              className="ocean-circle-btn"
              title="Explore & Search (Ctrl+K)"
              aria-label="Explore and Search"
            >
              <Search size={18} />
            </button>
            <button
              type="button"
              onClick={onOpenControlCentre}
              className="ocean-circle-btn"
              title="Control Centre (Modes & Audio)"
              aria-label="Open Control Centre"
            >
              <SlidersHorizontal size={18} />
            </button>
            {currentUser && (
              <button
                type="button"
                onClick={onOpenAccountModal}
                className="ocean-circle-btn"
                title="Personal Reef (Profile)"
                aria-label="Open Personal Reef"
                style={{ padding: 0, overflow: 'hidden' }}
              >
                <Avatar src={currentUser.photoURL} name={currentUser.displayName} status={currentUser.status} size="sm" />
              </button>
            )}
          </div>
        </div>

        {/* Floating Pearls (Quick-access active peers & new DM) */}
        <section aria-label="Floating Pearls">
          <div className="ocean-pearls-row">
            <button
              type="button"
              onClick={onOpenNewDirectMessage}
              className="ocean-pearl-item"
              aria-label="New direct message"
            >
              <span className="ocean-pearl-ring add">
                <Plus size={20} />
              </span>
              <span className="ocean-pearl-label">New Pearl</span>
            </button>

            {directConversations.slice(0, 12).map((conv) => {
              const hasUnread = unreadDirectConversationIds.has(conv.id);
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => onSelectDirectConversation(conv)}
                  className="ocean-pearl-item"
                >
                  <span className={`ocean-pearl-ring ${hasUnread ? 'unread' : ''}`}>
                    <Avatar src={conv.peer.photoURL} name={conv.peer.displayName} status={conv.peer.status} size="md" />
                  </span>
                  <span className="ocean-pearl-label">{conv.peer.displayName.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Segmented Glass Pill Tabs (Matching reference image) */}
        <div className="ocean-segmented-tabs" role="tablist" aria-label="Ocean destinations">
          <button
            type="button"
            role="tab"
            aria-selected={segment === 'ocean'}
            className={`ocean-segment-btn ${segment === 'ocean' ? 'active' : ''}`}
            onClick={() => setSegment('ocean')}
          >
            The Ocean
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={segment === 'corals'}
            className={`ocean-segment-btn ${segment === 'corals' ? 'active' : ''}`}
            onClick={() => setSegment('corals')}
          >
            Coral Communities
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={segment === 'jellyfish'}
            className={`ocean-segment-btn ${segment === 'jellyfish' ? 'active' : ''}`}
            onClick={() => setSegment('jellyfish')}
          >
            Jellyfish Garden
          </button>
        </div>

        {/* Segment Content */}
        {segment === 'ocean' && (
          <div className="ocean-cards-grid">
            {/* Quick Destinations */}
            <div className="ocean-glass-card">
              <div className="ocean-card-header">
                <span className="ocean-card-title">
                  <Compass size={16} style={{ color: '#71EDDF' }} />
                  Dive Into JNU
                </span>
                <button type="button" onClick={onOpenQuickSwitcher} className="ocean-pill-action">
                  Explore
                </button>
              </div>
              <div className="ocean-quick-tiles">
                <button type="button" onClick={() => rooms[0] && onSelectRoom(rooms[0].id)} className="ocean-mini-tile">
                  <Hash size={18} style={{ color: '#71EDDF' }} />
                  <span>Coral Communities</span>
                </button>
                <button type="button" onClick={onOpenNewDirectMessage} className="ocean-mini-tile">
                  <MessageCircle size={18} style={{ color: '#B19CFF' }} />
                  <span>Jellyfish Garden</span>
                </button>
                {onOpenCallHistory && (
                  <button type="button" onClick={onOpenCallHistory} className="ocean-mini-tile">
                    <Phone size={18} style={{ color: '#FF7597' }} />
                    <span>Whale Sanctuary</span>
                  </button>
                )}
                <button type="button" onClick={onOpenControlCentre} className="ocean-mini-tile">
                  <Sparkles size={18} style={{ color: '#71EDDF' }} />
                  <span>Control Centre</span>
                </button>
                {onExplore3DReef && (
                  <button
                    type="button"
                    onClick={onExplore3DReef}
                    className="ocean-mini-tile"
                    style={{ gridColumn: '1 / -1', borderColor: 'rgba(113, 237, 223, 0.35)', background: 'rgba(113, 237, 223, 0.12)' }}
                  >
                    <Compass size={18} style={{ color: '#71EDDF' }} />
                    <span>Explore 3D Interactive Reef (WebGL)</span>
                  </button>
                )}
              </div>
            </div>

            {/* Active Coral Communities Preview */}
            <div className="ocean-glass-card">
              <div className="ocean-card-header">
                <span className="ocean-card-title">
                  <Users size={16} style={{ color: '#B19CFF' }} />
                  Coral Communities
                </span>
                <button type="button" onClick={onOpenCreateChannel} className="ocean-pill-action">
                  + New Reef
                </button>
              </div>
              <div className="ocean-list-stack">
                {rooms.slice(0, 5).map((room, idx) => {
                  const accent = CORAL_ACCENTS[idx % CORAL_ACCENTS.length];
                  const unread = unreadCounts[room.id] || 0;
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => onSelectRoom(room.id)}
                      className="ocean-list-row"
                    >
                      <span className="ocean-coral-badge" style={{ borderColor: accent, color: accent }}>
                        {room.icon && room.icon !== '#' ? room.icon : '#'}
                      </span>
                      <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                        <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {room.name}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          JNU Coral Community
                        </div>
                      </div>
                      {unread > 0 && <span className="ocean-unread-glow">{unread}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {segment === 'corals' && (
          <div className="ocean-cards-grid">
            <div className="ocean-glass-card" style={{ gridColumn: '1 / -1' }}>
              <div className="ocean-card-header">
                <span className="ocean-card-title">All Coral Communities &amp; Secret Caves</span>
                <button type="button" onClick={onOpenCreateChannel} className="ocean-pill-action">
                  + Create
                </button>
              </div>
              <div className="ocean-list-stack">
                {rooms.map((room, idx) => {
                  const accent = CORAL_ACCENTS[idx % CORAL_ACCENTS.length];
                  const unread = unreadCounts[room.id] || 0;
                  return (
                    <button key={room.id} type="button" onClick={() => onSelectRoom(room.id)} className="ocean-list-row">
                      <span className="ocean-coral-badge" style={{ borderColor: accent, color: accent }}>
                        {room.icon && room.icon !== '#' ? room.icon : '#'}
                      </span>
                      <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                        <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>{room.name}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>JNU Campus Community</div>
                      </div>
                      {unread > 0 && <span className="ocean-unread-glow">{unread}</span>}
                    </button>
                  );
                })}
                {groupConversations.map((group) => (
                  <button
                    key={group.id}
                    type="button"
                    onClick={() => onSelectGroupConversation?.(group)}
                    className="ocean-list-row"
                  >
                    <span className="ocean-coral-badge" style={{ borderColor: '#B19CFF', color: '#B19CFF' }}>
                      {group.icon || '🐚'}
                    </span>
                    <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                      <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>{group.name}</div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Secret Cave · {group.participants.length} members</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {segment === 'jellyfish' && (
          <div className="ocean-cards-grid">
            <div className="ocean-glass-card" style={{ gridColumn: '1 / -1' }}>
              <div className="ocean-card-header">
                <span className="ocean-card-title">Jellyfish Garden (Personal Messages)</span>
                <button type="button" onClick={onOpenNewDirectMessage} className="ocean-pill-action">
                  + New Message
                </button>
              </div>
              {directConversations.length === 0 ? (
                <div style={{ padding: '20px 8px', textAlign: 'center', fontSize: '13.5px', color: 'var(--text-secondary)' }}>
                  Your Jellyfish Garden is quiet. Tap <strong>+ New Message</strong> to connect with a JNU scholar.
                </div>
              ) : (
                <div className="ocean-list-stack">
                  {directConversations.map((conv) => {
                    const hasUnread = unreadDirectConversationIds.has(conv.id);
                    return (
                      <button
                        key={conv.id}
                        type="button"
                        onClick={() => onSelectDirectConversation(conv)}
                        className="ocean-list-row"
                      >
                        <Avatar src={conv.peer.photoURL} name={conv.peer.displayName} status={conv.peer.status} size="sm" />
                        <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                          <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>{conv.peer.displayName}</div>
                          <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                            {conv.peer.status === 'online' ? 'Online in the ocean' : 'Tap to open conversation'}
                          </div>
                        </div>
                        {hasUnread && <span className="ocean-unread-glow">New</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
