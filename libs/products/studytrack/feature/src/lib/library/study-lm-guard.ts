import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { inStudyLm } from '@ah/products/studytrack/domain';

/** StudyLM has no place for some skills, such as French or applications. */
export const studyLmGuard: CanActivateFn = (route) =>
  inStudyLm(Number(route.paramMap.get('skill')))
    ? true
    : inject(Router).createUrlTree(['/learn']);
