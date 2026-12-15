/**
 * Rapport d'activité trimestriel, annuel ou mensuel.
 */

import { api } from "./client";

export type PeriodicMoneyDelta = {
  absolute: number;
  percent: number | null;
};

export type PeriodicBasketDelta = {
  absolute: number;
  percent: number | null;
};

export type PeriodicKpis = {
  revenue: number;
  expenses: number;
  profit: number;
  salesCount: number;
  averageBasket: number;
  grossMargin: number | null;
};

export type PeriodicReport = {
  granularity: string;
  label: string;
  currency: string;
  periodStart: string;
  periodEnd: string;
  inProgress: boolean;
  comparisonMode: string;
  comparisonStart: string;
  comparisonEnd: string;
  retentionClamped: boolean;
  storeId: string | null;
  storeName: string | null;
  storeScope: { storeId: string; storeName: string }[];
  generatedAt: string;
  kpis: PeriodicKpis;
  comparison: {
    kpis: PeriodicKpis;
    revenue: PeriodicMoneyDelta;
    expenses: PeriodicMoneyDelta;
    profit: PeriodicMoneyDelta;
    salesCount: PeriodicMoneyDelta;
    averageBasket: PeriodicBasketDelta;
    grossMargin: PeriodicMoneyDelta | null;
  };
  months: {
    month: string;
    revenue: number;
    expenses: number;
    profit: number;
    salesCount: number;
  }[];
  days: {
    date: string;
    revenue: number;
    expenses: number;
    profit: number;
    salesCount: number;
  }[];
  quarters: {
    quarter: number;
    label: string;
    revenue: number;
    expenses: number;
    profit: number;
    salesCount: number;
  }[];
  payments: { method: string; amount: number; sharePercent: number }[];
  expensesByCategory: {
    categoryId: string;
    name: string;
    amount: number;
    sharePercent: number;
  }[];
  topProducts: {
    productId: string;
    productName: string;
    totalQuantity: number;
    totalRevenue: number;
  }[];
  topMarginProducts: {
    productId: string;
    productName: string;
    marginAmount: number;
  }[];
  stores: {
    storeId: string | null;
    storeName: string;
    revenue: number;
    salesCount: number;
    sharePercent: number;
    expenses: number;
    profit: number;
    expenseSharePercent: number;
  }[];
  revenueBasis: string;
  profitBasis: string;
  marginBasis: string;
};

export async function getActivityReport(params: {
  granularity: "year" | "quarter" | "month";
  year: number;
  quarter?: number;
  month?: number;
  storeId?: string;
}): Promise<PeriodicReport> {
  const search = new URLSearchParams();
  search.set("granularity", params.granularity);
  search.set("year", String(params.year));
  if (params.quarter != null) search.set("quarter", String(params.quarter));
  if (params.month != null) search.set("month", String(params.month));
  if (params.storeId) search.set("storeId", params.storeId);
  return api.get<PeriodicReport>(`/reports/activity?${search.toString()}`);
}
