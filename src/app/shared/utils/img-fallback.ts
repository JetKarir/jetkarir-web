import { initials, tint } from '../reusables/main-contacts/main-contacts';

const round = (el: Element | null) => !!el && getComputedStyle(el).borderTopLeftRadius === '50%';

/** A round picture that fails to load becomes the person's initials instead of a broken image. */
export function replaceBrokenAvatars(doc: Document) {
  doc.addEventListener(
    'error',
    (event) => {
      const img = event.target;
      if (!(img instanceof HTMLImageElement) || img.dataset['fallback']) return;
      if (!round(img) && !round(img.parentElement)) return;
      img.dataset['fallback'] = '1';
      img.src = initialsImage(img.alt);
    },
    true, // error events of images do not bubble
  );
}

export function initialsImage(name: string) {
  const { background, color } = tint(name);
  // without a name a person's silhouette says more than a question mark
  const mark = name
    ? `<text x="32" y="33" dy=".35em" text-anchor="middle" font-family="sans-serif" font-size="24" font-weight="700" fill="${color}">${initials(name).replace(/[<>&]/g, '')}</text>`
    : `<circle cx="32" cy="25" r="11" fill="${color}"/><path d="M12 56c0-12 9-18 20-18s20 6 20 18z" fill="${color}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="${background}"/>${mark}</svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}
