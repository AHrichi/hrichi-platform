import {
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { Localized } from '@ah/products/gabes/domain';
import {
  BUTTON_TARGETS,
  type ButtonTarget,
  CUSTOM_LAYOUTS,
  type CustomItem,
  type CustomLayout,
  type CustomSection,
  customName,
  isCustomId,
  MAX_CUSTOM_ITEMS,
  MAX_CUSTOM_SECTIONS,
  newCustomId,
  SECTION_ALIGNS,
  SECTION_SPACES,
  SECTION_TEMPLATES,
  SECTION_TONES,
  SECTION_WIDTHS,
  type SectionKey,
  type SectionSetting,
  type SectionStyle,
  type SectionTemplateId,
  type SeasonId,
  SEASONS,
  sectionFromTemplate,
  SITE_CORNERS,
  SITE_FONTS,
  type SiteDesign,
  type SiteImage,
  type SiteLayout,
  styleOf,
} from '@ah/products/gabes/domain/site';
import {
  AhButton,
  AhFoldSection,
  AhReorderList,
  AhSegmentedControl,
  AhSwitch,
} from '@ah/ui';
import { ImageField } from './image-field';
import { LocField } from './loc-field';
import { WebsiteI18n } from './website-i18n';

const EMPTY: Localized = { ar: '', fr: '', en: '' };

/** What the palette's drag carries, so a stray drag isn't taken. */
const DRAG_TYPE = 'application/x-gabes-section';

/**
 * The website's page builder (ADR-0042): the home page's sections in
 * order, moved by dragging a handle (mouse, pen or touch), the arrow
 * keys or the arrow buttons; ready-made sections dragged in from the
 * palette or added with a tap; and, for the section picked, its look
 * and, if it is the owner's own, its words, photo, cards and button. A
 * sketch of the page beside it follows every change.
 *
 * It edits only `layout`: the Website page keeps the draft and saves it.
 */
@Component({
  selector: 'ga-page-builder',
  imports: [
    AhButton,
    AhFoldSection,
    AhReorderList,
    AhSegmentedControl,
    AhSwitch,
    ImageField,
    LocField,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './page-builder.html',
  styleUrl: './page-builder.scss',
})
export class PageBuilder {
  readonly layout = input.required<SiteLayout>();
  /** The season the site shows now, for the sketch's colours. */
  readonly season = input<SeasonId>('none');
  /** The park's numbers: a WhatsApp or call button needs one. */
  readonly contact = input<{
    readonly whatsapp: string;
    readonly phone: string;
  }>({
    whatsapp: '',
    phone: '',
  });
  readonly layoutChange = output<SiteLayout>();

  protected readonly copy = inject(WebsiteI18n);
  protected readonly b = computed(() => this.copy.t().builder);

  private readonly pageList = viewChild<ElementRef<HTMLElement>>('pageList');
  private readonly inspector = viewChild<ElementRef<HTMLElement>>('inspector');

  /** The section being edited, by id. */
  protected readonly picked = signal<SectionKey | null>(null);
  protected readonly notice = signal('');
  /** While a ready-made section is dragged over the page: where it'd go. */
  protected readonly dropIndex = signal<number | null>(null);
  protected readonly dropTop = signal(0);

  protected readonly templates = SECTION_TEMPLATES;
  protected readonly maxItems = MAX_CUSTOM_ITEMS;

  /** Every section but the hero, which stays first. */
  protected readonly rest = computed(() => this.layout().sections.slice(1));
  protected readonly ownCount = computed(
    () => this.layout().sections.filter((s) => s.custom).length,
  );
  protected readonly full = computed(
    () => this.ownCount() >= MAX_CUSTOM_SECTIONS,
  );

  protected readonly current = computed(
    () => this.layout().sections.find((s) => s.id === this.picked()) ?? null,
  );

  /** The sketch's colours: the season's, as the site will show them. */
  protected readonly look = computed(() => SEASONS[this.season()]);

  // ------------------------------------------------------------ options --

  private options<T extends string>(
    values: readonly T[],
    names: Readonly<Record<T, string>>,
  ): { value: T; label: string }[] {
    return values.map((value) => ({ value, label: names[value] }));
  }

  protected readonly fontOptions = computed(() =>
    this.options(SITE_FONTS, this.b().fonts),
  );
  protected readonly cornerOptions = computed(() =>
    this.options(SITE_CORNERS, this.b().cornerKinds),
  );
  protected readonly widthOptions = computed(() =>
    this.options(SECTION_WIDTHS, this.b().widths),
  );
  protected readonly spaceOptions = computed(() =>
    this.options(SECTION_SPACES, this.b().spaces),
  );
  protected readonly alignOptions = computed(() =>
    this.options(SECTION_ALIGNS, this.b().aligns),
  );
  protected readonly layoutOptions = computed(() =>
    this.options(CUSTOM_LAYOUTS, this.b().layouts),
  );
  protected readonly tones = SECTION_TONES;
  protected readonly targets = BUTTON_TARGETS;

  // -------------------------------------------------------------- names --

  /** A section's name in the list: the built-in name, or its title. */
  protected readonly nameOf = (s: SectionSetting): string => {
    if (s.custom) {
      return (
        customName(s.custom, this.copy.lang()) ||
        this.b().layouts[s.custom.layout]
      );
    }
    return isCustomId(s.id) ? s.id : this.copy.t().layout.sections[s.id];
  };
  protected readonly styleOf = styleOf;
  protected readonly moved = (name: string, position: number) =>
    // The hero is section 1: the list starts at 2.
    this.b().moved(name, position + 1);

  // ---------------------------------------------------------- changing --

  private emit(change: Partial<SiteLayout>): void {
    this.layoutChange.emit({ ...this.layout(), ...change });
  }

  private setSections(sections: readonly SectionSetting[]): void {
    this.emit({ sections: [...sections] });
  }

  private update(
    id: SectionKey,
    change: (s: SectionSetting) => SectionSetting,
  ): void {
    this.setSections(
      this.layout().sections.map((s) => (s.id === id ? change(s) : s)),
    );
  }

  protected reorder(rest: readonly SectionSetting[]): void {
    const [hero] = this.layout().sections;
    if (hero) this.setSections([hero, ...rest]);
  }

  protected setDesign(change: Partial<SiteDesign>): void {
    this.emit({ design: { ...this.layout().design, ...change } });
  }

  protected setVisible(id: SectionKey, visible: boolean): void {
    this.update(id, (s) => ({ ...s, visible }));
  }

  protected setStyle(id: SectionKey, change: Partial<SectionStyle>): void {
    this.update(id, (s) => ({ ...s, style: { ...styleOf(s), ...change } }));
  }

  protected setCustom(id: SectionKey, change: Partial<CustomSection>): void {
    this.update(id, (s) =>
      s.custom ? { ...s, custom: { ...s.custom, ...change } } : s,
    );
  }

  protected setLayout(id: SectionKey, layout: CustomLayout): void {
    const s = this.current();
    if (!s?.custom) return;
    // Cards need at least one: start the owner off with three.
    const items =
      layout === 'cards' && s.custom.items.length === 0
        ? sectionFromTemplate('highlights').custom.items
        : s.custom.items;
    this.setCustom(id, { layout, items });
  }

  protected setItem(
    id: SectionKey,
    index: number,
    change: Partial<CustomItem>,
  ): void {
    const s = this.current();
    if (!s?.custom) return;
    this.setCustom(id, {
      items: s.custom.items.map((it, i) =>
        i === index ? { ...it, ...change } : it,
      ),
    });
  }

  protected addItem(id: SectionKey): void {
    const s = this.current();
    if (!s?.custom || s.custom.items.length >= MAX_CUSTOM_ITEMS) return;
    this.setCustom(id, {
      items: [...s.custom.items, { title: EMPTY, body: EMPTY, image: null }],
    });
  }

  protected removeItem(id: SectionKey, index: number): void {
    const s = this.current();
    if (!s?.custom) return;
    this.setCustom(id, {
      items: s.custom.items.filter((_, i) => i !== index),
    });
  }

  protected setButton(id: SectionKey, on: boolean): void {
    this.setCustom(id, {
      button: on
        ? {
            label: { fr: 'Réserver', ar: 'احجز', en: 'Book' },
            target: 'book',
            url: '',
          }
        : null,
    });
  }

  protected changeButton(
    id: SectionKey,
    change: Partial<NonNullable<CustomSection['button']>>,
  ): void {
    const button = this.current()?.custom?.button;
    if (button) this.setCustom(id, { button: { ...button, ...change } });
  }

  protected targetOf(event: Event): ButtonTarget {
    return (event.target as HTMLSelectElement).value as ButtonTarget;
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  /** A WhatsApp or call button with no number to call: the site hides it. */
  protected noNumber(target: ButtonTarget): boolean {
    const c = this.contact();
    return (
      (target === 'whatsapp' && !c.whatsapp.trim()) ||
      (target === 'phone' && !c.phone.trim())
    );
  }

  protected badUrl(url: string): boolean {
    return !/^https:\/\/\S+$/.test(url);
  }

  protected image(img: SiteImage | null): SiteImage | null {
    return img;
  }

  // ------------------------------------------------- adding and removing --

  /**
   * Adds a ready-made section at `at` (a place in the whole list, after
   * the hero), or after the one being edited, or at the end.
   */
  protected add(template: SectionTemplateId, at?: number): void {
    if (this.full()) {
      this.notice.set(this.b().full);
      return;
    }
    const sections = [...this.layout().sections];
    const id = newCustomId(sections.map((s) => s.id));
    const made: SectionSetting = {
      id,
      visible: true,
      ...sectionFromTemplate(template),
    };
    const after = sections.findIndex((s) => s.id === this.picked());
    const place = Math.max(
      1,
      Math.min(
        sections.length,
        at ?? (after >= 0 ? after + 1 : sections.length),
      ),
    );
    sections.splice(place, 0, made);
    this.setSections(sections);
    this.pick(id);
    this.notice.set(this.b().added(this.b().templates[template].name));
  }

  protected duplicate(id: SectionKey): void {
    const sections = [...this.layout().sections];
    const i = sections.findIndex((s) => s.id === id);
    const s = sections[i];
    if (!s?.custom || this.full()) {
      if (this.full()) this.notice.set(this.b().full);
      return;
    }
    const copyId = newCustomId(sections.map((x) => x.id));
    const lang = this.copy.lang();
    const title = { ...s.custom.title };
    title[lang] = this.b().copyOf(customName(s.custom, lang));
    sections.splice(i + 1, 0, {
      ...structuredClone(s),
      id: copyId,
      custom: { ...structuredClone(s.custom), title },
    });
    this.setSections(sections);
    this.pick(copyId);
  }

  protected remove(id: SectionKey): void {
    this.setSections(this.layout().sections.filter((s) => s.id !== id));
    this.picked.set(null);
    this.notice.set('');
  }

  protected pick(id: SectionKey | null): void {
    this.picked.set(this.picked() === id ? null : id);
    if (this.picked()) {
      setTimeout(() =>
        this.inspector()?.nativeElement.scrollIntoView?.({
          block: 'nearest',
          behavior: 'smooth',
        }),
      );
    }
  }

  // ------------------------------------------- the palette's drag and drop --

  protected dragStart(event: DragEvent, template: SectionTemplateId): void {
    event.dataTransfer?.setData(DRAG_TYPE, template);
    event.dataTransfer?.setData(
      'text/plain',
      this.b().templates[template].name,
    );
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy';
  }

  protected dragOver(event: DragEvent): void {
    if (!event.dataTransfer?.types.includes(DRAG_TYPE)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    const box = this.pageList()?.nativeElement;
    if (!box) return;
    const rows = [...box.querySelectorAll<HTMLElement>('li.row')];
    const top = box.getBoundingClientRect().top;
    let index = rows.length;
    let line = rows.length
      ? (rows[rows.length - 1] as HTMLElement).getBoundingClientRect().bottom
      : top;
    for (let i = 0; i < rows.length; i++) {
      const r = (rows[i] as HTMLElement).getBoundingClientRect();
      if (event.clientY < r.top + r.height / 2) {
        index = i;
        line = r.top;
        break;
      }
    }
    this.dropIndex.set(index);
    this.dropTop.set(line - top);
  }

  protected dragLeave(event: DragEvent): void {
    const box = this.pageList()?.nativeElement;
    const to = event.relatedTarget as Node | null;
    if (box && to && box.contains(to)) return;
    this.dropIndex.set(null);
  }

  protected drop(event: DragEvent): void {
    const template = event.dataTransfer?.getData(DRAG_TYPE);
    const index = this.dropIndex();
    this.dropIndex.set(null);
    if (
      !template ||
      !(SECTION_TEMPLATES as readonly string[]).includes(template)
    )
      return;
    event.preventDefault();
    // The list starts after the hero.
    this.add(template as SectionTemplateId, (index ?? this.rest().length) + 1);
  }
}
