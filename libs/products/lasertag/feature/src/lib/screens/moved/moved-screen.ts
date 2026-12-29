import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AhButton } from '@ah/ui';
import { ADDRESS_IN, LEAVE_FOR } from '../../state/barq-app';
import { deviceStorage, withKept } from '../../state/carry';
import { InEnglish } from '../../ui/in-english';

/**
 * The team's pages were here, under `/staff`, before they had an app of
 * their own (ADR-0072). Old links, bookmarks and the lobby TV's window go
 * on to the same page there; this one is only seen when they can't.
 */
@Component({
  selector: 'lt-moved-screen',
  imports: [AhButton, InEnglish],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="screen">
      <h1><span ltEnglish>The team has its own app now</span></h1>
      <p class="lead">
        <span ltEnglish>This page moved there. Your account is the same.</span>
      </p>
      <div class="actions">
        <a ahButton [href]="address"
          ><span ltEnglish>Open the team’s app</span></a
        >
      </div>
    </div>
  `,
  styleUrl: '../screen.scss',
})
export class MovedScreen {
  protected readonly address = this.sameThere();

  constructor() {
    inject(LEAVE_FOR)(this.address);
  }

  private sameThere(): string {
    const path = inject(Router).url.replace(/^\/staff(?=[/?#]|$)/, '');
    // What was drawn or typed on this device goes along.
    return withKept(inject(ADDRESS_IN)('team', path), deviceStorage());
  }
}
