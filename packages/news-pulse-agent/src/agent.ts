import {
  NewsQuery,
  NewsAggregationResult,
  NewsPulseConfig,
  AnalyzeNewsRequest,
  AnalyzeNewsResponse,
  GetAlertsRequest,
  GetAlertsResponse,
  GetImpactScoresRequest,
  GetImpactScoresResponse,
  Alert,
  AlertSeverity,
} from './types.js';

import { NewsAggregator } from './modules/newsAggregator.js';
import { GeopoliticalMonitor } from './modules/geopoliticalMonitor.js';
import { SupplyChainTracker } from './modules/supplyChainTracker.js';
import { SentimentAnalyzer } from './modules/sentimentAnalyzer.js';
import { ImpactScorer } from './modules/impactScorer.js';
import { AlertSystem } from './modules/alertSystem.js';

/**
 * News Pulse Agent
 * Main agent class that orchestrates all modules
 */
export class NewsPulseAgent {
  private newsAggregator: NewsAggregator;
  private geopoliticalMonitor: GeopoliticalMonitor;
  private supplyChainTracker: SupplyChainTracker;
  private sentimentAnalyzer: SentimentAnalyzer;
  private impactScorer: ImpactScorer;
  private alertSystem: AlertSystem;
  private config: NewsPulseConfig;

  constructor(config: NewsPulseConfig = {}) {
    this.config = config;

    // Initialize modules
    this.newsAggregator = new NewsAggregator(config.sources, true); // Mock mode enabled
    this.geopoliticalMonitor = new GeopoliticalMonitor();
    this.supplyChainTracker = new SupplyChainTracker();
    this.sentimentAnalyzer = new SentimentAnalyzer();
    this.impactScorer = new ImpactScorer();
    this.alertSystem = new AlertSystem(config.alertThresholds);
  }

  /**
   * Main analysis method - aggregates news and generates insights
   */
  async analyzeNews(request: AnalyzeNewsRequest): Promise<AnalyzeNewsResponse> {
    try {
      const startTime = Date.now();
      const query = request.query;

      // 1. Aggregate news from multiple sources
      const articles = await this.newsAggregator.aggregateNews(query);

      if (articles.length === 0) {
        return {
          success: true,
          data: this.getEmptyResult(query),
        };
      }

      // 2. Detect geopolitical events
      const geopoliticalEvents = await this.geopoliticalMonitor.detectEvents(articles);

      // 3. Detect supply chain disruptions
      const supplyChainDisruptions = await this.supplyChainTracker.detectDisruptions(articles);

      // 4. Analyze sentiment
      const sentimentAnalysis = await this.sentimentAnalyzer.analyzeMultiple(articles);

      // 5. Calculate impact scores
      const impactScores = await this.impactScorer.calculateImpacts(
        articles,
        geopoliticalEvents,
        supplyChainDisruptions,
        sentimentAnalysis
      );

      // 6. Generate alerts
      const alerts = await this.alertSystem.generateAlerts(
        articles,
        geopoliticalEvents,
        supplyChainDisruptions,
        impactScores
      );

      const processingTime = Date.now() - startTime;

      const result: NewsAggregationResult = {
        articles,
        geopoliticalEvents,
        supplyChainDisruptions,
        sentimentAnalysis,
        impactScores,
        alerts,
        metadata: {
          totalArticles: articles.length,
          dateRange: {
            start: query.startDate || this.getDefaultStartDate(),
            end: query.endDate || new Date(),
          },
          sources: this.config.sources || [],
          processingTime,
        },
      };

      return {
        success: true,
        data: result,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  }

  /**
   * Get active alerts
   */
  async getAlerts(request: GetAlertsRequest): Promise<GetAlertsResponse> {
    try {
      let alerts = this.alertSystem.getActiveAlerts();

      // Filter by severity
      if (request.severity && request.severity.length > 0) {
        alerts = alerts.filter(a => request.severity!.includes(a.severity));
      }

      // Filter by commodities
      if (request.commodities && request.commodities.length > 0) {
        alerts = alerts.filter(a =>
          a.affectedCommodities.some(c => request.commodities!.includes(c))
        );
      }

      // Filter by categories
      if (request.categories && request.categories.length > 0) {
        alerts = alerts.filter(a => request.categories!.includes(a.category));
      }

      // Limit results
      if (request.limit) {
        alerts = alerts.slice(0, request.limit);
      }

      return {
        success: true,
        data: alerts,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  }

  /**
   * Get impact scores
   */
  async getImpactScores(request: GetImpactScoresRequest): Promise<GetImpactScoresResponse> {
    try {
      // Get latest analysis
      const analysis = await this.analyzeNews({
        query: {
          limit: 50,
        },
      });

      if (!analysis.success || !analysis.data) {
        return {
          success: false,
          error: 'Failed to get impact scores',
        };
      }

      let impactScores = analysis.data.impactScores;

      // Filter by commodities
      if (request.commodities && request.commodities.length > 0) {
        impactScores = impactScores.filter(score =>
          request.commodities!.includes(score.commodity)
        );
      }

      // Filter by timeframe
      if (request.timeframe && request.timeframe.length > 0) {
        impactScores = impactScores.filter(score =>
          request.timeframe!.includes(score.timeframe)
        );
      }

      return {
        success: true,
        data: impactScores,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  }

  /**
   * Get empty result template
   */
  private getEmptyResult(query: NewsQuery): NewsAggregationResult {
    return {
      articles: [],
      geopoliticalEvents: [],
      supplyChainDisruptions: [],
      sentimentAnalysis: {
        sentiment: require('./types.js').Sentiment.NEUTRAL,
        score: 0,
        confidence: 0,
        keywords: [],
        entities: [],
        aspects: {},
      },
      impactScores: [],
      alerts: [],
      metadata: {
        totalArticles: 0,
        dateRange: {
          start: query.startDate || this.getDefaultStartDate(),
          end: query.endDate || new Date(),
        },
        sources: [],
        processingTime: 0,
      },
    };
  }

  /**
   * Get default start date (7 days ago)
   */
  private getDefaultStartDate(): Date {
    const date = new Date();
    date.setDate(date.getDate() - 7);
    return date;
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<NewsPulseConfig>): void {
    this.config = { ...this.config, ...config };

    // Update modules with new config
    if (config.sources) {
      this.newsAggregator = new NewsAggregator(config.sources, true);
    }

    if (config.alertThresholds) {
      this.alertSystem = new AlertSystem(config.alertThresholds);
    }
  }

  /**
   * Get current configuration
   */
  getConfig(): NewsPulseConfig {
    return { ...this.config };
  }

  /**
   * Clean up expired alerts
   */
  cleanupExpiredAlerts(): void {
    this.alertSystem.clearExpiredAlerts();
  }
}
