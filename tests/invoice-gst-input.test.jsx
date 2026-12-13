// @vitest-environment jsdom
import {act, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {InvoiceGstRate} from '../src/tools/business/InvoiceGstRate.jsx';

function Line({line}) {
  const [rate, setRate] = useState('18');
  return <InvoiceGstRate line={line} value={rate} onChange={setRate}/>;
}

let root, host, first, second;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  act(() => root.render(<><Line line={1}/><Line line={2}/></>));
  [first, second] = host.querySelectorAll('input');
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

function input(text) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(first, text);
    first.dispatchEvent(new Event('input', {bubbles:true}));
  });
}

it.each(['ABC','18abc','1e2','-1','100.01','101','18%','2.345','5..0','1 8'])('rejects %s without changing either row', text => {
  input('0.25');
  input(text);
  expect(first.value).toBe('0.25');
  expect(second.value).toBe('18');
  expect(second.hasAttribute('aria-describedby')).toBe(false);
  expect(document.getElementById(first.getAttribute('aria-describedby')).textContent).toContain('Rate unchanged');
  input('5');
  expect(host.querySelector('[role=status]')).toBeNull();
});

it('allows clearing, fractional rates, zero and 100', () => {
  for (const text of ['', '0', '0.', '0.1', '0.10', '18', '100.00']) {
    input(text);
    expect(first.value).toBe(text);
  }
  input('.25');
  expect(first.value).toBe('0.25');
  input('5.');
  act(() => first.dispatchEvent(new FocusEvent('focusout',{bubbles:true})));
  expect(first.value).toBe('5');
});

it('does not combine multiple pasted rows into a new rate', () => {
  const event = new Event('paste', {bubbles:true, cancelable:true});
  Object.defineProperty(event, 'clipboardData', {value:{getData:()=> '1\n2'}});
  act(() => first.dispatchEvent(event));
  expect(event.defaultPrevented).toBe(true);
  expect(first.value).toBe('18');
});
