import {normalizeAudienceStyle} from '../audience-style.js';
import { stripChordsFromLyrics } from '../song-import.js';
import {backgroundFields} from '../imported-backgrounds.js';
/** Manual lyric pages are independent of the editable source chord chart. */
export function copySongLyricDeck(deck) {
  if (deck == null) return null;
  if (deck.schemaVersion !== 1 || !Array.isArray(deck.slides) || !deck.slides.length || deck.slides.length > 500) throw Error('This song has an unsupported lyric deck. Its saved document was not changed.');
  const slides = deck.slides.map((slide, index) => {
    if (!slide || typeof slide.label !== 'string' || slide.label.length > 200 || typeof slide.lyrics !== 'string' || slide.lyrics.length > 2000 || typeof slide.musician_text !== 'string' || slide.musician_text.length > 2000 || typeof slide.blank !== 'boolean') throw Error(`Lyric slide ${index + 1} has invalid text. Each slide supports up to 2,000 characters per output.`);
    if(slide.source_number!==undefined&&(!Number.isInteger(slide.source_number)||slide.source_number<1||slide.source_number>500))throw Error('Invalid source slide number.');
    if(slide.metadata_title_removed!==undefined&&typeof slide.metadata_title_removed!=='boolean')throw Error('Invalid imported heading state.');
    const lyrics = slide.blank ? '' : stripChordsFromLyrics(slide.lyrics);
    if (!slide.blank && !lyrics.trim()) throw Error(`Lyric slide ${index + 1} needs text or an explicit blank cue.`);
    return { label: slide.label, lyrics, musician_text: slide.blank ? '' : slide.musician_text, blank: slide.blank,...(slide.background_style?{background_style:{...backgroundFields(slide.background_style),...(slide.background_style.text_color?{text_color:normalizeAudienceStyle(slide.background_style).text_color}:{})}}:{}),...(slide.source_number?{source_number:slide.source_number}:{}),...(slide.metadata_title_removed?{metadata_title_removed:true}:{}) };
  });
  return { schemaVersion: 1, slides };
}
