import {
  Alert,
  AlertSeverity,
  EventCategory,
  CommodityType,
  ImpactScore,
  GeopoliticalEvent,
  SupplyChainDisruption,
  NewsArticle,
} from '../types.js';

/**
 * Alert System
 * Generates and manages real-time alerts for major events
 */
export class AlertSystem {
  private alerts: Map<string, Alert>;
  private readonly thresholds: {
    impactScore: number;
    geopoliticalSeverity: number;
    supplyChainSeverity: number;
  };

  constructor(thresholds?: {
    impactScore?: number;
    geopoliticalSeverity?: number;
    supplyChainSeverity?: number;
  }) {
    this.alerts = new Map();
    this.thresholds = {
      impactScore: thresholds?.impactScore ?? 5,
      geopoliticalSeverity: thresholds?.geopoliticalSeverity ?? 7,
      supplyChainSeverity: thresholds?.supplyChainSeverity ?? 7,
    };
  }

  /**
   * Generate alerts from analysis results
   */
  async generateAlerts(
    articles: NewsArticle[],
    geopoliticalEvents: GeopoliticalEvent[],
    supplyChainDisruptions: SupplyChainDisruption[],
    impactScores: ImpactScore[]
  ): Promise<Alert[]> {
    const newAlerts: Alert[] = [];

    // Generate alerts from high-impact scores
    const impactAlerts = this.createImpactAlerts(impactScores, articles);
    newAlerts.push(...impactAlerts);

    // Generate alerts from geopolitical events
    const geoAlerts = this.createGeopoliticalAlerts(geopoliticalEvents);
    newAlerts.push(...geoAlerts);

    // Generate alerts from supply chain disruptions
    const supplyAlerts = this.createSupplyChainAlerts(supplyChainDisruptions);
    newAlerts.push(...supplyAlerts);

    // Store alerts and remove duplicates
    for (const alert of newAlerts) {
      const existingAlert = this.findSimilarAlert(alert);
      if (!existingAlert) {
        this.alerts.set(alert.id, alert);
      } else {
        this.mergeAlerts(existingAlert, alert);
      }
    }

    return newAlerts;
  }

  /**
   * Create alerts from impact scores
   */
  private createImpactAlerts(
    impactScores: ImpactScore[],
    articles: NewsArticle[]
  ): Alert[] {
    const alerts: Alert[] = [];

    for (const score of impactScores) {
      if (Math.abs(score.impactScore) >= this.thresholds.impactScore) {
        const direction = score.impactScore > 0 ? 'bullish' : 'bearish';
        const magnitude = Math.abs(score.impactScore);

        let severity: AlertSeverity;
        if (magnitude >= 8) severity = AlertSeverity.CRITICAL;
        else if (magnitude >= 6) severity = AlertSeverity.HIGH;
        else severity = AlertSeverity.MEDIUM;

        const alert: Alert = {
          id: this.generateAlertId('impact', score.commodity),
          title: `${direction.toUpperCase()} Impact on ${this.formatCommodity(score.commodity)}`,
          message: this.generateImpactMessage(score, direction),
          severity,
          category: this.determineCategory(score),
          affectedCommodities: [score.commodity],
          impactScores: [score],
          timestamp: new Date(),
          expiresAt: this.calculateExpiry(score.timeframe),
          metadata: {
            sources: this.extractSources(articles),
            relatedArticles: articles.slice(0, 5).map(a => a.url),
          },
        };

        alerts.push(alert);
      }
    }

    return alerts;
  }

  /**
   * Create alerts from geopolitical events
   */
  private createGeopoliticalAlerts(events: GeopoliticalEvent[]): Alert[] {
    const alerts: Alert[] = [];

    for (const event of events) {
      if (event.severity >= this.thresholds.geopoliticalSeverity) {
        let severity: AlertSeverity;
        if (event.severity >= 9) severity = AlertSeverity.CRITICAL;
        else if (event.severity >= 7) severity = AlertSeverity.HIGH;
        else severity = AlertSeverity.MEDIUM;

        const affectedCommodities = this.inferAffectedCommodities(event);

        const alert: Alert = {
          id: this.generateAlertId('geo', event.id),
          title: `Geopolitical Alert: ${event.title}`,
          message: `${event.description}\n\nLocation: ${event.location}\nCountries: ${event.countries.join(', ')}\nSeverity: ${event.severity}/10`,
          severity,
          category: EventCategory.GEOPOLITICAL,
          affectedCommodities,
          impactScores: [],
          timestamp: new Date(),
          expiresAt: this.addDays(new Date(), 7),
          metadata: {
            eventId: event.id,
            sources: event.sources,
            relatedArticles: event.sources,
          },
        };

        alerts.push(alert);
      }
    }

    return alerts;
  }

  /**
   * Create alerts from supply chain disruptions
   */
  private createSupplyChainAlerts(disruptions: SupplyChainDisruption[]): Alert[] {
    const alerts: Alert[] = [];

    for (const disruption of disruptions) {
      if (disruption.severity >= this.thresholds.supplyChainSeverity) {
        let severity: AlertSeverity;
        if (disruption.severity >= 9) severity = AlertSeverity.CRITICAL;
        else if (disruption.severity >= 7) severity = AlertSeverity.HIGH;
        else severity = AlertSeverity.MEDIUM;

        const alert: Alert = {
          id: this.generateAlertId('supply', disruption.id),
          title: `Supply Chain Alert: ${disruption.title}`,
          message: this.generateSupplyChainMessage(disruption),
          severity,
          category: EventCategory.SUPPLY_CHAIN,
          affectedCommodities: disruption.affectedCommodities,
          impactScores: [],
          timestamp: new Date(),
          expiresAt: this.calculateSupplyChainExpiry(disruption),
          metadata: {
            eventId: disruption.id,
            sources: disruption.sources,
            relatedArticles: disruption.sources,
          },
        };

        alerts.push(alert);
      }
    }

    return alerts;
  }

  /**
   * Generate impact message
   */
  private generateImpactMessage(score: ImpactScore, direction: string): string {
    const factors = score.factors
      .sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution))
      .slice(0, 3);

    const factorList = factors.map(f =>
      `• ${this.formatFactorType(f.type)}: ${f.contribution.toFixed(1)} points`
    ).join('\n');

    return `${this.formatCommodity(score.commodity)} showing ${direction} signals with impact score of ${score.impactScore.toFixed(1)}/10.\n\nKey Factors:\n${factorList}\n\nTimeframe: ${score.timeframe}\nConfidence: ${(score.confidence * 100).toFixed(0)}%`;
  }

  /**
   * Generate supply chain message
   */
  private generateSupplyChainMessage(disruption: SupplyChainDisruption): string {
    const regions = disruption.affectedRegions.join(', ');
    const commodities = disruption.affectedCommodities.map(c =>
      this.formatCommodity(c)
    ).join(', ');

    let message = `${disruption.description}\n\n`;
    message += `Type: ${disruption.disruptionType.replace(/_/g, ' ')}\n`;
    message += `Affected Regions: ${regions}\n`;
    message += `Affected Commodities: ${commodities}\n`;
    message += `Severity: ${disruption.severity}/10`;

    if (disruption.estimatedDuration) {
      message += `\nEstimated Duration: ${disruption.estimatedDuration}`;
    }

    return message;
  }

  /**
   * Format commodity type for display
   */
  private formatCommodity(commodity: CommodityType): string {
    return commodity.replace(/_/g, ' ')
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }

  /**
   * Format factor type for display
   */
  private formatFactorType(type: ImpactScore['factors'][0]['type']): string {
    return type.replace(/_/g, ' ')
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }

  /**
   * Determine category from impact score
   */
  private determineCategory(score: ImpactScore): EventCategory {
    const primaryFactor = score.factors.reduce((max, f) =>
      Math.abs(f.contribution) > Math.abs(max.contribution) ? f : max
    , score.factors[0]);

    if (!primaryFactor) return EventCategory.MARKET;

    const categoryMap: Record<ImpactScore['factors'][0]['type'], EventCategory> = {
      geopolitical: EventCategory.GEOPOLITICAL,
      supply_chain: EventCategory.SUPPLY_CHAIN,
      demand: EventCategory.ECONOMIC,
      sentiment: EventCategory.MARKET,
      weather: EventCategory.WEATHER,
    };

    return categoryMap[primaryFactor.type];
  }

  /**
   * Infer affected commodities from geopolitical event
   */
  private inferAffectedCommodities(event: GeopoliticalEvent): CommodityType[] {
    const commodities = new Set<CommodityType>();

    // Map regions to likely affected commodities
    const description = `${event.title} ${event.description} ${event.countries.join(' ')}`.toLowerCase();

    if (/oil|gas|energy|opec|saudi|russia|iran|middle east/i.test(description)) {
      commodities.add(CommodityType.ENERGY);
    }
    if (/wheat|corn|grain|ukraine|russia|black sea/i.test(description)) {
      commodities.add(CommodityType.AGRICULTURE);
    }
    if (/copper|metal|chile|china|africa/i.test(description)) {
      commodities.add(CommodityType.METALS);
    }
    if (/coffee|sugar|brazil|vietnam|africa/i.test(description)) {
      commodities.add(CommodityType.SOFT_COMMODITIES);
    }

    return Array.from(commodities);
  }

  /**
   * Extract sources from articles
   */
  private extractSources(articles: NewsArticle[]): string[] {
    return [...new Set(articles.map(a => a.source))];
  }

  /**
   * Calculate alert expiry based on timeframe
   */
  private calculateExpiry(timeframe: ImpactScore['timeframe']): Date {
    const expiryDays = {
      immediate: 1,
      short_term: 7,
      medium_term: 30,
      long_term: 90,
    };

    return this.addDays(new Date(), expiryDays[timeframe]);
  }

  /**
   * Calculate supply chain alert expiry
   */
  private calculateSupplyChainExpiry(disruption: SupplyChainDisruption): Date {
    if (disruption.estimatedDuration) {
      const duration = disruption.estimatedDuration.toLowerCase();

      if (/indefinite/i.test(duration)) {
        return this.addDays(new Date(), 90);
      }

      const dayMatch = duration.match(/(\d+)\s*day/);
      if (dayMatch) {
        return this.addDays(new Date(), parseInt(dayMatch[1]));
      }

      const weekMatch = duration.match(/(\d+)\s*week/);
      if (weekMatch) {
        return this.addDays(new Date(), parseInt(weekMatch[1]) * 7);
      }

      const monthMatch = duration.match(/(\d+)\s*month/);
      if (monthMatch) {
        return this.addDays(new Date(), parseInt(monthMatch[1]) * 30);
      }
    }

    return this.addDays(new Date(), 14); // Default 2 weeks
  }

  /**
   * Add days to date
   */
  private addDays(date: Date, days: number): Date {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
  }

  /**
   * Generate alert ID
   */
  private generateAlertId(type: string, identifier: string): string {
    const hash = this.simpleHash(`${type}-${identifier}-${Date.now()}`);
    return `alert-${type}-${hash}`;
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
    return Math.abs(hash).toString(36).substring(0, 8);
  }

  /**
   * Find similar alert
   */
  private findSimilarAlert(alert: Alert): Alert | null {
    for (const existing of this.alerts.values()) {
      if (this.alertsSimilar(alert, existing)) {
        return existing;
      }
    }
    return null;
  }

  /**
   * Check if alerts are similar
   */
  private alertsSimilar(a1: Alert, a2: Alert): boolean {
    // Same category and overlapping commodities
    if (a1.category !== a2.category) return false;

    const sameCommodities = a1.affectedCommodities.some(c =>
      a2.affectedCommodities.includes(c)
    );

    // Within 24 hours
    const timeDiff = Math.abs(a1.timestamp.getTime() - a2.timestamp.getTime());
    const within24Hours = timeDiff < 24 * 60 * 60 * 1000;

    return sameCommodities && within24Hours;
  }

  /**
   * Merge duplicate alerts
   */
  private mergeAlerts(existing: Alert, newAlert: Alert): void {
    // Update to higher severity
    if (this.getSeverityValue(newAlert.severity) > this.getSeverityValue(existing.severity)) {
      existing.severity = newAlert.severity;
    }

    // Merge commodities
    existing.affectedCommodities = [
      ...new Set([...existing.affectedCommodities, ...newAlert.affectedCommodities]),
    ];

    // Merge impact scores
    existing.impactScores = [...existing.impactScores, ...newAlert.impactScores];

    // Merge sources
    existing.metadata.sources = [
      ...new Set([...existing.metadata.sources, ...newAlert.metadata.sources]),
    ];

    // Update timestamp
    existing.timestamp = new Date();
  }

  /**
   * Get numeric severity value
   */
  private getSeverityValue(severity: AlertSeverity): number {
    const values = {
      [AlertSeverity.INFO]: 1,
      [AlertSeverity.LOW]: 2,
      [AlertSeverity.MEDIUM]: 3,
      [AlertSeverity.HIGH]: 4,
      [AlertSeverity.CRITICAL]: 5,
    };
    return values[severity];
  }

  /**
   * Get active alerts
   */
  getActiveAlerts(): Alert[] {
    const now = new Date();
    return Array.from(this.alerts.values())
      .filter(alert => !alert.expiresAt || alert.expiresAt > now)
      .sort((a, b) =>
        this.getSeverityValue(b.severity) - this.getSeverityValue(a.severity)
      );
  }

  /**
   * Get alerts by severity
   */
  getAlertsBySeverity(severity: AlertSeverity[]): Alert[] {
    return this.getActiveAlerts().filter(alert =>
      severity.includes(alert.severity)
    );
  }

  /**
   * Get alerts by commodity
   */
  getAlertsByCommodity(commodities: CommodityType[]): Alert[] {
    return this.getActiveAlerts().filter(alert =>
      alert.affectedCommodities.some(c => commodities.includes(c))
    );
  }

  /**
   * Get alerts by category
   */
  getAlertsByCategory(categories: EventCategory[]): Alert[] {
    return this.getActiveAlerts().filter(alert =>
      categories.includes(alert.category)
    );
  }

  /**
   * Clear expired alerts
   */
  clearExpiredAlerts(): void {
    const now = new Date();
    for (const [id, alert] of this.alerts.entries()) {
      if (alert.expiresAt && alert.expiresAt <= now) {
        this.alerts.delete(id);
      }
    }
  }
}
