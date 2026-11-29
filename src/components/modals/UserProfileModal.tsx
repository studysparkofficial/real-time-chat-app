import React, { useEffect, useState } from 'react';
import {
  X,
  MessageCircle,
  UserPlus,
  Clock,
  Phone,
  Video,
  Lock,
  Globe,
  Ban,
  Flag
} from 'lucide-react';
import { doc, db, getDoc } from '../../services/firebase';
import { ChatUser } from '../../types/chat.types';
import { Avatar } from '../common/Avatar';
import { Button } from '../common/Button';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetUser: ChatUser | null;
  currentUser: ChatUser | null;
  hasExistingConversation: boolean;
  isRequestPending: boolean;
  isBlocked: boolean;
  onStartDirectChat: (user: ChatUser) => Promise<void>;
  onSendChatRequest: (user: ChatUser) => Promise<void>;
  onStartVoiceCall?: (user: ChatUser) => void;
  onStartVideoCall?: (user: ChatUser) => void;
  onToggleBlock: (user: ChatUser) => Promise<void>;
  onReportUser: (user: ChatUser) => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  isOpen,
  onClose,
  targetUser,
  currentUser,
  hasExistingConversation,
  isRequestPending,
  isBlocked,
  onStartDirectChat,
  onSendChatRequest,
  onStartVoiceCall,
  onStartVideoCall,
  onToggleBlock,
  onReportUser
}) => {
  const [profile, setProfile] = useState<ChatUser | null>(targetUser);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setProfile(targetUser);
    if (!isOpen || !targetUser?.uid || targetUser.isAnonymous) return;

    let cancelled = false;
    void getDoc(doc(db, 'user_profiles', targetUser.uid))
      .then((snap) => {
        if (cancelled || !snap.exists()) return;
        const data = snap.data() as Partial<ChatUser>;
        setProfile((prev) => prev ? {
          ...prev,
          displayName: data.displayName || prev.displayName,
          photoURL: data.photoURL || prev.photoURL,
          bio: typeof data.bio === 'string' && data.bio ? data.bio : prev.bio,
          status: data.status || prev.status,
          isPrivate: Boolean(data.isPrivate)
        } : null);
      })
      .catch(() => undefined);

    return () => { cancelled = true; };
  }, [isOpen, targetUser]);

  if (!isOpen || !profile) return null;

  const isSelf = currentUser?.uid === profile.uid;
  const isPrivate = Boolean(profile.isPrivate);
  const canMessageDirectly = !isPrivate || hasExistingConversation;

  const handlePrimaryAction = async () => {
    setBusy(true);
    try {
      if (canMessageDirectly) {
        await onStartDirectChat(profile);
        onClose();
      } else {
        await onSendChatRequest(profile);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay as-sheet" onClick={onClose}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '420px', display: 'flex', flexDirection: 'column', gap: '16px' }}
      >
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '4px' }}
          >
            <X size={20} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '10px' }}>
          <Avatar src={profile.photoURL} name={profile.displayName} status={profile.status} size="lg" />
          <div>
            <h3 style={{ fontSize: '20px', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
              {profile.displayName}
            </h3>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginTop: '6px', flexWrap: 'wrap' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  padding: '3px 9px',
                  borderRadius: '999px',
                  background: isPrivate ? 'rgba(245, 158, 11, 0.14)' : 'rgba(16, 185, 129, 0.14)',
                  color: isPrivate ? '#f59e0b' : '#10b981'
                }}
              >
                {isPrivate ? <Lock size={12} /> : <Globe size={12} />}
                {isPrivate ? 'Private Profile' : 'Public Profile'}
              </span>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)', textTransform: 'capitalize' }}>
                {profile.status || 'offline'}
              </span>
            </div>
          </div>

          {profile.bio && (
            <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: '2px 0 0', maxWidth: '320px', lineHeight: 1.45 }}>
              {profile.bio}
            </p>
          )}
        </div>

        {!isSelf && !profile.isAnonymous && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '4px' }}>
            {isBlocked ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => void onToggleBlock(profile)}
                style={{ width: '100%' }}
              >
                <Ban size={16} /> Unblock {profile.displayName}
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  disabled={busy || (!canMessageDirectly && isRequestPending)}
                  onClick={() => void handlePrimaryAction()}
                  style={{ width: '100%', minHeight: '44px' }}
                >
                  {canMessageDirectly ? (
                    <>
                      <MessageCircle size={17} />
                      <span>Message</span>
                    </>
                  ) : isRequestPending ? (
                    <>
                      <Clock size={17} />
                      <span>Chat Request Sent (Pending)</span>
                    </>
                  ) : (
                    <>
                      <UserPlus size={17} />
                      <span>Send Chat Request</span>
                    </>
                  )}
                </Button>

                {canMessageDirectly && (onStartVoiceCall || onStartVideoCall) && (
                  <div style={{ display: 'flex', gap: '10px' }}>
                    {onStartVoiceCall && (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          onClose();
                          onStartVoiceCall(profile);
                        }}
                        style={{ flex: 1 }}
                      >
                        <Phone size={16} color="#10b981" /> Voice Call
                      </Button>
                    )}
                    {onStartVideoCall && (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          onClose();
                          onStartVideoCall(profile);
                        }}
                        style={{ flex: 1 }}
                      >
                        <Video size={16} color="var(--accent-primary)" /> Video Call
                      </Button>
                    )}
                  </div>
                )}
              </>
            )}

            <div style={{ display: 'flex', gap: '10px', paddingTop: '6px', borderTop: '1px solid var(--border-color)' }}>
              <button
                type="button"
                onClick={() => void onToggleBlock(profile)}
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '9px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-color)',
                  background: 'transparent',
                  color: '#ef4444',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <Ban size={14} /> {isBlocked ? 'Unblock' : 'Block'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onReportUser(profile);
                }}
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '9px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-color)',
                  background: 'transparent',
                  color: 'var(--text-secondary)',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <Flag size={14} /> Report
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
