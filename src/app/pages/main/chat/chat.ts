import {
  Component,
  DestroyRef,
  ElementRef,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Observable, switchMap } from 'rxjs';
import { AccountService } from '../../../core/services/main/settings/account.service';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse, HttpEventType } from '@angular/common/http';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matSendOutline, matAttachFileOutline, matMicOutline, matVideocamOutline, matCallOutline, matMoreHorizOutline, matArrowBackOutline, matSentimentSatisfiedOutline, matChatOutline, matReplyOutline, matCloseOutline, matSearchOutline, matDescriptionOutline, matMoreVertOutline, matCheckOutline, matDoneAllOutline } from '@ng-icons/material-symbols/outline';
import { MessageService } from 'primeng/api';
import { SkeletonModule } from 'primeng/skeleton';
import { ToastModule } from 'primeng/toast';
import { MainContacts, ChatContact, initials, tint } from '../../../shared/reusables/main-contacts/main-contacts';
import { ChatService } from '../../../core/services/main/chat/chat.service';
import { ChatEvent, ChatMessage, Conversation, ReplyQuote } from '../../../core/models/interface/chat.interface';
import { TPipe } from '../../../core/i18n/t.pipe';
import { tr } from '../../../core/i18n/i18n.service';
import { ChatAttachment } from './parts/chat-attachment';
import { FileCard } from './parts/file-card';
import { EmojiPicker } from './parts/emoji-picker';
import { MessageSearch } from './parts/message-search';
import { Recording, VoiceRecorder } from './parts/voice-recorder';
import { FILE_ACCEPT, fileProblem, fileSize } from './parts/files';

/** A message typed here that the server has not confirmed yet. */
interface Pending {
  conversationId: string;
  clientId: string;
  content: string;
  failed: boolean;
  replyTo?: ReplyQuote;
  /** preview is a local address of a picture, shown until the server has it. */
  upload?: { file: File; voiceSeconds?: number; preview?: string };
}

const TYPING_SEND_MS = 2500;
const TYPING_SHOW_MS = 4000;
/** How far a bubble is dragged right before letting go replies to it. */
const SWIPE_REPLY_PX = 56;
/** Messages this close together from one person are shown as one block. */
const GROUP_MS = 5 * 60_000;
const EMOJI_ONLY = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Modifier}|\u200d|\ufe0f|\s)+$/u;

@Component({
  selector: 'app-chat',
  imports: [NgTemplateOutlet, FormsModule, NgIcon, MainContacts, TPipe, RouterLink, SkeletonModule, ToastModule, ChatAttachment, FileCard, EmojiPicker, MessageSearch, VoiceRecorder],
  providers: [
    MessageService,
    provideIcons({ matSendOutline, matAttachFileOutline, matMicOutline, matVideocamOutline, matCallOutline, matMoreHorizOutline, matArrowBackOutline, matSentimentSatisfiedOutline, matChatOutline, matReplyOutline, matCloseOutline, matSearchOutline, matDescriptionOutline, matMoreVertOutline, matCheckOutline, matDoneAllOutline }),
  ],
  templateUrl: './chat.html',
  styleUrl: './chat.scss',
})
export class ChatPage {
  private chat = inject(ChatService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private toast = inject(MessageService);
  private account = inject(AccountService);
  private destroyRef = inject(DestroyRef);

  private msgList?: ElementRef<HTMLDivElement>;
  private listSize?: ResizeObserver;

  // the list shrinks when the emoji, file or reply panel opens: keep the newest message visible
  @ViewChild('msgList') private set messageList(el: ElementRef<HTMLDivElement> | undefined) {
    this.msgList = el;
    this.listSize?.disconnect();
    if (!el || typeof ResizeObserver === 'undefined') return;
    this.listSize = new ResizeObserver(() => this.onMediaLoaded());
    this.listSize.observe(el.nativeElement);
  }
  @ViewChild('input') private input?: ElementRef<HTMLInputElement>;

  initials = initials;
  tint = tint;
  messageInputValue = '';
  private lastTypingSent = 0;
  private typingTimer?: ReturnType<typeof setTimeout>;

  activeId = this.chat.activeId;
  loadingList = this.chat.loading;
  messages = signal<ChatMessage[]>([]);
  pending = signal<Pending[]>([]);
  hasMore = signal(false);
  /** The messages with what their neighbours decide: day heading and where a block starts and ends. */
  thread = computed(() => {
    const list = this.messages();
    const joined = (a: ChatMessage | undefined, b: ChatMessage | undefined) =>
      !!a && !!b && a.senderId === b.senderId &&
      Date.parse(b.sentAt) - Date.parse(a.sentAt) < GROUP_MS &&
      startOfDay(new Date(a.sentAt)) === startOfDay(new Date(b.sentAt));
    return list.map((msg, i) => {
      const day = startOfDay(new Date(msg.sentAt));
      return {
        msg,
        day: i === 0 || day !== startOfDay(new Date(list[i - 1].sentAt)) ? dayLabel(day) : '',
        first: !joined(list[i - 1], msg),
        last: !joined(msg, list[i + 1]),
      };
    });
  });
  /** Sent from this screen: already on it as pending, so they do not animate in again. */
  sentHere = new Set<string>();
  loadingMessages = signal(false);
  loadingOlder = signal(false);
  loadFailed = signal(false);
  typing = signal(false);
  replyingTo = signal<ReplyQuote | null>(null);
  /** The chosen file waiting to be sent, with a preview for images. */
  draft = signal<{ file: File; preview?: string } | null>(null);
  emojiOpen = signal(false);
  searchOpen = signal(false);
  /** The three-dot menu of the open conversation. */
  moreOpen = signal(false);
  recording = signal(false);
  dragging = signal(false);
  fileAccept = FILE_ACCEPT;
  fileSize = fileSize;
  /** The shape of a conversation, shown while one loads for the first time. */
  skeletonBubbles = [
    { width: '55%', height: '2.25rem', mine: false },
    { width: '40%', height: '2.25rem', mine: false },
    { width: '48%', height: '3.25rem', mine: true },
    { width: '62%', height: '2.25rem', mine: false },
    { width: '35%', height: '2.25rem', mine: true },
    { width: '52%', height: '2.25rem', mine: true },
  ];
  /** The message just jumped to, briefly highlighted. */
  flashId = signal<string | null>(null);
  swipe = signal<{ id: string; dx: number } | null>(null);
  private touch?: { x: number; y: number };
  private flashTimer?: ReturnType<typeof setTimeout>;

  active = computed(() => this.chat.conversations().find((c) => c.id === this.activeId()) ?? null);
  activePending = computed(() => this.pending().filter((p) => p.conversationId === this.activeId()));

  loadingContacts = this.chat.loading;
  contactsFailed = this.chat.failed;

  contacts = computed<ChatContact[]>(() =>
    this.chat.conversations().map((c) => ({
      id: c.id,
      name: c.name,
      avatar: c.avatarUrl,
      lastMessage: this.preview(c),
      about: c.direct ? c.username : c.jobTitle,
      subtitle: c.direct || !c.lastMessage ? undefined : c.jobTitle,
      request: c.request,
      time: c.lastMessageAt ? this.shortTime(c.lastMessageAt) : '',
      isOnline: c.online,
      unread: c.unread,
    })),
  );

  private preview(c: Conversation) {
    if (!c.lastMessage) return c.direct ? `@${c.username}` : c.jobTitle;
    const icon = { VOICE: '🎤', IMAGE: '📷', FILE: '📎' };
    const label = c.lastAttachment === 'VOICE' ? tr('Voice message') : c.lastMessage;
    const text = c.lastAttachment ? `${icon[c.lastAttachment]} ${label}` : label;
    return c.lastMine ? `${tr('You')}: ${text}` : text;
  }

  reloadContacts() {
    this.chat.reload();
  }

  /** The newest of my messages the other side has already read. */
  seenId = computed(() => {
    const readAt = this.active()?.peerReadAt;
    if (!readAt) return null;
    const limit = new Date(readAt).getTime();
    const read = this.messages().filter((m) => this.chat.isMine(m.senderId) && new Date(m.sentAt).getTime() <= limit);
    return read.at(-1)?.id ?? null;
  });

  constructor() {
    this.chat.start();
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => this.show(params.get('c')));
    this.chat.events.pipe(takeUntilDestroyed()).subscribe((event) => this.onEvent(event));

    // Beside the list there is room for a conversation, so the newest one is opened, once.
    // A message request waits to be picked by hand.
    let opened = false;
    effect(() => {
      const first = this.chat.conversations().find((c) => !c.request);
      if (opened || !first || !this.wide()) return;
      opened = true;
      if (!this.route.snapshot.queryParamMap.get('c')) {
        this.router.navigate(['/chat'], { queryParams: { c: first.id }, replaceUrl: true });
      }
    });

    const onVisible = () => this.markReadIfVisible();
    document.addEventListener('visibilitychange', onVisible);
    this.destroyRef.onDestroy(() => {
      document.removeEventListener('visibilitychange', onVisible);
      clearTimeout(this.typingTimer);
      clearTimeout(this.flashTimer);
      this.setDraft(null);
      this.remember();
      this.activeId.set(null);
    });
  }

  private wide() {
    return typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches;
  }

  /** The URL (?c=id) says which conversation is open. */
  onContactSelected(contact: ChatContact) {
    this.router.navigate(['/chat'], { queryParams: { c: contact.id } });
  }

  back() {
    this.router.navigate(['/chat']);
  }

  isMine(m: ChatMessage) {
    return this.chat.isMine(m.senderId);
  }

  /** Messages of the signed-in user's side sit on the right, including teammates'. */
  onMySide(m: ChatMessage) {
    return this.active()?.role === 'TEAM' ? m.fromTeam : !m.fromTeam;
  }

  shortTime(iso: string) {
    const d = new Date(iso);
    const time = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    const days = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86_400_000);
    if (days === 0) return time;
    if (days === 1) return tr('Yesterday');
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: '2-digit' });
  }

  messageTime(iso: string) {
    return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  }

  /** A few emoji and nothing else are shown large, without a bubble. */
  isEmojiOnly(content: string) {
    return content.length <= 12 && EMOJI_ONLY.test(content);
  }

  /** Keep what is loaded of the open conversation for the next visit. */
  private remember() {
    const id = this.activeId();
    if (!id || this.loadingMessages() || this.loadFailed()) return;
    this.chat.history.set(id, { messages: this.messages(), hasMore: this.hasMore() });
  }

  private show(id: string | null) {
    this.remember();
    this.sentHere.clear();
    this.activeId.set(id);
    const cached = id ? this.chat.history.get(id) : undefined;
    this.messages.set(cached?.messages ?? []);
    this.hasMore.set(cached?.hasMore ?? false);
    this.loadingMessages.set(false);
    this.typing.set(false);
    this.loadFailed.set(false);
    this.replyingTo.set(null);
    this.setDraft(null);
    this.emojiOpen.set(false);
    this.searchOpen.set(false);
    this.recording.set(false);
    this.dragging.set(false);
    this.flashId.set(null);
    this.messageInputValue = '';
    if (!id) return;

    if (cached) this.scrollToEnd();
    else this.loadingMessages.set(true);
    this.chat.fetch(id).subscribe({
      next: () => this.markReadIfVisible(),
      error: () => this.failedToLoad(id),
    });
    this.chat.messages(id).subscribe({
      next: (page) => {
        if (this.activeId() !== id) return;
        const known = new Set(cached?.messages.map((m) => m.id));
        const joins = page.items.some((m) => known.has(m.id));
        // more than a page arrived since the last visit: drop the old copy rather than leave a gap
        if (cached && !joins) this.messages.set([]);
        const atEnd = this.isAtEnd();
        this.add(page.items);
        if (!joins) this.hasMore.set(page.hasMore);
        this.loadingMessages.set(false);
        if (!cached || atEnd) this.scrollToEnd();
      },
      error: () => this.failedToLoad(id),
    });
  }

  private failedToLoad(id: string) {
    if (this.activeId() !== id) return;
    this.loadingMessages.set(false);
    // a remembered conversation stays readable
    if (!this.messages().length) this.loadFailed.set(true);
  }

  /** Merge messages by id, oldest first, and drop the pending copies they confirm. */
  private add(incoming: ChatMessage[]) {
    if (!incoming.length) return;
    this.messages.update((list) => {
      const byId = new Map(list.map((m) => [m.id, m]));
      for (const m of incoming) byId.set(m.id, m);
      return [...byId.values()].sort((a, b) => Date.parse(a.sentAt) - Date.parse(b.sentAt));
    });
    const confirmed = new Set(incoming.map((m) => m.clientId));
    this.pending.update((list) => list.filter((p) => !confirmed.has(p.clientId)));
  }

  loadOlder() {
    const id = this.activeId();
    const first = this.messages()[0];
    if (!id || !first || this.loadingOlder()) return;
    this.loadingOlder.set(true);
    this.chat.messages(id, { before: first.id }).subscribe({
      next: (page) => {
        this.loadingOlder.set(false);
        if (this.activeId() !== id) return;
        const el = this.msgList?.nativeElement;
        const fromBottom = el ? el.scrollHeight - el.scrollTop : 0;
        this.add(page.items);
        this.hasMore.set(page.hasMore);
        // keep the reader where they were while older messages appear above
        setTimeout(() => el && (el.scrollTop = el.scrollHeight - fromBottom));
      },
      error: () => this.loadingOlder.set(false),
    });
  }

  private onEvent(event: ChatEvent) {
    const id = this.activeId();
    if (!id) return;
    if (event.type === 'resync') {
      // read receipts may have been missed while disconnected
      this.chat.fetch(id).subscribe({ error: () => {} });
      this.catchUp(id);
    } else if (event.type === 'message' && event.data.conversationId === id) {
      const atEnd = this.isAtEnd();
      this.add([event.data]);
      if (!this.isMine(event.data)) {
        this.typing.set(false);
        if (document.visibilityState === 'visible' && !this.active()?.request) this.chat.markRead(id);
      }
      if (atEnd || this.isMine(event.data)) this.scrollToEnd();
    } else if (event.type === 'typing' && event.data.conversationId === id) {
      if (event.data.byTeam === (this.active()?.role === 'TEAM')) return; // a teammate
      const atEnd = this.isAtEnd();
      this.typing.set(true);
      if (atEnd) this.scrollToEnd();
      clearTimeout(this.typingTimer);
      this.typingTimer = setTimeout(() => this.typing.set(false), TYPING_SHOW_MS);
    }
  }

  /** After a reconnect, fetch what arrived while the stream was down. */
  private catchUp(id: string) {
    const last = this.messages().at(-1);
    if (!last) return;
    this.chat.messages(id, { after: last.id }).subscribe({
      next: (page) => {
        if (this.activeId() !== id) return;
        this.add(page.items);
        if (page.hasMore) this.catchUp(id);
        else if (page.items.length) this.scrollToEnd();
        this.markReadIfVisible();
      },
    });
  }

  /** Answering a message request: accept it, delete it, or block the sender. */
  answering = signal(false);

  acceptRequest(c: Conversation) {
    this.answer(this.chat.accept(c.id));
  }

  deleteRequest(c: Conversation) {
    this.answer(this.chat.decline(c.id), () => this.back());
  }

  blockSender(c: Conversation) {
    if (!c.username) return;
    const block = this.account.block(c.username).pipe(switchMap(() => this.chat.decline(c.id)));
    this.answer(block, () => this.back());
  }

  private answer(request: Observable<unknown>, then?: () => void) {
    if (this.answering()) return;
    this.answering.set(true);
    request.subscribe({
      next: () => {
        this.answering.set(false);
        then?.();
      },
      error: (err: HttpErrorResponse) => {
        this.answering.set(false);
        this.warn(err.error?.message ?? 'Try again later.');
      },
    });
  }

  private markReadIfVisible() {
    const c: Conversation | null = this.active();
    if (c && c.unread > 0 && document.visibilityState === 'visible') this.chat.markRead(c.id);
  }

  reply(m: ChatMessage) {
    if (this.active()?.closed || this.active()?.request) return;
    this.replyingTo.set({
      id: m.id,
      senderId: m.senderId,
      senderName: m.senderName,
      content: m.content || m.attachment?.name || '',
      kind: m.attachment?.kind,
    });
    this.input?.nativeElement.focus();
  }

  quoteName(q: ReplyQuote) {
    return this.chat.isMine(q.senderId) ? tr('You') : q.senderName;
  }

  /** Scroll to a quoted message, paging back through history until it is loaded. */
  jumpTo(messageId: string) {
    const id = this.activeId();
    if (!id) return;
    if (this.messages().some((m) => m.id === messageId)) {
      setTimeout(() => {
        this.msgList?.nativeElement
          .querySelector(`[data-id="${messageId}"]`)
          ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        this.flashId.set(messageId);
        clearTimeout(this.flashTimer);
        this.flashTimer = setTimeout(() => this.flashId.set(null), 1600);
      });
      return;
    }
    const first = this.messages()[0];
    if (!first || !this.hasMore() || this.loadingOlder()) return;
    this.loadingOlder.set(true);
    this.chat.messages(id, { before: first.id }).subscribe({
      next: (page) => {
        this.loadingOlder.set(false);
        if (this.activeId() !== id) return;
        this.add(page.items);
        this.hasMore.set(page.hasMore);
        this.jumpTo(messageId);
      },
      error: () => this.loadingOlder.set(false),
    });
  }

  onTouchStart(event: TouchEvent) {
    this.touch = { x: event.touches[0].clientX, y: event.touches[0].clientY };
  }

  onTouchMove(event: TouchEvent, m: ChatMessage) {
    if (!this.touch || this.active()?.closed) return;
    const dx = event.touches[0].clientX - this.touch.x;
    const dy = event.touches[0].clientY - this.touch.y;
    // a mostly vertical drag is the reader scrolling
    if (dx <= 8 || Math.abs(dy) > dx) {
      this.swipe.set(null);
      return;
    }
    this.swipe.set({ id: m.id, dx: Math.min(dx, SWIPE_REPLY_PX + 16) });
  }

  onTouchEnd(m: ChatMessage) {
    if ((this.swipe()?.dx ?? 0) >= SWIPE_REPLY_PX) this.reply(m);
    this.swipe.set(null);
    this.touch = undefined;
  }

  isRead(m: ChatMessage) {
    const readAt = this.active()?.peerReadAt;
    return !!readAt && Date.parse(m.sentAt) <= Date.parse(readAt);
  }

  sendMessage() {
    this.chat.askToNotify();
    const content = this.messageInputValue.trim();
    const draft = this.draft();
    if (!content && !draft) return;
    const preview = draft?.file.type.startsWith('image/') ? URL.createObjectURL(draft.file) : undefined;
    if (!this.queue(content, draft ? { file: draft.file, preview } : undefined)) return;
    this.messageInputValue = '';
    this.setDraft(null);
    this.emojiOpen.set(false);
  }

  sendVoice(recording: Recording) {
    this.recording.set(false);
    this.queue('', { file: recording.file, voiceSeconds: recording.seconds });
  }

  voiceProblem(reason: string) {
    this.recording.set(false);
    this.warn(reason);
  }

  private queue(content: string, upload?: Pending['upload']) {
    const conversationId = this.activeId();
    if (!conversationId || this.active()?.closed) return false;
    const p: Pending = { conversationId, clientId: newClientId(), content, failed: false, replyTo: this.replyingTo() ?? undefined, upload };
    this.sentHere.add(p.clientId);
    this.pending.update((list) => [...list, p]);
    this.replyingTo.set(null);
    this.lastTypingSent = 0;
    this.scrollToEnd();
    this.deliver(p);
    return true;
  }

  discard(p: Pending) {
    this.pending.update((list) => list.filter((x) => x.clientId !== p.clientId));
  }

  retry(p: Pending) {
    this.setFailed(p.clientId, false);
    this.deliver(p);
  }

  private deliver(p: Pending) {
    const failed = (err: HttpErrorResponse) => {
      this.setFailed(p.clientId, true);
      // the field's own message says why; the general one only says that validation failed
      const reason = err.error?.errors?.[0]?.message ?? err.error?.message ?? 'Try again later.';
      this.toast.add({ severity: 'error', summary: tr('Message not sent'), detail: tr(reason) });
    };
    const done = (m: ChatMessage) => {
      if (this.activeId() === m.conversationId) {
        this.add([m]);
        this.scrollToEnd();
      } else {
        this.pending.update((list) => list.filter((x) => x.clientId !== p.clientId));
      }
    };
    if (!p.upload) {
      this.chat.send(p.conversationId, p.content, p.clientId, p.replyTo?.id).subscribe({ next: done, error: failed });
      return;
    }
    const voice = p.upload.voiceSeconds;
    this.chat
      .sendFile(p.conversationId, p.upload.file, {
        clientId: p.clientId,
        content: p.content,
        replyToId: p.replyTo?.id ?? '',
        voice: voice ? 'true' : '',
        duration: voice ? String(voice) : '',
      })
      .subscribe({
        next: (event) => {
          if (event.type === HttpEventType.Response && event.body) {
            done(event.body.data);
          }
        },
        error: failed,
      });
  }

  onFileInput(event: Event) {
    const input = event.target as HTMLInputElement;
    this.pickFile(input.files?.[0]);
    input.value = ''; // choosing the same file again must fire
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    this.dragging.set(false);
    this.pickFile(event.dataTransfer?.files[0]);
  }

  onDragOver(event: DragEvent) {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    this.dragging.set(true);
  }

  onPaste(event: ClipboardEvent) {
    const file = event.clipboardData?.files[0];
    if (!file) return;
    event.preventDefault();
    this.pickFile(file);
  }

  private pickFile(file?: File) {
    if (!file || !this.activeId() || this.active()?.closed) return;
    const problem = fileProblem(file);
    if (problem) {
      this.warn(problem);
      return;
    }
    this.setDraft(file);
    this.input?.nativeElement.focus();
  }

  setDraft(file: File | null) {
    const old = this.draft()?.preview;
    if (old) URL.revokeObjectURL(old);
    this.draft.set(file && { file, preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined });
  }

  insertEmoji(emoji: string) {
    const el = this.input?.nativeElement;
    const start = el?.selectionStart ?? this.messageInputValue.length;
    const end = el?.selectionEnd ?? start;
    this.messageInputValue = this.messageInputValue.slice(0, start) + emoji + this.messageInputValue.slice(end);
    setTimeout(() => el?.setSelectionRange(start + emoji.length, start + emoji.length));
  }

  jumpFromSearch(messageId: string) {
    this.searchOpen.set(false);
    this.jumpTo(messageId);
  }

  private warn(reason: string) {
    this.toast.add({ severity: 'warn', summary: tr('Not sent'), detail: tr(reason) });
  }

  private setFailed(clientId: string, failed: boolean) {
    this.pending.update((list) => list.map((p) => (p.clientId === clientId ? { ...p, failed } : p)));
  }

  onInput() {
    const id = this.activeId();
    if (!id || !this.messageInputValue.trim() || Date.now() - this.lastTypingSent < TYPING_SEND_MS) return;
    this.lastTypingSent = Date.now();
    this.chat.typing(id);
  }

  onKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') this.replyingTo.set(null);
    // isComposing: Enter is confirming an input method suggestion, not sending
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  /** Whether the reader is at the newest message and should stay there. */
  private stickToEnd = true;

  onScroll() {
    this.stickToEnd = this.isAtEnd();
  }

  onMediaLoaded() {
    if (this.stickToEnd) this.scrollToEnd();
  }

  private isAtEnd() {
    const el = this.msgList?.nativeElement;
    return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }

  private scrollToEnd() {
    this.stickToEnd = true;
    setTimeout(() => {
      const el = this.msgList?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }
}

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function dayLabel(day: number) {
  const now = new Date();
  const days = Math.round((startOfDay(now) - day) / 86_400_000);
  if (days === 0) return tr('Today');
  if (days === 1) return tr('Yesterday');
  const date = new Date(day);
  const year = date.getFullYear() === now.getFullYear() ? undefined : 'numeric';
  return date.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year });
}

function newClientId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}
