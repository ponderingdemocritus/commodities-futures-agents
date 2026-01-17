/**
 * Tests for Calendar Spread Detection
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { CalendarSpreadDetector } from '../src/calendar-spreads';
import { MarketDataService } from '../src/market-data';

describe('CalendarSpreadDetector', () => {
  let detector: CalendarSpreadDetector;
  let marketData: MarketDataService;

  beforeEach(() => {
    detector = new CalendarSpreadDetector();
    marketData = new MarketDataService();
  });

  test('should detect calendar spreads', async () => {
    const data = await marketData.getMarketData();
    const spreads = detector.detectCalendarSpreads(data.prices);

    expect(Array.isArray(spreads)).toBe(true);
    expect(spreads.length).toBeGreaterThan(0);
  });

  test('should only return spreads above profit threshold', async () => {
    const data = await marketData.getMarketData();
    const minProfit = 100;

    const spreads = detector.detectCalendarSpreads(data.prices, minProfit);

    spreads.forEach(spread => {
      expect(spread.profitPotential).toBeGreaterThanOrEqual(minProfit);
    });
  });

  test('should sort spreads by profit potential', async () => {
    const data = await marketData.getMarketData();
    const spreads = detector.detectCalendarSpreads(data.prices, 0);

    if (spreads.length > 1) {
      for (let i = 0; i < spreads.length - 1; i++) {
        expect(spreads[i].profitPotential).toBeGreaterThanOrEqual(
          spreads[i + 1].profitPotential
        );
      }
    }
  });

  test('calendar spread should have correct structure', async () => {
    const data = await marketData.getMarketData();
    const spreads = detector.detectCalendarSpreads(data.prices, 0);

    if (spreads.length > 0) {
      const spread = spreads[0];

      expect(spread.commodity).toBeDefined();
      expect(spread.exchange).toBeDefined();
      expect(spread.nearMonth).toBeDefined();
      expect(spread.farMonth).toBeDefined();
      expect(spread.nearPrice).toBeGreaterThan(0);
      expect(spread.farPrice).toBeGreaterThan(0);
      expect(spread.spread).toBe(spread.farPrice - spread.nearPrice);
      expect(spread.spreadType).toMatch(/contango|backwardation/);
      expect(spread.profitPotential).toBeGreaterThan(0);
      expect(spread.marginRequirement).toBeGreaterThan(0);
      expect(spread.recommendedAction).toMatch(/long_spread|short_spread|hold/);
      expect(spread.timestamp).toBeGreaterThan(0);
    }
  });

  test('should correctly identify contango', async () => {
    const data = await marketData.getMarketData();
    const spreads = detector.detectCalendarSpreads(data.prices, 0);

    const contangoSpreads = spreads.filter(s => s.spreadType === 'contango');

    contangoSpreads.forEach(spread => {
      // In contango, far month price > near month price
      expect(spread.farPrice).toBeGreaterThan(spread.nearPrice);
      expect(spread.spread).toBeGreaterThan(0);
    });
  });

  test('should correctly identify backwardation', async () => {
    const data = await marketData.getMarketData();
    const spreads = detector.detectCalendarSpreads(data.prices, 0);

    const backwardationSpreads = spreads.filter(s => s.spreadType === 'backwardation');

    backwardationSpreads.forEach(spread => {
      // In backwardation, near month price > far month price
      expect(spread.nearPrice).toBeGreaterThan(spread.farPrice);
      expect(spread.spread).toBeLessThan(0);
    });
  });

  test('should calculate spread percentage', () => {
    const percentage = detector.calculateSpreadPercentage(100, 105);
    expect(percentage).toBe(5);

    const negativePercentage = detector.calculateSpreadPercentage(105, 100);
    expect(negativePercentage).toBeCloseTo(-4.76, 1);
  });

  test('should analyze spread trend', async () => {
    const data = await marketData.getMarketData();
    const spreads = detector.detectCalendarSpreads(data.prices, 0);

    if (spreads.length > 0) {
      const analysis = detector.analyzeSpreadTrend(spreads[0]);

      expect(analysis).toBeDefined();
      expect(analysis.trend).toMatch(/widening|narrowing|stable/);
      expect(analysis.confidence).toBeGreaterThan(0);
      expect(analysis.confidence).toBeLessThanOrEqual(1);
    }
  });

  test('near month should come before far month chronologically', async () => {
    const data = await marketData.getMarketData();
    const spreads = detector.detectCalendarSpreads(data.prices, 0);

    spreads.forEach(spread => {
      const nearDate = new Date(spread.nearMonth);
      const farDate = new Date(spread.farMonth);

      expect(nearDate.getTime()).toBeLessThan(farDate.getTime());
    });
  });
});
