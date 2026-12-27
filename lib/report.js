import { dealCost, dealProfit, isSold } from "./dealLog";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// "2026-12" for a date
export function monthKey(date) {
  return String(date ?? "").slice(0, 7);
}

export function monthLabel(key) {
  const [year, month] = key.split("-").map(Number);
  return `${MONTHS[month - 1]} ${year}`;
}

// Months with a purchase or sale, newest first
export function reportMonths(deals) {
  const keys = new Set();
  for (const deal of deals) {
    if (deal.boughtOn) keys.add(monthKey(deal.boughtOn));
    if (isSold(deal) && deal.soldOn) keys.add(monthKey(deal.soldOn));
  }
  return [...keys].filter((key) => /^\d{4}-\d{2}$/.test(key)).sort().reverse();
}

const round = (value) => Math.round(value * 100) / 100;

// One month's flipping: what sold, what it made, best and worst, and the
// hours put in
export function monthlyReport(deals, settings, key) {
  const sold = deals
    .filter((deal) => isSold(deal) && monthKey(deal.soldOn) === key)
    .map((deal) => ({ deal, profit: dealProfit(deal, settings), hours: Number(deal.hours) || 0 }));
  const bought = deals.filter((deal) => monthKey(deal.boughtOn) === key);
  const profit = round(sold.reduce((total, row) => total + row.profit, 0));
  const hours = round(sold.reduce((total, row) => total + row.hours, 0));
  const ranked = [...sold].sort((a, b) => b.profit - a.profit);
  return {
    key,
    label: monthLabel(key),
    sold: sold.length,
    bought: bought.length,
    spent: round(bought.reduce((total, deal) => total + dealCost(deal), 0)),
    revenue: round(sold.reduce((total, row) => total + Number(row.deal.soldFor), 0)),
    profit,
    hours,
    perHour: hours > 0 ? round(profit / hours) : null,
    best: ranked[0] ?? null,
    worst: ranked.length > 1 ? ranked[ranked.length - 1] : null,
    flips: ranked,
  };
}

// The report as plain text, for sharing
export function reportText(report) {
  const money = (value) => `£${Math.round(value)}`;
  const lines = [
    `Watch Hunter: ${report.label}`,
    `Sold ${report.sold}, bought ${report.bought}`,
    `Profit ${money(report.profit)} from ${money(report.revenue)} of sales`,
  ];
  if (report.hours > 0) lines.push(`${report.hours} hours, ${money(report.perHour)} an hour`);
  if (report.best) lines.push(`Best: ${report.best.deal.title} (${money(report.best.profit)})`);
  if (report.worst) lines.push(`Worst: ${report.worst.deal.title} (${money(report.worst.profit)})`);
  return lines.join("\n");
}
