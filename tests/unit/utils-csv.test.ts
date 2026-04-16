import { describe, it, expect } from 'vitest';
import { parseCSV, generateCSV } from '../../src/utils/csv.js';

describe('parseCSV', () => {
  it('parses a simple CSV with header row', () => {
    const buf = Buffer.from('name,age\nAlice,30\nBob,25\n', 'utf-8');
    const rows = parseCSV(buf);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({ name: 'Alice', age: '30' });
    expect(rows[1]).toEqual({ name: 'Bob', age: '25' });
  });

  it('handles quoted fields containing commas', () => {
    const buf = Buffer.from('name,role\n"Smith, John","CEO"\n', 'utf-8');
    const rows = parseCSV(buf);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toEqual({ name: 'Smith, John', role: 'CEO' });
  });

  it('handles escaped double quotes inside quoted fields', () => {
    const buf = Buffer.from('quote\n"She said ""hi"" to me"\n', 'utf-8');
    const rows = parseCSV(buf);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.quote).toBe('She said "hi" to me');
  });

  it('handles CRLF line endings', () => {
    const buf = Buffer.from('a,b\r\n1,2\r\n3,4\r\n', 'utf-8');
    const rows = parseCSV(buf);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({ a: '1', b: '2' });
    expect(rows[1]).toEqual({ a: '3', b: '4' });
  });

  it('skips entirely empty rows', () => {
    const buf = Buffer.from('a,b\n1,2\n,\n3,4\n', 'utf-8');
    const rows = parseCSV(buf);
    expect(rows).toHaveLength(2);
  });

  it('returns empty array if only a header row exists', () => {
    const buf = Buffer.from('a,b\n', 'utf-8');
    expect(parseCSV(buf)).toEqual([]);
  });

  it('returns empty array for empty buffer', () => {
    expect(parseCSV(Buffer.from('', 'utf-8'))).toEqual([]);
  });
});

describe('generateCSV', () => {
  it('generates a CSV string with header row', () => {
    const data = [
      { name: 'Alice', age: 30 },
      { name: 'Bob', age: 25 },
    ];
    const csv = generateCSV(data, [
      { header: 'Name', accessor: 'name' },
      { header: 'Age', accessor: 'age' },
    ]);
    expect(csv).toBe('Name,Age\nAlice,30\nBob,25');
  });

  it('escapes fields that contain commas', () => {
    const data = [{ name: 'Smith, John' }];
    const csv = generateCSV(data, [{ header: 'Name', accessor: 'name' }]);
    expect(csv).toBe('Name\n"Smith, John"');
  });

  it('escapes fields that contain double quotes', () => {
    const data = [{ note: 'Said "hello"' }];
    const csv = generateCSV(data, [{ header: 'Note', accessor: 'note' }]);
    expect(csv).toBe('Note\n"Said ""hello"""');
  });

  it('supports function accessors for derived columns', () => {
    const data = [{ first: 'Alice', last: 'Smith' }];
    const csv = generateCSV(data, [
      { header: 'Full Name', accessor: (row) => `${row.first} ${row.last}` },
    ]);
    expect(csv).toBe('Full Name\nAlice Smith');
  });

  it('renders null/undefined as empty string', () => {
    const data = [{ name: null, age: undefined }];
    const csv = generateCSV(data, [
      { header: 'Name', accessor: 'name' as keyof typeof data[number] },
      { header: 'Age', accessor: 'age' as keyof typeof data[number] },
    ]);
    expect(csv).toBe('Name,Age\n,');
  });
});
