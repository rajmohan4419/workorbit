import {currencyWords} from '../../lib/invoices/pdf.js';

const number = new Intl.NumberFormat('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const amount = value => Number.isFinite(value) ? number.format(value) : '—';

export function InvoiceLineAmounts({line, taxes}) {
  return [['taxable','Taxable'], ...taxes, ['total','Total']].map(([key,label]) =>
    <div className="line-amount" key={key}><small>{label}</small><strong>{amount(line?.[key])}</strong></div>
  );
}

export function InvoiceAmounts({invoice, totals, taxes}) {
  const rows = [
    ['gross','Amount'], ['discount','Discount'], ['taxable','Taxable amount'],
    ...taxes, ['cess','Cess'], ['roundOff','Round off'], ['total','Total'],
    ['paid','Paid'], ['balance','Balance due']
  ];
  return <section className="invoice-amounts" aria-label="Invoice totals">
    <h3>Invoice summary</h3>
    <dl>{rows.map(([key,label]) => {
      if (['discount','cess','roundOff','paid'].includes(key) && !totals?.[key]) return null;
      if (key === 'balance' && !totals?.paid) return null;
      if (key === 'taxable' && !totals?.discount) return null;
      const main = key === 'total' || key === 'balance';
      return <div key={key} className={main?'amount-main':''}>
        <dt>{label}{main && ' ('+invoice.currency+')'}</dt>
        <dd>{key==='discount' && '−'}{amount(totals?.[key])}</dd>
      </div>;
    })}</dl>
    {totals && <p><strong>Total in words</strong>{currencyWords(totals.total,invoice.currency)}</p>}
  </section>;
}
