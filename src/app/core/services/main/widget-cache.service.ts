import { Injectable, inject, signal } from '@angular/core';
import { AuthService } from '../auth/login/login-service';
import { Application } from '../../models/interface/application.interface';
import { Suggestion } from './profile/profile.service';

export interface WidgetData {
  people?: Suggestion[];
  applications?: Application[];
  trends?: { title: string; count: number }[];
  plan?: string;
}

/**
 * The last answers of the right-hand widget. Every page has its own widget, so without
 * this each navigation would show its skeletons again. Kept per account, in memory only.
 */
@Injectable({ providedIn: 'root' })
export class WidgetCache {
  private auth = inject(AuthService);
  private owner = signal('');
  private data: WidgetData = {};

  read(): WidgetData {
    const email = this.auth.currentUser()?.email ?? '';
    return email && email === this.owner() ? this.data : {};
  }

  write(part: WidgetData) {
    const email = this.auth.currentUser()?.email ?? '';
    if (!email) return;
    if (email !== this.owner()) this.data = {};
    this.owner.set(email);
    this.data = { ...this.data, ...part };
  }
}
