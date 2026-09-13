'use strict';

const NOTE_NAMES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const presets = {
  chromatic:{label:'Cromático',icon:'♫',title:'Modo cromático',sub:'Todas las notas',notes:[]},
  guitar:{label:'Guitarra',icon:'🎸',title:'Afinación estándar',sub:'EADGBE',notes:['E2','A2','D3','G3','B3','E4']},
  bass:{label:'Bajo',icon:'♬',title:'Bajo 4 cuerdas',sub:'EADG',notes:['E1','A1','D2','G2']},
  ukulele:{label:'Ukelele',icon:'◉',title:'Ukelele estándar',sub:'GCEA',notes:['G4','C4','E4','A4']},
  violin:{label:'Violín',icon:'♩',title:'Violín estándar',sub:'GDAE',notes:['G3','D4','A4','E5']}
};
const CHORDS = {
  C:{frets:'x · 3 · 2 · 0 · 1 · 0',notes:['C4','E4','G4']},
  D:{frets:'x · x · 0 · 2 · 3 · 2',notes:['D4','F#4','A4']},
  E:{frets:'0 · 2 · 2 · 1 · 0 · 0',notes:['E3','G#3','B3']},
  G:{frets:'3 · 2 · 0 · 0 · 0 · 3',notes:['G3','B3','D4']},
  A:{frets:'x · 0 · 2 · 2 · 2 · 0',notes:['A3','C#4','E4']},
  Am:{frets:'x · 0 · 2 · 2 · 1 · 0',notes:['A3','C4','E4']},
  Dm:{frets:'x · x · 0 · 2 · 3 · 1',notes:['D4','F4','A4']},
  Em:{frets:'0 · 2 · 2 · 0 · 0 · 0',notes:['E3','G3','B3']},
  F:{frets:'1 · 3 · 3 · 2 · 1 · 1',notes:['F3','A3','C4']},
  B7:{frets:'x · 2 · 1 · 2 · 0 · 2',notes:['B3','D#4','F#4','A4']},
  C7:{frets:'x · 3 · 2 · 3 · 1 · 0',notes:['C4','E4','G4','A#4']},
  G7:{frets:'3 · 2 · 0 · 0 · 0 · 1',notes:['G3','B3','D4','F4']}
};

const $ = id => document.getElementById(id);
let currentPreset='guitar', a4=440, audioCtx=null, analyser=null, mediaStream=null, sourceNode=null, rafId=null;
let listening=false, activeStringIndex=-1, smoothedFreq=null, lastPitchAt=0, sensitivity=0.012, stability=.80, wakeLock=null;
let toneOscillators=[], toneGain=null, toneLabel=null, deferredPrompt=null;
let bpm=120, signature=4, metroRunning=false, metroTimer=null, metroBeat=0, metroScheduleBeat=0, metroNextTime=0, tapTimes=[];
let selectedChord='C', toastTimer=null;

const noteName=$('noteName'), octave=$('octave'), frequencyEl=$('frequency'), statusPill=$('statusPill'), centsReadout=$('centsReadout'), levelFill=$('levelFill'), signalCopy=$('signalCopy');

function ensureAudio(){
  if(!audioCtx) audioCtx=new (window.AudioContext||window.webkitAudioContext)();
  if(audioCtx.state==='suspended') audioCtx.resume().catch(()=>{});
  return audioCtx;
}
function buildTicks(){
  const g=$('ticks'); g.innerHTML='';
  for(let i=-50;i<=50;i+=5){
    const a=(i/50)*75, rad=(a-90)*Math.PI/180, r1=i%10===0?142:146, r2=154;
    const l=document.createElementNS('http://www.w3.org/2000/svg','line');
    l.setAttribute('x1',180+r1*Math.cos(rad)); l.setAttribute('y1',187+r1*Math.sin(rad)); l.setAttribute('x2',180+r2*Math.cos(rad)); l.setAttribute('y2',187+r2*Math.sin(rad));
    l.setAttribute('class',i===0?'tick-center':(i%10===0?'tick-major':'tick-minor')); g.appendChild(l);
  }
}
function renderPresets(){
  const wrap=$('presetTabs'); wrap.innerHTML='';
  Object.entries(presets).forEach(([key,p])=>{
    const b=document.createElement('button'); b.className='preset-tab'+(key===currentPreset?' active':''); b.type='button';
    b.innerHTML=`<span>${p.icon}</span><small>${p.label}</small>`;
    b.addEventListener('click',()=>{currentPreset=key;activeStringIndex=-1;renderPresets();renderStrings();toast(`${p.label} seleccionado`);}); wrap.appendChild(b);
  });
}
function renderStrings(){
  const p=presets[currentPreset]; $('presetTitle').textContent=p.title; $('presetSubtitle').textContent=p.sub;
  const grid=$('stringsGrid'); grid.innerHTML='';
  if(!p.notes.length){grid.style.gridTemplateColumns='1fr';const d=document.createElement('div');d.className='string-card';d.innerHTML='<strong>Automático</strong><small>♬</small>';grid.appendChild(d);return;}
  grid.style.gridTemplateColumns=`repeat(${Math.min(p.notes.length,6)},1fr)`;
  p.notes.forEach((n,i)=>{
    const c=document.createElement('button'); c.type='button'; c.className='string-card'+(i===activeStringIndex?' active':''); c.dataset.note=n;
    c.innerHTML=`<strong>${n}</strong><small>${p.notes.length-i}</small>`;
    c.addEventListener('click',()=>toggleReference(noteToFrequency(n),n)); grid.appendChild(c);
  });
}
function noteToMidi(n){
  const m=n.match(/^([A-G])(#?)(-?\d)$/); if(!m) return 69; const map={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
  return (parseInt(m[3],10)+1)*12+map[m[1]]+(m[2]?1:0);
}
function noteToFrequency(n){return a4*Math.pow(2,(noteToMidi(n)-69)/12)}
function freqToInfo(freq){const mf=69+12*Math.log2(freq/a4),m=Math.round(mf);return{midi:m,name:NOTE_NAMES[(m%12+12)%12],oct:Math.floor(m/12)-1,cents:(mf-m)*100,target:a4*Math.pow(2,(m-69)/12)}}
function nearestPreset(freq){const notes=presets[currentPreset].notes;if(!notes.length)return -1;let best=-1,dist=Infinity;notes.forEach((n,i)=>{const d=Math.abs(1200*Math.log2(freq/noteToFrequency(n)));if(d<dist){dist=d;best=i}});return best}
function setMeter(cents){$('needleGroup').style.transform=`rotate(${Math.max(-50,Math.min(50,cents))*1.5}deg)`}
function resetTunerUI(){noteName.textContent='—';octave.textContent='';frequencyEl.textContent='0.0 Hz';centsReadout.textContent='0 cents';statusPill.className='status-pill waiting';statusPill.textContent=listening?'TOCA UNA NOTA':'ACTIVA EL MICRO';setMeter(0);levelFill.style.width='0%';signalCopy.textContent=listening?'Toca una nota':'Micrófono apagado'}
function updateUI(freq,level){
  levelFill.style.width=`${Math.min(100,level*420)}%`;
  if(!freq||level<sensitivity){signalCopy.textContent='Toca una nota';return}
  signalCopy.textContent='Escuchando';
  let info=freqToInfo(freq), cents=info.cents, idx=-1;
  const presetNotes=presets[currentPreset].notes;
  if(presetNotes.length){
    idx=nearestPreset(freq);
    const target=presetNotes[idx], targetFreq=noteToFrequency(target), m=target.match(/^([A-G]#?)(-?\d)$/);
    cents=1200*Math.log2(freq/targetFreq);
    info={...info,name:m?m[1]:info.name,oct:m?Number(m[2]):info.oct,cents};
  }
  const abs=Math.abs(cents);
  noteName.textContent=info.name; octave.textContent=info.oct; frequencyEl.textContent=`${freq.toFixed(1)} Hz`; centsReadout.textContent=`${cents>0?'+':''}${cents.toFixed(1)} cents`; setMeter(cents);
  statusPill.className='status-pill '+(abs<=5?'tuned':cents<0?'low':'high'); statusPill.textContent=abs<=5?'AFINADO':cents<0?'BAJO':'ALTO';
  if(idx!==activeStringIndex){activeStringIndex=idx;renderStrings()}
}

function yin(buffer,sampleRate){
  const n=buffer.length,half=n>>1,minTau=Math.max(2,Math.floor(sampleRate/2000)),maxTau=Math.min(half-2,Math.ceil(sampleRate/35));
  const yinBuf=new Float32Array(maxTau+2); let running=0;
  for(let tau=1;tau<=maxTau;tau++){
    let sum=0; const limit=Math.min(half,n-tau);
    for(let i=0;i<limit;i++){const d=buffer[i]-buffer[i+tau];sum+=d*d}
    yinBuf[tau]=sum; running+=sum; yinBuf[tau]=running?yinBuf[tau]*tau/running:1;
  }
  const threshold=.14; let tau=minTau;
  while(tau<=maxTau){if(yinBuf[tau]<threshold){while(tau+1<=maxTau&&yinBuf[tau+1]<yinBuf[tau])tau++;break}tau++}
  if(tau>maxTau)return null;
  const s0=yinBuf[tau-1]??yinBuf[tau],s1=yinBuf[tau],s2=yinBuf[tau+1]??yinBuf[tau],den=2*(2*s1-s2-s0);
  const better=tau+(den?(s2-s0)/den:0),freq=sampleRate/better; return Number.isFinite(freq)&&freq>=35&&freq<=2000?freq:null;
}
async function startMic(){
  if(listening)return;
  if(metroRunning)stopMetronome();
  if(toneOscillators.length)stopTone();
  if(!navigator.mediaDevices?.getUserMedia){showModal('Micrófono no compatible','Este navegador no ofrece acceso al micrófono. Abre ISMAEL M en Safari/Chrome actualizado y usa una dirección HTTPS.');return}
  try{
    mediaStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:1}});
    const ctx=ensureAudio(); sourceNode=ctx.createMediaStreamSource(mediaStream); analyser=ctx.createAnalyser(); analyser.fftSize=4096; analyser.smoothingTimeConstant=0; sourceNode.connect(analyser);
    listening=true; smoothedFreq=null; $('permissionCard').classList.add('active'); $('micButton').classList.add('listening'); $('micButton').setAttribute('aria-pressed','true'); signalCopy.textContent='Toca una nota'; statusPill.textContent='TOCA UNA NOTA';
    const data=new Float32Array(analyser.fftSize);
    const loop=(ts)=>{
      if(!listening||!analyser)return; analyser.getFloatTimeDomainData(data); let rms=0; for(let i=0;i<data.length;i++)rms+=data[i]*data[i]; rms=Math.sqrt(rms/data.length);
      let detected=null; if(ts-lastPitchAt>70&&rms>=sensitivity){lastPitchAt=ts;detected=yin(data,ctx.sampleRate);if(detected){smoothedFreq=smoothedFreq?smoothedFreq*stability+detected*(1-stability):detected}}
      updateUI(smoothedFreq,rms); rafId=requestAnimationFrame(loop);
    }; rafId=requestAnimationFrame(loop);
    if('wakeLock'in navigator){try{wakeLock=await navigator.wakeLock.request('screen')}catch{}}
    toast('Micrófono activado');
  }catch(err){
    const blocked=err?.name==='NotAllowedError'||err?.name==='SecurityError';
    showModal(blocked?'Permiso de micrófono bloqueado':'No se pudo activar el micrófono',blocked?'Permite el micrófono para este sitio desde los ajustes del navegador y vuelve a intentarlo. ISMAEL M necesita HTTPS para escuchar el instrumento.':'Cierra otras apps que estén usando el micrófono y vuelve a intentarlo.');
  }
}
function stopMic(){
  listening=false;if(rafId)cancelAnimationFrame(rafId);rafId=null; if(sourceNode){try{sourceNode.disconnect()}catch{}} sourceNode=null; analyser=null;
  if(mediaStream){mediaStream.getTracks().forEach(t=>t.stop());mediaStream=null} if(wakeLock){wakeLock.release().catch(()=>{});wakeLock=null}
  $('micButton').classList.remove('listening');$('micButton').setAttribute('aria-pressed','false');$('permissionCard').classList.remove('active');activeStringIndex=-1;renderStrings();resetTunerUI();toast('Micrófono detenido');
}
function toggleMic(){listening?stopMic():startMic()}

