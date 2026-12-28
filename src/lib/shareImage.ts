import type { ImageMetadata } from 'astro';

const cards = import.meta.glob<{ default: ImageMetadata }>('../assets/og/*.jpg', { eager: true });

/** The picture shown when a page is shared: the post's own card, or the site's if it has none yet. */
export function shareImage(postId = 'default'): string {
  const card = cards[`../assets/og/${postId}.jpg`] ?? cards['../assets/og/default.jpg'];
  return card?.default.src ?? '';
}
