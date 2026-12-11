/**
 * The few formats of a post description, written as marks in plain text:
 * **bold**, *italic*, __underline__, [text](https://…), "- " list items and "> " quotes.
 * Everything is escaped first, so nothing typed can become markup of its own.
 */
export function formatBody(text: string): string {
  const escaped = text
    .replace(/\u0000/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const emphasis = (line: string) =>
    line
      .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/__(.+?)__/g, '<u>$1</u>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>');

  const inline = (line: string) => {
    // links are set aside so that _ and * in an address stay as they are
    const links: string[] = [];
    const rest = line.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label: string, url: string) => {
      links.push(`<a href="${url}" target="_blank" rel="noopener noreferrer nofollow">${emphasis(label)}</a>`);
      return `\u0000${links.length - 1}\u0000`;
    });
    return emphasis(rest).replace(/\u0000(\d+)\u0000/g, (_, i: string) => links[+i]);
  };

  const html: string[] = [];
  let items: string[] = [];
  const closeList = () => {
    if (items.length) html.push(`<ul>${items.join('')}</ul>`);
    items = [];
  };
  for (const line of escaped.split('\n')) {
    if (line.startsWith('- ')) {
      items.push(`<li>${inline(line.slice(2))}</li>`);
      continue;
    }
    closeList();
    if (line.startsWith('&gt; ')) html.push(`<blockquote>${inline(line.slice(5))}</blockquote>`);
    else html.push(line.trim() ? `<p>${inline(line)}</p>` : '<br>');
  }
  closeList();
  return html.join('');
}
