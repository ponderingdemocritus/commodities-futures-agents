import {
  SentimentAnalysis,
  Sentiment,
  NewsArticle,
} from '../types.js';

/**
 * Sentiment Analyzer
 * Analyzes sentiment of news articles and extracts market sentiment signals
 */
export class SentimentAnalyzer {
  private readonly positiveWords: Set<string>;
  private readonly negativeWords: Set<string>;
  private readonly intensifiers: Set<string>;
  private readonly negations: Set<string>;

  constructor() {
    // Positive sentiment words
    this.positiveWords = new Set([
      'surge', 'rally', 'gain', 'rise', 'increase', 'boost', 'improve',
      'growth', 'strong', 'bullish', 'optimistic', 'positive', 'recovery',
      'expansion', 'upward', 'strengthen', 'advance', 'climb', 'soar',
      'breakthrough', 'opportunity', 'success', 'favorable', 'robust',
      'momentum', 'outperform', 'exceed', 'beat', 'stability',
    ]);

    // Negative sentiment words
    this.negativeWords = new Set([
      'fall', 'decline', 'drop', 'decrease', 'plunge', 'crash', 'slump',
      'weak', 'bearish', 'pessimistic', 'negative', 'recession', 'crisis',
      'downward', 'weaken', 'retreat', 'tumble', 'sink', 'collapse',
      'concern', 'risk', 'threat', 'failure', 'unfavorable', 'volatile',
      'uncertainty', 'underperform', 'miss', 'shortfall', 'instability',
      'disruption', 'shortage', 'deficit',
    ]);

    // Intensifiers (amplify sentiment)
    this.intensifiers = new Set([
      'very', 'extremely', 'highly', 'significantly', 'substantially',
      'dramatically', 'sharply', 'severely', 'deeply', 'strongly',
      'massive', 'huge', 'major', 'critical', 'unprecedented',
    ]);

    // Negations (flip sentiment)
    this.negations = new Set([
      'not', 'no', 'never', 'neither', 'nor', 'none', 'nobody',
      'nothing', 'nowhere', "n't", 'hardly', 'barely', 'scarcely',
    ]);
  }

  /**
   * Analyze sentiment of a single article
   */
  async analyzeSentiment(article: NewsArticle): Promise<SentimentAnalysis> {
    const text = `${article.title} ${article.content}`.toLowerCase();
    const tokens = this.tokenize(text);

    const score = this.calculateSentimentScore(tokens);
    const sentiment = this.classifySentiment(score);
    const confidence = this.calculateConfidence(tokens, score);
    const keywords = this.extractKeywords(tokens);
    const entities = this.extractEntities(article);
    const aspects = this.analyzeAspects(article);

    return {
      sentiment,
      score,
      confidence,
      keywords,
      entities,
      aspects,
    };
  }

  /**
   * Analyze sentiment of multiple articles (aggregated)
   */
  async analyzeMultiple(articles: NewsArticle[]): Promise<SentimentAnalysis> {
    if (articles.length === 0) {
      return this.getDefaultSentiment();
    }

    const analyses = await Promise.all(
      articles.map(article => this.analyzeSentiment(article))
    );

    // Aggregate scores
    const totalScore = analyses.reduce((sum, a) => sum + a.score, 0);
    const avgScore = totalScore / analyses.length;

    // Aggregate keywords
    const keywordCounts = new Map<string, number>();
    analyses.forEach(a => {
      a.keywords.forEach(k => {
        keywordCounts.set(k, (keywordCounts.get(k) || 0) + 1);
      });
    });
    const topKeywords = Array.from(keywordCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([word]) => word);

    // Aggregate entities
    const allEntities = new Set<string>();
    analyses.forEach(a => a.entities.forEach(e => allEntities.add(e)));

    // Aggregate aspects
    const aspectsMap = new Map<string, { scores: number[]; sentiments: Sentiment[] }>();
    analyses.forEach(a => {
      Object.entries(a.aspects).forEach(([aspect, data]) => {
        if (!aspectsMap.has(aspect)) {
          aspectsMap.set(aspect, { scores: [], sentiments: [] });
        }
        aspectsMap.get(aspect)!.scores.push(data.score);
        aspectsMap.get(aspect)!.sentiments.push(data.sentiment);
      });
    });

    const aggregatedAspects: SentimentAnalysis['aspects'] = {};
    aspectsMap.forEach((data, aspect) => {
      const avgAspectScore = data.scores.reduce((a, b) => a + b, 0) / data.scores.length;
      aggregatedAspects[aspect] = {
        sentiment: this.classifySentiment(avgAspectScore),
        score: avgAspectScore,
      };
    });

    return {
      sentiment: this.classifySentiment(avgScore),
      score: avgScore,
      confidence: this.calculateAggregatedConfidence(analyses),
      keywords: topKeywords,
      entities: Array.from(allEntities),
      aspects: aggregatedAspects,
    };
  }

  /**
   * Tokenize text
   */
  private tokenize(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(token => token.length > 2);
  }

  /**
   * Calculate sentiment score (-1 to 1)
   */
  private calculateSentimentScore(tokens: string[]): number {
    let score = 0;
    let sentimentWordCount = 0;

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      const prevToken = i > 0 ? tokens[i - 1] : '';

      // Check for negation
      const isNegated = this.negations.has(prevToken);

      // Check for intensifier
      const isIntensified = this.intensifiers.has(prevToken);
      const multiplier = isIntensified ? 1.5 : 1.0;

      if (this.positiveWords.has(token)) {
        score += isNegated ? -1 * multiplier : 1 * multiplier;
        sentimentWordCount++;
      } else if (this.negativeWords.has(token)) {
        score += isNegated ? 1 * multiplier : -1 * multiplier;
        sentimentWordCount++;
      }
    }

    if (sentimentWordCount === 0) return 0;

    // Normalize to -1 to 1 range
    const normalizedScore = score / sentimentWordCount;
    return Math.max(-1, Math.min(1, normalizedScore));
  }

  /**
   * Classify sentiment based on score
   */
  private classifySentiment(score: number): Sentiment {
    if (score >= 0.6) return Sentiment.VERY_POSITIVE;
    if (score >= 0.2) return Sentiment.POSITIVE;
    if (score > -0.2) return Sentiment.NEUTRAL;
    if (score > -0.6) return Sentiment.NEGATIVE;
    return Sentiment.VERY_NEGATIVE;
  }

  /**
   * Calculate confidence in sentiment analysis
   */
  private calculateConfidence(tokens: string[], score: number): number {
    // Base confidence on number of sentiment words found
    const sentimentWords = tokens.filter(
      token => this.positiveWords.has(token) || this.negativeWords.has(token)
    );

    // More sentiment words = higher confidence
    const wordConfidence = Math.min(sentimentWords.length / 10, 1.0);

    // Extreme scores = higher confidence
    const scoreConfidence = Math.abs(score);

    // Combined confidence
    return (wordConfidence + scoreConfidence) / 2;
  }

  /**
   * Calculate aggregated confidence
   */
  private calculateAggregatedConfidence(analyses: SentimentAnalysis[]): number {
    if (analyses.length === 0) return 0;

    const avgConfidence = analyses.reduce((sum, a) => sum + a.confidence, 0) / analyses.length;

    // Agreement bonus: if sentiments are consistent, boost confidence
    const sentiments = analyses.map(a => a.sentiment);
    const uniqueSentiments = new Set(sentiments).size;
    const agreementBonus = 1 - (uniqueSentiments - 1) / 4; // Penalty for disagreement

    return Math.min(1.0, avgConfidence * agreementBonus);
  }

  /**
   * Extract important keywords
   */
  private extractKeywords(tokens: string[]): string[] {
    const keywords: string[] = [];

    for (const token of tokens) {
      if (
        this.positiveWords.has(token) ||
        this.negativeWords.has(token) ||
        this.intensifiers.has(token)
      ) {
        keywords.push(token);
      }
    }

    // Remove duplicates and limit to top 10
    return [...new Set(keywords)].slice(0, 10);
  }

  /**
   * Extract named entities (commodities, countries, companies)
   */
  private extractEntities(article: NewsArticle): string[] {
    const text = `${article.title} ${article.content}`;
    const entities = new Set<string>();

    // Extract capitalized words (potential entities)
    const capitalizedPattern = /\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b/g;
    const matches = text.match(capitalizedPattern);

    if (matches) {
      // Filter out common words and keep potential entities
      const commonWords = new Set(['The', 'A', 'An', 'This', 'That', 'These', 'Those']);
      matches.forEach(match => {
        if (!commonWords.has(match) && match.length > 2) {
          entities.add(match);
        }
      });
    }

    return Array.from(entities).slice(0, 15);
  }

  /**
   * Analyze different aspects (supply, demand, price, etc.)
   */
  private analyzeAspects(article: NewsArticle): SentimentAnalysis['aspects'] {
    const text = `${article.title} ${article.content}`.toLowerCase();
    const aspects: SentimentAnalysis['aspects'] = {};

    const aspectKeywords = {
      supply: ['supply', 'production', 'output', 'inventory', 'stock'],
      demand: ['demand', 'consumption', 'usage', 'appetite'],
      price: ['price', 'cost', 'value', 'expensive', 'cheap'],
      trade: ['trade', 'export', 'import', 'tariff', 'embargo'],
      production: ['production', 'manufacturing', 'output', 'yield'],
      geopolitical: ['war', 'conflict', 'sanction', 'political', 'tension'],
    };

    for (const [aspect, keywords] of Object.entries(aspectKeywords)) {
      const aspectText = keywords
        .map(keyword => {
          const regex = new RegExp(`([^.]*\\b${keyword}\\b[^.]*)`, 'gi');
          const matches = text.match(regex);
          return matches ? matches.join(' ') : '';
        })
        .join(' ');

      if (aspectText.length > 0) {
        const tokens = this.tokenize(aspectText);
        const score = this.calculateSentimentScore(tokens);
        aspects[aspect] = {
          sentiment: this.classifySentiment(score),
          score,
        };
      }
    }

    return aspects;
  }

  /**
   * Get default neutral sentiment
   */
  private getDefaultSentiment(): SentimentAnalysis {
    return {
      sentiment: Sentiment.NEUTRAL,
      score: 0,
      confidence: 0,
      keywords: [],
      entities: [],
      aspects: {},
    };
  }

  /**
   * Analyze sentiment trend over time
   */
  analyzeTrend(analyses: Array<{ date: Date; analysis: SentimentAnalysis }>): {
    trend: 'improving' | 'deteriorating' | 'stable';
    change: number;
  } {
    if (analyses.length < 2) {
      return { trend: 'stable', change: 0 };
    }

    // Sort by date
    analyses.sort((a, b) => a.date.getTime() - b.date.getTime());

    // Compare recent vs older sentiment
    const recentCount = Math.ceil(analyses.length / 3);
    const recent = analyses.slice(-recentCount);
    const older = analyses.slice(0, recentCount);

    const recentAvg = recent.reduce((sum, a) => sum + a.analysis.score, 0) / recent.length;
    const olderAvg = older.reduce((sum, a) => sum + a.analysis.score, 0) / older.length;

    const change = recentAvg - olderAvg;

    let trend: 'improving' | 'deteriorating' | 'stable';
    if (change > 0.1) trend = 'improving';
    else if (change < -0.1) trend = 'deteriorating';
    else trend = 'stable';

    return { trend, change };
  }
}
