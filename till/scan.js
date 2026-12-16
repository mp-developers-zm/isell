if(window.top!==window.self){document.documentElement.innerHTML='';throw new Error('framed')}
/* iSell till: barcode input. Camera (built-in BarcodeDetector, else bundled ZXing) and USB/Bluetooth scanners (fast keystrokes ending in Enter). */
(()=>{'use strict';
const normCode=s=>String(s||'').replace(/[^0-9A-Za-z]/g,'').toUpperCase().slice(0,64);
const codeEq=(a,b)=>{a=normCode(a);b=normCode(b);if(!a||!b)return false;if(a===b)return true;if(/^\d+$/.test(a)&&/^\d+$/.test(b)){const x=a.replace(/^0+/,''),y=b.replace(/^0+/,'');return x.length>=6&&x===y}return false};
let ac=null;
function beep(ok){try{if(navigator.vibrate)navigator.vibrate(ok?40:[60,60,60]);ac=ac||new(window.AudioContext||window.webkitAudioContext)();const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=ok?1320:330;g.gain.setValueAtTime(.07,ac.currentTime);g.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+(ok?.12:.35));o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+(ok?.13:.36))}catch(e){}}

let vid=null,stream=null,timer=0,det=null,zx=null,zxp=null,last='',lastAt=0,on=false,onCode=()=>{},onState=()=>{};const cv=document.createElement('canvas');
function loadZX(){return zxp||(zxp=new Promise((res,rej)=>{const s=document.createElement('script');s.src='../assets/staff/zxing-0.21.3.min.js';s.onload=()=>{try{const Z=window.ZXing,h=new Map();h.set(Z.DecodeHintType.POSSIBLE_FORMATS,['EAN_13','EAN_8','UPC_A','UPC_E','CODE_128','CODE_39','ITF','QR_CODE'].map(k=>Z.BarcodeFormat[k]));h.set(Z.DecodeHintType.TRY_HARDER,true);zx=new Z.MultiFormatReader();zx.setHints(h);res()}catch(e){rej(e)}};s.onerror=()=>{zxp=null;rej(new Error('load'))};document.head.appendChild(s)}))}
function zxRead(src,w,h){const Z=window.ZXing,x=cv.getContext('2d',{willReadFrequently:true}),k=Math.min(1,960/w);cv.width=Math.round(w*k);cv.height=Math.round(h*k);x.drawImage(src,0,0,cv.width,cv.height);const px=x.getImageData(0,0,cv.width,cv.height).data,lum=new Uint8ClampedArray(cv.width*cv.height);
  for(let i=0,j=0;j<lum.length;i+=4,j++)lum[j]=(px[i]*77+px[i+1]*150+px[i+2]*29)>>8;try{return zx.decodeWithState(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.RGBLuminanceSource(lum,cv.width,cv.height)))).getText()}catch(e){return''}finally{zx.reset()}}
async function start(){if(on)return'';if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)return'This browser can’t open the camera. Type the barcode or use a barcode scanner.';
  try{stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}})}catch(e){return e&&e.name==='NotAllowedError'?'The camera is blocked for this page. Allow the camera in the browser settings, then try again.':'Couldn’t open the camera on this device.'}
  if(!vid){vid=document.createElement('video');vid.className='tvid';vid.muted=true;vid.setAttribute('playsinline','');vid.setAttribute('aria-label','Camera view')}
  vid.srcObject=stream;on=true;onState();
  if(!det&&'BarcodeDetector' in window){try{const have=await BarcodeDetector.getSupportedFormats(),want=['ean_13','ean_8','upc_a','upc_e','code_128','code_39','itf','qr_code'].filter(x=>have.includes(x));if(want.length)det=new BarcodeDetector({formats:want})}catch(e){}}
  if(!det&&!zx){try{await loadZX()}catch(e){stop();return'The barcode reader didn’t load. Check the internet and try again.'}}
  loop();return''}
function stop(){clearTimeout(timer);if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;if(vid)vid.srcObject=null;if(on){on=false;onState()}}
async function loop(){clearTimeout(timer);if(!on||!vid)return;let code='';
  try{if(vid.readyState>=2&&vid.videoWidth){if(det){const r=await det.detect(vid);if(r&&r[0])code=r[0].rawValue}else if(zx)code=zxRead(vid,vid.videoWidth,vid.videoHeight)}}catch(e){}
  if(code){const n=normCode(code),now=Date.now();if(n===last&&now-lastAt<2500)lastAt=now;else{last=n;lastAt=now;onCode(code)}}
  if(on)timer=setTimeout(loop,det?120:200)}
function attach(slot){if(slot&&on&&vid){if(vid.parentNode!==slot)slot.prepend(vid);if(vid.paused)vid.play().catch(()=>{})}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')stop()});

/* handheld scanners type the code very fast and press Enter */
const KB={buf:'',t:0,start:0,v0:null,el:null};
document.addEventListener('keydown',e=>{const now=performance.now(),t=e.target;if(document.body.classList.contains('gated'))return;
  if(e.key==='Enter'){const n=KB.buf.length,fast=n>=4&&(now-KB.start)/n<35&&now-KB.t<80;const code=KB.buf;KB.buf='';if(!fast)return;
    e.preventDefault();e.stopPropagation();if(KB.el&&KB.v0!=null){KB.el.value=KB.v0;KB.el.dispatchEvent(new Event('input',{bubbles:true}))}onCode(code);return}
  if(e.key&&e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey){if(now-KB.t>60){KB.buf='';KB.start=now;KB.el=t&&t.tagName==='INPUT'?t:null;KB.v0=KB.el?KB.el.value:null}KB.buf+=e.key;KB.t=now}},true);

window.TillScan={normCode,codeEq,beep,start,stop,attach,get on(){return on},set onCode(f){onCode=f},set onState(f){onState=f}};
})();
