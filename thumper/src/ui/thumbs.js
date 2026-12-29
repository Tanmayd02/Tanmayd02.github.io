/* The stored side view of each bike, drawn beforehand by npm run thumbs, so a page that only shows bikes needs no 3D */
const FILES = import.meta.glob('../assets/thumbs/*.webp', { eager: true, query: '?url', import: 'default' });
export const thumb = id => FILES[`../assets/thumbs/${id}.webp`] || '';
