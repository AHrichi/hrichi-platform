import type { GuideId, GuideWords } from '@ah/products/lasertag/domain/gear';

export type GuidesCopy = Readonly<Record<GuideId, GuideWords>>;

/** The guides in English. Drafts until the owner approves them. */
export const GUIDES_EN: GuidesCopy = {
  'open-day': {
    title: 'Open the venue',
    use: 'Every opening day, an hour before the first booking.',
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
    title: 'Run a match',
    use: 'From the players’ arrival to the scores.',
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
    title: 'Close the venue',
    use: 'After the last match.',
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
  'build-blaster': {
    title: 'Build a blaster',
    use: 'The first time, or to replace one.',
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
    title: 'Build a vest',
    use: 'One for each blaster.',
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
    title: 'Load the program',
    use: 'On every new board, and when the program changes.',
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
    title: 'Connect the gateway',
    use: 'So the app hears the kits.',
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
    title: 'Print the shell',
    use: 'One per blaster, and seven sensor cups per vest.',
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
    title: 'Design the shell with Claude and Blender',
    use: 'To change the shape in your own words.',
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
    title: 'Test the range',
    use: 'With the first kit, and after any change to the light.',
    before: ['One blaster, one vest, the gateway', 'A tape measure'],
    steps: [
      'Hang the vest on a chair at chest height, in the arena’s own light.',
      'In the app: Workshop, Gear test, Measure the range. Choose the two numbers.',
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
    title: 'Look after the batteries',
    use: 'Every week, and when a kit gets warm.',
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
    title: 'A kit doesn’t work',
    use: 'Between two matches, or at the workbench.',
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
