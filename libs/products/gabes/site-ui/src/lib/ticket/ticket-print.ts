/** A ticket as it prints, in millimetres. */
export interface PrintedSize {
  readonly widthMm: number;
  readonly heightMm: number;
}

/** The body's class while tickets print one to a page, at their size. */
export const TICKET_PAGES_CLASS = 'gs-ticket-pages';

/** The largest of these sizes: one page size fits every ticket. */
export function largestSize(sizes: readonly PrintedSize[]): PrintedSize | null {
  if (!sizes.length) return null;
  return {
    widthMm: Math.max(...sizes.map((s) => s.widthMm)),
    heightMm: Math.max(...sizes.map((s) => s.heightMm)),
  };
}

/** The `@page` rule that makes each printed page one ticket. */
export function ticketPageRule(size: PrintedSize): string {
  return `@page { size: ${size.widthMm}mm ${size.heightMm}mm; margin: 0; }`;
}

/**
 * Prints the page's tickets one to a page, each page the ticket's own size
 * (2026-12-22, ADR-0046): a card or a roll printer gets exactly a ticket,
 * an office printer is offered the ticket's paper size. Everything the page
 * set for it goes once the print dialog closes.
 */
export function printTicketPages(size: PrintedSize, doc: Document = document) {
  const win = doc.defaultView;
  if (!win) return;
  const style = doc.createElement('style');
  style.dataset['gsTicketPages'] = '';
  style.textContent = ticketPageRule(size);
  doc.head.append(style);
  const root = doc.documentElement.style;
  root.setProperty('--gs-print-w', `${size.widthMm}mm`);
  root.setProperty('--gs-print-h', `${size.heightMm}mm`);
  doc.body.classList.add(TICKET_PAGES_CLASS);
  const done = () => {
    style.remove();
    root.removeProperty('--gs-print-w');
    root.removeProperty('--gs-print-h');
    doc.body.classList.remove(TICKET_PAGES_CLASS);
  };
  win.addEventListener('afterprint', done, { once: true });
  win.print();
}
