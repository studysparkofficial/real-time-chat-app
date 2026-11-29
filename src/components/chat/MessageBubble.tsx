import React, { useState, useEffect, useRef } from 'react';
import {
  Clock,
  Check,
  CheckCheck,
  AlertCircle,
  RotateCcw,
  Reply,
  Smile,
  Trash2,
  FileText,
  Download,
  Loader2
} from 'lucide-react';
import { ChatMessage, ChatUser } from '../../types/chat.types';
import { Avatar } from '../common/Avatar';
import { renderMarkdownToSafeHtml } from '../../services/sanitize';
import { isPrivateConversationId } from '../../services/directMessages';
import {
  extractKeyFromS3Url,
  formatBytes,
  getPresignedDownloadUrl,
  isOpenableS3Url
} from '../../services/s3Service';

interface MessageBubbleProps {
  message: ChatMessage;
  currentUser: ChatUser | null;
  onRetry?: (clientTempId: string) => void;
  onReply?: (message: ChatMessage) => void;
  onReaction?: (messageId: string, emoji: string) => void;
  onDelete?: (messageId: string) => void;
  onImageClick?: (url: string, fileName?: string) => void;
  onScrollToReply?: (replyId: string) => void;
  onCopySuccess?: (text: string) => void;
  onViewProfile?: (user: ChatUser) => void;
}

const QUICK_REACTIONS = ['👍', '❤️', '🔥', '😂', '🎉', '🚀', '🎓', '☕'];
const signedMediaUrlCache = new Map<string, string>();

function cacheSignedMediaUrl(key: string, url: string): void {
  signedMediaUrlCache.delete(key);
  signedMediaUrlCache.set(key, url);
  if (signedMediaUrlCache.size > 200) {
    const oldestKey = signedMediaUrlCache.keys().next().value;
    if (oldestKey) signedMediaUrlCache.delete(oldestKey);
  }
}

function getSenderColor(name: string): string {
  const colors = [
    '#38bdf8', '#818cf8', '#c084fc', '#f472b6',
    '#fb7185', '#fb923c', '#facc15', '#4ade80', '#34d399', '#2dd4bf'
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  currentUser,
  onRetry,
  onReply,
  onReaction,
  onDelete,
  onImageClick,
  onScrollToReply,
  onCopySuccess,
  onViewProfile
}) => {
  const [showToolbar, setShowToolbar] = useState(false);
  const [showReactionPicker, setShowReactionPicker] = useState(false);

  const isOutgoing = currentUser ? message.sender.uid === currentUser.uid : false;
  const isDirectMessage = isPrivateConversationId(message.roomId);
  const senderColor = getSenderColor(message.sender.displayName || 'Scholar');

  // Local previews are session-only. Anything stored from S3 must be a GetObject
  // URL — a PutObject signature or an unsigned bucket URL opens as AccessDenied.
  const localPreview =
    message.attachment?.previewUrl &&
    (message.attachment.previewUrl.startsWith('blob:') ||
      message.attachment.previewUrl.startsWith('data:'))
      ? message.attachment.previewUrl
      : '';
  const storedUrl = [message.attachment?.downloadUrl, message.attachment?.url].find((url) =>
    isOpenableS3Url(url)
  ) || '';
  const mediaCacheKey = `${message.roomId}:${message.id}:${message.attachment?.key || ''}`;
  const cachedMediaUrl = signedMediaUrlCache.get(mediaCacheKey) || '';
  const initialMediaUrl = isOpenableS3Url(cachedMediaUrl)
    ? cachedMediaUrl
    : localPreview || storedUrl;

  const [mediaUrl, setMediaUrl] = useState<string>(initialMediaUrl);
  const mediaUrlRef = useRef(mediaUrl);
  mediaUrlRef.current = mediaUrl;
  const [mediaLoading, setMediaLoading] = useState<boolean>(false);
  const [mediaFailed, setMediaFailed] = useState<boolean>(false);

  const updateMediaUrl = (url: string) => {
    const previousUrl = mediaUrlRef.current;
    if (previousUrl.startsWith('blob:') && previousUrl !== url) {
      URL.revokeObjectURL(previousUrl);
    }
    mediaUrlRef.current = url;
    setMediaUrl(url);
  };

  useEffect(() => () => {
    // Keep a preview alive while its upload is pending. Once the upload finishes,
    // a virtualized row can release it if it scrolls out before S3 resolves.
    if (!message.attachment?.previewUrl && mediaUrlRef.current.startsWith('blob:')) {
      URL.revokeObjectURL(mediaUrlRef.current);
    }
  }, [message.attachment?.previewUrl]);

  useEffect(() => {
    let isCurrent = true;
    const att = message.attachment;
    if (!att) {
      updateMediaUrl('');
      setMediaLoading(false);
      setMediaFailed(false);
      return;
    }

    const preview =
      att.previewUrl && (att.previewUrl.startsWith('blob:') || att.previewUrl.startsWith('data:'))
        ? att.previewUrl
        : '';
    const direct = [att.downloadUrl, att.url].find((url) => isOpenableS3Url(url) && !url?.startsWith('blob:') && !url?.startsWith('data:')) || '';
    const key = att.key || extractKeyFromS3Url(att.url) || extractKeyFromS3Url(att.downloadUrl);

    setMediaFailed(false);

    if (direct && isOpenableS3Url(direct)) {
      updateMediaUrl(direct);
      setMediaLoading(false);
      return;
    }

    const cached = signedMediaUrlCache.get(mediaCacheKey) || '';
    if (cached && isOpenableS3Url(cached)) {
      updateMediaUrl(cached);
      setMediaLoading(false);
      return;
    }
    if (cached) signedMediaUrlCache.delete(mediaCacheKey);
    if (preview) updateMediaUrl(preview);
    else if (!mediaUrlRef.current.startsWith('blob:')) updateMediaUrl('');

    // Upload progress changes every few milliseconds. Keep the optimistic
    // attachment stable while transferring and avoid starting download work.
    if (att.uploadState === 'uploading') {
      setMediaLoading(false);
      return;
    }

    // Refresh when the stored URL is missing, unsigned, a PutObject URL, or expired.
    if (!key || (direct && isOpenableS3Url(direct))) {
      setMediaLoading(false);
      return;
    }

    setMediaLoading(true);
    getPresignedDownloadUrl(key, message.roomId, message.id, false, {
      fileName: att.fileName || att.name,
      mimeType: att.mimeType || att.type
    })
      .then((signedUrl) => {
        if (!isCurrent) return;
        if (signedUrl) {
          cacheSignedMediaUrl(mediaCacheKey, signedUrl);
          updateMediaUrl(signedUrl);
          setMediaFailed(false);
        } else if (!preview) {
          setMediaFailed(true);
        }
        setMediaLoading(false);
      })
      .catch(() => {
        if (!isCurrent) return;
        setMediaLoading(false);
        if (!preview) setMediaFailed(true);
      });

    return () => {
      isCurrent = false;
    };
  }, [
    mediaCacheKey,
    message.attachment?.key,
    message.attachment?.previewUrl,
    message.attachment?.downloadUrl,
    message.attachment?.url,
    message.attachment?.fileName,
    message.attachment?.mimeType,
    message.attachment?.uploadState,
    message.roomId,
    message.id,
    message.status,
    currentUser?.uid
  ]);

  const handleMediaError = () => {
    const key =
      message.attachment?.key ||
      extractKeyFromS3Url(message.attachment?.url) ||
      extractKeyFromS3Url(message.attachment?.downloadUrl);
    if (!key || mediaUrl.startsWith('blob:') || mediaUrl.startsWith('data:') || message.attachment?.uploadState === 'uploading') return;
    getPresignedDownloadUrl(key, message.roomId, message.id, true, {
      fileName: message.attachment?.fileName || message.attachment?.name,
      mimeType: message.attachment?.mimeType || message.attachment?.type
    }).then((freshUrl) => {
      if (freshUrl && freshUrl !== mediaUrl) {
        cacheSignedMediaUrl(mediaCacheKey, freshUrl);
        updateMediaUrl(freshUrl);
        setMediaFailed(false);
      } else {
        setMediaFailed(true);
      }
    });
  };

  const openStoredFile = async (event?: React.MouseEvent) => {
    event?.preventDefault();
    event?.stopPropagation();
    if (message.attachment?.uploadState === 'uploading') return;

    const key =
      message.attachment?.key ||
      extractKeyFromS3Url(mediaUrl) ||
      extractKeyFromS3Url(message.attachment?.url) ||
      extractKeyFromS3Url(message.attachment?.downloadUrl);
    const isLocalPreview = mediaUrl.startsWith('blob:') || mediaUrl.startsWith('data:');
    let url = isLocalPreview || isOpenableS3Url(mediaUrl) ? mediaUrl : '';

    if (key && !isLocalPreview && !isOpenableS3Url(url)) {
      setMediaLoading(true);
      try {
        const fresh = await getPresignedDownloadUrl(key, message.roomId, message.id, true, {
          fileName: message.attachment?.fileName || message.attachment?.name,
          mimeType: message.attachment?.mimeType || message.attachment?.type
        });
        if (fresh) {
          url = fresh;
          cacheSignedMediaUrl(mediaCacheKey, fresh);
        }
      } catch (err) {
        console.warn('[Attachment] Failed to fetch download URL on open:', err);
      } finally {
        setMediaLoading(false);
      }
    }

    if (!url) {
      setMediaFailed(true);
      return;
    }

    updateMediaUrl(url);
    setMediaFailed(false);

    // Reliable cross-platform open/download (immune to mobile Chrome/Android popup blocker)
    try {
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      const downloadName = message.attachment?.fileName || message.attachment?.name;
      if (downloadName) {
        link.download = downloadName;
      }
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      window.location.assign(url);
    }
  };

  // Format time (e.g. 10:45 AM)
  const timeString = new Date(message.timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit'
  });

  // Render delivery status icon for outgoing messages
  const renderStatus = () => {
    if (!isOutgoing) return null;

    if (message.status === 'sending') {
      return (
        <span title="Sending to JNUverse…" className="status-tick">
          <Clock size={14} />
        </span>
      );
    }
    if (isDirectMessage && (message.status === 'sent' || message.status === 'delivered')) {
      if (message.isRead) {
        return (
          <span title="Read by recipient" className="status-tick read">
            <CheckCheck size={16} />
          </span>
        );
      }
      if (message.status === 'delivered') {
        return (
          <span title="Delivered" className="status-tick direct-sent">
            <CheckCheck size={16} />
          </span>
        );
      }
      return (
        <span title="Sent to server" className="status-tick direct-sent">
          <Check size={15} />
        </span>
      );
    }
    if (message.status === 'sent') {
      return (
        <span title="Sent to Cloud" className="status-tick">
          <Check size={15} />
        </span>
      );
    }
    if (message.status === 'delivered') {
      return (
        <span title="Delivered & Synced" className="status-tick delivered">
          <CheckCheck size={16} />
        </span>
      );
    }
    if (message.status === 'failed') {
      return (
        <span title={message.errorMessage || 'Failed'} className="status-tick">
          <AlertCircle size={15} color="#ef4444" />
        </span>
      );
    }
    return null;
  };

  const handleBubbleClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.classList.contains('markdown-code-copy-btn')) {
      const code = target.getAttribute('data-code');
      if (code && typeof navigator !== 'undefined') {
        navigator.clipboard.writeText(code);
        target.textContent = 'Copied!';
        if (onCopySuccess) onCopySuccess('Code copied to clipboard');
        setTimeout(() => {
          target.textContent = 'Copy';
        }, 2000);
      }
    }
  };

  const attachmentName = message.attachment?.fileName || message.attachment?.name || 'attachment';
  const attachmentSize = message.attachment?.fileSize || message.attachment?.size || 0;

  const [swipeOffset, setSwipeOffset] = useState(0);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1 || !onReply) return;
    swipeStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!swipeStartRef.current || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - swipeStartRef.current.x;
    const dy = e.touches[0].clientY - swipeStartRef.current.y;
    if (dx > 8 && Math.abs(dy) < 30) {
      setSwipeOffset(Math.min(dx, 64));
    } else if (Math.abs(dy) > 30) {
      swipeStartRef.current = null;
      setSwipeOffset(0);
    }
  };

  const handleTouchEnd = () => {
    if (swipeOffset >= 44 && onReply) {
      onReply(message);
    }
    swipeStartRef.current = null;
    setSwipeOffset(0);
  };

  return (
    <div
      id={`msg-${message.id}`}
      className={`message-row ${isOutgoing ? 'outgoing' : 'incoming'}`}
      onMouseEnter={() => setShowToolbar(true)}
      onMouseLeave={() => {
        setShowToolbar(false);
        setShowReactionPicker(false);
      }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      style={{
        position: 'relative',
        transform: swipeOffset > 0 ? `translateX(${swipeOffset}px)` : undefined,
        transition: swipeOffset > 0 ? 'none' : 'transform 0.18s ease-out'
      }}
    >
      {swipeOffset > 14 && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: '-34px',
            top: '50%',
            transform: 'translateY(-50%)',
            width: '28px',
            height: '28px',
            borderRadius: '50%',
            background: swipeOffset >= 44 ? 'var(--accent-primary)' : 'var(--bg-tertiary)',
            color: swipeOffset >= 44 ? '#ffffff' : 'var(--text-muted)',
            display: 'grid',
            placeItems: 'center'
          }}
        >
          <Reply size={15} />
        </div>
      )}
      {/* Incoming avatar with status indicator */}
      {!isOutgoing && (
        <div
          onClick={(e) => {
            if (!onViewProfile) return;
            e.stopPropagation();
            onViewProfile({
              uid: message.sender.uid,
              displayName: message.sender.displayName,
              photoURL: message.sender.photoURL,
              isAnonymous: message.sender.isAnonymous,
              status: 'offline'
            });
          }}
          style={{ cursor: onViewProfile ? 'pointer' : undefined }}
          title={onViewProfile ? `View ${message.sender.displayName}'s profile` : undefined}
        >
          <Avatar
            src={message.sender.photoURL}
            name={message.sender.displayName}
            size="sm"
            className="incoming-avatar"
          />
        </div>
      )}

      {/* Bubble Container */}
      <div
        className={`message-bubble ${isOutgoing ? 'outgoing' : 'incoming'}`}
        onClick={(e) => {
          handleBubbleClick(e);
          if (typeof window !== 'undefined' && window.innerWidth <= 768) {
            setShowToolbar((prev) => !prev);
          }
        }}
      >
        {/* Reply Quote Banner */}
        {message.replyTo && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              if (onScrollToReply) onScrollToReply(message.replyTo!.id);
            }}
            style={{
              padding: '6px 12px',
              marginBottom: '8px',
              borderRadius: '10px',
              background: isOutgoing ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.07)',
              borderLeft: '4px solid var(--accent-gold, #f59e0b)',
              cursor: 'pointer',
              fontSize: '13px',
              userSelect: 'none'
            }}
          >
            <div style={{ fontWeight: 700, color: 'var(--accent-gold, #f59e0b)', marginBottom: '2px' }}>
              {message.replyTo.senderName}
            </div>
            <div
              style={{
                color: isOutgoing ? 'rgba(255,255,255,0.85)' : 'var(--text-secondary)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              {message.replyTo.text}
            </div>
          </div>
        )}

        {/* Sender Name for incoming messages */}
        {!isOutgoing && (
          <div
            className="bubble-sender"
            onClick={(e) => {
              if (!onViewProfile) return;
              e.stopPropagation();
              onViewProfile({
                uid: message.sender.uid,
                displayName: message.sender.displayName,
                photoURL: message.sender.photoURL,
                isAnonymous: message.sender.isAnonymous,
                status: 'offline'
              });
            }}
            style={{ color: senderColor, cursor: onViewProfile ? 'pointer' : undefined }}
            title={onViewProfile ? `View ${message.sender.displayName}'s profile` : undefined}
          >
            {message.sender.displayName}
            {message.sender.isAnonymous && (
              <span
                style={{
                  fontSize: '10.5px',
                  padding: '2px 6px',
                  borderRadius: '6px',
                  background: 'rgba(255,255,255,0.12)',
                  color: 'var(--text-muted)'
                }}
              >
                Guest Scholar
              </span>
            )}
          </div>
        )}

        {/* Media Attachment Rendering */}
        {message.attachment && (
          <div style={{ marginBottom: message.text ? '10px' : '0' }}>
            {message.attachment.category === 'image' && (
              <div
                style={{
                  borderRadius: '12px',
                  overflow: 'hidden',
                  cursor: 'pointer',
                  maxHeight: '380px',
                  position: 'relative',
                  minHeight: mediaUrl ? 'auto' : '180px',
                  background: 'rgba(0,0,0,0.2)'
                }}
                onClick={() => {
                  if (!onImageClick || !mediaUrl) return;
                  onImageClick(mediaUrl, attachmentName);
                }}
              >
                {mediaLoading && !mediaUrl ? (
                  <div
                    style={{
                      height: '180px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      color: 'var(--text-muted)',
                      fontSize: '13px'
                    }}
                  >
                    <Loader2 size={20} className="animate-spin" />
                    <span>Loading campus image…</span>
                  </div>
                ) : mediaUrl ? (
                  <img
                    src={mediaUrl}
                    alt={attachmentName}
                    loading="lazy"
                    onError={handleMediaError}
                    style={{
                      display: 'block',
                      width: '100%',
                      maxHeight: '360px',
                      objectFit: 'cover',
                      borderRadius: '10px'
                    }}
                  />
                ) : null}
              </div>
            )}

            {message.attachment.category === 'video' && mediaUrl && (
              <div style={{ borderRadius: '12px', overflow: 'hidden' }}>
                <video
                  src={mediaUrl}
                  controls
                  preload="metadata"
                  onError={handleMediaError}
                  style={{ maxWidth: '100%', maxHeight: '340px', borderRadius: '10px' }}
                />
              </div>
            )}

            {message.attachment.category === 'audio' && mediaUrl && (
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: '12px',
                  background: 'rgba(0,0,0,0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  maxWidth: '100%'
                }}
              >
                <audio
                  src={mediaUrl}
                  controls
                  onError={handleMediaError}
                  style={{ height: '40px', width: '100%', maxWidth: '260px' }}
                />
              </div>
            )}

            {(message.attachment.category === 'pdf' || message.attachment.category === 'file') && (
              <button
                type="button"
                onClick={openStoredFile}
                disabled={message.attachment.uploadState === 'uploading'}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  width: '100%',
                  padding: '12px 14px',
                  borderRadius: '12px',
                  background: 'rgba(0,0,0,0.25)',
                  textDecoration: 'none',
                  color: 'inherit',
                  border: 'none',
                  cursor: message.attachment.uploadState === 'uploading' ? 'wait' : 'pointer',
                  textAlign: 'left'
                }}
              >
                <div
                  style={{
                    padding: '10px',
                    borderRadius: '10px',
                    background: '#ef4444',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <FileText size={22} />
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      fontSize: '14px',
                      fontWeight: 700,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {attachmentName}
                  </div>
                  <div style={{ fontSize: '12px', opacity: 0.8 }}>
                    {formatBytes(attachmentSize)}
                  </div>
                </div>
                <Download size={20} style={{ opacity: 0.9 }} />
              </button>
            )}

            {mediaFailed && (
              <button
                type="button"
                onClick={openStoredFile}
                style={{
                  marginTop: '8px',
                  background: 'transparent',
                  border: 'none',
                  color: '#fca5a5',
                  cursor: 'pointer',
                  fontSize: '12px',
                  padding: 0
                }}
              >
                Could not open this file. Tap to retry.
              </button>
            )}

            {message.attachment.uploadState === 'uploading' && (
              <div style={{ marginTop: '9px', color: 'var(--text-muted)', fontSize: '12px' }}>
                {message.attachment.category !== 'pdf' && message.attachment.category !== 'file' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '5px' }}>
                    <FileText size={14} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {attachmentName} · {formatBytes(attachmentSize)}
                    </span>
                  </div>
                )}
                <div style={{ marginBottom: '5px' }}>
                  Uploading to S3 · {message.attachment.uploadProgress || 0}%
                </div>
                <div style={{ height: '4px', background: 'rgba(255,255,255,0.12)', borderRadius: '4px', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: `${message.attachment.uploadProgress || 0}%`,
                      background: 'var(--accent-primary)',
                      transition: 'width 0.2s ease'
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Message Text with DOMPurify XSS Sanitization & Markdown */}
        {message.text && (
          <div
            className="markdown-body"
            dangerouslySetInnerHTML={{
              __html: renderMarkdownToSafeHtml(message.text)
            }}
          />
        )}

        {/* Failed send alert with 1-tap Retry */}
        {message.status === 'failed' && (
          <div
            style={{
              marginTop: '8px',
              padding: '6px 10px',
              borderRadius: '8px',
              background: 'rgba(239, 68, 68, 0.2)',
              border: '1px solid rgba(239, 68, 68, 0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              fontSize: '13px',
              color: '#fca5a5'
            }}
          >
            <span>{message.errorMessage || 'Delivery failed'}</span>
            {message.clientTempId && onRetry && (
              !message.attachment || message.attachment.key || message.attachment.retryAvailable
            ) && (
              <button
                type="button"
                onClick={() => onRetry(message.clientTempId!)}
                style={{
                  background: '#ef4444',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '4px 10px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12px',
                  fontWeight: 700
                }}
              >
                <RotateCcw size={13} /> Retry
              </button>
            )}
          </div>
        )}

        {/* Bubble Meta (Timestamp & Status Checkmarks) */}
        <div className="bubble-meta">
          <span>{timeString}</span>
          {renderStatus()}
        </div>

        {/* Interactive Emoji Reactions */}
        {message.reactions && Object.keys(message.reactions).length > 0 && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '6px',
              marginTop: '8px'
            }}
          >
            {Object.entries(message.reactions).map(([emoji, uids]) => {
              if (uids.length === 0) return null;
              const hasReacted = currentUser ? uids.includes(currentUser.uid) : false;

              return (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => onReaction && onReaction(message.id, emoji)}
                  title={`${uids.length} reaction${uids.length > 1 ? 's' : ''}`}
                  style={{
                    background: hasReacted
                      ? 'rgba(37, 99, 235, 0.4)'
                      : 'rgba(0, 0, 0, 0.28)',
                    border: hasReacted
                      ? '1px solid #3b82f6'
                      : '1px solid rgba(255, 255, 255, 0.12)',
                    borderRadius: '14px',
                    padding: '3px 8px',
                    fontSize: '13.5px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    color: '#fff',
                    cursor: 'pointer',
                    userSelect: 'none'
                  }}
                >
                  <span>{emoji}</span>
                  <span style={{ fontSize: '12px', fontWeight: 700 }}>{uids.length}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Floating Hover Action Toolbar */}
      {showToolbar && message.status !== 'failed' && (
        <div
          className="message-toolbar"
          style={{
            position: 'absolute',
            top: '-24px',
            [isOutgoing ? 'right' : 'left']: '48px',
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            borderRadius: '24px',
            padding: '4px 8px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            boxShadow: 'var(--shadow-md)',
            zIndex: 10,
            animation: 'fadeIn 0.15s ease'
          }}
        >
          <button
            type="button"
            onClick={() => setShowReactionPicker(!showReactionPicker)}
            className="message-toolbar-btn"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              padding: '6px',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center'
            }}
            title="Add Reaction"
            aria-label="Add Reaction"
          >
            <Smile size={18} />
          </button>

          {onReply && (
            <button
              type="button"
              onClick={() => onReply(message)}
              className="message-toolbar-btn"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                padding: '6px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center'
              }}
              title="Reply"
              aria-label="Reply to message"
            >
              <Reply size={18} />
            </button>
          )}

          {isOutgoing && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(message.id)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#ef4444',
                cursor: 'pointer',
                padding: '6px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center'
              }}
              title="Delete message"
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      )}

      {/* Quick Reaction Emoji Picker Popover */}
      {showReactionPicker && (
        <div
          className="message-reaction-picker"
          style={{
            position: 'absolute',
            top: '-58px',
            [isOutgoing ? 'right' : 'left']: '48px',
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            borderRadius: '26px',
            padding: '6px 10px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            boxShadow: 'var(--shadow-xl)',
            zIndex: 11,
            animation: 'scaleUp 0.15s ease'
          }}
        >
          {QUICK_REACTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => {
                if (onReaction) onReaction(message.id, emoji);
                setShowReactionPicker(false);
              }}
              style={{
                background: 'transparent',
                border: 'none',
                fontSize: '20px',
                cursor: 'pointer',
                padding: '4px',
                borderRadius: '8px',
                transition: 'transform 0.1s ease'
              }}
              onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.25)')}
              onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
