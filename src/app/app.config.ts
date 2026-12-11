import {
  ApplicationConfig,
  inject,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { PreloadAllModules, Router, ViewTransitionInfo, provideRouter, withPreloading, withViewTransitions } from '@angular/router';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { providePrimeNG } from 'primeng/config';
import Aura from '@primeuix/themes/aura';
import { provideNgGlyphs } from '@ng-icons/core';
import { withMaterialSymbolsOutlined } from '@ng-icons/material-symbols';

import { routes } from './app.routes';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { authInterceptor } from './core/interceptors/auth.interceptor';

/** Tabs and dialogs only change the query string: those must not fade the page. */
function skipSamePage({ transition }: ViewTransitionInfo) {
  const router = inject(Router);
  const target = router.currentNavigation()?.finalUrl;
  if (target && router.isActive(target, { paths: 'exact', matrixParams: 'exact', queryParams: 'ignored', fragment: 'ignored' })) {
    transition.skipTransition();
  }
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(
      routes,
      withPreloading(PreloadAllModules),
      withViewTransitions({ skipInitialTransition: true, onViewTransitionCreated: skipSamePage }),
    ),
    provideClientHydration(withEventReplay()),
    provideHttpClient(withFetch(), withInterceptors([authInterceptor])),
    provideNgGlyphs(withMaterialSymbolsOutlined()),
    providePrimeNG({
      theme: {
        preset: Aura,
        options: {
          darkModeSelector: false,
        },
      },
    }),
  ],
};
