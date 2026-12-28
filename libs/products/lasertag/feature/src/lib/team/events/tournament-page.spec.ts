import { RouterTestingHarness } from '@angular/router/testing';
import {
  drawGames,
  type Tournament,
  withScore,
} from '@ah/products/lasertag/domain/tournament';
import {
  announced,
  field,
  page,
  press,
  pressable,
  seen,
  shows,
  type,
  write,
} from '../../testing/evenings';
import { asManager } from '../../testing/fake-backend';

/** Saturday 1 May 2027; the cup starts a week later, at 19:00. */
beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-05-01T10:00:00Z') });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function cupNight() {
  const v = await asManager();
  const id = await announced(v, v.token, {
    kind: 'tournament',
    title: 'Cup night',
  });
  return { ...v, id, url: `/staff/venue/events/${id}/tournament` };
}

const cup = (
  format: Tournament['format'],
  teams: readonly string[],
): Tournament => ({
  v: 1,
  format,
  teams: [...teams],
  start: '2027-05-08T18:00:00.000Z',
  gameMin: 8,
  breakMin: 4,
  games: drawGames(format, teams.length, 7),
});

const names = (h: RouterTestingHarness) =>
  [...(h.routeNativeElement?.querySelectorAll('.teams li span') ?? [])].map(
    seen,
  );

/** Pastes a list copied from a message. */
function paste(h: RouterTestingHarness, list: string) {
  const event = new Event('paste', { cancelable: true });
  Object.assign(event, { clipboardData: { getData: () => list } });
  field(h, '#team-name').dispatchEvent(event);
  h.detectChanges();
}

describe('the tournament', () => {
  it('takes the teams, draws the games and keeps the scores', async () => {
    const { service, id, url } = await cupNight();
    const stored = async () => (await service.tournament(null, id)).tournament;
    const h = await RouterTestingHarness.create(`/staff/venue/events/${id}`);
    await press(h, 'Open the tournament');
    await shows(h, 'Three teams at least.');
    expect(pressable(h, 'Draw the games')).toHaveProperty('disabled', true);

    write(h, '#team-name', 'Les Aigles');
    field(h, '#team-name').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }),
    );
    await shows(h, '1 team');
    paste(h, 'Falcons\nTigers; les aigles\n');
    expect(names(h)).toEqual(['Les Aigles', 'Falcons', 'Tigers']);
    expect(page(h)).toContain('This team is already on the list.');
    // Three games of eight minutes, four between them: 32 minutes.
    expect(page(h)).toMatch(/3 games, one after another\..*(19|7):32/);

    // The names wait on this device for whoever comes back later.
    await h.navigateByUrl('/staff/venue');
    await h.navigateByUrl(url);
    await shows(h, '3 teams');

    // Too long to be a game: not while it is typed, and put right after.
    type(h, '#game-minutes', '90');
    expect(pressable(h, 'Draw the games')).toHaveProperty('disabled', true);
    write(h, '#game-minutes', '90');
    expect(field(h, '#game-minutes').value).toBe('30');
    write(h, '#game-minutes', '8');
    await press(h, 'Draw the games');
    await shows(h, 'Game 1 · League');
    expect((await stored())?.games).toHaveLength(3);

    write(h, '#score-a', '12');
    write(h, '#score-b', '9');
    await press(h, 'Save the score');
    await shows(h, 'Game 2 · League');
    expect(page(h)).toContain('Saved.');
    expect((await stored())?.games[0].score).toEqual([12, 9]);
    // The next game starts from nothing.
    expect(field(h, '#score-a').value).toBe('0');

    // A wrong score is taken back.
    h.routeNativeElement?.querySelector<HTMLElement>('button.game')?.click();
    await shows(h, 'Game 1 · League');
    expect(field(h, '#score-a').value).toBe('12');
    await press(h, 'Take the score back');
    await vi.waitFor(async () =>
      expect((await stored())?.games[0].score).toBeNull(),
    );

    // Drawing again keeps the teams, and only after a question.
    await press(h, 'Draw again');
    await shows(h, 'The games and every score go away.');
    await press(h, 'Draw again');
    await shows(h, 'How they play');
    expect(names(h)).toEqual(['Les Aigles', 'Falcons', 'Tigers']);
    expect(await stored()).toBeNull();
  }, 20_000);

  it('needs a winner in a cup game, and says who won in the end', async () => {
    const { service, token, id, url } = await cupNight();
    const drawn = cup('knockout', ['Foxes', 'Bears', 'Owls']);
    await service.saveTournament(token, id, { rev: 0, tournament: drawn });
    const h = await RouterTestingHarness.create(url);
    await shows(h, 'Write a score');
    write(h, '#score-a', '4');
    write(h, '#score-b', '4');
    expect(page(h)).toContain('This game needs a winner.');
    expect(pressable(h, 'Save the score')).toHaveProperty('disabled', true);
    write(h, '#score-a', '5');
    await press(h, 'Save the score');
    await shows(h, 'Final');
    await vi.waitFor(() => {
      h.detectChanges();
      expect(field(h, '#score-b').value).toBe('0');
    });
    write(h, '#score-b', '3');
    await press(h, 'Save the score');
    await shows(h, 'won the tournament');
    expect(page(h)).toMatch(/(Foxes|Bears|Owls) won the tournament/);
  }, 20_000);

  it('shows what another phone wrote first, and loses nothing', async () => {
    const { service, token, id, url } = await cupNight();
    const drawn = cup('league', ['Foxes', 'Bears', 'Owls']);
    await service.saveTournament(token, id, { rev: 0, tournament: drawn });
    const h = await RouterTestingHarness.create(url);
    await shows(h, 'Game 1 · League');

    const [first] = drawn.games;
    await service.saveTournament(token, id, {
      rev: 1,
      tournament: withScore(drawn, first.id, [7, 2]),
    });
    write(h, '#score-a', '1');
    await press(h, 'Save the score');
    await shows(h, 'Someone saved a score first.');
    await shows(h, 'Game 2 · League');
    expect(page(h)).toContain('7 – 2');

    write(h, '#score-a', '3');
    await press(h, 'Save the score');
    await shows(h, 'Game 3 · League');
    const { tournament } = await service.tournament(null, id);
    expect(tournament?.games.map((g) => g.score)).toEqual([
      [7, 2],
      [3, 0],
      null,
    ]);
  }, 20_000);

  it('warns when the last game ends after the evening', async () => {
    const { url } = await cupNight();
    const h = await RouterTestingHarness.create(url);
    await shows(h, 'Three teams at least.');
    paste(h, Array.from({ length: 7 }, (_, i) => `Team ${i + 1}`).join('\n'));
    // Six teams or more: groups first.
    await shows(h, 'Small groups first');
    expect(page(h)).not.toContain('That is after the end of the event');
    await press(h, 'League');
    await shows(h, '21 games');
    expect(page(h)).toMatch(/after the end of the event, at (22|10):00/);
  }, 20_000);
});
