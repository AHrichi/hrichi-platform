import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  beamWidthM,
  cleanSizes,
  partWeightG,
  SHELL_COLORS,
  SHELL_PARTS,
  SHELL_RANGES,
  SHELL_START,
  shellChecks,
  type ShellColor,
  type ShellField,
  shellFile,
  type ShellPartId,
} from '@ah/products/lasertag/domain/gear';
import {
  AhAlert,
  AhButton,
  AhColorSwatch,
  AhFileDropzone,
  AhFoldSection,
  AhNumberField,
} from '@ah/ui';
import { SceneHost } from '@ah/three/angular';
import { BarqI18n } from '../../i18n/barq-i18n';
import { copyText } from '../../ui/copy-text';
import { kept } from '../kept';
import { TeamI18n } from '../team-i18n';
import type { ShellSceneParams } from '../three/shell-scene';

const MAIN: readonly ShellField[] = [
  'lengthMm',
  'heightMm',
  'thicknessMm',
  'loopMm',
];
const MORE: readonly ShellField[] = [
  'gripMm',
  'fingerMm',
  'wallMm',
  'cornerMm',
  'lensMm',
  'focalMm',
];
/** Seven cups go on each vest; one of everything else in a blaster. */
const CUPS = 7;

function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * The 3D studio: the shell from a few sizes, its checks, its files for the
 * printer, and the way to Blender and Claude and back.
 */
@Component({
  selector: 'lt-shell-page',
  imports: [
    AhAlert,
    AhButton,
    AhColorSwatch,
    AhFileDropzone,
    AhFoldSection,
    AhNumberField,
    RouterLink,
    SceneHost,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell-page.html',
  styleUrls: ['../../screens/screen.scss', './pages.scss', './shell-page.scss'],
})
export class ShellPage {
  protected readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);

  private readonly store = kept('shell', (v) => cleanSizes(v));
  protected readonly sizes = this.store.value.asReadonly();
  protected readonly spread = signal(0);
  private readonly model = signal<ShellSceneParams['model']>(null);
  protected readonly modelName = signal('');
  protected readonly opening = signal(false);
  protected readonly openFailed = signal(false);
  protected readonly copied = signal(false);
  protected readonly saving = signal<ShellPartId | null>(null);

  protected readonly parts = SHELL_PARTS;
  protected readonly loadScene = () => import('../three/shell-scene');
  protected readonly scene = computed<ShellSceneParams>(() => ({
    sizes: this.sizes(),
    spread: this.spread(),
    model: this.model(),
  }));

  /** What the 3D view shows, in words. */
  protected readonly pictured = computed(() => {
    const t = this.team.t().shell;
    const s = this.sizes();
    const num = (value: number) => this.i18n.num(value);
    return this.model()
      ? t.pictureModel
      : t.picture(num(s.lengthMm), num(s.heightMm), num(s.thicknessMm));
  });

  private readonly fieldsOf = (ids: readonly ShellField[]) =>
    ids.map((id) => ({
      id,
      label: this.team.t().shell.fields[id],
      value: this.sizes()[id],
      ...SHELL_RANGES[id],
    }));
  protected readonly main = computed(() => this.fieldsOf(MAIN));
  protected readonly more = computed(() => this.fieldsOf(MORE));
  protected readonly colors = computed(() =>
    Object.entries(SHELL_COLORS).map(([id, hex]) => ({
      id,
      hex,
      name: this.team.t().shell.colors[id as ShellColor],
    })),
  );

  protected readonly checks = computed(() => {
    const t = this.team.t().shell;
    return shellChecks(this.sizes()).map((c) => {
      const [is, must] = [this.i18n.num(c.is), this.i18n.num(c.must)];
      return {
        ...c,
        label: t.check[c.id],
        text: c.id === 'bed' ? t.isMost(is, must) : t.is(is, must),
      };
    });
  });
  protected readonly failing = computed(
    () => this.checks().filter((c) => !c.ok).length,
  );
  protected readonly grams = computed(() =>
    Math.round(
      SHELL_PARTS.filter((p) => p !== 'sensor-cup').reduce(
        (sum, part) => sum + partWeightG(this.sizes(), part),
        partWeightG(this.sizes(), 'sensor-cup') * CUPS,
      ),
    ),
  );
  protected readonly beam = computed(() => beamWidthM(this.sizes(), 20));

  protected readonly prompt = computed(() => {
    const s = this.sizes();
    return this.team
      .t()
      .shell.promptText(
        `length ${s.lengthMm}, height ${s.heightMm}, thickness ${s.thicknessMm}, wall ${s.wallMm}, hand loop ${s.loopMm}, lens ${s.lensMm}`,
      );
  });

  protected set(field: ShellField, value: number | null): void {
    if (value === null) return;
    this.store.save(cleanSizes({ ...this.sizes(), [field]: value }));
  }

  protected paint(color: string): void {
    this.store.save(cleanSizes({ ...this.sizes(), color }));
  }

  protected reset(): void {
    this.store.save(SHELL_START);
  }

  protected async saveStl(part: ShellPartId): Promise<void> {
    this.saving.set(part);
    try {
      const { partStl } = await import('../three/shell-geometry');
      download(partStl(this.sizes(), part), `barq-${part}.stl`);
    } finally {
      this.saving.set(null);
    }
  }

  protected saveFile(): void {
    const text = JSON.stringify(shellFile(this.sizes()));
    download(new Blob([text], { type: 'application/json' }), 'barq-shell.json');
  }

  protected async copyPrompt(): Promise<void> {
    this.copied.set(await copyText(this.prompt()));
  }

  protected async open(file: File): Promise<void> {
    this.opening.set(true);
    this.openFailed.set(false);
    try {
      const { openGlb } = await import('../three/shell-geometry');
      this.model.set(await openGlb(await file.arrayBuffer()));
      this.modelName.set(file.name);
    } catch {
      this.openFailed.set(true);
    } finally {
      this.opening.set(false);
    }
  }

  protected showSizes(): void {
    this.model.set(null);
    this.modelName.set('');
  }
}
