import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import {
  BASE_M,
  doorSegment,
  type Heatmap,
  layoutFor,
  type MatchArena,
  type Point,
  type TeamId,
} from '@ah/products/lasertag/domain';

export interface ArenaDot {
  readonly slot: number;
  readonly x: number;
  readonly y: number;
  readonly team: TeamId;
  readonly you?: boolean;
  /** Tagged, and not back yet. */
  readonly out?: boolean;
}

/**
 * The arena from above: walls, zones, and either players during a match or
 * one player's heat map after it. A drawn arena (ADR-0070) also shows its
 * low cover, its ways out and where each team starts. Geometry stays left to right in
 * every language (ADR-0018); the words around it carry the meaning, so the
 * drawing is one image with a label. Teams differ by shape as well as
 * colour: red circles, blue squares, the infected triangles.
 */
@Component({
  selector: 'lt-arena-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './arena-map.html',
  styleUrl: './arena-map.scss',
})
export class ArenaMap {
  readonly size = input.required<MatchArena>();
  readonly dots = input<readonly ArenaDot[]>([]);
  readonly heatmap = input<Heatmap | null>(null);
  /** A place to look at, with a ring round it. */
  readonly ring = input<Point | null>(null);
  /** What the drawing shows, in words. */
  readonly label = input.required<string>();

  protected readonly layout = computed(() => layoutFor(this.size()));
  protected readonly plan = computed(() => this.size().plan ?? null);
  protected readonly doors = computed(() => {
    const plan = this.plan();
    return plan ? plan.doors.map((d) => doorSegment(plan, d)) : [];
  });
  protected readonly baseM = BASE_M;
  protected readonly viewBox = computed(
    () => `-0.5 -0.5 ${this.size().widthM + 1} ${this.size().lengthM + 1}`,
  );
  protected readonly cells = computed(() => {
    const heat = this.heatmap();
    if (!heat) return [];
    const max = Math.max(1, ...heat.counts);
    return heat.counts
      .map((count, i) => ({
        x: (i % heat.cols) * heat.cellM,
        y: Math.floor(i / heat.cols) * heat.cellM,
        size: heat.cellM,
        // Never fully opaque: the walls stay readable through the heat.
        opacity:
          count === 0
            ? 0
            : Math.round((0.15 + (0.75 * count) / max) * 100) / 100,
      }))
      .filter((cell) => cell.opacity > 0);
  });

  /** A triangle for the infected, centred on the dot. */
  protected triangle(x: number, y: number): string {
    return `${x},${y - 0.6} ${x + 0.55},${y + 0.4} ${x - 0.55},${y + 0.4}`;
  }
}
