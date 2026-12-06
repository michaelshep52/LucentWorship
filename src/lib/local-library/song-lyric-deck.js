import { stripChordsFromLyrics } from '../song-import.js';
/** Manual lyric pages are independent of the editable source chord chart. */
export function copySongLyricDeck(deck) {
  if (deck == null) return null;
  if (deck.schemaVersion !== 1 || !Array.isArray(deck.slides) || !deck.slides.length || deck.slides.length > 500) throw Error('This song has an unsupported lyric deck. Its saved document was not changed.');
  const slides = deck.slides.map((slide, index) => {
    if (!slide || typeof slide.label !== 'string' || slide.label.length > 200 || typeof slide.lyrics !== 'string' || slide.lyrics.length > 2000 || typeof slide.musician_text !== 'string' || slide.musician_text.length > 2000 || typeof slide.blank !== 'boolean') throw Error(`Lyric slide ${index + 1} has invalid text. Each slide supports up to 2,000 characters per output.`);
    const lyrics = slide.blank ? '' : stripChordsFromLyrics(slide.lyrics);
    if (!slide.blank && !lyrics.trim()) throw Error(`Lyric slide ${index + 1} needs text or an explicit blank cue.`);
    return { label: slide.label, lyrics, musician_text: slide.blank ? '' : slide.musician_text, blank: slide.blank };
  });
  return { schemaVersion: 1, slides };
}
