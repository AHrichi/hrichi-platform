import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import {
  ATTACH_METHODS,
  type AttachMethod,
  type Attachment,
  type CourseElement,
} from '@ah/products/gabes/domain';
import { AhButton, AhNumberField } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';

/** Methods that wrap the trunk: battens go under them, all round. */
const WRAPS: ReadonlySet<AttachMethod> = new Set(['cable-wrap', 'sling']);

/**
 * How an element is fixed, palm by palm, as built (ADR-0037): a cable
 * round the trunk over battens, a round sling, two bearers clamped by
 * threaded rods, knee braces, a footing in the ground. The owner writes
 * the hardware; the app keeps the record for the file and the inspector,
 * and holds no strength for any of it.
 */
@Component({
  selector: 'ga-attach-panel',
  imports: [AhButton, AhNumberField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    @let a = t.attach;
    <div class="attach">
      <h3>{{ a.title }}</h3>
      @if (list().length === 0) {
        <p class="muted small">{{ a.none }}</p>
      }
      <ul>
        @for (x of list(); track x.id) {
          <li>
            <strong>{{ palmName(x.palmId) }}</strong> ·
            {{ a.methods[x.method] }}
            @if (x.heightM !== null) {
              · {{ a.at(i18n.n(x.heightM, 2)) }}
            }
            @if (x.hardware) {
              <span class="small"> · {{ x.hardware }}</span>
            }
            @if (wraps(x.method) && !x.battens) {
              <p class="warn small" role="note">{{ a.noBattens }}</p>
            }
            @if (x.note) {
              <p class="muted small">{{ x.note }}</p>
            }
            @if (store.canManage()) {
              <button
                ahButton="ghost"
                size="sm"
                type="button"
                (click)="edit(x)"
              >
                {{ t.common.edit }}
              </button>
            }
          </li>
        }
      </ul>
      @if (store.canManage()) {
        @if (draft(); as d) {
          <div class="form">
            <label class="field">
              <span>{{ a.palm }}</span>
              <select
                [value]="d.palmId ?? ''"
                (change)="patch({ palmId: $any($event.target).value || null })"
              >
                <option value="">{{ a.ground }}</option>
                @for (p of palms(); track p.id) {
                  <option [value]="p.id" [selected]="p.id === d.palmId">
                    {{ p.code }}
                  </option>
                }
              </select>
            </label>
            <label class="field">
              <span>{{ a.method }}</span>
              <select
                [value]="d.method"
                (change)="patch({ method: $any($event.target).value })"
              >
                @for (m of methods; track m) {
                  <option [value]="m" [selected]="m === d.method">
                    {{ a.methods[m] }}
                  </option>
                }
              </select>
            </label>
            <p class="muted small">{{ a.methodHints[d.method] }}</p>
            <ah-number-field
              [label]="a.height"
              unit="m"
              [hint]="a.heightHint"
              [errorText]="t.calc.notANumber"
              [value]="d.heightM"
              (valueChange)="patch({ heightM: $event })"
            />
            <label class="field">
              <span>{{ a.hardware }}</span>
              <input
                type="text"
                [value]="d.hardware"
                [placeholder]="a.hardwareHint"
                (input)="patch({ hardware: $any($event.target).value })"
              />
            </label>
            @if (wraps(d.method)) {
              <label class="check">
                <input
                  type="checkbox"
                  [checked]="d.battens"
                  (change)="patch({ battens: !d.battens })"
                />
                {{ a.battens }}
              </label>
            }
            <label class="field">
              <span>{{ a.note }}</span>
              <textarea
                [value]="d.note"
                (input)="patch({ note: $any($event.target).value })"
              ></textarea>
            </label>
            <div class="actions">
              <button ahButton size="sm" type="button" (click)="save()">
                {{ t.common.save }}
              </button>
              <button
                ahButton="ghost"
                size="sm"
                type="button"
                (click)="draft.set(null)"
              >
                {{ t.common.cancel }}
              </button>
              @if (existing(d.id)) {
                <button
                  ahButton="ghost"
                  size="sm"
                  type="button"
                  (click)="remove()"
                >
                  {{ a.remove }}
                </button>
              }
            </div>
          </div>
        } @else {
          <div class="actions">
            <button ahButton="ghost" size="sm" type="button" (click)="add()">
              {{ a.add }}
            </button>
          </div>
        }
      }
    </div>
  `,
  styles: `
    .attach {
      display: grid;
      gap: var(--space-2);
      margin-block: var(--space-2);
      padding-block-start: var(--space-2);
      border-block-start: 1px solid var(--color-border-default);
    }
    h3 {
      margin: 0;
      font-size: var(--font-size-300);
    }
    p {
      margin: 0;
    }
    ul {
      display: grid;
      gap: var(--space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      padding: var(--space-2);
      border: 1px solid var(--color-border-default);
      border-radius: var(--radius-md);
    }
    .form {
      display: grid;
      gap: var(--space-2);
    }
    .field {
      display: grid;
      gap: var(--space-1);
    }
    .check {
      display: flex;
      gap: var(--space-2);
      align-items: center;
      min-block-size: 2.75rem;
    }
    input,
    select,
    textarea {
      font: inherit;
      min-block-size: 2.75rem;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }
    .warn {
      color: var(--color-danger-default);
    }
    .muted {
      color: var(--color-text-muted);
    }
    .small {
      font-size: var(--font-size-100);
    }
  `,
})
export class AttachPanel {
  readonly element = input.required<CourseElement>();

  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);
  protected readonly methods = ATTACH_METHODS;
  protected readonly draft = signal<Attachment | null>(null);

  protected readonly list = computed(() => this.element().attachments ?? []);

  /** The element's own palms first, then the rest. */
  protected readonly palms = computed(() => {
    const own = new Set(this.element().palmIds);
    return [...this.store.palms()].sort(
      (a, b) =>
        Number(own.has(b.id)) - Number(own.has(a.id)) ||
        a.code.localeCompare(b.code),
    );
  });

  protected wraps(m: AttachMethod): boolean {
    return WRAPS.has(m);
  }

  protected palmName(id: string | null): string {
    if (!id) return this.i18n.t().attach.ground;
    return this.store.state().palms.get(id)?.code ?? '?';
  }

  protected existing(id: string): boolean {
    return this.list().some((x) => x.id === id);
  }

  protected add(): void {
    const used = new Set(this.list().map((x) => x.palmId));
    const next = this.element().palmIds.find((id) => !used.has(id)) ?? null;
    this.draft.set({
      id: crypto.randomUUID(),
      palmId: next,
      method: this.element().kind === 'platform' ? 'clamp-bolts' : 'cable-wrap',
      heightM: null,
      hardware: '',
      battens: true,
      note: '',
    });
  }

  protected edit(x: Attachment): void {
    this.draft.set({ ...x });
  }

  protected patch(p: Partial<Attachment>): void {
    const d = this.draft();
    if (d) this.draft.set({ ...d, ...p });
  }

  protected async save(): Promise<void> {
    const d = this.draft();
    if (!d) return;
    const clean: Attachment = {
      ...d,
      hardware: d.hardware.trim(),
      note: d.note.trim(),
      battens: WRAPS.has(d.method) ? d.battens : false,
    };
    const rest = this.list().filter((x) => x.id !== d.id);
    await this.store.record('element.saved', {
      ...this.element(),
      attachments: [...rest, clean],
    });
    this.draft.set(null);
  }

  protected async remove(): Promise<void> {
    const d = this.draft();
    if (!d) return;
    await this.store.record('element.saved', {
      ...this.element(),
      attachments: this.list().filter((x) => x.id !== d.id),
    });
    this.draft.set(null);
  }
}
