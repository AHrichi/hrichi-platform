import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  FIELD_TEMPLATES,
  type FieldTemplateId,
  fieldChecks,
  fieldFromTemplate,
  fieldMaterials,
  newPaintballField,
  normalizeField,
} from '@ah/products/gabes/domain/scene';
import { AhBadge, AhButton } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { SceneI18n } from '../three-d/scene-i18n';
import { FieldDrawing } from './field-drawing';

/**
 * The paintball fields (ADR-0037, paintball addendum): each field on the
 * site, drawn from above, and new fields from a template. Each opens its
 * 3D designer.
 */
@Component({
  selector: 'ga-paintball-screen',
  imports: [AhBadge, AhButton, FieldDrawing, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let p = si.s().pb;
    <h1>{{ p.title }}</h1>
    <p class="lead">{{ p.lead }}</p>
    <p class="rule">{{ p.note }}</p>

    @if (store.canManage()) {
      <h2>{{ p.newField }}</h2>
      <ul class="cards templates">
        @for (t of templates; track t.id) {
          <li class="card">
            <ga-field-drawing
              [field]="t.field"
              [label]="p.templates[t.id].name"
            />
            <h3>{{ p.templates[t.id].name }}</h3>
            <p class="muted">{{ p.templates[t.id].lead }}</p>
            <button ahButton type="button" (click)="create(t.id)">
              {{ p.start }}: {{ p.templates[t.id].name }}
            </button>
          </li>
        }
      </ul>
    }

    <div class="toolbar">
      <h2>{{ p.title }}</h2>
      <a routerLink="/build/park-3d">{{ p.park3d }}</a>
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
              [routerLink]="['/build/paintball', x.element.id]"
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
                  · {{ p.pieces(x.field.pieces.length) }} ·
                  {{ p.walls(i18n.n(x.wallM, 1)) }}
                </p>
                <ah-badge variant="neutral">{{
                  p.styles[x.field.style]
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

  protected readonly templates = FIELD_TEMPLATES.map((id) => ({
    id,
    field: fieldFromTemplate(id),
  }));

  protected readonly fields = computed(() =>
    this.store
      .elements()
      .filter((e) => e.kind === 'paintball-field')
      .map((element) => {
        const field = normalizeField(element.field);
        const checks = fieldChecks(field);
        return {
          element,
          field,
          wallM: fieldMaterials(field).wallM,
          bad: checks.some((c) => c.level === 'bad'),
          warn: checks.some((c) => c.level === 'warn'),
        };
      }),
  );

  protected async create(template: FieldTemplateId): Promise<void> {
    const e = newPaintballField(
      crypto.randomUUID(),
      this.store.elements(),
      this.store.palms(),
      template,
    );
    await this.store.record('element.saved', e);
    await this.router.navigate(['/build/paintball', e.id]);
  }
}
