/** The ticket gate's words (ADR-0045). */
export interface GateCopy {
  readonly title: string;
  readonly lead: string;
  readonly nights: string;
  readonly noNights: string;
  readonly tonight: string;
  readonly ready: (time: string, count: string) => string;
  readonly notReady: string;
  readonly open: string;
  readonly back: string;
  readonly offlineList: (time: string) => string;
  readonly noList: string;
  readonly update: string;
  readonly updating: string;
  readonly listAt: (time: string, count: string) => string;
  readonly inside: string;
  readonly ticketsIn: string;
  readonly scan: string;
  readonly stopScan: string;
  readonly scanHint: string;
  readonly noCamera: string;
  readonly cameraRefused: string;
  readonly typeCode: string;
  readonly typeHint: string;
  readonly check: string;
  readonly seats: (seats: string) => string;
  readonly people: (count: string) => string;
  readonly welcome: string;
  readonly toCollect: (amount: string) => string;
  readonly toCollectNoPrice: string;
  readonly letIn: (count: string) => string;
  readonly collectedLetIn: (count: string) => string;
  readonly cancel: string;
  readonly admitted: (count: string) => string;
  readonly used: (time: string) => string;
  readonly usedHere: string;
  readonly usedElsewhere: string;
  readonly cancelled: string;
  readonly expired: string;
  readonly unknown: string;
  readonly unknownHint: string;
  readonly notATicket: string;
  readonly waiting: (count: string) => string;
  readonly refused: (count: string) => string;
  readonly conflicts: string;
  readonly conflictsLead: string;
  readonly noConflicts: string;
  readonly duplicate: string;
  readonly refusedConflict: string;
  readonly firstScan: (time: string, who: string, device: string) => string;
  readonly thisScan: (time: string, who: string, device: string) => string;
  readonly collectedThere: (amount: string) => string;
  readonly note: string;
  readonly resolve: string;
  readonly resolved: string;
  readonly failed: string;
}

export const GATE_EN: GateCopy = {
  title: 'Ticket gate',
  lead: 'Scan each movie ticket at the door. The phone checks it against tonight’s list, with no signal needed, and sends what it let in when it can.',
  nights: 'Nights to get ready',
  noNights: 'No movie night today or in the next days.',
  tonight: 'Tonight',
  ready: (time, count) => `List on this phone since ${time}: ${count} tickets`,
  notReady: 'Not on this phone yet: open it once while you have signal.',
  open: 'Open the gate',
  back: 'All nights',
  offlineList: (time) =>
    `No signal: using the list from ${time}. Tickets booked since aren’t on it.`,
  noList:
    'This phone has no list for this night yet. Open this page once with signal, before the doors open.',
  update: 'Update the list',
  updating: 'Updating…',
  listAt: (time, count) => `List of ${time} · ${count} tickets`,
  inside: 'People in',
  ticketsIn: 'Tickets used',
  scan: 'Scan a ticket',
  stopScan: 'Stop the camera',
  scanHint: 'Hold the QR code inside the frame.',
  noCamera:
    'This browser can’t read QR codes: type the code printed under the QR code.',
  cameraRefused:
    'The camera isn’t allowed. Allow it in the browser’s settings, or type the code.',
  typeCode: 'Or type the code',
  typeHint: '8 letters and digits, under the QR code',
  check: 'Check',
  seats: (seats) => `Seats ${seats}`,
  people: (count) => (count === '1' ? '1 person' : `${count} people`),
  welcome: 'Valid ticket',
  toCollect: (amount) => `To collect: ${amount}`,
  toCollectNoPrice: 'Not paid: collect the price from the price list',
  letIn: (count) =>
    count === '1' ? 'Let 1 person in' : `Let ${count} people in`,
  collectedLetIn: (count) =>
    count === '1' ? 'Collected, let 1 in' : `Collected, let ${count} in`,
  cancel: 'Not now',
  admitted: (count) => `${count} in`,
  used: (time) => `Already used at ${time}`,
  usedHere: 'Let in on this phone.',
  usedElsewhere: 'Let in at another phone at the gate.',
  cancelled: 'Cancelled ticket: don’t let in.',
  expired: 'Not paid in time: its seats went back on sale. Don’t let in.',
  unknown: 'Not on tonight’s list',
  unknownHint:
    'It may be for another night, or booked after the list was updated: update it.',
  notATicket: 'This isn’t one of the park’s tickets.',
  waiting: (count) =>
    count === '1'
      ? '1 entry not sent yet: it will go when there is signal.'
      : `${count} entries not sent yet: they will go when there is signal.`,
  refused: (count) => `${count} refused by the server: see the phone’s queue.`,
  conflicts: 'To look at',
  conflictsLead:
    'Tickets let in twice (two phones with no signal) or let in after they were cancelled.',
  noConflicts: 'Nothing to look at.',
  duplicate: 'Let in twice',
  refusedConflict: 'Let in after it was cancelled',
  firstScan: (time, who, device) => `First: ${time}, ${who} (${device})`,
  thisScan: (time, who, device) => `Then: ${time}, ${who} (${device})`,
  collectedThere: (amount) => `Collected at that scan: ${amount}`,
  note: 'What was done (optional)',
  resolve: 'Mark as looked at',
  resolved: 'Marked as looked at.',
  failed: 'That didn’t work. Try again.',
};
