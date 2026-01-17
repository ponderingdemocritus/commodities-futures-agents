import {
  SupplyChainDisruption,
  NewsArticle,
  CommodityType,
} from '../types.js';

/**
 * Supply Chain Tracker
 * Monitors and tracks supply chain disruptions affecting commodity markets
 */
export class SupplyChainTracker {
  private disruptionCache: Map<string, SupplyChainDisruption>;
  private readonly disruptionKeywords: Map<string, number>;

  constructor() {
    this.disruptionCache = new Map();

    // Keywords mapped to severity scores (0-10)
    this.disruptionKeywords = new Map([
      // Critical disruptions (8-10)
      ['blockage', 10],
      ['shutdown', 9],
      ['closed', 9],
      ['halted', 9],
      ['suspended', 8],

      // Severe disruptions (6-8)
      ['disruption', 7],
      ['delay', 6],
      ['shortage', 8],
      ['bottleneck', 7],
      ['congestion', 6],

      // Moderate disruptions (4-6)
      ['slow', 4],
      ['reduced', 5],
      ['limited', 5],
      ['constrained', 6],

      // Potential disruptions (2-4)
      ['risk', 3],
      ['threat', 4],
      ['concern', 2],
      ['warning', 3],
    ]);
  }

  /**
   * Detect supply chain disruptions from news articles
   */
  async detectDisruptions(articles: NewsArticle[]): Promise<SupplyChainDisruption[]> {
    const disruptions: SupplyChainDisruption[] = [];

    for (const article of articles) {
      if (this.isSupplyChainContent(article)) {
        const disruption = this.extractDisruption(article);
        if (disruption) {
          // Check for duplicates
          const existing = this.findSimilarDisruption(disruption);
          if (existing) {
            this.mergeDisruptions(existing, disruption);
          } else {
            disruptions.push(disruption);
            this.disruptionCache.set(disruption.id, disruption);
          }
        }
      }
    }

    return disruptions;
  }

  /**
   * Check if article contains supply chain content
   */
  private isSupplyChainContent(article: NewsArticle): boolean {
    const text = `${article.title} ${article.content}`.toLowerCase();

    const supplyChainIndicators = [
      'supply', 'shortage', 'disruption', 'delay', 'blockage', 'bottleneck',
      'shipping', 'port', 'logistics', 'transport', 'delivery', 'congestion',
      'inventory', 'stock', 'warehouse', 'distribution', 'export', 'import',
      'pipeline', 'tanker', 'vessel', 'route', 'channel', 'strait',
    ];

    return supplyChainIndicators.some(indicator => text.includes(indicator));
  }

  /**
   * Extract disruption details from article
   */
  private extractDisruption(article: NewsArticle): SupplyChainDisruption | null {
    const regions = this.extractRegions(article);
    const commodities = this.extractAffectedCommodities(article);
    const severity = this.calculateSeverity(article);
    const disruptionType = this.determineDisruptionType(article);
    const duration = this.extractDuration(article);

    if (regions.length === 0 && commodities.length === 0) {
      return null; // Not enough context
    }

    return {
      id: this.generateDisruptionId(article),
      title: article.title,
      description: this.extractDescription(article.content),
      affectedRegions: regions,
      affectedCommodities: commodities,
      disruptionType,
      startDate: article.publishedAt,
      estimatedDuration: duration,
      severity,
      sources: [article.url],
    };
  }

  /**
   * Extract affected regions
   */
  private extractRegions(article: NewsArticle): string[] {
    const text = `${article.title} ${article.content}`;
    const regions = new Set<string>();

    // Major shipping routes and chokepoints
    const criticalRegions = [
      'Suez Canal', 'Panama Canal', 'Strait of Hormuz', 'Malacca Strait',
      'Bosphorus', 'Red Sea', 'Persian Gulf', 'South China Sea',
      'Mediterranean', 'Baltic Sea', 'Black Sea',
    ];

    // Major ports and hubs
    const majorPorts = [
      'Shanghai', 'Singapore', 'Rotterdam', 'Los Angeles', 'Long Beach',
      'Houston', 'Antwerp', 'Hamburg', 'Dubai', 'Hong Kong',
    ];

    // Countries and regions
    const geoRegions = [
      'United States', 'China', 'Europe', 'Middle East', 'Asia',
      'Africa', 'Latin America', 'Russia', 'Ukraine', 'Brazil',
      'Australia', 'India', 'Southeast Asia', 'Gulf of Mexico',
    ];

    const allRegions = [...criticalRegions, ...majorPorts, ...geoRegions];

    for (const region of allRegions) {
      const regex = new RegExp(`\\b${region}\\b`, 'gi');
      if (regex.test(text)) {
        regions.add(region);
      }
    }

    return Array.from(regions);
  }

  /**
   * Extract affected commodities
   */
  private extractAffectedCommodities(article: NewsArticle): CommodityType[] {
    const text = `${article.title} ${article.content}`.toLowerCase();
    const commodities = new Set<CommodityType>();

    const commodityKeywords = {
      [CommodityType.ENERGY]: ['oil', 'crude', 'gas', 'natural gas', 'lng', 'petroleum', 'fuel', 'energy'],
      [CommodityType.METALS]: ['gold', 'silver', 'copper', 'aluminum', 'iron', 'steel', 'metal', 'ore'],
      [CommodityType.AGRICULTURE]: ['wheat', 'corn', 'grain', 'soybean', 'rice', 'barley', 'crop'],
      [CommodityType.LIVESTOCK]: ['cattle', 'hog', 'pork', 'beef', 'livestock', 'meat'],
      [CommodityType.SOFT_COMMODITIES]: ['coffee', 'sugar', 'cotton', 'cocoa', 'rubber'],
    };

    for (const [commodity, keywords] of Object.entries(commodityKeywords)) {
      if (keywords.some(keyword => text.includes(keyword))) {
        commodities.add(commodity as CommodityType);
      }
    }

    return Array.from(commodities);
  }

  /**
   * Calculate disruption severity
   */
  private calculateSeverity(article: NewsArticle): number {
    const text = `${article.title} ${article.content}`.toLowerCase();
    let totalSeverity = 0;
    let keywordCount = 0;

    for (const [keyword, severity] of this.disruptionKeywords.entries()) {
      const regex = new RegExp(`\\b${keyword}\\b`, 'gi');
      const matches = text.match(regex);
      if (matches) {
        totalSeverity += severity * matches.length;
        keywordCount += matches.length;
      }
    }

    if (keywordCount === 0) return 5;

    const averageSeverity = totalSeverity / keywordCount;
    return Math.min(10, Math.max(0, Math.round(averageSeverity)));
  }

  /**
   * Determine disruption type
   */
  private determineDisruptionType(
    article: NewsArticle
  ): SupplyChainDisruption['disruptionType'] {
    const text = `${article.title} ${article.content}`.toLowerCase();

    if (/shortage|depleted|running out|low stock/i.test(text)) {
      return 'shortage';
    }
    if (/delay|slow|late|postponed/i.test(text)) {
      return 'delay';
    }
    if (/blockage|blocked|closed|shutdown|halted/i.test(text)) {
      return 'blockage';
    }
    if (/risk|threat|concern|potential/i.test(text)) {
      return 'shortage_risk';
    }
    if (/price surge|spike|soar|jump/i.test(text)) {
      return 'price_spike';
    }

    return 'delay'; // Default
  }

  /**
   * Extract estimated duration
   */
  private extractDuration(article: NewsArticle): string | undefined {
    const text = article.content;

    // Look for duration patterns
    const durationPatterns = [
      /(\d+)\s+(day|week|month|year)s?/gi,
      /(temporary|short-term|long-term|indefinite)/gi,
      /(until|through|by)\s+([A-Z][a-z]+\s+\d{4})/gi,
    ];

    for (const pattern of durationPatterns) {
      const match = text.match(pattern);
      if (match && match[0]) {
        return match[0];
      }
    }

    return undefined;
  }

  /**
   * Extract description
   */
  private extractDescription(content: string): string {
    const firstTwoSentences = content.split('.').slice(0, 2).join('.');
    return firstTwoSentences.length > 300
      ? content.substring(0, 300) + '...'
      : firstTwoSentences + '.';
  }

  /**
   * Generate unique disruption ID
   */
  private generateDisruptionId(article: NewsArticle): string {
    const hash = this.simpleHash(article.title + article.publishedAt.toISOString());
    return `supply-disruption-${hash}`;
  }

  /**
   * Simple hash function
   */
  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * Find similar disruption
   */
  private findSimilarDisruption(
    disruption: SupplyChainDisruption
  ): SupplyChainDisruption | null {
    for (const cached of this.disruptionCache.values()) {
      if (this.disruptionsSimilar(disruption, cached)) {
        return cached;
      }
    }
    return null;
  }

  /**
   * Check if disruptions are similar
   */
  private disruptionsSimilar(
    d1: SupplyChainDisruption,
    d2: SupplyChainDisruption
  ): boolean {
    // Same regions and within 48 hours
    const sameRegions = d1.affectedRegions.some(r =>
      d2.affectedRegions.includes(r)
    );
    const timeDiff = Math.abs(d1.startDate.getTime() - d2.startDate.getTime());
    const within48Hours = timeDiff < 48 * 60 * 60 * 1000;

    // Similar titles
    const titleSimilarity = this.calculateSimilarity(d1.title, d2.title);

    return (sameRegions && within48Hours) || titleSimilarity > 0.7;
  }

  /**
   * Calculate string similarity
   */
  private calculateSimilarity(str1: string, str2: string): number {
    const words1 = new Set(str1.toLowerCase().split(/\s+/));
    const words2 = new Set(str2.toLowerCase().split(/\s+/));

    const intersection = new Set([...words1].filter(x => words2.has(x)));
    const union = new Set([...words1, ...words2]);

    return intersection.size / union.size;
  }

  /**
   * Merge duplicate disruptions
   */
  private mergeDisruptions(
    existing: SupplyChainDisruption,
    newDisruption: SupplyChainDisruption
  ): void {
    existing.sources = [...new Set([...existing.sources, ...newDisruption.sources])];
    existing.severity = Math.max(existing.severity, newDisruption.severity);
    existing.affectedRegions = [
      ...new Set([...existing.affectedRegions, ...newDisruption.affectedRegions]),
    ];
    existing.affectedCommodities = [
      ...new Set([...existing.affectedCommodities, ...newDisruption.affectedCommodities]),
    ];

    if (newDisruption.startDate > existing.startDate) {
      existing.startDate = newDisruption.startDate;
    }
    if (newDisruption.estimatedDuration) {
      existing.estimatedDuration = newDisruption.estimatedDuration;
    }
  }

  /**
   * Get disruptions by commodity
   */
  getDisruptionsByCommodity(commodity: CommodityType): SupplyChainDisruption[] {
    return Array.from(this.disruptionCache.values())
      .filter(d => d.affectedCommodities.includes(commodity))
      .sort((a, b) => b.severity - a.severity);
  }

  /**
   * Get critical disruptions
   */
  getCriticalDisruptions(threshold: number = 7): SupplyChainDisruption[] {
    return Array.from(this.disruptionCache.values())
      .filter(d => d.severity >= threshold)
      .sort((a, b) => b.severity - a.severity);
  }

  /**
   * Get active disruptions
   */
  getActiveDisruptions(daysBack: number = 7): SupplyChainDisruption[] {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysBack);

    return Array.from(this.disruptionCache.values())
      .filter(d => d.startDate >= cutoffDate)
      .sort((a, b) => b.startDate.getTime() - a.startDate.getTime());
  }
}
