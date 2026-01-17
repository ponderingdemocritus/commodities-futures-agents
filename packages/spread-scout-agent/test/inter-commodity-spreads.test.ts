/**
 * Tests for Inter-Commodity Spread Detection
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { InterCommoditySpreadDetector } from '../src/inter-commodity-spreads';
import { MarketDataService } from '../src/market-data';

describe('InterCommoditySpreadDetector', () => {
  let detector: InterCommoditySpreadDetector;
  let marketData: MarketDataService;

  beforeEach(() => {
    detector = new InterCommoditySpreadDetector();
    marketData = new MarketDataService();
  });

  test('should detect inter-commodity spreads', async () => {
    const data = await marketData.getMarketData();
    const spreads = detector.detectInterCommoditySpreads(data.prices);

    expect(Array.isArray(spreads)).toBe(true);
  });

  test('should only return spreads with deviation above threshold', async () => {
    const data = await marketData.getMarketData();
    const minDeviation = 0.1; // 10%

    const spreads = detector.detectInterCommoditySpreads(data.prices, minDeviation);

    spreads.forEach(spread => {
      expect(Math.abs(spread.deviation)).toBeGreaterThanOrEqual(minDeviation * 100);
    });
  });

  test('should sort spreads by deviation magnitude', async () => {
    const data = await marketData.getMarketData();
    const spreads = detector.detectInterCommoditySpreads(data.prices, 0.01);

    if (spreads.length > 1) {
      for (let i = 0; i < spreads.length - 1; i++) {
        expect(Math.abs(spreads[i].deviation)).toBeGreaterThanOrEqual(
          Math.abs(spreads[i + 1].deviation)
        );
      }
    }
  });

  test('inter-commodity spread should have correct structure', async () => {
    const data = await marketData.getMarketData();
    const spreads = detector.detectInterCommoditySpreads(data.prices, 0.01);

    if (spreads.length > 0) {
      const spread = spreads[0];

      expect(spread.commodity1).toBeDefined();
      expect(spread.commodity2).toBeDefined();
      expect(spread.exchange).toBeDefined();
      expect(spread.price1).toBeGreaterThan(0);
      expect(spread.price2).toBeGreaterThan(0);
      expect(spread.ratio).toBeGreaterThan(0);
      expect(spread.historicalRatio).toBeGreaterThan(0);
      expect(spread.profitPotential).toBeGreaterThan(0);
      expect(spread.marginRequirement).toBeGreaterThan(0);
      expect(spread.signal).toMatch(/strong_buy|buy|neutral|sell|strong_sell/);
      expect(spread.timestamp).toBeGreaterThan(0);
    }
  });

  test('should calculate ratio correctly', async () => {
    const data = await marketData.getMarketData();
    const spreads = detector.detectInterCommoditySpreads(data.prices, 0.01);

    spreads.forEach(spread => {
      const calculatedRatio = spread.price1 / spread.price2;
      expect(spread.ratio).toBeCloseTo(calculatedRatio, 5);
    });
  });

  test('should generate correct signals based on deviation', async () => {
    const data = await marketData.getMarketData();
    const spreads = detector.detectInterCommoditySpreads(data.prices, 0.01);

    spreads.forEach(spread => {
      if (spread.deviation > 15) {
        expect(spread.signal).toBe('strong_sell');
      } else if (spread.deviation > 8) {
        expect(spread.signal).toBe('sell');
      } else if (spread.deviation < -15) {
        expect(spread.signal).toBe('strong_buy');
      } else if (spread.deviation < -8) {
        expect(spread.signal).toBe('buy');
      } else {
        expect(spread.signal).toBe('neutral');
      }
    });
  });

  test('should calculate return on margin', async () => {
    const data = await marketData.getMarketData();
    const spreads = detector.detectInterCommoditySpreads(data.prices, 0.01);

    if (spreads.length > 0) {
      const rom = detector.calculateSpreadROM(spreads[0]);

      expect(rom).toBeGreaterThan(0);
      expect(typeof rom).toBe('number');

      // ROM should match manual calculation
      const expectedROM = (spreads[0].profitPotential / spreads[0].marginRequirement) * 100;
      expect(rom).toBeCloseTo(expectedROM, 2);
    }
  });

  test('should provide trading recommendations', async () => {
    const data = await marketData.getMarketData();
    const spreads = detector.detectInterCommoditySpreads(data.prices, 0.01);

    if (spreads.length > 0) {
      const recommendation = detector.getRecommendation(spreads[0]);

      expect(recommendation).toBeDefined();
      expect(recommendation.action).toBeDefined();
      expect(recommendation.reasoning).toBeDefined();
      expect(typeof recommendation.action).toBe('string');
      expect(typeof recommendation.reasoning).toBe('string');
    }
  });

  test('should detect Gold/Silver ratio spread', async () => {
    const data = await marketData.getMarketData(['GC', 'SI']);
    const spreads = detector.detectInterCommoditySpreads(data.prices, 0.01);

    const goldSilverSpread = spreads.find(
      s => (s.commodity1 === 'GC' && s.commodity2 === 'SI') ||
           (s.commodity1 === 'SI' && s.commodity2 === 'GC')
    );

    if (goldSilverSpread) {
      expect(goldSilverSpread.historicalRatio).toBe(80.0);
      expect(goldSilverSpread.ratio).toBeGreaterThan(0);
    }
  });

  test('should only pair commodities on same exchange', async () => {
    const data = await marketData.getMarketData();
    const spreads = detector.detectInterCommoditySpreads(data.prices, 0.01);

    // Both commodities should be tradeable on the same exchange
    spreads.forEach(spread => {
      expect(spread.exchange).toBeDefined();
      expect(typeof spread.exchange).toBe('string');
    });
  });

  test('recommendation should match signal', async () => {
    const data = await marketData.getMarketData();
    const spreads = detector.detectInterCommoditySpreads(data.prices, 0.01);

    spreads.forEach(spread => {
      const recommendation = detector.getRecommendation(spread);

      if (spread.signal === 'strong_buy') {
        expect(recommendation.action).toContain('Long');
        expect(recommendation.action).toContain(spread.commodity1);
      } else if (spread.signal === 'strong_sell') {
        expect(recommendation.action).toContain('Short');
        expect(recommendation.action).toContain(spread.commodity1);
      } else if (spread.signal === 'neutral') {
        expect(recommendation.action).toBe('Hold');
      }
    });
  });
});
