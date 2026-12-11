import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TPipe } from '../../../core/i18n/t.pipe';
import { Post } from '../../../core/models/interface/post.interface';
import { initials } from '../main-contacts/main-contacts';

/** Where a post of mine stands: Draft, Active, or Closed once its end date passed. */
export function postState(post: Pick<Post, 'status' | 'expiresAt'>): 'Draft' | 'Active' | 'Closed' {
  if (post.status === 'DRAFT') return 'Draft';
  return post.expiresAt && new Date(post.expiresAt).getTime() < Date.now() ? 'Closed' : 'Active';
}

@Component({
  selector: 'app-post-status-card',
  imports: [RouterLink, TPipe],
  template: `
    @let p = post();
    <a class="card" [routerLink]="p.mine === false ? ['/posts', p.id] : ['/posts', p.id, 'manage']">
      <span class="card__cover">
        @if (cover()) {
          <img [src]="cover()" alt="" loading="lazy" />
        }
        <span class="card__avatar">
          @if (avatar()) {
            <img [src]="avatar()" alt="" />
          } @else {
            {{ initials(name()) }}
          }
        </span>
      </span>
      <span class="card__body">
        <strong class="card__title">{{ p.title }}</strong>
        <span class="card__who">{{ name() }}</span>
        <span class="card__text">{{ excerpt() }}</span>
        <span class="card__state" [attr.data-state]="state()">{{ state() | t }}</span>
      </span>
    </a>
  `,
  styles: `
    :host { display: flex; min-width: 0; }
    .card { display: flex; flex-direction: column; width: 100%; overflow: hidden; border: 1px solid #d8dde8; border-radius: 10px; background: #fff; text-decoration: none; }
    .card:hover { box-shadow: 0 4px 12px rgba(2, 21, 65, 0.12); }
    .card__cover { position: relative; height: 3rem; background: #021541; }
    .card__cover > img { display: block; width: 100%; height: 100%; object-fit: cover; opacity: 0.6; }
    .card__avatar { position: absolute; bottom: -0.75rem; left: 0.75rem; display: grid; place-items: center; width: 2rem; height: 2rem; overflow: hidden; border: 2px solid #fff; border-radius: 50%; background: #e5eeff; color: #021541; font-size: 0.625rem; font-weight: 700; }
    .card__avatar img { width: 100%; height: 100%; object-fit: cover; }
    .card__body { display: flex; flex-direction: column; gap: 0.25rem; padding: 1.25rem 0.75rem 0.75rem; min-width: 0; }
    .card__title { display: -webkit-box; overflow: hidden; font-size: 0.75rem; color: #021541; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow-wrap: anywhere; }
    .card__who { overflow: hidden; font-size: 0.6875rem; font-weight: 600; color: #596171; text-overflow: ellipsis; white-space: nowrap; }
    .card__text { display: -webkit-box; overflow: hidden; font-size: 0.625rem; color: #697086; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow-wrap: anywhere; }
    .card__state { align-self: flex-start; margin-top: 0.5rem; padding: 0.125rem 0.5rem; border-radius: 999px; font-size: 0.625rem; font-weight: 600; background: #f2f4f8; color: #596171; }
    .card__state[data-state='Active'] { background: #fff7dc; color: #6c5000; }
    .card__state[data-state='Draft'] { background: #eff4ff; color: #345bba; }
  `,
})
export class PostStatusCard {
  post = input.required<Post>();
  initials = initials;

  state = computed(() => postState(this.post()));
  name = computed(() => this.post().team?.name ?? this.post().author.name);
  avatar = computed(() => (this.post().team ? this.post().team!.avatarUrl : this.post().author.avatarUrl));
  cover = computed(() => this.post().banner?.url ?? this.post().images[0]?.url);
  /** The description without its formatting marks. */
  excerpt = computed(() => this.post().body.replace(/\]\([^)]*\)|\*|__|\[|^[->] /gm, ''));
}
