import { NewsAggregator } from './newsAggregator';
import { NewsSource, CommodityType } from '../types';

describe('NewsAggregator', () => {
  let aggregator: NewsAggregator;

  beforeEach(() => {
    aggregator = new NewsAggregator(undefined, true); // Mock mode
  });

  describe('aggregateNews', () => {
    it('should aggregate news articles successfully', async () => {
      const result = await aggregator.aggregateNews({ limit: 10 });

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeGreaterThan(0);
      expect(result.length).toBeLessThanOrEqual(10);
    });

    it('should filter by keywords', async () => {
      const result = await aggregator.aggregateNews({
        keywords: ['oil', 'opec'],
      });

      expect(result.length).toBeGreaterThan(0);
      result.forEach(article => {
        const text = `${article.title} ${article.content}`.toLowerCase();
        expect(
          text.includes('oil') || text.includes('opec')
        ).toBe(true);
      });
    });

    it('should filter by news sources', async () => {
      const result = await aggregator.aggregateNews({
        sources: [NewsSource.REUTERS, NewsSource.BLOOMBERG],
      });

      result.forEach(article => {
        expect([NewsSource.REUTERS, NewsSource.BLOOMBERG]).toContain(article.source);
      });
    });

    it('should filter by date range', async () => {
      const startDate = new Date('2024-01-13T00:00:00Z');
      const endDate = new Date('2024-01-15T23:59:59Z');

      const result = await aggregator.aggregateNews({
        startDate,
        endDate,
      });

      result.forEach(article => {
        expect(article.publishedAt >= startDate).toBe(true);
        expect(article.publishedAt <= endDate).toBe(true);
      });
    });

    it('should respect limit parameter', async () => {
      const result = await aggregator.aggregateNews({ limit: 3 });

      expect(result.length).toBeLessThanOrEqual(3);
    });
  });

  describe('extractCommodityKeywords', () => {
    it('should extract commodity mentions from articles', async () => {
      const articles = await aggregator.aggregateNews({ limit: 10 });
      const mentions = aggregator.extractCommodityKeywords(articles);

      expect(mentions.size).toBeGreaterThan(0);
      mentions.forEach((count, commodity) => {
        expect(count).toBeGreaterThan(0);
        expect(Object.values(CommodityType)).toContain(commodity);
      });
    });

    it('should count energy commodity mentions correctly', async () => {
      const articles = await aggregator.aggregateNews({
        keywords: ['oil', 'gas'],
      });
      const mentions = aggregator.extractCommodityKeywords(articles);

      if (mentions.has(CommodityType.ENERGY)) {
        expect(mentions.get(CommodityType.ENERGY)!).toBeGreaterThan(0);
      }
    });
  });

  describe('categorizeArticles', () => {
    it('should categorize articles by event type', async () => {
      const articles = await aggregator.aggregateNews({ limit: 10 });
      const categorized = aggregator.categorizeArticles(articles);

      expect(categorized.size).toBeGreaterThan(0);
      categorized.forEach((articles, category) => {
        expect(articles.length).toBeGreaterThan(0);
        expect(Array.isArray(articles)).toBe(true);
      });
    });

    it('should assign articles to appropriate categories', async () => {
      const articles = await aggregator.aggregateNews({
        keywords: ['supply', 'shortage'],
      });
      const categorized = aggregator.categorizeArticles(articles);

      // Should have some supply chain categorized articles
      expect(categorized.size).toBeGreaterThan(0);
    });
  });
});
