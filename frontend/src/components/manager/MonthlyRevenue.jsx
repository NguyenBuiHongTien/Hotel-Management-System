import React from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { revenueCurrency, useRevenueHistory } from '../../hooks/useRevenueHistory';
import RevenueChartPanel from './RevenueChartPanel';
import styles from '../../styles/QuarterlyRevenue.module.css';

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

export default function MonthlyRevenue() {
  const history = useRevenueHistory();
  const { year, currentYear, today, result } = history;
  const currentMonth = Number(today.slice(5, 7)) - 1;
  const data = months.map((month, index) => ({
    month,
    revenue: year === currentYear && index > currentMonth ? null : 0,
  }));

  for (const day of result?.days || []) {
    if (day._id.startsWith(`${year}-`) && day._id <= today) {
      data[Number(day._id.slice(5, 7)) - 1].revenue += day.totalRevenue;
    }
  }

  return (
    <RevenueChartPanel title="Monthly revenue trend" history={history}>
      {result?.days && (
        <>
          {year === currentYear && <p className={styles.partial}>{months[currentMonth]} revenue is shown through today.</p>}
          <div className={styles.lineChart}>
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart data={data} accessibilityLayer>
                <CartesianGrid stroke="var(--dash-border)" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} minTickGap={10} />
                <YAxis width={42} tick={{ fontSize: 11 }} tickFormatter={(value) => compact.format(value)} />
                <Tooltip formatter={(value) => [revenueCurrency.format(value), 'Revenue']} />
                <Line dataKey="revenue" stroke="var(--dash-gold)" strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <details className={styles.values}>
            <summary>View monthly amounts</summary>
            <dl>
              {data.map(({ month, revenue }) => (
                <div key={month}><dt>{month}</dt><dd>{revenue == null ? 'Upcoming' : revenueCurrency.format(revenue)}</dd></div>
              ))}
            </dl>
          </details>
        </>
      )}
    </RevenueChartPanel>
  );
}

