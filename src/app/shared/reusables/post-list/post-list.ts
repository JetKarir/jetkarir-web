import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { MessageService } from 'primeng/api';
import { SkeletonModule } from 'primeng/skeleton';
import { ToastModule } from 'primeng/toast';
import { TPipe } from '../../../core/i18n/t.pipe';
import { Post } from '../../../core/models/interface/post.interface';
import { PostService } from '../../../core/services/main/post/post.service';
import { PostCard } from '../post-card/post-card';
import { PostStatusCard, postState } from '../post-status-card/post-status-card';
import { ListToolbar, StatusFilter } from '../list-toolbar/list-toolbar';

/** A person's posts (give `author`), or the posts I saved. */
@Component({
  selector: 'app-post-list',
  imports: [PostCard, PostStatusCard, SkeletonModule, ToastModule, TPipe, ListToolbar],
  providers: [MessageService],
  template: `
    <p-toast position="top-center" />
    @if (loading()) {
      <p-skeleton height="12rem" />
    } @else if (failed()) {
      <p class="pl__state">
        {{ 'Could not load posts.' | t }}
        <button type="button" (click)="load()">{{ 'Try again' | t }}</button>
      </p>
    } @else if (manage()) {
      <app-list-toolbar heading="Feed Posting" placeholder="Search feed posting..." [createLink]="createLink()" createLabel="Create Posting" [(query)]="query" [(status)]="status" />
      <div class="pl__grid">
        @for (post of shown(); track post.id) {
          <app-post-status-card [post]="post" />
        }
      </div>
      @if (!shown().length) {
        <p class="pl__state">{{ (posts().length ? 'No match.' : 'No posts yet.') | t }}</p>
      }
    } @else {
      @for (post of posts(); track post.id) {
        <app-post-card [post]="post" (removed)="drop($event)" />
      } @empty {
        <p class="pl__state">{{ (author() || team() ? 'No posts yet.' : 'You have not saved any post yet.') | t }}</p>
      }
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 0.75rem; min-width: 0; }
    p-toast { position: absolute; }
    .pl__grid { display: grid; grid-template-columns: var(--jk-card-cols, repeat(auto-fill, minmax(10rem, 1fr))); gap: 0.75rem; }
    .pl__state { margin: 0; padding: 2rem 1rem; text-align: center; font-size: 0.875rem; color: #697086; }
    .pl__state button { border: 0; background: none; color: #345bba; font: inherit; font-weight: 700; cursor: pointer; }
  `,
})
export class PostList {
  author = input('');
  /** A team's posts instead of a person's. */
  team = input('');
  /** Whether I may post in the team's name (admins and recruiters). */
  canCreate = input(true);
  createLink = computed(() => {
    if (!this.canCreate()) return null;
    return this.team() ? ['/teams', this.team(), 'posts', 'new'] : '/posts/new';
  });
  /** My own posts as status cards that open their manage page. */
  manage = input(false);

  private api = inject(PostService);

  posts = signal<Post[]>([]);
  query = signal('');
  status = signal<StatusFilter>('All');
  shown = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.posts().filter(
      (p) => (this.status() === 'All' || postState(p) === this.status()) && `${p.title} ${p.body}`.toLowerCase().includes(q),
    );
  });
  loading = signal(true);
  failed = signal(false);

  constructor() {
    effect((onCleanup) => {
      const sub = this.load();
      onCleanup(() => sub.unsubscribe());
    });
  }

  load() {
    const author = this.author();
    const team = this.team();
    this.loading.set(true);
    this.failed.set(false);
    return (team ? this.api.byTeam(team) : author ? this.api.byAuthor(author) : this.api.saved()).subscribe({
      next: (list) => {
        this.posts.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  /** A blocked person's posts all go; otherwise just the one. */
  drop(post: Post) {
    this.posts.update((list) => list.filter((p) => p.id !== post.id));
  }
}
