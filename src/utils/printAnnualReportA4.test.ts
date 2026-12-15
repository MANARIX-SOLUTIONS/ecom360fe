import { describe, expect, it } from "vitest";
import type { PeriodicReport } from "@/api/periodicReport";
import { buildAnnualReportHtml, type AnnualReportCopy } from "./printAnnualReportA4";

const copy: AnnualReportCopy = {
  docTitleTotal: "Rapport annuel — synthèse",
  docTitleMonthly: "Rapport annuel — détail par mois",
  periodLabel: "Période",
  generatedLabel: "Généré le",
  storeLabel: "Boutique",
  allStoresLabel: "Toutes les boutiques",
  yearInProgress: "Année en cours",
  retentionNote: "Historique limité",
  sectionKpis: "Indicateurs clés",
  sectionPayments: "Synthèse des paiements",
  sectionCategories: "Dépenses par catégorie",
  sectionTopProducts: "Produits les plus vendus",
  sectionMargin: "Marge brute",
  sectionStores: "Répartition par boutique",
  kpiRevenue: "Ventes",
  kpiExpenses: "Dépenses",
  kpiProfit: "Résultat net",
  kpiTransactions: "Transactions",
  kpiBasket: "Panier moyen",
  kpiGrossMargin: "Marge brute",
  trendVsFullYear: "vs année précédente",
  trendVsSameElapsed: "vs même période l’an dernier",
  colMethod: "Mode",
  colAmount: "Montant",
  colPct: "Part",
  colCategory: "Catégorie",
  colProduct: "Produit",
  colQuantity: "Quantité",
  colRevenue: "CA",
  colMargin: "Marge estimée",
  colStore: "Boutique",
  colMonth: "Mois",
  yearTotal: "Total année",
  footerDisclaimer: "Résumé d’activité",
  thankYou: "Merci",
};

const business = { name: "Boutique Test", address: "Dakar", phone: "77 000 00 00" };

function months(): PeriodicReport["months"] {
  return Array.from({ length: 12 }, (_, index) => {
    const month = String(index + 1).padStart(2, "0");
    const revenue = index === 0 ? 100000 : 0;
    const expenses = index === 0 ? 20000 : 0;
    const salesCount = index === 0 ? 4 : 0;
    return {
      month: `2025-${month}`,
      revenue,
      expenses,
      profit: revenue - expenses,
      salesCount,
    };
  });
}

function quarters(): PeriodicReport["quarters"] {
  return [1, 2, 3, 4].map((quarter) => ({
    quarter,
    label: `T${quarter}`,
    revenue: quarter === 1 ? 100000 : 0,
    expenses: quarter === 1 ? 20000 : 0,
    profit: quarter === 1 ? 80000 : 0,
    salesCount: quarter === 1 ? 4 : 0,
  }));
}

function report(overrides: Partial<PeriodicReport> = {}): PeriodicReport {
  return {
    granularity: "year",
    label: "2025",
    currency: "XOF",
    periodStart: "2025-01-01",
    periodEnd: "2025-12-31",
    inProgress: false,
    comparisonMode: "FULL",
    comparisonStart: "2024-01-01",
    comparisonEnd: "2024-12-31",
    retentionClamped: false,
    storeId: null,
    storeName: null,
    storeScope: [],
    generatedAt: "2026-01-15T10:00:00.000Z",
    kpis: {
      revenue: 100000,
      expenses: 20000,
      profit: 80000,
      salesCount: 4,
      averageBasket: 25000,
      grossMargin: 30000,
    },
    comparison: {
      kpis: {
        revenue: 80000,
        expenses: 10000,
        profit: 70000,
        salesCount: 2,
        averageBasket: 40000,
        grossMargin: 20000,
      },
      revenue: { absolute: 20000, percent: 25 },
      expenses: { absolute: 10000, percent: 100 },
      profit: { absolute: 10000, percent: 14.29 },
      salesCount: { absolute: 2, percent: 100 },
      averageBasket: { absolute: -15000, percent: -37.5 },
      grossMargin: { absolute: 10000, percent: 50 },
    },
    months: months(),
    days: [],
    quarters: quarters(),
    payments: [{ method: "cash", amount: 100000, sharePercent: 100 }],
    expensesByCategory: [{ categoryId: "c1", name: "Loyer", amount: 20000, sharePercent: 100 }],
    topProducts: [{ productId: "p1", productName: "Riz", totalQuantity: 10, totalRevenue: 100000 }],
    topMarginProducts: [{ productId: "p1", productName: "Riz", marginAmount: 30000 }],
    stores: [
      {
        storeId: "s1",
        storeName: "Plateau",
        revenue: 60000,
        salesCount: 2,
        sharePercent: 60,
        expenses: 10000,
        profit: 50000,
        expenseSharePercent: 50,
      },
      {
        storeId: "s2",
        storeName: "Almadies",
        revenue: 40000,
        salesCount: 2,
        sharePercent: 40,
        expenses: 10000,
        profit: 30000,
        expenseSharePercent: 50,
      },
    ],
    revenueBasis: "COMPLETED_SALES_TTC",
    profitBasis: "REVENUE_MINUS_EXPENSES",
    marginBasis: "ESTIMATED_CURRENT_COST",
    ...overrides,
  };
}

describe("buildAnnualReportHtml", () => {
  it("builds a year summary without a ticket list", () => {
    const html = buildAnnualReportHtml(report(), "total", copy, business);

    expect(html).toContain("Rapport annuel — synthèse");
    expect(html).toContain("Dépenses par catégorie");
    expect(html).toContain("Loyer");
    expect(html).toContain("Répartition par boutique");
    expect(html).toContain("Plateau");
    expect(html).toContain("vs année précédente");
    expect(html).not.toContain("month-row");
    expect(html).not.toContain("Total année");
    expect(html).not.toContain("N° ticket");
  });

  it("labels an in-progress year against the same elapsed period", () => {
    const html = buildAnnualReportHtml(
      report({ inProgress: true, comparisonMode: "SAME_ELAPSED", retentionClamped: true }),
      "total",
      copy,
      business
    );

    expect(html).toContain("Année en cours");
    expect(html).toContain("Historique limité");
    expect(html).toContain("vs même période l’an dernier");
  });

  it("builds twelve months, four quarter subtotals and a year total", () => {
    const html = buildAnnualReportHtml(report(), "monthly", copy, business);
    const monthNames = [
      "Janvier",
      "Février",
      "Mars",
      "Avril",
      "Mai",
      "Juin",
      "Juillet",
      "Août",
      "Septembre",
      "Octobre",
      "Novembre",
      "Décembre",
    ];

    expect(html.match(/class="month-row"/g)).toHaveLength(12);
    for (const name of monthNames) {
      expect(html).toContain(name);
    }
    expect(html.match(/class="subtotal"/g)).toHaveLength(4);
    expect(html).toContain("T1");
    expect(html).toContain("T2");
    expect(html).toContain("T3");
    expect(html).toContain("T4");
    expect(html).toContain("Total année");
    expect(html).not.toContain("Dépenses par catégorie");
    expect(html).not.toContain("N° ticket");
  });

  it("omits the store split when a single shop is in scope", () => {
    const html = buildAnnualReportHtml(
      report({
        storeName: "Plateau",
        stores: [],
        kpis: { ...report().kpis, grossMargin: null },
      }),
      "total",
      copy,
      business
    );

    expect(html).toContain("Boutique Plateau");
    expect(html).not.toContain("Répartition par boutique");
    expect(html).not.toContain("Marge estimée");
  });
});
