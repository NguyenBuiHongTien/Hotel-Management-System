import React, { useId, useRef, useState } from 'react';
import { Wrench } from 'lucide-react';
import maintenanceService from '../services/maintenanceService';
import buttons from '../styles/Button.module.css';
import styles from '../styles/Dashboard.module.css';

export default function ReportRoomIssue({ room, onReported }) {
  const dialog = useRef(null);
  const fieldId = useId();
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const description = String(new FormData(form).get('description')).trim();
    if (!description) {
      setError('Please describe the issue.');
      return;
    }
    setSending(true);
    setError('');
    try {
      await maintenanceService.reportIssue({ roomId: room._id || room.roomId || room.id, description, priority: 'medium' });
      form.reset();
      dialog.current.close();
      await onReported();
    } catch (err) {
      setError(err.message || 'Could not send the maintenance report.');
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button type="button" className={`${buttons.base} ${buttons.secondary} ${buttons.sm}`} onClick={() => dialog.current.showModal()}>
        <Wrench size={16} aria-hidden="true" /> Report issue
      </button>
      <dialog ref={dialog} className={styles.roomIssueDialog} aria-labelledby={`${fieldId}-title`} onCancel={(event) => sending && event.preventDefault()}>
        <form onSubmit={submit} className={styles.modalFormStack}>
          <h2 id={`${fieldId}-title`} className={styles.modalFormTitle}>Report issue · Room {room.roomNumber || room.number}</h2>
          {room.status === 'occupied' && <p>Maintenance will start after the guest checks out.</p>}
          <label htmlFor={fieldId}>Describe the issue</label>
          <textarea id={fieldId} name="description" className={styles.textareaDark} rows={4} required />
          {error && <p className={styles.modalErrorText} role="alert">{error}</p>}
          <div className={styles.modalFooterBar}>
            <button type="button" disabled={sending} className={`${buttons.base} ${buttons.secondary} ${buttons.md}`} onClick={() => dialog.current.close()}>
              Cancel
            </button>
            <button type="submit" disabled={sending} className={`${buttons.primary} ${buttons.md}`}>
              {sending ? 'Sending…' : 'Submit report'}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
