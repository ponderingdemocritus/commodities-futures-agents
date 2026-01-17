import { describe, test, expect } from "bun:test";
import { app } from "./agent";

describe("Contango Detector Agent", () => {
  describe("analyze-term-structure entrypoint", () => {
    test("should identify backwardation (buy signal)", async () => {
      // Near contract more expensive than far = backwardation
      const response = await app.request("/entrypoints/analyze-term-structure/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commodity: "Crude Oil",
          contracts: [
            { symbol: "CL-MAR24", expiryDate: "2024-03-01", price: 85.50, daysToExpiry: 30 },
            { symbol: "CL-APR24", expiryDate: "2024-04-01", price: 84.00, daysToExpiry: 60 },
            { symbol: "CL-MAY24", expiryDate: "2024-05-01", price: 82.50, daysToExpiry: 90 },
          ],
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output).toBeDefined();
      expect(data.output.commodity).toBe("Crude Oil");
      expect(data.output.marketCondition).toBe("backwardation");
      expect(data.output.signal).toBe("buy");
      expect(data.output.strength).toBeLessThan(0);
      expect(data.output.confidence).toBeGreaterThan(0);
      expect(data.output.curve).toBeDefined();
      expect(data.output.curve.length).toBe(3);
    });

    test("should identify contango (sell signal)", async () => {
      // Far contract more expensive than near = contango
      const response = await app.request("/entrypoints/analyze-term-structure/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commodity: "Natural Gas",
          contracts: [
            { symbol: "NG-MAR24", expiryDate: "2024-03-01", price: 2.50, daysToExpiry: 30 },
            { symbol: "NG-APR24", expiryDate: "2024-04-01", price: 2.80, daysToExpiry: 60 },
            { symbol: "NG-MAY24", expiryDate: "2024-05-01", price: 3.10, daysToExpiry: 90 },
          ],
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output).toBeDefined();
      expect(data.output.commodity).toBe("Natural Gas");
      expect(data.output.marketCondition).toBe("contango");
      expect(data.output.signal).toBe("sell");
      expect(data.output.strength).toBeGreaterThan(0);
      expect(data.output.confidence).toBeGreaterThan(0);
    });

    test("should identify neutral market (hold signal)", async () => {
      // Flat curve = neutral
      const response = await app.request("/entrypoints/analyze-term-structure/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commodity: "Gold",
          contracts: [
            { symbol: "GC-MAR24", expiryDate: "2024-03-01", price: 2000, daysToExpiry: 30 },
            { symbol: "GC-APR24", expiryDate: "2024-04-01", price: 2005, daysToExpiry: 60 },
            { symbol: "GC-MAY24", expiryDate: "2024-05-01", price: 2010, daysToExpiry: 90 },
          ],
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output).toBeDefined();
      expect(data.output.commodity).toBe("Gold");
      expect(data.output.marketCondition).toBe("neutral");
      expect(data.output.signal).toBe("hold");
    });

    test("should reject insufficient contracts", async () => {
      const response = await app.request("/entrypoints/analyze-term-structure/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commodity: "Corn",
          contracts: [
            { symbol: "C-MAR24", expiryDate: "2024-03-01", price: 4.50, daysToExpiry: 30 },
          ],
        }),
      });

      expect(response.status).toBe(400);
    });

    test("should calculate roll yields correctly", async () => {
      const response = await app.request("/entrypoints/analyze-term-structure/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commodity: "Silver",
          contracts: [
            { symbol: "SI-MAR24", expiryDate: "2024-03-01", price: 25.00, daysToExpiry: 30 },
            { symbol: "SI-JUN24", expiryDate: "2024-06-01", price: 24.00, daysToExpiry: 120 },
          ],
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.curve[1].rollYield).toBeDefined();
      expect(data.output.curve[1].annualizedRollYield).toBeDefined();
      // Backwardation: near (25) > far (24), so roll yield should be positive
      expect(data.output.curve[1].rollYield).toBeGreaterThan(0);
    });
  });

  describe("calculate-roll-yield entrypoint", () => {
    test("should calculate positive roll yield (backwardation)", async () => {
      const response = await app.request("/entrypoints/calculate-roll-yield/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nearPrice: 100,
          farPrice: 95,
          daysToRoll: 30,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output).toBeDefined();
      expect(data.output.rollYield).toBeGreaterThan(0);
      expect(data.output.rollYieldPercent).toBeCloseTo(5.26, 1);
      expect(data.output.annualizedRollYield).toBeGreaterThan(0);
      expect(data.output.costPerDay).toBeGreaterThan(0);
      expect(data.output.interpretation).toContain("BACKWARDATION");
    });

    test("should calculate negative roll yield (contango)", async () => {
      const response = await app.request("/entrypoints/calculate-roll-yield/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nearPrice: 95,
          farPrice: 100,
          daysToRoll: 30,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output).toBeDefined();
      expect(data.output.rollYield).toBeLessThan(0);
      expect(data.output.rollYieldPercent).toBeCloseTo(-5, 1);
      expect(data.output.annualizedRollYield).toBeLessThan(0);
      expect(data.output.costPerDay).toBeLessThan(0);
      expect(data.output.interpretation).toContain("CONTANGO");
    });

    test("should reject invalid inputs", async () => {
      const response = await app.request("/entrypoints/calculate-roll-yield/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nearPrice: -100,
          farPrice: 95,
          daysToRoll: 30,
        }),
      });

      expect(response.status).toBe(400);
    });

    test("should reject zero days to roll", async () => {
      const response = await app.request("/entrypoints/calculate-roll-yield/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nearPrice: 100,
          farPrice: 95,
          daysToRoll: 0,
        }),
      });

      expect(response.status).toBe(400);
    });
  });

  describe("analyze-historical-patterns entrypoint", () => {
    test("should analyze historical patterns correctly", async () => {
      const response = await app.request("/entrypoints/analyze-historical-patterns/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commodity: "Crude Oil",
          history: [
            { date: "2024-01-01", condition: "backwardation", strength: -0.5 },
            { date: "2024-01-02", condition: "backwardation", strength: -0.6 },
            { date: "2024-01-03", condition: "backwardation", strength: -0.4 },
            { date: "2024-01-04", condition: "contango", strength: 0.3 },
            { date: "2024-01-05", condition: "contango", strength: 0.4 },
            { date: "2024-01-06", condition: "neutral", strength: 0.0 },
            { date: "2024-01-07", condition: "backwardation", strength: -0.7 },
          ],
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output).toBeDefined();
      expect(data.output.commodity).toBe("Crude Oil");
      expect(data.output.totalDataPoints).toBe(7);
      expect(data.output.patternsIdentified).toBeGreaterThan(0);
      expect(data.output.patterns).toBeDefined();
      expect(Array.isArray(data.output.patterns)).toBe(true);
      expect(data.output.averageDuration).toBeDefined();
      expect(data.output.transitionProbabilities).toBeDefined();
      expect(data.output.insights).toBeDefined();
    });

    test("should calculate average durations", async () => {
      const response = await app.request("/entrypoints/analyze-historical-patterns/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commodity: "Natural Gas",
          history: [
            { date: "2024-01-01", condition: "backwardation", strength: -0.5 },
            { date: "2024-01-02", condition: "backwardation", strength: -0.6 },
            { date: "2024-01-03", condition: "backwardation", strength: -0.4 },
            { date: "2024-01-04", condition: "contango", strength: 0.3 },
            { date: "2024-01-05", condition: "contango", strength: 0.4 },
          ],
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.averageDuration.backwardation).toBe(3);
      expect(data.output.averageDuration.contango).toBe(2);
    });

    test("should calculate transition probabilities", async () => {
      const response = await app.request("/entrypoints/analyze-historical-patterns/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commodity: "Corn",
          history: [
            { date: "2024-01-01", condition: "backwardation", strength: -0.5 },
            { date: "2024-01-02", condition: "contango", strength: 0.3 },
            { date: "2024-01-03", condition: "backwardation", strength: -0.4 },
            { date: "2024-01-04", condition: "contango", strength: 0.2 },
          ],
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.transitionProbabilities).toBeDefined();
      // All transitions are from backwardation to contango and vice versa
      expect(data.output.transitionProbabilities.backwardation.contango).toBe(1);
      expect(data.output.transitionProbabilities.contango.backwardation).toBe(1);
    });

    test("should reject insufficient history", async () => {
      const response = await app.request("/entrypoints/analyze-historical-patterns/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commodity: "Wheat",
          history: [
            { date: "2024-01-01", condition: "backwardation", strength: -0.5 },
          ],
        }),
      });

      expect(response.status).toBe(400);
    });
  });

  describe("get-optimal-timing entrypoint", () => {
    test("should recommend entry for high confidence backwardation", async () => {
      const response = await app.request("/entrypoints/get-optimal-timing/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commodity: "Crude Oil",
          contracts: [
            { symbol: "CL-MAR24", expiryDate: "2024-03-01", price: 90, daysToExpiry: 30 },
            { symbol: "CL-APR24", expiryDate: "2024-04-01", price: 85, daysToExpiry: 60 },
            { symbol: "CL-MAY24", expiryDate: "2024-05-01", price: 80, daysToExpiry: 90 },
          ],
          riskTolerance: "medium",
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output).toBeDefined();
      expect(data.output.marketCondition).toBe("backwardation");
      expect(data.output.signal).toBe("buy");
      expect(data.output.shouldAct).toBe(true);
      expect(data.output.action).toBe("enter");
      expect(data.output.recommendation).toContain("ENTER");
    });

    test("should recommend exit for long position in contango", async () => {
      const response = await app.request("/entrypoints/get-optimal-timing/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commodity: "Natural Gas",
          contracts: [
            { symbol: "NG-MAR24", expiryDate: "2024-03-01", price: 2.50, daysToExpiry: 30 },
            { symbol: "NG-APR24", expiryDate: "2024-04-01", price: 2.90, daysToExpiry: 60 },
            { symbol: "NG-MAY24", expiryDate: "2024-05-01", price: 3.30, daysToExpiry: 90 },
          ],
          riskTolerance: "medium",
          positionType: "long",
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.marketCondition).toBe("contango");
      expect(data.output.signal).toBe("sell");
      expect(data.output.action).toBe("exit");
      expect(data.output.recommendation).toContain("EXIT");
    });

    test("should recommend hold for short position in contango", async () => {
      const response = await app.request("/entrypoints/get-optimal-timing/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commodity: "Natural Gas",
          contracts: [
            { symbol: "NG-MAR24", expiryDate: "2024-03-01", price: 2.50, daysToExpiry: 30 },
            { symbol: "NG-APR24", expiryDate: "2024-04-01", price: 2.90, daysToExpiry: 60 },
            { symbol: "NG-MAY24", expiryDate: "2024-05-01", price: 3.30, daysToExpiry: 90 },
          ],
          riskTolerance: "medium",
          positionType: "short",
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.action).toBe("hold");
      expect(data.output.recommendation).toContain("HOLD");
    });

    test("should adjust for risk tolerance (low)", async () => {
      const response = await app.request("/entrypoints/get-optimal-timing/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commodity: "Gold",
          contracts: [
            { symbol: "GC-MAR24", expiryDate: "2024-03-01", price: 2000, daysToExpiry: 30 },
            { symbol: "GC-APR24", expiryDate: "2024-04-01", price: 1990, daysToExpiry: 60 },
          ],
          riskTolerance: "low",
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.confidenceThreshold).toBe(0.7);
      // With low risk tolerance, might not act unless very high confidence
    });

    test("should adjust for risk tolerance (high)", async () => {
      const response = await app.request("/entrypoints/get-optimal-timing/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commodity: "Gold",
          contracts: [
            { symbol: "GC-MAR24", expiryDate: "2024-03-01", price: 2000, daysToExpiry: 30 },
            { symbol: "GC-APR24", expiryDate: "2024-04-01", price: 1990, daysToExpiry: 60 },
          ],
          riskTolerance: "high",
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.confidenceThreshold).toBe(0.3);
      // With high risk tolerance, more likely to act
    });

    test("should recommend wait for neutral market", async () => {
      const response = await app.request("/entrypoints/get-optimal-timing/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commodity: "Silver",
          contracts: [
            { symbol: "SI-MAR24", expiryDate: "2024-03-01", price: 25.00, daysToExpiry: 30 },
            { symbol: "SI-APR24", expiryDate: "2024-04-01", price: 25.05, daysToExpiry: 60 },
          ],
          riskTolerance: "medium",
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.marketCondition).toBe("neutral");
      expect(data.output.action).toBe("wait");
    });
  });

  describe("API manifest", () => {
    test("should expose agent manifest", async () => {
      const response = await app.request("/.well-known/agent.json");
      expect(response.status).toBe(200);
      const manifest = await response.json();
      expect(manifest).toBeDefined();
      expect(manifest.name).toBe("contango-detector-agent");
      expect(manifest.version).toBe("1.0.0");
    });
  });

  describe("Edge cases", () => {
    test("should handle extreme backwardation", async () => {
      const response = await app.request("/entrypoints/analyze-term-structure/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commodity: "Test",
          contracts: [
            { symbol: "T-MAR24", expiryDate: "2024-03-01", price: 100, daysToExpiry: 30 },
            { symbol: "T-APR24", expiryDate: "2024-04-01", price: 50, daysToExpiry: 60 },
          ],
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.marketCondition).toBe("backwardation");
      expect(data.output.strength).toBeLessThan(0);
      // Strength should be clamped to -1
      expect(data.output.strength).toBeGreaterThanOrEqual(-1);
    });

    test("should handle extreme contango", async () => {
      const response = await app.request("/entrypoints/analyze-term-structure/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commodity: "Test",
          contracts: [
            { symbol: "T-MAR24", expiryDate: "2024-03-01", price: 50, daysToExpiry: 30 },
            { symbol: "T-APR24", expiryDate: "2024-04-01", price: 100, daysToExpiry: 60 },
          ],
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.marketCondition).toBe("contango");
      expect(data.output.strength).toBeGreaterThan(0);
      // Strength should be clamped to 1
      expect(data.output.strength).toBeLessThanOrEqual(1);
    });
  });
});
