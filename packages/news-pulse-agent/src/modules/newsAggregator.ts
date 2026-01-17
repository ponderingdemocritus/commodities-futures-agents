import {
  NewsArticle,
  NewsQuery,
  NewsSource,
  CommodityType,
  EventCategory,
} from '../types.js';

/**
 * News Aggregator Module
 * Aggregates news from multiple sources and filters by relevance
 */
export class NewsAggregator {
  private sources: Set<NewsSource>;
  private mockMode: boolean;

  constructor(sources?: NewsSource[], mockMode = true) {
    this.sources = new Set(sources || Object.values(NewsSource));
    this.mockMode = mockMode;
  }

  /**
   * Aggregate news articles from multiple sources
   */
  async aggregateNews(query: NewsQuery): Promise<NewsArticle[]> {
    if (this.mockMode) {
      return this.generateMockArticles(query);
    }

    // In production, this would call real news APIs
    const articles: NewsArticle[] = [];

    for (const source of this.sources) {
      try {
        const sourceArticles = await this.fetchFromSource(source, query);
        articles.push(...sourceArticles);
      } catch (error) {
        console.error(`Failed to fetch from ${source}:`, error);
      }
    }

    return this.filterAndRankArticles(articles, query);
  }

  /**
   * Fetch articles from a specific source
   */
  private async fetchFromSource(
    source: NewsSource,
    query: NewsQuery
  ): Promise<NewsArticle[]> {
    // This would integrate with actual news APIs
    // For now, returns empty array (mock data is handled separately)
    return [];
  }

  /**
   * Filter and rank articles by relevance
   */
  private filterAndRankArticles(
    articles: NewsArticle[],
    query: NewsQuery
  ): NewsArticle[] {
    let filtered = articles;

    // Filter by keywords
    if (query.keywords && query.keywords.length > 0) {
      filtered = filtered.filter(article =>
        query.keywords!.some(keyword =>
          article.title.toLowerCase().includes(keyword.toLowerCase()) ||
          article.content.toLowerCase().includes(keyword.toLowerCase())
        )
      );
    }

    // Filter by sources
    if (query.sources && query.sources.length > 0) {
      filtered = filtered.filter(article =>
        query.sources!.includes(article.source)
      );
    }

    // Filter by date range
    if (query.startDate) {
      filtered = filtered.filter(
        article => article.publishedAt >= query.startDate!
      );
    }

    if (query.endDate) {
      filtered = filtered.filter(
        article => article.publishedAt <= query.endDate!
      );
    }

    // Limit results
    if (query.limit) {
      filtered = filtered.slice(0, query.limit);
    }

    return filtered;
  }

  /**
   * Generate mock articles for testing
   */
  private generateMockArticles(query: NewsQuery): NewsArticle[] {
    const mockArticles: NewsArticle[] = [
      {
        id: 'article-1',
        source: NewsSource.REUTERS,
        title: 'OPEC+ announces surprise production cuts amid geopolitical tensions',
        content: 'OPEC+ member countries announced a surprise production cut of 1.2 million barrels per day, citing market stability concerns amid escalating geopolitical tensions in the Middle East. The move is expected to tighten global oil supplies and push prices higher.',
        url: 'https://reuters.com/article-1',
        publishedAt: new Date('2024-01-15T10:00:00Z'),
        author: 'Energy Desk',
        tags: ['oil', 'opec', 'geopolitical', 'supply'],
      },
      {
        id: 'article-2',
        source: NewsSource.BLOOMBERG,
        title: 'Suez Canal disruption threatens global supply chains',
        content: 'Ongoing tensions near the Suez Canal have forced several major shipping companies to reroute vessels around Africa, adding 10-14 days to transit times. Industry experts warn of potential disruptions to energy and commodity shipments.',
        url: 'https://bloomberg.com/article-2',
        publishedAt: new Date('2024-01-14T14:30:00Z'),
        author: 'Trade Team',
        tags: ['shipping', 'supply-chain', 'suez-canal', 'logistics'],
      },
      {
        id: 'article-3',
        source: NewsSource.WSJ,
        title: 'US-China trade tensions escalate with new tariffs on agricultural products',
        content: 'The United States announced new tariffs on Chinese agricultural imports, prompting Beijing to threaten retaliatory measures on American soybeans and corn. Agricultural commodity prices showed volatility in early trading.',
        url: 'https://wsj.com/article-3',
        publishedAt: new Date('2024-01-13T08:15:00Z'),
        author: 'Trade Policy Desk',
        tags: ['trade', 'tariffs', 'agriculture', 'us-china'],
      },
      {
        id: 'article-4',
        source: NewsSource.FINANCIAL_TIMES,
        title: 'Copper prices surge on supply concerns from Chile mine strike',
        content: 'Copper futures jumped 4% after workers at Chile\'s largest copper mine announced an indefinite strike. The mine accounts for approximately 5% of global copper production, raising concerns about supply tightness.',
        url: 'https://ft.com/article-4',
        publishedAt: new Date('2024-01-12T11:45:00Z'),
        author: 'Commodities Team',
        tags: ['copper', 'metals', 'strike', 'chile', 'supply'],
      },
      {
        id: 'article-5',
        source: NewsSource.COMMODITY_NEWS,
        title: 'Drought conditions worsen in key wheat-producing regions',
        content: 'Meteorological agencies report worsening drought conditions across major wheat-producing regions in the US Great Plains and Australia. Analysts have begun downgrading yield forecasts, potentially tightening global grain supplies.',
        url: 'https://commoditynews.com/article-5',
        publishedAt: new Date('2024-01-11T09:20:00Z'),
        author: 'Agriculture Editor',
        tags: ['wheat', 'agriculture', 'drought', 'weather', 'supply'],
      },
      {
        id: 'article-6',
        source: NewsSource.BLOOMBERG,
        title: 'Natural gas prices spike on European storage concerns',
        content: 'European natural gas prices surged as storage levels remain below historical averages heading into late winter. Analysts cite reduced Russian supplies and increased Asian demand as key factors.',
        url: 'https://bloomberg.com/article-6',
        publishedAt: new Date('2024-01-10T13:00:00Z'),
        author: 'Energy Markets',
        tags: ['natural-gas', 'energy', 'europe', 'storage', 'price'],
      },
      {
        id: 'article-7',
        source: NewsSource.REUTERS,
        title: 'Gold rallies as central banks signal rate cut timeline',
        content: 'Gold prices reached a three-month high after major central banks indicated potential rate cuts in the second half of 2024. The precious metal benefited from declining real yields and safe-haven demand.',
        url: 'https://reuters.com/article-7',
        publishedAt: new Date('2024-01-09T15:30:00Z'),
        author: 'Precious Metals Desk',
        tags: ['gold', 'metals', 'central-banks', 'monetary-policy'],
      },
      {
        id: 'article-8',
        source: NewsSource.TRADE_PUBLICATIONS,
        title: 'Coffee prices rise on Brazil frost fears and Vietnam export delays',
        content: 'Coffee futures extended gains as traders priced in potential frost damage to Brazilian crops and ongoing export delays from Vietnam due to port congestion. The dual supply concerns have pushed arabica prices to 18-month highs.',
        url: 'https://tradepub.com/article-8',
        publishedAt: new Date('2024-01-08T07:45:00Z'),
        author: 'Soft Commodities Team',
        tags: ['coffee', 'agriculture', 'brazil', 'vietnam', 'weather'],
      },
    ];

    return this.filterAndRankArticles(mockArticles, query);
  }

  /**
   * Extract commodity-related keywords from articles
   */
  extractCommodityKeywords(articles: NewsArticle[]): Map<CommodityType, number> {
    const commodityMentions = new Map<CommodityType, number>();

    const commodityKeywords = {
      [CommodityType.ENERGY]: ['oil', 'crude', 'gas', 'natural gas', 'energy', 'petroleum', 'opec'],
      [CommodityType.METALS]: ['gold', 'silver', 'copper', 'platinum', 'metal', 'ore'],
      [CommodityType.AGRICULTURE]: ['wheat', 'corn', 'soybean', 'grain', 'crop', 'harvest'],
      [CommodityType.LIVESTOCK]: ['cattle', 'hog', 'pork', 'beef', 'livestock'],
      [CommodityType.SOFT_COMMODITIES]: ['coffee', 'sugar', 'cotton', 'cocoa', 'orange juice'],
    };

    for (const article of articles) {
      const text = `${article.title} ${article.content}`.toLowerCase();

      for (const [commodity, keywords] of Object.entries(commodityKeywords)) {
        const mentions = keywords.reduce((count, keyword) => {
          const regex = new RegExp(`\\b${keyword}\\b`, 'gi');
          const matches = text.match(regex);
          return count + (matches ? matches.length : 0);
        }, 0);

        if (mentions > 0) {
          const current = commodityMentions.get(commodity as CommodityType) || 0;
          commodityMentions.set(commodity as CommodityType, current + mentions);
        }
      }
    }

    return commodityMentions;
  }

  /**
   * Categorize articles by event type
   */
  categorizeArticles(articles: NewsArticle[]): Map<EventCategory, NewsArticle[]> {
    const categorized = new Map<EventCategory, NewsArticle[]>();

    const categoryKeywords = {
      [EventCategory.GEOPOLITICAL]: ['war', 'conflict', 'tension', 'sanction', 'military', 'political'],
      [EventCategory.SUPPLY_CHAIN]: ['supply', 'shortage', 'disruption', 'logistics', 'shipping', 'port'],
      [EventCategory.WEATHER]: ['drought', 'flood', 'storm', 'climate', 'frost', 'weather'],
      [EventCategory.REGULATORY]: ['regulation', 'policy', 'law', 'compliance', 'government'],
      [EventCategory.ECONOMIC]: ['inflation', 'recession', 'gdp', 'economic', 'growth', 'demand'],
      [EventCategory.TRADE_POLICY]: ['tariff', 'trade', 'import', 'export', 'embargo'],
      [EventCategory.ENVIRONMENTAL]: ['emission', 'carbon', 'environmental', 'sustainability', 'esg'],
    };

    for (const article of articles) {
      const text = `${article.title} ${article.content}`.toLowerCase();
      const scores = new Map<EventCategory, number>();

      for (const [category, keywords] of Object.entries(categoryKeywords)) {
        const score = keywords.reduce((count, keyword) => {
          const regex = new RegExp(`\\b${keyword}\\b`, 'gi');
          const matches = text.match(regex);
          return count + (matches ? matches.length : 0);
        }, 0);

        if (score > 0) {
          scores.set(category as EventCategory, score);
        }
      }

      // Assign article to the category with highest score
      if (scores.size > 0) {
        const topCategory = Array.from(scores.entries()).reduce((a, b) =>
          a[1] > b[1] ? a : b
        )[0];

        const existing = categorized.get(topCategory) || [];
        existing.push(article);
        categorized.set(topCategory, existing);
      }
    }

    return categorized;
  }
}
