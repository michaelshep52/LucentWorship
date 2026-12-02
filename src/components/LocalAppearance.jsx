import {Moon,Sun} from 'lucide-react';
export default function LocalAppearance({theme,onChange}){
 const light=theme==='light',label=light?'Switch to dark mode':'Switch to light mode';
 return <button type="button" className="operator-theme-toggle" aria-label={label} title={label} onClick={()=>onChange(light?'dark':'light')}>{light?<Moon size={19} data-theme-icon="moon" aria-hidden="true"/>:<Sun size={19} data-theme-icon="sun" aria-hidden="true"/>}</button>;
}
