import React, { useEffect, useRef, useState } from 'react';
import { Eye, RefreshCw, Search } from 'lucide-react';
import { bookingService } from '../../services/bookingService';
import { useBookings } from '../../hooks/useBookings';
import styles from '../../styles/Dashboard.module.css';
import buttonStyles from '../../styles/Button.module.css';
import badgeStyles from '../../styles/Badge.module.css';
import tableStyles from '../../styles/Table.module.css';
import stayStyles from '../../styles/CheckInOut.module.css';

const hotelTimeZone = 'Asia/Ho_Chi_Minh';
const dateKey = new Intl.DateTimeFormat('en-CA', {
  timeZone: hotelTimeZone, year: 'numeric', month: '2-digit', day: '2-digit',
});
const dateLabel = new Intl.DateTimeFormat('en-US', { timeZone: hotelTimeZone, dateStyle: 'medium' });
const dateTime = new Intl.DateTimeFormat('en-US', { timeZone: hotelTimeZone, dateStyle: 'medium', timeStyle: 'short' });
const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const hotelDay = value => dateKey.format(new Date(value));
const formatDate = value => dateLabel.format(new Date(value));
const formatTime = value => value ? dateTime.format(new Date(value)) : '—';

const views = [
  ['checkin', 'Check-in', 'No arrivals match these filters.'],
  ['checkout', 'Check-out', 'No in-house bookings match these filters.'],
  ['late', 'Late arrivals', 'No confirmed arrivals have missed their scheduled check-in day.'],
  ['history', 'Stay history', 'No checked-out or no-show bookings match these filters.'],
];
const actions = {
  checkin: 'Check in',
  checkout: 'Check out',
  no_show: 'Mark as no-show',
};
const statusLabels = {
  confirmed: 'Confirmed',
  checked_in: 'Checked in',
  checked_out: 'Checked out',
  no_show: 'No-show',
};

function BookingDialog({ selection, today, close, onComplete }) {
  const dialog = useRef(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const { booking, action } = selection;
  const lateCheckIn = action === 'checkin' && hotelDay(booking.checkInDate) < today;
  const needsReason = lateCheckIn || action === 'no_show';

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (saving || !action || (needsReason && !reason.trim())) return;

    setError('');
    setSaving(true);
    try {
      if (action === 'checkin') await bookingService.checkIn(booking._id, lateCheckIn ? reason.trim() : undefined);
      if (action === 'checkout') await bookingService.checkOut(booking._id);
      if (action === 'no_show') await bookingService.markNoShow(booking._id, reason.trim());
      onComplete(action);
    } catch (err) {
      setError(err.message || 'Could not update this booking.');
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialog} className={stayStyles.dialog} aria-labelledby="stay-dialog-title"
      onCancel={event => { event.preventDefault(); if (!saving) close(); }}>
      <form onSubmit={submit}>
        <h2 className={styles.modalFormTitle} id="stay-dialog-title">
          {lateCheckIn ? 'Confirm late check-in' : actions[action] || 'Booking details'}
        </h2>
        <div className={styles.modalFormStack}>
          <p><strong>{booking.guest?.fullName || 'Guest'}</strong> · Room {booking.room?.roomNumber || '—'}</p>
          <p>Scheduled stay · {formatDate(booking.checkInDate)} to {formatDate(booking.checkOutDate)}</p>
          {!action && (
            <dl className={stayStyles.details}>
              <dt>Phone</dt><dd>{booking.guest?.phoneNumber || '—'}</dd>
              <dt>Guests</dt><dd>{booking.numberOfGuests}</dd>
              <dt>Room total</dt><dd>{money.format(booking.totalPrice || 0)}</dd>
              <dt>Status</dt><dd>{statusLabels[booking.status]}</dd>
              <dt>Actual check-in</dt><dd>{formatTime(booking.actualCheckInAt)}</dd>
              <dt>Actual check-out</dt><dd>{formatTime(booking.actualCheckOutAt)}</dd>
              {booking.lateArrivalReason && <><dt>Late arrival reason</dt><dd>{booking.lateArrivalReason}</dd></>}
              {booking.noShow?.markedAt && <><dt>Marked as no-show</dt><dd>{formatTime(booking.noShow.markedAt)}</dd></>}
              {booking.noShow?.reason && <><dt>No-show reason</dt><dd>{booking.noShow.reason}</dd></>}
            </dl>
          )}
          {action === 'checkout' && <p>Check-out releases the room for cleaning or maintenance and issues an invoice if needed.</p>}
          {action === 'no_show' && <p>This releases the reserved dates and cancels any unpaid room invoice. Paid invoices stay on record for reconciliation.</p>}
          {needsReason && (
            <div className={stayStyles.reason}>
              <label htmlFor="stay-reason">{lateCheckIn ? 'Late arrival reason' : 'No-show reason'}</label>
              <textarea id="stay-reason" className={styles.formInputDark} value={reason}
                onChange={e => setReason(e.target.value)} required maxLength={500} rows={3} disabled={saving} />
            </div>
          )}
          {error && <p className={styles.dataError} role="alert">{error}</p>}
        </div>
        <div className={styles.modalFooterBar}>
          <button type="button" className={buttonStyles.secondary} onClick={close} disabled={saving}>
            {action ? 'Cancel' : 'Close'}
          </button>
          {action && (
            <button type="submit" className={action === 'no_show' ? styles.btnDangerSolid : buttonStyles.primary}
              disabled={saving || (needsReason && !reason.trim())}>
              {saving ? 'Saving…' : actions[action]}
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}

export default function CheckInOutTab() {
  const { bookings, refetch, isLoading, error } = useBookings();
  const [view, setView] = useState('checkin');
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('all');
  const [selection, setSelection] = useState(null);
  const [feedback, setFeedback] = useState('');
  const today = hotelDay(Date.now());

  useEffect(() => {
    if (selection) return;
    const timer = setInterval(refetch, 30000);
    return () => clearInterval(timer);
  }, [refetch, selection]);

  const groups = { checkin: [], checkout: [], late: [], history: [] };
  for (const booking of bookings) {
    switch (booking.status) {
      case 'confirmed':
        groups[hotelDay(booking.checkInDate) < today ? 'late' : 'checkin'].push(booking);
        break;
      case 'checked_in':
        groups.checkout.push(booking);
        break;
      case 'checked_out':
      case 'no_show':
        groups.history.push(booking);
        break;
    }
  }

  const needle = search.trim().toLowerCase();
  const showActual = view === 'checkout' || view === 'history';
  const rows = groups[view].filter(booking => {
    const date = hotelDay(view === 'checkout' ? booking.checkOutDate : booking.checkInDate);
    const matchesDate = view === 'late' || dateFilter === 'all'
      || (dateFilter === 'today' ? date === today : date >= today);
    const matchesSearch = [booking.guest?.fullName, booking.guest?.phoneNumber, booking.room?.roomNumber]
      .some(value => String(value ?? '').toLowerCase().includes(needle));
    return matchesDate && matchesSearch;
  });
  const sortDate = booking => new Date(view === 'history'
    ? (booking.actualCheckOutAt || booking.noShow?.markedAt || booking.checkOutDate)
    : (view === 'checkout' ? booking.checkOutDate : booking.checkInDate));
  rows.sort((left, right) => view === 'history' ? sortDate(right) - sortDate(left) : sortDate(left) - sortDate(right));

  function onComplete(action) {
    setSelection(null);
    setFeedback({
      checkin: 'Check-in recorded.',
      checkout: 'Check-out recorded.',
      no_show: 'No-show recorded. Reserved dates released.',
    }[action]);
    refetch();
  }

  const [, title, emptyLabel] = views.find(([id]) => id === view);

  return (
    <div>
      <div className={styles.flexBetween}>
        <h2 className={styles.sectionTitle}>Check-in &amp; Check-out</h2>
        <button type="button" className={`${buttonStyles.secondary} ${buttonStyles.sm}`} onClick={refetch} disabled={isLoading}>
          <RefreshCw size={16} aria-hidden /> Refresh
        </button>
      </div>
      <div className={styles.toolbarRowStart} role="group" aria-label="Stay lists">
        {views.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={view === id}
            className={`${buttonStyles[view === id ? 'primary' : 'secondary']} ${buttonStyles.md}`}
            onClick={() => { setView(id); setDateFilter('all'); }}>
            {label} ({groups[id].length})
          </button>
        ))}
      </div>
      <div className={styles.filterBar}>
        <div>
          <label htmlFor="cio-search">Search</label>
          <div className={styles.searchInputWrap}>
            <Search size={18} className={styles.searchIcon} aria-hidden />
            <input id="cio-search" type="search" className={styles.searchField}
              placeholder="Name, room, or phone" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </div>
        {(view === 'checkin' || view === 'checkout') && (
          <div>
            <label htmlFor="cio-date-filter">Date range</label>
            <select id="cio-date-filter" className={styles.formInputDark} value={dateFilter}
              onChange={e => setDateFilter(e.target.value)}>
              <option value="all">All dates</option>
              <option value="today">Today</option>
              <option value="upcoming">Upcoming</option>
            </select>
          </div>
        )}
      </div>
      {feedback && <p className={stayStyles.feedback} role="status">{feedback}</p>}
      {error && <p className={styles.dataError} role="alert">{error}</p>}
      <section className={styles.checkinColumnPanel} aria-labelledby="stay-list-title">
        <h3 className={styles.checkinColumnTitle} id="stay-list-title">{title}</h3>
        {showActual && <p className={stayStyles.feedback}>Actual times use the hotel time zone (UTC+7).</p>}
        {rows.length === 0 ? <p className={styles.checkinEmpty}>{isLoading ? 'Loading bookings…' : emptyLabel}</p> : (
          <div className={tableStyles.tableContainer}>
            <table className={tableStyles.table}>
              <thead>
                <tr>
                  <th scope="col">Guest</th><th scope="col">Room</th>
                  <th scope="col">Scheduled arrival</th><th scope="col">Scheduled departure</th>
                  {showActual && <th scope="col">Actual check-in</th>}
                  {view === 'history' && <th scope="col">Actual check-out</th>}
                  <th scope="col">Status</th><th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(booking => {
                  const early = hotelDay(booking.checkInDate) > today;
                  const ended = hotelDay(booking.checkOutDate) <= today;
                  const choose = action => setSelection({ booking, action });
                  return (
                    <tr key={booking._id} className={tableStyles.row}>
                      <td>{booking.guest?.fullName || '—'}</td>
                      <td>{booking.room?.roomNumber || '—'}</td>
                      <td>{formatDate(booking.checkInDate)}</td>
                      <td>{formatDate(booking.checkOutDate)}</td>
                      {showActual && <td>{formatTime(booking.actualCheckInAt)}</td>}
                      {view === 'history' && <td>{formatTime(booking.actualCheckOutAt)}</td>}
                      <td>
                        <span className={`${badgeStyles.badge} ${booking.status === 'no_show' ? badgeStyles.danger : badgeStyles.info}`}>
                          {view === 'late' ? (ended ? 'Stay ended' : 'Arrival overdue') : statusLabels[booking.status]}
                        </span>
                      </td>
                      <td>
                        <div className={stayStyles.actions}>
                          {(view === 'checkin' || view === 'late') && !ended && (
                            <button type="button" className={`${buttonStyles.primary} ${buttonStyles.sm}`}
                              disabled={early} title={early ? 'Check-in opens on the scheduled arrival date' : undefined}
                              onClick={() => choose('checkin')}>{view === 'late' ? 'Late check-in' : 'Check in'}</button>
                          )}
                          {view === 'checkout' && <button type="button" className={buttonStyles.secondary} onClick={() => choose('checkout')}>Check out</button>}
                          {view === 'late' && <button type="button" className={buttonStyles.secondary} onClick={() => choose('no_show')}>Mark no-show</button>}
                          <button type="button" className={tableStyles.actionBtn} onClick={() => choose(null)}
                            aria-label={`View booking for room ${booking.room?.roomNumber || 'unknown'}`}>
                            <Eye size={16} aria-hidden />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {selection && <BookingDialog selection={selection} today={today} close={() => setSelection(null)} onComplete={onComplete} />}
    </div>
  );
}
