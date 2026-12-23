import {
  type Meta,
  moduleMetadata,
  type StoryObj,
} from '@storybook/angular-vite';
import {
  type TicketDesign,
  type TicketFace,
  ticketPreset,
} from '@ah/products/gabes/domain/site';
import { GsTicket } from './ticket';

/**
 * The movie ticket drawn from the owner's design: the same component
 * prints the chair tickets at the park and shows the visitor's ticket on
 * the website. Each story is one of the ready-made designs.
 */
const FACE: TicketFace = {
  lang: 'fr',
  brand: 'Gabès Adventure',
  logoUrl: '',
  film: 'Le Roi Lion',
  when: 'samedi 26 décembre, 21:00',
  seatLabel: 'Chaise',
  seat: 'A4',
  zone: 'Transats',
  people: '1 personne',
  price: '12,000 DT',
  name: 'Salma B.',
  pay: 'À payer avant 18:00',
  codeLabel: 'Code',
  code: 'K7M2QX9A',
  qrText: 'https://example.test/fr/billet?code=K7M2QX9A',
  scan: 'Montrez ce code à l’entrée.',
  stamp: '',
};

const AR: TicketFace = {
  ...FACE,
  lang: 'ar',
  film: 'الأسد الملك',
  when: 'السبت 26 ديسمبر، 21:00',
  seatLabel: 'الكرسي',
  zone: 'كراسي الاسترخاء',
  people: 'شخص واحد',
  price: '12,000 د.ت',
  name: 'سلمى ب.',
  pay: 'الدفع قبل 18:00',
  codeLabel: 'الرمز',
  scan: 'اعرض هذا الرمز عند الدخول.',
};

const wrap = (width: string, dir = 'ltr') =>
  `<div dir="${dir}" style="padding: 1.25rem; background: #efe8de; display: grid; justify-items: center; max-inline-size: ${width};"><gs-ticket [design]="design" [face]="face" /></div>`;

const story = (
  design: TicketDesign,
  face: TicketFace = FACE,
  width = '40rem',
): StoryObj => ({
  render: () => ({
    props: { design, face },
    template: wrap(width, face.lang === 'ar' ? 'rtl' : 'ltr'),
  }),
});

const meta: Meta = {
  title: 'Gabes Adventure/Movie ticket',
  decorators: [moduleMetadata({ imports: [GsTicket] })],
};
export default meta;

export const Classic = story(ticketPreset('classic'));
export const NightSky = story(ticketPreset('night'));
export const FestiveCard = story(ticketPreset('festive'), FACE, '28rem');
/** A receipt roll: black on white, one column, whatever the colours. */
export const ReceiptRoll = story(ticketPreset('receipt'), FACE, '22rem');
export const InArabic = story(ticketPreset('classic'), AR);
export const Cancelled = story(ticketPreset('classic'), {
  ...FACE,
  pay: '',
  stamp: 'Annulé',
});
