import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { environment } from '../../../../../env/environment';
import { AuthCookieService } from '../cookie/cookie-service';

@Injectable({ providedIn: 'root' })
export class LogoutService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private platformId = inject(PLATFORM_ID);
  private cookieService = inject(AuthCookieService);

  logout(to = '/login'): void {
    if (isPlatformBrowser(this.platformId)) {
      // The API ends the session of the refresh token it is given.
      const refreshToken = AuthCookieService.get('jk_refresh_token');
      if (refreshToken) {
        this.http.post(`${environment.API_URL}api/auth/logout`, { refreshToken }).subscribe({ error: () => {} });
      }
      this.cookieService.clearAuthCookies();
      // A full page load: leaving "/" for "/" is a same-URL navigation the router skips (so the
      // signed-in page stayed on screen), and it also drops everything the last user had in memory.
      window.location.assign(to);
      return;
    }
    this.router.navigate([to]);
  }
}
