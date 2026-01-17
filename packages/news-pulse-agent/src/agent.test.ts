import { NewsPulseAgent } from './agent';
import { NewsSource, CommodityType, AlertSeverity, EventCategory } from './types';

describe('NewsPulseAgent', () => {
  let agent: NewsPulseAgent;

  beforeEach(() => {
    agent = new NewsPulseAgent({
      sources: [NewsSource.REUTERS, NewsSource.BLOOMBERG],
      alertThresholds: {
        impactScore: 5,
        sentimentScore: 0.5,
        severity: 7,
      },
    });
  });

  describe('analyzeNews', () => {
    it('should analyze news successfully', async () => {
      const result = await agent.analyzeNews({
        query: {
          limit: 10,
        },
      });

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();

      if (result.data) {
        expect(result.data.articles).toBeDefined();
        expect(Array.isArray(result.data.articles)).toBe(true);
        expect(result.data.geopoliticalEvents).toBeDefined();
        expect(result.data.supplyChainDisruptions).toBeDefined();
        expect(result.data.sentimentAnalysis).toBeDefined();
        expect(result.data.impactScores).toBeDefined();
        expect(result.data.alerts).toBeDefined();
        expect(result.data.metadata).toBeDefined();
      }
    });

    it('should filter by keywords', async () => {
      const result = await agent.analyzeNews({
        query: {
          keywords: ['oil', 'energy'],
          limit: 5,
        },
      });

      expect(result.success).toBe(true);
      if (result.data) {
        expect(result.data.articles.length).toBeGreaterThan(0);
        result.data.articles.forEach(article => {
          const text = `${article.title} ${article.content}`.toLowerCase();
          expect(
            text.includes('oil') || text.includes('energy')
          ).toBe(true);
        });
      }
    });

    it('should include processing metadata', async () => {
      const result = await agent.analyzeNews({
        query: { limit: 5 },
      });

      expect(result.success).toBe(true);
      if (result.data) {
        expect(result.data.metadata.totalArticles).toBeGreaterThanOrEqual(0);
        expect(result.data.metadata.dateRange).toBeDefined();
        expect(result.data.metadata.processingTime).toBeGreaterThan(0);
      }
    });

    it('should handle empty results gracefully', async () => {
      const result = await agent.analyzeNews({
        query: {
          keywords: ['nonexistent-keyword-xyz123'],
          limit: 10,
        },
      });

      expect(result.success).toBe(true);
      if (result.data) {
        expect(result.data.articles.length).toBe(0);
      }
    });

    it('should detect geopolitical events', async () => {
      const result = await agent.analyzeNews({
        query: {
          keywords: ['tension', 'conflict', 'war'],
          limit: 10,
        },
      });

      expect(result.success).toBe(true);
      if (result.data && result.data.geopoliticalEvents.length > 0) {
        result.data.geopoliticalEvents.forEach(event => {
          expect(event.title).toBeDefined();
          expect(event.severity).toBeGreaterThanOrEqual(0);
          expect(event.severity).toBeLessThanOrEqual(10);
          expect(event.countries).toBeDefined();
        });
      }
    });

    it('should detect supply chain disruptions', async () => {
      const result = await agent.analyzeNews({
        query: {
          keywords: ['supply', 'disruption', 'shortage'],
          limit: 10,
        },
      });

      expect(result.success).toBe(true);
      if (result.data && result.data.supplyChainDisruptions.length > 0) {
        result.data.supplyChainDisruptions.forEach(disruption => {
          expect(disruption.title).toBeDefined();
          expect(disruption.severity).toBeGreaterThanOrEqual(0);
          expect(disruption.affectedRegions).toBeDefined();
          expect(disruption.affectedCommodities).toBeDefined();
        });
      }
    });

    it('should generate sentiment analysis', async () => {
      const result = await agent.analyzeNews({
        query: { limit: 10 },
      });

      expect(result.success).toBe(true);
      if (result.data) {
        const sentiment = result.data.sentimentAnalysis;
        expect(sentiment.sentiment).toBeDefined();
        expect(sentiment.score).toBeGreaterThanOrEqual(-1);
        expect(sentiment.score).toBeLessThanOrEqual(1);
        expect(sentiment.confidence).toBeGreaterThanOrEqual(0);
        expect(sentiment.confidence).toBeLessThanOrEqual(1);
      }
    });

    it('should generate impact scores for all commodities', async () => {
      const result = await agent.analyzeNews({
        query: { limit: 10 },
      });

      expect(result.success).toBe(true);
      if (result.data) {
        const impactScores = result.data.impactScores;
        expect(impactScores.length).toBeGreaterThan(0);

        impactScores.forEach(score => {
          expect(score.commodity).toBeDefined();
          expect(Object.values(CommodityType)).toContain(score.commodity);
          expect(score.impactScore).toBeGreaterThanOrEqual(-10);
          expect(score.impactScore).toBeLessThanOrEqual(10);
          expect(score.confidence).toBeGreaterThanOrEqual(0);
          expect(score.confidence).toBeLessThanOrEqual(1);
          expect(score.timeframe).toBeDefined();
          expect(['immediate', 'short_term', 'medium_term', 'long_term']).toContain(score.timeframe);
        });
      }
    });

    it('should generate alerts for significant events', async () => {
      const result = await agent.analyzeNews({
        query: {
          keywords: ['surge', 'crisis', 'shortage'],
          limit: 10,
        },
      });

      expect(result.success).toBe(true);
      if (result.data && result.data.alerts.length > 0) {
        result.data.alerts.forEach(alert => {
          expect(alert.id).toBeDefined();
          expect(alert.title).toBeDefined();
          expect(alert.message).toBeDefined();
          expect(Object.values(AlertSeverity)).toContain(alert.severity);
          expect(Object.values(EventCategory)).toContain(alert.category);
          expect(alert.affectedCommodities).toBeDefined();
          expect(alert.timestamp).toBeDefined();
        });
      }
    });
  });

  describe('getAlerts', () => {
    beforeEach(async () => {
      // Populate alerts by running analysis
      await agent.analyzeNews({
        query: { limit: 10 },
      });
    });

    it('should get all active alerts', async () => {
      const result = await agent.getAlerts({});

      expect(result.success).toBe(true);
      if (result.data) {
        expect(Array.isArray(result.data)).toBe(true);
      }
    });

    it('should filter alerts by severity', async () => {
      const result = await agent.getAlerts({
        severity: [AlertSeverity.HIGH, AlertSeverity.CRITICAL],
      });

      expect(result.success).toBe(true);
      if (result.data) {
        result.data.forEach(alert => {
          expect([AlertSeverity.HIGH, AlertSeverity.CRITICAL]).toContain(alert.severity);
        });
      }
    });

    it('should filter alerts by commodity', async () => {
      const result = await agent.getAlerts({
        commodities: [CommodityType.ENERGY],
      });

      expect(result.success).toBe(true);
      if (result.data) {
        result.data.forEach(alert => {
          expect(alert.affectedCommodities).toContain(CommodityType.ENERGY);
        });
      }
    });

    it('should filter alerts by category', async () => {
      const result = await agent.getAlerts({
        categories: [EventCategory.GEOPOLITICAL, EventCategory.SUPPLY_CHAIN],
      });

      expect(result.success).toBe(true);
      if (result.data) {
        result.data.forEach(alert => {
          expect([EventCategory.GEOPOLITICAL, EventCategory.SUPPLY_CHAIN]).toContain(alert.category);
        });
      }
    });

    it('should limit results', async () => {
      const result = await agent.getAlerts({
        limit: 3,
      });

      expect(result.success).toBe(true);
      if (result.data) {
        expect(result.data.length).toBeLessThanOrEqual(3);
      }
    });
  });

  describe('getImpactScores', () => {
    it('should get impact scores for all commodities', async () => {
      const result = await agent.getImpactScores({});

      expect(result.success).toBe(true);
      if (result.data) {
        expect(Array.isArray(result.data)).toBe(true);
        expect(result.data.length).toBeGreaterThan(0);
      }
    });

    it('should filter by commodities', async () => {
      const result = await agent.getImpactScores({
        commodities: [CommodityType.ENERGY, CommodityType.METALS],
      });

      expect(result.success).toBe(true);
      if (result.data) {
        result.data.forEach(score => {
          expect([CommodityType.ENERGY, CommodityType.METALS]).toContain(score.commodity);
        });
      }
    });

    it('should filter by timeframe', async () => {
      const result = await agent.getImpactScores({
        timeframe: ['immediate', 'short_term'],
      });

      expect(result.success).toBe(true);
      if (result.data) {
        result.data.forEach(score => {
          expect(['immediate', 'short_term']).toContain(score.timeframe);
        });
      }
    });
  });

  describe('configuration', () => {
    it('should update configuration', () => {
      const newConfig = {
        sources: [NewsSource.WSJ],
        alertThresholds: {
          impactScore: 8,
        },
      };

      agent.updateConfig(newConfig);
      const config = agent.getConfig();

      expect(config.sources).toEqual([NewsSource.WSJ]);
      expect(config.alertThresholds?.impactScore).toBe(8);
    });

    it('should get current configuration', () => {
      const config = agent.getConfig();

      expect(config).toBeDefined();
      expect(config.sources).toBeDefined();
      expect(config.alertThresholds).toBeDefined();
    });
  });

  describe('cleanup', () => {
    it('should cleanup expired alerts', async () => {
      await agent.analyzeNews({
        query: { limit: 10 },
      });

      // This should not throw
      expect(() => agent.cleanupExpiredAlerts()).not.toThrow();
    });
  });
});
