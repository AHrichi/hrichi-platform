import AxeBuilder from '@axe-core/playwright';
import { type Browser, expect, type Page, test } from '@playwright/test';
import { APP_URL, E2E_BOOTSTRAP, TEAM_URL } from './e2e-env';
import { settled } from './support';

/** A handle no earlier test used: the database lives for the whole run. */
const fresh = (prefix: string) =>
  `${prefix}_${Date.now().toString(36).slice(-4)}${Math.floor(Math.random() * 90 + 10)}`;

/** Chromium's virtual authenticator: a passkey without a real device. */
async function withPasskeys(page: Page): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
}

/** Fails the test on any Content-Security-Policy violation. */
function watchCsp(page: Page): string[] {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (
      message.type() === 'error' &&
      message.text().includes('Content Security Policy')
    ) {
      violations.push(message.text());
    }
  });
  return violations;
}

async function expectAccessible(page: Page): Promise<void> {
  await settled(page);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  // Names the failing elements too, so a report says where to look.
  expect(
    results.violations.map(
      (v) =>
        `${v.id}: ${v.help} @ ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
    ),
  ).toEqual([]);
}

async function fillSignUp(page: Page, handle: string, birthYear = '2001') {
  await page.getByLabel('Username').fill(handle);
  await page.getByLabel('Your name').fill('Test player');
  await page.getByLabel('Birth year').fill(birthYear);
  await page.getByRole('button', { name: 'Create with a passkey' }).click();
}

async function signUp(page: Page, handle: string, birthYear?: string) {
  await page.goto('/join');
  await fillSignUp(page, handle, birthYear);
  await expect(page).toHaveURL(/\/badge$/);
  await expect(page.getByText(`@${handle}`)).toBeVisible();
}

async function readInArabic(page: Page) {
  await page.locator('summary', { hasText: 'Language' }).click();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
}

async function newPlayer(browser: Browser) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await withPasskeys(page);
  return { context, page };
}

/** The manager says these kits work: a new venue has none. */
async function buildKits(page: Page, count: number): Promise<void> {
  await expect(page.getByText('No kit is ready')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Open a session' }),
  ).toBeDisabled();
  await page.getByRole('link', { name: 'See the kits' }).click();
  for (let n = 1; n <= count; n++) {
    await page.getByRole('button', { name: `Kit 0${n} is built` }).click();
    await expect(page.getByText(`Kit 0${n}`, { exact: true })).toBeVisible();
  }
  await expectAccessible(page);
}

test.describe('BARQ', () => {
  test('a player signs up with a passkey and shows a badge', async ({
    page,
  }) => {
    const csp = watchCsp(page);
    await withPasskeys(page);
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: 'Play laser tag, keep every score' }),
    ).toBeVisible();
    await expectAccessible(page);

    const handle = fresh('nour');
    await signUp(page, handle);
    await expect(
      page.getByRole('img', { name: `Badge QR code of @${handle}` }),
    ).toBeVisible();
    await expect(page.getByTestId('badge-code')).toHaveText(/^\d{3} \d{3}$/);
    await expectAccessible(page);

    // Signing out and back in uses the same passkey.
    await page.getByText('More', { exact: true }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.getByRole('button', { name: 'Sign in with a passkey' }).click();
    await expect(page).toHaveURL(/\/badge$/);
    await expect(page.getByText(`@${handle}`)).toBeVisible();
    expect(csp).toEqual([]);
  });

  test('under-13s are sent to a guardian', async ({ page }) => {
    await page.goto('/join');
    await page.getByLabel('Birth year').fill('2015');
    await expect(
      page.getByText('a parent or guardian creates the account'),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Create with a passkey' }),
    ).toBeDisabled();
  });

  test('Arabic reads right to left and stays accessible', async ({ page }) => {
    await withPasskeys(page);
    await signUp(page, fresh('amine'));
    await readInArabic(page);
    await expect(page.getByRole('heading', { name: 'بطاقتي' })).toBeVisible();
    await expectAccessible(page);
  });

  test('staff check a player and a guest in, and the guest claims later', async ({
    browser,
    page,
  }) => {
    // The venue's whole day in one story: claim, match, coupon, booking.
    test.setTimeout(150_000);
    const csp = watchCsp(page);
    // The player, on their own phone.
    const player = await newPlayer(browser);
    const playerHandle = fresh('rayen');
    await signUp(player.page, playerHandle);

    // The first manager: from the home page's door to the team's app, a badge
    // made there, then the set-up code, once.
    await withPasskeys(page);
    await page.goto('/');
    await page.getByRole('link', { name: 'For the venue’s team.' }).click();
    // The home page has a "Create my badge" of its own: wait for the team's.
    await expect(
      page.getByRole('heading', { name: 'This page needs an account' }),
    ).toBeVisible();
    await expectAccessible(page);
    await page
      .getByRole('main')
      .getByRole('link', { name: 'Create my badge' })
      .click();
    await fillSignUp(page, fresh('boss'), '1990');
    await expect(page).toHaveURL(`${TEAM_URL}/`);
    await page.getByRole('link', { name: 'Counter', exact: true }).click();
    await page.getByLabel('Set-up code').fill(E2E_BOOTSTRAP);
    await page.getByRole('button', { name: 'Become manager' }).click();
    await expect(page.getByText('BARQ Warehouse')).toBeVisible();
    await expect(page.getByText('Size not measured yet')).toBeVisible();
    await buildKits(page, 4);
    await page.getByRole('link', { name: 'Counter', exact: true }).click();
    await page.getByRole('button', { name: 'Open a session' }).click();
    await expect(page.getByText('0 of 4 players')).toBeVisible();
    await expectAccessible(page);

    // No camera at this counter: the player reads out handle and code.
    const code = (await player.page.getByTestId('badge-code').textContent())
      ?.trim()
      .replace(' ', '');
    await page
      .getByLabel('Badge', { exact: true })
      .fill(`@${playerHandle} ${code}`);
    await page.getByLabel('Vest or blaster').fill('V-03');
    await page.getByRole('button', { name: 'Check in', exact: true }).click();
    // The sentence isolates the label for Arabic, so read the roster row.
    await expect(
      page.getByRole('listitem').filter({ hasText: `@${playerHandle}` }),
    ).toContainText('V-03 · B-03');
    await expect(page.getByText('1 of 4 players')).toBeVisible();

    // A guest: a nickname, a code to keep, and a blaster's label.
    await page.getByRole('radio', { name: 'A guest' }).click();
    await page.getByLabel('Guest’s nickname').fill('Rayen junior');
    await page.getByRole('button', { name: 'Create guest' }).click();
    await expect(page.getByTestId('guest-code')).toHaveText(
      /^\s*[0-9A-Z]{5}-[0-9A-Z]{5}\s*$/,
    );
    const guestCode = String(
      await page.getByTestId('guest-code').textContent(),
    ).trim();
    await page.getByLabel('Vest or blaster').fill('b4');
    await page.getByRole('button', { name: 'Check in', exact: true }).click();
    await expect(page.getByText('2 of 4 players')).toBeVisible();
    await expect(
      page.getByRole('listitem').filter({ hasText: 'Rayen junior' }),
    ).toContainText('V-04');

    // The same vest twice is refused, in words.
    await page.getByRole('radio', { name: 'A player with a badge' }).click();
    await page
      .getByLabel('Badge', { exact: true })
      .fill(`@${playerHandle} ${code}`);
    await page.getByLabel('Vest or blaster').fill('V-04');
    await page.getByRole('button', { name: 'Check in', exact: true }).click();
    await expect(page.getByText('Already checked in.')).toBeVisible();

    // The lobby TV: a second window of the counter's browser.
    const lobby = await page.context().newPage();
    await lobby.goto(`${TEAM_URL}/lobby`);
    await expect(
      lobby.getByRole('heading', { name: 'BARQ lobby' }),
    ).toBeVisible();
    await expectAccessible(lobby);

    // A match: the simulator plays every slot, the counter skips to the end.
    // The mode is chosen here: on a theme's days its own mode comes first.
    await page.getByRole('radio', { name: 'Team match' }).click();
    await page.getByRole('button', { name: 'Start the match' }).click();
    await expect(page.getByText('Live', { exact: true })).toBeVisible();
    await expect(
      lobby.getByRole('heading', { name: 'Scoreboard' }),
    ).toBeVisible();
    await expectAccessible(lobby);
    await page.getByRole('button', { name: 'Skip to the end' }).click();
    await expect(
      page.getByText('Match saved.', { exact: false }),
    ).toBeVisible();
    await expect(lobby.getByText(/^MVP: /)).toBeVisible();
    await lobby.close();

    // The player finds it in Games, with their own stats and heat map.
    await player.page.goto('/games');
    await expect(player.page.getByText('Team match')).toBeVisible();
    await player.page.getByRole('link', { name: /Place \d+ of/ }).click();
    await expect(
      player.page.getByRole('button', { name: 'Share my result' }),
    ).toBeVisible();
    await expect(
      player.page.getByRole('img', { name: /^You spent \d+ % of the game/ }),
    ).toBeVisible();
    // Their own result first, then what the recap adds to it.
    await expect(
      player.page.getByRole('heading', {
        level: 1,
        name: /You won|You lost|A draw/,
      }),
    ).toBeVisible();
    await expect(
      player.page.getByRole('region', { name: 'Your recap' }),
      // Four facts at most: the best ones of a match nobody can foresee.
    ).toContainText(
      /% of the game|MVP|in a row|shots hit|headshots|assists|tags/,
    );
    await expectAccessible(player.page);

    // The game moved them up: XP, a first badge, and a place on the board.
    await player.page.goto('/progress');
    await expect(
      player.page.getByRole('heading', { name: /^Level \d+$/ }),
    ).toBeVisible();
    await expect(
      player.page.getByRole('region', { name: 'Badges', exact: true }),
    ).toContainText(/\d+ of 20 earned/);
    await expectAccessible(player.page);
    // The progress page's own link: the nav keeps it under More.
    await player.page
      .getByRole('main')
      .getByRole('link', { name: 'Leaderboard' })
      .click();
    await expect(player.page.getByText('(you)')).toBeVisible();
    await expectAccessible(player.page);

    // The player played alongside the guest, so can't take their games.
    await player.page.goto('/claim');
    await player.page.getByLabel('Claim code').fill(guestCode);
    await player.page.getByRole('button', { name: 'Claim' }).click();
    await expect(
      player.page.getByText('This guest is still checked in.'),
    ).toBeVisible();

    // A friend who wasn't there claims them, once the guest has played.
    const friend = await newPlayer(browser);
    await signUp(friend.page, fresh('amira'));
    await friend.page.goto('/claim');
    await friend.page.getByLabel('Claim code').fill(guestCode);

    // The manager makes a coupon at the counter; its code shows once.
    await page.getByRole('button', { name: /^Coupons/ }).click();
    await page.getByLabel('Label', { exact: true }).fill('Welcome ten');
    await page.getByLabel('Type', { exact: true }).selectOption('amount');
    await page.getByLabel('Value', { exact: true }).fill('10000');
    await page.getByLabel('Campaign code (optional)').fill('BARQ-E2E-TEN');
    await page.getByRole('button', { name: 'Make the coupon' }).click();
    await expect(
      page.getByText(/Made\. The code, shown only now: .*BARQ-E2E-TEN/),
    ).toBeVisible();
    await expectAccessible(page);

    // The player books tomorrow with it, and gets the counter's QR.
    await player.page.goto('/book');
    await player.page.locator('.days button').nth(1).click();
    await player.page.locator('.slot:not(:disabled)').first().click();
    await player.page.getByLabel('Coupon codes').fill('barq-e2e-ten');
    await expect(player.page.getByText('Discount: Welcome ten')).toBeVisible();
    await expectAccessible(player.page);
    await player.page.getByRole('button', { name: 'Book it' }).click();
    await expect(
      player.page.getByText('Show this at the counter'),
    ).toBeVisible();
    await expect(
      player.page.getByRole('img', { name: /^Booking QR code BQ-/ }),
    ).toBeVisible();
    await expectAccessible(player.page);
    const bookingCode = (
      (await player.page.locator('.code').textContent()) ?? ''
    ).trim();

    // The counter finds it by that code.
    await page.getByLabel('Booking code').fill(bookingCode);
    await page.getByRole('button', { name: 'Find', exact: true }).click();
    await expect(page.locator('.found')).toContainText(bookingCode);

    // Back to the claim form the player had open.
    await player.page.goto('/claim');
    await player.page.getByLabel('Claim code').fill(guestCode);

    // Closing the session releases everyone.
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Close session' }).click();
    await expect(page.getByText('No session is open.')).toBeVisible();

    // The player who played alongside is refused, in words.
    await player.page.getByRole('button', { name: 'Claim' }).click();
    await expect(
      player.page.getByText('You played in the same game as this guest'),
    ).toBeVisible();

    // …and the friend gets the guest's games, match included.
    await friend.page.getByRole('button', { name: 'Claim' }).click();
    await expect(
      friend.page.getByText(
        'Done: the games of “Rayen junior” are on your profile now.',
      ),
    ).toBeVisible();
    await friend.page.goto('/games');
    await expect(friend.page.getByText('Team match')).toBeVisible();

    // The next evening: a draft, then announced, then someone comes.
    await page.goto(`${TEAM_URL}/venue/events/new`);
    await page.getByLabel('Name', { exact: true }).fill('First evening');
    await page.getByLabel('Where', { exact: true }).fill('The beach car park');
    await page.getByRole('button', { name: 'Save the draft' }).click();
    await page.getByRole('button', { name: 'Announce it' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Announce it' })
      .click();
    await expect(page.getByText(/^0 of \d+ places taken$/)).toBeVisible();
    await player.page.goto('/');
    await player.page.getByRole('link', { name: /First evening/ }).click();
    await player.page.getByRole('button', { name: 'I’m coming' }).click();
    await expect(player.page.getByText('You’re coming')).toBeVisible();
    await player.page
      .getByRole('button', { name: 'Tell me about new events' })
      .click();
    await expect(
      player.page.getByText('You follow the events', { exact: false }),
    ).toBeVisible();
    await expectAccessible(player.page);
    await page.reload();
    await expect(page.getByText(/^1 of \d+ places taken$/)).toBeVisible();
    await expectAccessible(page);

    // What the manager closes says "not open yet", even to an old link; then
    // it opens again, as the other tests need it.
    await page.goto(`${TEAM_URL}/venue/launch`);
    await page.getByRole('button', { name: 'Close it again' }).click();
    const again = page.getByRole('button', { name: 'Open it now' });
    await expect(again).toBeVisible();
    // A phone opens with the last answer it had, then hears the new one.
    await player.page.goto('/');
    await expect(
      player.page.getByRole('link', { name: 'Book', exact: true }),
    ).toHaveCount(0);
    await player.page.goto('/book');
    await expect(
      player.page.getByRole('heading', { name: 'Not open yet' }),
    ).toBeVisible();
    await expectAccessible(player.page);
    await again.click();
    await expect(again).toBeHidden();

    expect(csp).toEqual([]);
    await player.context.close();
    await friend.context.close();
  });

  test('a clan is founded, chats, plans a meeting and shares a live board', async ({
    browser,
  }) => {
    const leader = await newPlayer(browser);
    const csp = watchCsp(leader.page);
    const handle = fresh('lead');
    await signUp(leader.page, handle);
    const tag = `T${Math.floor(Math.random() * 9000 + 1000)}`;

    // Founding doesn't wait for a transfer window, so this runs any day.
    await leader.page.goto('/clan');
    await expect(
      leader.page.getByText(/Transfer window (open|closed)/),
    ).toBeVisible();
    await expectAccessible(leader.page);
    await leader.page.getByLabel('Clan name').fill('Lightning Wolves');
    await leader.page.getByLabel('Tag', { exact: true }).fill(tag);
    await leader.page.getByRole('button', { name: 'Found the clan' }).click();
    await expect(leader.page).toHaveURL(new RegExp(`/clans/${tag}$`));
    await expect(
      leader.page.getByText('Leader', { exact: true }),
    ).toBeVisible();
    await expectAccessible(leader.page);

    await leader.page.getByRole('tab', { name: 'Chat' }).click();
    await leader.page
      .getByLabel('Message', { exact: true })
      .fill('Saturday at 5?');
    await leader.page
      .getByRole('button', { name: 'Send', exact: true })
      .click();
    await expect(leader.page.getByRole('log')).toContainText('Saturday at 5?');
    await leader.page
      .getByLabel('Message', { exact: true })
      .fill('whatsapp me');
    await leader.page
      .getByRole('button', { name: 'Send', exact: true })
      .click();
    await expect(
      leader.page.getByText(
        'No phone numbers, links or social handles in chat.',
      ),
    ).toBeVisible();
    await expectAccessible(leader.page);

    await leader.page.getByRole('tab', { name: 'Meetings' }).click();
    await leader.page.getByLabel('Title').fill('Saturday plan');
    const tomorrow = new Date(Date.now() + 86_400_000);
    const local = new Date(
      tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60_000,
    )
      .toISOString()
      .slice(0, 16);
    await leader.page.getByLabel('Starts').fill(local);
    await leader.page.getByRole('button', { name: 'Plan it' }).click();
    await expect(leader.page.getByText('Saturday plan')).toBeVisible();
    await leader.page
      .getByRole('link', { name: 'Open the tactic board' })
      .click();
    await expect(
      leader.page.getByText('Live, 1 here', { exact: true }),
    ).toBeVisible();

    // The same player on a second device sees the board move live.
    const tablet = await browser.newContext({
      storageState: await leader.context.storageState(),
    });
    const second = await tablet.newPage();
    await second.goto(leader.page.url());
    await expect(
      second.getByText('Live, 2 here', { exact: true }),
    ).toBeVisible();
    await expect(
      leader.page.getByText('Live, 2 here', { exact: true }),
    ).toBeVisible();

    await leader.page
      .getByRole('button', { name: 'Add in the middle' })
      .click();
    await expect(
      second.getByText('1 markers, 0 arrows and 0 zones on the board.'),
    ).toBeVisible();
    await second
      .getByRole('button', { name: '1. Us: Marker' })
      .press('ArrowRight');
    await second.getByRole('button', { name: 'Delete' }).click();
    await expect(
      leader.page.getByText('0 markers, 0 arrows and 0 zones on the board.'),
    ).toBeVisible();
    await expectAccessible(leader.page);
    expect(csp).toEqual([]);
    await tablet.close();
    await leader.context.close();
  });

  test('a guardian makes a child’s account and shows the child’s badge', async ({
    browser,
  }) => {
    const parent = await newPlayer(browser);
    const csp = watchCsp(parent.page);
    await signUp(parent.page, fresh('mama'), '1985');
    await parent.page.goto('/family');
    await parent.page.getByLabel('Their username').fill(fresh('kid'));
    await parent.page.getByLabel('Their first name').fill('Yassine');
    await parent.page.getByLabel('Birth year').fill('2016');
    await parent.page.getByLabel('I give my consent').check();
    await parent.page.getByRole('button', { name: 'Make the account' }).click();
    await expect(
      parent.page.getByRole('heading', { name: 'Yassine' }),
    ).toBeVisible();
    await parent.page.getByRole('button', { name: 'Show their badge' }).click();
    await expect(
      parent.page.getByRole('img', { name: /^Badge QR code of @kid_/ }),
    ).toBeVisible();
    await parent.page
      .getByRole('button', { name: 'A code for their phone' })
      .click();
    await expect(
      parent.page.getByText(/type .*[0-9A-Z]{5}-[0-9A-Z]{5}/),
    ).toBeVisible();
    await expectAccessible(parent.page);
    expect(csp).toEqual([]);
    await parent.context.close();
  });

  test('every screen reads right to left and passes axe on a phone, in Arabic', async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const phone = await browser.newContext({
      viewport: { width: 375, height: 812 },
    });
    const page = await phone.newPage();
    await withPasskeys(page);
    const csp = watchCsp(page);
    await signUp(page, fresh('arabi'));
    await readInArabic(page);
    const holdsUp = async (path: string) => {
      await page.goto(path);
      await expect(page.locator('h1').first()).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      // Nothing wider than the phone: no sideways scroll.
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(overflow, path).toBeLessThanOrEqual(1);
      await expectAccessible(page);
    };
    for (const path of [
      '/',
      '/badge',
      '/games',
      '/progress',
      '/leaderboard',
      '/friends',
      '/clan',
      '/book',
      '/bookings',
      '/inbox',
      '/family',
      '/claim',
    ]) {
      await holdsUp(path);
    }
    // The team's app has its own settings; its pages borrow English words.
    await page.goto(TEAM_URL);
    await readInArabic(page);
    for (const path of ['/', '/demo', '/join', '/lobby']) {
      await holdsUp(TEAM_URL + path);
    }
    expect(csp).toEqual([]);
    await phone.close();
  });

  test('the inbox and the More menu work on a phone', async ({ browser }) => {
    const phone = await browser.newContext({
      viewport: { width: 375, height: 812 },
    });
    const page = await phone.newPage();
    await withPasskeys(page);
    const csp = watchCsp(page);
    await signUp(page, fresh('inbox'));
    await page.getByText('More', { exact: true }).click();
    await page.getByRole('link', { name: 'Friends' }).click();
    await expect(page).toHaveURL(/\/friends$/);
    // The menu closes once a link is followed.
    await expect(page.getByRole('link', { name: 'My bookings' })).toBeHidden();
    await page.getByRole('link', { name: 'Inbox', exact: true }).click();
    await expect(page.getByText('Nothing new.')).toBeVisible();
    await expectAccessible(page);
    await page.goto('/bookings');
    await expect(page.getByText('No bookings yet.')).toBeVisible();
    await expectAccessible(page);
    expect(csp).toEqual([]);
    await phone.close();
  });

  test('one passkey opens both apps, and old links find their page', async ({
    page,
  }) => {
    const csp = watchCsp(page);
    await withPasskeys(page);
    await signUp(page, fresh('two'));

    // Prices typed when the team's pages were still in this app.
    const prices = () =>
      page.evaluate(() => localStorage.getItem('barq.team.prices.v1'));
    await page.evaluate(() =>
      localStorage.setItem('barq.team.prices.v1', '{"esp32":77}'),
    );
    await page.goto('/staff/workshop/parts');
    await expect(page).toHaveURL(`${TEAM_URL}/workshop/parts`);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Parts and cost' }),
    ).toBeVisible();
    expect(await prices()).toBe('{"esp32":77}');

    // Each app has its own session, for the same account.
    await page.goto(`${TEAM_URL}/venue`);
    await expect(
      page.getByRole('heading', { name: 'This page needs an account' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Sign in with a passkey' }).click();
    await expect(
      page.getByRole('heading', { name: 'This page needs an account' }),
    ).toBeHidden();
    await expect(page.getByLabel('Set-up code')).toBeVisible();
    await page.goto(`${APP_URL}/badge`);
    await expect(page.getByText(/@two_/)).toBeVisible();
    expect(csp).toEqual([]);
  });

  for (const [app, url] of [
    ['players’', APP_URL],
    ['team’s', TEAM_URL],
  ]) {
    test(`the ${app} app registers its service worker`, async ({ page }) => {
      await page.goto(url);
      const scope = await page.evaluate(async () => {
        const registration = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise<null>((resolve) =>
            setTimeout(() => resolve(null), 40_000),
          ),
        ]);
        return registration?.scope ?? null;
      });
      expect(scope).toBe(`${url}/`);
    });
  }
});
