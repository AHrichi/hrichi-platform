/**
 * The site guide (the Website page's Guide tab): how to set up and run the
 * public website, part by part, in the order a first setup takes. Each part
 * opens its tab, and "Show me" starts the tour at that tab's step.
 */
export type GuidePartId =
  | 'start'
  | 'theme'
  | 'layout'
  | 'texts'
  | 'activities'
  | 'offers'
  | 'events'
  | 'faq'
  | 'contact'
  | 'cinema'
  | 'after';

export interface GuidePart {
  readonly title: string;
  readonly steps: readonly string[];
  readonly tip?: string;
}

export interface WebsiteGuideCopy {
  readonly title: string;
  readonly lead: string;
  readonly tour: string;
  readonly tourHint: string;
  readonly contents: string;
  readonly open: string;
  readonly showMe: string;
  readonly toRequests: string;
  readonly tipLabel: string;
  readonly parts: Readonly<Record<GuidePartId, GuidePart>>;
}

export const GUIDE_EN: WebsiteGuideCopy = {
  title: 'How to use this page',
  lead: 'Set up the park’s website in about an hour, then keep it up to date in minutes. Follow the parts in order the first time; later, jump to the one you need.',
  tour: 'Take the guided tour of this page',
  tourHint:
    'It points at each part of the page in turn. You can stop it at any time.',
  contents: 'In this guide',
  open: 'Open this tab',
  showMe: 'Show me',
  toRequests: 'Open Requests and tickets',
  tipLabel: 'Tip:',
  parts: {
    start: {
      title: '1. Draft, then publish',
      steps: [
        'Every change you make here is a draft: visitors don’t see it yet.',
        'Press “Save draft” as you go. You can close the app and carry on later, on this phone or another.',
        'When it looks right, press “Publish”. Visitors see the new version at once.',
        'Publish stays greyed out while something is missing. The list “To fix before publishing” says where and what; “Show me” (or “What to fix” next to Publish) opens the box, which glows and says what to add.',
        'Each text has one box, in the language of “Write in”. The other languages are chips under its name: ✓ written, ! missing; a tap opens one. “All three” shows every box.',
        '“Open the website” shows the site as visitors see it, in a new tab.',
      ],
      tip: 'Changed your mind before saving? “Undo changes” goes back to the last saved draft.',
    },
    theme: {
      title: '2. Choose the season’s look',
      steps: [
        'In Seasons, pick how the look is chosen: by the dates (automatic), or one season whatever the date.',
        'Automatic: give each season its first and last day (Ramadan, Eid, the Mawlid, summer…). Outside them, the usual look shows.',
        'Turn the season drawings and the floating decoration on or off.',
        'Each season can have its own photo at the top of the home page.',
      ],
    },
    layout: {
      title: '3. Put the home page together',
      steps: [
        'In Layout and photos, choose the park’s name, logo and main photo.',
        'In the page builder, drag a section by its handle to move it, or use the arrows. The top of the page always stays first.',
        'Tap a section to choose its look: background, width, room around it, alignment. The sketch shows the result.',
        'To add your own section, drag a ready-made one (announcement, text and photo, highlights, quote, call to action) onto the page, or tap it. Then change its words and photo.',
        'Pick the style of the top of the page and of the activity cards, then the headings font and the corners for the whole site.',
      ],
      tip: 'Hide a section instead of deleting it: switch “Shown” off and it comes back with one tap.',
    },
    texts: {
      title: '4. Write the texts',
      steps: [
        'In Texts, write the title, the welcome line and each section’s title, in French, Arabic and English.',
        'Every text is needed in all three languages before you can publish.',
        'The banner is one line across the top of every page, for news (“Closed on Friday for the wind”). Leave it empty for none.',
      ],
    },
    activities: {
      title: '5. Show the activities',
      steps: [
        'In Activities, each activity has its own page that search engines find.',
        'Switch “On the website” on or off, and “Put first” for the ones to show first.',
        'Add a photo, a short line, the minimum age and height, the duration and some search words.',
        'Prices come from the park’s price list when the activity is linked to it.',
      ],
    },
    offers: {
      title: '6. Offers and bundles',
      steps: [
        'In Offers, each offer (team building, birthdays, schools…) has its own page.',
        'Tick the activities it includes: its page lists them and the request form picks them.',
        'For a bundle, give a price and what it is for (“per person”). Add the price before and the site shows the saving (“-18 %”).',
        'Give a last day and the offer leaves the website after it.',
      ],
    },
    events: {
      title: '7. Open day and coming soon',
      steps: [
        'In Open day and coming soon, switch the open day on, then pick the day and the hours.',
        'Write its title and what it is, and choose a free entry or a special price.',
        'Set the places for everyone and how many one sign-up may bring. When the places are taken, the site says it is full.',
        'Turn on the line at the top of every page to show its countdown everywhere.',
        'Under Coming soon, add a countdown for each new thing (a new ride, a season opening). It shows on the home page until a day after.',
      ],
      tip: 'Nothing shows on the website until you publish, even with the open day switched on.',
    },
    faq: {
      title: '8. Answer the usual questions',
      steps: [
        'In Questions, add what visitors ask most (prices, ages, what to wear, parking).',
        'Put them in order with the arrows. Google can show them under the park’s name.',
      ],
    },
    contact: {
      title: '9. Contact and search engines',
      steps: [
        'In Contact and search, give the phone and the WhatsApp number with the country (+216…). The website’s WhatsApp buttons use it.',
        'Paste the Google Maps link of the gate: on Google Maps, Share, then Copy link.',
        'Add the park’s Instagram, Facebook and TikTok pages.',
        'Under Search engines, write what Google shows for the home page and the search words for the whole site.',
      ],
    },
    cinema: {
      title: '10. The open-air cinema',
      steps: [
        'In Cinema, draw the seating plan: the zones, their rows and chairs, and the aisle.',
        'The nights come from the Movie nights page. Put a night on the website to open its booking.',
        'Add a trailer: a YouTube link, or a short video you upload.',
        'Print chair tickets for people who pay at the gate: each has its own QR code, and printing holds the chair.',
        'Give a night a time to pay (for example 6 h): website bookings not paid in time go back on sale. Mark each booking paid in Requests and tickets.',
        'In Tickets, design the ticket once: paper size, colours, picture and what it shows. Printed chair tickets and visitors’ tickets both use it.',
      ],
    },
    after: {
      title: '11. Once it is online',
      steps: [
        'Booking requests and open-day sign-ups arrive in Requests and tickets.',
        'Answer on WhatsApp with one tap: the message is ready in the visitor’s language. Then mark it confirmed, declined or done.',
        'Visitors follow their request on the website with their reference (“My booking”).',
      ],
    },
  },
};
