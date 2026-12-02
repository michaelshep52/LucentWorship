/** Older slide documents stay available under Scriptures without rewriting them. */
export function presentationSection(document) {
  return document?.lucent_library_section === 'animations' ? 'animations' : 'scriptures';
}
export function contentLabel(collection, document) {
  return collection === 'songs' ? 'Song' : presentationSection(document) === 'animations' ? 'Animation' : 'Scripture';
}
export function snapshotContentLabel(item) {
  if (item.sourceCollection === 'songs') return 'Song';
  if (item.detached) return 'Captured slides';
  return item.sourceSection === 'animations' ? 'Animation' : 'Scripture';
}
