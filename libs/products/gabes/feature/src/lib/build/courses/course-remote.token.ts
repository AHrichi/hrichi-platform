import { inject, InjectionToken } from '@angular/core';
import {
  type CourseRemote,
  DemoCourses,
  SupabaseCourses,
} from '@ah/products/gabes/data-access';
import { ParkClient } from '../../park/park-client';

/** The courses: the Supabase project's when the build names one, or the demo's. */
export const COURSE_REMOTE = new InjectionToken<CourseRemote>('COURSE_REMOTE', {
  providedIn: 'root',
  factory: () => {
    const client = inject(ParkClient);
    return client.enabled
      ? new SupabaseCourses(() => client.get())
      : new DemoCourses();
  },
});
