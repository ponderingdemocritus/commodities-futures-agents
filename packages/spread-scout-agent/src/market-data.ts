/**
 * Market Data Service
 * Handles multi-exchange price monitoring and data aggregation
 */

import type { CommodityPrice, MarketData } from './types.js';

export class MarketDataService {
  private mockData: CommodityPrice[] = [];

  /**
   * Initialize market data service with mock data
   * In production, this would connect to real exchange APIs
   */
  constructor() {
    this.initializeMockData();
  }

  /**
   * Get current market data for specified commodities and exchanges
   */
  async getMarketData(
    commodities?: string[],
    exchanges?: string[]
  ): Promise<MarketData> {
    // Filter data based on input
    let filteredData = this.mockData;

    if (commodities && commodities.length > 0) {
      filteredData = filteredData.filter(price =>
        commodities.some(c => price.symbol.includes(c))
      );
    }

    if (exchanges && exchanges.length > 0) {
      filteredData = filteredData.filter(price =>
        exchanges.includes(price.exchange)
      );
    }

    return {
      prices: filteredData,
      lastUpdate: Date.now()
    };
  }

  /**
   * Get price for a specific commodity on a specific exchange
   */
  getPrice(symbol: string, exchange: string, contractMonth?: string): CommodityPrice | undefined {
    return this.mockData.find(
      p => p.symbol === symbol &&
           p.exchange === exchange &&
           (!contractMonth || p.contractMonth === contractMonth)
    );
  }

  /**
   * Initialize mock market data
   * In production, this would be replaced with real-time data feeds
   */
  private initializeMockData(): void {
    const now = Date.now();

    // Crude Oil (CL) - Multiple exchanges and contract months
    this.mockData.push(
      { exchange: 'NYMEX', symbol: 'CL', price: 78.50, volume: 250000, timestamp: now, contractMonth: '2024-03' },
      { exchange: 'NYMEX', symbol: 'CL', price: 79.20, volume: 180000, timestamp: now, contractMonth: '2024-06' },
      { exchange: 'ICE', symbol: 'CL', price: 78.75, volume: 120000, timestamp: now, contractMonth: '2024-03' },
      { exchange: 'ICE', symbol: 'CL', price: 79.40, volume: 95000, timestamp: now, contractMonth: '2024-06' }
    );

    // Natural Gas (NG) - Calendar spread opportunities
    this.mockData.push(
      { exchange: 'NYMEX', symbol: 'NG', price: 2.85, volume: 180000, timestamp: now, contractMonth: '2024-03' },
      { exchange: 'NYMEX', symbol: 'NG', price: 3.20, volume: 150000, timestamp: now, contractMonth: '2024-06' },
      { exchange: 'ICE', symbol: 'NG', price: 2.90, volume: 90000, timestamp: now, contractMonth: '2024-03' }
    );

    // Gold (GC)
    this.mockData.push(
      { exchange: 'COMEX', symbol: 'GC', price: 2050.00, volume: 120000, timestamp: now, contractMonth: '2024-03' },
      { exchange: 'COMEX', symbol: 'GC', price: 2055.00, volume: 95000, timestamp: now, contractMonth: '2024-06' },
      { exchange: 'TOCOM', symbol: 'GC', price: 2048.00, volume: 45000, timestamp: now, contractMonth: '2024-03' }
    );

    // Silver (SI) - Inter-commodity spread with Gold
    this.mockData.push(
      { exchange: 'COMEX', symbol: 'SI', price: 23.50, volume: 85000, timestamp: now, contractMonth: '2024-03' },
      { exchange: 'COMEX', symbol: 'SI', price: 23.80, volume: 65000, timestamp: now, contractMonth: '2024-06' }
    );

    // Corn (C)
    this.mockData.push(
      { exchange: 'CBOT', symbol: 'C', price: 4.50, volume: 200000, timestamp: now, contractMonth: '2024-05' },
      { exchange: 'CBOT', symbol: 'C', price: 4.65, volume: 180000, timestamp: now, contractMonth: '2024-12' }
    );

    // Wheat (W) - Inter-commodity spread with Corn
    this.mockData.push(
      { exchange: 'CBOT', symbol: 'W', price: 5.80, volume: 150000, timestamp: now, contractMonth: '2024-05' },
      { exchange: 'CBOT', symbol: 'W', price: 5.95, volume: 130000, timestamp: now, contractMonth: '2024-12' }
    );

    // Soybeans (S)
    this.mockData.push(
      { exchange: 'CBOT', symbol: 'S', price: 12.80, volume: 175000, timestamp: now, contractMonth: '2024-05' },
      { exchange: 'CBOT', symbol: 'S', price: 13.10, volume: 155000, timestamp: now, contractMonth: '2024-11' }
    );

    // Copper (HG)
    this.mockData.push(
      { exchange: 'COMEX', symbol: 'HG', price: 3.85, volume: 95000, timestamp: now, contractMonth: '2024-03' },
      { exchange: 'COMEX', symbol: 'HG', price: 3.90, volume: 75000, timestamp: now, contractMonth: '2024-06' },
      { exchange: 'LME', symbol: 'HG', price: 3.82, volume: 55000, timestamp: now, contractMonth: '2024-03' }
    );
  }

  /**
   * Get all available exchanges
   */
  getAvailableExchanges(): string[] {
    return Array.from(new Set(this.mockData.map(p => p.exchange)));
  }

  /**
   * Get all available commodities
   */
  getAvailableCommodities(): string[] {
    return Array.from(new Set(this.mockData.map(p => p.symbol)));
  }
}
