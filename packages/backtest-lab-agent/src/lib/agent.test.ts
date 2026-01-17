import { describe, test, expect } from "bun:test";
import { app } from "./agent";

describe("Backtest Lab Agent", () => {
  // Sample historical data for testing
  const sampleData = Array.from({ length: 100 }, (_, i) => ({
    timestamp: Date.now() - (100 - i) * 86400000,
    open: 100 + Math.sin(i / 10) * 5,
    high: 102 + Math.sin(i / 10) * 5,
    low: 98 + Math.sin(i / 10) * 5,
    close: 100 + Math.sin(i / 10) * 5 + (Math.random() - 0.5) * 2,
    volume: 1000000 + Math.random() * 100000,
  }));

  describe("backtest-sma entrypoint", () => {
    test("should run SMA backtest with synthetic data", async () => {
      const response = await app.request("/entrypoints/backtest-sma/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          generateSynthetic: true,
          numBars: 200,
          initialCapital: 100000,
          shortPeriod: 10,
          longPeriod: 30,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output).toBeDefined();
      expect(data.output.strategy).toBe("SMA Crossover");
      expect(data.output.parameters.shortPeriod).toBe(10);
      expect(data.output.parameters.longPeriod).toBe(30);
      expect(data.output.metrics).toBeDefined();
      expect(data.output.metrics.totalTrades).toBeGreaterThanOrEqual(0);
      expect(data.output.metrics).toHaveProperty("sharpeRatio");
      expect(data.output.metrics).toHaveProperty("maxDrawdown");
      expect(data.output.metrics).toHaveProperty("winRate");
      expect(data.output.equityCurve).toBeDefined();
      expect(Array.isArray(data.output.equityCurve)).toBe(true);
    });

    test("should run SMA backtest with provided data", async () => {
      const response = await app.request("/entrypoints/backtest-sma/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          historicalData: sampleData,
          initialCapital: 50000,
          shortPeriod: 5,
          longPeriod: 20,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output).toBeDefined();
      expect(data.output.metrics).toBeDefined();
      expect(typeof data.output.metrics.totalPnL).toBe("number");
      expect(typeof data.output.metrics.profitFactor).toBe("number");
      expect(data.output.finalCapital).toBeDefined();
    });

    test("should reject negative initial capital", async () => {
      const response = await app.request("/entrypoints/backtest-sma/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          initialCapital: -1000,
        }),
      });

      expect(response.status).toBe(400);
    });

    test("should use default parameters when not provided", async () => {
      const response = await app.request("/entrypoints/backtest-sma/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          generateSynthetic: true,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.parameters.initialCapital).toBe(100000);
      expect(data.output.parameters.shortPeriod).toBe(20);
      expect(data.output.parameters.longPeriod).toBe(50);
    });
  });

  describe("backtest-rsi entrypoint", () => {
    test("should run RSI backtest with synthetic data", async () => {
      const response = await app.request("/entrypoints/backtest-rsi/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          generateSynthetic: true,
          numBars: 200,
          initialCapital: 100000,
          period: 14,
          oversold: 30,
          overbought: 70,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output).toBeDefined();
      expect(data.output.strategy).toBe("RSI");
      expect(data.output.parameters.period).toBe(14);
      expect(data.output.parameters.oversold).toBe(30);
      expect(data.output.parameters.overbought).toBe(70);
      expect(data.output.metrics).toBeDefined();
      expect(data.output.metrics).toHaveProperty("winRate");
      expect(data.output.metrics).toHaveProperty("sharpeRatio");
    });

    test("should reject invalid RSI bounds", async () => {
      const response = await app.request("/entrypoints/backtest-rsi/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          oversold: 150, // Invalid - must be 0-100
        }),
      });

      expect(response.status).toBe(400);
    });

    test("should run RSI backtest with provided data", async () => {
      const response = await app.request("/entrypoints/backtest-rsi/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          historicalData: sampleData,
          period: 10,
          oversold: 25,
          overbought: 75,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.metrics).toBeDefined();
      expect(data.output.trades).toBeDefined();
    });
  });

  describe("monte-carlo entrypoint", () => {
    test("should run Monte Carlo simulation", async () => {
      const response = await app.request("/entrypoints/monte-carlo/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          generateSynthetic: true,
          numBars: 300,
          numSimulations: 100,
          shortPeriod: 10,
          longPeriod: 30,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output).toBeDefined();
      expect(data.output.numSimulations).toBe(100);

      if (!data.output.error) {
        expect(data.output.results).toBeDefined();
        expect(data.output.results).toHaveProperty("mean");
        expect(data.output.results).toHaveProperty("median");
        expect(data.output.results).toHaveProperty("stdDev");
        expect(data.output.results).toHaveProperty("percentile5");
        expect(data.output.results).toHaveProperty("percentile95");
        expect(data.output.results).toHaveProperty("worstCase");
        expect(data.output.results).toHaveProperty("bestCase");
        expect(data.output.interpretation).toBeDefined();
        expect(typeof data.output.interpretation.riskOfLoss).toBe("number");
      }
    });

    test("should respect simulation count limit", async () => {
      const response = await app.request("/entrypoints/monte-carlo/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          numSimulations: 50000, // Exceeds max of 10000
        }),
      });

      expect(response.status).toBe(400);
    });

    test("should handle case with no trades", async () => {
      const flatData = Array.from({ length: 50 }, (_, i) => ({
        timestamp: Date.now() - (50 - i) * 86400000,
        open: 100,
        high: 100,
        low: 100,
        close: 100, // Flat price - no signals
        volume: 1000000,
      }));

      const response = await app.request("/entrypoints/monte-carlo/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          historicalData: flatData,
          numSimulations: 100,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.error).toBeDefined();
    });
  });

  describe("optimize-parameters entrypoint", () => {
    test("should optimize SMA parameters", async () => {
      const response = await app.request("/entrypoints/optimize-parameters/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          generateSynthetic: true,
          numBars: 300,
          shortRange: [5, 20, 5],
          longRange: [20, 50, 10],
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output).toBeDefined();
      expect(data.output.bestParameters).toBeDefined();
      expect(data.output.bestParameters).toHaveProperty("shortPeriod");
      expect(data.output.bestParameters).toHaveProperty("longPeriod");
      expect(data.output.bestMetrics).toBeDefined();
      expect(data.output.topResults).toBeDefined();
      expect(Array.isArray(data.output.topResults)).toBe(true);
      expect(data.output.topResults.length).toBeGreaterThan(0);
      expect(data.output.totalCombinations).toBeGreaterThan(0);
    });

    test("should return sorted results by Sharpe ratio", async () => {
      const response = await app.request("/entrypoints/optimize-parameters/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          generateSynthetic: true,
          numBars: 200,
          shortRange: [5, 15, 5],
          longRange: [20, 40, 10],
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      const topResults = data.output.topResults;

      // Check that results are sorted by Sharpe ratio (descending)
      for (let i = 1; i < topResults.length; i++) {
        expect(topResults[i - 1].sharpeRatio).toBeGreaterThanOrEqual(topResults[i].sharpeRatio);
      }
    });

    test("should use default ranges when not provided", async () => {
      const response = await app.request("/entrypoints/optimize-parameters/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          generateSynthetic: true,
          numBars: 200,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.bestParameters).toBeDefined();
    });
  });

  describe("walk-forward entrypoint", () => {
    test("should perform walk-forward analysis", async () => {
      const response = await app.request("/entrypoints/walk-forward/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          generateSynthetic: true,
          numBars: 500,
          inSampleBars: 150,
          outSampleBars: 50,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output).toBeDefined();
      expect(data.output.numPeriods).toBeGreaterThan(0);
      expect(data.output.periods).toBeDefined();
      expect(Array.isArray(data.output.periods)).toBe(true);
      expect(data.output.overallMetrics).toBeDefined();
      expect(data.output.overallMetrics).toHaveProperty("avgInSampleReturn");
      expect(data.output.overallMetrics).toHaveProperty("avgOutSampleReturn");
      expect(data.output.overallMetrics).toHaveProperty("consistency");

      // Check period structure
      if (data.output.periods.length > 0) {
        const period = data.output.periods[0];
        expect(period).toHaveProperty("inSampleReturn");
        expect(period).toHaveProperty("outSampleReturn");
        expect(period).toHaveProperty("optimizedParams");
        expect(period.optimizedParams).toHaveProperty("shortPeriod");
        expect(period.optimizedParams).toHaveProperty("longPeriod");
      }
    });

    test("should require sufficient data for walk-forward", async () => {
      const response = await app.request("/entrypoints/walk-forward/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          generateSynthetic: true,
          numBars: 100, // Too few bars
          inSampleBars: 80,
          outSampleBars: 30,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      // Should have 0 or very few periods
      expect(data.output.numPeriods).toBeLessThanOrEqual(1);
    });
  });

  describe("validate-ml-model entrypoint", () => {
    test("should validate ML model with cross-validation", async () => {
      const response = await app.request("/entrypoints/validate-ml-model/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          generateSynthetic: true,
          numBars: 300,
          numFolds: 5,
          featureWindow: 10,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output).toBeDefined();
      expect(data.output.validationMetrics).toBeDefined();
      expect(data.output.validationMetrics).toHaveProperty("mse");
      expect(data.output.validationMetrics).toHaveProperty("mae");
      expect(data.output.validationMetrics).toHaveProperty("r2");
      expect(data.output.validationMetrics).toHaveProperty("directionAccuracy");
      expect(data.output.samplePredictions).toBeDefined();
      expect(Array.isArray(data.output.samplePredictions)).toBe(true);
      expect(data.output.totalPredictions).toBeGreaterThan(0);
      expect(data.output.interpretation).toBeDefined();
      expect(data.output.interpretation).toHaveProperty("modelQuality");
      expect(data.output.interpretation).toHaveProperty("directionQuality");
    });

    test("should reject invalid fold count", async () => {
      const response = await app.request("/entrypoints/validate-ml-model/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          numFolds: 1, // Must be at least 2
        }),
      });

      expect(response.status).toBe(400);
    });

    test("should reject fold count above limit", async () => {
      const response = await app.request("/entrypoints/validate-ml-model/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          numFolds: 20, // Exceeds max of 10
        }),
      });

      expect(response.status).toBe(400);
    });

    test("should validate with custom feature window", async () => {
      const response = await app.request("/entrypoints/validate-ml-model/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          generateSynthetic: true,
          numBars: 200,
          numFolds: 3,
          featureWindow: 20,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.validationMetrics).toBeDefined();
    });
  });

  describe("API manifest", () => {
    test("should expose agent manifest", async () => {
      const response = await app.request("/.well-known/agent.json");
      expect(response.status).toBe(200);
      const manifest = await response.json();
      expect(manifest).toBeDefined();
      expect(manifest.name).toBe("backtest-lab-agent");
      expect(manifest.version).toBe("0.1.0");
      expect(manifest.description).toContain("backtesting");
    });
  });

  describe("Performance metrics validation", () => {
    test("should calculate valid performance metrics", async () => {
      const response = await app.request("/entrypoints/backtest-sma/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          generateSynthetic: true,
          numBars: 300,
          volatility: 0.03,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      const metrics = data.output.metrics;

      // Validate metric ranges
      expect(metrics.winRate).toBeGreaterThanOrEqual(0);
      expect(metrics.winRate).toBeLessThanOrEqual(100);
      expect(metrics.totalTrades).toBeGreaterThanOrEqual(0);
      expect(metrics.winningTrades).toBeGreaterThanOrEqual(0);
      expect(metrics.losingTrades).toBeGreaterThanOrEqual(0);
      expect(metrics.winningTrades + metrics.losingTrades).toBe(metrics.totalTrades);

      if (metrics.profitFactor !== Infinity) {
        expect(metrics.profitFactor).toBeGreaterThanOrEqual(0);
      }

      expect(metrics.maxDrawdown).toBeGreaterThanOrEqual(0);
      expect(metrics.maxDrawdownPercent).toBeGreaterThanOrEqual(0);
      expect(metrics.maxDrawdownPercent).toBeLessThanOrEqual(100);
    });

    test("should handle case with all winning trades", async () => {
      // Create trending up data
      const trendingData = Array.from({ length: 100 }, (_, i) => ({
        timestamp: Date.now() - (100 - i) * 86400000,
        open: 100 + i * 0.5,
        high: 102 + i * 0.5,
        low: 98 + i * 0.5,
        close: 100 + i * 0.5,
        volume: 1000000,
      }));

      const response = await app.request("/entrypoints/backtest-sma/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          historicalData: trendingData,
          shortPeriod: 5,
          longPeriod: 10,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();

      if (data.output.metrics.totalTrades > 0) {
        expect(data.output.metrics.totalPnL).toBeGreaterThanOrEqual(0);
      }
    });
  });
});
