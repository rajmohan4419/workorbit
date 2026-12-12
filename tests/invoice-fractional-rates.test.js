import { describe, expect, it } from 'vitest';
import { invoiceLine, invoiceTotals, newInvoice, decimal } from '../src/lib/invoices/model.js';

describe('fractional invoice quantities and unit rates', () => {
  it.each([
    ['10', '0.25', 2.50],
    ['10', '0.10', 1.00],
    ['0.10', '25.00', 2.50],
    ['100', '0.05', 5.00],
    ['0.50', '10.00', 5.00],
  ])('calculates %s × %s without premature rounding', (qty, rate, expected) => {
    const invoice = newInvoice();
    invoice.items[0] = { ...invoice.items[0], qty, rate, gstRate: '0' };
    expect(invoiceLine(invoice.items[0], invoice).gross).toBe(expected);
    expect(invoiceTotals(invoice).lines[0].total).toBe(expected);
    expect(invoiceTotals(invoice).gross).toBe(expected);
  });
  it.each(['ABC', '12ABC', '-10', '12.5.6'])('rejects invalid numeric value %s', value => {
    expect(() => decimal(value)).toThrow();
  });
  it('retains the existing whole-rupee final total policy separately from line totals', () => {
    const invoice = newInvoice();
    invoice.items[0] = { ...invoice.items[0], qty: '10', rate: '0.25', gstRate: '0' };
    const totals = invoiceTotals(invoice);
    expect(totals.lines[0].total).toBe(2.5);
    expect(totals.roundOff).toBe(0.5);
    expect(totals.total).toBe(3);
  });
});
