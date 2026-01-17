import {
  ImpactScore,
  CommodityType,
  GeopoliticalEvent,
  SupplyChainDisruption,
  SentimentAnalysis,
  NewsArticle,
} from '../types.js';

/**
 * Impact Scorer
 * Calculates impact scores for commodities based on news, events, and sentiment
 */
export class ImpactScorer {
  /**
   * Calculate impact scores for all commodities
   */
  async calculateImpacts(
    articles: NewsArticle[],
    geopoliticalEvents: GeopoliticalEvent[],
    supplyChainDisruptions: SupplyChainDisruption[],
    sentimentAnalysis: SentimentAnalysis
  ): Promise<ImpactScore[]> {
    const impactScores: ImpactScore[] = [];

    for (const commodity of Object.values(CommodityType)) {
      const score = await this.calculateCommodityImpact(
        commodity,
        articles,
        geopoliticalEvents,
        supplyChainDisruptions,
        sentimentAnalysis
      );
      impactScores.push(score);
    }

    return impactScores.sort((a, b) => Math.abs(b.impactScore) - Math.abs(a.impactScore));
  }

  /**
   * Calculate impact score for a specific commodity
   */
  private async calculateCommodityImpact(
    commodity: CommodityType,
    articles: NewsArticle[],
    geopoliticalEvents: GeopoliticalEvent[],
    supplyChainDisruptions: SupplyChainDisruption[],
    sentimentAnalysis: SentimentAnalysis
  ): Promise<ImpactScore> {
    const factors: ImpactScore['factors'] = [];

    // 1. Geopolitical impact
    const geopoliticalImpact = this.calculateGeopoliticalImpact(
      commodity,
      geopoliticalEvents
    );
    if (geopoliticalImpact.contribution !== 0) {
      factors.push(geopoliticalImpact);
    }

    // 2. Supply chain impact
    const supplyChainImpact = this.calculateSupplyChainImpact(
      commodity,
      supplyChainDisruptions
    );
    if (supplyChainImpact.contribution !== 0) {
      factors.push(supplyChainImpact);
    }

    // 3. Sentiment impact
    const sentimentImpact = this.calculateSentimentImpact(
      commodity,
      sentimentAnalysis
    );
    if (sentimentImpact.contribution !== 0) {
      factors.push(sentimentImpact);
    }

    // 4. Demand impact (derived from articles)
    const demandImpact = this.calculateDemandImpact(commodity, articles);
    if (demandImpact.contribution !== 0) {
      factors.push(demandImpact);
    }

    // Calculate total impact score
    const totalImpact = factors.reduce((sum, f) => sum + f.contribution, 0);

    // Calculate confidence based on number and quality of factors
    const confidence = this.calculateConfidence(factors, articles.length);

    // Determine timeframe based on event types
    const timeframe = this.determineTimeframe(
      geopoliticalEvents,
      supplyChainDisruptions
    );

    return {
      commodity,
      impactScore: Math.max(-10, Math.min(10, totalImpact)),
      confidence,
      timeframe,
      factors,
    };
  }

  /**
   * Calculate geopolitical impact on commodity
   */
  private calculateGeopoliticalImpact(
    commodity: CommodityType,
    events: GeopoliticalEvent[]
  ): ImpactScore['factors'][0] {
    const relevantEvents = events.filter(event =>
      this.isEventRelevantToCommodity(commodity, event)
    );

    if (relevantEvents.length === 0) {
      return {
        type: 'geopolitical',
        weight: 0,
        contribution: 0,
      };
    }

    // Weight based on severity and recency
    const now = new Date();
    const impactSum = relevantEvents.reduce((sum, event) => {
      const daysSince = (now.getTime() - event.eventDate.getTime()) / (1000 * 60 * 60 * 24);
      const recencyFactor = Math.max(0, 1 - daysSince / 30); // Decay over 30 days
      const severityImpact = (event.severity / 10) * recencyFactor;

      // Direction: geopolitical events typically increase prices (risk premium)
      return sum + severityImpact * 2;
    }, 0);

    const weight = 0.3; // 30% weight for geopolitical factors
    const contribution = impactSum * weight;

    return {
      type: 'geopolitical',
      weight,
      contribution: Math.max(-3, Math.min(3, contribution)),
    };
  }

  /**
   * Calculate supply chain impact on commodity
   */
  private calculateSupplyChainImpact(
    commodity: CommodityType,
    disruptions: SupplyChainDisruption[]
  ): ImpactScore['factors'][0] {
    const relevantDisruptions = disruptions.filter(d =>
      d.affectedCommodities.includes(commodity)
    );

    if (relevantDisruptions.length === 0) {
      return {
        type: 'supply_chain',
        weight: 0,
        contribution: 0,
      };
    }

    const impactSum = relevantDisruptions.reduce((sum, disruption) => {
      const severityImpact = disruption.severity / 10;

      // Different disruption types have different impacts
      const typeMultiplier = {
        shortage: 2.0,
        blockage: 1.8,
        delay: 1.0,
        shortage_risk: 0.8,
        price_spike: 2.5,
      }[disruption.disruptionType];

      return sum + severityImpact * typeMultiplier;
    }, 0);

    const weight = 0.35; // 35% weight for supply chain
    const contribution = impactSum * weight;

    return {
      type: 'supply_chain',
      weight,
      contribution: Math.max(-4, Math.min(4, contribution)),
    };
  }

  /**
   * Calculate sentiment impact on commodity
   */
  private calculateSentimentImpact(
    commodity: CommodityType,
    sentiment: SentimentAnalysis
  ): ImpactScore['factors'][0] {
    // Check if commodity is mentioned in sentiment analysis
    const commodityMentioned = sentiment.keywords.some(keyword =>
      this.isCommodityKeyword(commodity, keyword)
    );

    if (!commodityMentioned && Object.keys(sentiment.aspects).length === 0) {
      return {
        type: 'sentiment',
        weight: 0,
        contribution: 0,
      };
    }

    // Use overall sentiment score
    let sentimentImpact = sentiment.score * sentiment.confidence;

    // Boost from aspect sentiment (supply/demand dynamics)
    if (sentiment.aspects.supply) {
      // Negative supply sentiment = bullish (supply concerns)
      sentimentImpact += -sentiment.aspects.supply.score * 0.5;
    }
    if (sentiment.aspects.demand) {
      // Positive demand sentiment = bullish
      sentimentImpact += sentiment.aspects.demand.score * 0.5;
    }

    const weight = 0.2; // 20% weight for sentiment
    const contribution = sentimentImpact * weight * 2;

    return {
      type: 'sentiment',
      weight,
      contribution: Math.max(-2, Math.min(2, contribution)),
    };
  }

  /**
   * Calculate demand impact from articles
   */
  private calculateDemandImpact(
    commodity: CommodityType,
    articles: NewsArticle[]
  ): ImpactScore['factors'][0] {
    const demandKeywords = ['demand', 'consumption', 'usage', 'appetite', 'buying'];
    const supplyKeywords = ['supply', 'production', 'output', 'inventory'];

    let demandScore = 0;
    let supplyScore = 0;

    for (const article of articles) {
      const text = `${article.title} ${article.content}`.toLowerCase();

      if (!this.articleMentionsCommodity(commodity, article)) {
        continue;
      }

      // Count demand mentions
      demandKeywords.forEach(keyword => {
        const matches = text.match(new RegExp(`\\b${keyword}\\b`, 'gi'));
        if (matches) demandScore += matches.length;
      });

      // Count supply mentions
      supplyKeywords.forEach(keyword => {
        const matches = text.match(new RegExp(`\\b${keyword}\\b`, 'gi'));
        if (matches) supplyScore += matches.length;
      });
    }

    if (demandScore === 0 && supplyScore === 0) {
      return {
        type: 'demand',
        weight: 0,
        contribution: 0,
      };
    }

    // More demand mentions relative to supply = bullish
    const ratio = demandScore / (supplyScore + demandScore + 1);
    const impact = (ratio - 0.5) * 4; // Scale to -2 to 2

    const weight = 0.15; // 15% weight for demand
    const contribution = impact * weight;

    return {
      type: 'demand',
      weight,
      contribution: Math.max(-2, Math.min(2, contribution)),
    };
  }

  /**
   * Check if event is relevant to commodity
   */
  private isEventRelevantToCommodity(
    commodity: CommodityType,
    event: GeopoliticalEvent
  ): boolean {
    // Map commodities to relevant countries/regions
    const relevanceMap: Record<CommodityType, string[]> = {
      [CommodityType.ENERGY]: [
        'Russia', 'Saudi Arabia', 'Iran', 'Iraq', 'UAE', 'Kuwait',
        'Venezuela', 'Nigeria', 'Libya', 'United States', 'Middle East',
      ],
      [CommodityType.METALS]: [
        'Chile', 'Peru', 'China', 'Australia', 'South Africa',
        'Russia', 'Democratic Republic of Congo', 'Zambia',
      ],
      [CommodityType.AGRICULTURE]: [
        'United States', 'Brazil', 'Argentina', 'Ukraine', 'Russia',
        'India', 'China', 'Australia', 'Canada', 'France',
      ],
      [CommodityType.LIVESTOCK]: [
        'United States', 'Brazil', 'Argentina', 'Australia', 'China',
      ],
      [CommodityType.SOFT_COMMODITIES]: [
        'Brazil', 'Vietnam', 'Colombia', 'India', 'Indonesia',
        'Ivory Coast', 'Ghana', 'United States',
      ],
    };

    const relevantCountries = relevanceMap[commodity];
    return event.countries.some(country =>
      relevantCountries.some(relevant =>
        country.toLowerCase().includes(relevant.toLowerCase()) ||
        relevant.toLowerCase().includes(country.toLowerCase())
      )
    );
  }

  /**
   * Check if article mentions commodity
   */
  private articleMentionsCommodity(
    commodity: CommodityType,
    article: NewsArticle
  ): boolean {
    const text = `${article.title} ${article.content}`.toLowerCase();

    const commodityKeywords: Record<CommodityType, string[]> = {
      [CommodityType.ENERGY]: ['oil', 'crude', 'gas', 'natural gas', 'energy', 'petroleum'],
      [CommodityType.METALS]: ['gold', 'silver', 'copper', 'metal', 'ore'],
      [CommodityType.AGRICULTURE]: ['wheat', 'corn', 'grain', 'soybean', 'crop'],
      [CommodityType.LIVESTOCK]: ['cattle', 'hog', 'pork', 'beef', 'livestock'],
      [CommodityType.SOFT_COMMODITIES]: ['coffee', 'sugar', 'cotton', 'cocoa'],
    };

    return commodityKeywords[commodity].some(keyword =>
      text.includes(keyword)
    );
  }

  /**
   * Check if keyword is related to commodity
   */
  private isCommodityKeyword(commodity: CommodityType, keyword: string): boolean {
    const commodityKeywords: Record<CommodityType, string[]> = {
      [CommodityType.ENERGY]: ['oil', 'crude', 'gas', 'energy', 'petroleum'],
      [CommodityType.METALS]: ['gold', 'silver', 'copper', 'metal'],
      [CommodityType.AGRICULTURE]: ['wheat', 'corn', 'grain', 'soybean'],
      [CommodityType.LIVESTOCK]: ['cattle', 'hog', 'pork', 'beef'],
      [CommodityType.SOFT_COMMODITIES]: ['coffee', 'sugar', 'cotton', 'cocoa'],
    };

    return commodityKeywords[commodity].some(k =>
      keyword.includes(k) || k.includes(keyword)
    );
  }

  /**
   * Calculate confidence in impact score
   */
  private calculateConfidence(
    factors: ImpactScore['factors'],
    articleCount: number
  ): number {
    if (factors.length === 0) return 0;

    // More factors = higher confidence
    const factorConfidence = Math.min(factors.length / 4, 1);

    // More articles = higher confidence
    const articleConfidence = Math.min(articleCount / 20, 1);

    // Balanced factors = higher confidence
    const totalWeight = factors.reduce((sum, f) => sum + f.weight, 0);
    const balanceConfidence = Math.min(totalWeight, 1);

    return (factorConfidence + articleConfidence + balanceConfidence) / 3;
  }

  /**
   * Determine impact timeframe
   */
  private determineTimeframe(
    geopoliticalEvents: GeopoliticalEvent[],
    supplyChainDisruptions: SupplyChainDisruption[]
  ): ImpactScore['timeframe'] {
    // Check for immediate impacts (high severity events)
    const hasHighSeverityGeo = geopoliticalEvents.some(e => e.severity >= 8);
    const hasCriticalDisruption = supplyChainDisruptions.some(d => d.severity >= 8);

    if (hasHighSeverityGeo || hasCriticalDisruption) {
      return 'immediate';
    }

    // Check for short-term impacts
    const hasRecentEvents = geopoliticalEvents.some(e => {
      const daysSince = (Date.now() - e.eventDate.getTime()) / (1000 * 60 * 60 * 24);
      return daysSince < 7;
    });

    const hasShortTermDisruption = supplyChainDisruptions.some(
      d => d.estimatedDuration && /day|week/i.test(d.estimatedDuration)
    );

    if (hasRecentEvents || hasShortTermDisruption) {
      return 'short_term';
    }

    // Check for medium-term impacts
    const hasMediumTermDisruption = supplyChainDisruptions.some(
      d => d.estimatedDuration && /month/i.test(d.estimatedDuration)
    );

    if (hasMediumTermDisruption) {
      return 'medium_term';
    }

    // Default to long-term for structural changes
    return 'long_term';
  }

  /**
   * Compare impact scores to identify significant changes
   */
  compareImpacts(
    current: ImpactScore[],
    previous: ImpactScore[]
  ): Array<{
    commodity: CommodityType;
    change: number;
    significance: 'high' | 'medium' | 'low';
  }> {
    const changes = [];

    for (const currentScore of current) {
      const previousScore = previous.find(p => p.commodity === currentScore.commodity);

      if (previousScore) {
        const change = currentScore.impactScore - previousScore.impactScore;
        const absChange = Math.abs(change);

        let significance: 'high' | 'medium' | 'low';
        if (absChange >= 3) significance = 'high';
        else if (absChange >= 1.5) significance = 'medium';
        else significance = 'low';

        changes.push({
          commodity: currentScore.commodity,
          change,
          significance,
        });
      }
    }

    return changes.sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
  }
}
