/**
 * Calendar Spread Detection Service
 * Identifies calendar spread opportunities (same commodity, different expiration months)
 */

import type { CommodityPrice, CalendarSpread } from './types.js';

export class CalendarSpreadDetector {
  private readonly SPREAD_MARGIN_PERCENTAGE = 0.05; // 5% margin for spreads

  /**
   * Detect calendar spread opportunities
   */
  detectCalendarSpreads(
    prices: CommodityPrice[],
    minProfitThreshold: number = 50 // Minimum profit in dollars
  ): CalendarSpread[] {
    const spreads: CalendarSpread[] = [];

    // Group by exchange and commodity
    const groups = this.groupPricesByExchangeAndSymbol(prices);

    for (const [key, priceList] of groups) {
      const [exchange, symbol] = key.split('-');

      // Need at least 2 different contract months
      const contractMonths = priceList
        .filter(p => p.contractMonth)
        .sort((a, b) => {
          const dateA = new Date(a.contractMonth!).getTime();
          const dateB = new Date(b.contractMonth!).getTime();
          return dateA - dateB;
        });

      if (contractMonths.length < 2) continue;

      // Check consecutive month pairs for spread opportunities
      for (let i = 0; i < contractMonths.length - 1; i++) {
        const nearContract = contractMonths[i];
        const farContract = contractMonths[i + 1];

        const spread = farContract.price - nearContract.price;
        const spreadType = spread > 0 ? 'contango' : 'backwardation';

        // Calculate profit potential and margin
        const profitPotential = Math.abs(spread) * 1000; // Per 1000 units
        const avgPrice = (nearContract.price + farContract.price) / 2;
        const marginRequirement = avgPrice * 1000 * this.SPREAD_MARGIN_PERCENTAGE;

        // Determine recommended action based on market structure
        let recommendedAction: 'long_spread' | 'short_spread' | 'hold';

        if (spreadType === 'contango') {
          // In contango, consider shorting the spread if it's excessive
          recommendedAction = Math.abs(spread / nearContract.price) > 0.05 ? 'short_spread' : 'hold';
        } else {
          // In backwardation, consider going long the spread
          recommendedAction = Math.abs(spread / nearContract.price) > 0.03 ? 'long_spread' : 'hold';
        }

        if (profitPotential >= minProfitThreshold) {
          spreads.push({
            commodity: symbol,
            exchange,
            nearMonth: nearContract.contractMonth!,
            farMonth: farContract.contractMonth!,
            nearPrice: nearContract.price,
            farPrice: farContract.price,
            spread,
            spreadType,
            profitPotential,
            marginRequirement,
            recommendedAction,
            timestamp: Date.now()
          });
        }
      }
    }

    return spreads.sort((a, b) => b.profitPotential - a.profitPotential);
  }

  /**
   * Group prices by exchange and symbol
   */
  private groupPricesByExchangeAndSymbol(prices: CommodityPrice[]): Map<string, CommodityPrice[]> {
    const groups = new Map<string, CommodityPrice[]>();

    for (const price of prices) {
      const key = `${price.exchange}-${price.symbol}`;
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(price);
    }

    return groups;
  }

  /**
   * Calculate spread percentage
   */
  calculateSpreadPercentage(nearPrice: number, farPrice: number): number {
    return ((farPrice - nearPrice) / nearPrice) * 100;
  }

  /**
   * Analyze spread trend (would use historical data in production)
   */
  analyzeSpreadTrend(spread: CalendarSpread): {
    trend: 'widening' | 'narrowing' | 'stable';
    confidence: number;
  } {
    // Mock implementation - would use historical data in production
    const spreadPercentage = Math.abs(this.calculateSpreadPercentage(spread.nearPrice, spread.farPrice));

    return {
      trend: spreadPercentage > 5 ? 'widening' : spreadPercentage < 2 ? 'narrowing' : 'stable',
      confidence: 0.7
    };
  }
}
