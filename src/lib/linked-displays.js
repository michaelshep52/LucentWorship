/** One cue and blackout state; only audience-safe fields cross to any display. */
export function linkedDisplayFrames(slide, blank) {
  const hidden = Boolean(blank || !slide || slide.type === 'blank');
  const lyrics = { content: slide?.content || '', blank: hidden, style: slide?.style };
  const missingChords = Boolean(slide?.source_song && !slide.musician_text?.trim());
  const chords = { content: missingChords ? '' : slide?.musician_text || slide?.content || '', blank: hidden || missingChords, style: slide?.style };
  return { audience: lyrics, aux: chords, musician: { ...chords } };
}
