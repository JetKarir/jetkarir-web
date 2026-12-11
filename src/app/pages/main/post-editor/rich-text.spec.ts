import { formatBody } from '../../../shared/reusables/post-card/format';
import { htmlToMarks } from './rich-text';

function marks(html: string) {
  const el = document.createElement('div');
  el.innerHTML = html;
  return htmlToMarks(el);
}

describe('post description formats', () => {
  it('turns what the editor shows into marks', () => {
    expect(marks('a <b>bold</b>, <i>italic</i> and <u>under</u>')).toBe('a **bold**, *italic* and __under__');
    expect(marks('<ul><li>one</li><li><b>two</b></li></ul>')).toBe('- one\n- **two**');
    expect(marks('<blockquote>said<br>twice</blockquote>')).toBe('> said\n> twice');
    expect(marks('see <a href="https://x.test/a_b">here</a>')).toBe('see [here](https://x.test/a_b)');
  });

  it('keeps lines, as browsers split them', () => {
    expect(marks('first<div>second</div><div><br></div><div>fourth</div>')).toBe('first\nsecond\n\nfourth');
    expect(marks('a<br>b<br>')).toBe('a\nb');
  });

  it('keeps marks tight around words', () => {
    expect(marks('<b>word </b>next')).toBe('**word** next');
    expect(marks('<b> </b>x')).toBe(' x');
  });

  it('drops anything else, including unsafe links', () => {
    expect(marks('<span style="color:red">red</span><img src=x onerror=alert(1)>')).toBe('red');
    expect(marks('<a href="javascript:alert(1)">go</a><script>bad()</script>')).toBe('go');
  });

  it('comes back the same after being shown again', () => {
    const text = 'Intro **bold** and ***both***\n\n- one\n- *two*\n> quote\n[a_b](https://x.test/a_b__c)';
    expect(marks(formatBody(text))).toBe(text);
  });

  it('never lets typed text become markup', () => {
    const html = formatBody('<img onerror=1> [x](javascript:alert) [y](https://a.test/"onmouseover=1)');
    const el = document.createElement('div');
    el.innerHTML = html;
    expect(el.querySelector('img')).toBeNull();
    for (const a of Array.from(el.querySelectorAll('a'))) {
      expect(a.getAttribute('href')).toMatch(/^https:/);
      expect(a.getAttribute('onmouseover')).toBeNull();
    }
  });
});
