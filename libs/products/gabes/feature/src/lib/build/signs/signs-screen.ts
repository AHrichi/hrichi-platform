import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AhButton, AhFoldSection } from '@ah/ui';
import type { ElementKind, Lang } from '@ah/products/gabes/domain';
import type { SignDesign } from '@ah/products/gabes/domain/signs';
import { ParkBoard } from '../../board/park-board';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { BUILD_AR } from '../i18n/build-copy.ar';
import { BUILD_EN } from '../i18n/build-copy.en';
import { BUILD_FR } from '../i18n/build-copy.fr';
import { entryDesign, type GalleryEntry, galleryEntries } from './sign-gallery';
import { dataUrlBlob, readSignFile } from './sign-file';
import { SIGN_COPY, SignI18n } from './sign-i18n';
import { signId, SignStore } from './sign-store';
import { SignThumb } from './sign-thumb';
import { STATION_AR } from './i18n/station-copy.ar';
import { STATION_EN } from './i18n/station-copy.en';
import { STATION_FR } from './i18n/station-copy.fr';
import { badgeDataUrl, newBadge } from '@ah/products/gabes/domain/signs';
import { PageLead } from '../help/page-lead';
import { inParts, More } from '../shared/in-parts';

const STATIONS = { ar: STATION_AR, fr: STATION_FR, en: STATION_EN } as const;
/** The picture on the way in to the station badges. */
const STATION_SAMPLE = badgeDataUrl(newBadge('sample', 1, 'plank-bridge'));

type Group = 'type' | 'activity' | 'element';

const BUILD = { ar: BUILD_AR, fr: BUILD_FR, en: BUILD_EN } as const;

/**
 * The sign designer's front page (ADR-0035, signs addendum): the owner's
 * signs, then every template to start one, by kind of sign, for each
 * activity on the board and for each element of the course.
 */
@Component({
  selector: 'ga-signs-screen',
  imports: [PageLead, AhFoldSection, AhButton, RouterLink, SignThumb, More],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './signs-screen.html',
  styleUrls: ['../build.scss', './signs-screen.scss'],
})
export class SignsScreen {
  protected readonly i18n = inject(SignI18n);
  protected readonly build = inject(BuildI18n);
  protected readonly store = inject(SignStore);
  private readonly buildStore = inject(BuildStore);
  private readonly board = inject(ParkBoard);
  private readonly router = inject(Router);

  protected readonly groups: readonly Group[] = ['type', 'activity', 'element'];
  protected readonly stations = computed(() => STATIONS[this.i18n.lang()]);
  protected readonly stationSample = STATION_SAMPLE;
  protected readonly group = signal<Group>('type');
  protected readonly query = signal('');
  protected readonly confirming = signal<string | null>(null);
  protected readonly message = signal('');

  constructor() {
    void this.store
      .start()
      .then(() =>
        this.store.loadImages(
          this.store
            .designs()
            .flatMap((d) => [d.logo?.imageId, d.photo?.imageId]),
        ),
      );
    if (!this.board.loaded()) void this.board.load();
  }

  private readonly entries = computed(() =>
    galleryEntries(
      this.board.activities(),
      this.buildStore.elements(),
      (kind, lang) => BUILD[lang].elements.kinds[kind as ElementKind] ?? kind,
      (id, lang) => SIGN_COPY[lang].symbols.names[id] ?? id,
    ),
  );

  protected count(g: Group): number {
    return this.entries()[g].length;
  }

  /** The chosen group's templates, each with a preview in the reader's language. */
  protected readonly shown = computed(() => {
    const lang = this.i18n.lang();
    const q = this.query().trim().toLowerCase();
    return this.entries()
      [this.group()].map((entry) => ({
        entry,
        design: entryDesign(entry, this.i18n, {
          id: `preview-${entry.key}`,
          now: '',
          langs: [lang],
        }),
      }))
      .filter(({ design, entry }) => {
        if (!q) return true;
        const hay =
          `${design.name} ${this.i18n.t().types[entry.template.type].name}`.toLowerCase();
        return hay.includes(q);
      });
  });
  protected readonly parts = inParts(this.shown, 8);

  protected typeName(d: SignDesign): string {
    return this.i18n.t().types[d.type].name;
  }

  protected edited(d: SignDesign): string {
    return this.i18n.t().list.edited(this.build.day(d.updatedAt.slice(0, 10)));
  }

  protected langs(d: SignDesign): string {
    return d.langs.map((l: Lang) => l.toUpperCase()).join(' · ');
  }

  protected entryLink(entry: GalleryEntry): string[] {
    return ['/site/signs/new', entry.template.id];
  }

  protected entryQuery(entry: GalleryEntry): Record<string, string> {
    return entry.key === entry.template.id ? {} : { entry: entry.key };
  }

  protected async duplicate(d: SignDesign): Promise<void> {
    const now = new Date().toISOString();
    const copy: SignDesign = {
      ...d,
      id: signId('sign'),
      name: this.i18n.t().list.copyOf(d.name),
      createdAt: now,
      updatedAt: now,
    };
    await this.store.save(copy);
    this.message.set('');
  }

  protected async remove(d: SignDesign): Promise<void> {
    this.confirming.set(null);
    await this.store.remove(d.id);
    this.message.set(this.i18n.t().list.deleted(d.name));
  }

  protected async open(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const parsed = readSignFile(await file.text());
    if (!parsed) {
      this.message.set(this.i18n.t().list.importFailed);
      return;
    }
    // Images get new ids here, so they can't clash with this phone's.
    let design = parsed.design;
    const swap = async (ref: { imageId: string } | null) => {
      const url = ref ? parsed.images[ref.imageId] : undefined;
      if (!ref || !url) return null;
      const { imageId } = await this.store.addImage(dataUrlBlob(url));
      return imageId;
    };
    const logoId = await swap(design.logo);
    const photoId = await swap(design.photo);
    const now = new Date().toISOString();
    design = {
      ...design,
      id: signId('sign'),
      logo: design.logo && logoId ? { ...design.logo, imageId: logoId } : null,
      photo:
        design.photo && photoId ? { ...design.photo, imageId: photoId } : null,
      createdAt: now,
      updatedAt: now,
    };
    await this.store.save(design);
    await this.router.navigate(['/site/signs', design.id]);
  }
}
