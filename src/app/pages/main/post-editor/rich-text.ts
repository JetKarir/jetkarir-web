/**
 * The way back from what the editor shows to the marks that are stored (see formatBody).
 * Only the text and these few formats survive; any other markup is dropped.
 */
export function htmlToMarks(root: Node): string {
  return lines(root).join('\n').replace(/\n+$/, '');
}

const BLOCKS = new Set(['P', 'DIV', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'PRE']);

function isBlock(node: Node): node is Element {
  return node.nodeType === Node.ELEMENT_NODE && BLOCKS.has((node as Element).tagName);
}

function lines(parent: Node): string[] {
  const out: string[] = [];
  let current = '';
  const flush = () => {
    if (current) out.push(...current.split('\n'));
    current = '';
  };
  for (const node of Array.from(parent.childNodes)) {
    if (isBlock(node)) {
      flush();
      out.push(...block(node));
    } else if (node.nodeName === 'BR') {
      out.push(...current.split('\n'));
      current = '';
    } else {
      current += inline(node);
    }
  }
  flush();
  return out;
}

function block(el: Element): string[] {
  switch (el.tagName) {
    case 'UL':
    case 'OL':
      return Array.from(el.children).flatMap((li) => {
        const inner = lines(li);
        return inner.length ? inner.map((l) => (l.startsWith('- ') ? l : `- ${l}`)) : [];
      });
    case 'BLOCKQUOTE':
      return lines(el).map((l) => (l ? `> ${l}` : l));
    default: {
      const inner = lines(el);
      return inner.length ? inner : [''];
    }
  }
}

function inline(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? '').replace(/ /g, ' ');
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  const el = node as Element;
  if (el.tagName === 'BR') return '\n';
  if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return '';
  const text = Array.from(el.childNodes).map(inline).join('');
  switch (el.tagName) {
    case 'B':
    case 'STRONG':
      return wrap(text, '**', '**');
    case 'I':
    case 'EM':
      return wrap(text, '*', '*');
    case 'U':
      return wrap(text, '__', '__');
    case 'A': {
      const href = el.getAttribute('href') ?? '';
      return /^https?:\/\/[^\s)]+$/.test(href) ? wrap(text, '[', `](${href})`) : text;
    }
    default:
      return text;
  }
}

/** Marks sit tight around words and never cross a line. */
function wrap(text: string, before: string, after: string): string {
  return text
    .split('\n')
    .map((part) => {
      const [, lead, core, tail] = /^(\s*)(.*?)(\s*)$/.exec(part)!;
      return core ? lead + before + core + after + tail : part;
    })
    .join('\n');
}
