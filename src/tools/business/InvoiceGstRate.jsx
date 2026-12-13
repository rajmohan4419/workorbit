import {useId, useState} from 'react';

export function InvoiceGstRate({line, value, onChange}) {
  const messageId = useId();
  const [rejected, setRejected] = useState(false);

  function edit(raw) {
    // Allow an empty draft or a trailing point while typing a fractional rate.
    const next = raw.startsWith('.') ? '0' + raw : raw;
    if (next.length > 24 || !/^\d*(?:\.\d{0,2})?$/.test(next) || Number(next) > 100) {
      setRejected(true);
      return;
    }
    setRejected(false);
    onChange(next);
  }

  return <label>
    GST %
    <input
      aria-label={`Line ${line} gstRate`}
      inputMode="decimal"
      value={value}
      aria-describedby={rejected ? messageId : undefined}
      onChange={event => edit(event.target.value)}
      onPaste={event => {
        // Single-line inputs silently join pasted lines, which can change a tax rate.
        if (/[\r\n]/.test(event.clipboardData.getData('text/plain'))) {
          event.preventDefault();
          setRejected(true);
        }
      }}
      onBlur={() => {
        setRejected(false);
        if (/^\d+\.$/.test(value)) edit(value.slice(0, -1));
      }}
    />
    {rejected && <small role="status" id={messageId}>
      Rate unchanged. Enter 0–100 with up to 2 decimal places.
    </small>}
  </label>;
}
