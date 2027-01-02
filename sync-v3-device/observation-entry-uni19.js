// UNI-19: explicit B16 observation variant; default remains the deployed v9.
const useB16=new URLSearchParams(location.search).get('observation')==='b16';
import(useB16?'./candidate-b16-894891039d4b/real-observation.js?v=b16':'./candidate-v9/real-observation.js?v=sync-v5-capture1').catch(()=>{const s=document.getElementById('status');if(s)s.textContent='観測ページの読み込みに失敗しました。';});
