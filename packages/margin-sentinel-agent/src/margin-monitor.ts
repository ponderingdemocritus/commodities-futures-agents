import type {
  AccountState,
  DailyLossState,
  Alert,
  MarginConfig,
  CapitalUtilization,
} from "./types";
import { AlertLevel } from "./types";

/**
 * Core margin monitoring logic
 */
export class MarginMonitor {
  private config: MarginConfig;
  private dailyLossState: DailyLossState | null = null;
  private alerts: Alert[] = [];

  constructor(config: MarginConfig) {
    this.config = config;
  }

  /**
   * Check account state and generate alerts
   */
  checkAccount(accountState: AccountState): Alert[] {
    const alerts: Alert[] = [];

    // Check margin level
    const marginAlerts = this.checkMarginLevel(accountState);
    alerts.push(...marginAlerts);

    // Check daily loss limit
    const lossAlerts = this.checkDailyLoss(accountState);
    alerts.push(...lossAlerts);

    // Store alerts
    this.alerts.push(...alerts);

    return alerts;
  }

  /**
   * Check margin level and generate alerts
   */
  private checkMarginLevel(accountState: AccountState): Alert[] {
    const alerts: Alert[] = [];
    const { marginLevel } = accountState;

    if (marginLevel <= this.config.marginCallThreshold) {
      alerts.push({
        level: AlertLevel.CRITICAL,
        message: `MARGIN CALL: Margin level at ${marginLevel.toFixed(2)}% - Below ${this.config.marginCallThreshold}% threshold`,
        timestamp: new Date().toISOString(),
        data: {
          marginLevel,
          threshold: this.config.marginCallThreshold,
          usedMargin: accountState.usedMargin,
          freeMargin: accountState.freeMargin,
          equity: accountState.equity,
        },
      });
    } else if (marginLevel <= this.config.marginWarningThreshold) {
      alerts.push({
        level: AlertLevel.WARNING,
        message: `Margin Warning: Margin level at ${marginLevel.toFixed(2)}% - Approaching ${this.config.marginCallThreshold}% threshold`,
        timestamp: new Date().toISOString(),
        data: {
          marginLevel,
          warningThreshold: this.config.marginWarningThreshold,
          callThreshold: this.config.marginCallThreshold,
          usedMargin: accountState.usedMargin,
          freeMargin: accountState.freeMargin,
        },
      });
    }

    return alerts;
  }

  /**
   * Check daily loss limit and trigger kill switch if needed
   */
  private checkDailyLoss(accountState: AccountState): Alert[] {
    const alerts: Alert[] = [];
    const today = new Date().toISOString().split("T")[0];

    // Initialize or reset daily loss state
    if (!this.dailyLossState || this.dailyLossState.date !== today) {
      this.dailyLossState = {
        date: today,
        startingBalance: accountState.balance,
        currentBalance: accountState.balance,
        totalLoss: 0,
        lossPercentage: 0,
        maxDailyLoss: this.config.maxDailyLossPercentage,
        killSwitchTriggered: false,
      };
    }

    // Update current balance and calculate loss
    this.dailyLossState.currentBalance = accountState.balance;
    this.dailyLossState.totalLoss =
      this.dailyLossState.startingBalance - accountState.balance;
    this.dailyLossState.lossPercentage =
      (this.dailyLossState.totalLoss / this.dailyLossState.startingBalance) *
      100;

    // Check if daily loss limit exceeded
    if (
      this.dailyLossState.lossPercentage >= this.config.maxDailyLossPercentage
    ) {
      if (this.config.killSwitchEnabled && !this.dailyLossState.killSwitchTriggered) {
        this.dailyLossState.killSwitchTriggered = true;

        alerts.push({
          level: AlertLevel.KILL_SWITCH,
          message: `KILL SWITCH ACTIVATED: Daily loss limit exceeded - ${this.dailyLossState.lossPercentage.toFixed(2)}% loss (limit: ${this.config.maxDailyLossPercentage}%)`,
          timestamp: new Date().toISOString(),
          data: {
            startingBalance: this.dailyLossState.startingBalance,
            currentBalance: this.dailyLossState.currentBalance,
            totalLoss: this.dailyLossState.totalLoss,
            lossPercentage: this.dailyLossState.lossPercentage,
            maxDailyLoss: this.config.maxDailyLossPercentage,
            killSwitchTriggered: true,
          },
        });
      }
    } else if (this.dailyLossState.lossPercentage >= this.config.maxDailyLossPercentage * 0.75) {
      // Warning at 75% of daily loss limit
      alerts.push({
        level: AlertLevel.WARNING,
        message: `Daily Loss Warning: ${this.dailyLossState.lossPercentage.toFixed(2)}% loss - Approaching ${this.config.maxDailyLossPercentage}% limit`,
        timestamp: new Date().toISOString(),
        data: {
          startingBalance: this.dailyLossState.startingBalance,
          currentBalance: this.dailyLossState.currentBalance,
          totalLoss: this.dailyLossState.totalLoss,
          lossPercentage: this.dailyLossState.lossPercentage,
          maxDailyLoss: this.config.maxDailyLossPercentage,
        },
      });
    }

    return alerts;
  }

  /**
   * Calculate capital utilization metrics
   */
  calculateCapitalUtilization(accountState: AccountState): CapitalUtilization {
    const totalCapital = accountState.equity;
    const usedCapital = accountState.usedMargin;
    const freeCapital = accountState.freeMargin;
    const utilizationPercentage = (usedCapital / totalCapital) * 100;
    const positionCount = accountState.positions.length;
    const averageMarginPerPosition =
      positionCount > 0 ? usedCapital / positionCount : 0;

    return {
      totalCapital,
      usedCapital,
      freeCapital,
      utilizationPercentage,
      positionCount,
      averageMarginPerPosition,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Get daily loss state
   */
  getDailyLossState(): DailyLossState | null {
    return this.dailyLossState;
  }

  /**
   * Get all alerts
   */
  getAlerts(): Alert[] {
    return [...this.alerts];
  }

  /**
   * Clear alerts
   */
  clearAlerts(): void {
    this.alerts = [];
  }

  /**
   * Check if kill switch is active
   */
  isKillSwitchActive(): boolean {
    return this.dailyLossState?.killSwitchTriggered ?? false;
  }

  /**
   * Reset kill switch (use with caution - typically should only reset on new trading day)
   */
  resetKillSwitch(): void {
    if (this.dailyLossState) {
      this.dailyLossState.killSwitchTriggered = false;
    }
  }
}
