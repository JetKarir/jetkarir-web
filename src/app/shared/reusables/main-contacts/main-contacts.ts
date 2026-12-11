import { Component, DestroyRef, inject, input, output, signal, computed } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TPipe } from '../../../core/i18n/t.pipe';
import { SkeletonModule } from 'primeng/skeleton';
import { ChatService } from '../../../core/services/main/chat/chat.service';
import { ChatPerson, Conversation } from '../../../core/models/interface/chat.interface';
import { matSearchOutline, matChatAddOnOutline, matMailLockOutline, matGroupOutline, matMoreVertOutline, matCloseOutline, matAddOutline } from '@ng-icons/material-symbols/outline';

export interface ChatContact {
  id: string;
  name: string;
  avatar?: string;
  lastMessage: string;
  time: string;
  isOnline: boolean;
  isGroup?: boolean;
  /** What the chat is about (the job), also searched. */
  about?: string;
  /** Shown under the name, to tell apart chats with the same people. */
  subtitle?: string;
  unread?: number;
  /** A message request waiting to be accepted. */
  request?: boolean;
}

export type ChatFilter = 'all' | 'unread' | 'groups' | 'requests';

const SEARCH_DELAY_MS = 300;

const TINTS = [
  ['#fef3c7', '#78350f'],
  ['#ffe4e6', '#9f1239'],
  ['#dbeafe', '#1e40af'],
  ['#ede9fe', '#5b21b6'],
  ['#d1fae5', '#065f46'],
  ['#ffedd5', '#9a3412'],
  ['#cffafe', '#155e75'],
  ['#e0e7ff', '#3730a3'],
];

export function initials(name: string) {
  return name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
}

/** Background and text colour of a person's initials. */
export function tint(name: string) {
  const [background, color] = TINTS[[...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % TINTS.length];
  return { background, color };
}

@Component({
  selector: 'app-main-contacts',
  imports: [NgIcon, TPipe, SkeletonModule],
  providers: [provideIcons({ matAddOutline, matSearchOutline, matChatAddOnOutline, matMailLockOutline, matGroupOutline, matMoreVertOutline, matCloseOutline })],
  templateUrl: './main-contacts.html',
  styleUrl: './main-contacts.scss',
  host: { '(document:click)': 'closeMenu($event)', '(document:keydown.escape)': 'panel.set(null)' },
})
export class MainContacts {
  contacts = input<ChatContact[]>([]);
  activeId = input<string | null>(null);
  loading = input(false);
  failed = input(false);
  contactSelected = output<ChatContact>();
  retry = output<void>();

  private chat = inject(ChatService);

  /** What replaces or covers the list: the new chat picker or the menu. */
  panel = signal<'new' | 'menu' | 'safety' | null>(null);
  people = signal<Conversation[]>([]);
  peopleState = signal<'loading' | 'ready' | 'failed'>('ready');
  peopleQuery = signal('');
  opening = signal<string | null>(null);
  /** People found by name or username. */
  found = signal<ChatPerson[]>([]);
  searching = signal(false);
  searchFailed = signal(false);
  private searchTimer?: ReturnType<typeof setTimeout>;
  private searchRun = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.searchTimer));
  }

  shownPeople = computed(() => {
    const q = this.peopleQuery().trim().toLowerCase();
    return q ? this.people().filter((p) => `${p.name} ${p.jobTitle}`.toLowerCase().includes(q)) : this.people();
  });

  toggle(panel: 'new' | 'menu' | 'safety') {
    this.panel.update((current) => (current === panel ? null : panel));
    if (this.panel() === 'new') this.loadPeople();
  }

  /** A click anywhere else closes the menu. */
  closeMenu(event: Event) {
    if (this.panel() === 'menu' && !(event.target as Element).closest('.contacts-card__header-actions')) this.panel.set(null);
  }

  loadPeople() {
    this.searchPeople('');
    this.peopleState.set('loading');
    this.chat.startable().subscribe({
      next: (people) => {
        this.people.set(people);
        this.peopleState.set('ready');
      },
      error: () => this.peopleState.set('failed'),
    });
  }

  searchPeople(q: string) {
    this.peopleQuery.set(q);
    clearTimeout(this.searchTimer);
    const run = ++this.searchRun; // answers to older text are dropped
    const text = q.trim();
    this.found.set([]);
    this.searchFailed.set(false);
    this.searching.set(text.length >= 2);
    if (text.length < 2) return;
    this.searchTimer = setTimeout(() => {
      this.chat.people(text).subscribe({
        next: (found) => {
          if (run !== this.searchRun) return;
          this.found.set(found);
          this.searching.set(false);
        },
        error: () => {
          if (run !== this.searchRun) return;
          this.searching.set(false);
          this.searchFailed.set(true);
        },
      });
    }, SEARCH_DELAY_MS);
  }

  startChat(person: Conversation) {
    this.openChat(person.applicationId, this.chat.open(person.applicationId));
  }

  startDirect(person: ChatPerson) {
    this.openChat(person.userId, this.chat.openDirect(person.userId));
  }

  private openChat(key: string, request: ReturnType<ChatService['open']>) {
    if (this.opening()) return;
    this.opening.set(key);
    request.subscribe({
      next: (c) => {
        this.opening.set(null);
        this.panel.set(null);
        this.contactSelected.emit({ id: c.id, name: c.name, lastMessage: '', time: '', isOnline: c.online });
      },
      error: () => {
        this.opening.set(null);
        this.peopleState.set('failed');
      },
    });
  }

  markAllRead() {
    this.chat.markAllRead();
    this.panel.set(null);
  }

  refresh() {
    this.chat.reload();
    this.panel.set(null);
  }

  searchQuery = signal('');
  /** The "+" chip was pressed. */
  moreFilters = signal(false);
  requestCount = computed(() => this.contacts().filter((c) => c.request).length);
  activeFilter = signal<ChatFilter>('all');

  filteredContacts = computed(() => {
    const q = this.searchQuery().toLowerCase();
    const filter = this.activeFilter();
    // requests stay in their own tab
    let list = this.contacts().filter((c) => !!c.request === (filter === 'requests'));
    if (filter === 'unread') list = list.filter((c) => (c.unread ?? 0) > 0);
    if (filter === 'groups') list = list.filter((c) => c.isGroup);
    if (q) list = list.filter((c) => [c.name, c.about, c.lastMessage].some((v) => v?.toLowerCase().includes(q)));
    return list;
  });

  initials = initials;
  tint = tint;

  select(contact: ChatContact) {
    this.contactSelected.emit(contact);
  }
}
