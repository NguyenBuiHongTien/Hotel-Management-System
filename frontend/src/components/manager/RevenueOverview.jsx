import React, { useState } from 'react';
import { revenueCurrency, useRevenueHistory } from '../../hooks/useRevenueHistory';
import RevenueChartPanel from './RevenueChartPanel';
import styles from '../../styles/QuarterlyRevenue.module.css';

const views = [
  { id: 'month', label: 'Month' },
  { id: 'quarter', label: 'Quarter' },
  { id: 'year', label: 'Year' },
];
const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const annualYears = 5;

export default function RevenueOverview() {
  const [view, setView] = useState('quarter');
  const [compare, setCompare] = useState(false);
  const annual = view === 'year';
  const monthly = view === 'month';
  const showComparison = compare && !annual;
  const history = useRevenueHistory(annual ? annualYears : showComparison ? 2 : 1);
  const { year, currentYear, today, result } = history;
  const activeYear = year === currentYear;
  const currentMonth = Number(today.slice(5, 7)) - 1;
  const currentPeriod = monthly ? currentMonth : Math.floor(currentMonth / 3);
  const rangeStart = year - annualYears + 1;
  const previousCutoff = `${year - 1}${today.slice(4)}`;

  const labels = annual
    ? Array.from({ length: annualYears }, (_, index) => rangeStart + index)
    : monthly ? monthNames : ['Q1', 'Q2', 'Q3', 'Q4'];
  const periods = labels.map(label => ({ label, selected: 0, previous: 0 }));

  for (const day of result?.days || []) {
    const dayYear = Number(day._id.slice(0, 4));
    if (annual) {
      if (dayYear >= rangeStart && dayYear <= year && day._id <= today) {
        periods[dayYear - rangeStart].selected += day.totalRevenue;
      }
      continue;
    }

    const month = Number(day._id.slice(5, 7)) - 1;
    const period = periods[monthly ? month : Math.floor(month / 3)];
    if (dayYear === year && day._id <= today) {
      period.selected += day.totalRevenue;
    }
    if (showComparison && dayYear === year - 1 && (!activeYear || day._id <= previousCutoff)) {
      period.previous += day.totalRevenue;
    }
  }

  const max = Math.max(1, ...periods.flatMap(({ selected, previous }) => [selected, previous]));
  const controls = (
    <div className={styles.chartControls}>
      <div className={styles.periodPicker} role="group" aria-label="Revenue grouping">
        {views.map(({ id, label }) => (
          <button type="button" key={id} aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>
        ))}
      </div>
      {!annual && (
        <label className={styles.compareControl}>
          <input type="checkbox" checked={compare} onChange={(event) => setCompare(event.target.checked)} />
          Compare with previous year
        </label>
      )}
    </div>
  );

  return (
    <RevenueChartPanel title="Revenue breakdown" history={history} rangeStart={annual ? rangeStart : undefined} controls={controls}>
      {result?.days && (
        <>
          {showComparison && (
            <div className={styles.legend}>
              <span><i /> {year}</span>
              <span><i className={styles.previous} /> {year - 1}</span>
            </div>
          )}
          {activeYear && (
            <p className={styles.periodNote}>
              {annual || !showComparison ? 'Current period through today.' : 'Current period compared through the same date last year.'}
            </p>
          )}
          <div
            className={monthly ? styles.chartScroll : undefined}
            tabIndex={monthly ? 0 : undefined}
            role={monthly ? 'region' : undefined}
            aria-label={monthly ? 'Scrollable monthly revenue chart' : undefined}
          >
            <ol className={`${styles.chart} ${monthly ? styles.monthlyChart : ''}`} style={{ '--period-count': periods.length }} role="list" aria-label={`Revenue by ${view}`}>
              {periods.map(({ label, selected, previous }, index) => {
                const future = !annual && activeYear && index > currentPeriod;
                const inProgress = annual ? label === currentYear : activeYear && index === currentPeriod;
                return (
                  <li className={styles.column} key={label}>
                    <div className={styles.track} aria-hidden="true">
                      {!future && (
                        <>
                          <div className={styles.bar} style={{ height: `${selected / max * 100}%` }} />
                          {showComparison && <div className={`${styles.bar} ${styles.previous}`} style={{ height: `${previous / max * 100}%` }} />}
                        </>
                      )}
                    </div>
                    <span className={styles.quarter}>{label}</span>
                    {future ? <span className={styles.partial}>Upcoming</span> : (
                      <>
                        <span className={styles.value} aria-label={showComparison ? `${year}: ${revenueCurrency.format(selected)}` : undefined}>
                          {revenueCurrency.format(selected)}
                        </span>
                        {showComparison && (
                          <span className={styles.partial} aria-label={`${year - 1}: ${revenueCurrency.format(previous)}`}>
                            {revenueCurrency.format(previous)}
                          </span>
                        )}
                      </>
                    )}
                    {inProgress && <span className={styles.partial}>In progress</span>}
                  </li>
                );
              })}
            </ol>
          </div>
        </>
      )}
    </RevenueChartPanel>
  );
}

