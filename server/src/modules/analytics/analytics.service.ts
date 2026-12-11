import { TenantDatabaseResult } from '../../config/tenantDb';
import { LedgerTransactionType } from '../../models/tenantModels';
import { ensureTenantAccount } from '../billing/billing.service';

export type AnalyticsRange = '7d' | '30d' | '90d';

const RANGE_DAYS: Record<AnalyticsRange, number> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
};

const DAILY_SERIES_PAD_DAYS: Record<AnalyticsRange, number> = {
  '7d': 7,
  '30d': 14,
  '90d': 30,
};

export interface AnalyticsKpis {
  totalTransactions: number;
  grossVolumeUsd: number;
  totalFeesUsd: number;
  avgTransactionUsd: number;
  totalInflowsUsd: number;
  totalOutflowsUsd: number;
  netCashflowUsd: number;
  quotaUtilizationPercent: number;
}

export interface AnalyticsByTypeItem {
  type: LedgerTransactionType;
  count: number;
  totalAmountUsd: number;
  totalFeeUsd: number;
}

export interface AnalyticsDailySeriesItem {
  date: string;
  inflowUsd: number;
  outflowUsd: number;
  netUsd: number;
  txCount: number;
}

export interface AnalyticsCounterpartyItem {
  counterparty: string;
  count: number;
  totalVolumeUsd: number;
  lastTxAt: Date;
}

export interface TenantFinancialAnalyticsResult {
  hasLiveData: boolean;
  range: AnalyticsRange;
  startDate: string;
  endDate: string;
  databaseName: string;
  kpis: AnalyticsKpis;
  byType: AnalyticsByTypeItem[];
  dailySeries: AnalyticsDailySeriesItem[];
  topCounterparties: AnalyticsCounterpartyItem[];
  accountSnapshot: {
    tenantId: string;
    currency: string;
    settledBalanceUsd: number;
    pendingEscrowUsd: number;
    totalSettledVolumeUsd: number;
    transactionCount: number;
    monthlyQuotaUsd: number;
    quotaUtilizationPercent: number;
    updatedAt: Date;
  };
}

interface AggregationFacetResult {
  kpiTotals: Array<{
    totalTransactions: number;
    grossVolumeUsd: number;
    totalFeesUsd: number;
    avgTransactionUsd: number;
    totalInflowsUsd: number;
    totalOutflowsUsd: number;
  }>;
  byType: AnalyticsByTypeItem[];
  dailySeries: AnalyticsDailySeriesItem[];
  topCounterparties: AnalyticsCounterpartyItem[];
}

const roundUsd = (value?: number | null): number =>
  Math.round((typeof value === 'number' && Number.isFinite(value) ? value : 0) * 100) / 100;

const toSafeCount = (value?: number | null): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;

/**
 * Computes financial analytics for an isolated tenant database using a single-round-trip
 * MongoDB `$facet` aggregation pipeline paired with live account balance and quota data.
 */
export const getTenantFinancialAnalytics = async (
  tenantDb: TenantDatabaseResult,
  tenantId: string,
  range: AnalyticsRange = '30d'
): Promise<TenantFinancialAnalyticsResult> => {
  const days = RANGE_DAYS[range];
  const now = new Date();
  const startDate = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

  const [facetResults, account, profile] = await Promise.all([
    tenantDb.models.LedgerTransaction.aggregate<AggregationFacetResult>([
      {
        $match: {
          tenantId,
          createdAt: { $gte: startDate },
          status: { $in: ['SETTLED', 'PENDING_ESCROW'] },
        },
      },
      {
        $facet: {
          kpiTotals: [
            {
              $group: {
                _id: null,
                totalTransactions: { $sum: 1 },
                grossVolumeUsd: { $sum: '$amountUsd' },
                totalFeesUsd: { $sum: '$feeUsd' },
                avgTransactionUsd: { $avg: '$amountUsd' },
                totalInflowsUsd: {
                  $sum: {
                    $cond: [
                      { $in: ['$type', ['CREDIT', 'SETTLEMENT']] },
                      '$amountUsd',
                      0,
                    ],
                  },
                },
                totalOutflowsUsd: {
                  $sum: {
                    $cond: [
                      { $in: ['$type', ['CHARGE', 'ESCROW_HOLD']] },
                      '$amountUsd',
                      0,
                    ],
                  },
                },
              },
            },
            {
              $project: {
                _id: 0,
                totalTransactions: 1,
                grossVolumeUsd: 1,
                totalFeesUsd: 1,
                avgTransactionUsd: 1,
                totalInflowsUsd: 1,
                totalOutflowsUsd: 1,
              },
            },
          ],
          byType: [
            {
              $group: {
                _id: '$type',
                count: { $sum: 1 },
                totalAmountUsd: { $sum: '$amountUsd' },
                totalFeeUsd: { $sum: '$feeUsd' },
              },
            },
            {
              $project: {
                _id: 0,
                type: '$_id',
                count: 1,
                totalAmountUsd: { $round: ['$totalAmountUsd', 2] },
                totalFeeUsd: { $round: ['$totalFeeUsd', 2] },
              },
            },
            {
              $sort: { totalAmountUsd: -1 },
            },
          ],
          dailySeries: [
            {
              $group: {
                _id: {
                  $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
                },
                inflowUsd: {
                  $sum: {
                    $cond: [
                      { $in: ['$type', ['CREDIT', 'SETTLEMENT']] },
                      '$amountUsd',
                      0,
                    ],
                  },
                },
                outflowUsd: {
                  $sum: {
                    $cond: [
                      { $in: ['$type', ['CHARGE', 'ESCROW_HOLD']] },
                      '$amountUsd',
                      0,
                    ],
                  },
                },
                txCount: { $sum: 1 },
              },
            },
            {
              $project: {
                _id: 0,
                date: '$_id',
                inflowUsd: { $round: ['$inflowUsd', 2] },
                outflowUsd: { $round: ['$outflowUsd', 2] },
                netUsd: {
                  $round: [{ $subtract: ['$inflowUsd', '$outflowUsd'] }, 2],
                },
                txCount: 1,
              },
            },
            {
              $sort: { date: 1 },
            },
          ],
          topCounterparties: [
            {
              $group: {
                _id: '$counterparty',
                count: { $sum: 1 },
                totalVolumeUsd: { $sum: '$amountUsd' },
                lastTxAt: { $max: '$createdAt' },
              },
            },
            {
              $sort: { totalVolumeUsd: -1, lastTxAt: -1 },
            },
            {
              $limit: 5,
            },
            {
              $project: {
                _id: 0,
                counterparty: '$_id',
                count: 1,
                totalVolumeUsd: { $round: ['$totalVolumeUsd', 2] },
                lastTxAt: 1,
              },
            },
          ],
        },
      },
    ]),
    ensureTenantAccount(tenantDb.models, tenantId),
    tenantDb.models.TenantProfile.findOne({ tenantId }).lean(),
  ]);

  const facet = facetResults[0] || {
    kpiTotals: [],
    byType: [],
    dailySeries: [],
    topCounterparties: [],
  };

  const rawKpi = facet.kpiTotals[0];
  const totalTransactions = toSafeCount(rawKpi?.totalTransactions);
  const totalInflowsUsd = roundUsd(rawKpi?.totalInflowsUsd);
  const totalOutflowsUsd = roundUsd(rawKpi?.totalOutflowsUsd);
  const netCashflowUsd = roundUsd(totalInflowsUsd - totalOutflowsUsd);

  const rawQuota = profile?.monthlyQuotaUsd;
  const monthlyQuotaUsd =
    typeof rawQuota === 'number' && Number.isFinite(rawQuota)
      ? Math.max(0, roundUsd(rawQuota))
      : 250000;

  const quotaUtilizationPercent =
    Number.isFinite(monthlyQuotaUsd) && monthlyQuotaUsd > 0
      ? Math.min(100, Math.max(0, roundUsd((totalOutflowsUsd / monthlyQuotaUsd) * 100)))
      : 0;

  // Pad dailySeries across a continuous multi-day sequence ending on today's UTC date
  // so charts render smooth flowing curves even when transactions occur on a single day
  // or when an enclave has zero transactions.
  const padDays = DAILY_SERIES_PAD_DAYS[range];
  const dailyMap = new Map<string, AnalyticsDailySeriesItem>();
  for (let offset = padDays - 1; offset >= 0; offset--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - offset));
    const dateKey = d.toISOString().slice(0, 10);
    dailyMap.set(dateKey, {
      date: dateKey,
      inflowUsd: 0,
      outflowUsd: 0,
      netUsd: 0,
      txCount: 0,
    });
  }

  for (const row of facet.dailySeries) {
    if (!row?.date || typeof row.date !== 'string') continue;
    const inflowUsd = roundUsd(row.inflowUsd);
    const outflowUsd = roundUsd(row.outflowUsd);
    dailyMap.set(row.date, {
      date: row.date,
      inflowUsd,
      outflowUsd,
      netUsd: roundUsd(inflowUsd - outflowUsd),
      txCount: toSafeCount(row.txCount),
    });
  }

  const paddedDailySeries = Array.from(dailyMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  const normalizedByType: AnalyticsByTypeItem[] = facet.byType.map((item) => ({
    type: item.type,
    count: toSafeCount(item.count),
    totalAmountUsd: roundUsd(item.totalAmountUsd),
    totalFeeUsd: roundUsd(item.totalFeeUsd),
  }));

  const normalizedTopCounterparties: AnalyticsCounterpartyItem[] = facet.topCounterparties.map(
    (cp) => ({
      counterparty: cp.counterparty,
      count: toSafeCount(cp.count),
      totalVolumeUsd: roundUsd(cp.totalVolumeUsd),
      lastTxAt: cp.lastTxAt,
    })
  );

  return {
    hasLiveData: totalTransactions > 0,
    range,
    startDate: startDate.toISOString(),
    endDate: now.toISOString(),
    databaseName: tenantDb.dbName,
    kpis: {
      totalTransactions,
      grossVolumeUsd: roundUsd(rawKpi?.grossVolumeUsd),
      totalFeesUsd: roundUsd(rawKpi?.totalFeesUsd),
      avgTransactionUsd: roundUsd(rawKpi?.avgTransactionUsd),
      totalInflowsUsd,
      totalOutflowsUsd,
      netCashflowUsd,
      quotaUtilizationPercent,
    },
    byType: normalizedByType,
    dailySeries: paddedDailySeries,
    topCounterparties: normalizedTopCounterparties,
    accountSnapshot: {
      tenantId,
      currency: account.currency,
      settledBalanceUsd: roundUsd(account.settledBalanceUsd),
      pendingEscrowUsd: roundUsd(account.pendingEscrowUsd),
      totalSettledVolumeUsd: roundUsd(account.totalSettledVolumeUsd),
      transactionCount: toSafeCount(account.transactionCount),
      monthlyQuotaUsd,
      quotaUtilizationPercent,
      updatedAt: account.updatedAt,
    },
  };
};
