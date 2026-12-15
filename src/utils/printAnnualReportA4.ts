/**
 * Impression PDF du rapport annuel : synthèse, ou détail mois par mois.
 */

import type { PeriodicReport } from "@/api/periodicReport";
import { REPORT_PAYMENT_LABELS } from "@/utils/reportExport";
import { REPORT_PRINT_STYLES } from "@/utils/printReportA4";
import { sanitizeExternalImageUrl } from "@/utils/sanitizeImageUrl";

export type AnnualReportVariant = "total" | "monthly";

export type AnnualReportBusiness = {
  name: string;
  address?: string;
  phone?: string;
  logoUrl?: string;
};

export type AnnualReportCopy = {
  docTitleTotal: string;
  docTitleMonthly: string;
  periodLabel: string;
  generatedLabel: string;
  storeLabel: string;
  allStoresLabel: string;
  yearInProgress: string;
  retentionNote: string;
  sectionKpis: string;
  sectionPayments: string;
  sectionCategories: string;
  sectionTopProducts: string;
  sectionMargin: string;
  sectionStores: string;
  kpiRevenue: string;
  kpiExpenses: string;
  kpiProfit: string;
  kpiTransactions: string;
  kpiBasket: string;
  kpiGrossMargin: string;
  trendVsFullYear: string;
  trendVsSameElapsed: string;
  colMethod: string;
  colAmount: string;
  colPct: string;
  colCategory: string;
  colProduct: string;
  colQuantity: string;
  colRevenue: string;
  colMargin: string;
  colStore: string;
  colMonth: string;
  yearTotal: string;
  footerDisclaimer: string;
  thankYou: string;
};

const MONTH_LABELS = [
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

const ANNUAL_PRINT_STYLES = `
  .kpi-strip {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
  }
  .kpi-strip .kpi-value { font-size: 14px; }
  .a4-table.dense { font-size: 10px; }
  .a4-table.dense th, .a4-table.dense td { padding: 5px 6px; }
  .a4-table tbody tr.subtotal td {
    background: #e8eef5;
    font-weight: 700;
  }
  .a4-table tbody tr.year-total td {
    background: #0f3460;
    color: #fff;
    font-weight: 700;
  }
  @media print {
    .a4-table thead { display: table-header-group; }
  }
`;

function formatMoney(n: number): string {
  return `${Math.round(n).toLocaleString("fr-FR")} F`;
}

function formatBasket(n: number): string {
  return `${n.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} F`;
}

function formatCount(n: number): string {
  return Math.round(n).toLocaleString("fr-FR");
}

function formatShare(n: number): string {
  return `${n.toLocaleString("fr-FR", { maximumFractionDigits: 1 })}%`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function averageBasket(revenue: number, salesCount: number): number {
  if (salesCount <= 0) return 0;
  return Math.round((revenue * 100) / salesCount) / 100;
}

function monthLabel(monthKey: string): string {
  const month = Number(monthKey.slice(5, 7));
  return MONTH_LABELS[month - 1] ?? monthKey;
}

function paymentLabel(method: string): string {
  return REPORT_PAYMENT_LABELS[method] || method || "—";
}

function resolveImageUrlForPrint(url: string): string {
  const resolved = sanitizeExternalImageUrl(url);
  if (resolved) return resolved;
  if (typeof window === "undefined") return url;
  try {
    return new URL(url.trim(), window.location.href).href;
  } catch {
    return url;
  }
}

function formatTrend(pct: number | null | undefined, vsLabel: string): string {
  if (pct == null) return "";
  const sign = pct > 0 ? "+" : "";
  const formatted = pct.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
  return `<span class="trend ${pct >= 0 ? "trend-up" : "trend-down"}">${sign}${formatted}% ${escapeHtml(vsLabel)}</span>`;
}

function emptyLine(): string {
  return `<p class="a4-meta-line">—</p>`;
}

function table(headers: { label: string; num?: boolean }[], rows: string): string {
  return `<table class="a4-table">
    <thead><tr>${headers
      .map((h) => `<th${h.num ? ' class="num"' : ""}>${escapeHtml(h.label)}</th>`)
      .join("")}</tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

function numCell(text: string): string {
  return `<td class="num">${escapeHtml(text)}</td>`;
}

function textCell(text: string): string {
  return `<td>${escapeHtml(text)}</td>`;
}

type MonthPoint = PeriodicReport["months"][number];
type QuarterPoint = PeriodicReport["quarters"][number];

function quarterPoint(report: PeriodicReport, quarter: number, months: MonthPoint[]): QuarterPoint {
  const found = report.quarters.find((q) => q.quarter === quarter);
  if (found) return found;
  const revenue = months.reduce((sum, m) => sum + m.revenue, 0);
  const expenses = months.reduce((sum, m) => sum + m.expenses, 0);
  const salesCount = months.reduce((sum, m) => sum + m.salesCount, 0);
  return {
    quarter,
    label: `T${quarter}`,
    revenue,
    expenses,
    profit: revenue - expenses,
    salesCount,
  };
}

function monthRows(report: PeriodicReport): string {
  const sorted = [...report.months].sort((a, b) => a.month.localeCompare(b.month));
  const html: string[] = [];
  let bucket: MonthPoint[] = [];

  const pushQuarter = (quarter: number, months: MonthPoint[]) => {
    const point = quarterPoint(report, quarter, months);
    html.push(`<tr class="subtotal">
      ${textCell(point.label)}
      ${numCell(formatMoney(point.revenue))}
      ${numCell(formatMoney(point.expenses))}
      ${numCell(formatMoney(point.profit))}
      ${numCell(formatCount(point.salesCount))}
      ${numCell(formatBasket(averageBasket(point.revenue, point.salesCount)))}
    </tr>`);
  };

  for (const month of sorted) {
    bucket.push(month);
    html.push(`<tr class="month-row">
      ${textCell(monthLabel(month.month))}
      ${numCell(formatMoney(month.revenue))}
      ${numCell(formatMoney(month.expenses))}
      ${numCell(formatMoney(month.profit))}
      ${numCell(formatCount(month.salesCount))}
      ${numCell(formatBasket(averageBasket(month.revenue, month.salesCount)))}
    </tr>`);
    const monthNum = Number(month.month.slice(5, 7));
    if (monthNum % 3 === 0) {
      pushQuarter(monthNum / 3, bucket);
      bucket = [];
    }
  }
  if (bucket.length > 0) {
    const last = Number(bucket[bucket.length - 1].month.slice(5, 7));
    pushQuarter(Math.ceil(last / 3), bucket);
  }
  return html.join("");
}

function documentShell(title: string, body: string): string {
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(title)}</title>
  <style>${REPORT_PRINT_STYLES}${ANNUAL_PRINT_STYLES}</style>
</head>
<body>
  ${body}
  <script>
    (function() {
      var printed = false;
      function doPrint() {
        if (printed) return;
        printed = true;
        window.print();
        window.onafterprint = function() { window.close(); };
      }
      function afterImages() {
        var imgs = document.images, n = imgs.length, done = 0;
        if (n === 0) { setTimeout(doPrint, 120); return; }
        function tick() {
          if (++done >= n) setTimeout(doPrint, 80);
        }
        for (var i = 0; i < n; i++) {
          if (imgs[i].complete) tick();
          else { imgs[i].onload = tick; imgs[i].onerror = tick; }
        }
        setTimeout(function() { if (done < n) doPrint(); }, 2500);
      }
      if (document.readyState === 'complete') afterImages();
      else window.onload = afterImages;
    })();
  </script>
</body>
</html>`;
}

function pageHeader(
  report: PeriodicReport,
  copy: AnnualReportCopy,
  business: AnnualReportBusiness,
  docTitle: string
): string {
  const generated = new Date(report.generatedAt).toLocaleString("fr-FR", {
    dateStyle: "long",
    timeStyle: "short",
  });
  const logoSrc = business.logoUrl ? resolveImageUrlForPrint(business.logoUrl) : "";
  const logoHtml =
    logoSrc.length > 0
      ? `<div class="a4-logo-wrap"><img src="${escapeHtml(logoSrc)}" alt="" class="a4-logo-img" /></div>`
      : "";
  const storeName = report.storeName?.trim() ? report.storeName : copy.allStoresLabel;
  const notes = [
    report.inProgress ? copy.yearInProgress : "",
    report.retentionClamped ? copy.retentionNote : "",
  ].filter((note) => note.length > 0);

  return `<div class="a4-page">
    <div class="a4-topbar" aria-hidden="true"></div>
    <header class="a4-header">
      <div class="a4-brand">
        <span class="a4-doc-badge">${escapeHtml(docTitle)}</span>
        ${logoHtml}
      </div>
      <div class="a4-meta-block">
        <strong>${escapeHtml(copy.periodLabel)}</strong>
        ${escapeHtml(report.label)}<br/>
        ${escapeHtml(copy.storeLabel)} ${escapeHtml(storeName)}<br/>
        ${escapeHtml(copy.generatedLabel)} ${escapeHtml(generated)}
      </div>
    </header>
    <h1 class="a4-shop-name">${escapeHtml(business.name)}</h1>
    ${business.address ? `<p class="a4-meta-line">${escapeHtml(business.address)}</p>` : ""}
    ${business.phone ? `<p class="a4-meta-line">${escapeHtml(business.phone)}</p>` : ""}
    ${notes.map((note) => `<p class="a4-note">${escapeHtml(note)}</p>`).join("")}`;
}

function pageFooter(copy: AnnualReportCopy): string {
  return `<footer class="a4-footer">
      <p>${escapeHtml(copy.footerDisclaimer)}</p>
      <p>${escapeHtml(copy.thankYou)}</p>
    </footer>
  </div>`;
}

function trendLabel(report: PeriodicReport, copy: AnnualReportCopy): string {
  return report.comparisonMode === "SAME_ELAPSED" ? copy.trendVsSameElapsed : copy.trendVsFullYear;
}

function kpiCard(label: string, value: string, trend: string): string {
  return `<div class="kpi-card">
    <div class="kpi-label">${escapeHtml(label)}</div>
    <div class="kpi-value">${escapeHtml(value)}</div>
    ${trend}
  </div>`;
}

function buildTotalBody(
  report: PeriodicReport,
  copy: AnnualReportCopy,
  business: AnnualReportBusiness
): string {
  const vs = trendLabel(report, copy);
  const { kpis, comparison } = report;
  const cards = [
    kpiCard(
      copy.kpiRevenue,
      formatMoney(kpis.revenue),
      formatTrend(comparison.revenue.percent, vs)
    ),
    kpiCard(
      copy.kpiExpenses,
      formatMoney(kpis.expenses),
      formatTrend(comparison.expenses.percent, vs)
    ),
    kpiCard(copy.kpiProfit, formatMoney(kpis.profit), formatTrend(comparison.profit.percent, vs)),
    kpiCard(
      copy.kpiTransactions,
      formatCount(kpis.salesCount),
      formatTrend(comparison.salesCount.percent, vs)
    ),
    kpiCard(
      copy.kpiBasket,
      formatBasket(kpis.averageBasket),
      formatTrend(comparison.averageBasket.percent, vs)
    ),
  ];
  if (kpis.grossMargin != null) {
    cards.push(
      kpiCard(
        copy.kpiGrossMargin,
        formatMoney(kpis.grossMargin),
        formatTrend(comparison.grossMargin?.percent, vs)
      )
    );
  }

  const payments =
    report.payments.length > 0
      ? table(
          [
            { label: copy.colMethod },
            { label: copy.colAmount, num: true },
            { label: copy.colPct, num: true },
          ],
          report.payments
            .map(
              (p) => `<tr>
              ${textCell(paymentLabel(p.method))}
              ${numCell(formatMoney(p.amount))}
              ${numCell(formatShare(p.sharePercent))}
            </tr>`
            )
            .join("")
        )
      : emptyLine();

  const categories =
    report.expensesByCategory.length > 0
      ? table(
          [
            { label: copy.colCategory },
            { label: copy.colAmount, num: true },
            { label: copy.colPct, num: true },
          ],
          report.expensesByCategory
            .map(
              (c) => `<tr>
              ${textCell(c.name)}
              ${numCell(formatMoney(c.amount))}
              ${numCell(formatShare(c.sharePercent))}
            </tr>`
            )
            .join("")
        )
      : emptyLine();

  const products =
    report.topProducts.length > 0
      ? table(
          [
            { label: copy.colProduct },
            { label: copy.colQuantity, num: true },
            { label: copy.colRevenue, num: true },
          ],
          report.topProducts
            .map(
              (p) => `<tr>
              ${textCell(p.productName)}
              ${numCell(formatCount(p.totalQuantity))}
              ${numCell(formatMoney(p.totalRevenue))}
            </tr>`
            )
            .join("")
        )
      : emptyLine();

  const margin =
    kpis.grossMargin == null
      ? ""
      : `<h2 class="a4-section-title">${escapeHtml(copy.sectionMargin)}</h2>
        <p class="a4-meta-line" style="margin-bottom:8px;font-weight:600;">${escapeHtml(formatMoney(kpis.grossMargin))}</p>
        ${
          report.topMarginProducts.length
            ? table(
                [{ label: copy.colProduct }, { label: copy.colMargin, num: true }],
                report.topMarginProducts
                  .map(
                    (p) =>
                      `<tr>${textCell(p.productName)}${numCell(formatMoney(p.marginAmount))}</tr>`
                  )
                  .join("")
              )
            : ""
        }`;

  const stores =
    report.stores.length > 1
      ? `<h2 class="a4-section-title">${escapeHtml(copy.sectionStores)}</h2>
        ${table(
          [
            { label: copy.colStore },
            { label: copy.kpiRevenue, num: true },
            { label: copy.kpiExpenses, num: true },
            { label: copy.kpiProfit, num: true },
            { label: copy.colPct, num: true },
          ],
          report.stores
            .map(
              (s) => `<tr>
              ${textCell(s.storeName)}
              ${numCell(formatMoney(s.revenue))}
              ${numCell(formatMoney(s.expenses))}
              ${numCell(formatMoney(s.profit))}
              ${numCell(formatShare(s.sharePercent))}
            </tr>`
            )
            .join("")
        )}`
      : "";

  return `${pageHeader(report, copy, business, copy.docTitleTotal)}
    <h2 class="a4-section-title">${escapeHtml(copy.sectionKpis)}</h2>
    <div class="kpi-grid">${cards.join("")}</div>
    <h2 class="a4-section-title">${escapeHtml(copy.sectionPayments)}</h2>
    ${payments}
    <h2 class="a4-section-title">${escapeHtml(copy.sectionCategories)}</h2>
    ${categories}
    <h2 class="a4-section-title">${escapeHtml(copy.sectionTopProducts)}</h2>
    ${products}
    ${margin}
    ${stores}
    ${pageFooter(copy)}`;
}

function buildMonthlyBody(
  report: PeriodicReport,
  copy: AnnualReportCopy,
  business: AnnualReportBusiness
): string {
  const { kpis } = report;
  const strip = [
    kpiCard(copy.kpiRevenue, formatMoney(kpis.revenue), ""),
    kpiCard(copy.kpiExpenses, formatMoney(kpis.expenses), ""),
    kpiCard(copy.kpiProfit, formatMoney(kpis.profit), ""),
    kpiCard(copy.kpiTransactions, formatCount(kpis.salesCount), ""),
  ].join("");

  const rows = `${monthRows(report)}<tr class="year-total">
    ${textCell(copy.yearTotal)}
    ${numCell(formatMoney(kpis.revenue))}
    ${numCell(formatMoney(kpis.expenses))}
    ${numCell(formatMoney(kpis.profit))}
    ${numCell(formatCount(kpis.salesCount))}
    ${numCell(formatBasket(kpis.averageBasket))}
  </tr>`;

  return `${pageHeader(report, copy, business, copy.docTitleMonthly)}
    <div class="kpi-strip">${strip}</div>
    <h2 class="a4-section-title">${escapeHtml(copy.docTitleMonthly)}</h2>
    <table class="a4-table dense">
      <thead><tr>
        <th>${escapeHtml(copy.colMonth)}</th>
        <th class="num">${escapeHtml(copy.kpiRevenue)}</th>
        <th class="num">${escapeHtml(copy.kpiExpenses)}</th>
        <th class="num">${escapeHtml(copy.kpiProfit)}</th>
        <th class="num">${escapeHtml(copy.kpiTransactions)}</th>
        <th class="num">${escapeHtml(copy.kpiBasket)}</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>
    ${pageFooter(copy)}`;
}

export function buildAnnualReportHtml(
  report: PeriodicReport,
  variant: AnnualReportVariant,
  copy: AnnualReportCopy,
  business: AnnualReportBusiness
): string {
  const title = variant === "total" ? copy.docTitleTotal : copy.docTitleMonthly;
  const body =
    variant === "total"
      ? buildTotalBody(report, copy, business)
      : buildMonthlyBody(report, copy, business);
  return documentShell(`${title} — ${business.name}`, body);
}

export function printAnnualReportA4(
  report: PeriodicReport,
  variant: AnnualReportVariant,
  copy: AnnualReportCopy,
  business: AnnualReportBusiness
): void {
  const html = buildAnnualReportHtml(report, variant, copy, business);
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const printWindow = window.open(url, "_blank", "noopener,noreferrer");
  if (!printWindow) {
    URL.revokeObjectURL(url);
    throw new Error("PRINT_WINDOW_BLOCKED");
  }
  printWindow.focus();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
