import {createLyricsClient} from '../candidate-v6/prc-lyrics-client.js';
import {createPracticeBridgeFrame,createPracticeBridge} from '../candidate-v8/prc-observation-bridge.js?v=adwait1';
import {mountSyncObservationView} from './prc-sync-observation-view.js?v=capture1';
import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm';
const origin='https://mpewcakridmkfwefcilm.supabase.co';
const KEY='sb_publishable_6RS2uJrk9yi5CL-dT1Ddgw_TxKoONtt';
const redirect='https://chiuney.github.io/karaoke-log-prc73-trial/sync-v3-device/real-access.html';
// Identifiers supplied by the PM for this isolated test only, never product logic.
const fixture=Object.freeze({trackName:'ミュージック',artistName:'サカナクション',videoId:'IsZAevIfvM0',expectedDuration:323,ids:Object.freeze([1883831,19489681,14530535,24933622,11373028,25784345,41808421,39829737])});
const el=id=>document.getElementById(id);
const status=s=>el('status').textContent=s;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let client,verifiedRecord=null,view=null,preparing=false,verifiedUser=null;
const enabled=r=>verifiedRecord===r&&verifiedUser!==null&&!preparing;
function reset(){verifiedRecord=null;verifiedUser=null;view?.reset();}
function createProvider({allowed,signal,ids}){
 const permittedIds=new Set(ids),used=new Set();
 return createLyricsClient({rightsApproved:()=>allowed()===true&&!signal.aborted,fetchImpl:(url,init)=>{
  const u=new URL(String(url)),m=u.pathname.match(/^\/api\/get\/([1-9]\d*)$/),id=m?Number(m[1]):null;
  if(u.origin!=='https://lrclib.net'||u.search||u.hash||init?.method!=='GET'||!permittedIds.has(id)||used.has(id)||!allowed()||signal.aborted)throw Error('UNAUTHORIZED_CANDIDATE_REQUEST');
  used.add(id);const controller=new AbortController();
  const cancel=()=>controller.abort();signal.addEventListener('abort',cancel,{once:true});
  const timeout=setTimeout(cancel,15000);
  return fetch(url,{...init,signal:controller.signal}).finally(()=>{clearTimeout(timeout);signal.removeEventListener('abort',cancel);});
 }});
}
async function checkRecord(r){
 const {data,error}=await client.rpc('prc_video_record_context',{p_record_id:r.recordId});
 if(error||data?.title!==r.song||data?.artist!==r.artist)throw Error('RECORD_CONTEXT_DENIED');
}
async function prepare(){
 if(preparing)return;preparing=true;reset();el('login').disabled=true;el('logout').disabled=true;
 try{
  const {data,error}=await client.auth.getSession();
  if(error||!data?.session){status(error?'セッション取得失敗。再ログインしてください。':'未ログイン');el('login').disabled=false;return;}
  const session=data.session;el('logout').disabled=false;
  const user=await client.auth.getUser();
  if(user.error||!user.data?.user||user.data.user.is_anonymous)throw Error('AUTH_USER');
  const f=await client.rpc('get_my_features');
  if(f.error||!Array.isArray(f.data)||!f.data.includes('singing_practice'))throw Error('FEATURE_DENIED');
  const response=await fetch(origin+'/functions/v1/owner-dashboard',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,apikey:KEY},cache:'no-store',credentials:'omit',redirect:'error'});
  if(!response.ok)throw Error('CATALOG_HTTP_'+response.status);
  const payload=await response.json();
  if(!Array.isArray(payload?.records))throw Error('CATALOG_INVALID');
  const matches=payload.records.filter(r=>r?.isVisible===true&&uuid.test(r.recordId)&&r.song===fixture.trackName&&r.artist===fixture.artistName);
  if(matches.length!==1)throw Error('TARGET_RECORD_NOT_UNIQUE');
  await checkRecord(matches[0]);
  verifiedRecord=matches[0];verifiedUser=user.data.user.id;status('ログイン・歌唱練習権限・試験曲の認可を確認済み。');
 }catch(e){reset();status('観測認可確認失敗：'+(typeof e?.message==='string'&&/^[A-Z_0-9]+$/.test(e.message)?e.message:'通信エラー'));el('login').disabled=false;}
 finally{preparing=false;view?.reset();}
}
if(location.origin+location.pathname!==redirect){status('許可された隔離試験URLではありません。');}
else{
 client=createClient(origin,KEY,{auth:{flowType:'pkce'}});
 view=mountSyncObservationView({doc:document,fixture,record:()=>verifiedRecord,allowed:enabled,
  reauthorize:async r=>{if(!enabled(r))throw Error('AUTHORIZATION_LOST');await checkRecord(r);if(!enabled(r))throw Error('AUTHORIZATION_LOST');},createProvider,
  createFrame:createPracticeBridgeFrame,createBridge:createPracticeBridge});
 client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||verifiedUser!==null&&session?.user?.id!==verifiedUser){reset();status('セッションが変更されました。再ログインしてください。');el('login').disabled=false;el('logout').disabled=true;}});
 el('login').onclick=async()=>{if(preparing)return;preparing=true;el('login').disabled=true;status('Googleログイン画面へ移動します。');try{const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:redirect,queryParams:{prompt:'select_account'}}});if(error)throw error;}catch{status('ログイン開始失敗。');el('login').disabled=false;preparing=false;}};
 el('logout').onclick=async()=>{if(preparing)return;preparing=true;reset();try{await client.auth.signOut({scope:'local'});}finally{preparing=false;await prepare();}};
 prepare();
}
