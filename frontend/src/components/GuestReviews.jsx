import React, { useEffect, useState } from 'react';
import { apiCall } from '../config/api';
import styles from '../styles/Dashboard.module.css';
import table from '../styles/Table.module.css';
import buttons from '../styles/Button.module.css';

export default function GuestReviews({ canModerate = false }) {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(null);

  useEffect(() => {
    let active = true;
    apiCall(`/reviews?page=${page}`).then(data => {
      if (active) setResult({ ...data, page });
    }).catch(err => {
      if (active) setError(err.message || 'Could not load guest reviews.');
    });
    return () => { active = false; };
  }, [page]);

  async function toggle(review) {
    if (!window.confirm(review.hidden ? 'Restore this review to HotelBooking?' : 'Hide this review from HotelBooking?')) return;
    setError('');
    setSaving(review._id);
    try {
      const { hidden } = await apiCall(`/reviews/${review._id}/visibility`, {
        method: 'PATCH', body: JSON.stringify({ hidden: !review.hidden }),
      });
      setResult(previous => ({
        ...previous, reviews: previous.reviews.map(row => row._id === review._id ? { ...row, hidden } : row),
      }));
    } catch (err) {
      setError(err.message || 'Could not update review visibility.');
    } finally {
      setSaving(null);
    }
  }

  const loaded = result?.page === page;
  const reviews = loaded ? result.reviews : [];

  function changePage(next) {
    setError('');
    setPage(next);
  }

  return (
    <section aria-labelledby="guest-reviews-heading">
      <h2 id="guest-reviews-heading" className={styles.sectionTitle}>Guest reviews</h2>
      {error && <p role="alert" className={styles.dataError}>{error}</p>}
      {!loaded && !error && <p role="status">Loading reviews…</p>}
      {loaded && reviews.length === 0 && <p>No guest reviews yet.</p>}
      {reviews.length > 0 && (
        <div className={table.tableContainer}>
          <table className={table.table}>
            <thead><tr>
              {['Room', 'Rating', 'Comment', 'Date', ...(canModerate ? ['Visibility'] : [])].map(label => (
                <th key={label} className={table.th} scope="col">{label}</th>
              ))}
            </tr></thead>
            <tbody>
              {reviews.map(review => (
                <tr key={review._id}>
                  <td className={table.td}>{review.roomType?.typeName || 'Room type'} · {review.room?.roomNumber || '—'}</td>
                  <td className={table.td}>{review.rating} / 5</td>
                  <td className={table.td} style={{ minWidth: '12rem', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{review.comment || '—'}</td>
                  <td className={table.td}>{new Date(review.createdAt).toLocaleDateString()}</td>
                  {canModerate && (
                    <td className={table.td}>
                      <button type="button" className={table.actionBtn} disabled={saving !== null} onClick={() => toggle(review)}>
                        {review.hidden ? 'Restore' : 'Hide'}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {(page > 1 || (loaded && result.hasMore)) && (
        <div className={styles.modalFooterBar}>
          <button type="button" className={`${buttons.base} ${buttons.secondary} ${buttons.sm}`} disabled={page === 1 || saving !== null} onClick={() => changePage(page - 1)}>Previous</button>
          <span>Page {page}</span>
          <button type="button" className={`${buttons.base} ${buttons.secondary} ${buttons.sm}`} disabled={!loaded || !result.hasMore || saving !== null} onClick={() => changePage(page + 1)}>Next</button>
        </div>
      )}
    </section>
  );
}

