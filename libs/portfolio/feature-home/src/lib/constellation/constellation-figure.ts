import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  constellation,
  type ConstellationParams,
  degrees,
  legend,
  nodeLinks,
  nodeRadius,
  project,
  scopeColour,
  viewBox,
} from '@ah/three/constellation';
import { SceneHost } from '@ah/three/angular';
import { isAppEnabled, isRouteEnabled } from '@ah/shared/content';
import { PreferencesStore } from '@ah/shared/state';

/** What each linked project is called in the caption. */
const linkLabels: Record<string, string> = {
  shell: 'How this site is built',
  'product-strategy': 'Financial strategy dashboard',
  'product-dispatch': 'PulseOps · Commercial dispatch control center',
  'product-lighting': 'LuxPath · Street lighting field kit',
  'product-basecamp': 'Basecamp · Camping trip planner',
  'product-learning': 'Learning Engine · Capture and daily review',
  'product-system-design': 'System Design · Interactive course',
  'product-serracalc': 'SerraCalc · Greenhouse heat, water & climate',
  'product-code-route': 'Code de la Route · Driving course & simulator',
  'product-studytrack': 'Study Track · A 37-week study plan, synced',
  'lab-rxjs': 'RxJS practice pad',
  'lab-sky': 'Sky lab',
  'design-system': 'Design system & Storybook',
  api: 'The API behind the contact form',
};

/**
 * Whether a node may link: its route is on, and so is its app, read from the
 * node's id (`product-studytrack` is `studytrack`). The second check is what
 * hides a link to a standalone app, which has no route to switch off.
 */
function linkEnabled(id: string, href: string | undefined): boolean {
  return (
    !!href &&
    isRouteEnabled(href) &&
    isAppEnabled(
      id.replace(/^(product|lab)-/, '').replace(/-(feature|domain)$/, ''),
    )
  );
}

const degree = degrees(constellation);
const placed = constellation.nodes.map((node, i) => {
  const point = project(node);
  return {
    ...node,
    ...point,
    r: nodeRadius(node, degree[i]) * point.scale,
    token: scopeColour(node.scope),
  };
});

/**
 * The hero figure: this repository's real Nx graph (ADR-0011). The SVG is
 * prerendered from the same layout and camera as the WebGL scene, so it is
 * the poster, the reduced-motion view and the no-JS view at once.
 */
@Component({
  selector: 'ah-constellation-figure',
  imports: [SceneHost, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './constellation-figure.html',
  styleUrl: './constellation-figure.scss',
})
export class ConstellationFigure {
  private readonly router = inject(Router);
  private readonly preferences = inject(PreferencesStore);

  protected readonly viewBox = viewBox;
  protected readonly legend = legend;
  protected readonly nodeLinks: Readonly<Record<string, string | undefined>> =
    Object.fromEntries(
      Object.entries(nodeLinks).map(([id, url]) => [
        id,
        linkEnabled(id, url) ? url : undefined,
      ]),
    );
  protected readonly projectCount = constellation.nodes.length;
  protected readonly dependencyCount = constellation.edges.length;
  protected readonly summary = `Graph of this website's ${this.projectCount} Nx projects and their ${this.dependencyCount} dependencies, coloured by scope.`;

  /** Farthest first, so nearer nodes paint over farther ones. */
  protected readonly nodes = [...placed].sort((a, b) => b.depth - a.depth);
  protected readonly edges = constellation.edges.map(([s, t, kind]) => ({
    x1: placed[s].x,
    y1: placed[s].y,
    x2: placed[t].x,
    y2: placed[t].y,
    kind,
    token: placed[s].token,
  }));
  protected readonly links = constellation.nodes
    .filter(
      (node) => linkLabels[node.id] && linkEnabled(node.id, nodeLinks[node.id]),
    )
    .map((node) => ({
      id: node.id,
      href: nodeLinks[node.id],
      isExternal: (nodeLinks[node.id] ?? '').startsWith('http'),
      label: linkLabels[node.id] ?? node.id,
    }));

  protected readonly highlight = signal<string | null>(null);
  protected readonly params = computed<ConstellationParams>(() => ({
    highlight: this.highlight(),
    theme: this.preferences.isDark() ? 'dark' : 'light',
  }));

  protected readonly loadScene = () =>
    import('@ah/three/scenes/constellation').then((m) => m.constellationScene);

  protected open(href: string | undefined): void {
    if (typeof window !== 'undefined' && href) {
      if (!isRouteEnabled(href)) {
        void this.router.navigateByUrl('/apps');
        return;
      }
      if (href.startsWith('http')) {
        window.open(href, '_blank', 'noopener,noreferrer');
      } else {
        void this.router.navigateByUrl(href);
      }
    }
  }
}
