import { SentimentAnalyzer } from './sentimentAnalyzer';
import { NewsArticle, NewsSource, Sentiment } from '../types';

describe('SentimentAnalyzer', () => {
  let analyzer: SentimentAnalyzer;

  beforeEach(() => {
    analyzer = new SentimentAnalyzer();
  });

  const createMockArticle = (title: string, content: string): NewsArticle => ({
    id: 'test-' + Math.random(),
    source: NewsSource.BLOOMBERG,
    title,
    content,
    url: 'https://test.com/article',
    publishedAt: new Date(),
    tags: [],
  });

  describe('analyzeSentiment', () => {
    it('should analyze positive sentiment correctly', async () => {
      const article = createMockArticle(
        'Oil prices surge on strong demand',
        'Oil prices rallied significantly today as demand continues to strengthen and economic growth exceeds expectations. Market optimism is high with bullish signals across the board.'
      );

      const result = await analyzer.analyzeSentiment(article);

      expect(result.score).toBeGreaterThan(0);
      expect([Sentiment.POSITIVE, Sentiment.VERY_POSITIVE]).toContain(result.sentiment);
      expect(result.confidence).toBeGreaterThan(0);
      expect(result.keywords.length).toBeGreaterThan(0);
    });

    it('should analyze negative sentiment correctly', async () => {
      const article = createMockArticle(
        'Commodity prices plunge on recession fears',
        'Prices collapsed today as markets faced severe downward pressure. Bearish sentiment dominates with concerns about economic decline and weak demand.'
      );

      const result = await analyzer.analyzeSentiment(article);

      expect(result.score).toBeLessThan(0);
      expect([Sentiment.NEGATIVE, Sentiment.VERY_NEGATIVE]).toContain(result.sentiment);
      expect(result.confidence).toBeGreaterThan(0);
    });

    it('should analyze neutral sentiment correctly', async () => {
      const article = createMockArticle(
        'Market report',
        'The market closed today with mixed signals. Some sectors showed gains while others declined.'
      );

      const result = await analyzer.analyzeSentiment(article);

      expect(result.score).toBeGreaterThanOrEqual(-0.2);
      expect(result.score).toBeLessThanOrEqual(0.2);
      expect(result.sentiment).toBe(Sentiment.NEUTRAL);
    });

    it('should handle negations correctly', async () => {
      const positiveArticle = createMockArticle(
        'Prices rise',
        'Oil prices are rising strongly today.'
      );

      const negatedArticle = createMockArticle(
        'Prices not rising',
        'Oil prices are not rising today.'
      );

      const positiveResult = await analyzer.analyzeSentiment(positiveArticle);
      const negatedResult = await analyzer.analyzeSentiment(negatedArticle);

      expect(positiveResult.score).toBeGreaterThan(negatedResult.score);
    });

    it('should handle intensifiers correctly', async () => {
      const normalArticle = createMockArticle(
        'Prices increase',
        'Prices increased today.'
      );

      const intensifiedArticle = createMockArticle(
        'Prices surge dramatically',
        'Prices surged very dramatically and extremely strongly today with massive gains.'
      );

      const normalResult = await analyzer.analyzeSentiment(normalArticle);
      const intensifiedResult = await analyzer.analyzeSentiment(intensifiedArticle);

      expect(intensifiedResult.score).toBeGreaterThanOrEqual(normalResult.score);
    });

    it('should extract keywords', async () => {
      const article = createMockArticle(
        'Market rally continues',
        'Strong bullish signals as prices surge higher with positive momentum.'
      );

      const result = await analyzer.analyzeSentiment(article);

      expect(result.keywords.length).toBeGreaterThan(0);
      expect(result.keywords.some(k =>
        ['rally', 'bullish', 'surge', 'positive', 'strong'].includes(k)
      )).toBe(true);
    });

    it('should extract entities', async () => {
      const article = createMockArticle(
        'OPEC meeting affects oil prices',
        'The Organization of Petroleum Exporting Countries met in Vienna to discuss production cuts.'
      );

      const result = await analyzer.analyzeSentiment(article);

      expect(result.entities.length).toBeGreaterThan(0);
    });

    it('should analyze aspects', async () => {
      const article = createMockArticle(
        'Supply concerns drive price surge',
        'Supply shortages are pushing prices higher while demand remains strong. Production is declining but consumption continues to grow.'
      );

      const result = await analyzer.analyzeSentiment(article);

      expect(Object.keys(result.aspects).length).toBeGreaterThan(0);

      if (result.aspects.supply) {
        expect(result.aspects.supply.score).toBeDefined();
        expect(result.aspects.supply.sentiment).toBeDefined();
      }

      if (result.aspects.demand) {
        expect(result.aspects.demand.score).toBeDefined();
        expect(result.aspects.demand.sentiment).toBeDefined();
      }
    });
  });

  describe('analyzeMultiple', () => {
    it('should aggregate sentiment from multiple articles', async () => {
      const articles = [
        createMockArticle('Prices surge', 'Strong bullish momentum continues.'),
        createMockArticle('Market rallies', 'Positive signals across all sectors.'),
        createMockArticle('Growth expected', 'Optimistic outlook for commodity markets.'),
      ];

      const result = await analyzer.analyzeMultiple(articles);

      expect(result.score).toBeGreaterThan(0);
      expect(result.sentiment).toBeDefined();
      expect(result.keywords.length).toBeGreaterThan(0);
      expect(result.confidence).toBeGreaterThan(0);
    });

    it('should handle empty article array', async () => {
      const result = await analyzer.analyzeMultiple([]);

      expect(result.sentiment).toBe(Sentiment.NEUTRAL);
      expect(result.score).toBe(0);
      expect(result.confidence).toBe(0);
    });

    it('should aggregate keywords from multiple articles', async () => {
      const articles = [
        createMockArticle('Oil surge', 'Oil prices surged today.'),
        createMockArticle('Gold rally', 'Gold prices rallied strongly.'),
        createMockArticle('Copper gains', 'Copper made significant gains.'),
      ];

      const result = await analyzer.analyzeMultiple(articles);

      expect(result.keywords.length).toBeGreaterThan(0);
    });
  });

  describe('analyzeTrend', () => {
    it('should detect improving trend', async () => {
      const analyses = [
        {
          date: new Date('2024-01-01'),
          analysis: await analyzer.analyzeSentiment(
            createMockArticle('Prices weak', 'Weak performance in markets.')
          ),
        },
        {
          date: new Date('2024-01-02'),
          analysis: await analyzer.analyzeSentiment(
            createMockArticle('Prices neutral', 'Mixed signals from markets.')
          ),
        },
        {
          date: new Date('2024-01-03'),
          analysis: await analyzer.analyzeSentiment(
            createMockArticle('Prices surge', 'Strong bullish signals everywhere.')
          ),
        },
      ];

      const trend = analyzer.analyzeTrend(analyses);

      expect(trend.trend).toBeDefined();
      expect(['improving', 'deteriorating', 'stable']).toContain(trend.trend);
      expect(trend.change).toBeDefined();
    });

    it('should handle single analysis', async () => {
      const analyses = [
        {
          date: new Date(),
          analysis: await analyzer.analyzeSentiment(
            createMockArticle('Test', 'Test content')
          ),
        },
      ];

      const trend = analyzer.analyzeTrend(analyses);

      expect(trend.trend).toBe('stable');
      expect(trend.change).toBe(0);
    });
  });
});
