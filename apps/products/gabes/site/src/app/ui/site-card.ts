import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Lang, SiteImage } from '@ah/products/gabes/domain/site';
import { text } from '@ah/products/gabes/domain/site';
import { ActivityArt, type ArtKind } from './activity-art';
import type { DealView } from '../pages/page-kit';

/**
 * A card for an activity, an offer or a course: its photo (or its drawing), name,
 * one line, facts as chips. The whole card is the link, the name is its
 * text, so a screen reader hears one link per card.
 */
@Component({
  selector: 'gs-site-card',
  imports: [RouterLink, ActivityArt],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="card" [class.big]="big()">
      <div class="media">
        @if (deal()?.save; as save) {
          <span class="save">{{ save }}</span>
        }
        @if (image(); as img) {
          <img
            [src]="img.url"
            [alt]="alt()"
            loading="lazy"
            decoding="async"
            width="640"
            height="400"
          />
        } @else {
          <gs-activity-art [kind]="art()" />
        }
      </div>
      <div class="body">
        <h3>
          <a [routerLink]="link()" [queryParams]="query()">{{ name() }}</a>
        </h3>
        <p>{{ short() }}</p>
        @if (deal(); as d) {
          <p class="deal">
            @if (d.price) {
              <b>{{ d.price }}</b>
              @if (d.note) {
                <span class="note">{{ d.note }}</span>
              }
            }
            @if (d.was) {
              <s>{{ d.was }}</s>
            }
            @if (d.until) {
              <span class="until">{{ d.until }}</span>
            }
          </p>
        }
        @if (chips().length) {
          <ul class="chips">
            @for (c of chips(); track c) {
              <li class="chip">{{ c }}</li>
            }
          </ul>
        }
      </div>
    </article>
  `,
  styles: `
    :host {
      display: block;
    }
    .card {
      position: relative;
      display: flex;
      flex-direction: column;
      block-size: 100%;
      overflow: hidden;
      transition:
        transform 220ms var(--ease),
        box-shadow 220ms var(--ease);
    }
    .card:hover {
      transform: translateY(-4px);
      box-shadow: var(--gs-shadow-lift);
    }
    .card:focus-within {
      box-shadow:
        var(--gs-shadow-lift),
        0 0 0 3px var(--accent);
    }
    .media {
      position: relative;
      aspect-ratio: 16 / 10;
      overflow: hidden;
    }
    .save {
      position: absolute;
      inset-block-start: 0.75rem;
      inset-inline-start: 0.75rem;
      z-index: 1;
      padding: 0.3rem 0.65rem;
      border-radius: 999px;
      background: var(--color-red-700);
      color: var(--color-neutral-0);
      font-weight: 800;
      direction: ltr;
    }
    .deal {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 0.25rem 0.6rem;
      color: inherit;
    }
    .deal b {
      font-size: 1.25rem;
      color: var(--accent);
    }
    .deal .note,
    .deal s,
    .deal .until {
      font-size: 0.9rem;
      color: color-mix(in oklab, var(--ink) 80%, transparent);
    }
    .deal .until {
      flex-basis: 100%;
    }
    .big .media {
      aspect-ratio: 16 / 9;
    }
    .media img,
    .media gs-activity-art {
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
      display: block;
      transition: transform 600ms var(--ease);
    }
    .card:hover .media img,
    .card:hover .media gs-activity-art {
      transform: scale(1.05);
    }
    .body {
      padding: 1.1rem 1.25rem 1.35rem;
      display: grid;
      gap: 0.5rem;
      align-content: start;
      flex: 1;
    }
    h3 {
      margin: 0;
      font-size: 1.3rem;
    }
    .big h3 {
      font-size: 1.6rem;
    }
    h3 a {
      text-decoration: none;
    }
    h3 a::after {
      content: '';
      position: absolute;
      inset: 0;
    }
    h3 a:focus-visible {
      outline: none;
    }
    p {
      margin: 0;
      color: rgb(36 21 44 / 72%);
    }
  `,
})
export class SiteCard {
  readonly lang = input.required<Lang>();
  readonly name = input.required<string>();
  readonly short = input.required<string>();
  readonly link = input.required<string>();
  /** For a page told by its query: which course (`?c=`). */
  readonly query = input<Readonly<Record<string, string>> | null>(null);
  readonly image = input<SiteImage | null>(null);
  readonly art = input<ArtKind>('other');
  readonly chips = input<readonly string[]>([]);
  readonly big = input(false);
  readonly deal = input<DealView | null>(null);

  protected readonly alt = computed(
    () => text(this.image()?.alt, this.lang()) || this.name(),
  );
}
