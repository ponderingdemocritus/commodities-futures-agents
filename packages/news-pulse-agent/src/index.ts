// Use mock SDK for development (replace with actual @lucid-agents/sdk in production)
import { Agent, Entrypoint } from './lucid-sdk-mock.js';
import { NewsPulseAgent } from './agent.js';
import {
  AnalyzeNewsRequest,
  AnalyzeNewsResponse,
  GetAlertsRequest,
  GetAlertsResponse,
  GetImpactScoresRequest,
  GetImpactScoresResponse,
  NewsPulseConfig,
} from './types.js';

/**
 * News Pulse Agent - Lucid SDK Integration
 * Aggregates commodity market news, geopolitical events, and supply chain disruptions
 * with sentiment analysis and impact scoring
 */

// Initialize the agent
const agent = new Agent({
  name: 'news-pulse-agent',
  description: 'Market news aggregation and sentiment analysis agent for commodity futures trading',
  version: '1.0.0',
});

// Global agent instance
let newsPulseAgent: NewsPulseAgent;

/**
 * Initialize entrypoint
 * Sets up the agent with optional configuration
 */
const initializeEntrypoint: Entrypoint<NewsPulseConfig, { success: boolean; message: string }> = {
  name: 'initialize',
  description: 'Initialize the News Pulse Agent with custom configuration',
  handler: async (input: NewsPulseConfig) => {
    try {
      newsPulseAgent = new NewsPulseAgent(input);
      return {
        success: true,
        message: 'News Pulse Agent initialized successfully',
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Initialization failed',
      };
    }
  },
};

/**
 * Analyze news entrypoint
 * Main analysis endpoint that aggregates news, detects events, analyzes sentiment,
 * and generates impact scores and alerts
 */
const analyzeNewsEntrypoint: Entrypoint<AnalyzeNewsRequest, AnalyzeNewsResponse> = {
  name: 'analyzeNews',
  description: 'Analyze commodity market news and generate insights',
  handler: async (input: AnalyzeNewsRequest) => {
    try {
      // Initialize agent if not already done
      if (!newsPulseAgent) {
        newsPulseAgent = new NewsPulseAgent(input.config);
      }

      return await newsPulseAgent.analyzeNews(input);
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Analysis failed',
      };
    }
  },
};

/**
 * Get alerts entrypoint
 * Retrieves active alerts based on filters
 */
const getAlertsEntrypoint: Entrypoint<GetAlertsRequest, GetAlertsResponse> = {
  name: 'getAlerts',
  description: 'Get active alerts for commodity markets',
  handler: async (input: GetAlertsRequest) => {
    try {
      if (!newsPulseAgent) {
        newsPulseAgent = new NewsPulseAgent();
      }

      return await newsPulseAgent.getAlerts(input);
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get alerts',
      };
    }
  },
};

/**
 * Get impact scores entrypoint
 * Retrieves impact scores for commodities
 */
const getImpactScoresEntrypoint: Entrypoint<GetImpactScoresRequest, GetImpactScoresResponse> = {
  name: 'getImpactScores',
  description: 'Get impact scores for commodity prices',
  handler: async (input: GetImpactScoresRequest) => {
    try {
      if (!newsPulseAgent) {
        newsPulseAgent = new NewsPulseAgent();
      }

      return await newsPulseAgent.getImpactScores(input);
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get impact scores',
      };
    }
  },
};

/**
 * Health check entrypoint
 */
const healthCheckEntrypoint: Entrypoint<{}, { status: string; timestamp: string }> = {
  name: 'healthCheck',
  description: 'Check agent health status',
  handler: async () => {
    return {
      status: 'healthy',
      timestamp: new Date().toISOString(),
    };
  },
};

// Register entrypoints
agent.registerEntrypoint(initializeEntrypoint);
agent.registerEntrypoint(analyzeNewsEntrypoint);
agent.registerEntrypoint(getAlertsEntrypoint);
agent.registerEntrypoint(getImpactScoresEntrypoint);
agent.registerEntrypoint(healthCheckEntrypoint);

// Export agent and types
export { agent as newsPulseAgent };
export type {
  AnalyzeNewsRequest,
  AnalyzeNewsResponse,
  GetAlertsRequest,
  GetAlertsResponse,
  GetImpactScoresRequest,
  GetImpactScoresResponse,
  NewsPulseConfig,
};

// Export all types for external use
export * from './types.js';

// Start the agent if running directly
if (import.meta.url === `file://${process.argv[1]}`) {
  agent.start().catch(console.error);
}

export default agent;
