import { describe, test, expect } from "bun:test";
import { app } from "./agent";

describe("Portfolio Tracker Agent", () => {
  describe("add-position entrypoint", () => {
    test("should add a position and calculate metrics", async () => {
      const response = await app.request("/entrypoints/add-position/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symbol: "CLZ24",
          commodity: "Crude Oil",
          quantity: 10,
          entryPrice: 75.50,
          currentPrice: 76.20,
          marginRequired: 5000,
          contractSize: 1000,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output).toBeDefined();
      expect(data.output.position.symbol).toBe("CLZ24");
      expect(data.output.metrics.unrealizedPnL).toBeCloseTo(7000, 0); // (76.20 - 75.50) * 10 * 1000
      expect(data.output.metrics.status).toBe("profit");
      expect(data.output.metrics.pnlPercentage).toBeCloseTo(0.927, 1);
    });

    test("should handle losing position", async () => {
      const response = await app.request("/entrypoints/add-position/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symbol: "NGZ24",
          commodity: "Natural Gas",
          quantity: 5,
          entryPrice: 3.50,
          currentPrice: 3.20,
          contractSize: 10000,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.metrics.unrealizedPnL).toBeCloseTo(-15000, 0);
      expect(data.output.metrics.status).toBe("loss");
    });

    test("should reject invalid input", async () => {
      const response = await app.request("/entrypoints/add-position/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symbol: "",
          quantity: -5,
          entryPrice: 75.50,
          currentPrice: 76.20,
        }),
      });

      expect(response.status).toBe(400);
    });
  });

  describe("calculate-portfolio-pnl entrypoint", () => {
    test("should calculate P&L for multiple positions", async () => {
      const response = await app.request("/entrypoints/calculate-portfolio-pnl/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          positions: [
            {
              symbol: "CLZ24",
              quantity: 10,
              entryPrice: 75.50,
              currentPrice: 76.20,
              contractSize: 1000,
            },
            {
              symbol: "NGZ24",
              quantity: 5,
              entryPrice: 3.50,
              currentPrice: 3.80,
              contractSize: 10000,
            },
          ],
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.portfolioMetrics.totalPositions).toBe(2);
      expect(data.output.portfolioMetrics.totalPnL).toBeCloseTo(22000, 0); // 7000 + 15000
      expect(data.output.portfolioMetrics.status).toBe("profit");
      expect(data.output.positionBreakdown).toHaveLength(2);
    });

    test("should calculate portfolio with mixed P&L", async () => {
      const response = await app.request("/entrypoints/calculate-portfolio-pnl/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          positions: [
            {
              symbol: "CLZ24",
              quantity: 10,
              entryPrice: 75.50,
              currentPrice: 76.20,
              contractSize: 1000,
            },
            {
              symbol: "NGZ24",
              quantity: 5,
              entryPrice: 3.50,
              currentPrice: 3.20,
              contractSize: 10000,
            },
          ],
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.portfolioMetrics.totalPnL).toBeCloseTo(-8000, 0); // 7000 - 15000
      expect(data.output.portfolioMetrics.status).toBe("loss");
    });

    test("should reject empty positions array", async () => {
      const response = await app.request("/entrypoints/calculate-portfolio-pnl/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          positions: [],
        }),
      });

      expect(response.status).toBe(400);
    });
  });

  describe("analyze-margin-utilization entrypoint", () => {
    test("should analyze healthy margin utilization", async () => {
      const response = await app.request("/entrypoints/analyze-margin-utilization/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          totalCapital: 100000,
          positions: [
            { symbol: "CLZ24", marginRequired: 5000 },
            { symbol: "NGZ24", marginRequired: 3000 },
          ],
          safetyBuffer: 0.2,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.capitalMetrics.totalCapital).toBe(100000);
      expect(data.output.capitalMetrics.marginUsed).toBe(8000);
      expect(data.output.capitalMetrics.availableCapital).toBe(92000);
      expect(data.output.capitalMetrics.utilizationRate).toBe(8);
      expect(data.output.status).toBe("healthy");
      expect(data.output.warnings).toHaveLength(0);
    });

    test("should warn on high margin utilization", async () => {
      const response = await app.request("/entrypoints/analyze-margin-utilization/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          totalCapital: 100000,
          positions: [
            { symbol: "CLZ24", marginRequired: 50000 },
            { symbol: "NGZ24", marginRequired: 35000 },
          ],
          safetyBuffer: 0.2,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.capitalMetrics.utilizationRate).toBe(85);
      expect(data.output.status).toBe("warning");
      expect(data.output.warnings.length).toBeGreaterThan(0);
    });

    test("should calculate position margin percentages", async () => {
      const response = await app.request("/entrypoints/analyze-margin-utilization/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          totalCapital: 100000,
          positions: [
            { symbol: "CLZ24", marginRequired: 10000 },
          ],
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.positionMargins[0].percentageOfCapital).toBe(10);
    });
  });

  describe("optimize-capital-allocation entrypoint", () => {
    test("should optimize capital allocation based on Sharpe ratios", async () => {
      const response = await app.request("/entrypoints/optimize-capital-allocation/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          totalCapital: 100000,
          positions: [
            {
              symbol: "CLZ24",
              expectedReturn: 0.15,
              risk: 0.20,
              marginRequired: 5000,
            },
            {
              symbol: "NGZ24",
              expectedReturn: 0.08,
              risk: 0.25,
              marginRequired: 3000,
            },
            {
              symbol: "GCZ24",
              expectedReturn: 0.12,
              risk: 0.15,
              marginRequired: 8000,
            },
          ],
          maxPositionSize: 0.4,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.optimizationMetrics.totalCapital).toBe(100000);
      expect(data.output.allocations).toHaveLength(3);

      // Verify allocations are sorted by Sharpe ratio
      const sharpes = data.output.allocations.map((a: any) => a.sharpeRatio);
      for (let i = 1; i < sharpes.length; i++) {
        expect(sharpes[i - 1]).toBeGreaterThanOrEqual(sharpes[i]);
      }

      // Verify no position exceeds max size
      data.output.allocations.forEach((a: any) => {
        expect(a.allocationPercentage).toBeLessThanOrEqual(40);
      });

      expect(data.output.recommendations).toBeDefined();
      expect(data.output.recommendations.length).toBeGreaterThan(0);
    });

    test("should respect max position size constraint", async () => {
      const response = await app.request("/entrypoints/optimize-capital-allocation/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          totalCapital: 100000,
          positions: [
            {
              symbol: "CLZ24",
              expectedReturn: 0.20,
              risk: 0.10,
              marginRequired: 5000,
            },
          ],
          maxPositionSize: 0.25,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.allocations[0].recommendedAllocation).toBeLessThanOrEqual(25000);
    });
  });

  describe("generate-performance-report entrypoint", () => {
    test("should generate comprehensive performance report", async () => {
      const response = await app.request("/entrypoints/generate-performance-report/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          totalCapital: 100000,
          positions: [
            {
              symbol: "CLZ24",
              entryPrice: 75.50,
              currentPrice: 76.20,
              quantity: 10,
              contractSize: 1000,
              entryDate: "2024-01-15",
            },
            {
              symbol: "NGZ24",
              entryPrice: 3.50,
              currentPrice: 3.80,
              quantity: 5,
              contractSize: 10000,
            },
            {
              symbol: "GCZ24",
              entryPrice: 2000.00,
              currentPrice: 1980.00,
              quantity: 2,
              contractSize: 100,
            },
          ],
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.summary.totalPositions).toBe(3);
      expect(data.output.summary.winningPositions).toBe(2);
      expect(data.output.summary.losingPositions).toBe(1);
      expect(data.output.summary.winRate).toBeCloseTo(66.67, 1);
      expect(data.output.performanceMetrics).toBeDefined();
      expect(data.output.performanceMetrics.profitFactor).toBeGreaterThan(0);
      expect(data.output.topPerformers.best).toBeDefined();
      expect(data.output.topPerformers.worst).toBeDefined();
      expect(data.output.positions).toHaveLength(3);
    });

    test("should identify best and worst performers", async () => {
      const response = await app.request("/entrypoints/generate-performance-report/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          totalCapital: 100000,
          positions: [
            {
              symbol: "CLZ24",
              entryPrice: 75.50,
              currentPrice: 80.00,
              quantity: 10,
              contractSize: 1000,
            },
            {
              symbol: "NGZ24",
              entryPrice: 3.50,
              currentPrice: 3.20,
              quantity: 5,
              contractSize: 10000,
            },
          ],
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.topPerformers.best.symbol).toBe("CLZ24");
      expect(data.output.topPerformers.worst.symbol).toBe("NGZ24");
      expect(data.output.topPerformers.best.pnl).toBeGreaterThan(0);
      expect(data.output.topPerformers.worst.pnl).toBeLessThan(0);
    });
  });

  describe("analyze-correlations entrypoint", () => {
    test("should analyze correlations between positions", async () => {
      const response = await app.request("/entrypoints/analyze-correlations/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          positions: [
            {
              symbol: "CLZ24",
              commodity: "Crude Oil",
              returns: [0.02, -0.01, 0.03, 0.01, -0.02],
            },
            {
              symbol: "NGZ24",
              commodity: "Natural Gas",
              returns: [0.01, -0.02, 0.04, 0.02, -0.01],
            },
            {
              symbol: "GCZ24",
              commodity: "Gold",
              returns: [-0.01, 0.01, -0.02, 0.01, 0.02],
            },
          ],
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.correlationAnalysis.totalPairs).toBe(3);
      expect(data.output.correlationMatrix).toHaveLength(3);
      expect(data.output.correlationAnalysis.diversificationScore).toBeGreaterThanOrEqual(0);
      expect(data.output.correlationAnalysis.diversificationScore).toBeLessThanOrEqual(100);
      expect(data.output.recommendations).toBeDefined();
    });

    test("should detect highly correlated positions", async () => {
      const response = await app.request("/entrypoints/analyze-correlations/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          positions: [
            {
              symbol: "CLZ24",
              commodity: "Crude Oil",
              returns: [0.02, -0.01, 0.03, 0.01, -0.02],
            },
            {
              symbol: "BRN24",
              commodity: "Brent Crude",
              returns: [0.02, -0.01, 0.03, 0.01, -0.02], // Identical returns = correlation of 1
            },
          ],
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.correlationMatrix[0].correlation).toBeCloseTo(1, 2);
      expect(data.output.correlationMatrix[0].interpretation).toBe("high");
      expect(data.output.correlationAnalysis.highlyCorrelatedPairs).toBeGreaterThan(0);
      expect(data.output.warnings.length).toBeGreaterThan(0);
    });

    test("should reject less than 2 positions", async () => {
      const response = await app.request("/entrypoints/analyze-correlations/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          positions: [
            {
              symbol: "CLZ24",
              commodity: "Crude Oil",
              returns: [0.02, -0.01, 0.03],
            },
          ],
        }),
      });

      expect(response.status).toBe(400);
    });

    test("should reject positions with insufficient return data", async () => {
      const response = await app.request("/entrypoints/analyze-correlations/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          positions: [
            {
              symbol: "CLZ24",
              commodity: "Crude Oil",
              returns: [0.02],
            },
            {
              symbol: "NGZ24",
              commodity: "Natural Gas",
              returns: [0.01],
            },
          ],
        }),
      });

      expect(response.status).toBe(400);
    });
  });

  describe("API manifest", () => {
    test("should expose agent manifest", async () => {
      const response = await app.request("/.well-known/agent.json");
      expect(response.status).toBe(200);
      const manifest = await response.json();
      expect(manifest).toBeDefined();
      expect(manifest.name).toBe("portfolio-tracker-agent");
      expect(manifest.version).toBe("0.1.0");
      expect(manifest.description).toContain("portfolio");
    });
  });
});
