/**
 * Real photos of the starter library items (ADR-0037), from Wikimedia
 * Commons under free licences, checked by eye against each item on
 * 2026-12-13. Each is credited where it is shown, as its licence asks:
 * author, licence and a link to its page. CC BY-SA photos stay under that
 * licence (they are only scaled down). Items without a good photo keep
 * their drawing; the owner's own photos always come first.
 */
export interface MaterialPhoto {
  /** `public/library-photos/<file>.jpg`. */
  readonly file: string;
  readonly title: string;
  readonly author: string;
  readonly licence: string;
  /** The photo's page on Wikimedia Commons, with its full licence. */
  readonly source: string;
}

export const MATERIAL_PHOTOS: Readonly<Record<string, MaterialPhoto>> = {
  'lib-anemometer': {
    file: 'lib-anemometer',
    title: 'Digital Handheld Anemometer.jpg',
    author: 'Tpdwkouaa',
    licence: 'CC BY-SA 4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Digital_Handheld_Anemometer.jpg',
  },
  'lib-bow-shackle': {
    file: 'lib-bow-shackle',
    title: 'Bow Shackle.jpg',
    author: 'Eunosfire986',
    licence: 'CC0',
    source: 'https://commons.wikimedia.org/wiki/File:Bow_Shackle.jpg',
  },
  'lib-cable-puller': {
    file: 'lib-cable-puller',
    title: 'Comealong.jpg',
    author: 'PAR',
    licence: 'Public domain',
    source: 'https://commons.wikimedia.org/wiki/File:Comealong.jpg',
  },
  'lib-cement': {
    file: 'lib-cement',
    title: 'Portland cement CEM I 42,5 R (bag).jpg',
    author: 'Krugerr',
    licence: 'CC BY-SA 4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Portland_cement_CEM_I_42,5_R_(bag).jpg',
  },
  'lib-chemical-anchor': {
    file: 'lib-chemical-anchor',
    title: 'Varilla roscada y anclaje químico.jpg',
    author: 'Glwikies',
    licence: 'CC BY-SA 3.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Varilla_roscada_y_anclaje_qu%C3%ADmico.jpg',
  },
  'lib-coach-screw': {
    file: 'lib-coach-screw',
    title: 'Lag screw (06).jpg',
    author: 'Rasbak',
    licence: 'CC BY-SA 3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Lag_screw_(06).jpg',
  },
  'lib-connector-en362': {
    file: 'lib-connector-en362',
    title: 'Carabiner for climbing Petzl ball lock.JPG',
    author: 'Stefan Bellini',
    licence: 'CC0',
    source:
      'https://commons.wikimedia.org/wiki/File:Carabiner_for_climbing_Petzl_ball_lock.JPG',
  },
  'lib-cutting-disc': {
    file: 'lib-cutting-disc',
    title: 'Winkelschleifer Trennscheibe Metall.jpg',
    author: 'Ralf Pfeifer',
    licence: 'CC BY-SA 4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Winkelschleifer_Trennscheibe_Metall.jpg',
  },
  'lib-deck-screw': {
    file: 'lib-deck-screw',
    title: 'Wood screws.jpg',
    author: 'Dmitry Makeev',
    licence: 'CC BY 3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Wood_screws.jpg',
  },
  'lib-dynamometer': {
    file: 'lib-dynamometer',
    title: 'EHP Kranwaage Typ LDN LD.png',
    author: 'Friedmannskalle',
    licence: 'CC BY-SA 4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:EHP_Kranwaage_Typ_LDN_LD.png',
  },
  'lib-electrode-6013': {
    file: 'lib-electrode-7018',
    title: 'Types of welding electrode.jpg',
    author: 'Ghasemimoshref',
    licence: 'CC BY-SA 4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Types_of_welding_electrode.jpg',
  },
  'lib-electrode-7018': {
    file: 'lib-electrode-7018',
    title: 'Types of welding electrode.jpg',
    author: 'Ghasemimoshref',
    licence: 'CC BY-SA 4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Types_of_welding_electrode.jpg',
  },
  'lib-eye-bolt': {
    file: 'lib-eye-bolt',
    title: 'Screw head - Eye bolt.jpg',
    author: 'Contribus',
    licence: 'CC BY-SA 4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Screw_head_-_Eye_bolt.jpg',
  },
  'lib-ferrule': {
    file: 'lib-thimble',
    title: 'Wire rope with thimble and ferrule.jpg',
    author: 'Bernard S. Jansen',
    licence: 'CC BY-SA 2.5',
    source:
      'https://commons.wikimedia.org/wiki/File:Wire_rope_with_thimble_and_ferrule.jpg',
  },
  'lib-gloves': {
    file: 'lib-gloves',
    title: 'Worn leather work gloves 20200225 100655.jpg',
    author: 'el cajon yacht club',
    licence: 'CC BY 2.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Worn_leather_work_gloves_20200225_100655.jpg',
  },
  'lib-ground-anchor': {
    file: 'lib-ground-anchor',
    title: 'Classic screw piles.jpg',
    author: 'Sandra Thornton',
    licence: 'CC BY-SA 4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Classic_screw_piles.jpg',
  },
  'lib-harness': {
    file: 'lib-harness',
    title: 'Baudrier.jpg',
    author: 'Savant-fou',
    licence: 'CC BY-SA 3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Baudrier.jpg',
  },
  'lib-helmet': {
    file: 'lib-helmet',
    title: 'Climbing helmet Petzl Meteor - 3.jpg',
    author: 'Malis',
    licence: 'Public domain',
    source:
      'https://commons.wikimedia.org/wiki/File:Climbing_helmet_Petzl_Meteor_-_3.jpg',
  },
  'lib-hex-bolt': {
    file: 'lib-hex-bolt',
    title:
      'Late 1900s zinc plated M12 8 G hex head machine bolt and nut by ESKA GmbH Automotive Germany view 1.jpg',
    author: 'R. Henrik Nilsson',
    licence: 'CC BY 4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Late_1900s_zinc_plated_M12_8_G_hex_head_machine_bolt_and_nut_by_ESKA_GmbH_Automotive_Germany_view_1.jpg',
  },
  'lib-lanyard': {
    file: 'lib-lanyard',
    title: 'ViaFerrataLanyardPetzlScorpio.jpg',
    author: 'Ismith',
    licence: 'CC BY-SA 3.0',
    source:
      'https://commons.wikimedia.org/wiki/File:ViaFerrataLanyardPetzlScorpio.jpg',
  },
  'lib-plank': {
    file: 'lib-plank',
    title: 'Stack of wooden planks - close-up 02.jpg',
    author: 'David r jenkins',
    licence: 'CC BY-SA 4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Stack_of_wooden_planks_-_close-up_02.jpg',
  },
  'lib-rebar': {
    file: 'lib-rebar',
    title: 'A bunch of rebar up close.jpg',
    author: 'W.carter',
    licence: 'CC BY-SA 4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:A_bunch_of_rebar_up_close.jpg',
  },
  'lib-rope-cutter': {
    file: 'lib-rope-cutter',
    title: 'Cable rope cutter.jpg',
    author: 'carlislehvac (Flickr)',
    licence: 'CC BY 2.0',
    source: 'https://commons.wikimedia.org/wiki/File:Cable_rope_cutter.jpg',
  },
  'lib-round-sling': {
    file: 'lib-round-sling',
    title: 'Round sling steel multifilament.jpg',
    author: 'Lhennen',
    licence: 'CC BY-SA 4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Round_sling_steel_multifilament.jpg',
  },
  'lib-static-rope': {
    file: 'lib-static-rope',
    title: 'Kernmantle climbing rope dynamic Sterling 10.7mm cut end.jpg',
    author: 'David J. Fred',
    licence: 'CC BY-SA 3.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Kernmantle_climbing_rope_dynamic_Sterling_10.7mm_cut_end.jpg',
  },
  'lib-thimble': {
    file: 'lib-thimble',
    title: 'Wire rope with thimble and ferrule.jpg',
    author: 'Bernard S. Jansen',
    licence: 'CC BY-SA 2.5',
    source:
      'https://commons.wikimedia.org/wiki/File:Wire_rope_with_thimble_and_ferrule.jpg',
  },
  'lib-threaded-rod': {
    file: 'lib-threaded-rod',
    title: 'Threaded rods of different sizes.png',
    author: 'Taylor 49',
    licence: 'CC BY-SA 4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Threaded_rods_of_different_sizes.png',
  },
  'lib-torque-wrench': {
    file: 'lib-torque-wrench',
    title: 'Click-torque-wrench.jpg',
    author: 'Heron2',
    licence: 'CC BY-SA 3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Click-torque-wrench.jpg',
  },
  'lib-turnbuckle': {
    file: 'lib-turnbuckle',
    title: 'Turnbuckles.jpg',
    author: 'Ted Major from Tuscaloosa, Ala., USA',
    licence: 'CC BY-SA 2.0',
    source: 'https://commons.wikimedia.org/wiki/File:Turnbuckles.jpg',
  },
  'lib-wire-rope-6x19': {
    file: 'lib-wire-rope-6x19',
    title: 'Steel wire rope on a drum.jpg',
    author: 'W.carter',
    licence: 'CC0',
    source:
      'https://commons.wikimedia.org/wiki/File:Steel_wire_rope_on_a_drum.jpg',
  },
};

export function photoFor(itemId: string): MaterialPhoto | null {
  return MATERIAL_PHOTOS[itemId] ?? null;
}

export function photoUrl(photo: MaterialPhoto): string {
  return `/library-photos/${photo.file}.jpg`;
}
