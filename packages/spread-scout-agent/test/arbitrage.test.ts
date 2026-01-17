/**
 * Tests for Arbitrage Detection
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { ArbitrageDetector } from '../src/arbitrage';
import { MarketDataService } from '../src/market-data';

describe('ArbitrageDetector', () => {
  let detector: ArbitrageDetector;
  let marketData: MarketDataService;

  beforeEach(() => {
    detector = new ArbitrageDetector();
    marketData = new MarketDataService();
  });

  test('should detect arbitrage opportunities', async () => {
    const data = await marketData.getMarketData();
    const opportunities = detector.detectArbitrage(data.prices);

    expect(Array.isArray(opportunities)).toBe(true);
  });

  test('should only return opportunities above profit threshold', async () => {
    const data = await marketData.getMarketData();
    const minThreshold = 0.01; // 1%

    const opportunities = detector.detectArbitrage(data.prices, minThreshold);

    opportunities.forEach(opp => {
      expect(opp.profitPercentage).toBeGreaterThanOrEqual(minThreshold * 100);
    });
  });

  test('should sort opportunities by profit percentage', async () => {
    const data = await marketData.getMarketData();
    const opportunities = detector.detectArbitrage(data.prices, 0.001);

    if (opportunities.length > 1) {
      for (let i = 0; i < opportunities.length - 1; i++) {
        expect(opportunities[i].profitPercentage).toBeGreaterThanOrEqual(
          opportunities[i + 1].profitPercentage
        );
      }
    }
  });

  test('arbitrage opportunity should have correct structure', async () => {
    const data = await marketData.getMarketData();
    const opportunities = detector.detectArbitrage(data.prices, 0.001);

    if (opportunities.length > 0) {
      const opp = opportunities[0];

      expect(opp.commodity).toBeDefined();
      expect(opp.buyExchange).toBeDefined();
      expect(opp.sellExchange).toBeDefined();
      expect(opp.buyPrice).toBeGreaterThan(0);
      expect(opp.sellPrice).toBeGreaterThan(opp.buyPrice);
      expect(opp.priceDifference).toBe(opp.sellPrice - opp.buyPrice);
      expect(opp.profitPercentage).toBeGreaterThan(0);
      expect(opp.estimatedProfit).toBeGreaterThan(0);
      expect(opp.marginRequired).toBeGreaterThan(0);
      expect(opp.executionSignal).toMatch(/strong_buy|buy|neutral|sell|strong_sell/);
      expect(opp.timestamp).toBeGreaterThan(0);
    }
  });

  test('should calculate execution signals correctly', async () => {
    const data = await marketData.getMarketData();
    const opportunities = detector.detectArbitrage(data.prices, 0.001);

    opportunities.forEach(opp => {
      if (opp.profitPercentage >= 2.0) {
        expect(opp.executionSignal).toBe('strong_buy');
      } else if (opp.profitPercentage >= 1.0) {
        expect(opp.executionSignal).toBe('buy');
      } else if (opp.profitPercentage >= 0.5) {
        expect(['neutral', 'buy']).toContain(opp.executionSignal);
      }
    });
  });

  test('should calculate risk score', async () => {
    const data = await marketData.getMarketData();
    const opportunities = detector.detectArbitrage(data.prices, 0.001);

    if (opportunities.length > 0) {
      const opp = opportunities[0];
      const riskScore = detector.calculateRiskScore(opp);

      expect(riskScore).toBeGreaterThan(0);
      expect(typeof riskScore).toBe('number');
    }
  });

  test('should detect cross-exchange opportunities for same commodity', async () => {
    const data = await marketData.getMarketData();
    const opportunities = detector.detectArbitrage(data.prices, 0.001);

    opportunities.forEach(opp => {
      // Buy and sell exchanges should be different
      expect(opp.buyExchange).not.toBe(opp.sellExchange);
    });
  });
});
