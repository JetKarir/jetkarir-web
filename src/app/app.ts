import { DOCUMENT } from '@angular/common';
import { Component, inject } from '@angular/core';
import { replaceBrokenAvatars } from './shared/utils/img-fallback';
import { SettingsService } from './core/services/main/settings/settings.service';
import { RouterOutlet } from '@angular/router';
import { NavProgress } from './shared/reusables/nav-progress/nav-progress';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, NavProgress],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  /** Instantiated at startup so saved appearance/accessibility preferences apply on every page. */
  private settings = inject(SettingsService);

  constructor() {
    replaceBrokenAvatars(inject(DOCUMENT));
  }
}
