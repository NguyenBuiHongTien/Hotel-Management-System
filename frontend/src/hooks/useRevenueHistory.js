import { useEffect, useState } from 'react';
import { reportService } from '../services/reportService';

export const revenueCurrency = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
});

export function useRevenueHistory(yearCount = 1) {
  const today = new Date().toISOString().slice(0, 10);
  const currentYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(currentYear);
  const [result, setResult] = useState(null);

  useEffect(() => {
    let active = true;
    // Pad the range because the API filters in server time and groups by UTC.
    reportService.getRevenueReport({
      fromDate: `${year - yearCount}-12-31`,
      toDate: `${year + 1}-01-01`,
    }).then(({ dailyBreakdown }) => {
      if (active) setResult({ year, yearCount, days: dailyBreakdown });
    }).catch(() => {
      if (active) setResult({ year, yearCount, error: true });
    });
    return () => { active = false; };
  }, [year, yearCount]);

  function changeYear(nextYear) {
    setResult(null);
    setYear(nextYear);
  }

  const matchingResult = result?.year === year && result.yearCount === yearCount;
  return { year, currentYear, today, changeYear, result: matchingResult ? result : null };
}

