import type { Response } from 'express';

interface CsvColumn<T> {
  header: string;
  accessor: keyof T | ((row: T) => string | number | boolean | null | undefined);
}

/**
 * Parse a CSV buffer into an array of objects.
 * Uses the first row as headers. Handles quoted fields with commas and newlines.
 */
export function parseCSV(buffer: Buffer): Record<string, string>[] {
  const content = buffer.toString('utf-8').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rows = parseCSVRows(content);

  if (rows.length < 2) {
    return [];
  }

  const headers = rows[0]!;
  const results: Record<string, string>[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i]!;
    const obj: Record<string, string> = {};

    for (let j = 0; j < headers.length; j++) {
      const header = headers[j]!.trim();
      obj[header] = (row[j] || '').trim();
    }

    // Skip completely empty rows
    const hasValues = Object.values(obj).some((v) => v !== '');
    if (hasValues) {
      results.push(obj);
    }
  }

  return results;
}

/**
 * Parse CSV content into a 2D array of strings, respecting quoted fields.
 */
function parseCSVRows(content: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const char = content[i]!;
    const nextChar = i + 1 < content.length ? content[i + 1] : null;

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        // Escaped quote
        currentField += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentField += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        currentRow.push(currentField);
        currentField = '';
      } else if (char === '\n') {
        currentRow.push(currentField);
        currentField = '';
        rows.push(currentRow);
        currentRow = [];
      } else {
        currentField += char;
      }
    }
  }

  // Push the last field and row
  if (currentField || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows;
}

/**
 * Generate a CSV string from a data array and column definitions.
 */
export function generateCSV<T>(data: T[], columns: CsvColumn<T>[]): string {
  const lines: string[] = [];

  // Header row
  lines.push(columns.map((col) => escapeCSVField(col.header)).join(','));

  // Data rows
  for (const row of data) {
    const fields = columns.map((col) => {
      let value: unknown;
      if (typeof col.accessor === 'function') {
        value = col.accessor(row);
      } else {
        value = row[col.accessor];
      }
      return escapeCSVField(String(value ?? ''));
    });
    lines.push(fields.join(','));
  }

  return lines.join('\n');
}

/**
 * Escape a CSV field value: wrap in quotes if it contains commas, quotes, or newlines.
 */
function escapeCSVField(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Set response headers for a CSV file download.
 */
export function setCSVResponseHeaders(
  res: Response,
  filename: string,
): void {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
}
