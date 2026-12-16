import {Sparkles} from 'lucide-react';

/** The builder is a primary content action, visible without opening a menu. */
export default function LibraryAiButton({label,disabled=false,onClick}){
 return <button type="button" className="composer-button library-ai-action" aria-label={label} title={disabled?'Save any current changes and wait for the current task to finish.':label} disabled={disabled} onClick={onClick}><Sparkles size={16} aria-hidden="true"/><span>{label}</span></button>;
}
