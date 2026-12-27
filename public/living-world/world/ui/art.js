// Pictures that come with the data: quest icons and the portrait. Plain DOM, used by the lists and by the tags in the world.

const maskStyle = (art) => { const m = `url("${art.src}") center / contain no-repeat`; return { background: art.color, mask: m, WebkitMask: m }; };
export const artProps = (art) => (art.src && art.mask ? { style: maskStyle(art) } : {});
export function artNode(art) {
  const n = document.createElement('span'); n.className = 'art';
  if (!art.src) n.textContent = art.text; else if (art.mask) Object.assign(n.style, maskStyle(art)); else { const im = new Image(); im.alt = ''; im.src = art.src; n.append(im); }
  return n;
}

/** Shown until there is a portrait: a plain figure on lavender. */
const NOBODY = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 64 64"><rect width="64" height="64" fill="#d8ccf5"/><circle cx="32" cy="25" r="11" fill="#8d74d2"/><path d="M10 64c0-14 9-23 22-23s22 9 22 23z" fill="#8d74d2"/></svg>')}`;
export const portraitSrc = (p) => p.portrait || NOBODY;
