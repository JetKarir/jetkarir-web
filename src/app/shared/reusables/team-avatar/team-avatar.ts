import { Component, computed, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matApartmentOutline } from '@ng-icons/material-symbols/outline';

/** A team's logo, or a building tile while it has none. */
@Component({
  selector: 'app-team-avatar',
  imports: [NgIcon],
  providers: [provideIcons({ matApartmentOutline })],
  template: `
    @if (url()) {
      <img class="team-avatar__img" [src]="url()" alt="" />
    } @else {
      <ng-icon name="matApartmentOutline" [size]="iconSize()" />
    }
  `,
  styles: `
    :host {
      display: flex;
      flex: none;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      border-radius: 50%;
      background: var(--jk-color-blue-light);
      color: var(--jk-color-primary);
      width: var(--team-avatar-size, 2.75rem);
      height: var(--team-avatar-size, 2.75rem);
    }

    .team-avatar__img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  `,
})
export class TeamAvatar {
  url = input<string | null>(null);
  /** Edge in px; the icon is half of it. */
  size = input(44);
  iconSize = computed(() => `${Math.round(this.size() / 2)}px`);
}
