/**
 * Type definitions for CFTC Compliance Agent
 */

export type CFTCReportType = 'regulation-4.7' | 'large-trader' | 'position-limits' | 'swap-data';

export interface PositionLimitAlert {
  accountId: string;
  contractType: string;
  limitType: 'federal' | 'exchange' | 'accountability';
  limit: number;
  currentPosition: number;
  exceeded: boolean;
  severity: 'warning' | 'critical' | 'info';
  message: string;
  actionRequired?: string;
}

export interface LargeTraderStatus {
  isLargeTrader: boolean;
  exceedingContracts: string[];
  reportingRequired: boolean;
  thresholds: {
    contractType: string;
    threshold: number;
    currentPosition: number;
  }[];
}

export interface QEPValidation {
  isQEP: boolean;
  qualificationMethod: 'portfolio-requirement' | 'entity-qualification' | 'none';
  meetsPortfolioRequirement: boolean;
  notes: string[];
}

export interface Regulation47Compliance {
  isCompliant: boolean;
  issues: string[];
  recommendations: string[];
  grandfatheredInvestors: {
    investorId: string;
    investmentDate: string;
    meetsOldThreshold: boolean;
    meetsNewThreshold: boolean;
    canContinue: boolean;
    canAddFunds: boolean;
  }[];
}

export interface RegulatoryUpdate {
  id: string;
  title: string;
  category: 'position-limits' | 'reporting' | 'registration' | 'other';
  publishDate: string;
  effectiveDate: string;
  complianceDeadline: string;
  summary: string;
  impactLevel: 'high' | 'medium' | 'low';
  url: string;
}

export interface PositionData {
  accountId: string;
  longPosition: number;
  shortPosition: number;
  tradingMonth: string;
}

export interface PoolData {
  poolName: string;
  poolId: string;
  reportingPeriod: {
    startDate: string;
    endDate: string;
  };
  positions: {
    contractType: string;
    longPosition: number;
    shortPosition: number;
    notionalValue: number;
  }[];
  investors?: {
    investorId: string;
    investmentAmount: number;
    qepStatus: boolean;
  }[];
}

export interface CFTCReport {
  reportType: CFTCReportType;
  sections: {
    [key: string]: unknown;
  };
  metadata: {
    generatedAt: string;
    reportingPeriod: string;
    version: string;
  };
}
