import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { decimalText, isGustReading } from '@ah/products/gabes/domain';
import { AhButton } from '@ah/ui';
import { ParkBoard } from '../board/park-board';
import { GabesI18n } from '../i18n/gabes-i18n';

/**
 * Feature 12: a gust reading taken at the tower. It is saved on the phone
 * first; a gust over an activity's limit pauses it at once.
 */
@Component({
  selector: 'ga-wind-screen',
  imports: [AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './wind-screen.html',
  styleUrl: './inputs.scss',
})
export class WindScreen {
  protected readonly i18n = inject(GabesI18n);
  private readonly board = inject(ParkBoard);
  private readonly router = inject(Router);
  protected readonly value = signal('');
  protected readonly invalid = signal(false);
  protected readonly saving = signal(false);

  constructor() {
    if (!this.board.loaded()) void this.board.load();
  }

  protected input(event: Event): void {
    this.value.set((event.target as HTMLInputElement).value);
    this.invalid.set(false);
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    // A decimal comma is fine: "27,5" is how many people here type it.
    const gust = Number(decimalText(this.value()));
    if (this.value().trim() === '' || !isGustReading(gust)) {
      this.invalid.set(true);
      return;
    }
    this.saving.set(true);
    await this.board.recordWind(gust);
    this.board.announcement.set(this.i18n.t().wind.saved(this.i18n.num(gust)));
    await this.router.navigateByUrl('/');
  }
}
