import { normalizeAudienceStyle } from '../audience-style.js';
import { parseSectionOrder } from './song-presentation.js';
import { copySongLyricDeck } from './song-lyric-deck.js';
/** Preserve imported metadata/arrangement fields while editing known song fields. */
export function songEditorDraft(record = null) {
  const doc = record?.document ?? { title: '', artist: '', sections: [{ type: 'verse', label: 'Verse 1', lyrics: '' }] };
  if (typeof doc.title !== 'string' || (doc.artist !== undefined && typeof doc.artist !== 'string') || !Array.isArray(doc.sections) || doc.sections.some(section => !section || typeof section !== 'object' || Array.isArray(section) || typeof section.lyrics !== 'string' || (section.label !== undefined && typeof section.label !== 'string') || (section.musician_text !== undefined && (typeof section.musician_text !== 'string' || section.musician_text.length > 2000)))) {
    throw new Error('This song has an unsupported structure. It is preserved in your library and backup; this editor will not rewrite it.');
  }
  if (doc.lucent_rehearsal_order !== undefined && typeof doc.lucent_rehearsal_order !== 'string') throw new Error('This song has an unsupported rehearsal order. It is preserved; this editor will not rewrite it.');
  return { ...(doc.background_style?{backgroundStyle:normalizeAudienceStyle(doc.background_style)}:{}), title: doc.title, artist: doc.artist || '', sections: structuredClone(doc.sections), rehearsalOrder: doc.lucent_rehearsal_order || '', lyricDeck: copySongLyricDeck(doc.lyric_deck), importLayout:doc.lucent_import_layout===1, ...(doc.import_review?{importReview:structuredClone(doc.import_review)}:{}) };
}
export function songDocumentFromDraft(draft, original = {}) {
  if (typeof draft.title !== 'string' || !draft.title.trim()) throw new Error('Give this song a title before saving.');
  if (typeof draft.artist !== 'string' || !Array.isArray(draft.sections) || !draft.sections.length) throw new Error('Add at least one song section.');
  for (const section of draft.sections) {
    if (!section || typeof section !== 'object' || typeof section.lyrics !== 'string' || (section.label !== undefined && typeof section.label !== 'string') || (section.musician_text !== undefined && (typeof section.musician_text !== 'string' || section.musician_text.length > 2000))) throw new Error('Each section needs valid lyrics and a label.');
  }
  const order = draft.rehearsalOrder ?? '';
  if (typeof order !== 'string') throw new Error('Use comma-separated section numbers for the rehearsal order.');
  parseSectionOrder(order, draft.sections.length);
  return { ...structuredClone(original), lucent_rehearsal_order: order.trim(), title: draft.title.trim(), artist: draft.artist.trim(), sections: structuredClone(draft.sections), lyric_deck: copySongLyricDeck(draft.lyricDeck),...(draft.importReview?{import_review:structuredClone(draft.importReview)}:{}),...(draft.backgroundStyle?{background_style:normalizeAudienceStyle(draft.backgroundStyle)}:{}) };
}

/** Copy is explicit: retain content/metadata, but never reuse the original ID. */
export function newSongDocumentFromDraft(draft, original = {}) {
  /** @type {ReturnType<typeof songDocumentFromDraft> & { id?: unknown }} */
  const document = songDocumentFromDraft(draft, original);
  delete document.id;
  return document;
}
export function editorNavigationBlock({ dirty, busy }) {
  if (busy) return 'Wait for the current library operation to finish before leaving.';
  if (dirty) return 'Save your changes, save a new copy, or discard them before leaving.';
  return '';
}
