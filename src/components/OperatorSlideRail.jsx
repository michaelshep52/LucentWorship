import { memo, useEffect, useRef } from 'react';
import { formatSlideContent } from '../lib/slide-content';
import LocalSlideOutput from './LocalSlideOutput';

/** Operator-only browsing. Selecting a thumbnail never publishes a frame. */
function OperatorSlideRail({ slides, selectedIndex, liveIndex, blank, onSelect, label = 'Main slides', disabled = false }) {
  const list = useRef(null);
  useEffect(() => {
    const root = list.current, selected = root?.querySelector('[aria-current="true"]');
    if (!root || !selected) return;
    const top = selected.offsetTop - root.offsetTop, bottom = top + selected.offsetHeight;
    if (top < root.scrollTop) root.scrollTop = top;
    else if (bottom > root.scrollTop + root.clientHeight) root.scrollTop = bottom - root.clientHeight;
  }, [selectedIndex]);
  const scroll = direction => { if (list.current) list.current.scrollTop += direction * list.current.clientHeight * 0.75; };
  function keys(event, index) {
    const next = event.key === 'ArrowDown' ? index + 1 : event.key === 'ArrowUp' ? index - 1 : null;
    if (next === null) return;
    event.preventDefault(); event.stopPropagation();
    if (!disabled && next >= 0 && next < slides.length) { onSelect(next); list.current?.querySelectorAll('button')[next]?.focus({ preventScroll: true }); }
  }
  return <aside className="operator-rail" aria-label={label} data-slide-rail>
    <div className="operator-rail-heading"><strong>{label}</strong><span>{slides.length} slides</span></div>
    <button className="operator-scroll" aria-label={`Scroll ${label.toLowerCase()} up`} onClick={() => scroll(-1)}>↑</button>
    <div className="operator-rail-list" ref={list} aria-label={`${label} thumbnails`}>
      {slides.map((slide, index) => <button key={slide.id || index} disabled={disabled} className={`operator-slide ${selectedIndex === index ? 'is-preview' : ''} ${liveIndex === index ? 'is-program' : ''}`} aria-label={`Preview ${label.toLowerCase()} slide ${index + 1}: ${slide.section_label || slide.label || 'Slide'}`} aria-current={selectedIndex === index ? 'true' : undefined} tabIndex={selectedIndex === index ? 0 : -1} onClick={event => { onSelect(index); event.currentTarget.focus({ preventScroll: true }); }} onKeyDown={event => keys(event, index)}>
        <div className="operator-slide-image"><LocalSlideOutput content={formatSlideContent(slide)} appearance={slide.style} blank={slide.type === 'blank'} thumbnail /></div>
        <div className="operator-slide-caption"><span>{index + 1}. {(slide.label || slide.section_label || 'Slide').split(' • ').slice(-2).join(' • ')}</span><span className="operator-slide-badges">{liveIndex === index && <b>{blank ? 'BLANKED' : 'LIVE'}</b>}{selectedIndex === index && <em>PREVIEW</em>}</span></div>
      </button>)}
      {!slides.length && <p className="operator-empty">Choose a saved presentation.</p>}
    </div>
    <button className="operator-scroll" aria-label={`Scroll ${label.toLowerCase()} down`} onClick={() => scroll(1)}>↓</button>
  </aside>;
}

export default memo(OperatorSlideRail);
