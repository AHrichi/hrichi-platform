import type { GuideId, GuideWords } from '@ah/products/lasertag/domain/gear';
import type { Piece } from './filled/filled';

export type GuideStepsCopy = Readonly<
  Record<GuideId, Omit<GuideWords, 'title' | 'use'>>
>;

/**
 * What each guide asks for, step by step; its name is in `guide-names`.
 * Drafts until the owner approves them.
 */
const GUIDES_EN: GuideStepsCopy = {
  'open-day': {
    before: [
      'You have the keys and the counter’s computer',
      'The kits charged overnight, with someone in the building',
    ],
    steps: [
      'Walk the whole arena with the lights on. Clear the floor and open every exit once.',
      'Switch on the kits one by one. Every vest and blaster shows a light.',
      'Plug in the gateway. In the app: Workshop, Gear test, Connect. Every kit must be in the list.',
      'Press Test for each kit: it lights up and buzzes. Put a kit that fails in Repair, on the Venue page.',
      'Open Today. Compare the bookings with the kits that are ready.',
      'On the Counter page open the session, then the lobby screen on the TV.',
    ],
    check: [
      'Every exit is free',
      'Two kits are spare',
      'The first-aid box is at the counter',
    ],
    never: [
      'Open with a blocked exit',
      'Hand out a kit with a swollen, hot or damaged battery',
    ],
  },
  'run-match': {
    before: [
      'A session is open on the Counter page',
      'For players under 18, the consent your lawyer asked for is signed',
    ],
    steps: [
      'Check in each player: scan the badge or make a guest, then scan the vest’s sticker.',
      'Help with the vest. Nothing may cover the sensors: no hair, scarf or jacket.',
      'Say the rules: no running into people, no climbing, no touching. A blinking red vest is out for a few seconds.',
      'Choose the mode, the minutes and “Real gear”, then start.',
      'Stay where you see the arena. To stop everything, press “End the match now”: every blaster locks.',
      'Read the scores together on the lobby screen, then release each vest.',
    ],
    check: [
      'Everyone is out of the arena',
      'Every vest and blaster is back on its hook',
    ],
    never: [
      'Start while someone is in the arena without a vest',
      'Leave the counter during a match',
    ],
  },
  'close-day': {
    before: ['The last players have left'],
    steps: [
      'Release every vest on the Counter page and close the session.',
      'Wipe the vests and the grips with a cloth and mild soap. No spray on the sensors.',
      'Look at each kit: cracks, loose wires, a warm battery. Put what fails in Repair.',
      'Switch every kit off, then plug it in to charge on a hard surface, away from fabric.',
      'Walk the arena once more, then lights, exits, alarm.',
    ],
    check: ['Every kit is off or charging', 'Nobody is left inside'],
    never: [
      'Charge a damaged battery',
      'Leave kits charging in an empty building',
    ],
  },
  'run-tournament': {
    before: [
      'The event is announced, with its day, place and price',
      'The arena is up, and someone walked round it',
      'Every kit is charged, and two are spare',
      'For players under 18, the consent your lawyer asked for is signed',
    ],
    steps: [
      'Welcome the teams. Each player makes an account on their own phone, or plays as a guest: their stats follow them.',
      'In the app: Venue, Events, your tournament. Write the teams, then draw the games.',
      'Say the rules to everybody at once, with the house rule: no shooting at someone inside their base.',
      'Give each team a short practice game, so nobody learns during a game that counts.',
      'Call the next two teams five minutes before. Check them in, run the match, then write the score.',
      'Take a break every hour: water, batteries, a walk round the arena.',
      'Play the final. Give the prize in front of everybody.',
      'Show the players their stats, and how to follow your events: the next one then reaches their phone.',
    ],
    check: [
      'Every score is written',
      'Every vest and blaster is back',
      'You wrote down what went wrong, and how long a game really took',
    ],
    never: [
      'Change the rules after the first game',
      'Let someone play hurt, or without a vest',
      'Take a photo of a child without the parents’ yes',
    ],
  },
  'arena-up': {
    before: [
      'The owner of the place said yes in writing, and a professional has seen how the arena stands',
      'The drawing is saved, and you have its list from “What to buy”',
      'Less wind than your number is announced for the whole evening',
      'Three people or more, gloves and a tape measure',
    ],
    steps: [
      'Walk the place. Take away stones and glass, and look for holes and edges to trip on.',
      'Measure the rectangle and mark its corners. Both diagonals must be the same length.',
      'Mark the ways out. Nothing may stand in front of them, inside or outside.',
      'Stand each post with its brace, then put its weights on. Push it: it must not move.',
      'Hang the cloth with the elastic ties, one side after the other. Leave the ways out open.',
      'Place the walls, the towers and the barrels as on the drawing. Weigh down their feet.',
      'Put up the lamps, the exit signs and the extinguishers. Plug everything in behind the 30 mA breaker and press its test button.',
      'Walk every path. Then switch the power off: the safety lamps must still show the ways out.',
    ],
    check: [
      'Each way out opens with one hand',
      'Nothing sharp at the height of a face or a hand',
      'One person watches the wind the whole evening',
      'Everyone in the team knows the numbers: 190 for an ambulance, 198 for civil protection',
    ],
    never: [
      'Let anyone in before the walk round',
      'Drive a stake in without asking what is buried there',
      'Stay up when the wind passes your number: everybody out, then the cloth comes down',
    ],
  },
  'arena-down': {
    before: ['Everybody else is out', 'The kits are back in their boxes'],
    steps: [
      'Switch the power off at the breaker and roll up the cables. Keep a hand lamp each.',
      'Take the cloth down first, the top before the sides: without cloth, the wind has nothing to push.',
      'Carry out the barrels, the walls and the towers.',
      'Take the weights off one post, lay it down, then go to the next one.',
      'Count everything against the list, and write down what broke.',
      'Dry the cloth before you fold it, or it rots.',
      'Walk the place once more with a lamp. Leave nothing.',
    ],
    check: [
      'The list is complete',
      'The place is as you found it: take a photo',
    ],
    never: [
      'Take the weights off while the cloth still hangs',
      'Rush because it is late: that is when people get hurt',
    ],
  },
  'measure-light': {
    before: [
      'One kit that works, and the gateway',
      'A phone with a free light meter app',
      'A tape measure',
    ],
    steps: [
      'After sunset, in the app: Workshop, Gear test. Put the vest 5 metres away and count twenty shots.',
      'Go back 5 metres at a time, until fewer than eighteen of twenty count. Keep the last good distance.',
      'Type that distance on “Sun and shade”. The table now speaks about your own gear.',
      'Come back at the hour you want to play. Lay the phone flat in the middle, screen up: that number is the light, in lux.',
      'Do the same in each corner and at the ways out. The highest number counts.',
      'Count twenty shots again at that hour, with the sun on the vest. Compare with the table.',
    ],
    check: [
      'Shots count as far as the longest open line of your drawing',
      'A hit from the side counts too',
    ],
    never: [
      'Promise a game by day before you tested at that hour',
      'Trust one day: clouds change everything',
    ],
  },
  'build-blaster': {
    before: [
      'The parts of the Parts page and the Wiring page open',
      'A soldering iron, a multimeter, heat-shrink tube, glasses',
      'The battery stays out until the last step',
    ],
    steps: [
      'Load the program on the bare board first (guide “Load the program”). If it doesn’t start, you know it isn’t your wiring.',
      'The LED’s way: battery plus, 15 Ω, the LED’s long leg; short leg to the transistor’s drain; source to ground.',
      'Pin 4 to the transistor’s gate through 100 Ω, and 100 kΩ from the gate to ground: the light stays off while the board starts.',
      'Trigger between pin 5 and ground. Reload button between pin 6 and ground.',
      'Buzzer on pin 7 and motor on pin 15, each through its own transistor, with a diode across each, stripe towards plus.',
      'The colour light: DIN to pin 16, power from 5 V, ground.',
      'Two 100 kΩ resistors in a row from battery plus to ground; pin 1 between them.',
      'With the multimeter: no contact between plus and ground, on the battery side and on the 5 V side.',
      'Connect the charger board, the switch and the battery. Switch on: the light blinks amber, because it doesn’t hear a gateway yet.',
      'Close the shell with four M3 screws. Don’t pinch a wire.',
    ],
    check: [
      'On “Gear test” the blaster appears with its number',
      'Test makes it buzz; through a phone’s camera the LED glows for an instant',
      'After ten minutes nothing is warm',
    ],
    never: [
      'Solder with the battery connected',
      'Look into the LED from close up while it fires',
      'Paint it black or grey, or make it look like a real weapon',
    ],
  },
  'build-vest': {
    before: [
      'Seven sensors, four 100 Ω resistors, four 4.7 µF capacitors',
      'Seven printed sensor cups',
      'The battery stays out until the last step',
    ],
    steps: [
      'Load the program “vest” on the bare board (guide “Load the program”).',
      'Learn the sensor’s legs from its data sheet: OUT, ground, power. Seen from the round side, left to right. Check it: a wrong order kills the sensor.',
      'Four groups: head 1 sensor, front 2, back 2, shoulders 2. In a group join the same legs together.',
      'Power each group from the board’s 3.3 V pin through 100 Ω, with 4.7 µF from power to ground close to the sensors. Never 5 V.',
      'The OUT wires: head to pin 4, front to 5, back to 6, shoulders to 17.',
      'Sew the cups on the bib and push the sensors in, round side out.',
      'Buzzer on pin 7, motor on pin 15 (as on the blaster), the eight lights on pin 16.',
      'Battery reading on pin 1, then the multimeter: no contact between plus and ground.',
      'Connect the charger board, the switch and the battery, and close the box.',
    ],
    check: [
      'On “Gear test” the vest appears with its number',
      'A blaster hits each of the four groups, one after the other',
      'Nothing hard or sharp touches the player',
    ],
    never: [
      'Feed the sensors with 5 V',
      'Put the battery against the body without a hard box',
    ],
  },
  'load-firmware': {
    before: [
      'A computer and a USB cable that carries data',
      'PlatformIO, from platformio.org (free)',
    ],
    steps: [
      'Get the project’s code and open the folder apps/lasertag-gear/firmware.',
      'Plug the board in.',
      'Type: pio run -e blaster -t upload. For a vest or the gateway put vest or gateway.',
      'Type: pio device monitor -b 460800',
      'In the monitor type: unit 7 and Enter. The blaster and the vest of a kit have the same number. The gateway has none.',
      'Put a sticker on it: B-07 or V-07.',
    ],
    check: ['After a restart the monitor says “BARQ unit 7”'],
    never: ['Give two kits the same number'],
  },
  'connect-gateway': {
    before: [
      'A board with the program “gateway”',
      'Chrome or Edge on the counter’s computer',
    ],
    steps: [
      'Plug the gateway in, high up and away from metal.',
      'In the app: Workshop, Gear test, Connect. Choose the board in the browser’s list.',
      'Switch on a kit. It appears within a few seconds.',
      'Press Test: the kit lights up and buzzes.',
      'On the Counter page choose “Real gear” for the next match.',
    ],
    check: ['Every kit that is on is in the list'],
    never: [
      'Close the app’s tab during a match: the blasters stop after five seconds',
    ],
  },
  'print-shell': {
    before: [
      'Every check in the 3D studio is green',
      'PETG in a bright colour',
      'You measured your own battery, board and lens',
    ],
    steps: [
      'In the 3D studio save each part for the printer.',
      'Open them in your slicer. They already lie flat: keep them so, without supports.',
      'Set layers of 0.2 mm, four walls, 20 % infill.',
      'Print the lens tube and the LED cap first and try your lens in them.',
      'Print the two halves, then the trigger and the cups.',
      'Smooth the edges a hand touches.',
      'Try everything in the shell without glue before you solder.',
    ],
    check: [
      'The trigger moves and comes back',
      'No sharp edge anywhere',
      'It looks like a toy from ten metres',
    ],
    never: [
      'Print it in black, grey or a metal colour',
      'Give it the shape of a real weapon',
    ],
  },
  'blender-claude': {
    before: [
      'Claude Desktop, any plan. It doesn’t work from claude.ai in a browser',
      'Blender. Read on its page which version the connector needs',
    ],
    steps: [
      'In Claude Desktop open the connectors, search for Blender and add it.',
      'Open blender.org/lab/mcp-server. Drag its install link into Blender’s window, allow the repository, then drag the link once more.',
      'In Blender: Edit, Preferences, Add-ons, BlenderMCP, start the server. Do this each time you open Blender.',
      'In the 3D studio choose your sizes, save the shell file and the Blender script.',
      'In Blender’s Scripting tab open the script, write the shell file’s full path after FILE, and run it. The six parts appear.',
      'Copy the text from the 3D studio into Claude and add your idea.',
      'Go in small steps and look at each. Undo works as usual.',
      'Export a part as STL for the printer, or the blaster as GLB and open it in the 3D studio.',
    ],
    check: [
      'Walls are still at least 2 mm',
      'The battery, the board and the lens still fit',
      'It still looks like a toy',
    ],
    never: [
      'Let it run on a file you can’t lose: Claude writes code that Blender runs. Save a copy first',
      'Ask for the shape of a real weapon',
    ],
  },
  'range-test': {
    before: ['One blaster, one vest, the gateway', 'A tape measure'],
    steps: [
      'Hang the vest on a chair at chest height, in the arena’s own light.',
      'In the app: Workshop, Gear test, Measure the range. Choose the two numbers. With only one kit, first give its vest another number: a vest ignores the blaster with its own number.',
      'At 5 metres press Start and fire twenty times. Keep the result.',
      'Do it again at 10, 15, 20 metres, as far as the arena goes.',
      'Do it with the vest turned away: there should be no hits.',
      'Fire from one step to the side, then two: this is how wide the light is.',
    ],
    check: [
      'At the longest distance of your arena, at least 18 of 20 hit',
      'Nothing hits through a wall or by reflection',
    ],
    never: ['Put more current through the LED than its data sheet allows'],
  },
  'battery-care': {
    before: ['A metal or ceramic tray', 'A lithium-safe bag or a sand bucket'],
    steps: [
      'Look at each battery: no swelling, no dent, wrapper whole.',
      'Charge only with the kit’s own charger board.',
      'Take out a battery that gets hot, smells or swells. Put it outside, in the sand.',
      'For a long break, store at about half charge, in a cool place.',
      'Bring old ones to a battery collection point.',
    ],
    check: [
      'Every battery has its protection circuit',
      'No loose cell in a drawer',
    ],
    never: [
      'Charge below freezing or in the sun',
      'Pierce, crush or solder on a cell',
      'Throw one in the bin',
    ],
  },
  'broken-kit': {
    before: ['Its state is “Repair” on the Venue page'],
    steps: [
      'No light at all: charge it for ten minutes, then try the switch.',
      'Blinks amber: it doesn’t hear the gateway. Is the gateway plugged in?',
      'White light: it has no number. Follow “Load the program” from step 4.',
      'Fires but never hits: clean the lens, then try another vest. If the other vest works, the first vest has the fault.',
      'One side of a vest is deaf: that group’s wire or sensor. Measure 3.3 V on it.',
      'Still broken: write the fault on a tag and give the player a spare kit.',
    ],
    check: [
      'After the repair, test all four sensor groups',
      'Its state is “Ready” again',
    ],
    never: ['Open a kit while it is charging'],
  },
};

export const GUIDE_STEPS: Piece<GuideStepsCopy> = {
  id: 'guides',
  en: GUIDES_EN,
};
