import type {
  PositionLimitAlert,
  LargeTraderStatus,
  QEPValidation,
  Regulation47Compliance,
  RegulatoryUpdate,
  PositionData,
  PoolData,
  CFTCReport,
  CFTCReportType,
} from '../types.js';

/**
 * Position Limit Reference Data
 *
 * Based on CFTC regulations and exchange rules as of 2024.
 * These limits are subject to change; refer to official CFTC/exchange publications.
 */
const POSITION_LIMITS: Record<string, { federal: number; accountability: number; exchange?: number }> = {
  'crude-oil': { federal: 10000, accountability: 15000, exchange: 10000 },
  'natural-gas': { federal: 12000, accountability: 18000, exchange: 12000 },
  'gold': { federal: 6000, accountability: 9000, exchange: 6000 },
  'silver': { federal: 5000, accountability: 7500, exchange: 5000 },
  'copper': { federal: 5000, accountability: 7500, exchange: 5000 },
  'corn': { federal: 13200, accountability: 22000, exchange: 13200 },
  'wheat': { federal: 6500, accountability: 11000, exchange: 6500 },
  'soybeans': { federal: 15000, accountability: 25000, exchange: 15000 },
  'bitcoin': { federal: 2000, accountability: 4000, exchange: 2000 },
  'ethereum': { federal: 5000, accountability: 10000, exchange: 5000 },
};

/**
 * Large Trader Reporting Thresholds
 *
 * Positions at or above these levels trigger large trader reporting requirements.
 */
const LARGE_TRADER_THRESHOLDS: Record<string, number> = {
  'crude-oil': 250,
  'natural-gas': 300,
  'gold': 150,
  'silver': 150,
  'copper': 100,
  'corn': 600,
  'wheat': 600,
  'soybeans': 600,
  'bitcoin': 25,
  'ethereum': 100,
  'default': 25, // Default threshold for unlisted contracts
};

/**
 * Check if positions exceed CFTC or exchange-set limits
 */
export async function checkPositionLimits(
  contractType: string,
  positions: PositionData[],
  exchangeCode?: string
): Promise<PositionLimitAlert[]> {
  const alerts: PositionLimitAlert[] = [];
  const limits = POSITION_LIMITS[contractType] || { federal: 1000, accountability: 2000 };

  for (const position of positions) {
    const netPosition = Math.abs(position.longPosition - position.shortPosition);
    const grossPosition = position.longPosition + position.shortPosition;

    // Check federal limits
    if (netPosition > limits.federal) {
      alerts.push({
        accountId: position.accountId,
        contractType,
        limitType: 'federal',
        limit: limits.federal,
        currentPosition: netPosition,
        exceeded: true,
        severity: 'critical',
        message: `Federal position limit exceeded for ${contractType}. Net position: ${netPosition}, Limit: ${limits.federal}`,
        actionRequired: 'Reduce position immediately or obtain exemption from CFTC',
      });
    }

    // Check accountability levels
    if (netPosition > limits.accountability) {
      alerts.push({
        accountId: position.accountId,
        contractType,
        limitType: 'accountability',
        limit: limits.accountability,
        currentPosition: netPosition,
        exceeded: true,
        severity: 'warning',
        message: `Position accountability level reached for ${contractType}. Net position: ${netPosition}, Level: ${limits.accountability}`,
        actionRequired: 'Provide information to exchange and be prepared to reduce position if requested',
      });
    }

    // Warning at 80% of limit
    if (netPosition > limits.federal * 0.8 && netPosition <= limits.federal) {
      alerts.push({
        accountId: position.accountId,
        contractType,
        limitType: 'federal',
        limit: limits.federal,
        currentPosition: netPosition,
        exceeded: false,
        severity: 'info',
        message: `Approaching federal position limit for ${contractType}. Net position: ${netPosition} (${Math.round((netPosition / limits.federal) * 100)}% of limit)`,
      });
    }
  }

  return alerts;
}

/**
 * Generate CFTC regulatory report
 */
export async function generateCFTCReport(
  reportType: CFTCReportType,
  poolData: PoolData
): Promise<CFTCReport> {
  const report: CFTCReport = {
    reportType,
    sections: {},
    metadata: {
      generatedAt: new Date().toISOString(),
      reportingPeriod: `${poolData.reportingPeriod.startDate} to ${poolData.reportingPeriod.endDate}`,
      version: '1.0',
    },
  };

  switch (reportType) {
    case 'regulation-4.7':
      report.sections = {
        poolIdentification: {
          poolName: poolData.poolName,
          poolId: poolData.poolId,
        },
        reportingPeriod: poolData.reportingPeriod,
        positions: poolData.positions.map(p => ({
          contractType: p.contractType,
          longPosition: p.longPosition,
          shortPosition: p.shortPosition,
          netPosition: p.longPosition - p.shortPosition,
          notionalValue: p.notionalValue,
        })),
        investorInformation: poolData.investors?.map(inv => ({
          investorId: inv.investorId,
          investmentAmount: inv.investmentAmount,
          qepStatus: inv.qepStatus,
        })) || [],
        compliance: {
          allInvestorsQEP: poolData.investors?.every(inv => inv.qepStatus) ?? true,
          regulation47Eligible: true,
        },
      };
      break;

    case 'large-trader':
      report.sections = {
        reportingFormat: 'FIXML',
        complianceDeadline: '2026-06-03',
        positions: poolData.positions.map(p => ({
          contractType: p.contractType,
          netPosition: p.longPosition - p.shortPosition,
          reportingThreshold: LARGE_TRADER_THRESHOLDS[p.contractType] || LARGE_TRADER_THRESHOLDS.default,
          requiresReporting: Math.abs(p.longPosition - p.shortPosition) >= (LARGE_TRADER_THRESHOLDS[p.contractType] || LARGE_TRADER_THRESHOLDS.default),
        })),
      };
      break;

    case 'position-limits':
      report.sections = {
        positions: poolData.positions.map(p => {
          const limits = POSITION_LIMITS[p.contractType] || { federal: 1000, accountability: 2000 };
          const netPosition = Math.abs(p.longPosition - p.shortPosition);

          return {
            contractType: p.contractType,
            netPosition,
            federalLimit: limits.federal,
            accountabilityLevel: limits.accountability,
            utilizationPct: (netPosition / limits.federal) * 100,
            compliant: netPosition <= limits.federal,
          };
        }),
      };
      break;

    case 'swap-data':
      report.sections = {
        swapDataRepository: 'TBD',
        reportingDeadline: 'T+1',
        positions: poolData.positions,
        note: 'Swap data reporting requirements vary by swap type and jurisdiction',
      };
      break;
  }

  return report;
}

/**
 * Check if trader positions exceed large trader reporting thresholds
 */
export async function checkLargeTraderThresholds(
  traderId: string,
  positions: { contractType: string; netPosition: number; exchange: string }[]
): Promise<LargeTraderStatus> {
  const exceedingContracts: string[] = [];
  const thresholds = positions.map(p => {
    const threshold = LARGE_TRADER_THRESHOLDS[p.contractType] || LARGE_TRADER_THRESHOLDS.default;
    const exceeds = Math.abs(p.netPosition) >= threshold;

    if (exceeds) {
      exceedingContracts.push(p.contractType);
    }

    return {
      contractType: p.contractType,
      threshold,
      currentPosition: Math.abs(p.netPosition),
    };
  });

  return {
    isLargeTrader: exceedingContracts.length > 0,
    exceedingContracts,
    reportingRequired: exceedingContracts.length > 0,
    thresholds,
  };
}

/**
 * Validate Qualified Eligible Person (QEP) status per Regulation 4.7
 *
 * Updated thresholds (effective March 26, 2025):
 * - $4 million in securities/assets, OR
 * - $400,000 on deposit with FCM, OR
 * - Proportional combination
 */
export async function validateQEPStatus(
  investorId: string,
  financials: {
    securitiesValue?: number;
    marginDeposits?: number;
  },
  alternativeQualification?: {
    isEntity?: boolean;
    entityType?: string;
    totalAssets?: number;
  }
): Promise<QEPValidation> {
  const notes: string[] = [];
  let isQEP = false;
  let qualificationMethod: 'portfolio-requirement' | 'entity-qualification' | 'none' = 'none';
  let meetsPortfolioRequirement = false;

  // Updated thresholds (September 2024 amendments, effective March 26, 2025)
  const SECURITIES_THRESHOLD = 4000000; // $4M
  const MARGIN_THRESHOLD = 400000;      // $400K

  // Check portfolio requirement
  const securitiesValue = financials.securitiesValue || 0;
  const marginDeposits = financials.marginDeposits || 0;

  // Direct qualification
  if (securitiesValue >= SECURITIES_THRESHOLD) {
    isQEP = true;
    qualificationMethod = 'portfolio-requirement';
    meetsPortfolioRequirement = true;
    notes.push(`Meets securities/assets threshold: $${securitiesValue.toLocaleString()} >= $${SECURITIES_THRESHOLD.toLocaleString()}`);
  } else if (marginDeposits >= MARGIN_THRESHOLD) {
    isQEP = true;
    qualificationMethod = 'portfolio-requirement';
    meetsPortfolioRequirement = true;
    notes.push(`Meets margin deposits threshold: $${marginDeposits.toLocaleString()} >= $${MARGIN_THRESHOLD.toLocaleString()}`);
  }
  // Proportional combination: securities/4M + margin/400K >= 1
  else if (securitiesValue > 0 || marginDeposits > 0) {
    const combinedRatio = (securitiesValue / SECURITIES_THRESHOLD) + (marginDeposits / MARGIN_THRESHOLD);

    if (combinedRatio >= 1.0) {
      isQEP = true;
      qualificationMethod = 'portfolio-requirement';
      meetsPortfolioRequirement = true;
      notes.push(`Meets proportional combination: ${(combinedRatio * 100).toFixed(1)}% of combined threshold`);
    } else {
      notes.push(`Does not meet portfolio requirement: ${(combinedRatio * 100).toFixed(1)}% of combined threshold (need 100%)`);
    }
  }

  // Check alternative entity qualifications
  if (!isQEP && alternativeQualification?.isEntity) {
    const entityType = alternativeQualification.entityType || '';
    const totalAssets = alternativeQualification.totalAssets || 0;

    // Qualified entities under Regulation 4.7
    const qualifiedEntityTypes = [
      'investment-company',
      'bank',
      'savings-association',
      'insurance-company',
      'registered-investment-adviser',
      'business-development-company',
      'small-business-investment-company',
      'employee-benefit-plan',
    ];

    if (qualifiedEntityTypes.includes(entityType)) {
      // Additional asset requirements may apply based on entity type
      if (totalAssets >= 5000000) { // $5M threshold for certain entities
        isQEP = true;
        qualificationMethod = 'entity-qualification';
        notes.push(`Qualifies as ${entityType} with $${totalAssets.toLocaleString()} in assets`);
      } else {
        notes.push(`Entity type ${entityType} recognized but does not meet asset threshold`);
      }
    }
  }

  if (!isQEP) {
    notes.push('Does not meet QEP qualification under Regulation 4.7');
    notes.push(`Required: $${SECURITIES_THRESHOLD.toLocaleString()} securities/assets OR $${MARGIN_THRESHOLD.toLocaleString()} margin deposits`);
  }

  return {
    isQEP,
    qualificationMethod,
    meetsPortfolioRequirement,
    notes,
  };
}

/**
 * Check Regulation 4.7 compliance for a commodity pool
 */
export async function checkRegulation47Compliance(
  poolId: string,
  poolType: 'fund-of-funds' | 'single-strategy',
  investors: {
    investorId: string;
    investmentDate: string;
    isQEP: boolean;
    currentInvestmentValue: number;
  }[],
  reportingFrequency: 'monthly' | 'quarterly' | 'annual'
): Promise<Regulation47Compliance> {
  const issues: string[] = [];
  const recommendations: string[] = [];
  const grandfatheredInvestors: {
    investorId: string;
    investmentDate: string;
    meetsOldThreshold: boolean;
    meetsNewThreshold: boolean;
    canContinue: boolean;
    canAddFunds: boolean;
  }[] = [];

  // All investors must be QEPs for Regulation 4.7 relief
  const nonQEPInvestors = investors.filter(inv => !inv.isQEP);
  const complianceDeadline = new Date('2025-03-26');

  for (const investor of investors) {
    const investmentDate = new Date(investor.investmentDate);
    const meetsOldThreshold = investmentDate < complianceDeadline;
    const meetsNewThreshold = investor.isQEP;

    grandfatheredInvestors.push({
      investorId: investor.investorId,
      investmentDate: investor.investmentDate,
      meetsOldThreshold,
      meetsNewThreshold,
      canContinue: true, // Existing investors can remain
      canAddFunds: meetsNewThreshold, // Can only add funds if meets new threshold
    });

    if (!meetsNewThreshold && investmentDate >= complianceDeadline) {
      issues.push(`Investor ${investor.investorId} does not meet updated QEP thresholds for investments after March 26, 2025`);
    }
  }

  if (nonQEPInvestors.length > 0) {
    issues.push(`${nonQEPInvestors.length} investor(s) do not meet QEP requirements`);
    recommendations.push('Review and update investor qualifications under new QEP thresholds ($4M/$400K)');
    recommendations.push('Existing non-QEP investors can remain but cannot make additional investments');
  }

  // Check reporting compliance
  if (poolType === 'fund-of-funds' && reportingFrequency !== 'monthly') {
    recommendations.push('Fund-of-funds can distribute monthly account statements within 45 days (as of Nov 25, 2024)');
  }

  // Additional compliance checks
  if (investors.length === 0) {
    issues.push('No investors in pool - cannot claim Regulation 4.7 relief');
  }

  recommendations.push('Update disclosure documents to reflect September 2024 amendments');
  recommendations.push('Implement procedures to verify QEP status for all new investors');

  return {
    isCompliant: issues.length === 0,
    issues,
    recommendations,
    grandfatheredInvestors,
  };
}

/**
 * Get regulatory updates from CFTC
 */
export async function getRegulatoryUpdates(
  category: 'position-limits' | 'reporting' | 'registration' | 'all',
  since?: string
): Promise<RegulatoryUpdate[]> {
  // In production, this would fetch from CFTC API or RSS feeds
  // For now, return key 2024 updates

  const updates: RegulatoryUpdate[] = [
    {
      id: 'CFTC-2024-REG-4.7',
      title: 'Regulation 4.7 Amendments - Updated QEP Thresholds',
      category: 'registration',
      publishDate: '2024-09-12',
      effectiveDate: '2024-09-12',
      complianceDeadline: '2025-03-26',
      summary: 'CFTC doubles QEP portfolio requirement thresholds to $4M securities/$400K margin to account for inflation since 1992. Existing investors grandfathered.',
      impactLevel: 'high',
      url: 'https://www.cftc.gov/PressRoom/PressReleases/8965-24',
    },
    {
      id: 'CFTC-2024-LARGE-TRADER',
      title: 'Large Trader Reporting - FIXML Standard',
      category: 'reporting',
      publishDate: '2024-06-03',
      effectiveDate: '2024-08-02',
      complianceDeadline: '2026-06-03',
      summary: 'Replaces 80-character submission standard with FIXML format. New data elements added. CFTC Portal testing available approximately 6 months after August 2024.',
      impactLevel: 'high',
      url: 'https://www.federalregister.gov/documents/2024/06/03/2024-11798/large-trader-reporting-requirements',
    },
    {
      id: 'CFTC-2024-POSITION-LIMITS',
      title: 'Enhanced Position Limits Monitoring',
      category: 'position-limits',
      publishDate: '2024-01-15',
      effectiveDate: '2024-01-15',
      complianceDeadline: '2024-01-15',
      summary: 'Enhanced monitoring capabilities for position limits and accountability levels across all exchanges.',
      impactLevel: 'medium',
      url: 'https://www.cftc.gov/IndustryOversight/MarketSurveillance/index.htm',
    },
    {
      id: 'CFTC-2024-SWAP-DATA',
      title: 'Swap Data Reporting Updates',
      category: 'reporting',
      publishDate: '2024-03-01',
      effectiveDate: '2024-06-01',
      complianceDeadline: '2024-06-01',
      summary: 'Updates to swap data reporting requirements for improved market transparency.',
      impactLevel: 'medium',
      url: 'https://www.cftc.gov/LawRegulation/DoddFrankAct/Rulemakings/index.htm',
    },
  ];

  let filtered = updates;

  if (category !== 'all') {
    filtered = updates.filter(u => u.category === category);
  }

  if (since) {
    const sinceDate = new Date(since);
    filtered = filtered.filter(u => new Date(u.publishDate) >= sinceDate);
  }

  return filtered.sort((a, b) => new Date(b.publishDate).getTime() - new Date(a.publishDate).getTime());
}
