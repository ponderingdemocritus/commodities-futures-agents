/**
 * Volatility calculation utilities for ATR and related metrics
 */

export interface PriceBar {
  high: number;
  low: number;
  close: number;
}

export interface ATRResult {
  atr: number;
  trueRanges: number[];
}

/**
 * Calculate True Range for a single price bar
 * TR = max(high - low, |high - previousClose|, |low - previousClose|)
 */
export function calculateTrueRange(current: PriceBar, previousClose?: number): number {
  if (previousClose === undefined) {
    // For the first bar, TR is just high - low
    return current.high - current.low;
  }

  const range1 = current.high - current.low;
  const range2 = Math.abs(current.high - previousClose);
  const range3 = Math.abs(current.low - previousClose);

  return Math.max(range1, range2, range3);
}

/**
 * Calculate Average True Range (ATR) for a series of price bars
 * @param prices Array of price bars (must have at least 'period' bars)
 * @param period Number of periods for the moving average (typically 14)
 * @returns ATR value and array of true ranges
 */
export function calculateATR(prices: PriceBar[], period: number = 14): ATRResult {
  if (prices.length < period) {
    throw new Error(`Need at least ${period} price bars to calculate ATR`);
  }

  const trueRanges: number[] = [];

  // Calculate true range for each bar
  for (let i = 0; i < prices.length; i++) {
    const previousClose = i > 0 ? prices[i - 1].close : undefined;
    const tr = calculateTrueRange(prices[i], previousClose);
    trueRanges.push(tr);
  }

  // Calculate initial ATR as simple average of first 'period' true ranges
  const initialATR = trueRanges.slice(0, period).reduce((sum, tr) => sum + tr, 0) / period;

  // Use Wilder's smoothing method for subsequent ATR values
  let atr = initialATR;
  for (let i = period; i < trueRanges.length; i++) {
    atr = (atr * (period - 1) + trueRanges[i]) / period;
  }

  return {
    atr,
    trueRanges,
  };
}

/**
 * Calculate ATR for multiple periods to get historical ATR values
 * Useful for regime detection and historical analysis
 */
export function calculateHistoricalATR(
  prices: PriceBar[],
  period: number = 14,
  windowSize?: number
): number[] {
  const atrValues: number[] = [];
  const effectiveWindowSize = windowSize || prices.length;

  for (let i = period - 1; i < Math.min(prices.length, effectiveWindowSize); i++) {
    const window = prices.slice(Math.max(0, i - period + 1), i + 1);
    const { atr } = calculateATR(window, period);
    atrValues.push(atr);
  }

  return atrValues;
}

/**
 * Calculate percentile of a value within a dataset
 */
export function calculatePercentile(value: number, dataset: number[]): number {
  const sorted = [...dataset].sort((a, b) => a - b);
  const belowCount = sorted.filter(v => v < value).length;
  return (belowCount / sorted.length) * 100;
}

/**
 * Determine volatility regime based on ATR percentile
 */
export function detectVolatilityRegime(
  currentATR: number,
  historicalATR: number[]
): {
  regime: 'low' | 'medium' | 'high';
  percentile: number;
} {
  const percentile = calculatePercentile(currentATR, historicalATR);

  let regime: 'low' | 'medium' | 'high';
  if (percentile < 33) {
    regime = 'low';
  } else if (percentile < 67) {
    regime = 'medium';
  } else {
    regime = 'high';
  }

  return { regime, percentile };
}

/**
 * Calculate position size adjustment factor based on ATR changes
 * If ATR doubles, position should be halved (factor = 0.5)
 */
export function calculatePositionAdjustment(currentATR: number, baseATR: number): number {
  if (baseATR <= 0 || currentATR <= 0) {
    throw new Error('ATR values must be positive');
  }

  // Adjustment factor = baseATR / currentATR
  // If current ATR is higher, factor < 1 (reduce position)
  // If current ATR is lower, factor > 1 (increase position)
  return baseATR / currentATR;
}

/**
 * Calculate recommended position size based on account size, risk, and ATR
 */
export function calculatePositionSize(
  accountSize: number,
  riskPercent: number,
  atr: number,
  entryPrice: number,
  contractMultiplier: number = 1
): {
  positionSize: number;
  riskAmount: number;
  stopDistance: number;
} {
  if (accountSize <= 0 || riskPercent <= 0 || atr <= 0 || entryPrice <= 0) {
    throw new Error('All parameters must be positive values');
  }

  const riskAmount = accountSize * (riskPercent / 100);

  // Use 2x ATR as stop distance (common practice)
  const stopDistance = atr * 2;

  // Position size = risk amount / (stop distance × multiplier)
  const positionSize = Math.floor(riskAmount / (stopDistance * contractMultiplier));

  return {
    positionSize,
    riskAmount,
    stopDistance,
  };
}

/**
 * Detect volatility spike (sudden increase in ATR)
 */
export function detectVolatilitySpike(
  currentATR: number,
  previousATR: number,
  threshold: number = 1.5
): {
  isSpike: boolean;
  changeFactor: number;
  changePercent: number;
} {
  const changeFactor = currentATR / previousATR;
  const changePercent = ((currentATR - previousATR) / previousATR) * 100;

  return {
    isSpike: changeFactor >= threshold,
    changeFactor,
    changePercent,
  };
}

/**
 * Analyze historical volatility patterns
 */
export function analyzeHistoricalVolatility(atrValues: number[]): {
  avgATR: number;
  minATR: number;
  maxATR: number;
  stdDev: number;
  trend: 'increasing' | 'decreasing' | 'stable';
} {
  if (atrValues.length === 0) {
    throw new Error('Need at least one ATR value');
  }

  const avgATR = atrValues.reduce((sum, v) => sum + v, 0) / atrValues.length;
  const minATR = Math.min(...atrValues);
  const maxATR = Math.max(...atrValues);

  // Calculate standard deviation
  const variance = atrValues.reduce((sum, v) => sum + Math.pow(v - avgATR, 2), 0) / atrValues.length;
  const stdDev = Math.sqrt(variance);

  // Determine trend by comparing first and last third of the data
  const thirdLength = Math.floor(atrValues.length / 3);
  const firstThird = atrValues.slice(0, thirdLength);
  const lastThird = atrValues.slice(-thirdLength);

  const avgFirst = firstThird.reduce((sum, v) => sum + v, 0) / firstThird.length;
  const avgLast = lastThird.reduce((sum, v) => sum + v, 0) / lastThird.length;

  let trend: 'increasing' | 'decreasing' | 'stable';
  const trendThreshold = stdDev * 0.5; // 50% of std dev for "stable"

  if (avgLast > avgFirst + trendThreshold) {
    trend = 'increasing';
  } else if (avgLast < avgFirst - trendThreshold) {
    trend = 'decreasing';
  } else {
    trend = 'stable';
  }

  return {
    avgATR,
    minATR,
    maxATR,
    stdDev,
    trend,
  };
}
