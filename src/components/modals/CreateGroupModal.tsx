import React, { useState, useEffect } from 'react';
import { X, Users, Search, Check } from 'lucide-react';
import { collection, db, getDocs, limit, orderBy, query, startAt, endAt } from '../../services/firebase';
import { ChatUser } from '../../types/chat.types';
import { Avatar } from '../common/Avatar';
import { Button } from '../common/Button';

interface CreateGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: ChatUser | null;
  onlineUsers: ChatUser[];
  onCreateGroup: (name: string, icon: string, topic: string, members: ChatUser[]) => Promise<void>;
  onShowToast: (text: string) => void;
}

const GROUP_ICONS = ['👥', '🎓', '📚', '💻', '🏠', '🔥', '🚀', '☕', '🎯', '🛡️'];

export const CreateGroupModal: React.FC<CreateGroupModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onlineUsers,
  onCreateGroup,
  onShowToast
}) => {
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('👥');
  const [topic, setTopic] = useState('');
  const [search, setSearch] = useState('');
  const [directoryUsers, setDirectoryUsers] = useState<ChatUser[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<ChatUser[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen || !currentUser?.uid) return;
    let cancelled = false;
    const normalized = search.trim().toLocaleLowerCase();

    const load = async () => {
      try {
        const profilesRef = collection(db, 'user_profiles');
        const q = normalized
          ? query(
              profilesRef,
              orderBy('displayNameLower'),
              startAt(normalized),
              endAt(`${normalized}\uf8ff`),
              limit(25)
            )
          : query(profilesRef, orderBy('displayNameLower'), limit(25));
        const snap = await getDocs(q);
        if (cancelled) return;
        const users: ChatUser[] = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data() as Partial<ChatUser>;
          if (docSnap.id !== currentUser.uid && !data.isAnonymous) {
            users.push({
              uid: docSnap.id,
              displayName: data.displayName || 'Scholar',
              photoURL: data.photoURL || '👤',
              status: data.status || 'offline',
              bio: data.bio || ''
            });
          }
        });
        setDirectoryUsers(users);
      } catch (err) {
        console.warn('[CreateGroup] Directory search failed:', err);
      }
    };

    void load();
    return () => { cancelled = true; };
  }, [isOpen, currentUser?.uid, search]);

  if (!isOpen || !currentUser) return null;

  const candidatesMap = new Map<string, ChatUser>();
  onlineUsers.forEach((u) => {
    if (u.uid !== currentUser.uid && !u.isAnonymous) candidatesMap.set(u.uid, u);
  });
  directoryUsers.forEach((u) => {
    if (!candidatesMap.has(u.uid)) candidatesMap.set(u.uid, u);
  });
  const normalizedSearch = search.trim().toLocaleLowerCase();
  const candidates = Array.from(candidatesMap.values()).filter((u) =>
    !normalizedSearch || u.displayName.toLocaleLowerCase().includes(normalizedSearch)
  );

  const toggleMember = (user: ChatUser) => {
    setSelectedUsers((prev) =>
      prev.some((u) => u.uid === user.uid)
        ? prev.filter((u) => u.uid !== user.uid)
        : [...prev, user]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a group name.');
      return;
    }
    if (selectedUsers.length === 0) {
      setError('Select at least 1 member to create a private group.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onCreateGroup(name.trim(), icon, topic.trim(), selectedUsers);
      onShowToast(`Private group "${name.trim()}" created!`);
      setName('');
      setTopic('');
      setSearch('');
      setSelectedUsers([]);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create group.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay as-sheet" onClick={onClose}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '500px', maxHeight: '88vh', display: 'flex', flexDirection: 'column' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'rgba(99, 102, 241, 0.14)', color: 'var(--accent-primary)', display: 'grid', placeItems: 'center' }}>
              <Users size={18} />
            </div>
            <div>
              <h3 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                New Private Group
              </h3>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                Invite-only · Admin managed
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '6px' }}
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px', overflowY: 'auto', flex: 1 }}>
          <div>
            <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Group Icon
            </label>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {GROUP_ICONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setIcon(emoji)}
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '10px',
                    border: icon === emoji ? '2px solid var(--accent-primary)' : '1px solid var(--border-color)',
                    background: icon === emoji ? 'rgba(99, 102, 241, 0.14)' : 'var(--bg-tertiary)',
                    fontSize: '18px',
                    cursor: 'pointer'
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Group Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Hostel Wingmates, Project Team..."
              maxLength={60}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-tertiary)',
                color: 'var(--text-primary)',
                fontSize: '14px'
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Description (Optional)
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="What is this group about?"
              maxLength={160}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-tertiary)',
                color: 'var(--text-primary)',
                fontSize: '14px'
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Add Members ({selectedUsers.length} selected)
            </label>
            <div style={{ position: 'relative', marginBottom: '8px' }}>
              <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search people by name..."
                style={{
                  width: '100%',
                  padding: '9px 12px 9px 36px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-tertiary)',
                  color: 'var(--text-primary)',
                  fontSize: '13.5px'
                }}
              />
            </div>

            <div style={{ maxHeight: '190px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '4px', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '6px' }}>
              {candidates.length === 0 ? (
                <div style={{ padding: '14px', textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)' }}>
                  No matching members found.
                </div>
              ) : (
                candidates.map((member) => {
                  const selected = selectedUsers.some((u) => u.uid === member.uid);
                  return (
                    <button
                      key={member.uid}
                      type="button"
                      onClick={() => toggleMember(member)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '8px 10px',
                        borderRadius: '10px',
                        border: 'none',
                        background: selected ? 'rgba(99, 102, 241, 0.14)' : 'transparent',
                        color: 'var(--text-primary)',
                        cursor: 'pointer',
                        textAlign: 'left'
                      }}
                    >
                      <Avatar src={member.photoURL} name={member.displayName} status={member.status} size="sm" />
                      <span style={{ flex: 1, fontSize: '14px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {member.displayName}
                      </span>
                      <span
                        style={{
                          width: '22px',
                          height: '22px',
                          borderRadius: '50%',
                          border: selected ? 'none' : '1.5px solid var(--border-color)',
                          background: selected ? 'var(--accent-primary)' : 'transparent',
                          color: '#ffffff',
                          display: 'grid',
                          placeItems: 'center'
                        }}
                      >
                        {selected && <Check size={14} />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {error && (
            <div style={{ color: '#ef4444', fontSize: '13px', fontWeight: 600 }}>{error}</div>
          )}

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '4px' }}>
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Group'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
