import { Component, computed, output, signal } from '@angular/core';
import { TPipe } from '../../../../core/i18n/t.pipe';

// "emoji words" pairs; the words (Indonesian and English) are what search matches
const GROUPS = [
  {
    icon: '😀',
    name: 'Smileys',
    items:
      '😀 senyum smile|😁 nyengir grin|😂 ngakak ketawa joy lol|🤣 guling rofl|😊 malu senang blush|😉 kedip wink|😍 cinta love eyes|😘 cium kiss|😎 keren cool|🤔 mikir thinking|😅 keringat sweat|🙂 senyum tipis|🙃 terbalik upside|😴 tidur sleep|😢 sedih nangis sad cry|😭 nangis sob|😡 marah angry|😱 kaget shock|🥳 pesta party|🥺 mohon please|😇 malaikat angel|🤗 peluk hug|😬 canggung awkward',
  },
  {
    icon: '👍',
    name: 'Gestures',
    items:
      '👍 jempol oke ok like|👎 jelek dislike|👌 sip ok|🙏 makasih mohon terima kasih thanks pray|👏 tepuk applause|🙌 hore yay|👋 halo hai bye wave|🤝 salaman deal handshake|💪 semangat kuat strong|✌️ damai peace|🤞 semoga luck|👉 tunjuk point|👀 lihat eyes|✋ stop|🤙 telepon call|✍️ tulis write',
  },
  {
    icon: '💼',
    name: 'Work',
    items:
      '💼 kerja koper work job|📄 dokumen cv resume document|📎 lampiran clip|📅 jadwal tanggal calendar date|⏰ alarm waktu time|💻 laptop komputer|📞 telepon phone|📧 email surat mail|📌 pin penting|✅ centang selesai done check|❌ silang batal cancel|⚠️ awas warning|❓ tanya question|💡 ide idea|🚀 roket launch|🎯 target|📈 naik grafik growth|💰 uang gaji money salary|🏢 kantor office|🎓 lulus graduate',
  },
  {
    icon: '❤️',
    name: 'Symbols',
    items:
      '❤️ hati cinta love heart|🧡 hati oranye|💛 hati kuning|💚 hati hijau|💙 hati biru|🔥 api mantap gacor fire|⭐ bintang star|✨ kilau sparkle|🎉 selamat pesta congrats|🎂 ulang tahun cake birthday|☕ kopi coffee|🍕 pizza makan food|🌟 bintang terang|💯 seratus sempurna perfect|⏳ tunggu wait|🌙 malam night',
  },
];

const ALL = GROUPS.flatMap((g) =>
  g.items.split('|').map((item) => {
    const [emoji, ...words] = item.split(' ');
    return { emoji, words: words.join(' '), group: g.name };
  }),
);

@Component({
  selector: 'app-emoji-picker',
  imports: [TPipe],
  template: `
    <input type="search" [placeholder]="'Search emoji…' | t" [attr.aria-label]="'Search emoji…' | t" [value]="query()" (input)="query.set($any($event.target).value)" />
    <div class="tabs">
      @for (g of groups; track g.name) {
        <button type="button" [class.active]="!query() && group() === g.name" (click)="query.set(''); group.set(g.name)" [attr.aria-label]="g.name | t">{{ g.icon }}</button>
      }
    </div>
    <div class="grid">
      @for (e of shown(); track e.emoji) {
        <button type="button" (click)="picked.emit(e.emoji)" [title]="e.words">{{ e.emoji }}</button>
      } @empty {
        <p>{{ 'No emoji found.' | t }}</p>
      }
    </div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 0.5rem; flex-shrink: 0; padding: 0.5rem 0.75rem; border-top: 1px solid rgba(197, 198, 208, 0.4); }
    input { padding: 0.375rem 0.625rem; border: none; border-radius: 8px; background: #e5eeff; font-size: 0.75rem; outline: none; }
    @media (max-width: 1023px) { input { font-size: 1rem; } }
    button { border: none; background: transparent; border-radius: 8px; cursor: pointer; line-height: 1; }
    button:hover { background: #eff4ff; }
    .tabs { display: flex; gap: 0.25rem; }
    .tabs button { padding: 0.25rem 0.5rem; font-size: 1rem; }
    .tabs button.active { background: #e5eeff; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(2.25rem, 1fr)); max-height: 9rem; overflow-y: auto; }
    .grid button { height: 2.25rem; font-size: 1.25rem; }
    .grid p { grid-column: 1 / -1; padding: 0.75rem; text-align: center; font-size: 0.75rem; color: #697086; }
  `,
})
export class EmojiPicker {
  picked = output<string>();
  groups = GROUPS;
  group = signal(GROUPS[0].name);
  query = signal('');
  shown = computed(() => {
    const q = this.query().trim().toLowerCase();
    return q ? ALL.filter((e) => e.words.includes(q)) : ALL.filter((e) => e.group === this.group());
  });
}
