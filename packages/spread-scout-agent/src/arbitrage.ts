/**
 * Arbitrage Detection Service
 * Identifies cross-exchange arbitrage opportunities
 */

import type { CommodityPrice, ArbitrageOpportunity } from './types.js';

export class ArbitrageDetector {
  private readonly STANDARD_MARGIN_PERCENTAGE = 0.10; // 10% for standard contracts
  private readonly SPREAD_MARGIN_PERCENTAGE = 0.075; // 7.5% for spread trades

  /**
   * Detect arbitrage opportunities across exchanges
   */
  detectArbitrage(
    prices: CommodityPrice[],
    minProfitThreshold: number = 0.005 // 0.5% minimum profit
  ): ArbitrageOpportunity[] {
    const opportunities: ArbitrageOpportunity[] = [];

    // Group prices by commodity and contract month
    const priceGroups = this.groupPricesBySymbolAndMonth(prices);

    for (const [key, priceList] of priceGroups) {
      if (priceList.length < 2) continue;

      // Sort by price to find cheapest buy and highest sell
      const sortedPrices = [...priceList].sort((a, b) => a.price - b.price);
      const buyPrice = sortedPrices[0];
      const sellPrice = sortedPrices[sortedPrices.length - 1];

      const priceDifference = sellPrice.price - buyPrice.price;
      const profitPercentage = priceDifference / buyPrice.price;

      // Only consider if profit exceeds threshold
      if (profitPercentage >= minProfitThreshold) {
        const estimatedProfit = priceDifference * 1000; // Assuming 1000 unit contracts
        const marginRequired = buyPrice.price * 1000 * this.SPREAD_MARGIN_PERCENTAGE;

        opportunities.push({
          commodity: buyPrice.symbol,
          buyExchange: buyPrice.exchange,
          sellExchange: sellPrice.exchange,
          buyPrice: buyPrice.price,
          sellPrice: sellPrice.price,
          priceDifference,
          profitPercentage: profitPercentage * 100,
          estimatedProfit,
          marginRequired,
          executionSignal: this.getExecutionSignal(profitPercentage),
          timestamp: Date.now()
        });
      }
    }

    return opportunities.sort((a, b) => b.profitPercentage - a.profitPercentage);
  }

  /**
   * Group prices by symbol and contract month
   */
  private groupPricesBySymbolAndMonth(prices: CommodityPrice[]): Map<string, CommodityPrice[]> {
    const groups = new Map<string, CommodityPrice[]>();

    for (const price of prices) {
      const key = `${price.symbol}-${price.contractMonth || 'spot'}`;
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(price);
    }

    return groups;
  }

  /**
   * Determine execution signal based on profit percentage
   */
  private getExecutionSignal(profitPercentage: number): 'strong_buy' | 'buy' | 'neutral' | 'sell' | 'strong_sell' {
    if (profitPercentage >= 0.02) return 'strong_buy'; // 2%+
    if (profitPercentage >= 0.01) return 'buy'; // 1-2%
    if (profitPercentage >= 0.005) return 'neutral'; // 0.5-1%
    return 'sell'; // Below threshold
  }

  /**
   * Calculate risk-adjusted profit score
   */
  calculateRiskScore(opportunity: ArbitrageOpportunity): number {
    const profitScore = opportunity.profitPercentage;
    const marginEfficiency = (opportunity.estimatedProfit / opportunity.marginRequired) * 100;
    const volumeScore = 1; // Would be based on actual volume in production

    return (profitScore * 0.5) + (marginEfficiency * 0.3) + (volumeScore * 0.2);
  }
}
