import type { WebPushDevice } from '@ah/platform/web-push';

type Address = Awaited<ReturnType<WebPushDevice['subscribe']>>;

/** A phone's notifications without a browser: it answers as told to. */
export class FakePhone {
  supported: ReturnType<WebPushDevice['support']> = 'ready';
  onHomeScreen = false;
  /** What its owner answers when it asks; `default` closes the question. */
  answer: NotificationPermission = 'granted';
  allowed: NotificationPermission = 'default';
  asked = 0;
  address: Address | null = null;
  /** The key of the server it was given to. */
  key: string | null = null;

  readonly support = () => this.supported;
  readonly permission = () => this.allowed;
  readonly installed = () => this.onHomeScreen;
  readonly registration = async () => ({});
  readonly current = async () => this.address;
  readonly subscribe = async (key: string) => {
    if (this.allowed === 'default') {
      this.asked += 1;
      this.allowed = this.answer;
    }
    if (this.allowed !== 'granted') throw new Error('refused');
    this.key = key;
    return (this.address ??= {
      endpoint: 'https://fcm.googleapis.com/fcm/send/this-phone',
      keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) },
    });
  };
  readonly unsubscribe = async () => {
    const endpoint = this.address?.endpoint ?? null;
    this.address = null;
    return endpoint;
  };
}
