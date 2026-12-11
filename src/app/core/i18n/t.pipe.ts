import { Pipe, PipeTransform, inject } from '@angular/core';
import { I18nService } from './i18n.service';

/** {{ 'Teks' | t }} or {{ 'Halo {name}' | t: { name: user } }} */
@Pipe({ name: 't', pure: false })
export class TPipe implements PipeTransform {
  private i18n = inject(I18nService);

  transform(text: string, params?: Record<string, string | number>): string {
    return this.i18n.t(text, params);
  }
}
