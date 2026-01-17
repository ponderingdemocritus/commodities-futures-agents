import {
  GeopoliticalEvent,
  NewsArticle,
  EventCategory,
} from '../types.js';

/**
 * Geopolitical Event Monitor
 * Detects and tracks geopolitical events that may impact commodity markets
 */
export class GeopoliticalMonitor {
  private eventCache: Map<string, GeopoliticalEvent>;
  private readonly severityKeywords: Map<string, number>;

  constructor() {
    this.eventCache = new Map();

    // Keywords mapped to severity scores (0-10)
    this.severityKeywords = new Map([
      // High severity (8-10)
      ['war', 10],
      ['conflict', 9],
      ['invasion', 10],
      ['military action', 9],
      ['coup', 9],
      ['revolution', 9],

      // Medium-high severity (6-8)
      ['sanction', 7],
      ['embargo', 8],
      ['blockade', 8],
      ['protest', 6],
      ['strike', 6],
      ['tension', 6],

      // Medium severity (4-6)
      ['dispute', 5],
      ['negotiation', 4],
      ['threat', 6],
      ['warning', 5],

      // Lower severity (2-4)
      ['concern', 3],
      ['uncertainty', 3],
      ['risk', 4],
    ]);
  }

  /**
   * Detect geopolitical events from news articles
   */
  async detectEvents(articles: NewsArticle[]): Promise<GeopoliticalEvent[]> {
    const events: GeopoliticalEvent[] = [];

    for (const article of articles) {
      if (this.isGeopoliticalContent(article)) {
        const event = this.extractGeopoliticalEvent(article);
        if (event) {
          // Check if event already exists (deduplication)
          const existingEvent = this.findSimilarEvent(event);
          if (existingEvent) {
            this.mergeEvents(existingEvent, event);
          } else {
            events.push(event);
            this.eventCache.set(event.id, event);
          }
        }
      }
    }

    return events;
  }

  /**
   * Check if article contains geopolitical content
   */
  private isGeopoliticalContent(article: NewsArticle): boolean {
    const text = `${article.title} ${article.content}`.toLowerCase();

    const geopoliticalIndicators = [
      'war', 'conflict', 'tension', 'sanction', 'military', 'political',
      'government', 'coup', 'revolution', 'protest', 'embargo', 'blockade',
      'invasion', 'strike', 'negotiation', 'dispute', 'treaty', 'alliance',
    ];

    return geopoliticalIndicators.some(indicator =>
      text.includes(indicator)
    );
  }

  /**
   * Extract geopolitical event details from article
   */
  private extractGeopoliticalEvent(article: NewsArticle): GeopoliticalEvent | null {
    const countries = this.extractCountries(article);
    const location = this.extractLocation(article);
    const severity = this.calculateSeverity(article);
    const category = this.determineCategory(article);

    if (countries.length === 0 && !location) {
      return null; // Not enough geopolitical context
    }

    return {
      id: this.generateEventId(article),
      title: article.title,
      description: this.extractKeyQuotes(article.content),
      location: location || countries[0] || 'Global',
      countries,
      eventDate: article.publishedAt,
      detectedAt: new Date(),
      category,
      severity,
      sources: [article.url],
    };
  }

  /**
   * Extract country names from article
   */
  private extractCountries(article: NewsArticle): string[] {
    const text = `${article.title} ${article.content}`;
    const countries = new Set<string>();

    // Common countries relevant to commodity markets
    const countryPatterns = [
      'United States', 'US', 'USA', 'China', 'Russia', 'Saudi Arabia',
      'Iran', 'Iraq', 'Venezuela', 'Brazil', 'Canada', 'Mexico',
      'India', 'Australia', 'South Africa', 'Ukraine', 'Turkey',
      'Nigeria', 'Argentina', 'Chile', 'Peru', 'Kazakhstan',
      'UAE', 'Qatar', 'Kuwait', 'Libya', 'Norway', 'Indonesia',
    ];

    for (const country of countryPatterns) {
      const regex = new RegExp(`\\b${country}\\b`, 'gi');
      if (regex.test(text)) {
        countries.add(country);
      }
    }

    return Array.from(countries);
  }

  /**
   * Extract location information
   */
  private extractLocation(article: NewsArticle): string {
    const text = `${article.title} ${article.content}`;

    // Extract locations from common patterns
    const locationPatterns = [
      /in ([A-Z][a-z]+(?: [A-Z][a-z]+)?)/g,
      /at ([A-Z][a-z]+(?: [A-Z][a-z]+)?)/g,
      /near ([A-Z][a-z]+(?: [A-Z][a-z]+)?)/g,
    ];

    for (const pattern of locationPatterns) {
      const matches = text.match(pattern);
      if (matches && matches.length > 0) {
        return matches[0].replace(/^(in|at|near) /, '');
      }
    }

    return '';
  }

  /**
   * Calculate event severity based on keywords and context
   */
  private calculateSeverity(article: NewsArticle): number {
    const text = `${article.title} ${article.content}`.toLowerCase();
    let totalSeverity = 0;
    let keywordCount = 0;

    for (const [keyword, severity] of this.severityKeywords.entries()) {
      const regex = new RegExp(`\\b${keyword}\\b`, 'gi');
      const matches = text.match(regex);
      if (matches) {
        totalSeverity += severity * matches.length;
        keywordCount += matches.length;
      }
    }

    if (keywordCount === 0) return 5; // Default medium severity

    const averageSeverity = totalSeverity / keywordCount;
    return Math.min(10, Math.max(0, Math.round(averageSeverity)));
  }

  /**
   * Determine event category
   */
  private determineCategory(article: NewsArticle): EventCategory {
    const text = `${article.title} ${article.content}`.toLowerCase();

    if (/war|conflict|military|invasion/.test(text)) {
      return EventCategory.GEOPOLITICAL;
    }
    if (/sanction|embargo|tariff|trade policy/.test(text)) {
      return EventCategory.TRADE_POLICY;
    }
    if (/regulation|law|policy|government/.test(text)) {
      return EventCategory.REGULATORY;
    }
    if (/supply|shortage|disruption/.test(text)) {
      return EventCategory.SUPPLY_CHAIN;
    }

    return EventCategory.GEOPOLITICAL; // Default
  }

  /**
   * Extract key quotes from article content
   */
  private extractKeyQuotes(content: string): string {
    // Extract first 200 characters or first sentence, whichever is shorter
    const firstSentence = content.split('.')[0];
    return firstSentence.length > 200
      ? content.substring(0, 200) + '...'
      : firstSentence + '.';
  }

  /**
   * Generate unique event ID
   */
  private generateEventId(article: NewsArticle): string {
    const hash = this.simpleHash(article.title + article.publishedAt.toISOString());
    return `geo-event-${hash}`;
  }

  /**
   * Simple hash function for ID generation
   */
  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * Find similar event in cache
   */
  private findSimilarEvent(event: GeopoliticalEvent): GeopoliticalEvent | null {
    for (const cachedEvent of this.eventCache.values()) {
      if (this.eventsSimilar(event, cachedEvent)) {
        return cachedEvent;
      }
    }
    return null;
  }

  /**
   * Check if two events are similar (for deduplication)
   */
  private eventsSimilar(event1: GeopoliticalEvent, event2: GeopoliticalEvent): boolean {
    // Check if titles are similar (>70% match)
    const titleSimilarity = this.calculateStringSimilarity(event1.title, event2.title);
    if (titleSimilarity > 0.7) return true;

    // Check if same countries within 24 hours
    const sameCountries = event1.countries.some(c => event2.countries.includes(c));
    const timeDiff = Math.abs(event1.eventDate.getTime() - event2.eventDate.getTime());
    const within24Hours = timeDiff < 24 * 60 * 60 * 1000;

    return sameCountries && within24Hours;
  }

  /**
   * Calculate string similarity (Jaccard similarity)
   */
  private calculateStringSimilarity(str1: string, str2: string): number {
    const words1 = new Set(str1.toLowerCase().split(/\s+/));
    const words2 = new Set(str2.toLowerCase().split(/\s+/));

    const intersection = new Set([...words1].filter(x => words2.has(x)));
    const union = new Set([...words1, ...words2]);

    return intersection.size / union.size;
  }

  /**
   * Merge duplicate events
   */
  private mergeEvents(existing: GeopoliticalEvent, newEvent: GeopoliticalEvent): void {
    // Add new sources
    existing.sources = [...new Set([...existing.sources, ...newEvent.sources])];

    // Update severity to maximum
    existing.severity = Math.max(existing.severity, newEvent.severity);

    // Add new countries
    existing.countries = [...new Set([...existing.countries, ...newEvent.countries])];

    // Use most recent event date
    if (newEvent.eventDate > existing.eventDate) {
      existing.eventDate = newEvent.eventDate;
    }
  }

  /**
   * Get events by severity threshold
   */
  getHighSeverityEvents(threshold: number = 7): GeopoliticalEvent[] {
    return Array.from(this.eventCache.values())
      .filter(event => event.severity >= threshold)
      .sort((a, b) => b.severity - a.severity);
  }

  /**
   * Get events by country
   */
  getEventsByCountry(country: string): GeopoliticalEvent[] {
    return Array.from(this.eventCache.values())
      .filter(event =>
        event.countries.some(c =>
          c.toLowerCase().includes(country.toLowerCase())
        )
      )
      .sort((a, b) => b.eventDate.getTime() - a.eventDate.getTime());
  }

  /**
   * Clear old events from cache (older than 30 days)
   */
  clearOldEvents(daysToKeep: number = 30): void {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    for (const [id, event] of this.eventCache.entries()) {
      if (event.eventDate < cutoffDate) {
        this.eventCache.delete(id);
      }
    }
  }
}
