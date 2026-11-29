import React, { useState, useEffect } from 'react';
import { X, ShieldCheck, UserPlus, UserMinus, LogOut, Users, Edit3, Check } from 'lucide-react';
import { collection, db, getDocs, limit, orderBy, query } from '../../services/firebase';
import { ChatUser, GroupConversation } from '../../types/chat.types';
import { Avatar } from '../common/Avatar';
import { Button } from '../common/Button';

interface GroupInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  group: GroupConversation | null;
  currentUser: ChatUser | null;
  onlineMembers: ChatUser[];
  onAddMembers: (groupId: string, members: ChatUser[]) => Promise<void>;
  onRemoveMember: (groupId: string, targetUid: string) => Promise<void>;
  onToggleAdmin: (groupId: string, targetUid: string, makeAdmin: boolean) => Promise<void>;
  onUpdateGroupInfo: (groupId: string, updates: { name?: string; icon?: string; topic?: string }) => Promise<void>;
  onLeaveGroup: (groupId: string) => Promise<void>;
  onShowToast: (text: string) => void;
}

const GROUP_ICONS = ['👥', '🎓', '📚', '💻', '🏠', '🔥', '🚀', '☕', '🎯', '🛡️'];

export const GroupInfoModal: React.FC<GroupInfoModalProps> = ({
  isOpen,
  onClose,
  group,
  currentUser,
  onlineMembers,
  onAddMembers,
  onRemoveMember,
  onToggleAdmin,
  onUpdateGroupInfo,
  onLeaveGroup,
  onShowToast
}) => {
  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [iconInput, setIconInput] = useState('👥');
  const [topicInput, setTopicInput] = useState('');
  const [showAddPicker, setShowAddPicker] = useState(false);
  const [directoryUsers, setDirectoryUsers] = useState<ChatUser[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (group) {
      setNameInput(group.name);
      setIconInput(group.icon || '👥');
      setTopicInput(group.topic || '');
    }
  }, [group?.id, group?.name, group?.icon, group?.topic]);

  useEffect(() => {
    if (!isOpen || !showAddPicker) return;
    let cancelled = false;
    void getDocs(query(collection(db, 'user_profiles'), orderBy('displayNameLower'), limit(30)))
      .then((snap) => {
        if (cancelled) return;
        const users: ChatUser[] = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data() as Partial<ChatUser>;
          if (!data.isAnonymous) {
            users.push({
              uid: docSnap.id,
              displayName: data.displayName || 'Scholar',
              photoURL: data.photoURL || '👤',
              status: data.status || 'offline'
            });
          }
        });
        setDirectoryUsers(users);
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [isOpen, showAddPicker]);

  if (!isOpen || !group || !currentUser) return null;

  const isAdmin = group.admins.includes(currentUser.uid);

  const handleSaveDetails = async () => {
    if (!nameInput.trim()) return;
    setBusy(true);
    try {
      await onUpdateGroupInfo(group.id, {
        name: nameInput.trim(),
        icon: iconInput,
        topic: topicInput.trim()
      });
      setEditing(false);
      onShowToast('Group updated');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Failed to update group');
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    setBusy(true);
    try {
      await onLeaveGroup(group.id);
      onShowToast(`Left "${group.name}"`);
      onClose();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Could not leave group');
    } finally {
      setBusy(false);
    }
  };

  const addableMap = new Map<string, ChatUser>();
  [...onlineMembers, ...directoryUsers].forEach((u) => {
    if (!group.participants.includes(u.uid) && !u.isAnonymous) {
      addableMap.set(u.uid, u);
    }
  });
  const addableUsers = Array.from(addableMap.values());

  return (
    <div className="modal-overlay as-sheet" onClick={onClose}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '500px', maxHeight: '88vh', display: 'flex', flexDirection: 'column', gap: '14px' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '28px' }}>{group.icon || '👥'}</span>
            <div>
              <h3 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                {group.name}
              </h3>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                Private Group · {group.participants.length} members
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {isAdmin && !editing && (
              <button
                type="button"
                onClick={() => setEditing(true)}
                title="Edit Group"
                style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', borderRadius: '10px', color: 'var(--text-primary)', padding: '8px', cursor: 'pointer' }}
              >
                <Edit3 size={16} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '6px' }}
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {editing && isAdmin ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '12px', borderRadius: '12px', background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)' }}>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {GROUP_ICONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setIconInput(emoji)}
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    border: iconInput === emoji ? '2px solid var(--accent-primary)' : '1px solid var(--border-color)',
                    background: 'var(--bg-secondary)',
                    cursor: 'pointer'
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              maxLength={60}
              placeholder="Group name"
              style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
            />
            <input
              type="text"
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              maxLength={160}
              placeholder="Group description"
              style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
            />
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <Button type="button" variant="secondary" onClick={() => setEditing(false)}>Cancel</Button>
              <Button type="button" onClick={() => void handleSaveDetails()} disabled={busy}>
                <Check size={15} /> Save
              </Button>
            </div>
          </div>
        ) : (
          group.topic && (
            <div style={{ fontSize: '13px', color: 'var(--text-secondary)', padding: '10px 12px', borderRadius: '10px', background: 'var(--bg-tertiary)' }}>
              {group.topic}
            </div>
          )
        )}

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 700, color: 'var(--text-secondary)' }}>
            <Users size={15} />
            <span>Members ({group.participants.length})</span>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowAddPicker((prev) => !prev)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 10px',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-tertiary)',
                color: 'var(--accent-primary)',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <UserPlus size={14} />
              <span>{showAddPicker ? 'Done' : 'Add Member'}</span>
            </button>
          )}
        </div>

        {showAddPicker && isAdmin && (
          <div style={{ maxHeight: '150px', overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {addableUsers.length === 0 ? (
              <div style={{ padding: '10px', textAlign: 'center', fontSize: '12.5px', color: 'var(--text-muted)' }}>
                No additional users available to add.
              </div>
            ) : (
              addableUsers.map((user) => (
                <button
                  key={user.uid}
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    void onAddMembers(group.id, [user])
                      .then(() => onShowToast(`Added ${user.displayName}`))
                      .catch((err) => onShowToast(err instanceof Error ? err.message : 'Failed to add member'));
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '6px 8px',
                    borderRadius: '8px',
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                    textAlign: 'left'
                  }}
                >
                  <Avatar src={user.photoURL} name={user.displayName} status={user.status} size="sm" />
                  <span style={{ flex: 1, fontSize: '13.5px', fontWeight: 600 }}>{user.displayName}</span>
                  <span style={{ fontSize: '12px', color: 'var(--accent-primary)', fontWeight: 700 }}>+ Add</span>
                </button>
              ))
            )}
          </div>
        )}

        <div style={{ overflowY: 'auto', maxHeight: '240px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {group.participants.map((uid) => {
            const info = group.participantInfo[uid];
            const memberName = info?.displayName || 'Member';
            const memberIsAdmin = group.admins.includes(uid);
            const isSelf = uid === currentUser.uid;
            return (
              <div
                key={uid}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '8px 10px',
                  borderRadius: '10px',
                  background: 'var(--bg-tertiary)'
                }}
              >
                <Avatar src={info?.photoURL} name={memberName} size="sm" />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '14px', fontWeight: 650, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {memberName} {isSelf ? '(You)' : ''}
                  </div>
                  {memberIsAdmin && (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', fontWeight: 700, color: 'var(--accent-primary)' }}>
                      <ShieldCheck size={12} /> Admin
                    </div>
                  )}
                </div>

                {isAdmin && !isSelf && (
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        void onToggleAdmin(group.id, uid, !memberIsAdmin)
                          .then(() => onShowToast(memberIsAdmin ? `Removed admin from ${memberName}` : `Made ${memberName} an admin`))
                          .catch((err) => onShowToast(err instanceof Error ? err.message : 'Action failed'));
                      }}
                      title={memberIsAdmin ? 'Dismiss as Admin' : 'Make Admin'}
                      style={{
                        padding: '5px 8px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-secondary)',
                        color: 'var(--text-secondary)',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      {memberIsAdmin ? 'Demote' : 'Make Admin'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        void onRemoveMember(group.id, uid)
                          .then(() => onShowToast(`Removed ${memberName}`))
                          .catch((err) => onShowToast(err instanceof Error ? err.message : 'Failed to remove'));
                      }}
                      title={`Remove ${memberName}`}
                      style={{
                        padding: '5px 8px',
                        borderRadius: '8px',
                        border: 'none',
                        background: 'rgba(239, 68, 68, 0.14)',
                        color: '#ef4444',
                        cursor: 'pointer',
                        display: 'grid',
                        placeItems: 'center'
                      }}
                    >
                      <UserMinus size={14} />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '6px', borderTop: '1px solid var(--border-color)' }}>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleLeave()}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 14px',
              borderRadius: '10px',
              border: 'none',
              background: 'rgba(239, 68, 68, 0.14)',
              color: '#ef4444',
              fontSize: '13.5px',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <LogOut size={16} />
            <span>Leave Group</span>
          </button>
          <Button type="button" variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
};
