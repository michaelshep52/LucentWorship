import { parseSongContent, stripChordsFromLyrics } from '../song-import.js';
import { buildSongRehearsal, parseSectionOrder } from './song-presentation.js';
import { copySongLyricDeck } from './song-lyric-deck.js';
import { songTitleKey } from '../free-song-catalog.js';
import {defaultSongStyle,cleanImportedLyrics} from '../slide-text-layout.js';

export const importedTitleKey = songTitleKey;
const lyricKey = value => value.normalize('NFKC').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

export function importedChartDocument(text, title, fileName) {
  const parsed = parseSongContent(text, fileName);
  const sections = parsed.sections.map((section, i) => ({ ...section, lyrics:cleanImportedLyrics(section.lyrics), musician_text: parsed.musicianSections[i].lyrics }));
  if (!sections.length || !sections.some(section => section.lyrics.trim())) throw Error('No editable lyrics were found in the chord chart. Add lyrics in the preview before saving.');
  if (sections.length > 500 || sections.some(section => section.musician_text.length > 2000)) throw Error('A chord section exceeds the 2,000-character slide limit. Split it with Verse or Chorus headings in the preview.');
  const document = { title: title.trim() || parsed.title, artist: parsed.artist, key: parsed.key, tags: parsed.tags, ccli_number: parsed.ccli_number, sections, lucent_import_layout:1,background_style:defaultSongStyle() };
  if (parsed.tempo !== undefined) document.tempo = parsed.tempo;
  return document;
}

export function chartPageChoices(document) {
  if (!document?.sections?.length) return [];
  try {
    const chart = { ...document, lyric_deck: null };
    return buildSongRehearsal(chart, parseSectionOrder('', chart.sections.length)).slides.map(slide => ({ label: `${slide.section_label} · page ${slide.source_page}`, lyrics: slide.content, musician_text: slide.musician_text }));
  } catch {
    // An unfinished chart can still be imported. Never guess page splits when chord counts differ.
    return document.sections.map((section, index) => ({ label: section.label || `Section ${index + 1}`, lyrics: section.lyrics, musician_text: section.musician_text || '' }));
  }
}

export function matchDeckChords(slides, document) {
  const choices = chartPageChoices(document);
  return slides.map(slide => {
    if (slide.musician_text?.trim() || slide.blank || slide.decision === 'blank') return { ...slide };
    const matches = choices.filter(choice => lyricKey(choice.lyrics) && lyricKey(choice.lyrics) === lyricKey(slide.lyrics));
    const unique = [...new Set(matches.map(match => match.musician_text).filter(Boolean))];
    return { ...slide, musician_text: unique.length === 1 ? unique[0] : '' };
  });
}

export function importedLyricDeck(slides) {
  if (slides.some(slide => !['include', 'blank', 'skip'].includes(slide.decision))) throw Error('Review every slide: include editable lyrics, keep a blank cue or skip it explicitly.');
  return copySongLyricDeck({ schemaVersion: 1, slides: slides.filter(slide => slide.decision !== 'skip').map(slide => ({ label: slide.label, lyrics: slide.decision === 'blank' ? '' : stripChordsFromLyrics(slide.lyrics), musician_text: slide.decision === 'blank' ? '' : slide.musician_text || '', blank: slide.decision === 'blank',source_number:slide.number,...(slide.metadata_title_removed?{metadata_title_removed:true}:{}),...(slide.background_style?{background_style:slide.background_style}:{}) })) });
}

/** Updating an occupied slot is opt-in; revision enforcement is still owned by the repository. */
export function mergeSongExportImport({ kind, title, chart, slides, existing = null, replace = false, appearance = null, source = null }) {
  if (!title?.trim() || title.trim().length > 200) throw Error('Use a song title of 1–200 characters.');
  const original = structuredClone(existing?.document || {});
  if (existing?.deleted) throw Error('Restore the archived song before linking an import.');
  let document;
  if (kind === 'chart') {
    const occupied = original.sections?.some(section => section.lyrics?.trim() || section.musician_text?.trim());
    if (occupied && !replace) throw Error('This song already has a chord chart. Choose a copy, or explicitly allow replacing its chart.');
    document = { ...structuredClone(chart), ...original, sections: structuredClone(chart.sections), title: existing ? original.title : title.trim(), lucent_rehearsal_order: '' };
    if (original.lyric_deck) document.lyric_deck = copySongLyricDeck({ ...original.lyric_deck, slides: matchDeckChords(original.lyric_deck.slides, chart) });
  } else if (kind === 'deck') {
    if (original.lyric_deck && !replace) throw Error('This song already has a lyric deck. Choose a copy, or explicitly allow replacing its lyric deck.');
    // Sections, full chart, background and metadata remain intact when attaching Slides.
    document = { background_style:defaultSongStyle(), ...original, title: existing ? original.title : title.trim(), artist: original.artist || '', sections: original.sections || [{ type: 'verse', label: 'Chord chart', lyrics: '', musician_text: '' }], lyric_deck: importedLyricDeck(slides), lucent_import_layout:1 };
  } else throw Error('Choose a chord chart or a lyric deck.');
  if (!existing) delete document.id;
  if(appearance)document.background_style=structuredClone(appearance);
  if(source){const sources=Array.isArray(document.import_sources)?document.import_sources:[];if(!sources.some(item=>item.sha256===source.sha256)){if(sources.length>=500)throw Error('This song already has 500 import sources. Save a separate copy for another source.');document.import_sources=[...sources,{sha256:source.sha256,kind:source.kind,name:source.name}];}}
  if (new TextEncoder().encode(JSON.stringify({ ...document, id: document.id || '00000000-0000-0000-0000-000000000000' })).byteLength > 2 * 1024 * 1024) throw Error('This song exceeds the 2 MiB local document limit. Split the chart or lyric deck into smaller songs before importing. Your saved song was not changed.');
  return document;
}
