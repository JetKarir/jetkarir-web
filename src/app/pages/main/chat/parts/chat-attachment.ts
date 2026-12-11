import { Component, DestroyRef, OnInit, inject, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matDownloadOutline, matDescriptionOutline, matPlayArrowOutline, matPauseOutline, matCloseOutline } from '@ng-icons/material-symbols/outline';
import { SkeletonModule } from 'primeng/skeleton';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { TPipe } from '../../../../core/i18n/t.pipe';
import { ChatService } from '../../../../core/services/main/chat/chat.service';
import { ChatMessage } from '../../../../core/models/interface/chat.interface';
import { clock } from './files';
import { FileCard } from './file-card';

/** The image, file or voice recording of a message, fetched with the user's token. */
@Component({
  selector: 'app-chat-attachment',
  imports: [NgIcon, TPipe, SkeletonModule, FileCard],
  providers: [provideIcons({ matDownloadOutline, matDescriptionOutline, matPlayArrowOutline, matPauseOutline, matCloseOutline })],
  templateUrl: './chat-attachment.html',
  styleUrl: './chat-attachment.scss',
})
export class ChatAttachment implements OnInit {
  private chat = inject(ChatService);
  private sanitizer = inject(DomSanitizer);
  private frame?: SafeResourceUrl;

  message = input.required<ChatMessage>();
  /** An image finished loading and changed the height of the list. */
  resized = output<void>();

  url = signal<string | null>(null);
  loading = signal(false);
  failed = signal(false);
  zoomed = signal(false);
  playing = signal(false);
  elapsed = signal(0);

  private audio?: HTMLAudioElement;
  private destroyed = false;

  clock = clock;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.audio?.pause();
      const url = this.url();
      if (url) URL.revokeObjectURL(url);
    });
  }

  ngOnInit() {
    // images show by themselves; files and recordings wait for a tap
    if (this.message().attachment?.kind === 'IMAGE') this.load();
  }

  load(then?: (url: string) => void) {
    const loaded = this.url();
    if (loaded) return then?.(loaded);
    if (this.loading()) return;
    this.loading.set(true);
    this.failed.set(false);
    const m = this.message();
    this.chat.download(m.conversationId, m.id).subscribe({
      next: (blob) => {
        this.loading.set(false);
        if (this.destroyed) return;
        const url = URL.createObjectURL(blob);
        this.url.set(url);
        then?.(url);
      },
      error: () => {
        this.loading.set(false);
        this.failed.set(true);
      },
    });
  }

  save() {
    this.load((url) => {
      const a = document.createElement('a');
      a.href = url;
      a.download = this.message().attachment!.name;
      a.click();
    });
  }

  isPdf() {
    return this.message().attachment?.name.toLowerCase().endsWith('.pdf') ?? false;
  }

  /** A PDF is read here in the chat; other documents are downloaded. */
  open() {
    if (!this.isPdf()) return this.save();
    this.load(() => this.zoomed.set(true));
  }

  /** Only ever the local address of a file this component downloaded itself. */
  trusted(url: string) {
    return (this.frame ??= this.sanitizer.bypassSecurityTrustResourceUrl(url));
  }

  toggle() {
    if (this.audio && this.playing()) return this.audio.pause();
    this.load((url) => {
      if (!this.audio) {
        const audio = new Audio(url);
        audio.onplay = () => this.playing.set(true);
        audio.onpause = () => this.playing.set(false);
        audio.ontimeupdate = () => this.elapsed.set(audio.currentTime);
        audio.onended = () => this.elapsed.set(0);
        this.audio = audio;
      }
      this.audio.play().catch(() => this.failed.set(true));
    });
  }

  seek(event: Event) {
    const seconds = Number((event.target as HTMLInputElement).value);
    this.elapsed.set(seconds);
    if (this.audio) this.audio.currentTime = seconds;
  }
}
