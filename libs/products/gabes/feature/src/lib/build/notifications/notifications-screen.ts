import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import type { NoticeDevice, NoticeTopic } from '@ah/products/gabes/domain';
import { AhButton, AhSwitch } from '@ah/ui';
import { GabesI18n } from '../../i18n/gabes-i18n';
import { NOTIFICATIONS_COPY } from './notifications-i18n';
import { TeamNotifications } from './team-notifications';
import { PageLead } from '../help/page-lead';

/**
 * Notifications (feature 17, ADR-0049): on or off for this device, what it
 * hears about, a test, and this person's other devices.
 */
@Component({
  selector: 'ga-notifications-screen',
  imports: [PageLead, AhButton, AhSwitch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './notifications-screen.html',
  styleUrls: ['../build.scss', './notifications-screen.scss'],
})
export class NotificationsScreen {
  protected readonly words = inject(GabesI18n);
  protected readonly n = inject(TeamNotifications);
  protected readonly t = computed(() => NOTIFICATIONS_COPY[this.words.lang()]);
  /** The last good news, said once. */
  protected readonly message = signal('');

  protected readonly stateText = computed(() => {
    const s = this.t().states;
    const state = this.n.state();
    return state === 'install-first'
      ? s.installFirst
      : state === 'no-worker'
        ? s.noWorker
        : s[state];
  });
  protected readonly canTurnOn = computed(() =>
    ['off', 'stopped'].includes(this.n.state()),
  );
  /** Topics only matter where notifications can be on. */
  protected readonly choosable = computed(() =>
    ['on', 'off', 'stopped', 'demo'].includes(this.n.state()),
  );

  constructor() {
    void this.n.check();
  }

  protected async turnOn(): Promise<void> {
    this.message.set('');
    if ((await this.n.turnOn()) && this.n.state() === 'on') {
      this.message.set(this.t().turnedOn);
    }
  }

  protected async turnOff(): Promise<void> {
    this.message.set('');
    if (await this.n.turnOff()) this.message.set(this.t().turnedOff);
  }

  protected async test(): Promise<void> {
    this.message.set('');
    if (await this.n.test()) this.message.set(this.t().testSent);
  }

  protected async topic(topic: NoticeTopic, on: boolean): Promise<void> {
    this.message.set('');
    if (!on && this.n.topics().length === 1) {
      this.message.set(this.t().lastTopic);
      return;
    }
    if ((await this.n.setTopic(topic, on)) && this.n.state() === 'on') {
      this.message.set(this.t().saved);
    }
  }

  protected async remove(device: NoticeDevice): Promise<void> {
    this.message.set('');
    if (await this.n.removeDevice(device)) this.message.set(this.t().removed);
  }

  protected topicNames(device: NoticeDevice): string {
    return device.topics
      .map((x) => this.t().topics[x].name)
      .join(this.words.lang() === 'ar' ? '، ' : ', ');
  }

  protected day(iso: string): string {
    return this.words.day(iso.slice(0, 10));
  }

  protected when(iso: string): string {
    return `${this.day(iso)} · ${this.words.time(iso)}`;
  }
}
