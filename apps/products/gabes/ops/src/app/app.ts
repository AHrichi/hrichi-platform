import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  inject,
} from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { GabesI18n } from '@ah/products/gabes/feature';

@Component({
  selector: 'ah-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  constructor() {
    const i18n = inject(GabesI18n);
    afterNextRender(() => {
      i18n.restore();
    });
  }
}
