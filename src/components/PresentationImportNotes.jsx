import {newLocalSlide} from '../lib/local-library/service-documents';

/** Held source text is operator-only until an explicit recovery action creates visible slides. */
export default function PresentationImportNotes({document,onChange}){
 const review=document.import_review,v=review?.verification,held=review?.heldSlides||[],issues=review?.issues||[];
 if(!held.length&&!issues.length&&!v)return null;
 function recover(page,index){
  const text=page.lyrics||'';if(!text.trim()||text.length>2000)return;
  const slide={...newLocalSlide(),label:(page.label||`Recovered page ${index+1}`).slice(0,200),content:text};
  const next=structuredClone(document);
  if(next.items){if(!next.items.length||next.items[0].slides.length>=500)return;next.items[0].slides.push(slide);}
  else{if(next.slides.length>=500)return;next.slides.push(slide);}
  next.import_review.heldSlides[index].restored=true;onChange(next);
 }
 return <details className="presentation-import-notes"><summary>{v?.status==='attention'?'Remaining checks':'Import notes'} · {held.length} source pages held offstage</summary>{v&&<p aria-label="Current import checks">{v.status==='ready'?'Automatic checks passed.':`${v.missingChords} missing chord cues · ${v.layout} dense cues · ${v.headers||0} uncertain headings · ${v.held} held pages · ${v.backgrounds||0} background notes`}</p>}<p>Hidden, blank or uncertain pages were retained here for your review. They never go to a display automatically. Recovered text is appended as an editable slide; save to keep it.</p>{issues.map((item,index)=><p key={index}>{item.message}</p>)}{review.sourceText&&<details><summary>Original imported text</summary><pre>{review.sourceText}</pre></details>}{review.tableTexts&&<details><summary>Original table reading orders</summary>{Object.entries(review.tableTexts).map(([key,value])=><section key={key}><h4>{key}</h4><pre>{String(value)}</pre></section>)}</details>}{held.map((page,index)=><article key={index}><h4>{page.label||`Source page ${page.number||index+1}`}</h4><p>{page.reason||'Not included automatically.'}</p><pre>{page.lyrics||'(No visible text)'}</pre><button className="composer-button" disabled={page.restored||!page.lyrics?.trim()||page.lyrics.length>2000} onClick={()=>recover(page,index)}>{page.restored?'Added to editable slides':'Recover as a visible slide'}</button>{page.lyrics?.length>2000&&<p>Long source text: copy it into several slides before presenting.</p>}</article>)}</details>;
}
