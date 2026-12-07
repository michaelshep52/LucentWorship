import {presentationSection} from './content-sections.js';
import { localId } from '../local-id.js';
import { buildSongRehearsal, parseSectionOrder } from './song-presentation.js';
import { normalizeAudienceStyle } from '../audience-style.js';
import {motionBackground} from '../motion-catalog.js';
import {fitSlideText} from '../slide-text-layout.js';
export const MAX_LOCAL_SLIDES = 500;
export const MAX_SETLIST_ITEMS = 200;
const title = value => {
  if (typeof value !== 'string' || !value.trim() || value.length > 200) throw new Error('Use a title of 1–200 characters.');
  return value.trim();
};
const identity = value => typeof value === 'string' && value.length > 0 && value.length <= 200;
export function newLocalSlide(type = 'text', id = localId()) {
  return { id, type, content: '', label: type === 'blank' ? 'Blank' : type === 'countdown' ? 'Countdown' : 'Text', operator_notes: '', musician_text: '', style: normalizeAudienceStyle(type==='blank'?{}:motionBackground()), ...(type === 'countdown' ? { countdown_seconds: 300, content: 'Service begins in' } : {}) };
}
function slidesCopy(slides) {
  if (!Array.isArray(slides) || !slides.length || slides.length > MAX_LOCAL_SLIDES) throw new Error(`A presentation needs 1–${MAX_LOCAL_SLIDES} slides.`);
  const seen = new Set();
  return slides.map(slide => {
    if (!slide || !identity(slide.id) || seen.has(slide.id) || !['text', 'blank', 'countdown'].includes(slide.type) || typeof slide.content !== 'string' || slide.content.length > 2000 || typeof slide.label !== 'string' || slide.label.length > 200 || (slide.musician_text !== undefined && (typeof slide.musician_text !== 'string' || slide.musician_text.length > 2000)) || typeof slide.operator_notes !== 'string' || slide.operator_notes.length > 2000) throw new Error('Unsupported or invalid local slide. The stored document was not changed.');
    if(slide.type==='countdown'&&(!Number.isInteger(slide.countdown_seconds)||slide.countdown_seconds<1||slide.countdown_seconds>7200||slide.content.length>1950))throw new Error('Countdowns need a duration from 1 to 7,200 seconds and a short label.');
    seen.add(slide.id);
    return { ...structuredClone(slide), style: normalizeAudienceStyle(slide.style) };
  });
}
export function presentationDocument(draft) {
  if (!draft || draft.kind !== 'local-presentation' || draft.schemaVersion !== 1) throw new Error('Unsupported local presentation. It is preserved in storage and backups.');
  return { ...structuredClone(draft), title: title(draft.title), slides: slidesCopy(draft.slides) };
}
export function newLocalPresentation() {
  return { kind: 'local-presentation', schemaVersion: 1, title: '', slides: [newLocalSlide()] };
}
export function newLibraryPresentation(section='scriptures') {
  const document={...newLocalPresentation(),lucent_library_section:section==='animations'?'animations':'scriptures'};
  if(section==='animations'){document.slides=[newLocalSlide('countdown')];document.slides[0].style=normalizeAudienceStyle({background_motion:'aurora',transition:'fade'});}
  return document;
}
export function newLocalSetlist() { return { kind: 'local-setlist', schemaVersion: 1, title: '', items: [] }; }
export function setlistDocument(draft) {
  if (!draft || draft.kind !== 'local-setlist' || draft.schemaVersion !== 1 || !Array.isArray(draft.items) || draft.items.length > MAX_SETLIST_ITEMS) throw new Error('Unsupported local setlist. It is preserved in storage and backups.');
  const seen = new Set();
  const items = draft.items.map(item => {
    if (!item || !identity(item.id) || seen.has(item.id) || !['songs', 'presentations'].includes(item.sourceCollection) || !identity(item.sourceId) || !Number.isSafeInteger(item.sourceRevision) || item.sourceRevision < 1 || typeof item.operator_notes !== 'string' || item.operator_notes.length > 2000) throw new Error('Invalid setlist item or source snapshot. The stored document was not changed.');
    seen.add(item.id);
    return { ...structuredClone(item), title: title(item.title), slides: slidesCopy(item.slides) };
  });
  if (items.reduce((count, item) => count + item.slides.length, 0) > 2000) throw new Error('Setlist exceeds 2,000 slides. Split it into shorter services.');
  return { ...structuredClone(draft), title: title(draft.title), items, ...(draft.background_style?{background_style:normalizeAudienceStyle(draft.background_style)}:{}) };
}
/** An explicit service-wide background choice preserves each cue's typography and timer. */
export function serviceBackground(document, style) {
  const chosen=normalizeAudienceStyle(style);
  const background=Object.fromEntries(['background_color','background_motion','background_palette','background_pan','background_media'].filter(key=>chosen[key]!==undefined).map(key=>[key,chosen[key]]));
  return {...document,background_style:chosen,items:document.items.map(item=>({...item,slides:item.slides.map(slide=>{
    const previous={...slide.style};for(const key of ['background_media','background_palette','background_pan'])delete previous[key];
    return {...slide,style:normalizeAudienceStyle({...previous,...background})};
  })}))};
}
export function songSlides(record, makeId = () => localId()) {
  if (!record || record.deleted) throw new Error('That saved song is no longer available. Refresh the library.');
  const doc = record.document;
  // Building a service is preparation. Advisory import flags must never block adding a snapshot.
  const rehearsal = buildSongRehearsal(doc, parseSectionOrder(doc.lucent_rehearsal_order ?? '', doc.sections?.length));
  return slidesCopy(rehearsal.slides.map(slide => ({ ...newLocalSlide(slide.type, makeId()), content: slide.content, musician_text: slide.musician_text || '', source_song:true, label: `${doc.title} • ${slide.section_label} • page ${slide.source_page}`.slice(0, 200),style:slide.style||normalizeAudienceStyle() })));
}
export function snapshotSetlistItem(collection, record, makeId = () => localId()) {
  if (!record || record.deleted || !identity(record.id) || !Number.isSafeInteger(record.revision) || record.revision < 1) throw new Error('Source is unavailable. Refresh the library; the existing snapshot was retained.');
  if (!['songs', 'presentations'].includes(collection)) throw new Error('Choose a saved song or presentation.');
  const slides = collection === 'songs' ? songSlides(record, makeId) : presentationDocument(record.document).slides;
  return { id: makeId(), title: title(record.document.title), sourceCollection: collection, sourceId: record.id, sourceRevision: record.revision, ...(collection==='presentations'?{sourceSection:presentationSection(record.document)}:{}), slides: structuredClone(slides), operator_notes: '' };
}
export function moveLocalEntry(entries, index, delta) {
  if (!Array.isArray(entries) || !Number.isInteger(index) || index < 0 || index >= entries.length || ![-1, 1].includes(delta)) throw new Error('That selection is no longer available.');
  const destination = index + delta;
  if (destination < 0 || destination >= entries.length) return entries;
  const copy = [...entries]; [copy[index], copy[destination]] = [copy[destination], copy[index]]; return copy;
}
export function localServiceRun(collection, document, sourceRecord = null) {
  if (!['presentations', 'setlists'].includes(collection)) throw new Error('Unsupported local service.');
  const doc = collection === 'presentations' ? presentationDocument(document) : setlistDocument(document);
  const items = collection === 'presentations' ? [{ id: doc.id || 'presentation', title: doc.title, slides: doc.slides, operator_notes: '' }] : doc.items;
  if (!items.length) throw new Error('Add a saved song or presentation before going live.');
  const slides = [], cues = [], warnings=[];
  for (const item of items) {
    cues.push({ title: item.title, index: slides.length });
    for (const slide of item.slides) {
      if ((item.sourceCollection === 'songs' || slide.source_song) && slide.type === 'text' && !slide.musician_text?.trim()) warnings.push(`“${item.title}” · ${slide.label}: lyrics are available; the chord output stays blank for this cue until a chart is linked.`);
      if(slide.type==='text'&&(!fitSlideText(slide.content,{font_px:slide.style?.font_px||56}).fits||slide.musician_text&&!fitSlideText(slide.musician_text,{musician:true,font_px:slide.style?.font_px||56}).fits))warnings.push(`“${item.title}” · ${slide.label}: a dense page cannot fit at a readable size. That text stays offstage; use Verify library or edit its page breaks.`);
      slides.push({ ...structuredClone(slide), id: `${item.id}:${slide.id}`, section_label: slide.label.startsWith(item.title + ' • ') ? slide.label : `${item.title} • ${slide.label}`, source_page: slides.length + 1, source_song: item.sourceCollection === 'songs' || Boolean(slide.source_song), operator_notes: [item.operator_notes, slide.operator_notes].filter(Boolean).join('\n') });
    }
  }
  return { title: doc.title, slides, items: cues, warnings, initialBlank: true, scope: 'local-service', queueItems: collection === 'setlists' ? structuredClone(doc.items) : sourceRecord ? [snapshotSetlistItem('presentations', sourceRecord)] : undefined };
}

/** Append a detached, validated snapshot; never change the current cue or source. */
export function appendLiveItem(run, collection, record) {
  const item = snapshotSetlistItem(collection, record);
  const next = localServiceRun('setlists', { ...newLocalSetlist(), title: run.title, items: [item] });
  if (run.slides.length + next.slides.length > 2000 || (run.items?.length || 1) >= MAX_SETLIST_ITEMS) throw new Error('Live service is full. Start a shorter service; current output was retained.');
  const items = run.items || [{ title: run.title, index: 0 }];
  return { ...run, warnings:[...(run.warnings||[]),...(next.warnings||[])], slides: [...run.slides, ...next.slides], items: [...items, { title: item.title, index: run.slides.length }], queueItems: [...captureLiveItems(run), item] };
}

/** Retain original source snapshots where available; draft-only runs become explicit captured copies. */
function captureLiveItems(run) {
  if (run.queueItems) return structuredClone(run.queueItems);
  if (!Array.isArray(run.slides) || !run.slides.length || run.slides.length > 2000) throw new Error('The live service has no valid slides to save.');
  const groups = run.items || [{ title: run.title, index: 0 }];
  const items = [];
  for (const [position, group] of groups.entries()) {
    const slides = run.slides.slice(group.index, groups[position + 1]?.index ?? run.slides.length);
    for (let offset = 0; offset < slides.length; offset += MAX_LOCAL_SLIDES) {
      const id = localId();
      items.push({ id, title: title(group.title), sourceCollection: 'presentations', sourceId: `live-capture:${id}`, sourceRevision: 1, detached: true, operator_notes: '', slides: slides.slice(offset, offset + MAX_LOCAL_SLIDES).map(slide => ({ ...newLocalSlide(slide.type), content: slide.content, label: (slide.label || slide.section_label || 'Slide').slice(0,200), operator_notes: slide.operator_notes || '', musician_text: slide.musician_text || '', ...(slide.source_song?{source_song:true}:{}), style: normalizeAudienceStyle(slide.style) })) });
    }
  }
  return items;
}

/** Always creates a named snapshot document; saving cannot overwrite the source service. */
export function liveSetlistDocument(run, name) {
  return setlistDocument({ ...newLocalSetlist(), title: name, items: captureLiveItems(run) });
}
