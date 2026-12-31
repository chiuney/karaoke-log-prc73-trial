import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm';
const origin='https://mpewcakridmkfwefcilm.supabase.co';
const redirect='https://chiuney.github.io/karaoke-log-prc73-trial/sync-v3-device/real-access.html';
const key='sb_publishable_6RS2uJrk9yi5CL-dT1Ddgw_TxKoONtt';
const el=id=>document.getElementById(id);
const status=message=>el('status').textContent=message;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const mode=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true?'ホーム画面追加':'ブラウザ';
let client,records=[],busy=false;
const show=lines=>el('result').textContent=['端末動作: '+mode,...lines].join('\n');
function reset(){records=[];el('records').replaceChildren(new Option('認可後に取得',''));el('records').disabled=true;el('check').disabled=true;show([]);}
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
 finally{busy=false;}
}
if(location.origin+location.pathname!==redirect){status('許可された隔離試験URLではありません。');}
else{
 client=createClient(origin,key,{auth:{flowType:'pkce'}});
 el('login').onclick=async()=>{if(busy)return;busy=true;el('login').disabled=true;status('Googleログイン画面へ移動します。');try{const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:redirect,queryParams:{prompt:'select_account'}}});if(error)throw error;}catch{status('ログイン開始失敗。');el('login').disabled=false;busy=false;}};
 el('logout').onclick=async()=>{if(busy)return;busy=true;try{await client.auth.signOut({scope:'local'});}finally{busy=false;await prepare();}};
 el('records').onchange=()=>{el('check').disabled=el('records').value===''||busy;};
 el('check').onclick=async()=>{const value=el('records').value;if(busy||value==='')return;const r=records[Number(value)];if(!r)return;busy=true;el('check').disabled=true;try{const {data,error}=await client.rpc('prc_video_record_context',{p_record_id:r.recordId});if(error||data?.title!==r.song||data?.artist!==r.artist)throw Error('RECORD_CONTEXT_DENIED');show(['ログイン: OK','歌唱練習権限: OK','本人曲: '+r.song+'／'+r.artist,'曲の認可: OK','動画・歌詞取得: 未実施','正式同期精度: 未測定']);status('認可確認完了。');}catch{status('曲の認可確認失敗。');show(['実曲試験: 未実施']);}finally{busy=false;el('check').disabled=false;}};
 prepare();
}