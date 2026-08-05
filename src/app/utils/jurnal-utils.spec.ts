import { describe, it, expect } from 'vitest';
import { parseDetalii } from './jurnal-utils';

describe('parseDetalii', () => {

  it('returns an empty array for null or blank input', () => {
    expect(parseDetalii(null)).toEqual([]);
    expect(parseDetalii('   ')).toEqual([]);
  });

  it('parses a single old → new change', () => {
    expect(parseDetalii('Status: activ → anulat')).toEqual([
      { camp: 'Status', vechi: 'activ', nou: 'anulat', eSchimbare: true },
    ]);
  });

  it('treats plain text without an arrow as a non-change line', () => {
    expect(parseDetalii('Conținut modificat')).toEqual([
      { camp: 'Conținut modificat', vechi: null, nou: null, eSchimbare: false },
    ]);
  });

  it('parses several entries separated by semicolons', () => {
    const result = parseDetalii('Status: activ → anulat; Conținut modificat');
    expect(result).toHaveLength(2);
    expect(result[0].eSchimbare).toBe(true);
    expect(result[1].eSchimbare).toBe(false);
  });

  it('keeps a colon-only entry intact when there is no arrow', () => {
    expect(parseDetalii('Data preluării: 2026-01-15')).toEqual([
      { camp: 'Data preluării: 2026-01-15', vechi: null, nou: null, eSchimbare: false },
    ]);
  });

});