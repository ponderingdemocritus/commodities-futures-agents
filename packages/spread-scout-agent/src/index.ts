/**
 * Spread Scout Agent
 * Identifies arbitrage opportunities and profitable spread trades across multiple commodity exchanges
 */

import type {
  SpreadScoutInput,
  SpreadScoutOutput,
  SpreadOpportunity,
  SpreadLeg
} from './types.js';
import { MarketDataService } from './market-data.js';
import { ArbitrageDetector } from './arbitrage.js';
import { CalendarSpreadDetector } from './calendar-spreads.js';
import { InterCommoditySpreadDetector } from './inter-commodity-spreads.js';

export class SpreadScoutAgent {
  private marketData: MarketDataService;
  private arbitrageDetector: ArbitrageDetector;
  private calendarDetector: CalendarSpreadDetector;
  private interCommodityDetector: InterCommoditySpreadDetector;

  constructor() {
    this.marketData = new MarketDataService();
    this.arbitrageDetector = new ArbitrageDetector();
    this.calendarDetector = new CalendarSpreadDetector();
    this.interCommodityDetector = new InterCommoditySpreadDetector();
  }

  /**
   * Main entrypoint for the agent
   */
  async analyze(input: SpreadScoutInput = {}): Promise<SpreadScoutOutput> {
    const {
      commodities,
      exchanges,
      minProfitThreshold = 0.005,
      maxMarginPercentage = 0.10,
      includeCalendarSpreads = true,
      includeInterCommoditySpreads = true,
      includeArbitrage = true
    } = input;

    // Get current market data
    const marketData = await this.marketData.getMarketData(commodities, exchanges);

    // Detect various opportunity types
    const arbitrageOpportunities = includeArbitrage
      ? this.arbitrageDetector.detectArbitrage(marketData.prices, minProfitThreshold)
      : [];

    const calendarSpreads = includeCalendarSpreads
      ? this.calendarDetector.detectCalendarSpreads(marketData.prices)
      : [];

    const interCommoditySpreads = includeInterCommoditySpreads
      ? this.interCommodityDetector.detectInterCommoditySpreads(marketData.prices)
      : [];

    // Convert all opportunities to unified format
    const opportunities = this.consolidateOpportunities(
      arbitrageOpportunities,
      calendarSpreads,
      interCommoditySpreads,
      maxMarginPercentage
    );

    // Generate summary
    const summary = this.generateSummary(opportunities, arbitrageOpportunities, calendarSpreads, interCommoditySpreads);

    return {
      opportunities,
      arbitrageOpportunities,
      calendarSpreads,
      interCommoditySpreads,
      summary,
      timestamp: Date.now()
    };
  }

  /**
   * Consolidate all opportunities into unified format
   */
  private consolidateOpportunities(
    arbitrageOps: any[],
    calendarOps: any[],
    interCommodityOps: any[],
    maxMarginPercentage: number
  ): SpreadOpportunity[] {
    const opportunities: SpreadOpportunity[] = [];

    // Convert arbitrage opportunities
    for (const arb of arbitrageOps) {
      const marginPercentage = arb.marginRequired / (arb.buyPrice * 1000);
      if (marginPercentage > maxMarginPercentage) continue;

      opportunities.push({
        type: 'inter-exchange',
        spread: arb.priceDifference,
        profitPotential: arb.estimatedProfit,
        marginRequirement: arb.marginRequired,
        marginPercentage: marginPercentage * 100,
        description: `${arb.commodity}: Buy @ ${arb.buyExchange} $${arb.buyPrice}, Sell @ ${arb.sellExchange} $${arb.sellPrice}`,
        legs: [
          {
            action: 'buy',
            exchange: arb.buyExchange,
            symbol: arb.commodity,
            price: arb.buyPrice,
            quantity: 1000
          },
          {
            action: 'sell',
            exchange: arb.sellExchange,
            symbol: arb.commodity,
            price: arb.sellPrice,
            quantity: 1000
          }
        ],
        confidence: this.calculateConfidence(arb.profitPercentage, marginPercentage),
        timestamp: arb.timestamp
      });
    }

    // Convert calendar spreads
    for (const cal of calendarOps) {
      const avgPrice = (cal.nearPrice + cal.farPrice) / 2;
      const marginPercentage = cal.marginRequirement / (avgPrice * 1000);
      if (marginPercentage > maxMarginPercentage) continue;

      const isLong = cal.recommendedAction === 'long_spread';
      opportunities.push({
        type: 'calendar',
        spread: cal.spread,
        profitPotential: cal.profitPotential,
        marginRequirement: cal.marginRequirement,
        marginPercentage: marginPercentage * 100,
        description: `${cal.commodity} ${cal.spreadType} spread: ${isLong ? 'Long' : 'Short'} ${cal.nearMonth}/${cal.farMonth}`,
        legs: [
          {
            action: isLong ? 'buy' : 'sell',
            exchange: cal.exchange,
            symbol: cal.commodity,
            price: cal.nearPrice,
            contractMonth: cal.nearMonth,
            quantity: 1000
          },
          {
            action: isLong ? 'sell' : 'buy',
            exchange: cal.exchange,
            symbol: cal.commodity,
            price: cal.farPrice,
            contractMonth: cal.farMonth,
            quantity: 1000
          }
        ],
        confidence: 0.75,
        timestamp: cal.timestamp
      });
    }

    // Convert inter-commodity spreads
    for (const inter of interCommodityOps) {
      const marginPercentage = inter.marginRequirement / ((inter.price1 + inter.price2) * 500);
      if (marginPercentage > maxMarginPercentage) continue;

      const isLong = inter.signal === 'strong_buy' || inter.signal === 'buy';
      opportunities.push({
        type: 'inter-commodity',
        spread: inter.ratio,
        profitPotential: inter.profitPotential,
        marginRequirement: inter.marginRequirement,
        marginPercentage: marginPercentage * 100,
        description: `${inter.commodity1}/${inter.commodity2} spread: Ratio ${inter.ratio.toFixed(2)} vs historical ${inter.historicalRatio.toFixed(2)}`,
        legs: [
          {
            action: isLong ? 'buy' : 'sell',
            exchange: inter.exchange,
            symbol: inter.commodity1,
            price: inter.price1,
            quantity: 1000
          },
          {
            action: isLong ? 'sell' : 'buy',
            exchange: inter.exchange,
            symbol: inter.commodity2,
            price: inter.price2,
            quantity: 1000
          }
        ],
        confidence: this.calculateConfidence(Math.abs(inter.deviation) / 100, marginPercentage),
        timestamp: inter.timestamp
      });
    }

    return opportunities.sort((a, b) => b.profitPotential - a.profitPotential);
  }

  /**
   * Calculate confidence score for an opportunity
   */
  private calculateConfidence(profitRate: number, marginRate: number): number {
    const profitScore = Math.min(profitRate * 20, 0.5); // Max 0.5 from profit
    const marginScore = Math.max(0.5 - marginRate * 2, 0); // Lower margin = higher score
    const baseScore = 0.2; // Base confidence

    return Math.min(baseScore + profitScore + marginScore, 1.0);
  }

  /**
   * Generate summary statistics
   */
  private generateSummary(
    opportunities: SpreadOpportunity[],
    arbitrage: any[],
    calendar: any[],
    interCommodity: any[]
  ) {
    const highestProfit = opportunities.length > 0
      ? Math.max(...opportunities.map(o => o.profitPotential))
      : 0;

    const lowestMargin = opportunities.length > 0
      ? Math.min(...opportunities.map(o => o.marginPercentage))
      : 0;

    const recommendedTrades = opportunities.filter(o => o.confidence >= 0.6).length;

    return {
      totalOpportunities: opportunities.length,
      highestProfit,
      lowestMargin,
      recommendedTrades
    };
  }
}

/**
 * Lucid Agent entrypoint
 */
export async function entrypoint(input: SpreadScoutInput): Promise<SpreadScoutOutput> {
  const agent = new SpreadScoutAgent();
  return await agent.analyze(input);
}

// Export types for external use
export type {
  SpreadScoutInput,
  SpreadScoutOutput,
  SpreadOpportunity,
  ArbitrageOpportunity,
  CalendarSpread,
  InterCommoditySpread
} from './types.js';
