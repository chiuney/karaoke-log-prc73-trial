import {diag} from "./prc-diagnostic.js?v=diag2";
import {createLyricsClient} from "./prc-lyrics-client.js?v=prc-diag2";
import {mountPracticeLyrics} from "./prc-practice-lyrics-view.js?v=ux15-cache1";

const name=v=>typeof v==="string"&&v.length<=300&&v.trim()&&!/[\x00-\x1f\x7f]/.test(v);
const normalize=s=>s.normalize("NFKC").trim().toLowerCase();
const matching=(a,b)=>name(a)&&name(b)&&normalize(a)===normalize(b);
const near=(m,duration)=>Math.abs(m.duration-duration)<=2;
const variant=m=>/(?:\b(?:live|remix|remaster(?:ed)?|acoustic|karaoke|instrumental|cover|edit|demo)\b|ライブ|リミックス|リマスター|アコースティック|カラオケ|インスト|カバー)/i.test(m.albumName||"");
// Rank metadata only; even an exact duration does not prove recording identity.
export function rankLyricsCandidates(items,trackName,artistName,duration){
 const seen=new Set();
 return items.filter(m=>{
  if(!m||!Number.isSafeInteger(m.id)||m.id<1||seen.has(m.id)||!matching(m.trackName,trackName)||!matching(m.artistName,artistName)||m.instrumental||!(m.hasSyncedLyrics||m.hasPlainLyrics)||!Number.isFinite(m.duration)||m.duration<=0)return false;
  seen.add(m.id);return true;
 }).sort((a,b)=>{
  const tier=m=>near(m,duration)&&m.hasSyncedLyrics?0:near(m,duration)?1:2;
  return tier(a)-tier(b)||
   (tier(a)<2?Number(variant(a))-Number(variant(b)):0)||
   Math.abs(a.duration-duration)-Math.abs(b.duration-duration)||
   Number(variant(a))-Number(variant(b))||Number(b.hasSyncedLyrics)-Number(a.hasSyncedLyrics)||a.id-b.id;
 });
}

// Only an eligible, selected video can start this flow. Rights policy is
// fail-closed; even a search is forbidden until application access is explicitly authorized.
export function mountPracticeLyricsFlow({host,trackName,artistName,allowed,rightsApproved=()=>false,provider,automatic=false,onSection,onReference=()=>{}}={}){
 if(!host?.ownerDocument||typeof allowed!=="function"||typeof rightsApproved!=="function"||typeof onSection!=="function")throw Error("INVALID_LYRICS_FLOW");
 const doc=host.ownerDocument,section=doc.createElement("section"),heading=doc.createElement("h3"),status=doc.createElement("p"),choices=doc.createElement("div"),display=doc.createElement("div");
 heading.textContent="歌詞";status.className="prc-simple-status";status.setAttribute("role","status");choices.className="prc-lyrics-choices";
 section.append(heading,status,choices,display);host.append(section);
 let disposed=false,started=false,controller=null,view=null,record=null,confirmed=false,last=null,client=provider,preferredId=null,choiceMetadata=[],renderedDuration=null,choosing=false;
 const active=()=>{try{return !disposed&&allowed()===true;}catch{return false;}};
 const permitted=()=>{try{return active()&&rightsApproved()===true;}catch{return false;}};
 function clear(){heading.hidden=false;controller?.abort();controller=null;view?.destroy();view=null;renderedDuration=null;record=null;confirmed=false;choosing=false;choiceMetadata=[];choices.replaceChildren();display.replaceChildren();onReference(null);}
 function button(label,fn){const b=doc.createElement("button");b.type="button";b.className="prc-session-button";b.textContent=label;b.addEventListener("click",fn);choices.append(b);return b;}
 function renderRecord(){
  view?.destroy();view=null;renderedDuration=null;display.replaceChildren();
  if(!permitted()||!record||!last)return;
  const value=record;
  const rows=canSync(value)?value.rows:null;
  if(!choosing)status.textContent=rows?(confirmed?"":"同期は目安です。"):"動画と同期できないため、歌詞のみ表示します。";
  const preview=value.plain??value.rows?.map(r=>r.lines.join("\n")).join("\n")??null;
  view=mountPracticeLyrics({host:display,rows,plain:preview,duration:last.duration,
   allowed:permitted,onSection:interval=>{if(!confirmed||!canSync(value)||!permitted()||onSection(interval)===false)throw Error("LYRIC_SECTION_REJECTED");}});
  heading.hidden=true;renderedDuration=last.duration;view.setPosition(last.time);
 }
 function canSync(value){return !!(last&&value?.rows?.length&&near(value,last.duration)&&value.rows.every(r=>r.timeMs<=last.duration*1000));}
 function renderActions(){
  choices.replaceChildren();
  if(record&&canSync(record)&&!confirmed)button("歌詞から区間指定を有効にする",()=>{
   if(!permitted()||!canSync(record))return;
   confirmed=true;renderRecord();renderActions();
  });
  if(choiceMetadata.length)button(record?"歌詞を変更":"別の歌詞を選ぶ",()=>{
   if(!permitted()||controller||!last)return;choosing=true;renderChoices();
  });
 }
 async function choose(meta){
  if(!permitted()||controller||!last)return;
  const current=new AbortController();controller=current;choices.replaceChildren();choosing=false;
  status.textContent="歌詞を読み込み中…";
  try{
   const value=await client.getById(meta.id,{signal:current.signal});
   if(!permitted()||controller!==current||current.signal.aborted)return;
   if(value.id!==meta.id||!matching(value.trackName,trackName)||!matching(value.artistName,artistName)||
      value.albumName!==meta.albumName||value.duration!==meta.duration||value.instrumental||(!value.plain&&!value.rows?.length))throw Error("LYRIC_METADATA_MISMATCH");
   diag('lyrics_flow',{result:'ready',synced:canSync(value)});record=value;confirmed=false;onReference(value.id);
   renderRecord();renderActions();
  }catch(e){diag('lyrics_flow',{result:'error',code:e?.message});if(permitted()&&controller===current){status.textContent="歌詞を取得できませんでした。";renderActions();}}
  finally{if(controller===current)controller=null;}
 }
 function renderChoices(){
  choices.replaceChildren();
  if(!last)return;
  status.textContent="表示する歌詞を変更";
  const ranked=rankLyricsCandidates(choiceMetadata,trackName,artistName,last.duration);
  for(const [i,m] of ranked.entries()){
   const delta=Math.round(m.duration-last.duration);
   const label=(m.id===record?.id?"選択中：":i===0?"おすすめ：":m.id===preferredId?"前回：":"")+
    (m.albumName||m.trackName)+"（"+Math.floor(Math.round(m.duration)/60)+":"+String(Math.round(m.duration)%60).padStart(2,"0")+"、動画との差 "+(delta>0?"+":"")+delta+"秒"+(m.hasSyncedLyrics?"・同期データあり":"")+"）";
   const b=button(label,()=>{if(m.id===record?.id){choosing=false;renderRecord();renderActions();}else void choose(m);});
   b.setAttribute("aria-pressed",String(m.id===record?.id));
  }
  button("閉じる",()=>{choosing=false;if(record)renderRecord();else status.textContent="歌詞を選択できます。";renderActions();});
 }
 async function search(){
  if(started||!permitted()||!last)return;
  started=true;
  if(!name(trackName)||!name(artistName)){status.textContent="曲名・アーティスト名を確認できません。";return;}
  const current=new AbortController();controller=current;status.textContent="歌詞を読み込み中…";
  try{
   client??=createLyricsClient({rightsApproved:permitted});
   const items=await client.search({trackName,artistName,signal:current.signal});
   if(!permitted()||controller!==current||current.signal.aborted)return;
   choiceMetadata=rankLyricsCandidates(items,trackName,artistName,last?.duration??0);
   diag('lyrics_search',{count:items.length,matches:choiceMetadata.length,durationMatches:last?choiceMetadata.filter(m=>near(m,last.duration)).length:0});
   if(!choiceMetadata.length){status.textContent="歌詞表示に未対応";return;}
  }catch(e){diag('lyrics_flow',{result:'error',code:e?.message});if(permitted()&&controller===current)status.textContent="歌詞を取得できませんでした。";return;}
  finally{if(controller===current)controller=null;}
  if(!permitted()||!last||!choiceMetadata.length)return;
  if(automatic)void choose(choiceMetadata[0]);else{choosing=true;renderChoices();}
 }
 function update(snapshot){
  if(!active()){destroy();return;}
  if(!permitted()){if(started||controller||view||record)clear();heading.hidden=true;last=null;started=false;diag('lyrics_flow',{result:'denied'});status.textContent="歌詞表示は利用できません";return;}
  last=snapshot&&Number.isFinite(snapshot.duration)&&snapshot.duration>0&&Number.isFinite(snapshot.time)?snapshot:null;
  if(!last){view?.setPosition(null);return;}
  if(record&&(!view||renderedDuration!==last.duration)){if(!canSync(record))confirmed=false;renderRecord();if(!choosing&&!controller)renderActions();}else if(view)view.setPosition(last.time);
  if(!started)void search();else if(automatic&&!record&&!controller&&!choosing&&choiceMetadata.length&&status.textContent==="歌詞を読み込み中…")void choose(rankLyricsCandidates(choiceMetadata,trackName,artistName,last.duration)[0]);
 }
 function destroy(){if(disposed)return;disposed=true;clear();section.remove();}
 update(null);
 return Object.freeze({update,destroy,clearSelection(){view?.clearSelection();},setPreferredId(id){
  preferredId=Number.isSafeInteger(id)&&id>0?id:null;
  if(permitted()&&choosing&&!controller&&choiceMetadata.length)renderChoices();
 }});
}
