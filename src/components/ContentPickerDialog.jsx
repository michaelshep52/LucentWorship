import {useEffect,useRef} from 'react';
import {X} from 'lucide-react';
export default function ContentPickerDialog({title,onClose,busy=false,locked=false,eyebrow='ADD TO YOUR CONTENT',focusSelector='button,input,select,textarea',children}) {
 const root=useRef(null),latest=useRef({onClose,busy:busy||locked});latest.current={onClose,busy:busy||locked};
 useEffect(()=>{const previous=document.activeElement;root.current?.querySelector(focusSelector)?.focus();return()=>{if(previous instanceof HTMLElement&&previous.isConnected)previous.focus();};},[]);
 // Bubble through child controls first, then stop presenter keyboard shortcuts.
 const key=event=>{event.stopPropagation();if(event.key==='Escape'){event.preventDefault();if(!latest.current.busy)latest.current.onClose();}if(event.key==='Tab'){const nodes=[...root.current.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')].filter(node=>node.getClientRects().length);const first=nodes[0],last=nodes[nodes.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}}};
 return <div className="content-picker-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget&&!(busy||locked))onClose();}}><section ref={root} onKeyDown={key} role="dialog" aria-modal="true" aria-label={title} className="content-picker-dialog"><header><div><span className="composer-eyebrow">{eyebrow}</span><h2>{title}</h2></div><button className="composer-button icon-only" aria-label="Close add options" disabled={busy||locked} onClick={onClose}><X size={19}/></button></header><fieldset disabled={busy}>{children}</fieldset></section></div>;
}
