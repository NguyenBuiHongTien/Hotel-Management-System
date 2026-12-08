import React, { useEffect, useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { apiCall } from '../../config/api';
import { revenueCurrency } from '../../hooks/useRevenueHistory';
import styles from '../../styles/ManagerAnalytics.module.css';

const primary = 'var(--dash-gold)';
const secondary = 'var(--dash-text-dim)';
const grid = 'var(--dash-border)';
const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const dayLabel = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const formatDate = value => dayLabel.format(new Date(value));
const formatPercent = value => `${value}%`;
const formatInteger = value => String(value);
const display = (value, format) => value == null ? '—' : format(value);
const currency = value => revenueCurrency.format(value);
const tick = { fontSize: 12, fill: 'var(--dash-text-muted)' };
const tooltipStyle = { background: 'var(--dash-surface)', borderColor: grid, color: 'var(--dash-text)' };
const performanceMetrics = {
  occupancy: { label: 'Occupancy', format: formatPercent, axis: formatPercent },
  adr: { label: 'ADR', format: currency, axis: value => compact.format(value) },
  revpar: { label: 'RevPAR', format: currency, axis: value => compact.format(value) },
};

function useAnalytics(endpoint) {
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    apiCall(endpoint, { signal: controller.signal }).then(
      data => {
        if (!controller.signal.aborted) setResult({ endpoint, data });
      },
      () => {
        if (!controller.signal.aborted) setResult({ endpoint, error: true });
      },
    );
    return () => controller.abort();
  }, [endpoint]);

  return result?.endpoint === endpoint ? result : null;
}

function ChartState({ result, empty, children }) {
  if (!result) return <p className={styles.message} role="status">Loading chart data…</p>;
  if (result.error) return <p className={styles.message} role="alert">Could not load chart data.</p>;
  if (empty) return <p className={styles.message}>Add rooms to see analytics.</p>;
  return children;
}

function DailyTable({ rows, columns }) {
  return (
    <details className={styles.details}>
      <summary>View daily values</summary>
      <div className={styles.tableScroll} tabIndex={0} role="region" aria-label="Daily chart values">
        <table>
          <thead><tr>{columns.map(({ key, label }) => <th key={key} scope="col">{label}</th>)}</tr></thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.date}>
                {columns.map(({ key, format }) => key === 'date'
                  ? <th key={key} scope="row">{formatDate(row.date)}</th>
                  : <td key={key}>{display(row[key], format)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function TrendChart({ rows, series, format, axis, percent = false }) {
  return (
    <div className={styles.chart}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <LineChart data={rows} margin={{ right: 14, top: 9 }} accessibilityLayer>
          <CartesianGrid stroke={grid} vertical={false} />
          <XAxis dataKey="date" minTickGap={20} tick={tick} tickFormatter={formatDate} />
          <YAxis tick={tick} width={50} tickFormatter={axis} domain={percent ? [0, 100] : [0, 'auto']} />
          <Tooltip contentStyle={tooltipStyle} labelFormatter={formatDate}
            formatter={(value, name, item) => [
              format(value),
              item.dataKey === 'previous' ? `${name} (${formatDate(item.payload.previousDate)})` : name,
            ]} />
          <Legend />
          {series.map(({ key, label, dashed }) => (
            <Line key={key} dataKey={key} name={label} type="linear"
              stroke={dashed ? secondary : primary} strokeDasharray={dashed ? '6 4' : undefined}
              strokeWidth={2.5} dot={rows.length <= 14 ? { r: 2 } : false} isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BookingOutlook() {
  const [metric, setMetric] = useState('occupancy');
  const result = useAnalytics('/dashboard/outlook');
  const data = result?.data;
  const schedule = data?.days.slice(0, 7) ?? [];
  const occupancy = metric === 'occupancy';
  const booked = occupancy ? 'bookedOccupancy' : 'bookedRevenue';
  const forecast = occupancy ? 'forecastOccupancy' : 'forecastRevenue';
  const format = occupancy ? formatPercent : currency;
  const series = [
    { key: booked, label: 'On the books' },
    { key: forecast, label: 'Forecast', dashed: true },
  ];
  const modeledDays = data?.days.filter(day => day[forecast] != null).length ?? 0;
  const usesPace = data?.models?.[metric] === 'pace';

  return (
    <div className={styles.stack}>
      <section className={styles.panel} aria-labelledby="booking-outlook-heading">
        <div className={styles.header}>
          <div>
            <h3 id="booking-outlook-heading">14-day booking outlook</h3>
            <p>Confirmed and in-house reservations by stay date.</p>
          </div>
          <label className={styles.control}>
            Metric
            <select value={metric} onChange={event => setMetric(event.target.value)}>
              <option value="occupancy">Occupancy</option>
              <option value="revenue">Room revenue</option>
            </select>
          </label>
        </div>
        <ChartState result={result} empty={data?.capacity === 0}>
          {data && <>
            <TrendChart rows={data.days} series={series} format={format}
              axis={occupancy ? formatPercent : performanceMetrics.adr.axis} percent={occupancy} />
            <p className={styles.note}>
              {modeledDays > 0
                ? `${usesPace
                  ? 'Forecast gives more weight to recent weeks and to dates with a similar booking pace over the prior 7 days.'
                  : 'Forecast uses average additional bookings for the same weekday and days until stay.'} ${modeledDays} of 14 days have enough history.`
                : `Forecast needs at least ${data.minimumSamples} comparable weekdays of stay history. Showing bookings on the books.`}
              {' '}Capacity uses current room inventory. Room revenue uses booked rates by night.
            </p>
            <DailyTable rows={data.days} columns={[
              { key: 'date', label: 'Stay date' },
              { key: 'bookedRooms', label: 'Booked rooms', format: formatInteger },
              { key: 'unreservedRooms', label: 'Unreserved rooms', format: formatInteger },
              ...series.map(item => ({ ...item, format })),
            ]} />
          </>}
        </ChartState>
      </section>
      <section className={styles.panel} aria-labelledby="arrivals-departures-heading">
        <div className={styles.header}>
          <div>
            <h3 id="arrivals-departures-heading">Arrivals and departures</h3>
            <p>Scheduled check-ins and check-outs for the next 7 days.</p>
          </div>
        </div>
        <ChartState result={result} empty={data?.capacity === 0}>
          {data && <>
            {schedule.every(day => day.arrivals === 0 && day.departures === 0) && (
              <p className={styles.note}>No check-ins or check-outs are currently scheduled.</p>
            )}
            <div className={styles.chart}>
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={schedule} margin={{ right: 14, top: 9 }} accessibilityLayer>
                  <CartesianGrid stroke={grid} vertical={false} />
                  <XAxis dataKey="date" minTickGap={12} tick={tick} tickFormatter={formatDate} />
                  <YAxis width={33} tick={tick} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} labelFormatter={formatDate} />
                  <Legend />
                  <Bar dataKey="arrivals" name="Check-ins" fill={primary} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                  <Bar dataKey="departures" name="Check-outs" fill={secondary} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <DailyTable rows={schedule} columns={[
              { key: 'date', label: 'Date' },
              { key: 'arrivals', label: 'Check-ins', format: formatInteger },
              { key: 'departures', label: 'Check-outs', format: formatInteger },
            ]} />
          </>}
        </ChartState>
      </section>
    </div>
  );
}

export function RoomPerformance() {
  const [period, setPeriod] = useState('30');
  const [metric, setMetric] = useState('occupancy');
  const result = useAnalytics(`/reports/performance?days=${period}`);
  const data = result?.data;
  const { label, format, axis } = performanceMetrics[metric];
  const series = [{ key: 'current', label: 'Selected period' }, { key: 'previous', label: 'Previous period', dashed: true }];
  const rows = data?.days.map(day => ({ ...day, current: day.current[metric], previous: day.previous[metric] }));
  const types = data && [...data.roomTypes].sort((left, right) => (right[metric] ?? -1) - (left[metric] ?? -1));

  return (
    <section className={styles.panel} aria-labelledby="room-performance-heading">
      <div className={styles.header}>
        <div>
          <h3 id="room-performance-heading">Room performance</h3>
          <p>Recorded stays, compared with the preceding period.</p>
        </div>
        <div className={styles.controls}>
          <label className={styles.control}>
            Period
            <select value={period} onChange={event => setPeriod(event.target.value)}>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
            </select>
          </label>
          <label className={styles.control}>
            Metric
            <select value={metric} onChange={event => setMetric(event.target.value)}>
              {Object.entries(performanceMetrics).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}
            </select>
          </label>
        </div>
      </div>
      <ChartState result={result} empty={data?.current.capacity === 0}>
        {data && <>
          <dl className={styles.metrics}>
            {Object.entries(performanceMetrics).map(([key, item]) => (
              <div key={key}>
                <dt>{item.label}</dt>
                <dd>{display(data.current[key], item.format)}</dd>
                <dd className={styles.note}>Previous {display(data.previous[key], item.format)}</dd>
              </div>
            ))}
          </dl>
          {data.noShows && (
            <p className={styles.note}>
              <strong>No-shows</strong> {data.noShows.current} in the selected period · {data.noShows.previous} in the previous period
            </p>
          )}
          <p className={styles.note}>ADR is room revenue per sold night. RevPAR is room revenue per inventory night. Revenue uses booked rates for recorded stays, and capacity uses current room inventory.</p>
          {data.current.sold === 0 && data.previous.sold === 0
            ? <p className={styles.message}>No recorded stays in either period.</p>
            : <>
              <TrendChart rows={rows} series={series} format={format} axis={axis} percent={metric === 'occupancy'} />
              <DailyTable rows={rows} columns={[
                { key: 'date', label: 'Date' },
                { key: 'current', label, format },
                { key: 'previousDate', label: 'Comparable date', format: formatDate },
                { key: 'previous', label: 'Previous period', format },
              ]} />
            </>}
          <h4 className={styles.subheading}>{label} by room type</h4>
          <ul className={styles.ranking}>
            {types.map(type => (
              <li key={type.id}>
                <span>{type.name}</span>
                <span className={styles.track} aria-hidden="true">
                  <span style={{ width: `${(type[metric] ?? 0) / (metric === 'occupancy' ? 100 : types[0][metric] || 1) * 100}%` }} />
                </span>
                <strong>{display(type[metric], format)}</strong>
              </li>
            ))}
          </ul>
        </>}
      </ChartState>
    </section>
  );
}
