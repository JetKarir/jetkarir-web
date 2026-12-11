import { bootstrapApplication } from '@angular/platform-browser';
import { NavigationEnd, NavigationError, Router } from '@angular/router';
import { filter, take } from 'rxjs';
import { appConfig } from './app/app.config';
import { App } from './app/app';

// The splash of index.html would go the moment the app starts, leaving a white page until the
// first screen is loaded: move it out of the app's way. Server rendered pages have no splash.
const splash = Array.from(document.querySelectorAll('app-root > style, app-root > .boot'));
document.body.append(...splash);
const hideSplash = () => splash.forEach((el) => el.remove());

bootstrapApplication(App, appConfig)
  .then((app) => {
    const router = app.injector.get(Router);
    if (router.navigated) return hideSplash();
    router.events
      .pipe(filter((e) => e instanceof NavigationEnd || e instanceof NavigationError), take(1))
      .subscribe(() => setTimeout(hideSplash));
    setTimeout(hideSplash, 8000); // never stay covered
  })
  .catch((err) => {
    hideSplash();
    console.error(err);
  });
