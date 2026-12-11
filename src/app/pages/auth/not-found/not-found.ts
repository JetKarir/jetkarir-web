import { TPipe } from '../../../core/i18n/t.pipe';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-auth-not-found',
  imports: [RouterLink, TPipe],
  templateUrl: './not-found.html',
  styleUrl: './not-found.scss',
})
export class AuthNotFoundPage {}
