/**
 * Real photos for the seeded waste categories (Pexels).
 * Also used as a fallback for records seeded earlier with placeholder images,
 * so the public site never shows a placeholder graphic.
 */
const pexels = (id: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=800`;

export const DEFAULT_CATEGORY_IMAGES: Record<string, string> = {
  plastic: pexels(5269922),
  paper: pexels(167538),
  glass: pexels(7191417),
  metal: pexels(9783999),
  electronics: pexels(6755087),
};

export const categoryImageUrl = (name: string, imageUrl: string): string =>
  imageUrl.includes('placehold.co') ? DEFAULT_CATEGORY_IMAGES[name.trim().toLowerCase()] ?? imageUrl : imageUrl;
