/**
 * Inter-Commodity Spread Detection Service
 * Identifies spread opportunities between related commodities
 */

import type { CommodityPrice, InterCommoditySpread } from './types.js';

export class InterCommoditySpreadDetector {
  private readonly SPREAD_MARGIN_PERCENTAGE = 0.06; // 6% margin for inter-commodity spreads

  // Common commodity pairs with historical ratios
  private readonly COMMODITY_PAIRS = new Map<string, { pair: [string, string]; historicalRatio: number }>([
    ['GC-SI', { pair: ['GC', 'SI'], historicalRatio: 80.0 }], // Gold/Silver ratio
    ['C-W', { pair: ['C', 'W'], historicalRatio: 0.78 }], // Corn/Wheat ratio
    ['CL-NG', { pair: ['CL', 'NG'], historicalRatio: 27.5 }], // Crude/NatGas ratio
    ['HG-GC', { pair: ['HG', 'GC'], historicalRatio: 0.00188 }], // Copper/Gold ratio
  ]);

  /**
   * Detect inter-commodity spread opportunities
   */
  detectInterCommoditySpreads(
    prices: CommodityPrice[],
    minDeviationThreshold: number = 0.05 // 5% deviation from historical ratio
  ): InterCommoditySpread[] {
    const spreads: InterCommoditySpread[] = [];

    for (const [pairKey, pairInfo] of this.COMMODITY_PAIRS) {
      const [symbol1, symbol2] = pairInfo.pair;

      // Find prices for both commodities on the same exchange
      const exchanges = this.getCommonExchanges(prices, symbol1, symbol2);

      for (const exchange of exchanges) {
        const price1 = this.findPrice(prices, symbol1, exchange);
        const price2 = this.findPrice(prices, symbol2, exchange);

        if (!price1 || !price2) continue;

        const currentRatio = price1.price / price2.price;
        const deviation = (currentRatio - pairInfo.historicalRatio) / pairInfo.historicalRatio;

        // Only consider if deviation exceeds threshold
        if (Math.abs(deviation) >= minDeviationThreshold) {
          const avgPrice = (price1.price + price2.price) / 2;
          const marginRequirement = avgPrice * 1000 * this.SPREAD_MARGIN_PERCENTAGE;
          const profitPotential = Math.abs(deviation) * avgPrice * 1000;

          spreads.push({
            commodity1: symbol1,
            commodity2: symbol2,
            exchange,
            price1: price1.price,
            price2: price2.price,
            ratio: currentRatio,
            historicalRatio: pairInfo.historicalRatio,
            deviation: deviation * 100,
            profitPotential,
            marginRequirement,
            signal: this.getSpreadSignal(deviation),
            timestamp: Date.now()
          });
        }
      }
    }

    return spreads.sort((a, b) => Math.abs(b.deviation) - Math.abs(a.deviation));
  }

  /**
   * Find common exchanges for two commodities
   */
  private getCommonExchanges(prices: CommodityPrice[], symbol1: string, symbol2: string): string[] {
    const exchanges1 = new Set(
      prices.filter(p => p.symbol === symbol1).map(p => p.exchange)
    );
    const exchanges2 = new Set(
      prices.filter(p => p.symbol === symbol2).map(p => p.exchange)
    );

    return Array.from(exchanges1).filter(e => exchanges2.has(e));
  }

  /**
   * Find price for a commodity on a specific exchange
   */
  private findPrice(prices: CommodityPrice[], symbol: string, exchange: string): CommodityPrice | undefined {
    // Prefer spot or nearest contract month
    return prices.find(p => p.symbol === symbol && p.exchange === exchange);
  }

  /**
   * Get trading signal based on deviation from historical ratio
   */
  private getSpreadSignal(deviation: number): 'strong_buy' | 'buy' | 'neutral' | 'sell' | 'strong_sell' {
    if (deviation > 0.15) return 'strong_sell'; // Ratio too high, sell spread
    if (deviation > 0.08) return 'sell';
    if (deviation < -0.15) return 'strong_buy'; // Ratio too low, buy spread
    if (deviation < -0.08) return 'buy';
    return 'neutral';
  }

  /**
   * Calculate spread return on margin
   */
  calculateSpreadROM(spread: InterCommoditySpread): number {
    return (spread.profitPotential / spread.marginRequirement) * 100;
  }

  /**
   * Get trading recommendation
   */
  getRecommendation(spread: InterCommoditySpread): {
    action: string;
    reasoning: string;
  } {
    const rom = this.calculateSpreadROM(spread);

    if (spread.signal === 'strong_buy') {
      return {
        action: `Long ${spread.commodity1}, Short ${spread.commodity2}`,
        reasoning: `Ratio ${spread.ratio.toFixed(2)} is ${Math.abs(spread.deviation).toFixed(1)}% below historical average. Expected mean reversion. ROM: ${rom.toFixed(1)}%`
      };
    } else if (spread.signal === 'strong_sell') {
      return {
        action: `Short ${spread.commodity1}, Long ${spread.commodity2}`,
        reasoning: `Ratio ${spread.ratio.toFixed(2)} is ${Math.abs(spread.deviation).toFixed(1)}% above historical average. Expected mean reversion. ROM: ${rom.toFixed(1)}%`
      };
    }

    return {
      action: 'Hold',
      reasoning: `Ratio ${spread.ratio.toFixed(2)} is within normal range of historical average ${spread.historicalRatio.toFixed(2)}`
    };
  }
}
