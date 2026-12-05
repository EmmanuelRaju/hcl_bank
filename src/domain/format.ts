import type { Transaction } from "./types";

const monthNumbers: Record<string, string> = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  may: "05",
  jun: "06",
  jul: "07",
  aug: "08",
  sep: "09",
  oct: "10",
  nov: "11",
  dec: "12",
};

const dateToIso = (value: string): string | null => {
  // en-GB formats September as "Sept", so accept full or longer month names and match on the first three letters.
  const parts = value
    .trim()
    .match(/^(\d{1,2})\s+([A-Za-z]{3,9})\.?\s+(\d{4})$/);
  if (!parts) return null;
  const [, dayText, monthText, yearText] = parts;
  const month = monthNumbers[monthText.slice(0, 3).toLowerCase()];
  if (!month) return null;
  const day = Number(dayText);
  const year = Number(yearText);
  const parsed = new Date(Date.UTC(year, Number(month) - 1, day));
  if (parsed.getUTCFullYear() !== year || parsed.getUTCDate() !== day)
    return null;
  return `${yearText}-${month}-${dayText.padStart(2, "0")}`;
};

export const formatMoney = (value: number): string =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    value,
  );

export const formatSignedInAt = (timestamp: number): string =>
  `${new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(timestamp))} IST`;

export const getTimeBasedGreeting = (timestamp: number): string => {
  const indiaHour = Number(
    new Intl.DateTimeFormat("en-IN", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: "Asia/Kolkata",
    }).format(new Date(timestamp)),
  );

  if (indiaHour < 12) return "Good morning";
  if (indiaHour < 17) return "Good afternoon";
  return "Good evening";
};

export type TransactionFilters = {
  query: string;
  type: string;
  fromDate: string;
  toDate: string;
};

export const filterTransactions = (
  transactions: Transaction[],
  filters: TransactionFilters,
): Transaction[] => {
  const query = filters.query.trim().toLowerCase();
  // Tolerate a reversed range instead of silently returning nothing.
  const [fromDate, toDate] =
    filters.fromDate && filters.toDate && filters.fromDate > filters.toDate
      ? [filters.toDate, filters.fromDate]
      : [filters.fromDate, filters.toDate];
  return transactions.filter((transaction) => {
    const matchesQuery =
      `${transaction.remarks} ${transaction.reference} ${transaction.date}`
        .toLowerCase()
        .includes(query);
    const matchesType =
      filters.type === "All (CR / DR)" || transaction.type === filters.type;
    const isoDate = dateToIso(transaction.date);
    const matchesDate =
      isoDate !== null &&
      (!fromDate || isoDate >= fromDate) &&
      (!toDate || isoDate <= toDate);
    return matchesQuery && matchesType && matchesDate;
  });
};
