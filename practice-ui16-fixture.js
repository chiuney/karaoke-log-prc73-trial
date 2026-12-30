import {mountAnalysisSongPicker} from "./analysis-song-picker.js";
// Trial-only visual/interaction fixture: no external API, auth, music or storage.
import {installPracticeVideoStyles} from "./practice-video-integration.js?v=prc-ui19";
import {mountPracticePanel} from "./prc-practice-panel.js?v=prc-ui19";
import {mountPracticeLyricsFlow} from "./prc-practice-lyrics-flow.js?v=prc-ui19";
import {mountVideoPicker} from "./prc-video-picker.js?v=prc-ui19";
installPracticeVideoStyles(document);
const options=[{song:"架空曲 A",artist:"架空アーティスト",recordId:"a"},{song:"架空曲 B",artist:"別のアーティスト",recordId:"b"}];
mountAnalysisSongPicker({host:document.querySelector("header"),options,selected:options[0],onSelect:()=>{}});

const host=document.querySelector("#fixture-host"),card=document.querySelector("#fixture-card"),video=document.querySelector("#fixture-video"),check=document.querySelector("#fixture-check");
let time=13,rate=1,state=5,enabled=false,loop=null;
const session={getState:()=>({enabled}),toggle:v=>{enabled=v},configure:s=>{loop=s;return{loopStart:s.start}},seek:t=>{time=t;queueMicrotask(feed);return{}},rates:()=>[.5,.75,1,1.25,1.5,2],setRate:r=>{rate=r;queueMicrotask(feed)}};
const panel=mountPracticePanel({host,session,allowed:()=>true,controlAllowed:()=>state===1||state===2,uiActions:{playbackReady:()=>true,togglePlayback:()=>{state=state===1?2:1;queueMicrotask(feed)}}});
const meta={id:1,trackName:"架空曲 A",artistName:"架空アーティスト",albumName:"合成試験",duration:90,instrumental:false,hasSyncedLyrics:true,hasPlainLyrics:true};
const rows=[{timeMs:5000,lines:["合成フレーズ 1"]},{timeMs:12000,lines:["現在の歌詞フレーズ"]},{timeMs:18000,lines:["次の歌詞フレーズ"]},{timeMs:26000,lines:["合成フレーズ 4"]}];
const lyrics=mountPracticeLyricsFlow({host:panel.lyricsHost,settingsHost:panel.lyricsSettingsHost,trackName:meta.trackName,artistName:meta.artistName,allowed:()=>true,rightsApproved:()=>true,automatic:true,provider:{search:async()=>[meta],getById:async()=>({...meta,rows,plain:null})},onSection:v=>panel.setSection(v),canSeekPhrase:()=>panel.canSeek(),onSeekPhrase:({timeMs})=>panel.seekPhrase(timeMs/1000)});
function feed(){const snapshot={time,duration:90,state,rate};panel.feed({snapshot});lyrics.update(snapshot);}
feed();setInterval(()=>{if(state===1){time+=.25*rate;if(enabled&&loop&&time>=loop.end)time=loop.start;if(time>=90){time=90;state=2;}feed();}},250);
mountVideoPicker(card,{api:{lookup:async()=>({kind:"registered",videoId:"aaaaaaaaaaa"})},recordId:"fixture",onVideo:()=>{},canConfirm:()=>true,allowed:()=>true,signal:new AbortController().signal,preview:video,uiActions:{reloadVideo:()=>{},registerUrl:()=>{}}});
const menu=card.querySelector(".prc-v15-menu"),link=menu.querySelector("a");link.addEventListener("click",e=>e.preventDefault());
setTimeout(()=>{const play=card.querySelector(".prc-v15-play").getBoundingClientRect(),tool=card.querySelector(".prc-v15-toolbar").getBoundingClientRect();const centered=Math.abs(play.left+play.width/2-tool.left-tool.width/2)<1;check.textContent="合成試験：中央配置 "+(centered?"OK":"NG")+(document.documentElement.scrollWidth>innerWidth?" / 横はみ出し NG":" / 横はみ出しなし");},500);
