import type { Media } from '../backend/db/data';

const preview = /^Full-image cover preview:\s*/i;

export function imageAlt(text: string | undefined, fallback: string) {
  return text?.trim().replace(preview, '')
    .replace(/( — | - )preview of the supplied /i, ' — ')
    .replace(/( — | - )supplied /i, ' — ') || fallback;
}

export function galleryImages<T extends Pick<Media, 'file_type' | 'alt_text' | 'is_cover'>>(files: T[], title: string) {
  const images = files.filter(file => file.file_type === 'image' || file.file_type === 'layout');
  const originals = new Set(images.filter(file => file.file_type === 'image' && !file.is_cover)
    .map(file => file.alt_text.trim()));
  return images.filter(file => !(file.is_cover && preview.test(file.alt_text)
    && originals.has(file.alt_text.replace(preview, ''))))
    .map((file, index) => ({
      ...file,
      alt_text: imageAlt(file.alt_text, `${title} — ${file.file_type === 'layout' ? 'layout plan' : 'image'} ${index + 1}`),
    }));
}
