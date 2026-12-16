import {mediaReference} from './media-core.js';
import {MOTIONS,MOTION_PALETTES} from './motion-catalog.js';
/** @param {{background_color?: string, text_color?: string, font_px?: number, text_align?: string, background_motion?: string, background_palette?:string, background_pan?:boolean, countdown_overlay?:string, transition?: string, cue_key?: string, background_media?: any, media_time?: number}} [value] */
export function normalizeAudienceStyle(value = {}) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid slide appearance.');
  const style = { background_color: '#000000', text_color: '#ffffff', font_px: 48, text_align: 'center', ...value };
  if (typeof style.background_color !== 'string' || typeof style.text_color !== 'string' || !/^#[0-9a-f]{6}$/i.test(style.background_color) || !/^#[0-9a-f]{6}$/i.test(style.text_color) || !Number.isInteger(style.font_px) || style.font_px < 24 || style.font_px > 96 || !['left', 'center', 'right'].includes(style.text_align)) throw new Error('Use valid colors, a font size from 24–96, and left, center or right alignment.');
  if (style.background_motion !== undefined && !['none',...MOTIONS.map(item=>item.id)].includes(style.background_motion)) throw new Error('Choose a supported moving background.');
  if(style.background_palette!==undefined&&!MOTION_PALETTES.some(item=>item.id===style.background_palette))throw Error('Choose an included color palette.');
  if(style.background_pan!==undefined&&typeof style.background_pan!=='boolean')throw Error('Choose a valid picture motion.');
  if(style.countdown_overlay!==undefined&&!['none','ring','corners','horizon'].includes(style.countdown_overlay))throw Error('Choose an included countdown look.');
  if (style.transition !== undefined && !['none','fade','rise','zoom'].includes(style.transition)) throw new Error('Choose a supported slide transition.');
  if (style.cue_key !== undefined && (typeof style.cue_key !== 'string' || style.cue_key.length > 200)) throw new Error('Invalid visual cue identity.');
  if(style.media_time!==undefined&&(!Number.isFinite(style.media_time)||style.media_time<0||style.media_time>86400))throw new Error('Invalid video position.');
  // Only visual fields can cross the audience channel. Never spread arbitrary CSS.
  return { background_color: style.background_color, text_color: style.text_color, font_px: style.font_px, text_align: style.text_align, ...(style.background_motion ? {background_motion:style.background_motion}:{}), ...(style.background_palette?{background_palette:style.background_palette}:{}),...(style.background_pan!==undefined?{background_pan:style.background_pan}:{}),...(style.countdown_overlay?{countdown_overlay:style.countdown_overlay}:{}), ...(style.transition ? {transition:style.transition}:{}), ...(style.cue_key ? {cue_key:style.cue_key}:{}), ...(style.background_media?{background_media:mediaReference(style.background_media)}:{}), ...(style.media_time!==undefined?{media_time:style.media_time}:{}) };
}
