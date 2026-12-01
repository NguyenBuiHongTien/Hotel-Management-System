import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Star } from 'lucide-react';
import { API_BASE_URL } from '../config/api';
import styles from '../styles/Dashboard.module.css';
import buttons from '../styles/Button.module.css';

export default function StayReview() {
  const token = useLocation().hash.slice(1);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setSending(true);
    try {
      const response = await fetch(`${API_BASE_URL}/reviews/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, rating, comment }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || 'Could not send your review.');
      setSubmitted(true);
    } catch (err) {
      setError(err.message || 'Could not send your review.');
    } finally {
      setSending(false);
    }
  }

  return (
    <main style={{ width: 'min(100% - 2rem, 35rem)', margin: 'clamp(1rem, 7vw, 5rem) auto' }}>
      <section className={styles.dashboardPanel}>
        <h1 className={styles.sectionTitle}>Review your stay</h1>
        {!token && <p>Open the review link in your check-out email to leave a review.</p>}
        {submitted && <p role="status">Thank you. Your review has been submitted.</p>}
        {token && !submitted && (
          <form className={styles.modalFormStack} onSubmit={submit}>
            <fieldset style={{ border: 0 }}>
              <legend className={styles.formLabel}>Rate your stay</legend>
              <div className={styles.rowActions}>
                {[1, 2, 3, 4, 5].map(score => (
                  <label key={score} className={`${buttons.base} ${buttons.secondary} ${buttons.sm}`}>
                    <input required type="radio" name="rating" value={score} checked={rating === score} onChange={() => setRating(score)} />
                    {score} <Star size={15} aria-hidden="true" />
                  </label>
                ))}
              </div>
            </fieldset>
            <div>
              <label htmlFor="stay-review-comment" className={styles.formLabel}>Comment (optional)</label>
              <textarea id="stay-review-comment" className={styles.textareaDark} value={comment} maxLength={1500} rows={5} onChange={event => setComment(event.target.value)} />
              <p>Comments are public. Please omit personal information.</p>
            </div>
            {error && <p role="alert" className={styles.dataError}>{error}</p>}
            <button type="submit" className={buttons.primary} disabled={sending || !rating}>{sending ? 'Submitting…' : 'Submit review'}</button>
          </form>
        )}
      </section>
    </main>
  );
}

