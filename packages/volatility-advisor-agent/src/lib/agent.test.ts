import { describe, test, expect } from "bun:test";
import { app } from "./agent";

// Sample price data for testing
const samplePrices = [
  { high: 102, low: 98, close: 100 },
  { high: 105, low: 99, close: 103 },
  { high: 108, low: 102, close: 106 },
  { high: 107, low: 101, close: 104 },
  { high: 110, low: 104, close: 108 },
  { high: 112, low: 106, close: 110 },
  { high: 115, low: 109, close: 113 },
  { high: 114, low: 108, close: 111 },
  { high: 117, low: 111, close: 115 },
  { high: 119, low: 113, close: 117 },
  { high: 121, low: 115, close: 119 },
  { high: 120, low: 114, close: 117 },
  { high: 123, low: 117, close: 121 },
  { high: 125, low: 119, close: 123 },
  { high: 124, low: 118, close: 121 },
];

const largePriceDataset = [
  ...samplePrices,
  { high: 126, low: 120, close: 124 },
  { high: 128, low: 122, close: 126 },
  { high: 130, low: 124, close: 128 },
  { high: 129, low: 123, close: 126 },
  { high: 132, low: 126, close: 130 },
  { high: 134, low: 128, close: 132 },
  { high: 133, low: 127, close: 130 },
  { high: 136, low: 130, close: 134 },
  { high: 138, low: 132, close: 136 },
  { high: 137, low: 131, close: 134 },
];

describe("Volatility Advisor Agent", () => {
  describe("calculate-atr entrypoint", () => {
    test("should calculate ATR for valid price data", async () => {
      const response = await app.request("/entrypoints/calculate-atr/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prices: samplePrices,
          period: 14,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output).toBeDefined();
      expect(data.output.atr).toBeGreaterThan(0);
      expect(data.output.period).toBe(14);
      expect(data.output.dataPoints).toBe(15);
      expect(data.output.latestTrueRange).toBeGreaterThan(0);
      expect(data.output.avgTrueRange).toBeGreaterThan(0);
    });

    test("should use default period of 14", async () => {
      const response = await app.request("/entrypoints/calculate-atr/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prices: samplePrices,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.period).toBe(14);
    });

    test("should reject insufficient price data", async () => {
      const response = await app.request("/entrypoints/calculate-atr/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prices: [{ high: 100, low: 95, close: 98 }],
          period: 14,
        }),
      });

      expect(response.status).toBe(400);
    });

    test("should reject invalid price bars (high < low)", async () => {
      const response = await app.request("/entrypoints/calculate-atr/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prices: [
            ...samplePrices.slice(0, 10),
            { high: 95, low: 100, close: 98 }, // Invalid: high < low
          ],
          period: 10,
        }),
      });

      expect(response.status).toBe(400);
    });

    test("should reject negative prices", async () => {
      const response = await app.request("/entrypoints/calculate-atr/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prices: [
            ...samplePrices.slice(0, 10),
            { high: 100, low: -95, close: 98 },
          ],
          period: 10,
        }),
      });

      expect(response.status).toBe(400);
    });
  });

  describe("position-sizing entrypoint", () => {
    test("should calculate position size with normal ATR", async () => {
      const response = await app.request("/entrypoints/position-sizing/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountSize: 100000,
          riskPercent: 2,
          currentAtr: 2.5,
          baseAtr: 2.5,
          entryPrice: 100,
          contractMultiplier: 1,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output).toBeDefined();
      expect(data.output.recommendedPosition).toBeGreaterThan(0);
      expect(data.output.adjustmentFactor).toBeCloseTo(1.0, 2);
      expect(data.output.riskAmount).toBe(2000);
      expect(data.output.reasoning).toContain("stable");
    });

    test("should reduce position when ATR doubles", async () => {
      const response = await app.request("/entrypoints/position-sizing/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountSize: 100000,
          riskPercent: 2,
          currentAtr: 4.0,
          baseAtr: 2.0,
          entryPrice: 100,
          contractMultiplier: 1,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.adjustmentFactor).toBeCloseTo(0.5, 2);
      expect(data.output.recommendedPosition).toBeLessThan(data.output.basePosition);
      expect(data.output.reasoning).toContain("reducing position");
    });

    test("should increase position when ATR halves", async () => {
      const response = await app.request("/entrypoints/position-sizing/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountSize: 100000,
          riskPercent: 2,
          currentAtr: 1.0,
          baseAtr: 2.0,
          entryPrice: 100,
          contractMultiplier: 1,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.adjustmentFactor).toBeCloseTo(2.0, 2);
      expect(data.output.recommendedPosition).toBeGreaterThan(data.output.basePosition);
      expect(data.output.reasoning).toContain("increasing position");
    });

    test("should reject negative account size", async () => {
      const response = await app.request("/entrypoints/position-sizing/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountSize: -100000,
          riskPercent: 2,
          currentAtr: 2.5,
          baseAtr: 2.0,
          entryPrice: 100,
        }),
      });

      expect(response.status).toBe(400);
    });

    test("should reject risk percent above 100", async () => {
      const response = await app.request("/entrypoints/position-sizing/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountSize: 100000,
          riskPercent: 150,
          currentAtr: 2.5,
          baseAtr: 2.0,
          entryPrice: 100,
        }),
      });

      expect(response.status).toBe(400);
    });
  });

  describe("detect-regime entrypoint", () => {
    test("should detect low volatility regime", async () => {
      const historicalAtr = [2.0, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 3.0, 3.5, 4.0];
      const response = await app.request("/entrypoints/detect-regime/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentAtr: 2.0,
          historicalAtr,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.regime).toBe("low");
      expect(data.output.percentile).toBeLessThan(33);
      expect(data.output.positionSizeGuidance).toContain("100-120%");
    });

    test("should detect medium volatility regime", async () => {
      const historicalAtr = [2.0, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 3.0, 3.5, 4.0];
      const response = await app.request("/entrypoints/detect-regime/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentAtr: 2.6,
          historicalAtr,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.regime).toBe("medium");
      expect(data.output.percentile).toBeGreaterThanOrEqual(33);
      expect(data.output.percentile).toBeLessThan(67);
      expect(data.output.positionSizeGuidance).toContain("100%");
    });

    test("should detect high volatility regime", async () => {
      const historicalAtr = [2.0, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 3.0, 3.5, 4.0];
      const response = await app.request("/entrypoints/detect-regime/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentAtr: 3.8,
          historicalAtr,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.regime).toBe("high");
      expect(data.output.percentile).toBeGreaterThanOrEqual(67);
      expect(data.output.positionSizeGuidance).toContain("50-80%");
    });

    test("should reject insufficient historical data", async () => {
      const response = await app.request("/entrypoints/detect-regime/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentAtr: 2.5,
          historicalAtr: [2.0, 2.1, 2.2], // Less than 10
        }),
      });

      expect(response.status).toBe(400);
    });
  });

  describe("check-volatility-spike entrypoint", () => {
    test("should detect critical volatility spike (2x)", async () => {
      const response = await app.request("/entrypoints/check-volatility-spike/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentAtr: 4.0,
          previousAtr: 2.0,
          spikeThreshold: 1.5,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.isSpike).toBe(true);
      expect(data.output.severity).toBe("critical");
      expect(data.output.changeFactor).toBeCloseTo(2.0, 2);
      expect(data.output.changePercent).toBeCloseTo(100, 2);
      expect(data.output.alert).toContain("CRITICAL");
      expect(data.output.recommendedPositionAdjustment).toBeCloseTo(50, 2);
    });

    test("should detect warning level spike", async () => {
      const response = await app.request("/entrypoints/check-volatility-spike/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentAtr: 3.0,
          previousAtr: 2.0,
          spikeThreshold: 1.5,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.isSpike).toBe(true);
      expect(data.output.severity).toBe("warning");
      expect(data.output.changeFactor).toBeCloseTo(1.5, 2);
      expect(data.output.alert).toContain("SPIKE DETECTED");
    });

    test("should not detect spike when below threshold", async () => {
      const response = await app.request("/entrypoints/check-volatility-spike/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentAtr: 2.2,
          previousAtr: 2.0,
          spikeThreshold: 1.5,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.isSpike).toBe(false);
      expect(data.output.severity).toBe("none");
      expect(data.output.alert).toBeNull();
    });

    test("should use default spike threshold", async () => {
      const response = await app.request("/entrypoints/check-volatility-spike/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentAtr: 3.0,
          previousAtr: 2.0,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.isSpike).toBe(true);
    });
  });

  describe("historical-analysis entrypoint", () => {
    test("should analyze historical volatility", async () => {
      const response = await app.request("/entrypoints/historical-analysis/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prices: largePriceDataset,
          period: 14,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output).toBeDefined();
      expect(data.output.avgAtr).toBeGreaterThan(0);
      expect(data.output.minAtr).toBeGreaterThan(0);
      expect(data.output.maxAtr).toBeGreaterThan(data.output.minAtr);
      expect(data.output.currentAtr).toBeGreaterThan(0);
      expect(data.output.stdDev).toBeGreaterThan(0);
      expect(['increasing', 'decreasing', 'stable']).toContain(data.output.volatilityTrend);
      expect(data.output.regimeChanges).toBeGreaterThanOrEqual(0);
      expect(data.output.percentileRank).toBeGreaterThanOrEqual(0);
      expect(data.output.percentileRank).toBeLessThanOrEqual(100);
      expect(Array.isArray(data.output.insights)).toBe(true);
      expect(data.output.insights.length).toBeGreaterThan(0);
    });

    test("should detect increasing volatility trend", async () => {
      // Create data with increasing volatility
      const increasingVolatilityPrices = [
        { high: 101, low: 99, close: 100 },
        { high: 102, low: 98, close: 100 },
        { high: 103, low: 97, close: 100 },
        { high: 104, low: 96, close: 100 },
        { high: 105, low: 95, close: 100 },
        { high: 106, low: 94, close: 100 },
        { high: 107, low: 93, close: 100 },
        { high: 108, low: 92, close: 100 },
        { high: 109, low: 91, close: 100 },
        { high: 110, low: 90, close: 100 },
        { high: 111, low: 89, close: 100 },
        { high: 112, low: 88, close: 100 },
        { high: 113, low: 87, close: 100 },
        { high: 114, low: 86, close: 100 },
        { high: 115, low: 85, close: 100 },
        { high: 116, low: 84, close: 100 },
        { high: 117, low: 83, close: 100 },
        { high: 118, low: 82, close: 100 },
        { high: 119, low: 81, close: 100 },
        { high: 120, low: 80, close: 100 },
      ];

      const response = await app.request("/entrypoints/historical-analysis/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prices: increasingVolatilityPrices,
          period: 10,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.volatilityTrend).toBe("increasing");
    });

    test("should reject insufficient data", async () => {
      const response = await app.request("/entrypoints/historical-analysis/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prices: samplePrices.slice(0, 10), // Less than 20
          period: 14,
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
      expect(manifest.name).toBe("volatility-advisor");
      expect(manifest.version).toBe("0.1.0");
    });
  });

  describe("Integration test: Complete workflow", () => {
    test("should support complete volatility analysis workflow", async () => {
      // Step 1: Calculate current ATR
      const atrResponse = await app.request("/entrypoints/calculate-atr/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prices: samplePrices,
          period: 14,
        }),
      });

      expect(atrResponse.status).toBe(200);
      const atrData = await atrResponse.json();
      const currentAtr = atrData.output.atr;

      // Step 2: Detect regime
      const historicalAtr = [2.0, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 3.0, 3.5];
      const regimeResponse = await app.request("/entrypoints/detect-regime/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentAtr,
          historicalAtr,
        }),
      });

      expect(regimeResponse.status).toBe(200);
      const regimeData = await regimeResponse.json();
      expect(['low', 'medium', 'high']).toContain(regimeData.output.regime);

      // Step 3: Get position sizing recommendation
      const sizingResponse = await app.request("/entrypoints/position-sizing/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountSize: 100000,
          riskPercent: 2,
          currentAtr,
          baseAtr: 2.5,
          entryPrice: 120,
        }),
      });

      expect(sizingResponse.status).toBe(200);
      const sizingData = await sizingResponse.json();
      expect(sizingData.output.recommendedPosition).toBeGreaterThan(0);

      // Step 4: Check for volatility spike
      const spikeResponse = await app.request("/entrypoints/check-volatility-spike/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentAtr,
          previousAtr: 2.5,
        }),
      });

      expect(spikeResponse.status).toBe(200);
      const spikeData = await spikeResponse.json();
      expect(typeof spikeData.output.isSpike).toBe("boolean");

      // All steps completed successfully
      expect(true).toBe(true);
    });
  });
});
