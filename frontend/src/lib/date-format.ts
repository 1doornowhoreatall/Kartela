/**
 * Date formatting utilities for Albanian locale (DD.MM.YYYY).
 * API payloads remain ISO strings; these are for display only.
 */

/** Format a date to DD.MM.YYYY (Albanian standard) */
export function formatDate(dateInput: string | Date): string {
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '-';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return day + '.' + month + '.' + year;
}

/** Format a date to DD.MM.YYYY HH:mm */
export function formatDateTime(dateInput: string | Date): string {
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '-';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return day + '.' + month + '.' + year + ' ' + hours + ':' + minutes;
}

/** Format time only as HH:mm using Albanian locale */
export function formatTime(dateInput: string | Date): string {
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleTimeString('sq-AL', { hour: '2-digit', minute: '2-digit' });
}

/** Format a date for HTML date input (yyyy-MM-dd) */
export function toInputDate(dateInput: string | Date): string {
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return year + '-' + month + '-' + day;
}

/** Format currency in Albanian Lek */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('sq-AL', {
    style: 'decimal',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount) + ' Lek';
}
