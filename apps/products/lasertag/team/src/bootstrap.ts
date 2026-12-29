import { bootstrapApplication } from '@angular/platform-browser';
import { headStart } from '@ah/products/lasertag/feature/team';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { appRoutes } from './app/app.routes';

headStart(appRoutes, location.pathname);
bootstrapApplication(App, appConfig).catch((err) => console.error(err));
