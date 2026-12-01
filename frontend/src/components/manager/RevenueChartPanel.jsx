import React, { useId } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import styles from '../../styles/QuarterlyRevenue.module.css';

export default function RevenueChartPanel({ title, history, rangeStart, controls, children }) {
  const headingId = useId();
  const { year, currentYear, changeYear, result } = history;

  return (
    <section className={styles.panel} aria-labelledby={headingId} aria-busy={!result}>
      <div className={styles.header}>
        <div>
          <h3 id={headingId}>{title}</h3>
          <p>Paid invoices · VND</p>
        </div>
        <div className={styles.yearPicker}>
          <button type="button" aria-label="Previous year" onClick={() => changeYear(year - 1)}>
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <span aria-live="polite">{rangeStart ? `${rangeStart}–${year}` : year}</span>
          <button type="button" aria-label="Next year" disabled={year >= currentYear} onClick={() => changeYear(year + 1)}>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
      {controls}
      {!result && <p className={styles.message} role="status">Loading revenue…</p>}
      {result?.error && <p className={styles.message} role="alert">Could not load revenue.</p>}
      {children}
    </section>
  );
}

