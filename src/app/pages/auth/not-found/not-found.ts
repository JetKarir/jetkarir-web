import { TPipe } from '../../../core/i18n/t.pipe';
import { Component, RESPONSE_INIT, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-auth-not-found',
  imports: [RouterLink, TPipe],
  templateUrl: './not-found.html',
  styleUrl: './not-found.scss',
})
export class AuthNotFoundPage {
  constructor() {
    // rendered on the server, a page that is not there must answer 404 for search engines
    const response = inject(RESPONSE_INIT, { optional: true });
    if (response) response.status = 404;
  }
}
