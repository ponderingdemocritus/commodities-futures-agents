import { describe, test, expect } from 'bun:test';
import {
  checkPositionLimits,
  generateCFTCReport,
  checkLargeTraderThresholds,
  validateQEPStatus,
  checkRegulation47Compliance,
  getRegulatoryUpdates,
} from './compliance.js';

describe('Position Limits', () => {
  test('should detect federal limit exceedance', async () => {
    const positions = [
      {
        accountId: 'ACC-001',
        longPosition: 11000,
        shortPosition: 0,
        tradingMonth: '2026-03',
      },
    ];

    const alerts = await checkPositionLimits('crude-oil', positions);

    expect(alerts.length).toBeGreaterThan(0);
    const criticalAlert = alerts.find(a => a.severity === 'critical');
    expect(criticalAlert).toBeDefined();
    expect(criticalAlert?.exceeded).toBe(true);
    expect(criticalAlert?.limitType).toBe('federal');
  });

  test('should detect accountability level breach', async () => {
    const positions = [
      {
        accountId: 'ACC-002',
        longPosition: 16000,
        shortPosition: 0,
        tradingMonth: '2026-03',
      },
    ];

    const alerts = await checkPositionLimits('crude-oil', positions);

    const accountabilityAlert = alerts.find(a => a.limitType === 'accountability');
    expect(accountabilityAlert).toBeDefined();
    expect(accountabilityAlert?.exceeded).toBe(true);
  });

  test('should warn at 80% of limit', async () => {
    const positions = [
      {
        accountId: 'ACC-003',
        longPosition: 8500,
        shortPosition: 0,
        tradingMonth: '2026-03',
      },
    ];

    const alerts = await checkPositionLimits('crude-oil', positions);

    const warningAlert = alerts.find(a => a.severity === 'info');
    expect(warningAlert).toBeDefined();
    expect(warningAlert?.exceeded).toBe(false);
  });

  test('should return no alerts for compliant positions', async () => {
    const positions = [
      {
        accountId: 'ACC-004',
        longPosition: 1000,
        shortPosition: 500,
        tradingMonth: '2026-03',
      },
    ];

    const alerts = await checkPositionLimits('crude-oil', positions);

    expect(alerts.length).toBe(0);
  });
});

describe('CFTC Report Generation', () => {
  test('should generate Regulation 4.7 report', async () => {
    const poolData = {
      poolName: 'Test Commodity Pool',
      poolId: 'POOL-001',
      reportingPeriod: {
        startDate: '2026-01-01',
        endDate: '2026-01-31',
      },
      positions: [
        {
          contractType: 'crude-oil',
          longPosition: 500,
          shortPosition: 200,
          notionalValue: 15000000,
        },
      ],
      investors: [
        {
          investorId: 'INV-001',
          investmentAmount: 5000000,
          qepStatus: true,
        },
      ],
    };

    const report = await generateCFTCReport('regulation-4.7', poolData);

    expect(report.reportType).toBe('regulation-4.7');
    expect(report.sections.poolIdentification).toBeDefined();
    expect(report.sections.positions).toBeDefined();
    expect(report.sections.investorInformation).toBeDefined();
  });

  test('should generate large trader report', async () => {
    const poolData = {
      poolName: 'Large Trader Pool',
      poolId: 'POOL-002',
      reportingPeriod: {
        startDate: '2026-01-01',
        endDate: '2026-01-31',
      },
      positions: [
        {
          contractType: 'crude-oil',
          longPosition: 300,
          shortPosition: 0,
          notionalValue: 9000000,
        },
      ],
    };

    const report = await generateCFTCReport('large-trader', poolData);

    expect(report.reportType).toBe('large-trader');
    expect(report.sections.reportingFormat).toBe('FIXML');
    expect(report.sections.complianceDeadline).toBe('2026-06-03');
  });
});

describe('Large Trader Thresholds', () => {
  test('should identify large trader status', async () => {
    const positions = [
      {
        contractType: 'crude-oil',
        netPosition: 300,
        exchange: 'NYMEX',
      },
    ];

    const status = await checkLargeTraderThresholds('TRADER-001', positions);

    expect(status.isLargeTrader).toBe(true);
    expect(status.reportingRequired).toBe(true);
    expect(status.exceedingContracts).toContain('crude-oil');
  });

  test('should not flag positions below threshold', async () => {
    const positions = [
      {
        contractType: 'crude-oil',
        netPosition: 100,
        exchange: 'NYMEX',
      },
    ];

    const status = await checkLargeTraderThresholds('TRADER-002', positions);

    expect(status.isLargeTrader).toBe(false);
    expect(status.reportingRequired).toBe(false);
    expect(status.exceedingContracts.length).toBe(0);
  });
});

describe('QEP Validation', () => {
  test('should validate QEP via securities threshold', async () => {
    const financials = {
      securitiesValue: 5000000,
      marginDeposits: 0,
    };

    const validation = await validateQEPStatus('INV-001', financials);

    expect(validation.isQEP).toBe(true);
    expect(validation.qualificationMethod).toBe('portfolio-requirement');
    expect(validation.meetsPortfolioRequirement).toBe(true);
  });

  test('should validate QEP via margin deposits threshold', async () => {
    const financials = {
      securitiesValue: 0,
      marginDeposits: 500000,
    };

    const validation = await validateQEPStatus('INV-002', financials);

    expect(validation.isQEP).toBe(true);
    expect(validation.qualificationMethod).toBe('portfolio-requirement');
    expect(validation.meetsPortfolioRequirement).toBe(true);
  });

  test('should validate QEP via proportional combination', async () => {
    const financials = {
      securitiesValue: 2000000, // 50% of $4M threshold
      marginDeposits: 200000,   // 50% of $400K threshold
    };

    const validation = await validateQEPStatus('INV-003', financials);

    expect(validation.isQEP).toBe(true);
    expect(validation.qualificationMethod).toBe('portfolio-requirement');
    expect(validation.meetsPortfolioRequirement).toBe(true);
  });

  test('should reject non-QEP', async () => {
    const financials = {
      securitiesValue: 1000000,
      marginDeposits: 100000,
    };

    const validation = await validateQEPStatus('INV-004', financials);

    expect(validation.isQEP).toBe(false);
    expect(validation.meetsPortfolioRequirement).toBe(false);
  });

  test('should validate entity qualification', async () => {
    const financials = {
      securitiesValue: 0,
      marginDeposits: 0,
    };

    const alternativeQualification = {
      isEntity: true,
      entityType: 'investment-company',
      totalAssets: 10000000,
    };

    const validation = await validateQEPStatus('INV-005', financials, alternativeQualification);

    expect(validation.isQEP).toBe(true);
    expect(validation.qualificationMethod).toBe('entity-qualification');
  });
});

describe('Regulation 4.7 Compliance', () => {
  test('should pass compliance with all QEP investors', async () => {
    const investors = [
      {
        investorId: 'INV-001',
        investmentDate: '2026-01-01',
        isQEP: true,
        currentInvestmentValue: 5000000,
      },
      {
        investorId: 'INV-002',
        investmentDate: '2026-01-15',
        isQEP: true,
        currentInvestmentValue: 3000000,
      },
    ];

    const compliance = await checkRegulation47Compliance(
      'POOL-001',
      'single-strategy',
      investors,
      'monthly'
    );

    expect(compliance.isCompliant).toBe(true);
    expect(compliance.issues.length).toBe(0);
  });

  test('should identify non-QEP investors', async () => {
    const investors = [
      {
        investorId: 'INV-001',
        investmentDate: '2026-01-01',
        isQEP: true,
        currentInvestmentValue: 5000000,
      },
      {
        investorId: 'INV-002',
        investmentDate: '2026-01-15',
        isQEP: false,
        currentInvestmentValue: 1000000,
      },
    ];

    const compliance = await checkRegulation47Compliance(
      'POOL-002',
      'single-strategy',
      investors,
      'monthly'
    );

    expect(compliance.isCompliant).toBe(false);
    expect(compliance.issues.length).toBeGreaterThan(0);
  });

  test('should grandfather existing investors', async () => {
    const investors = [
      {
        investorId: 'INV-001',
        investmentDate: '2024-01-01', // Before compliance deadline
        isQEP: false,
        currentInvestmentValue: 2000000,
      },
    ];

    const compliance = await checkRegulation47Compliance(
      'POOL-003',
      'single-strategy',
      investors,
      'monthly'
    );

    const grandfathered = compliance.grandfatheredInvestors.find(
      inv => inv.investorId === 'INV-001'
    );

    expect(grandfathered).toBeDefined();
    expect(grandfathered?.canContinue).toBe(true);
    expect(grandfathered?.canAddFunds).toBe(false); // Can't add funds without meeting new threshold
  });
});

describe('Regulatory Updates', () => {
  test('should retrieve all regulatory updates', async () => {
    const updates = await getRegulatoryUpdates('all');

    expect(updates.length).toBeGreaterThan(0);
    expect(updates[0]).toHaveProperty('id');
    expect(updates[0]).toHaveProperty('title');
    expect(updates[0]).toHaveProperty('category');
  });

  test('should filter by category', async () => {
    const updates = await getRegulatoryUpdates('reporting');

    expect(updates.length).toBeGreaterThan(0);
    expect(updates.every(u => u.category === 'reporting')).toBe(true);
  });

  test('should filter by date', async () => {
    const updates = await getRegulatoryUpdates('all', '2024-06-01');

    expect(updates.length).toBeGreaterThan(0);
    expect(updates.every(u => new Date(u.publishDate) >= new Date('2024-06-01'))).toBe(true);
  });

  test('should return updates in descending order by date', async () => {
    const updates = await getRegulatoryUpdates('all');

    for (let i = 0; i < updates.length - 1; i++) {
      const currentDate = new Date(updates[i].publishDate);
      const nextDate = new Date(updates[i + 1].publishDate);
      expect(currentDate.getTime()).toBeGreaterThanOrEqual(nextDate.getTime());
    }
  });
});
