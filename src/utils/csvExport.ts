import { TransactionRecord } from '../types/pos';
import { formatISTDateTime } from './formatters';

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTransactionsToCsv(transactions: TransactionRecord[], filenamePrefix = 'shop-transactions'): void {
  const headers = [
    'Transaction ID',
    'Date & Time (IST)',
    'Categories',
    'Itemized Details',
    'Payment Summary',
    'Online Total (INR)',
    'Offline Cash Total (INR)',
    'Grand Total (INR)',
    'Customer Given (INR)',
    'Amount Returned (INR)',
    'Total Profit (INR)',
  ];

  const rows = transactions.map((tx) => {
    const categories = Array.from(new Set(tx.items.map((i) => i.category))).join(' | ');
    const itemSummary = tx.items
      .map((i) => `${i.category}: ${i.detailsLabel} [₹${i.amount}, ${i.paymentMode}, Profit ₹${i.profit}]`)
      .join(' ; ');

    return [
      tx.id,
      formatISTDateTime(tx.createdAt),
      categories,
      itemSummary,
      tx.paymentSummary,
      tx.onlineTotal.toFixed(2),
      tx.offlineTotal.toFixed(2),
      tx.totalAmount.toFixed(2),
      tx.customerGiven.toFixed(2),
      tx.amountReturned.toFixed(2),
      tx.totalProfit.toFixed(2),
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  // UTF-8 BOM ensures Excel opens ₹ symbols cleanly without encoding corruption
  const csvContent = '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `${filenamePrefix}-${dateStamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
