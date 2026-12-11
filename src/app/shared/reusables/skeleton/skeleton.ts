import { Component, computed, input } from '@angular/core';

export type SkeletonType = 'rows' | 'grid' | 'post' | 'profile' | 'detail' | 'form' | 'panel' | 'lines';

/** A loading placeholder shaped like the content it stands for. */
@Component({
  selector: 'app-skeleton',
  template: `
    @switch (type()) {
      @case ('rows') {
        @for (i of items(); track i) {
          <div class="card row">
            <i class="circle" style="--s: 2.75rem"></i>
            <div class="grow"><i style="--w: 45%"></i><i class="thin" style="--w: 70%"></i></div>
            <i class="pill"></i>
          </div>
        }
      }
      @case ('grid') {
        @for (i of items(); track i) {
          <div class="card tile">
            <i class="media" style="--h: 6rem"></i>
            <div class="pad"><i style="--w: 70%"></i><i class="thin" style="--w: 45%"></i><i class="thin" style="--w: 85%"></i></div>
          </div>
        }
      }
      @case ('post') {
        <div class="card pad">
          <div class="row">
            <i class="circle" style="--s: 3rem"></i>
            <div class="grow"><i style="--w: 40%"></i><i class="thin" style="--w: 25%"></i></div>
          </div>
          <i style="--w: 92%"></i><i style="--w: 78%"></i>
          <i class="media" style="--h: 14rem"></i>
        </div>
      }
      @case ('profile') {
        <i class="media cover"></i>
        <div class="pad">
          <i class="circle avatar" style="--s: 6.5rem"></i>
          <i class="title" style="--w: 40%"></i><i style="--w: 62%"></i><i class="thin" style="--w: 30%"></i>
          @for (i of items(); track i) {
            <div class="card pad"><i style="--w: 28%"></i><i class="thin" style="--w: 90%"></i><i class="thin" style="--w: 72%"></i></div>
          }
        </div>
      }
      @case ('detail') {
        <i class="media" style="--h: 9rem"></i>
        <div class="pad">
          <div class="row">
            <i class="circle" style="--s: 3.5rem"></i>
            <div class="grow"><i class="title" style="--w: 65%"></i><i class="thin" style="--w: 40%"></i></div>
          </div>
          <div class="row"><i class="pill"></i><i class="pill"></i><i class="pill"></i></div>
          <i style="--w: 95%"></i><i style="--w: 88%"></i><i style="--w: 92%"></i><i style="--w: 55%"></i>
        </div>
      }
      @case ('form') {
        @for (i of items(); track i) {
          <div class="field"><i class="thin" style="--w: 18%"></i><i class="input"></i></div>
        }
      }
      @case ('panel') {
        <i class="title" style="--w: 45%"></i>
        <div class="stats"><i class="media" style="--h: 4.5rem"></i><i class="media" style="--h: 4.5rem"></i><i class="media" style="--h: 4.5rem"></i></div>
        @for (i of items(); track i) {
          <div class="card row">
            <i class="circle" style="--s: 2.5rem"></i>
            <div class="grow"><i style="--w: 35%"></i><i class="thin" style="--w: 60%"></i></div>
          </div>
        }
      }
      @default {
        @for (i of items(); track i) {
          <i [style.--w]="i % 2 ? '90%' : '65%'"></i>
        }
      }
    }
  `,
  styles: `
    :host { display: grid; gap: 0.75rem; align-content: start; animation: sk-in 0.25s ease 0.12s both; }
    :host([data-type='grid']) { display: contents; }
    :host([data-type='profile']), :host([data-type='detail']) { gap: 0; }
    i {
      display: block;
      width: var(--w, 100%);
      height: 0.8rem;
      border-radius: 999px;
      background: linear-gradient(90deg, #e9edf5 25%, #f6f8fc 45%, #e9edf5 65%) 0 0 / 300% 100%;
      animation: sk-wave 1.4s ease-in-out infinite;
    }
    .thin { height: 0.6rem; }
    .title { height: 1.25rem; }
    .circle { flex: none; width: var(--s); height: var(--s); }
    .pill { flex: none; width: 5rem; height: 1.75rem; }
    .media { height: var(--h); border-radius: 12px; }
    .input { height: 2.75rem; border-radius: 12px; }
    .card { background: #fff; border: 1px solid #e8ecf4; border-radius: 16px; }
    .row { display: flex; align-items: center; gap: 0.85rem; }
    .card.row { padding: 0.9rem 1rem; }
    .grow, .field, .pad { display: grid; gap: 0.55rem; }
    .grow { flex: 1; min-width: 0; }
    .pad { padding: 1rem; gap: 0.75rem; }
    .tile { overflow: hidden; }
    .tile .media, .cover { border-radius: 0; }
    .cover { height: 9rem; }
    .avatar { margin-top: -4.25rem; border: 4px solid #fff; box-sizing: border-box; }
    .field + .field { margin-top: 0.5rem; }
    .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.75rem; }
    @keyframes sk-in { from { opacity: 0; } to { opacity: 1; } }
    @keyframes sk-wave { from { background-position: 100% 0; } to { background-position: 0 0; } }
  `,
  host: { '[attr.data-type]': 'type()', 'aria-busy': 'true', 'aria-label': 'Loading' },
})
export class Skeleton {
  type = input<SkeletonType>('rows');
  count = input(3);
  items = computed(() => Array.from({ length: this.count() }, (_, i) => i));
}
