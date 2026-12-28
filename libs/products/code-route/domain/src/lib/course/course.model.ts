import type { SignCode } from '../signs/signs';

/** How a rule is set apart: nothing, a remark, a caution, a prohibition. */
export type RuleTone = 'info' | 'success' | 'warning' | 'danger';

/** A legal speed, dry and in the rain, in km/h. */
export interface SpeedLimit {
  readonly place: string;
  readonly dry: number;
  readonly rain: number;
}

/** A distance that changes between town and open road. */
export interface DistanceRule {
  readonly place: string;
  readonly inTown: string;
  readonly outOfTown: string;
}

/**
 * One thing to know. The words are the exam's: Arabic, whatever the
 * language of the screens around them.
 */
export interface Rule {
  readonly id: string;
  readonly title: string;
  readonly text?: string;
  readonly list?: readonly string[];
  readonly tone?: RuleTone;
  /** A worked example under the rule. */
  readonly example?: string;
  /** The sign the rule is about, drawn beside it. */
  readonly sign?: SignCode;
  /** A drawing's file name, without its folder or `.svg`. */
  readonly drawing?: string;
  readonly speeds?: readonly SpeedLimit[];
  readonly distances?: readonly DistanceRule[];
}

/** Rules to read, the worked crossroads, or a family of signs. */
export type CourseSection =
  | {
      readonly kind: 'rules';
      readonly id: string;
      readonly title: string;
      readonly rules: readonly Rule[];
    }
  | {
      readonly kind: 'crossroads';
      readonly id: string;
      readonly title: string;
    }
  | {
      readonly kind: 'signs';
      readonly id: string;
      readonly title: string;
      readonly family: SignFamily;
    };

export type SignFamily =
  | 'danger'
  | 'priority'
  | 'temporary'
  | 'ban'
  | 'order'
  | 'end'
  | 'guide'
  | 'service'
  | 'goods';

export type ChapterId =
  | 'ch1'
  | 'ch2'
  | 'ch3'
  | 'ch4'
  | 'ch5'
  | 'ch6'
  | 'ch7'
  | 'ch8'
  | 'ch9'
  | 'ch10'
  | 'ch11';

export interface Chapter {
  readonly id: ChapterId;
  readonly title: string;
  /** Amounts and penalties change by decree: the page says to check them. */
  readonly checkTheLaw?: true;
  readonly sections: readonly CourseSection[];
}

export interface Question {
  readonly id: string;
  readonly chapter: ChapterId;
  readonly text: string;
  readonly options: readonly string[];
  /** The right option's place in `options`. */
  readonly answer: number;
  readonly why: string;
}
