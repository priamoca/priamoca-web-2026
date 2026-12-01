import { DEFAULT_OG_IMAGE, resolveRouteSeoMeta } from '../data/seoMetadata';

function upsertMeta(attrName: 'name' | 'property', attrValue: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.appendChild(link);
  }
  link.href = href;
}

export function applyRouteSeoMetadata(pathname: string): void {
  if (typeof document === 'undefined') return;
  const meta = resolveRouteSeoMeta(pathname);

  document.title = meta.title;
  upsertCanonical(meta.canonical);

  upsertMeta('name', 'description', meta.description);
  upsertMeta('name', 'robots', 'index, follow');

  upsertMeta('property', 'og:title', meta.title);
  upsertMeta('property', 'og:description', meta.description);
  upsertMeta('property', 'og:url', meta.canonical);
  upsertMeta('property', 'og:image', DEFAULT_OG_IMAGE);

  upsertMeta('name', 'twitter:title', meta.title);
  upsertMeta('name', 'twitter:description', meta.description);
  upsertMeta('name', 'twitter:image', DEFAULT_OG_IMAGE);
}
