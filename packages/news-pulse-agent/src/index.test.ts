import { newsPulseAgent } from './index';
import { CommodityType, AlertSeverity } from './types';

describe('News Pulse Agent - Lucid SDK Integration', () => {
  describe('Agent Registration', () => {
    it('should have a registered agent', () => {
      expect(newsPulseAgent).toBeDefined();
      expect(newsPulseAgent.name).toBe('news-pulse-agent');
    });

    it('should have correct description', () => {
      expect(newsPulseAgent.description).toContain('news aggregation');
      expect(newsPulseAgent.description).toContain('sentiment analysis');
    });

    it('should have correct version', () => {
      expect(newsPulseAgent.version).toBe('1.0.0');
    });
  });

  describe('Entrypoints', () => {
    describe('initialize', () => {
      it('should initialize with default config', async () => {
        const result = await newsPulseAgent.invoke('initialize', {});

        expect(result.success).toBe(true);
        expect(result.message).toContain('initialized');
      });

      it('should initialize with custom config', async () => {
        const result = await newsPulseAgent.invoke('initialize', {
          alertThresholds: {
            impactScore: 8,
          },
        });

        expect(result.success).toBe(true);
      });
    });

    describe('healthCheck', () => {
      it('should return healthy status', async () => {
        const result = await newsPulseAgent.invoke('healthCheck', {});

        expect(result.status).toBe('healthy');
        expect(result.timestamp).toBeDefined();
      });
    });

    describe('analyzeNews', () => {
      it('should analyze news successfully', async () => {
        const result = await newsPulseAgent.invoke('analyzeNews', {
          query: {
            limit: 10,
          },
        });

        expect(result.success).toBe(true);
        expect(result.data).toBeDefined();

        if (result.data) {
          expect(result.data.articles).toBeDefined();
          expect(result.data.geopoliticalEvents).toBeDefined();
          expect(result.data.supplyChainDisruptions).toBeDefined();
          expect(result.data.sentimentAnalysis).toBeDefined();
          expect(result.data.impactScores).toBeDefined();
          expect(result.data.alerts).toBeDefined();
          expect(result.data.metadata).toBeDefined();
        }
      });

      it('should handle keyword filtering', async () => {
        const result = await newsPulseAgent.invoke('analyzeNews', {
          query: {
            keywords: ['oil', 'gas'],
            limit: 5,
          },
        });

        expect(result.success).toBe(true);
        if (result.data) {
          expect(result.data.articles.length).toBeGreaterThan(0);
        }
      });

      it('should auto-initialize if not initialized', async () => {
        // Agent should initialize automatically when called
        const result = await newsPulseAgent.invoke('analyzeNews', {
          query: { limit: 5 },
        });

        expect(result.success).toBe(true);
      });
    });

    describe('getAlerts', () => {
      beforeEach(async () => {
        // Populate alerts by analyzing news first
        await newsPulseAgent.invoke('analyzeNews', {
          query: { limit: 10 },
        });
      });

      it('should get all alerts', async () => {
        const result = await newsPulseAgent.invoke('getAlerts', {});

        expect(result.success).toBe(true);
        expect(result.data).toBeDefined();
        if (result.data) {
          expect(Array.isArray(result.data)).toBe(true);
        }
      });

      it('should filter by severity', async () => {
        const result = await newsPulseAgent.invoke('getAlerts', {
          severity: [AlertSeverity.HIGH, AlertSeverity.CRITICAL],
        });

        expect(result.success).toBe(true);
        if (result.data) {
          result.data.forEach((alert: any) => {
            expect([AlertSeverity.HIGH, AlertSeverity.CRITICAL]).toContain(alert.severity);
          });
        }
      });

      it('should filter by commodities', async () => {
        const result = await newsPulseAgent.invoke('getAlerts', {
          commodities: [CommodityType.ENERGY],
        });

        expect(result.success).toBe(true);
        if (result.data) {
          result.data.forEach((alert: any) => {
            expect(alert.affectedCommodities).toContain(CommodityType.ENERGY);
          });
        }
      });

      it('should limit results', async () => {
        const result = await newsPulseAgent.invoke('getAlerts', {
          limit: 3,
        });

        expect(result.success).toBe(true);
        if (result.data) {
          expect(result.data.length).toBeLessThanOrEqual(3);
        }
      });
    });

    describe('getImpactScores', () => {
      it('should get all impact scores', async () => {
        const result = await newsPulseAgent.invoke('getImpactScores', {});

        expect(result.success).toBe(true);
        expect(result.data).toBeDefined();
        if (result.data) {
          expect(Array.isArray(result.data)).toBe(true);
          expect(result.data.length).toBeGreaterThan(0);
        }
      });

      it('should filter by commodities', async () => {
        const result = await newsPulseAgent.invoke('getImpactScores', {
          commodities: [CommodityType.ENERGY, CommodityType.METALS],
        });

        expect(result.success).toBe(true);
        if (result.data) {
          result.data.forEach((score: any) => {
            expect([CommodityType.ENERGY, CommodityType.METALS]).toContain(score.commodity);
          });
        }
      });

      it('should filter by timeframe', async () => {
        const result = await newsPulseAgent.invoke('getImpactScores', {
          timeframe: ['immediate', 'short_term'],
        });

        expect(result.success).toBe(true);
        if (result.data) {
          result.data.forEach((score: any) => {
            expect(['immediate', 'short_term']).toContain(score.timeframe);
          });
        }
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid entrypoint gracefully', async () => {
      try {
        await newsPulseAgent.invoke('nonExistentEntrypoint', {});
        fail('Should have thrown an error');
      } catch (error) {
        expect(error).toBeDefined();
      }
    });
  });
});
