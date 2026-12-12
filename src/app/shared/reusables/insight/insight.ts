import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TPipe } from '../../../core/i18n/t.pipe';
import { jkAutoAwesome } from '../../utils/icons';
import { Insight } from '../../utils/insights';

/** The dark "AI performance insight" card of the manage pages. */
@Component({
  selector: 'app-insight',
  imports: [RouterLink, NgIcon, TPipe],
  providers: [provideIcons({ jkAutoAwesome })],
  template: `
    <article class="insight">
      <span class="insight__icon"><ng-icon name="jkAutoAwesome" size="17px" /></span>
      <h2>{{ 'AI performance insight' | t }}</h2>
      @if (locked()) {
        <p>{{ '{plan} feature.' | t: { plan: 'Enterprise Pro' } }} <a routerLink="/premium">{{ 'See plans' | t }}</a></p>
      } @else {
        @for (text of texts(); track $index) {
          <p>{{ text }}</p>
        }
        @for (line of texts().length ? [] : lines(); track line.key) {
          <p>{{ line.key | t: line.params }}</p>
        } @empty {
          @if (!texts().length) {
            <p>{{ 'Not enough data yet. Insights appear once people respond.' | t }}</p>
          }
        }
      }
    </article>
  `,
  styleUrl: './insight.scss',
})
export class InsightCard {
  lines = input.required<Insight[]>();
  /** Sentences the AI wrote; they replace the rule-made lines when there are any. */
  texts = input<string[]>([]);
  locked = input(false);
}
