import { Component, inject } from '@angular/core';
import { SettingsService } from './core/services/main/settings/settings.service';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  /** Instantiated at startup so saved appearance/accessibility preferences apply on every page. */
  private settings = inject(SettingsService);
}
