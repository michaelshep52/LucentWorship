import { useEffect, useState } from 'react';
const key='lucent-local-appearance-v1';
function read(){try{const saved=localStorage.getItem(key);return saved==='light'?'light':'dark';}catch{return 'dark';}}
/** Device-only operator preference. Audience colors belong to the saved slides.
 * @returns {[string, (value: string) => void]}
 */
export function useLocalAppearance(){
 const [theme,setTheme]=useState(read);
 useEffect(()=>{const changed=()=>setTheme(read());window.addEventListener('storage',changed);window.addEventListener('lucent-appearance',changed);return()=>{window.removeEventListener('storage',changed);window.removeEventListener('lucent-appearance',changed);};},[]);
 function change(value){const next=value==='light'?'light':'dark';try{localStorage.setItem(key,next);window.dispatchEvent(new Event('lucent-appearance'));}catch{/* The current session still supports switching when preference storage is full. */}setTheme(next);}
 return [theme,change];
}
