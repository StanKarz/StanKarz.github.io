import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { loadRenderers } from 'astro:container';
import { render, type CollectionEntry } from 'astro:content';
import { getContainerRenderer as mdxRenderer } from '@astrojs/mdx';
import { getContainerRenderer as preactRenderer } from '@astrojs/preact';
import sanitizeHtml from 'sanitize-html';

/**
 * Turns posts into HTML a feed reader can show. Each post is rendered the same way as its page,
 * then cut down to what survives in a reader: no scripts, styles or drawings, and full URLs.
 */
export async function createFeedRenderer() {
  const container = await AstroContainer.create({
    renderers: await loadRenderers([mdxRenderer(), preactRenderer()]),
  });
  // Interactive parts carry client:visible, which the container only accepts once it knows their client script.
  container.addClientRenderer({ name: '@astrojs/preact', entrypoint: '@astrojs/preact/client.js' });

  return async (post: CollectionEntry<'blog'>, url: string): Promise<string> => {
    const { Content } = await render(post);
    return toFeedHtml(await container.renderToString(Content), url);
  };
}

/** Interactive parts can't run in a reader: link to them, and keep any plain content written inside them. */
function replaceIslands(html: string, url: string): string {
  return html.replace(/<astro-island\b[^>]*>([\s\S]*?)<\/astro-island>/g, (_, inner: string) => {
    const written = inner.match(/<astro-slot\b[^>]*>([\s\S]*)<\/astro-slot>/)?.[1] ?? '';
    return `<p><a href="${url}"><em>This part is interactive: see it on the site.</em></a></p>${written}`;
  });
}

/** Readers often block embeds, so an embedded video becomes a link to watch it. */
function replaceEmbeds(html: string): string {
  return html.replace(/<iframe\b([^>]*)>[\s\S]*?<\/iframe>/g, (_, attributes: string) => {
    const src = attributes.match(/\bsrc="([^"]*)"/)?.[1] ?? '';
    const title = attributes.match(/\btitle="([^"]*)"/)?.[1] ?? 'Embedded content';
    const href = src.replace(/^https:\/\/www\.youtube(?:-nocookie)?\.com\/embed\/([\w-]+).*$/, 'https://www.youtube.com/watch?v=$1');
    return `<p><a href="${href}">${title}</a></p>`;
  });
}

function toFeedHtml(html: string, url: string): string {
  const absolute = (path: string) => new URL(path, url).href;

  return sanitizeHtml(replaceEmbeds(replaceIslands(html, url)), {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'del', 'ins']),
    allowedAttributes: { a: ['href'], img: ['src', 'alt', 'width', 'height'] },
    // Dropped along with everything inside them. mrow and mtable are KaTeX's drawn maths; its TeX source is kept below.
    nonTextTags: ['script', 'style', 'textarea', 'option', 'svg', 'mrow', 'mtable'],
    exclusiveFilter: ({ attribs }) => attribs['aria-hidden'] === 'true',
    transformTags: {
      a: (tagName, attribs) => ({ tagName, attribs: { ...attribs, href: absolute(attribs.href ?? '') } }),
      img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, src: absolute(attribs.src ?? '') } }),
      annotation: 'em',
    },
  }).trim();
}
