export const LYRIC_FONT = 'Arial, Helvetica, sans-serif';
export const CHART_FONT = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace';
export const SONG_THEMES = [
  { id: 'classic', name: 'Classic', style: { background_color: '#000000', text_color: '#ffffff', font_px: 56, text_align: 'center', background_motion: 'none', transition: 'none' } },
  { id: 'aurora', name: 'Aurora', style: { background_color: '#101323', text_color: '#ffffff', font_px: 56, text_align: 'center', background_motion: 'aurora', transition: 'fade' } },
  { id: 'waves', name: 'Soft waves', style: { background_color: '#071b2b', text_color: '#ffffff', font_px: 56, text_align: 'center', background_motion: 'waves', transition: 'fade' } },
];
export const defaultSongStyle = () => ({ ...SONG_THEMES[1].style,background_palette:'violet' });
export const cleanImportedLyrics = text => text.replace(/\r/g,'').split('\n').map(line=>line.replace(/[ \t\u00a0]+/g,' ').trim()).join('\n').trim();
let context;
const layouts=new Map();
function textWidth(text, size, musician) {
  if (typeof document !== 'undefined') {
    context ||= document.createElement('canvas').getContext('2d');
    if (context) { context.font = `${musician ? 400 : 600} ${size}px ${musician ? CHART_FONT : LYRIC_FONT}`; return context.measureText(text).width; }
  }
  // Conservative, deterministic fallback for validation outside a browser. No network fonts.
  return Array.from(text).reduce((width, char) => width + (/[\u2e80-\uffff]/u.test(char) ? 1 : musician ? .6 : /[MW@]/.test(char) ? .9 : /[il.,' ]/.test(char) ? .3 : .57) * size, 0);
}
export function expandChartTabs(text) {
  return text.split('\n').map(line => { let column = 0; return Array.from(line).map(char => { if (char === '\t') { const count = 8 - column % 8; column += count; return ' '.repeat(count); } column++; return char; }).join(''); }).join('\n');
}

/** One fixed 1280×720 composition scales identically in thumbnails and 1080p output.
 * Wrapping preserves authored newlines; fitting never creates another cue or shrinks below the readable floor.
 */
export function fitSlideText(content, { musician = false, font_px = 48, measure = textWidth } = {}) {
  const cacheKey=measure===textWidth?`${typeof document==='undefined'?'node':'browser'}:${musician}:${font_px}:${content}`:null;
  if(cacheKey&&layouts.has(cacheKey))return layouts.get(cacheKey);
  const text = musician ? expandChartTabs(content) : content;
  const width = 1280 * (musician ? .86 : .84), height = 720 * (musician ? .84 : .8), lineHeight = musician ? 1.4 : 1.25;
  const preferred = Math.min(musician ? 36 : 96, font_px), minimum = Math.min(preferred, musician ? 24 : 32);
  function dimensions(size) {
    let lines = 0, widest = 0;
    for (const line of text.split('\n')) {
      if (musician || !line.trim()) { lines++; widest = Math.max(widest, measure(line, size, musician)); continue; }
      let current = '';
      for (const token of line.split(/(\s+)/)) {
        if (current && measure(current + token, size, false) > width) { lines++; widest = Math.max(widest, measure(current.trimEnd(), size, false)); current = token.trimStart(); }
        else current += token;
        // Long unbroken tokens wrap at characters, as overflow-wrap:anywhere does in the renderer.
        if (measure(current, size, false) > width) {
          let part = '';
          for (const char of Array.from(current)) {
            if (part && measure(part + char, size, false) > width) { lines++; widest = Math.max(widest, measure(part, size, false)); part = char; } else part += char;
          }
          current = part;
        }
      }
      lines++; widest = Math.max(widest, measure(current, size, false));
    }
    return { lines, width: widest, height: lines * size * lineHeight };
  }
  const fits = size => { const box = dimensions(size); return box.width <= width + .01 && box.height <= height + .01; };
  let low = minimum, high = preferred;
  if(fits(preferred))low=preferred;
  else if (fits(minimum)) for (let i = 0; i < 9; i++) { const middle = (low + high) / 2; if (fits(middle)) low = middle; else high = middle; }
  const fontPx = Math.floor(low * 2) / 2, box = dimensions(fontPx), fitsFrame = box.width <= width + .01 && box.height <= height + .01;
  const result=Object.freeze({ text, fontPx, lineHeight, width: Math.min(width, box.width + 1), lines: box.lines, fits: fitsFrame, dense: !fitsFrame || fontPx < (musician ? 28 : 36) || box.lines > (musician ? 16 : 8), message: !fitsFrame ? `${musician ? 'Chord chart' : 'Lyrics'} cannot fit at a readable size. Edit the text or review a split before presenting.` : (fontPx < (musician ? 28 : 36) || box.lines > (musician ? 16 : 8)) ? 'Dense page: review at full size or split it at a meaningful lyric break.' : '' });
  if(cacheKey){if(layouts.size>=256)layouts.delete(layouts.keys().next().value);layouts.set(cacheKey,result);}return result;
}

/** A proposed split only; callers must show both parts and require a confirmation. */
export function proposeLyricSplit(text) {
  const lineBreaks=[...text.matchAll(/\n/g)];
  const breaks = (lineBreaks.length?lineBreaks:[...text.matchAll(/\s+/g)]).map(match => match.index).filter(index => index > 0 && index < text.length - 1);
  const middle = breaks.sort((a, b) => Math.abs(a - text.length / 2) - Math.abs(b - text.length / 2))[0];
  return middle === undefined ? [text, ''] : [text.slice(0, middle).trimEnd(), text.slice(middle).trimStart()];
}
