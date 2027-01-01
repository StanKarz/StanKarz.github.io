import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import { createFeedRenderer } from '../lib/feedHtml';
import { SITE } from '../types/components';
import type { APIContext } from 'astro';

export async function GET(context: APIContext) {
  const site = context.site!;
  const posts = await getCollection('blog', ({ data }) => data.draft !== true);
  const toHtml = await createFeedRenderer();

  const sorted = posts.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());

  return rss({
    title: SITE.title,
    description: SITE.description,
    site: site.toString(),
    xmlns: { atom: 'http://www.w3.org/2005/Atom' },
    customData: [
      '<language>en-gb</language>',
      `<atom:link href="${new URL('rss.xml', site)}" rel="self" type="application/rss+xml"/>`,
    ].join(''),
    items: await Promise.all(
      sorted.map(async (post) => {
        const link = `/blog/${post.id}/`;
        return {
          title: post.data.title,
          description: post.data.description,
          pubDate: post.data.pubDate,
          link,
          content: await toHtml(post, new URL(link, site).href),
        };
      })
    ),
  });
}
