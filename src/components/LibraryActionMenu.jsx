import {useRef} from 'react';
import * as Menu from '@radix-ui/react-dropdown-menu';
import {MoreHorizontal} from 'lucide-react';
/** Context actions stay keyboard accessible without competing with the primary task. */
export default function LibraryActionMenu({label='More actions',disabled=false,items=[]}){
 const selected=useRef(false);
 return <Menu.Root modal={false} onOpenChange={open=>{if(open)selected.current=false;}}><Menu.Trigger asChild><button type="button" className="composer-button library-menu-trigger" aria-label={label} title={label} disabled={disabled}><MoreHorizontal size={20}/></button></Menu.Trigger><Menu.Content className="library-action-menu" align="end" sideOffset={8} collisionPadding={12} onCloseAutoFocus={event=>{if(selected.current)event.preventDefault();}} aria-label={label}>{items.map((item,index)=>item.heading?<Menu.Label className="library-menu-heading" key={index}>{item.heading}</Menu.Label>:item.separator?<Menu.Separator className="library-menu-separator" key={index}/>:<Menu.Item asChild disabled={disabled||item.disabled} key={item.label} onSelect={()=>{selected.current=true;item.onSelect();}}><button type="button" className="library-menu-item" disabled={disabled||item.disabled}>{item.icon&&<item.icon size={16}/>}<span>{item.label}{item.description&&<small>{item.description}</small>}</span></button></Menu.Item>)}</Menu.Content></Menu.Root>;
}
