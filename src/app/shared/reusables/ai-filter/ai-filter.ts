import { Component, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matSearchOutline } from '@ng-icons/material-symbols/outline';
import { Observable, Subject, catchError, debounceTime, map, of, switchMap } from 'rxjs';
import { TPipe } from '../../../core/i18n/t.pipe';
import { CandidateFilter, FilterCriterion } from '../../../core/models/interface/job.interface';
import { ApiResponse } from '../../../core/models/interface/api-response.interface';
import { jkAutoAwesome } from '../../utils/icons';

/** One criterion as shown under a person. */
export interface FilterMark {
  met: boolean;
  /** Translation key and its parameters. */
  key: string;
  params: Record<string, string | number>;
}

/**
 * Puts those who meet the most criteria first and says which ones each meets.
 * With no filter the list stays as it was.
 */
export function ranked<T>(list: T[], filter: CandidateFilter | null, userId: (item: T) => string): { item: T; marks: FilterMark[] }[] {
  if (!filter?.criteria.length) return list.map((item) => ({ item, marks: [] }));
  const people = new Map(filter.people.map((p) => [p.userId, p]));
  return list
    .map((item) => {
      const person = people.get(userId(item));
      const marks = filter.criteria.map((c, i): FilterMark => {
        const met = !!person?.met[i];
        if (c.kind === 'word') return { met, key: c.word ?? '', params: {} };
        if (c.kind === 'age') {
          return person?.age == null ? { met, key: 'Age not given', params: {} } : { met, key: 'Age {n}', params: { n: person.age } };
        }
        return person?.years == null
          ? { met, key: 'Experience not given', params: {} }
          : { met, key: '{n} years of experience', params: { n: person.years } };
      });
      return { item, marks };
    })
    .sort((a, b) => b.marks.filter((m) => m.met).length - a.marks.filter((m) => m.met).length);
}

/** The "AI Filter" box: a sentence goes in, who meets what comes out. */
@Component({
  selector: 'app-ai-filter',
  imports: [RouterLink, NgIcon, TPipe],
  providers: [provideIcons({ jkAutoAwesome, matSearchOutline })],
  templateUrl: './ai-filter.html',
  styleUrl: './ai-filter.scss',
})
export class AiFilter<T extends { criteria: FilterCriterion[] } = CandidateFilter> {
  search = input.required<(q: string) => Observable<ApiResponse<T>>>();
  placeholder = input.required<string>();
  label = input('AI Filter');
  /** The plan that opens this box; empty when it is open. */
  locked = input('');
  /** What is said once the results are in. */
  ordered = input('Ordered by how many criteria each person meets. Nobody is hidden.');
  filtered = output<T | null>();

  result = signal<T | null>(null);
  failed = signal(false);
  private typed = new Subject<string>();

  constructor() {
    this.typed
      .pipe(
        debounceTime(400),
        switchMap((q) =>
          q
            ? this.search()(q).pipe(
                map((r) => ({ data: r.data, failed: false })),
                catchError(() => of({ data: null, failed: true })),
              )
            : of({ data: null, failed: false }),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ data, failed }) => {
        this.failed.set(failed);
        this.result.set(data);
        this.filtered.emit(data);
      });
  }

  type(value: string) {
    this.typed.next(value.trim());
  }
}
