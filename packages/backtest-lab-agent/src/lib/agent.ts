import { z } from "zod";
import { createAgentApp } from "@lucid-agents/hono";
import { createAgent } from "@lucid-agents/core";
import { http } from "@lucid-agents/http";
import { payments, paymentsFromEnv } from "@lucid-agents/payments";

// Create agent with optional payments configuration
let agentBuilder = createAgent({
  name: process.env.AGENT_NAME ?? "backtest-lab-agent",
  version: process.env.AGENT_VERSION ?? "0.1.0",
  description: process.env.AGENT_DESCRIPTION ?? "Strategy backtesting engine with historical data analysis, performance metrics, and ML model validation for trading systems",
}).use(http());

// Only add payments if PAYMENTS_RECEIVABLE_ADDRESS is configured
if (process.env.PAYMENTS_RECEIVABLE_ADDRESS) {
  agentBuilder = agentBuilder.use(payments({ config: paymentsFromEnv() }));
}

const agent = await agentBuilder.build();

const { app, addEntrypoint } = await createAgentApp(agent);

// ============================================================================
// Types and Interfaces
// ============================================================================

interface TradeSignal {
  timestamp: number;
  type: "buy" | "sell";
  price: number;
  size: number;
}

interface Position {
  entryPrice: number;
  entryTime: number;
  size: number;
  side: "long" | "short";
}

interface Trade {
  entryPrice: number;
  exitPrice: number;
  entryTime: number;
  exitTime: number;
  size: number;
  side: "long" | "short";
  pnl: number;
  return: number;
}

interface PerformanceMetrics {
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  totalPnL: number;
  averagePnL: number;
  averageWin: number;
  averageLoss: number;
  profitFactor: number;
  sharpeRatio: number;
  maxDrawdown: number;
  maxDrawdownPercent: number;
  returnOnCapital: number;
}

interface PriceBar {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

// ============================================================================
// Backtesting Engine
// ============================================================================

class BacktestEngine {
  private historicalData: PriceBar[];
  private initialCapital: number;
  private currentCapital: number;
  private position: Position | null = null;
  private trades: Trade[] = [];
  private equity: number[] = [];

  constructor(historicalData: PriceBar[], initialCapital: number) {
    this.historicalData = historicalData;
    this.initialCapital = initialCapital;
    this.currentCapital = initialCapital;
  }

  // Simple Moving Average strategy
  private generateSMASignals(shortPeriod: number, longPeriod: number): TradeSignal[] {
    const signals: TradeSignal[] = [];

    for (let i = longPeriod; i < this.historicalData.length; i++) {
      const shortSMA = this.calculateSMA(i, shortPeriod);
      const longSMA = this.calculateSMA(i, longPeriod);
      const prevShortSMA = this.calculateSMA(i - 1, shortPeriod);
      const prevLongSMA = this.calculateSMA(i - 1, longPeriod);

      // Golden cross - buy signal
      if (prevShortSMA <= prevLongSMA && shortSMA > longSMA) {
        signals.push({
          timestamp: this.historicalData[i].timestamp,
          type: "buy",
          price: this.historicalData[i].close,
          size: 1,
        });
      }
      // Death cross - sell signal
      else if (prevShortSMA >= prevLongSMA && shortSMA < longSMA) {
        signals.push({
          timestamp: this.historicalData[i].timestamp,
          type: "sell",
          price: this.historicalData[i].close,
          size: 1,
        });
      }
    }

    return signals;
  }

  private calculateSMA(endIndex: number, period: number): number {
    let sum = 0;
    for (let i = endIndex - period + 1; i <= endIndex; i++) {
      sum += this.historicalData[i].close;
    }
    return sum / period;
  }

  // RSI strategy
  private generateRSISignals(period: number, oversold: number, overbought: number): TradeSignal[] {
    const signals: TradeSignal[] = [];

    for (let i = period + 1; i < this.historicalData.length; i++) {
      const rsi = this.calculateRSI(i, period);
      const prevRSI = this.calculateRSI(i - 1, period);

      // Oversold - buy signal
      if (prevRSI <= oversold && rsi > oversold) {
        signals.push({
          timestamp: this.historicalData[i].timestamp,
          type: "buy",
          price: this.historicalData[i].close,
          size: 1,
        });
      }
      // Overbought - sell signal
      else if (prevRSI >= overbought && rsi < overbought) {
        signals.push({
          timestamp: this.historicalData[i].timestamp,
          type: "sell",
          price: this.historicalData[i].close,
          size: 1,
        });
      }
    }

    return signals;
  }

  private calculateRSI(endIndex: number, period: number): number {
    let gains = 0;
    let losses = 0;

    for (let i = endIndex - period + 1; i <= endIndex; i++) {
      const change = this.historicalData[i].close - this.historicalData[i - 1].close;
      if (change > 0) {
        gains += change;
      } else {
        losses += Math.abs(change);
      }
    }

    const avgGain = gains / period;
    const avgLoss = losses / period;

    if (avgLoss === 0) return 100;
    const rs = avgGain / avgLoss;
    return 100 - (100 / (1 + rs));
  }

  // Execute backtest with signals
  runBacktest(signals: TradeSignal[]): void {
    this.trades = [];
    this.currentCapital = this.initialCapital;
    this.position = null;
    this.equity = [this.initialCapital];

    for (const signal of signals) {
      if (signal.type === "buy" && !this.position) {
        // Open long position
        this.position = {
          entryPrice: signal.price,
          entryTime: signal.timestamp,
          size: signal.size,
          side: "long",
        };
      } else if (signal.type === "sell" && this.position && this.position.side === "long") {
        // Close long position
        const pnl = (signal.price - this.position.entryPrice) * this.position.size;
        const returnPct = ((signal.price - this.position.entryPrice) / this.position.entryPrice) * 100;

        this.trades.push({
          entryPrice: this.position.entryPrice,
          exitPrice: signal.price,
          entryTime: this.position.entryTime,
          exitTime: signal.timestamp,
          size: this.position.size,
          side: this.position.side,
          pnl,
          return: returnPct,
        });

        this.currentCapital += pnl;
        this.equity.push(this.currentCapital);
        this.position = null;
      }
    }
  }

  // Calculate performance metrics
  calculateMetrics(): PerformanceMetrics {
    const winningTrades = this.trades.filter(t => t.pnl > 0);
    const losingTrades = this.trades.filter(t => t.pnl <= 0);

    const totalPnL = this.trades.reduce((sum, t) => sum + t.pnl, 0);
    const totalWins = winningTrades.reduce((sum, t) => sum + t.pnl, 0);
    const totalLosses = Math.abs(losingTrades.reduce((sum, t) => sum + t.pnl, 0));

    const averagePnL = this.trades.length > 0 ? totalPnL / this.trades.length : 0;
    const averageWin = winningTrades.length > 0 ? totalWins / winningTrades.length : 0;
    const averageLoss = losingTrades.length > 0 ? totalLosses / losingTrades.length : 0;

    // Use a large number instead of Infinity for JSON compatibility
    const profitFactor = totalLosses > 0 ? totalWins / totalLosses : totalWins > 0 ? 999999 : 0;

    // Calculate Sharpe Ratio (assuming 252 trading days per year)
    const returns = this.trades.map(t => t.return);
    const avgReturn = returns.length > 0 ? returns.reduce((a, b) => a + b, 0) / returns.length : 0;
    const stdDev = this.calculateStdDev(returns, avgReturn);
    const sharpeRatio = stdDev > 0 ? (avgReturn / stdDev) * Math.sqrt(252) : 0;

    // Calculate Maximum Drawdown
    const { maxDrawdown, maxDrawdownPercent } = this.calculateMaxDrawdown();

    return {
      totalTrades: this.trades.length,
      winningTrades: winningTrades.length,
      losingTrades: losingTrades.length,
      winRate: this.trades.length > 0 ? (winningTrades.length / this.trades.length) * 100 : 0,
      totalPnL,
      averagePnL,
      averageWin,
      averageLoss,
      profitFactor,
      sharpeRatio,
      maxDrawdown,
      maxDrawdownPercent,
      returnOnCapital: (totalPnL / this.initialCapital) * 100,
    };
  }

  private calculateStdDev(values: number[], mean: number): number {
    if (values.length === 0) return 0;
    const squareDiffs = values.map(value => Math.pow(value - mean, 2));
    const avgSquareDiff = squareDiffs.reduce((a, b) => a + b, 0) / values.length;
    return Math.sqrt(avgSquareDiff);
  }

  private calculateMaxDrawdown(): { maxDrawdown: number; maxDrawdownPercent: number } {
    let maxDrawdown = 0;
    let maxDrawdownPercent = 0;
    let peak = this.equity[0];

    for (const equity of this.equity) {
      if (equity > peak) {
        peak = equity;
      }
      const drawdown = peak - equity;
      const drawdownPercent = peak > 0 ? (drawdown / peak) * 100 : 0;

      if (drawdown > maxDrawdown) {
        maxDrawdown = drawdown;
        maxDrawdownPercent = drawdownPercent;
      }
    }

    return { maxDrawdown, maxDrawdownPercent };
  }

  getTrades(): Trade[] {
    return this.trades;
  }

  getEquityCurve(): number[] {
    return this.equity;
  }
}

// ============================================================================
// Monte Carlo Simulation
// ============================================================================

class MonteCarloSimulator {
  private trades: Trade[];
  private initialCapital: number;

  constructor(trades: Trade[], initialCapital: number) {
    this.trades = trades;
    this.initialCapital = initialCapital;
  }

  // Run Monte Carlo simulation by randomly resampling trades
  simulate(numSimulations: number): {
    simulations: number[];
    mean: number;
    median: number;
    stdDev: number;
    percentile5: number;
    percentile95: number;
    worstCase: number;
    bestCase: number;
  } {
    const results: number[] = [];

    for (let i = 0; i < numSimulations; i++) {
      let capital = this.initialCapital;

      // Randomly sample trades with replacement
      for (let j = 0; j < this.trades.length; j++) {
        const randomTrade = this.trades[Math.floor(Math.random() * this.trades.length)];
        capital += randomTrade.pnl;
      }

      results.push(capital);
    }

    results.sort((a, b) => a - b);

    const mean = results.reduce((a, b) => a + b, 0) / results.length;
    const median = results[Math.floor(results.length / 2)];
    const stdDev = this.calculateStdDev(results, mean);
    const percentile5 = results[Math.floor(results.length * 0.05)];
    const percentile95 = results[Math.floor(results.length * 0.95)];
    const worstCase = results[0];
    const bestCase = results[results.length - 1];

    return {
      simulations: results,
      mean,
      median,
      stdDev,
      percentile5,
      percentile95,
      worstCase,
      bestCase,
    };
  }

  private calculateStdDev(values: number[], mean: number): number {
    if (values.length === 0) return 0;
    const squareDiffs = values.map(value => Math.pow(value - mean, 2));
    const avgSquareDiff = squareDiffs.reduce((a, b) => a + b, 0) / values.length;
    return Math.sqrt(avgSquareDiff);
  }
}

// ============================================================================
// Walk-Forward Analysis
// ============================================================================

class WalkForwardAnalyzer {
  private historicalData: PriceBar[];
  private initialCapital: number;

  constructor(historicalData: PriceBar[], initialCapital: number) {
    this.historicalData = historicalData;
    this.initialCapital = initialCapital;
  }

  // Perform walk-forward analysis
  analyze(
    inSamplePeriod: number,
    outSamplePeriod: number,
    optimizationFn: (data: PriceBar[]) => { shortPeriod: number; longPeriod: number }
  ): {
    periods: Array<{
      inSampleStart: number;
      inSampleEnd: number;
      outSampleStart: number;
      outSampleEnd: number;
      optimizedParams: { shortPeriod: number; longPeriod: number };
      inSampleMetrics: PerformanceMetrics;
      outSampleMetrics: PerformanceMetrics;
    }>;
    overallMetrics: {
      avgInSampleReturn: number;
      avgOutSampleReturn: number;
      consistency: number;
    };
  } {
    const periods = [];
    let currentIndex = 0;

    while (currentIndex + inSamplePeriod + outSamplePeriod <= this.historicalData.length) {
      const inSampleData = this.historicalData.slice(currentIndex, currentIndex + inSamplePeriod);
      const outSampleData = this.historicalData.slice(
        currentIndex + inSamplePeriod,
        currentIndex + inSamplePeriod + outSamplePeriod
      );

      // Optimize parameters on in-sample data
      const optimizedParams = optimizationFn(inSampleData);

      // Test on in-sample data
      const inSampleEngine = new BacktestEngine(inSampleData, this.initialCapital);
      const inSampleSignals = inSampleEngine["generateSMASignals"](
        optimizedParams.shortPeriod,
        optimizedParams.longPeriod
      );
      inSampleEngine.runBacktest(inSampleSignals);
      const inSampleMetrics = inSampleEngine.calculateMetrics();

      // Test on out-sample data
      const outSampleEngine = new BacktestEngine(outSampleData, this.initialCapital);
      const outSampleSignals = outSampleEngine["generateSMASignals"](
        optimizedParams.shortPeriod,
        optimizedParams.longPeriod
      );
      outSampleEngine.runBacktest(outSampleSignals);
      const outSampleMetrics = outSampleEngine.calculateMetrics();

      periods.push({
        inSampleStart: inSampleData[0].timestamp,
        inSampleEnd: inSampleData[inSampleData.length - 1].timestamp,
        outSampleStart: outSampleData[0].timestamp,
        outSampleEnd: outSampleData[outSampleData.length - 1].timestamp,
        optimizedParams,
        inSampleMetrics,
        outSampleMetrics,
      });

      currentIndex += outSamplePeriod;
    }

    // Calculate overall metrics
    const avgInSampleReturn = periods.reduce((sum, p) => sum + p.inSampleMetrics.returnOnCapital, 0) / periods.length;
    const avgOutSampleReturn = periods.reduce((sum, p) => sum + p.outSampleMetrics.returnOnCapital, 0) / periods.length;
    const consistency = avgOutSampleReturn > 0 ? (avgOutSampleReturn / avgInSampleReturn) * 100 : 0;

    return {
      periods,
      overallMetrics: {
        avgInSampleReturn,
        avgOutSampleReturn,
        consistency,
      },
    };
  }
}

// ============================================================================
// Parameter Optimization
// ============================================================================

class ParameterOptimizer {
  private historicalData: PriceBar[];
  private initialCapital: number;

  constructor(historicalData: PriceBar[], initialCapital: number) {
    this.historicalData = historicalData;
    this.initialCapital = initialCapital;
  }

  // Grid search optimization for SMA strategy
  optimizeSMA(
    shortRange: [number, number, number], // [min, max, step]
    longRange: [number, number, number]
  ): {
    bestParams: { shortPeriod: number; longPeriod: number };
    bestMetrics: PerformanceMetrics;
    allResults: Array<{
      shortPeriod: number;
      longPeriod: number;
      sharpeRatio: number;
      returnOnCapital: number;
    }>;
  } {
    let bestSharpe = -Infinity;
    let bestParams = { shortPeriod: shortRange[0], longPeriod: longRange[0] };
    let bestMetrics: PerformanceMetrics | null = null;
    const allResults = [];

    for (let short = shortRange[0]; short <= shortRange[1]; short += shortRange[2]) {
      for (let long = longRange[0]; long <= longRange[1]; long += longRange[2]) {
        if (short >= long) continue; // Short period must be less than long period

        const engine = new BacktestEngine(this.historicalData, this.initialCapital);
        const signals = engine["generateSMASignals"](short, long);
        engine.runBacktest(signals);
        const metrics = engine.calculateMetrics();

        allResults.push({
          shortPeriod: short,
          longPeriod: long,
          sharpeRatio: metrics.sharpeRatio,
          returnOnCapital: metrics.returnOnCapital,
        });

        if (metrics.sharpeRatio > bestSharpe) {
          bestSharpe = metrics.sharpeRatio;
          bestParams = { shortPeriod: short, longPeriod: long };
          bestMetrics = metrics;
        }
      }
    }

    return {
      bestParams,
      bestMetrics: bestMetrics!,
      allResults,
    };
  }
}

// ============================================================================
// ML Model Validation Framework
// ============================================================================

interface MLPrediction {
  timestamp: number;
  predictedReturn: number;
  actualReturn?: number;
}

class MLModelValidator {
  private historicalData: PriceBar[];

  constructor(historicalData: PriceBar[]) {
    this.historicalData = historicalData;
  }

  // Simple linear regression model for demonstration
  private trainLinearModel(features: number[][], targets: number[]): { slope: number; intercept: number } {
    // Using simple linear regression (single feature for simplicity)
    const n = features.length;
    if (n === 0) {
      return { slope: 0, intercept: 0 };
    }

    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;

    for (let i = 0; i < n; i++) {
      const x = features[i][0]; // Using first feature
      const y = targets[i];
      sumX += x;
      sumY += y;
      sumXY += x * y;
      sumX2 += x * x;
    }

    const denominator = n * sumX2 - sumX * sumX;
    const slope = denominator !== 0 ? (n * sumXY - sumX * sumY) / denominator : 0;
    const intercept = n > 0 ? (sumY - slope * sumX) / n : 0;

    // Handle NaN or Infinity
    return {
      slope: isFinite(slope) ? slope : 0,
      intercept: isFinite(intercept) ? intercept : 0,
    };
  }

  // Cross-validation
  validateModel(
    numFolds: number = 5,
    featureWindow: number = 10
  ): {
    predictions: MLPrediction[];
    metrics: {
      mse: number;
      mae: number;
      r2: number;
      directionAccuracy: number;
    };
  } {
    const predictions: MLPrediction[] = [];
    const foldSize = Math.floor((this.historicalData.length - featureWindow) / numFolds);

    for (let fold = 0; fold < numFolds; fold++) {
      const testStart = fold * foldSize + featureWindow;
      const testEnd = Math.min(testStart + foldSize, this.historicalData.length);

      // Prepare training data (all data before test set)
      const trainFeatures: number[][] = [];
      const trainTargets: number[] = [];

      for (let i = featureWindow + 1; i < testStart; i++) {
        // Feature: average return over past window
        const returns = [];
        for (let j = 1; j <= featureWindow; j++) {
          if (i - j - 1 < 0) continue; // Skip if out of bounds
          const ret = (this.historicalData[i - j].close - this.historicalData[i - j - 1].close) /
                      this.historicalData[i - j - 1].close;
          returns.push(ret);
        }
        if (returns.length === 0) continue; // Skip if no valid returns
        const avgReturn = returns.reduce((a, b) => a + b, 0) / returns.length;
        trainFeatures.push([avgReturn]);

        // Target: next period return
        const target = (this.historicalData[i].close - this.historicalData[i - 1].close) /
                       this.historicalData[i - 1].close;
        trainTargets.push(target);
      }

      // Train model
      const model = this.trainLinearModel(trainFeatures, trainTargets);

      // Make predictions on test set
      for (let i = testStart; i < testEnd; i++) {
        if (i < featureWindow + 1) continue; // Need enough history
        const returns = [];
        for (let j = 1; j <= featureWindow; j++) {
          if (i - j - 1 < 0) continue; // Skip if out of bounds
          const ret = (this.historicalData[i - j].close - this.historicalData[i - j - 1].close) /
                      this.historicalData[i - j - 1].close;
          returns.push(ret);
        }
        if (returns.length === 0) continue; // Skip if no valid returns
        const avgReturn = returns.reduce((a, b) => a + b, 0) / returns.length;
        const predictedReturn = model.slope * avgReturn + model.intercept;

        const actualReturn = (this.historicalData[i].close - this.historicalData[i - 1].close) /
                            this.historicalData[i - 1].close;

        predictions.push({
          timestamp: this.historicalData[i].timestamp,
          predictedReturn,
          actualReturn,
        });
      }
    }

    // Calculate validation metrics
    if (predictions.length === 0) {
      return {
        predictions: [],
        metrics: {
          mse: 0,
          mae: 0,
          r2: 0,
          directionAccuracy: 0,
        },
      };
    }

    const errors = predictions.map(p => p.actualReturn! - p.predictedReturn);
    const mse = errors.reduce((sum, e) => sum + e * e, 0) / errors.length;
    const mae = errors.reduce((sum, e) => sum + Math.abs(e), 0) / errors.length;

    const actualMean = predictions.reduce((sum, p) => sum + p.actualReturn!, 0) / predictions.length;
    const totalSS = predictions.reduce((sum, p) => sum + Math.pow(p.actualReturn! - actualMean, 2), 0);
    const residualSS = errors.reduce((sum, e) => sum + e * e, 0);
    const r2 = totalSS !== 0 ? 1 - (residualSS / totalSS) : 0;

    const correctDirections = predictions.filter(p =>
      (p.predictedReturn > 0 && p.actualReturn! > 0) ||
      (p.predictedReturn < 0 && p.actualReturn! < 0)
    ).length;
    const directionAccuracy = (correctDirections / predictions.length) * 100;

    return {
      predictions,
      metrics: {
        mse,
        mae,
        r2,
        directionAccuracy,
      },
    };
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

function generateSyntheticData(numBars: number, startPrice: number, volatility: number): PriceBar[] {
  const data: PriceBar[] = [];
  let currentPrice = startPrice;
  const startTime = Date.now() - (numBars * 86400000); // Start numBars days ago

  for (let i = 0; i < numBars; i++) {
    const change = (Math.random() - 0.5) * volatility;
    const open = currentPrice;
    const close = currentPrice * (1 + change);
    const high = Math.max(open, close) * (1 + Math.random() * 0.01);
    const low = Math.min(open, close) * (1 - Math.random() * 0.01);
    const volume = Math.floor(Math.random() * 1000000) + 100000;

    data.push({
      timestamp: startTime + (i * 86400000),
      open,
      high,
      low,
      close,
      volume,
    });

    currentPrice = close;
  }

  return data;
}

// ============================================================================
// API Entrypoints
// ============================================================================

// 1. Run Backtest with SMA Strategy
const backtestSMASchema = z.object({
  historicalData: z.array(z.object({
    timestamp: z.number(),
    open: z.number(),
    high: z.number(),
    low: z.number(),
    close: z.number(),
    volume: z.number(),
  })).optional(),
  initialCapital: z.number().positive().default(100000),
  shortPeriod: z.number().int().positive().default(20),
  longPeriod: z.number().int().positive().default(50),
  generateSynthetic: z.boolean().default(false),
  numBars: z.number().int().positive().default(500),
  startPrice: z.number().positive().default(100),
  volatility: z.number().positive().default(0.02),
});

addEntrypoint({
  key: "backtest-sma",
  description: "Run backtest using Simple Moving Average (SMA) crossover strategy",
  input: backtestSMASchema,
  handler: async (ctx) => {
    const input = ctx.input as z.infer<typeof backtestSMASchema>;

    let data: PriceBar[];
    if (input.generateSynthetic || !input.historicalData) {
      data = generateSyntheticData(input.numBars, input.startPrice, input.volatility);
    } else {
      data = input.historicalData;
    }

    const engine = new BacktestEngine(data, input.initialCapital);
    const signals = engine["generateSMASignals"](input.shortPeriod, input.longPeriod);
    engine.runBacktest(signals);
    const metrics = engine.calculateMetrics();
    const trades = engine.getTrades();
    const equityCurve = engine.getEquityCurve();

    return {
      output: {
        strategy: "SMA Crossover",
        parameters: {
          shortPeriod: input.shortPeriod,
          longPeriod: input.longPeriod,
          initialCapital: input.initialCapital,
        },
        metrics,
        trades: trades.slice(0, 20), // Return first 20 trades
        totalTrades: trades.length,
        equityCurve: equityCurve.slice(0, 100), // Return first 100 equity points
        finalCapital: equityCurve[equityCurve.length - 1],
      },
    };
  },
});

// 2. Run Backtest with RSI Strategy
const backtestRSISchema = z.object({
  historicalData: z.array(z.object({
    timestamp: z.number(),
    open: z.number(),
    high: z.number(),
    low: z.number(),
    close: z.number(),
    volume: z.number(),
  })).optional(),
  initialCapital: z.number().positive().default(100000),
  period: z.number().int().positive().default(14),
  oversold: z.number().min(0).max(100).default(30),
  overbought: z.number().min(0).max(100).default(70),
  generateSynthetic: z.boolean().default(false),
  numBars: z.number().int().positive().default(500),
  startPrice: z.number().positive().default(100),
  volatility: z.number().positive().default(0.02),
});

addEntrypoint({
  key: "backtest-rsi",
  description: "Run backtest using Relative Strength Index (RSI) strategy",
  input: backtestRSISchema,
  handler: async (ctx) => {
    const input = ctx.input as z.infer<typeof backtestRSISchema>;

    let data: PriceBar[];
    if (input.generateSynthetic || !input.historicalData) {
      data = generateSyntheticData(input.numBars, input.startPrice, input.volatility);
    } else {
      data = input.historicalData;
    }

    const engine = new BacktestEngine(data, input.initialCapital);
    const signals = engine["generateRSISignals"](input.period, input.oversold, input.overbought);
    engine.runBacktest(signals);
    const metrics = engine.calculateMetrics();
    const trades = engine.getTrades();
    const equityCurve = engine.getEquityCurve();

    return {
      output: {
        strategy: "RSI",
        parameters: {
          period: input.period,
          oversold: input.oversold,
          overbought: input.overbought,
          initialCapital: input.initialCapital,
        },
        metrics,
        trades: trades.slice(0, 20),
        totalTrades: trades.length,
        equityCurve: equityCurve.slice(0, 100),
        finalCapital: equityCurve[equityCurve.length - 1],
      },
    };
  },
});

// 3. Monte Carlo Simulation
const monteCarloSchema = z.object({
  historicalData: z.array(z.object({
    timestamp: z.number(),
    open: z.number(),
    high: z.number(),
    low: z.number(),
    close: z.number(),
    volume: z.number(),
  })).optional(),
  initialCapital: z.number().positive().default(100000),
  shortPeriod: z.number().int().positive().default(20),
  longPeriod: z.number().int().positive().default(50),
  numSimulations: z.number().int().positive().max(10000).default(1000),
  generateSynthetic: z.boolean().default(false),
  numBars: z.number().int().positive().default(500),
  startPrice: z.number().positive().default(100),
  volatility: z.number().positive().default(0.02),
});

addEntrypoint({
  key: "monte-carlo",
  description: "Run Monte Carlo simulation to assess strategy robustness",
  input: monteCarloSchema,
  handler: async (ctx) => {
    const input = ctx.input as z.infer<typeof monteCarloSchema>;

    let data: PriceBar[];
    if (input.generateSynthetic || !input.historicalData) {
      data = generateSyntheticData(input.numBars, input.startPrice, input.volatility);
    } else {
      data = input.historicalData;
    }

    // Run initial backtest to get trades
    const engine = new BacktestEngine(data, input.initialCapital);
    const signals = engine["generateSMASignals"](input.shortPeriod, input.longPeriod);
    engine.runBacktest(signals);
    const trades = engine.getTrades();

    if (trades.length === 0) {
      return {
        output: {
          error: "No trades generated from strategy. Cannot run Monte Carlo simulation.",
        },
      };
    }

    // Run Monte Carlo simulation
    const simulator = new MonteCarloSimulator(trades, input.initialCapital);
    const results = simulator.simulate(input.numSimulations);

    return {
      output: {
        numSimulations: input.numSimulations,
        basedOnTrades: trades.length,
        results: {
          mean: results.mean,
          median: results.median,
          stdDev: results.stdDev,
          percentile5: results.percentile5,
          percentile95: results.percentile95,
          worstCase: results.worstCase,
          bestCase: results.bestCase,
        },
        interpretation: {
          expectedReturn: ((results.mean - input.initialCapital) / input.initialCapital) * 100,
          riskOfLoss: (results.simulations.filter(s => s < input.initialCapital).length / input.numSimulations) * 100,
        },
      },
    };
  },
});

// 4. Parameter Optimization
const optimizeSchema = z.object({
  historicalData: z.array(z.object({
    timestamp: z.number(),
    open: z.number(),
    high: z.number(),
    low: z.number(),
    close: z.number(),
    volume: z.number(),
  })).optional(),
  initialCapital: z.number().positive().default(100000),
  shortRange: z.tuple([z.number(), z.number(), z.number()]).default([5, 50, 5]),
  longRange: z.tuple([z.number(), z.number(), z.number()]).default([20, 100, 10]),
  generateSynthetic: z.boolean().default(false),
  numBars: z.number().int().positive().default(500),
  startPrice: z.number().positive().default(100),
  volatility: z.number().positive().default(0.02),
});

addEntrypoint({
  key: "optimize-parameters",
  description: "Optimize strategy parameters using grid search",
  input: optimizeSchema,
  handler: async (ctx) => {
    const input = ctx.input as z.infer<typeof optimizeSchema>;

    let data: PriceBar[];
    if (input.generateSynthetic || !input.historicalData) {
      data = generateSyntheticData(input.numBars, input.startPrice, input.volatility);
    } else {
      data = input.historicalData;
    }

    const optimizer = new ParameterOptimizer(data, input.initialCapital);
    const results = optimizer.optimizeSMA(input.shortRange, input.longRange);

    return {
      output: {
        bestParameters: results.bestParams,
        bestMetrics: results.bestMetrics,
        topResults: results.allResults
          .sort((a, b) => b.sharpeRatio - a.sharpeRatio)
          .slice(0, 10),
        totalCombinations: results.allResults.length,
      },
    };
  },
});

// 5. Walk-Forward Analysis
const walkForwardSchema = z.object({
  historicalData: z.array(z.object({
    timestamp: z.number(),
    open: z.number(),
    high: z.number(),
    low: z.number(),
    close: z.number(),
    volume: z.number(),
  })).optional(),
  initialCapital: z.number().positive().default(100000),
  inSampleBars: z.number().int().positive().default(200),
  outSampleBars: z.number().int().positive().default(50),
  generateSynthetic: z.boolean().default(false),
  numBars: z.number().int().positive().default(1000),
  startPrice: z.number().positive().default(100),
  volatility: z.number().positive().default(0.02),
});

addEntrypoint({
  key: "walk-forward",
  description: "Perform walk-forward analysis to validate strategy robustness",
  input: walkForwardSchema,
  handler: async (ctx) => {
    const input = ctx.input as z.infer<typeof walkForwardSchema>;

    let data: PriceBar[];
    if (input.generateSynthetic || !input.historicalData) {
      data = generateSyntheticData(input.numBars, input.startPrice, input.volatility);
    } else {
      data = input.historicalData;
    }

    const analyzer = new WalkForwardAnalyzer(data, input.initialCapital);

    // Simple optimization function (finds best SMA parameters)
    const optimizationFn = (periodData: PriceBar[]) => {
      const optimizer = new ParameterOptimizer(periodData, input.initialCapital);
      const result = optimizer.optimizeSMA([5, 30, 5], [20, 80, 10]);
      return result.bestParams;
    };

    const results = analyzer.analyze(input.inSampleBars, input.outSampleBars, optimizationFn);

    return {
      output: {
        numPeriods: results.periods.length,
        periods: results.periods.map(p => ({
          inSampleReturn: p.inSampleMetrics.returnOnCapital,
          outSampleReturn: p.outSampleMetrics.returnOnCapital,
          optimizedParams: p.optimizedParams,
          inSampleSharpe: p.inSampleMetrics.sharpeRatio,
          outSampleSharpe: p.outSampleMetrics.sharpeRatio,
        })),
        overallMetrics: results.overallMetrics,
      },
    };
  },
});

// 6. ML Model Validation
const mlValidationSchema = z.object({
  historicalData: z.array(z.object({
    timestamp: z.number(),
    open: z.number(),
    high: z.number(),
    low: z.number(),
    close: z.number(),
    volume: z.number(),
  })).optional(),
  numFolds: z.number().int().min(2).max(10).default(5),
  featureWindow: z.number().int().positive().default(10),
  generateSynthetic: z.boolean().default(false),
  numBars: z.number().int().positive().default(500),
  startPrice: z.number().positive().default(100),
  volatility: z.number().positive().default(0.02),
});

addEntrypoint({
  key: "validate-ml-model",
  description: "Validate ML prediction model using cross-validation",
  input: mlValidationSchema,
  handler: async (ctx) => {
    const input = ctx.input as z.infer<typeof mlValidationSchema>;

    let data: PriceBar[];
    if (input.generateSynthetic || !input.historicalData) {
      data = generateSyntheticData(input.numBars, input.startPrice, input.volatility);
    } else {
      data = input.historicalData;
    }

    const validator = new MLModelValidator(data);
    const results = validator.validateModel(input.numFolds, input.featureWindow);

    return {
      output: {
        validationMetrics: results.metrics,
        samplePredictions: results.predictions.slice(0, 20),
        totalPredictions: results.predictions.length,
        interpretation: {
          modelQuality: results.metrics.r2 > 0.5 ? "Good" : results.metrics.r2 > 0 ? "Moderate" : "Poor",
          directionQuality: results.metrics.directionAccuracy > 60 ? "Good" : results.metrics.directionAccuracy > 50 ? "Moderate" : "Poor",
        },
      },
    };
  },
});

export { app };
