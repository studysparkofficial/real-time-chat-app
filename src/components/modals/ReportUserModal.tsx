import React, { useState } from 'react';
import { X, Flag, ShieldAlert } from 'lucide-react';
import { ChatUser } from '../../types/chat.types';
import { Button } from '../common/Button';

interface ReportUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetUser: ChatUser | null;
  onSubmitReport: (target: ChatUser, reason: string, details: string, alsoBlock: boolean) => Promise<void>;
}

const REPORT_REASONS = [
  'Spam or unwanted messages',
  'Harassment or bullying',
  'Inappropriate or explicit content',
  'Impersonation or fake account',
  'Scam or phishing link',
  'Other'
];

export const ReportUserModal: React.FC<ReportUserModalProps> = ({
  isOpen,
  onClose,
  targetUser,
  onSubmitReport
}) => {
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen || !targetUser) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmitReport(targetUser, reason, details, alsoBlock);
      setDetails('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay as-sheet" onClick={onClose}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '460px' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.14)', color: '#ef4444', display: 'grid', placeItems: 'center' }}>
              <Flag size={18} />
            </div>
            <div>
              <h3 style={{ fontSize: '17px', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                Report {targetUser.displayName}
              </h3>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                Reports are confidential and reviewed for safety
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

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Reason
            </label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {REPORT_REASONS.map((item) => (
                <label
                  key={item}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '9px 12px',
                    borderRadius: '10px',
                    border: reason === item ? '1px solid var(--accent-primary)' : '1px solid var(--border-color)',
                    background: reason === item ? 'rgba(99, 102, 241, 0.1)' : 'var(--bg-tertiary)',
                    cursor: 'pointer',
                    fontSize: '13.5px',
                    color: 'var(--text-primary)'
                  }}
                >
                  <input
                    type="radio"
                    name="report-reason"
                    checked={reason === item}
                    onChange={() => setReason(item)}
                  />
                  <span>{item}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Additional Details (Optional)
            </label>
            <textarea
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="Describe what happened..."
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-tertiary)',
                color: 'var(--text-primary)',
                fontSize: '13.5px',
                resize: 'vertical'
              }}
            />
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '10px 12px',
              borderRadius: '10px',
              background: 'rgba(239, 68, 68, 0.08)',
              border: '1px solid rgba(239, 68, 68, 0.25)',
              cursor: 'pointer',
              fontSize: '13px',
              color: 'var(--text-primary)'
            }}
          >
            <input
              type="checkbox"
              checked={alsoBlock}
              onChange={(e) => setAlsoBlock(e.target.checked)}
            />
            <ShieldAlert size={16} color="#ef4444" />
            <span>Also block {targetUser.displayName} from messaging or calling me</span>
          </label>

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '4px' }}>
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting} style={{ background: '#ef4444', color: '#ffffff' }}>
              {submitting ? 'Submitting...' : 'Submit Report'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
