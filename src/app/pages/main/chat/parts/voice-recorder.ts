import { Component, DestroyRef, OnInit, inject, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matSendOutline, matDeleteOutline } from '@ng-icons/material-symbols/outline';
import { TPipe } from '../../../../core/i18n/t.pipe';
import { clock } from './files';

const FORMATS = [
  { mime: 'audio/webm;codecs=opus', ext: 'webm' },
  { mime: 'audio/mp4', ext: 'm4a' },
  { mime: 'audio/ogg;codecs=opus', ext: 'ogg' },
];
const MAX_SECONDS = 300;

export interface Recording {
  file: File;
  seconds: number;
}

/** Records from the microphone while it is on screen; replaces the input bar. */
@Component({
  selector: 'app-voice-recorder',
  imports: [NgIcon, TPipe],
  providers: [provideIcons({ matSendOutline, matDeleteOutline })],
  template: `
    <button type="button" class="rec__cancel" (click)="cancelled.emit()" [attr.aria-label]="'Cancel recording' | t" [title]="'Cancel recording' | t">
      <ng-icon name="matDeleteOutline" size="20px" />
    </button>
    <div class="rec__status">
      <span class="rec__dot"></span>
      <span>{{ (ready() ? 'Recording' : 'Waiting for the microphone…') | t }}</span>
      <span class="rec__time">{{ clock(seconds()) }}</span>
    </div>
    <button type="button" class="rec__send" (click)="finish()" [disabled]="!ready()" [attr.aria-label]="'Send' | t" [title]="'Send' | t">
      <ng-icon name="matSendOutline" size="18px" />
    </button>
  `,
  styles: `
    :host { display: flex; align-items: center; gap: 0.5rem; flex-shrink: 0; padding: 0.75rem; border-top: 1px solid rgba(197, 198, 208, 0.4); }
    button { display: grid; place-items: center; flex-shrink: 0; width: 2.5rem; height: 2.5rem; border: none; border-radius: 12px; cursor: pointer; }
    .rec__cancel { background: #fdecec; color: #d92d20; }
    .rec__send { background: #021541; color: #fff; }
    .rec__send:disabled { opacity: 0.45; }
    .rec__status { flex: 1; display: flex; align-items: center; gap: 0.5rem; min-width: 0; font-size: 0.8125rem; color: #45464f; }
    .rec__time { margin-left: auto; font-variant-numeric: tabular-nums; }
    .rec__dot { width: 0.625rem; height: 0.625rem; flex-shrink: 0; border-radius: 50%; background: #d92d20; animation: blink 1s steps(2, start) infinite; }
    @keyframes blink { to { visibility: hidden; } }
  `,
})
export class VoiceRecorder implements OnInit {
  recorded = output<Recording>();
  cancelled = output<void>();
  /** An i18n key saying why recording is not possible. */
  problem = output<string>();

  ready = signal(false);
  seconds = signal(0);
  clock = clock;

  private recorder?: MediaRecorder;
  private chunks: Blob[] = [];
  private startedAt = 0;
  private timer?: ReturnType<typeof setInterval>;
  private destroyed = false;
  private send = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.release();
    });
  }

  async ngOnInit() {
    const format = typeof MediaRecorder !== 'undefined' && FORMATS.find((f) => MediaRecorder.isTypeSupported(f.mime));
    if (!format || !navigator.mediaDevices?.getUserMedia) {
      this.problem.emit('This browser cannot record voice messages.');
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      if (!this.destroyed) this.problem.emit('Allow microphone access to record a voice message.');
      return;
    }
    if (this.destroyed) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    this.recorder = new MediaRecorder(stream, { mimeType: format.mime });
    this.recorder.ondataavailable = (e) => e.data.size && this.chunks.push(e.data);
    this.recorder.onstop = () => {
      if (!this.send || this.destroyed) return;
      const seconds = Math.max(1, Math.round((Date.now() - this.startedAt) / 1000));
      this.recorded.emit({ file: new File(this.chunks, `voice.${format.ext}`, { type: format.mime }), seconds });
    };
    this.recorder.start();
    this.startedAt = Date.now();
    this.ready.set(true);
    this.timer = setInterval(() => {
      this.seconds.set((Date.now() - this.startedAt) / 1000);
      if (this.seconds() >= MAX_SECONDS) this.finish();
    }, 250);
  }

  finish() {
    if (this.recorder?.state !== 'recording') return;
    this.send = true;
    clearInterval(this.timer);
    this.recorder.stop();
    this.recorder.stream.getTracks().forEach((t) => t.stop());
  }

  /** Always give the microphone back. */
  private release() {
    clearInterval(this.timer);
    if (this.recorder?.state === 'recording') this.recorder.stop();
    this.recorder?.stream.getTracks().forEach((t) => t.stop());
  }
}
