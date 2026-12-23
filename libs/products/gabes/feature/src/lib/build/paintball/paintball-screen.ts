import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  FIELD_TEMPLATES,
  type FieldTemplateId,
  fieldChecks,
  fieldMaterials,
  HOUSE_TEMPLATES,
  type HouseTemplateId,
  type LayoutUse,
  layoutFromTemplate,
  layoutOf,
  newHouse,
  newPaintballField,
} from '@ah/products/gabes/domain/scene';
import { AhBadge, AhButton } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { SceneI18n } from '../three-d/scene-i18n';
import { FieldDrawing } from './field-drawing';
import { PageLead } from '../help/page-lead';

/**
 * The paintball fields (ADR-0037, paintball addendum): each field on the
 * site, drawn from above, and new fields from a template. Each opens its
 * 3D designer. With `use: 'house'` in the route's data it lists the
 * houses instead (house addendum): the same walls, a house's templates.
 */
@Component({
  selector: 'ga-paintball-screen',
  imports: [PageLead, AhBadge, AhButton, FieldDrawing, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let p = copy();
    <h1>{{ p.title }}</h1>
    <ga-lead [page]="house() ? 'houses' : 'paintball'" />
    <p class="rule">{{ p.note }}</p>

    @if (store.canManage()) {
      <h2>{{ p.newField }}</h2>
      <ul class="cards templates">
        @for (t of templates(); track t.id) {
          <li class="card">
            <ga-field-drawing [field]="t.field" [label]="t.name" />
            <h3>{{ t.name }}</h3>
            <p class="muted">{{ t.lead }}</p>
            <button ahButton type="button" (click)="create(t.id)">
              {{ p.start }}: {{ t.name }}
            </button>
          </li>
        }
      </ul>
    }

    <div class="toolbar">
      <h2>{{ p.title }}</h2>
      <a class="ah-text-link" routerLink="/site/park-3d">{{
        si.s().pb.park3d
      }}</a>
    </div>
    @if (fields().length === 0) {
      <section class="panel">
        <h3>{{ p.none }}</h3>
        <p class="muted">{{ p.noneLead }}</p>
      </section>
    } @else {
      <ul class="cards">
        @for (x of fields(); track x.element.id) {
          <li>
            <a
              class="card field-card"
              [routerLink]="[base(), x.element.id]"
              [attr.data-tone]="x.bad ? 'bad' : x.warn ? 'warn' : 'ok'"
            >
              <ga-field-drawing [field]="x.field" [label]="x.element.code" />
              <div>
                <h3>
                  <span class="code">{{ x.element.code }}</span>
                  {{ x.element.name || p.untitled }}
                </h3>
                <p class="muted">
                  {{
                    p.size(
                      i18n.n(x.field.widthM, 0),
                      i18n.n(x.field.lengthM, 0)
                    )
                  }}
                  · {{ si.s().pb.pieces(x.field.pieces.length) }} ·
                  {{ si.s().pb.walls(i18n.n(x.wallM, 1)) }}
                </p>
                <ah-badge variant="neutral">{{
                  house()
                    ? si.s().house.roofs[x.field.roof]
                    : si.s().pb.styles[x.field.style]
                }}</ah-badge>
              </div>
            </a>
          </li>
        }
      </ul>
    }
  `,
  styleUrls: ['../build.scss', './paintball.scss'],
})
export class PaintballScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly si = inject(SceneI18n);
  protected readonly store = inject(BuildStore);
  private readonly router = inject(Router);
  private readonly use: LayoutUse =
    inject(ActivatedRoute).snapshot.data['use'] === 'house'
      ? 'house'
      : 'paintball';

  protected readonly house = computed(() => this.use === 'house');
  protected readonly copy = computed(() =>
    this.house() ? this.si.s().house : this.si.s().pb,
  );
  protected readonly base = computed(() =>
    this.house() ? '/site/houses' : '/site/paintball',
  );

  protected readonly templates = computed(() => {
    const ids: readonly (FieldTemplateId | HouseTemplateId)[] = this.house()
      ? HOUSE_TEMPLATES
      : FIELD_TEMPLATES;
    const words: Record<string, { name: string; lead: string }> =
      this.copy().templates;
    return ids.map((id) => ({
      id,
      field: layoutFromTemplate(id),
      name: words[id].name,
      lead: words[id].lead,
    }));
  });

  protected readonly fields = computed(() => {
    const kind = this.house() ? 'house' : 'paintball-field';
    return this.store
      .elements()
      .filter((e) => e.kind === kind)
      .map((element) => {
        const field = layoutOf(element);
        const checks = fieldChecks(field);
        return {
          element,
          field,
          wallM: fieldMaterials(field).wallM,
          bad: checks.some((c) => c.level === 'bad'),
          warn: checks.some((c) => c.level === 'warn'),
        };
      });
  });

  protected async create(
    template: FieldTemplateId | HouseTemplateId,
  ): Promise<void> {
    const id = crypto.randomUUID();
    const elements = this.store.elements();
    const palms = this.store.palms();
    const e = this.house()
      ? newHouse(id, elements, palms, template as HouseTemplateId)
      : newPaintballField(id, elements, palms, template as FieldTemplateId);
    await this.store.record('element.saved', e);
    await this.router.navigate([this.base(), e.id]);
  }
}
