import { describe, test, expect, beforeEach } from "bun:test";
import { MarginMonitor } from "./margin-monitor";
import { AlertLevel, type AccountState, type MarginConfig } from "./types";

describe("MarginMonitor", () => {
  let monitor: MarginMonitor;
  let config: MarginConfig;

  beforeEach(() => {
    config = {
      marginCallThreshold: 120,
      marginWarningThreshold: 150,
      maxDailyLossPercentage: 2,
      killSwitchEnabled: true,
      checkIntervalMs: 60000,
    };
    monitor = new MarginMonitor(config);
  });

  describe("Margin Level Monitoring", () => {
    test("should generate CRITICAL alert when margin level below threshold", () => {
      const accountState: AccountState = {
        accountId: "test-account",
        balance: 10000,
        equity: 10000,
        usedMargin: 8500,
        freeMargin: 1500,
        marginLevel: 117.6, // Below 120% threshold
        positions: [],
        timestamp: new Date().toISOString(),
      };

      const alerts = monitor.checkAccount(accountState);

      expect(alerts.length).toBeGreaterThan(0);
      expect(alerts[0].level).toBe(AlertLevel.CRITICAL);
      expect(alerts[0].message).toContain("MARGIN CALL");
      expect(alerts[0].data?.marginLevel).toBe(117.6);
    });

    test("should generate WARNING alert when margin level between warning and call threshold", () => {
      const accountState: AccountState = {
        accountId: "test-account",
        balance: 10000,
        equity: 10000,
        usedMargin: 7000,
        freeMargin: 3000,
        marginLevel: 142.9, // Between 120% and 150%
        positions: [],
        timestamp: new Date().toISOString(),
      };

      const alerts = monitor.checkAccount(accountState);

      expect(alerts.length).toBeGreaterThan(0);
      expect(alerts[0].level).toBe(AlertLevel.WARNING);
      expect(alerts[0].message).toContain("Margin Warning");
    });

    test("should not generate margin alerts when margin level is healthy", () => {
      const accountState: AccountState = {
        accountId: "test-account",
        balance: 10000,
        equity: 10000,
        usedMargin: 5000,
        freeMargin: 5000,
        marginLevel: 200, // Above warning threshold
        positions: [],
        timestamp: new Date().toISOString(),
      };

      const alerts = monitor.checkAccount(accountState);

      const marginAlerts = alerts.filter(
        (a) => a.message.includes("Margin")
      );
      expect(marginAlerts.length).toBe(0);
    });
  });

  describe("Daily Loss Limit Tracking", () => {
    test("should initialize daily loss state on first check", () => {
      const accountState: AccountState = {
        accountId: "test-account",
        balance: 10000,
        equity: 10000,
        usedMargin: 5000,
        freeMargin: 5000,
        marginLevel: 200,
        positions: [],
        timestamp: new Date().toISOString(),
      };

      monitor.checkAccount(accountState);

      const dailyLossState = monitor.getDailyLossState();
      expect(dailyLossState).not.toBeNull();
      expect(dailyLossState?.startingBalance).toBe(10000);
      expect(dailyLossState?.date).toBe(new Date().toISOString().split("T")[0]);
    });

    test("should trigger kill switch when daily loss exceeds limit", () => {
      // First check - set starting balance
      const initialState: AccountState = {
        accountId: "test-account",
        balance: 10000,
        equity: 10000,
        usedMargin: 5000,
        freeMargin: 5000,
        marginLevel: 200,
        positions: [],
        timestamp: new Date().toISOString(),
      };

      monitor.checkAccount(initialState);

      // Second check - 2.5% loss (exceeds 2% limit)
      const lossState: AccountState = {
        ...initialState,
        balance: 9750, // 2.5% loss
        equity: 9750,
      };

      const alerts = monitor.checkAccount(lossState);

      const killSwitchAlert = alerts.find(
        (a) => a.level === AlertLevel.KILL_SWITCH
      );
      expect(killSwitchAlert).toBeDefined();
      expect(killSwitchAlert?.message).toContain("KILL SWITCH ACTIVATED");
      expect(monitor.isKillSwitchActive()).toBe(true);
    });

    test("should generate warning at 75% of daily loss limit", () => {
      // First check - set starting balance
      const initialState: AccountState = {
        accountId: "test-account",
        balance: 10000,
        equity: 10000,
        usedMargin: 5000,
        freeMargin: 5000,
        marginLevel: 200,
        positions: [],
        timestamp: new Date().toISOString(),
      };

      monitor.checkAccount(initialState);

      // Second check - 1.5% loss (75% of 2% limit)
      const lossState: AccountState = {
        ...initialState,
        balance: 9850, // 1.5% loss
        equity: 9850,
      };

      const alerts = monitor.checkAccount(lossState);

      const warningAlert = alerts.find(
        (a) => a.level === AlertLevel.WARNING && a.message.includes("Daily Loss")
      );
      expect(warningAlert).toBeDefined();
    });

    test("should not trigger kill switch again after already triggered", () => {
      // First check - set starting balance
      const initialState: AccountState = {
        accountId: "test-account",
        balance: 10000,
        equity: 10000,
        usedMargin: 5000,
        freeMargin: 5000,
        marginLevel: 200,
        positions: [],
        timestamp: new Date().toISOString(),
      };

      monitor.checkAccount(initialState);

      // Second check - trigger kill switch
      const lossState1: AccountState = {
        ...initialState,
        balance: 9750,
        equity: 9750,
      };

      const alerts1 = monitor.checkAccount(lossState1);
      expect(alerts1.some((a) => a.level === AlertLevel.KILL_SWITCH)).toBe(true);

      // Third check - even more loss, but kill switch already triggered
      const lossState2: AccountState = {
        ...initialState,
        balance: 9500,
        equity: 9500,
      };

      const alerts2 = monitor.checkAccount(lossState2);
      expect(alerts2.some((a) => a.level === AlertLevel.KILL_SWITCH)).toBe(false);
      expect(monitor.isKillSwitchActive()).toBe(true);
    });

    test("should reset daily loss state on new day", () => {
      // Mock a check from yesterday by manually setting state
      const yesterdayState: AccountState = {
        accountId: "test-account",
        balance: 10000,
        equity: 10000,
        usedMargin: 5000,
        freeMargin: 5000,
        marginLevel: 200,
        positions: [],
        timestamp: new Date().toISOString(),
      };

      monitor.checkAccount(yesterdayState);

      // Manually set an old date (simulating yesterday)
      const dailyLossState = monitor.getDailyLossState();
      if (dailyLossState) {
        dailyLossState.date = "2024-01-01";
      }

      // New check should reset daily loss state
      const todayState: AccountState = {
        ...yesterdayState,
        balance: 9000, // Significant loss, but from new starting balance
      };

      monitor.checkAccount(todayState);

      const newDailyLossState = monitor.getDailyLossState();
      expect(newDailyLossState?.date).toBe(
        new Date().toISOString().split("T")[0]
      );
      expect(newDailyLossState?.startingBalance).toBe(9000);
      expect(newDailyLossState?.totalLoss).toBe(0);
    });
  });

  describe("Capital Utilization Analytics", () => {
    test("should calculate capital utilization metrics correctly", () => {
      const accountState: AccountState = {
        accountId: "test-account",
        balance: 10000,
        equity: 10000,
        usedMargin: 6000,
        freeMargin: 4000,
        marginLevel: 166.7,
        positions: [
          {
            symbol: "CLZ4",
            contracts: 1,
            entryPrice: 75.5,
            currentPrice: 76.0,
            margin: 3000,
          },
          {
            symbol: "NGZ4",
            contracts: 2,
            entryPrice: 3.2,
            currentPrice: 3.3,
            margin: 3000,
          },
        ],
        timestamp: new Date().toISOString(),
      };

      const utilization = monitor.calculateCapitalUtilization(accountState);

      expect(utilization.totalCapital).toBe(10000);
      expect(utilization.usedCapital).toBe(6000);
      expect(utilization.freeCapital).toBe(4000);
      expect(utilization.utilizationPercentage).toBe(60);
      expect(utilization.positionCount).toBe(2);
      expect(utilization.averageMarginPerPosition).toBe(3000);
    });

    test("should handle zero positions", () => {
      const accountState: AccountState = {
        accountId: "test-account",
        balance: 10000,
        equity: 10000,
        usedMargin: 0,
        freeMargin: 10000,
        marginLevel: Infinity,
        positions: [],
        timestamp: new Date().toISOString(),
      };

      const utilization = monitor.calculateCapitalUtilization(accountState);

      expect(utilization.positionCount).toBe(0);
      expect(utilization.averageMarginPerPosition).toBe(0);
      expect(utilization.utilizationPercentage).toBe(0);
    });
  });

  describe("Kill Switch Management", () => {
    test("should reset kill switch when requested", () => {
      // Trigger kill switch
      const initialState: AccountState = {
        accountId: "test-account",
        balance: 10000,
        equity: 10000,
        usedMargin: 5000,
        freeMargin: 5000,
        marginLevel: 200,
        positions: [],
        timestamp: new Date().toISOString(),
      };

      monitor.checkAccount(initialState);

      const lossState: AccountState = {
        ...initialState,
        balance: 9750,
        equity: 9750,
      };

      monitor.checkAccount(lossState);
      expect(monitor.isKillSwitchActive()).toBe(true);

      // Reset kill switch
      monitor.resetKillSwitch();
      expect(monitor.isKillSwitchActive()).toBe(false);
    });

    test("should not trigger kill switch when disabled in config", () => {
      const disabledConfig: MarginConfig = {
        ...config,
        killSwitchEnabled: false,
      };

      const disabledMonitor = new MarginMonitor(disabledConfig);

      const initialState: AccountState = {
        accountId: "test-account",
        balance: 10000,
        equity: 10000,
        usedMargin: 5000,
        freeMargin: 5000,
        marginLevel: 200,
        positions: [],
        timestamp: new Date().toISOString(),
      };

      disabledMonitor.checkAccount(initialState);

      const lossState: AccountState = {
        ...initialState,
        balance: 9750,
        equity: 9750,
      };

      const alerts = disabledMonitor.checkAccount(lossState);

      expect(alerts.some((a) => a.level === AlertLevel.KILL_SWITCH)).toBe(false);
      expect(disabledMonitor.isKillSwitchActive()).toBe(false);
    });
  });

  describe("Alert Management", () => {
    test("should store and retrieve all alerts", () => {
      const accountState: AccountState = {
        accountId: "test-account",
        balance: 10000,
        equity: 10000,
        usedMargin: 8500,
        freeMargin: 1500,
        marginLevel: 117.6,
        positions: [],
        timestamp: new Date().toISOString(),
      };

      monitor.checkAccount(accountState);

      const alerts = monitor.getAlerts();
      expect(alerts.length).toBeGreaterThan(0);
    });

    test("should clear alerts when requested", () => {
      const accountState: AccountState = {
        accountId: "test-account",
        balance: 10000,
        equity: 10000,
        usedMargin: 8500,
        freeMargin: 1500,
        marginLevel: 117.6,
        positions: [],
        timestamp: new Date().toISOString(),
      };

      monitor.checkAccount(accountState);
      expect(monitor.getAlerts().length).toBeGreaterThan(0);

      monitor.clearAlerts();
      expect(monitor.getAlerts().length).toBe(0);
    });
  });
});
