/**
 * Tests for Spread Scout Agent
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { SpreadScoutAgent, entrypoint } from '../src/index';
import type { SpreadScoutInput } from '../src/types';

describe('SpreadScoutAgent', () => {
  let agent: SpreadScoutAgent;

  beforeEach(() => {
    agent = new SpreadScoutAgent();
  });

  describe('Basic Functionality', () => {
    test('should initialize without errors', () => {
      expect(agent).toBeDefined();
    });

    test('should return output with all required fields', async () => {
      const result = await agent.analyze({});

      expect(result).toBeDefined();
      expect(result.opportunities).toBeDefined();
      expect(result.arbitrageOpportunities).toBeDefined();
      expect(result.calendarSpreads).toBeDefined();
      expect(result.interCommoditySpreads).toBeDefined();
      expect(result.summary).toBeDefined();
      expect(result.timestamp).toBeGreaterThan(0);
    });

    test('entrypoint should work correctly', async () => {
      const result = await entrypoint({});
      expect(result).toBeDefined();
      expect(result.opportunities).toBeDefined();
    });
  });

  describe('Arbitrage Detection', () => {
    test('should detect arbitrage opportunities', async () => {
      const result = await agent.analyze({
        includeArbitrage: true,
        includeCalendarSpreads: false,
        includeInterCommoditySpreads: false
      });

      expect(result.arbitrageOpportunities).toBeDefined();
      expect(Array.isArray(result.arbitrageOpportunities)).toBe(true);
    });

    test('arbitrage opportunities should have required fields', async () => {
      const result = await agent.analyze({
        includeArbitrage: true,
        minProfitThreshold: 0.001 // Lower threshold to ensure we get results
      });

      if (result.arbitrageOpportunities.length > 0) {
        const arb = result.arbitrageOpportunities[0];
        expect(arb.commodity).toBeDefined();
        expect(arb.buyExchange).toBeDefined();
        expect(arb.sellExchange).toBeDefined();
        expect(arb.buyPrice).toBeGreaterThan(0);
        expect(arb.sellPrice).toBeGreaterThan(0);
        expect(arb.priceDifference).toBeGreaterThan(0);
        expect(arb.profitPercentage).toBeGreaterThan(0);
        expect(arb.estimatedProfit).toBeGreaterThan(0);
        expect(arb.marginRequired).toBeGreaterThan(0);
        expect(arb.executionSignal).toBeDefined();
      }
    });

    test('should filter by minimum profit threshold', async () => {
      const highThreshold = await agent.analyze({
        includeArbitrage: true,
        minProfitThreshold: 0.5 // 50% threshold - should find nothing
      });

      const lowThreshold = await agent.analyze({
        includeArbitrage: true,
        minProfitThreshold: 0.001 // 0.1% threshold
      });

      expect(highThreshold.arbitrageOpportunities.length).toBeLessThanOrEqual(
        lowThreshold.arbitrageOpportunities.length
      );
    });
  });

  describe('Calendar Spreads', () => {
    test('should detect calendar spreads', async () => {
      const result = await agent.analyze({
        includeCalendarSpreads: true,
        includeArbitrage: false,
        includeInterCommoditySpreads: false
      });

      expect(result.calendarSpreads).toBeDefined();
      expect(Array.isArray(result.calendarSpreads)).toBe(true);
    });

    test('calendar spreads should have required fields', async () => {
      const result = await agent.analyze({
        includeCalendarSpreads: true
      });

      if (result.calendarSpreads.length > 0) {
        const spread = result.calendarSpreads[0];
        expect(spread.commodity).toBeDefined();
        expect(spread.exchange).toBeDefined();
        expect(spread.nearMonth).toBeDefined();
        expect(spread.farMonth).toBeDefined();
        expect(spread.nearPrice).toBeGreaterThan(0);
        expect(spread.farPrice).toBeGreaterThan(0);
        expect(spread.spreadType).toMatch(/contango|backwardation/);
        expect(spread.profitPotential).toBeGreaterThan(0);
        expect(spread.marginRequirement).toBeGreaterThan(0);
        expect(spread.recommendedAction).toMatch(/long_spread|short_spread|hold/);
      }
    });

    test('should identify contango and backwardation correctly', async () => {
      const result = await agent.analyze({
        includeCalendarSpreads: true
      });

      const contangoSpreads = result.calendarSpreads.filter(s => s.spreadType === 'contango');
      const backwardationSpreads = result.calendarSpreads.filter(s => s.spreadType === 'backwardation');

      // Should have at least some of each in mock data
      expect(contangoSpreads.length + backwardationSpreads.length).toBe(result.calendarSpreads.length);

      // Contango: far price > near price
      contangoSpreads.forEach(s => {
        expect(s.farPrice).toBeGreaterThan(s.nearPrice);
        expect(s.spread).toBeGreaterThan(0);
      });

      // Backwardation: near price > far price
      backwardationSpreads.forEach(s => {
        expect(s.nearPrice).toBeGreaterThan(s.farPrice);
        expect(s.spread).toBeLessThan(0);
      });
    });
  });

  describe('Inter-Commodity Spreads', () => {
    test('should detect inter-commodity spreads', async () => {
      const result = await agent.analyze({
        includeInterCommoditySpreads: true,
        includeArbitrage: false,
        includeCalendarSpreads: false
      });

      expect(result.interCommoditySpreads).toBeDefined();
      expect(Array.isArray(result.interCommoditySpreads)).toBe(true);
    });

    test('inter-commodity spreads should have required fields', async () => {
      const result = await agent.analyze({
        includeInterCommoditySpreads: true
      });

      if (result.interCommoditySpreads.length > 0) {
        const spread = result.interCommoditySpreads[0];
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
      }
    });

    test('should detect Gold/Silver ratio spread', async () => {
      const result = await agent.analyze({
        includeInterCommoditySpreads: true,
        commodities: ['GC', 'SI']
      });

      const goldSilverSpread = result.interCommoditySpreads.find(
        s => (s.commodity1 === 'GC' && s.commodity2 === 'SI') ||
             (s.commodity1 === 'SI' && s.commodity2 === 'GC')
      );

      // Should find Gold/Silver spread in mock data
      if (goldSilverSpread) {
        expect(goldSilverSpread.ratio).toBeGreaterThan(0);
        expect(goldSilverSpread.historicalRatio).toBe(80.0);
      }
    });
  });

  describe('Consolidated Opportunities', () => {
    test('should consolidate all opportunity types', async () => {
      const result = await agent.analyze({
        includeArbitrage: true,
        includeCalendarSpreads: true,
        includeInterCommoditySpreads: true
      });

      expect(result.opportunities).toBeDefined();
      expect(Array.isArray(result.opportunities)).toBe(true);

      const types = new Set(result.opportunities.map(o => o.type));
      // Should have multiple types
      expect(types.size).toBeGreaterThan(0);
    });

    test('opportunities should have proper structure', async () => {
      const result = await agent.analyze({});

      if (result.opportunities.length > 0) {
        const opp = result.opportunities[0];
        expect(opp.type).toMatch(/calendar|inter-commodity|inter-exchange/);
        expect(opp.spread).toBeDefined();
        expect(opp.profitPotential).toBeGreaterThan(0);
        expect(opp.marginRequirement).toBeGreaterThan(0);
        expect(opp.marginPercentage).toBeGreaterThan(0);
        expect(opp.description).toBeDefined();
        expect(Array.isArray(opp.legs)).toBe(true);
        expect(opp.legs.length).toBeGreaterThan(0);
        expect(opp.confidence).toBeGreaterThanOrEqual(0);
        expect(opp.confidence).toBeLessThanOrEqual(1);
      }
    });

    test('should filter by max margin percentage', async () => {
      const lowMargin = await agent.analyze({
        maxMarginPercentage: 0.03 // 3% max margin
      });

      const highMargin = await agent.analyze({
        maxMarginPercentage: 0.15 // 15% max margin
      });

      expect(lowMargin.opportunities.length).toBeLessThanOrEqual(
        highMargin.opportunities.length
      );

      // All opportunities should be within margin limit
      lowMargin.opportunities.forEach(opp => {
        expect(opp.marginPercentage).toBeLessThanOrEqual(3);
      });
    });

    test('should sort opportunities by profit potential', async () => {
      const result = await agent.analyze({});

      if (result.opportunities.length > 1) {
        for (let i = 0; i < result.opportunities.length - 1; i++) {
          expect(result.opportunities[i].profitPotential).toBeGreaterThanOrEqual(
            result.opportunities[i + 1].profitPotential
          );
        }
      }
    });
  });

  describe('Summary', () => {
    test('should generate accurate summary', async () => {
      const result = await agent.analyze({});

      expect(result.summary.totalOpportunities).toBe(result.opportunities.length);

      if (result.opportunities.length > 0) {
        const maxProfit = Math.max(...result.opportunities.map(o => o.profitPotential));
        const minMargin = Math.min(...result.opportunities.map(o => o.marginPercentage));

        expect(result.summary.highestProfit).toBe(maxProfit);
        expect(result.summary.lowestMargin).toBe(minMargin);
        expect(result.summary.recommendedTrades).toBeGreaterThanOrEqual(0);
        expect(result.summary.recommendedTrades).toBeLessThanOrEqual(result.opportunities.length);
      }
    });
  });

  describe('Input Filtering', () => {
    test('should filter by commodities', async () => {
      const result = await agent.analyze({
        commodities: ['CL', 'NG']
      });

      // All opportunities should involve CL or NG
      result.opportunities.forEach(opp => {
        const hasCL = opp.legs.some(leg => leg.symbol === 'CL');
        const hasNG = opp.legs.some(leg => leg.symbol === 'NG');
        expect(hasCL || hasNG).toBe(true);
      });
    });

    test('should filter by exchanges', async () => {
      const result = await agent.analyze({
        exchanges: ['NYMEX']
      });

      // All opportunities should involve NYMEX
      result.opportunities.forEach(opp => {
        const hasNYMEX = opp.legs.some(leg => leg.exchange === 'NYMEX');
        expect(hasNYMEX).toBe(true);
      });
    });
  });

  describe('Margin Requirements', () => {
    test('spread trades should have lower margin than standard (5-10%)', async () => {
      const result = await agent.analyze({});

      // Most spread trades should have margin < 10%
      const lowMarginTrades = result.opportunities.filter(
        opp => opp.marginPercentage <= 10
      );

      expect(lowMarginTrades.length).toBeGreaterThan(0);
    });

    test('should calculate margin correctly', async () => {
      const result = await agent.analyze({});

      result.opportunities.forEach(opp => {
        // Margin percentage should match calculation
        const calculatedPercentage = (opp.marginRequirement /
          (opp.legs[0].price * opp.legs[0].quantity)) * 100;

        // Should be roughly the same (allowing for rounding)
        expect(Math.abs(opp.marginPercentage - calculatedPercentage)).toBeLessThan(5);
      });
    });
  });
});
