import { describe, expect, it } from 'vitest';

import { DEFAULT_WEEKLY_HOURS, intersectHours, weeklyHoursSummary } from '@/domain/schedule';

describe('weekly hours summary', () => {
  it('joins consecutive days with the same hours', () => {
    expect(weeklyHoursSummary(DEFAULT_WEEKLY_HOURS)).toBe(
      'seg a sex 08:00 às 21:00 · sáb 08:00 às 12:00',
    );
  });

  it('names single days and pairs', () => {
    const weekly = new Map([
      [1, { opening: '13:00', closing: '18:00' }],
      [2, { opening: '13:00', closing: '18:00' }],
      [4, { opening: '08:00', closing: '12:00' }],
    ]);
    expect(weeklyHoursSummary(weekly)).toBe('seg e ter 13:00 às 18:00 · qui 08:00 às 12:00');
    expect(weeklyHoursSummary(new Map())).toBe('fechado todos os dias');
  });
});

describe('room hours inside the campus hours', () => {
  it('never opens before or closes after the campus', () => {
    const own = new Map([
      [1, { opening: '07:00', closing: '12:00' }],
      [6, { opening: '10:00', closing: '18:00' }],
      [7, { opening: '08:00', closing: '12:00' }],
    ]);
    expect(weeklyHoursSummary(intersectHours(DEFAULT_WEEKLY_HOURS, own))).toBe(
      'seg 08:00 às 12:00 · sáb 10:00 às 12:00',
    );
  });
});
