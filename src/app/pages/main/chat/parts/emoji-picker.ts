import { Component, computed, output, signal } from '@angular/core';
import { TPipe } from '../../../../core/i18n/t.pipe';

// "emoji words" pairs; the words (Indonesian and English) are what search matches
const GROUPS = [
  {
    icon: '😀',
    name: 'Smileys',
    items:
      '😀 senyum smile|😁 nyengir grin|😂 ngakak ketawa joy lol|🤣 guling rofl|😊 malu senang blush|😉 kedip wink|😍 cinta love eyes|😘 cium kiss|😎 keren cool|🤔 mikir thinking|😅 keringat sweat|🙂 senyum tipis|🙃 terbalik upside|😴 tidur sleep|😢 sedih nangis sad cry|😭 nangis sob|😡 marah angry|😱 kaget shock|🥳 pesta party|🥺 mohon please|😇 malaikat angel|🤗 peluk hug|😬 canggung awkward|😃 gembira happy|😄 tertawa laugh|😆 ngakak haha|🥲 haru terharu|☺️ tersipu|😋 enak yummy|😛 melet tongue|😜 melet kedip|🤪 gila crazy|😝 melek lidah|🤑 duit mata uang|🤭 ups tutup mulut|🤫 diam sst shh|🤨 curiga alis|😐 datar neutral|😑 males|😶 bungkam|😏 sinis smirk|😒 bete unamused|🙄 putar mata eyeroll|😮‍💨 hela napas lega|🤥 bohong|😌 lega relieved|😔 murung pensive|😪 ngantuk sleepy|🤤 ngiler|😷 masker sakit sick|🤒 demam fever|🤕 luka perban|🤢 mual|🤮 muntah|🤧 flu bersin|🥵 panas hot|🥶 dingin cold|😵 pusing dizzy|🤯 meledak mind blown|🤠 koboi|🥸 samaran|🤓 kutu buku nerd|🧐 teliti monocle|😕 bingung confused|😟 khawatir worried|🙁 cemberut|😮 wow|😯 oh|😲 terkejut astonished|😳 tersipu kaget flushed|😦 melongo|😨 takut fear|😰 cemas anxious|😥 kecewa|😓 lesu|😞 sedih kecewa|😖 pusing frustrasi|😣 susah|😩 capek lelah weary|😫 lelah tired|🥱 nguap bosan yawn|😤 kesal huff|😠 jengkel|🤬 umpat|😈 jahil devil|💀 tengkorak mati skull|💩 pup poop|🤡 badut clown|👻 hantu ghost|👽 alien|🤖 robot bot|🙈 monyet tutup mata malu|🙉 tutup telinga|🙊 tutup mulut|🥹 mata berkaca|🫠 meleleh melt|🫡 hormat salute|🫢 kaget tutup mulut|🫣 ngintip peek',
  },
  {
    icon: '👍',
    name: 'Gestures',
    items:
      '👍 jempol oke ok like|👎 jelek dislike|👌 sip ok|🙏 makasih mohon terima kasih thanks pray|👏 tepuk applause|🙌 hore yay|👋 halo hai bye wave|🤝 salaman deal handshake|💪 semangat kuat strong|✌️ damai peace|🤞 semoga luck|👉 tunjuk point|👀 lihat eyes|✋ stop|🤙 telepon call|✍️ tulis write|🤚 punggung tangan|🖐️ lima jari|🖖 vulcan|🤌 maksudnya pinched|🤏 sedikit kecil|🤟 sayang kamu|🤘 metal rock|👈 kiri left|👆 atas up|👇 bawah down|☝️ satu|✊ tinju fist|👊 tos bump|🤛 tinju kiri|🤜 tinju kanan|👐 tangan terbuka|🤲 doa berdoa|🙋 angkat tangan saya|🙇 membungkuk maaf|🤦 tepok jidat facepalm|🤷 entah gatau shrug|💁 info|🙅 tidak no|🙆 boleh oke|🧠 otak brain|👨‍💻 programmer developer|👩‍💻 programmer wanita|🧑‍💼 pegawai office worker|👥 tim orang team people|🫶 hati tangan|🫰 saranghae',
  },
  {
    icon: '🐶',
    name: 'Animals',
    items:
      '🐶 anjing dog|🐱 kucing cat|🐭 tikus mouse|🐹 hamster|🐰 kelinci rabbit|🦊 rubah fox|🐻 beruang bear|🐼 panda|🐨 koala|🐯 harimau tiger|🦁 singa lion|🐮 sapi cow|🐷 babi pig|🐸 katak frog|🐵 monyet monkey|🐔 ayam chicken|🐧 penguin|🐦 burung bird|🦆 bebek duck|🦉 burung hantu owl|🐺 serigala wolf|🐴 kuda horse|🦄 unicorn|🐝 lebah bee|🦋 kupu butterfly|🐌 siput snail|🐢 kura turtle|🐍 ular snake|🐙 gurita octopus|🐠 ikan fish|🐬 lumba dolphin|🐳 paus whale|🌸 bunga sakura flower|🌹 mawar rose|🌻 bunga matahari sunflower|🌱 tunas tumbuh seedling|🌳 pohon tree|🌴 palem palm|🍀 semanggi lucky|🌈 pelangi rainbow|☀️ matahari cerah sun|🌤️ berawan|☁️ awan cloud|🌧️ hujan rain|⛈️ badai storm|❄️ salju snow',
  },
  {
    icon: '🍔',
    name: 'Food',
    items:
      '🍔 burger|🍟 kentang fries|🌭 sosis hotdog|🥪 roti isi sandwich|🌮 taco|🍜 mie ramen noodle|🍝 pasta spaghetti|🍛 kari nasi curry|🍚 nasi rice|🍙 onigiri|🍣 sushi|🍤 udang shrimp|🍗 paha ayam|🍖 daging meat|🥩 steak|🍳 telur masak egg|🥗 salad|🍲 sup soto|🍢 sate|🥟 pangsit dumpling|🍞 roti bread|🥐 croissant|🧀 keju cheese|🍩 donat donut|🍪 biskuit cookie|🍰 kue cake|🧁 cupcake|🍫 coklat chocolate|🍬 permen candy|🍦 es krim ice cream|🍎 apel apple|🍌 pisang banana|🍉 semangka watermelon|🍇 anggur grape|🍓 stroberi strawberry|🥭 mangga mango|🍍 nanas pineapple|🥑 alpukat avocado|🌶️ cabai pedas chili|🍵 teh tea|🥤 minuman drink|🧋 boba|🧃 jus juice|🥛 susu milk',
  },
  {
    icon: '⚽',
    name: 'Activities',
    items:
      '⚽ bola sepak soccer|🏀 basket|🏐 voli|🎾 tenis|🏸 badminton bulu tangkis|🏓 pingpong|🏊 renang swim|🏃 lari run|🚴 sepeda bike|🧘 yoga|🏋️ angkat beban gym|🎮 game main|🎲 dadu|🎨 lukis seni art|🎬 film movie|🎵 nada musik music|🎶 lagu song|🎸 gitar guitar|🎁 kado hadiah gift|🎈 balon balloon|🎊 pesta confetti|🏖️ pantai liburan beach|⛰️ gunung mountain|🏕️ kemah camping|🏠 rumah home|🏫 sekolah school|🏥 rumah sakit hospital|🚗 mobil car|🏍️ motor|🚌 bus|🚆 kereta train|🚢 kapal ship|⛽ bensin fuel|🗺️ peta map|📍 lokasi pin|🌍 dunia world earth',
  },
  {
    icon: '💼',
    name: 'Work',
    items:
      '💼 kerja koper work job|📄 dokumen cv resume document|📎 lampiran clip|📅 jadwal tanggal calendar date|⏰ alarm waktu time|💻 laptop komputer|📞 telepon phone|📧 email surat mail|📌 pin penting|✅ centang selesai done check|❌ silang batal cancel|⚠️ awas warning|❓ tanya question|💡 ide idea|🚀 roket launch|🎯 target|📈 naik grafik growth|💰 uang gaji money salary|🏢 kantor office|🎓 lulus graduate|📝 catatan memo note|📋 papan klip clipboard|📁 folder|📂 folder buka|🗂️ arsip|📊 diagram chart|📉 turun grafik|🖊️ pulpen pen|✏️ pensil pencil|📚 buku books|📖 baca read|🔍 cari search|🔒 kunci aman lock|🔑 kunci key|🖥️ monitor desktop|📱 hp handphone smartphone|⌨️ keyboard|🖱️ mouse|🖨️ printer|📷 kamera foto camera|🎥 video|🎤 mikrofon mic|🎧 headset musik|🔔 notifikasi lonceng bell|📣 pengumuman megaphone|💬 chat pesan message|📤 kirim outbox|📥 masuk inbox|🔗 tautan link|⚙️ pengaturan setting|🛠️ alat tools|🐛 bug|⚡ cepat kilat fast|🏆 piala juara trophy|🥇 emas nomor satu|💵 duit cash|💳 kartu card|🧾 struk invoice|✈️ pesawat dinas flight|🗓️ kalender',
  },
  {
    icon: '❤️',
    name: 'Symbols',
    items:
      '❤️ hati cinta love heart|🧡 hati oranye|💛 hati kuning|💚 hati hijau|💙 hati biru|🔥 api mantap gacor fire|⭐ bintang star|✨ kilau sparkle|🎉 selamat pesta congrats|🎂 ulang tahun cake birthday|☕ kopi coffee|🍕 pizza makan food|🌟 bintang terang|💯 seratus sempurna perfect|⏳ tunggu wait|🌙 malam night|💜 hati ungu|🖤 hati hitam|🤍 hati putih|🤎 hati coklat|💔 patah hati broken|💕 dua hati|💖 hati berkilau|💗 hati tumbuh|💘 panah cinta|💝 hati kado|❗ seru penting|‼️ seru dua|⁉️ tanya seru|✔️ benar check|☑️ ceklis|➕ tambah plus|➖ kurang minus|➡️ panah kanan|⬅️ panah kiri|⬆️ panah atas|⬇️ panah bawah|🔄 ulang refresh|🔴 merah|🟡 kuning|🟢 hijau|🔵 biru|⛔ dilarang|🚫 jangan|🆗 oke|🆕 baru new|💤 zzz tidur|💢 marah|💥 boom|💫 pusing bintang|💦 keringat air|💨 kabur cepat|🕐 jam clock',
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
    input { padding: 0.375rem 0.625rem; border: none; border-radius: 8px; background: #e5eeff; font-size: 0.8125rem; outline: none; }
    @media (max-width: 1023px) { input { font-size: 1rem; } }
    button { border: none; background: transparent; border-radius: 8px; cursor: pointer; line-height: 1; }
    button:hover { background: #eff4ff; }
    .tabs { display: flex; flex-wrap: wrap; gap: 0.25rem; }
    .tabs button { padding: 0.25rem 0.5rem; font-size: 1rem; }
    .tabs button.active { background: #e5eeff; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(2.25rem, 1fr)); max-height: 13rem; overflow-y: auto; }
    .grid button { height: 2.25rem; font-size: 1.25rem; }
    .grid p { grid-column: 1 / -1; padding: 0.75rem; text-align: center; font-size: 0.8125rem; color: #697086; }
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
