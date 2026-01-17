/**
 * Tests for Market Data Service
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { MarketDataService } from '../src/market-data';

describe('MarketDataService', () => {
  let service: MarketDataService;

  beforeEach(() => {
    service = new MarketDataService();
  });

  test('should initialize with mock data', () => {
    expect(service).toBeDefined();
    const exchanges = service.getAvailableExchanges();
    expect(exchanges.length).toBeGreaterThan(0);
  });

  test('should return market data', async () => {
    const data = await service.getMarketData();
    expect(data).toBeDefined();
    expect(data.prices).toBeDefined();
    expect(Array.isArray(data.prices)).toBe(true);
    expect(data.prices.length).toBeGreaterThan(0);
    expect(data.lastUpdate).toBeGreaterThan(0);
  });

  test('should filter by commodities', async () => {
    const data = await service.getMarketData(['CL']);
    data.prices.forEach(price => {
      expect(price.symbol).toContain('CL');
    });
  });

  test('should filter by exchanges', async () => {
    const data = await service.getMarketData(undefined, ['NYMEX']);
    data.prices.forEach(price => {
      expect(price.exchange).toBe('NYMEX');
    });
  });

  test('should get specific price', () => {
    const price = service.getPrice('CL', 'NYMEX', '2024-03');
    expect(price).toBeDefined();
    if (price) {
      expect(price.symbol).toBe('CL');
      expect(price.exchange).toBe('NYMEX');
      expect(price.contractMonth).toBe('2024-03');
    }
  });

  test('should list available exchanges', () => {
    const exchanges = service.getAvailableExchanges();
    expect(Array.isArray(exchanges)).toBe(true);
    expect(exchanges.length).toBeGreaterThan(0);
    expect(exchanges).toContain('NYMEX');
    expect(exchanges).toContain('COMEX');
  });

  test('should list available commodities', () => {
    const commodities = service.getAvailableCommodities();
    expect(Array.isArray(commodities)).toBe(true);
    expect(commodities.length).toBeGreaterThan(0);
    expect(commodities).toContain('CL');
    expect(commodities).toContain('GC');
  });

  test('price data should have required fields', async () => {
    const data = await service.getMarketData();
    const price = data.prices[0];

    expect(price.exchange).toBeDefined();
    expect(price.symbol).toBeDefined();
    expect(price.price).toBeGreaterThan(0);
    expect(price.volume).toBeGreaterThan(0);
    expect(price.timestamp).toBeGreaterThan(0);
  });
});
