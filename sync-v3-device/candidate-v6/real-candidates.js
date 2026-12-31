import {createPracticeVideoClient,getIsolatedCandidateEndpoint} from './prc-video-client.js';
import {createLyricsClient} from './prc-lyrics-client.js';
import {createRegistrationEvaluation} from './prc-registration-evaluation.js';
import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm';
const origin='https://mpewcakridmkfwefcilm.supabase.co';
const redirect='https://chiuney.github.io/karaoke-log-prc73-trial/sync-v3-device/real-access.html';
const key='sb_publishable_6RS2uJrk9yi5CL-dT1Ddgw_TxKoONtt';
const el=id=>document.getElementById(id);
const status=message=>el('status').textContent=message;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const mode=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true?'ホーム画面追加':'ブラウザ';
let client,records=[],busy=false,verifiedRecord=null,attempted=false;
const show=lines=>{el('result').textContent=['端末動作: '+mode,...lines].join('\n');el('copy').disabled=busy||!lines.length;};
const verifiedLines=r=>['ログイン: OK','歌唱練習権限: OK','本人曲: '+r.song+'／'+r.artist,'曲の認可: OK'];
function clearVerified(){verifiedRecord=null;el('candidates').disabled=true;el('recording').disabled=true;}
function safeCode(e){const code=e?.message;return typeof code==='string'&&/^(?:[A-Z_0-9]+|video_unavailable|invalid_response|unauthorized|forbidden)$/.test(code)?code:'通信エラー';}
function reset(){clearVerified();records=[];el('records').replaceChildren(new Option('認可後に取得',''));el('records').disabled=true;el('check').disabled=true;show([]);}
async function prepare(){
 if(busy)return;busy=true;reset();el('login').disabled=true;el('logout').disabled=true;
 try{
  const {data,error}=await client.auth.getSession();
  if(error||!data?.session){status(error?'セッション取得失敗。再ログインしてください。':'未ログイン');el('login').disabled=false;return;}
  const session=data.session;el('logout').disabled=false;
  const user=await client.auth.getUser();
  if(user.error||!user.data?.user||user.data.user.is_anonymous)throw Error('AUTH_USER');
  const f=await client.rpc('get_my_features');
  if(f.error||!Array.isArray(f.data)||!f.data.includes('singing_practice'))throw Error('FEATURE_DENIED');
  const response=await fetch(origin+'/functions/v1/owner-dashboard',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,apikey:key},cache:'no-store',credentials:'omit',redirect:'error'});
  if(!response.ok)throw Error('CATALOG_HTTP_'+response.status);
  const payload=await response.json();
  if(!Array.isArray(payload?.records))throw Error('CATALOG_INVALID');
  records=payload.records.filter(r=>r?.isVisible===true&&uuid.test(r.recordId)&&typeof r.song==='string'&&typeof r.artist==='string'&&r.song.trim()&&r.artist.trim());
  el('records').replaceChildren(new Option('曲を選択',''),...records.map((r,i)=>new Option(r.song+'／'+r.artist,String(i))));
  el('records').disabled=!records.length;
  status('Googleログイン・歌唱練習権限・本人曲一覧を確認済み');
  show(['ログイン: OK','歌唱練習権限: OK','本人曲一覧: '+records.length+'件','動画・歌詞取得: 未実施']);
 }catch(e){status('認可確認失敗：'+(['AUTH_USER','FEATURE_DENIED','CATALOG_INVALID'].includes(e?.message)||/^CATALOG_HTTP_\d+$/.test(e?.message)?e.message:'通信エラー'));show(['実曲試験: 未実施']);el('login').disabled=false;}
 finally{busy=false;el('copy').disabled=!el('result').textContent;}
}
if(location.origin+location.pathname!==redirect){status('許可された隔離試験URLではありません。');}
else{
 client=createClient(origin,key,{auth:{flowType:'pkce'}});
 el('login').onclick=async()=>{if(busy)return;busy=true;el('login').disabled=true;status('Googleログイン画面へ移動します。');try{const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:redirect,queryParams:{prompt:'select_account'}}});if(error)throw error;}catch{status('ログイン開始失敗。');el('login').disabled=false;busy=false;}};
 el('logout').onclick=async()=>{if(busy)return;busy=true;try{await client.auth.signOut({scope:'local'});}finally{busy=false;await prepare();}};
 el('records').onchange=()=>{clearVerified();el('check').disabled=el('records').value===''||busy;};
 el('copy').onclick=async()=>{if(busy)return;try{await navigator.clipboard.writeText(el('result').textContent);status('試験結果をコピーしました。');}catch{status('コピー失敗。画面を共有してください。');}};
 el('check').onclick=async()=>{const value=el('records').value;if(busy||value==='')return;const r=records[Number(value)];if(!r)return;busy=true;clearVerified();el('records').disabled=true;el('check').disabled=true;try{const {data,error}=await client.rpc('prc_video_record_context',{p_record_id:r.recordId});if(error||data?.title!==r.song||data?.artist!==r.artist)throw Error('RECORD_CONTEXT_DENIED');verifiedRecord=r;el('candidates').disabled=attempted;el('recording').disabled=attempted;show([...verifiedLines(r),'動画・歌詞メタデータ: 未実施','正式同期精度: 未測定']);status('認可確認完了。');}catch{status('曲の認可確認失敗。');show(['実曲試験: 未実施']);}finally{busy=false;el('copy').disabled=false;el('records').disabled=false;el('check').disabled=false;}};
 const fetchCandidates=async(recordingSearch=false)=>{
  if(busy||attempted||!verifiedRecord)return;
  const r=verifiedRecord;
  busy=true;attempted=true;el('candidates').disabled=true;el('recording').disabled=true;el('records').disabled=true;el('check').disabled=true;el('logout').disabled=true;
  const lines=[...verifiedLines(r)];
  show(lines);status('動画候補メタデータを取得中…');
  try{
   const {data,error}=await client.rpc('prc_video_record_context',{p_record_id:r.recordId});
   if(error||data?.title!==r.song||data?.artist!==r.artist)throw Error('RECORD_CONTEXT_DENIED');
   const videoClient=createPracticeVideoClient(client,getIsolatedCandidateEndpoint(origin),origin,{diagnosticOnly:true});
   const result=await videoClient.lookup(r.recordId,{recordingSearch});
   lines.push('探索方法: '+(recordingSearch?'通常音源向け（Topic検索・条件付きチャンネル内探索）':'通常検索'));
   if(recordingSearch)lines.push('Topic探索: '+({not_attempted:'追加条件未成立',first_page_review:'初回検索で比較候補を取得',review_only:'チャンネル内で比較候補を取得',no_exact_title:'チャンネル内に完全一致曲なし',unavailable:'追加検索失敗・再試行なし'}[result.topicSearchStatus]??'状態未確認'));
   if(result.kind==='registered'){lines.push('既存動画あり：初回登録試験は停止');status('既存動画を検出したため、初回登録試験を停止しました。');return;}
   lines.push('動画候補取得: OK ('+result.kind+')');
   if(result.kind==='review')lines.push('要確認動画候補: '+result.reviewCandidates.length+'件（詳細未取得）');
   const videos=result.kind==='candidate'?result.candidateMetadata??[]:[];
   lines.push('動画候補数: '+(result.candidateIds?.length??result.reviewCandidates?.length??0)+'／詳細取得数: '+videos.length);
   const description=v=>{const d=v.recordingDeclarations;return v.id+'｜'+v.snippet.title+'｜'+(v.contentDetails.duration??'時間不明')+'｜配信元: '+(v.snippet.channelTitle??'不明')+'｜アーティスト記載: '+(d?.artist??'不明')+'｜収録: '+(d?.album??'不明')+'｜版: '+(d?.version??'不明')+(d?.conflict?'｜記載矛盾あり':'');};
   for(const v of videos)lines.push('動画 '+description(v));
   lines.push('検索結果の分類（最大10件）:');
   for(const d of result.searchDiagnostics??[])lines.push(d.classification+'｜'+d.videoId+'｜'+(d.title??'不明')+'｜'+(d.channelTitle??'不明'));
   for(const v of result.reviewMetadata??[])lines.push('楽曲同一性未確定・比較保留 '+description(v));
   if(recordingSearch){
    lines.push('同期歌詞候補: 前回取得結果を比較に再利用（今回再取得なし）','製品自動選定: 無効','正式同期精度: 未測定');
    status('音源候補メタデータ取得完了。');return;
   }
   status('同期歌詞の候補メタデータを取得中…');
   // This trial approves metadata search only, never lyric bodies.
   const allowed=()=>busy&&verifiedRecord===r&&!document.hidden;
   const provider=createLyricsClient({rightsApproved:allowed,fetchImpl:(url,init)=>{
    const target=new URL(String(url));
    if(target.origin!=='https://lrclib.net'||target.pathname!=='/api/v2/search'||init?.method!=='GET')throw Error('METADATA_ONLY');
    const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),15000);
    return fetch(url,{...init,signal:controller.signal}).finally(()=>clearTimeout(timeout));
   }});
   const evaluation=createRegistrationEvaluation({trackName:r.song,artistName:r.artist,provider,allowed,rightsApproved:allowed,isolatedTrialAllowed:allowed});
   const items=await evaluation.search();
   lines.push('同期歌詞候補メタデータ: OK ('+items.length+'件'+(items.length===20?'・上限到達、比較のみ':'')+')');
   for(const item of items)lines.push('歌詞候補 '+item.id+'｜'+item.trackName+'／'+item.artistName+'｜'+item.albumName+'｜'+item.duration+'秒｜'+(item.hasSyncedLyrics?'同期あり':'同期なし'));
   const results=await evaluation.evaluateIsolatedCandidates(videos,{quotaAvailable:true,newRegistration:true});
   let leads=0;
   for(let i=0;i<results.length;i++){
    const res=results[i];lines.push('評価 '+videos[i].id+'｜'+res.state+'｜'+res.reason);
    for(const c of res.candidates){leads++;lines.push('候補 '+c.videoId+'／'+c.id+'｜時間差 '+Math.abs(c.apiDuration-c.lyricDuration).toFixed(2)+'秒｜収録一致 '+(c.albumMatch?'あり':'未確認')+'｜歌詞版 '+c.versionHint+'｜版一致 '+(c.versionMatch?'あり':'未確認')+'｜'+c.providerTrust+'｜'+c.mode);}
    for(const e of res.excluded)lines.push('除外 '+e.id+'｜'+e.reason);
   }
   lines.push('隔離比較候補: '+leads+'件','プレイヤー実測・歌詞行有効性: 未確認','製品自動選定: 無効','正式同期精度: 未測定');
   status('候補メタデータ取得・隔離評価完了。');
  }catch(e){lines.push('取得停止: '+safeCode(e));status('候補取得を停止しました。再試行は行いません。');}
  finally{busy=false;show(lines);el('records').disabled=false;el('check').disabled=false;el('logout').disabled=false;}
 };
 el('candidates').onclick=()=>fetchCandidates(false);
 el('recording').onclick=()=>fetchCandidates(true);
 prepare();
}