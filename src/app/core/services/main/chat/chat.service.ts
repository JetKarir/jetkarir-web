import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpEventType, HttpParams } from '@angular/common/http';
import { Router } from '@angular/router';
import { Subject, firstValueFrom, map, tap } from 'rxjs';
import { environment } from '../../../../../env/environment';
import { ApiResponse } from '../../../models/interface/api-response.interface';
import {
  ChatEvent,
  ChatMessage,
  ChatPerson,
  Conversation,
  MessagePage,
} from '../../../models/interface/chat.interface';
import { AuthService } from '../../auth/login/login-service';
import { AuthCookieService } from '../../auth/cookie/cookie-service';
import { AuthTokenService } from '../../auth/token/token-service';
import { SettingsService } from '../settings/settings.service';
import { tr } from '../../../i18n/i18n.service';

const BASE = `${environment.API_URL}api/v1`;
const MAX_BACKOFF_MS = 30_000;
/** Name of both the lock that picks the connected tab and the channel it relays on. */
const SHARED = 'jk-chat-stream';

type StreamMessage = { type: string; data?: string };

/** Conversations plus the live event stream (server-sent events read with fetch). */
@Injectable({ providedIn: 'root' })
export class ChatService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private tokens = inject(AuthTokenService);
  private settings = inject(SettingsService);
  private router = inject(Router);
  private audio?: AudioContext;
  private stream?: AbortController;
  private tabs?: BroadcastChannel;

  readonly conversations = signal<Conversation[]>([]);
  readonly loading = signal(true);
  readonly failed = signal(false);
  /** The conversation on screen; its messages are marked read by the chat page. */
  readonly activeId = signal<string | null>(null);
  /** Messages already loaded, so going back to a conversation shows them at once. */
  readonly history = new Map<string, { messages: ChatMessage[]; hasMore: boolean }>();
  /** Message requests are not counted until accepted. */
  readonly unread = computed(() => this.conversations().reduce((sum, c) => sum + (c.request ? 0 : c.unread), 0));

  /** Live events for the open chat. "resync" means: fetch what may have been missed. */
  readonly events = new Subject<ChatEvent>();

  /** Connect while the signed-in layout is shown (safe to call twice). */
  start() {
    if (this.stream || typeof window === 'undefined') return;
    this.stream = new AbortController();
    this.connect(this.stream.signal);
    this.reload();
  }

  stop() {
    this.stream?.abort();
    this.stream = undefined;
    this.tabs?.close();
    this.tabs = undefined;
    this.conversations.set([]);
    this.history.clear();
    this.activeId.set(null);
    this.loading.set(true);
  }

  reload() {
    this.http.get<ApiResponse<Conversation[]>>(`${BASE}/conversations`).subscribe({
      next: (res) => {
        // the list carries no read position, so keep the one already known
        const known = new Map(this.conversations().map((c) => [c.id, c.peerReadAt]));
        const list = (res.data ?? []).map((c) => ({ ...c, peerReadAt: c.peerReadAt ?? known.get(c.id) }));
        // a conversation opened but not written in yet is not listed by the server
        const draft = this.conversations().find((c) => c.id === this.activeId() && !list.some((x) => x.id === c.id));
        this.conversations.set(draft ? [draft, ...list] : list);
        this.loading.set(false);
        this.failed.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.failed.set(true);
      },
    });
  }

  /** Fetch one conversation (with how far the other side has read) and put it in the list. */
  fetch(id: string) {
    return this.http.get<ApiResponse<Conversation>>(`${BASE}/conversations/${id}`).pipe(
      map((res) => res.data),
      tap((c) => this.upsert(c)),
    );
  }

  /** Applications the user can start a chat about. */
  startable() {
    return this.http.get<ApiResponse<Conversation[]>>(`${BASE}/chat/contacts`).pipe(map((res) => res.data ?? []));
  }

  markAllRead() {
    for (const c of this.conversations()) if (c.unread > 0 && !c.request) this.markRead(c.id);
  }

  open(applicationId: string) {
    return this.http
      .post<ApiResponse<Conversation>>(`${BASE}/conversations`, { applicationId })
      .pipe(map((res) => res.data), tap((c) => this.upsert(c)));
  }

  people(q: string) {
    return this.http.get<ApiResponse<ChatPerson[]>>(`${BASE}/chat/people`, { params: { q } }).pipe(map((res) => res.data ?? []));
  }

  openDirect(userId: string) {
    return this.http
      .post<ApiResponse<Conversation>>(`${BASE}/conversations/direct`, { userId })
      .pipe(map((res) => res.data), tap((c) => this.upsert(c)));
  }

  accept(id: string) {
    return this.http.post(`${BASE}/conversations/${id}/accept`, {}).pipe(tap(() => this.patch(id, { request: false })));
  }

  /** Delete a message request. */
  decline(id: string) {
    return this.http
      .post(`${BASE}/conversations/${id}/decline`, {})
      .pipe(tap(() => this.conversations.update((list) => list.filter((c) => c.id !== id))));
  }

  messages(id: string, cursor: { before?: string; after?: string } = {}) {
    let params = new HttpParams();
    if (cursor.before) params = params.set('before', cursor.before);
    if (cursor.after) params = params.set('after', cursor.after);
    return this.http
      .get<ApiResponse<MessagePage>>(`${BASE}/conversations/${id}/messages`, { params })
      .pipe(map((res) => res.data));
  }

  send(id: string, content: string, clientId: string, replyToId?: string) {
    return this.http
      .post<ApiResponse<ChatMessage>>(`${BASE}/conversations/${id}/messages`, { content, clientId, replyToId })
      .pipe(map((res) => res.data), tap((m) => this.applyMessage(m)));
  }

  /** Upload with progress events; the response is the new message. */
  sendFile(id: string, file: File, fields: Record<string, string>) {
    const body = new FormData();
    body.set('file', file, file.name);
    for (const [name, value] of Object.entries(fields)) if (value) body.set(name, value);
    return this.http
      .post<ApiResponse<ChatMessage>>(`${BASE}/conversations/${id}/attachments`, body, { reportProgress: true, observe: 'events' })
      .pipe(tap((e) => e.type === HttpEventType.Response && e.body && this.applyMessage(e.body.data)));
  }

  download(id: string, messageId: string) {
    return this.http.get(`${BASE}/conversations/${id}/messages/${messageId}/file`, { responseType: 'blob' });
  }

  search(id: string, q: string) {
    return this.http
      .get<ApiResponse<ChatMessage[]>>(`${BASE}/conversations/${id}/search`, { params: { q } })
      .pipe(map((res) => res.data ?? []));
  }

  markRead(id: string) {
    this.patch(id, { unread: 0 });
    this.http.patch(`${BASE}/conversations/${id}/read`, {}).subscribe({ error: () => {} });
  }

  typing(id: string) {
    this.http.post(`${BASE}/conversations/${id}/typing`, {}).subscribe({ error: () => {} });
  }

  isMine(senderId: string) {
    return senderId === this.auth.currentUser()?.id;
  }

  private upsert(c: Conversation) {
    this.conversations.update((list) =>
      list.some((x) => x.id === c.id) ? list.map((x) => (x.id === c.id ? c : x)) : [c, ...list],
    );
  }

  private patch(id: string, changes: Partial<Conversation>) {
    this.conversations.update((list) => list.map((c) => (c.id === id ? { ...c, ...changes } : c)));
  }

  private applyMessage(m: ChatMessage) {
    const current = this.conversations().find((c) => c.id === m.conversationId);
    if (!current) {
      this.fetch(m.conversationId).subscribe({ error: () => {} });
      return;
    }
    // the same message arrives both as the send response and over the stream
    if (current.lastMessageAt && new Date(m.sentAt) <= new Date(current.lastMessageAt)) return;
    const fromOtherSide = current.role === 'CANDIDATE' ? m.fromTeam : !m.fromTeam;
    const updated: Conversation = {
      ...current,
      lastMessage: m.content || m.attachment?.name,
      lastAttachment: m.attachment?.kind,
      lastMessageAt: m.sentAt,
      lastMine: this.isMine(m.senderId),
      unread: fromOtherSide && !this.watching(m.conversationId) ? current.unread + 1 : current.unread,
    };
    this.conversations.update((list) => [updated, ...list.filter((c) => c.id !== m.conversationId)]);
  }

  /** The conversation is open and the tab is in front. */
  private watching(id: string) {
    return this.activeId() === id && document.visibilityState === 'visible';
  }

  /** Browsers only ask when this follows a click or a key press. */
  askToNotify() {
    if (typeof Notification === 'undefined' || Notification.permission !== 'default') return;
    if (this.settings.settings().messageAlerts) void Notification.requestPermission();
  }

  /** Sound and browser notification, from the one tab that reads the stream. */
  private alert(m: ChatMessage) {
    if (this.isMine(m.senderId)) return;
    // wait: a tab that is showing this conversation marks it read first
    setTimeout(() => {
      const c = this.conversations().find((x) => x.id === m.conversationId);
      if (!c || c.request || !c.unread || (c.role === 'CANDIDATE') !== m.fromTeam) return;
      const { messageSound, messageAlerts, pushEnabled } = this.settings.settings();
      if (messageSound) this.chime();
      if (!messageAlerts || !pushEnabled || !document.hidden) return;
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
      try {
        const note = new Notification(c.name, { body: m.content || m.attachment?.name || tr('Voice message'), tag: c.id });
        note.onclick = () => {
          window.focus();
          void this.router.navigate(['/chat'], { queryParams: { c: c.id } });
          note.close();
        };
      } catch {
        // some mobile browsers only notify from a service worker
      }
    }, 1000);
  }

  /** Two short notes, made here so there is no sound file to load. */
  private chime() {
    if (typeof AudioContext === 'undefined') return;
    const ctx = (this.audio ??= new AudioContext());
    void ctx.resume();
    [880, 1175].forEach((frequency, i) => {
      const at = ctx.currentTime + i * 0.12;
      const tone = ctx.createOscillator();
      const gain = ctx.createGain();
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(0.12, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.2);
      tone.connect(gain).connect(ctx.destination);
      tone.start(at);
      tone.stop(at + 0.2);
    });
  }

  private apply(event: ChatEvent) {
    switch (event.type) {
      case 'message':
        this.applyMessage(event.data);
        break;
      case 'read': {
        const e = event.data;
        const c = this.conversations().find((x) => x.id === e.conversationId);
        if (!c) break;
        if (this.isMine(e.userId)) this.patch(c.id, { unread: 0 });
        else if (e.byTeam !== (c.role === 'TEAM')) this.patch(c.id, { peerReadAt: e.at });
        break;
      }
      case 'conversation':
        this.fetch(event.data.conversationId).subscribe({ error: () => {} });
        break;
      case 'presence':
        this.patch(event.data.conversationId, { online: event.data.online });
        break;
    }
    this.events.next(event);
  }

  /**
   * One live connection per browser, not per tab: browsers allow only about six
   * connections to a server, so a stream in every tab leaves none for other requests.
   * The tab holding the lock reads the stream and relays it; the next one takes over
   * when that tab closes.
   */
  private connect(signal: AbortSignal) {
    if (typeof BroadcastChannel === 'undefined' || !navigator.locks) {
      void this.run(signal);
      return;
    }
    this.tabs = new BroadcastChannel(SHARED);
    this.tabs.onmessage = (e: MessageEvent<StreamMessage>) => this.receive(e.data);
    navigator.locks.request(SHARED, { signal }, () => this.run(signal)).catch(() => {
      // signed out while still waiting for the lock
    });
  }

  private receive({ type, data }: StreamMessage) {
    if (type === 'ready') {
      this.reload();
      this.events.next({ type: 'resync' });
    } else if (data) {
      this.apply({ type, data: JSON.parse(data) } as ChatEvent);
    }
  }

  private async run(signal: AbortSignal) {
    let delay = 1000;
    while (!signal.aborted) {
      try {
        if (this.tokens.isExpiringSoon()) await firstValueFrom(this.tokens.refreshToken());
        const token = AuthCookieService.get('jk_access_token');
        const res = await fetch(`${BASE}/chat/stream`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          signal,
        });
        if (res.status === 401) await firstValueFrom(this.tokens.refreshToken());
        else if (res.ok && res.body) {
          delay = 1000;
          await this.read(res.body);
        }
      } catch {
        // offline, server restarting or refresh failed: try again below
      }
      if (signal.aborted) return;
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, delay);
        signal.addEventListener('abort', () => (clearTimeout(timer), resolve()), { once: true });
      });
      delay = Math.min(delay * 2, MAX_BACKOFF_MS);
    }
  }

  private async read(body: ReadableStream<Uint8Array>) {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      buffer += decoder.decode(value, { stream: true });
      let end: number;
      while ((end = buffer.indexOf('\n\n')) >= 0) {
        const block = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        const type = /^event: (.*)$/m.exec(block)?.[1];
        const data = /^data: (.*)$/m.exec(block)?.[1];
        if (!type) continue;
        this.tabs?.postMessage({ type, data } satisfies StreamMessage);
        this.receive({ type, data });
        if (type === 'message' && data) this.alert(JSON.parse(data));
      }
    }
  }
}
