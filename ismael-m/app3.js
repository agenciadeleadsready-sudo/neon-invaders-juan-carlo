function switchView(view){
  document.querySelectorAll('.app-view').forEach(v=>v.classList.toggle('active',v.dataset.view===view));document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.tab===view));window.scrollTo({top:0,behavior:'smooth'});
  if(view!=='metro'&&metroRunning)stopMetronome(); if(view!=='tools'&&toneLabel?.startsWith('tool:'))stopTone(); if(view!=='chords'&&toneLabel?.startsWith('chord:'))stopTone();
}

function setBpm(v){bpm=Math.max(30,Math.min(240,Math.round(v)));$('bpmValue').textContent=bpm;$('bpmSlider').value=bpm}
function renderBeatDots(){const w=$('beatDots');w.innerHTML='';for(let i=0;i<signature;i++){const d=document.createElement('span');d.className='beat-dot'+(metroRunning&&i===metroBeat?' active':'');w.appendChild(d)}}
function clickSound(time,accent){const ctx=ensureAudio(),o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=accent?1200:850;o.type='square';g.gain.setValueAtTime(.0001,time);g.gain.exponentialRampToValueAtTime(accent?.16:.095,time+.003);g.gain.exponentialRampToValueAtTime(.0001,time+.045);o.connect(g).connect(ctx.destination);o.start(time);o.stop(time+.055)}
function metroScheduler(){if(!metroRunning)return;const ctx=ensureAudio();while(metroNextTime<ctx.currentTime+.12){const beatAt=metroScheduleBeat;clickSound(metroNextTime,beatAt===0);setTimeout(()=>{if(metroRunning){metroBeat=beatAt;renderBeatDots()}},Math.max(0,(metroNextTime-ctx.currentTime)*1000));metroScheduleBeat=(metroScheduleBeat+1)%signature;metroNextTime+=60/bpm}metroTimer=setTimeout(metroScheduler,25)}
function startMetronome(){if(metroRunning)return;stopTone();if(listening)stopMic();const ctx=ensureAudio();metroRunning=true;metroBeat=0;metroScheduleBeat=0;metroNextTime=ctx.currentTime+.08;$('metroStart').textContent='■ Detener';renderBeatDots();metroScheduler();toast('Metrónomo iniciado')}
function stopMetronome(){metroRunning=false;clearTimeout(metroTimer);metroTimer=null;$('metroStart').textContent='▶ Iniciar';metroBeat=0;metroScheduleBeat=0;renderBeatDots()}
function toggleMetronome(){metroRunning?stopMetronome():startMetronome()}
function tapTempo(){const now=performance.now();tapTimes=tapTimes.filter(t=>now-t<2500);tapTimes.push(now);if(tapTimes.length>=2){const diffs=[];for(let i=1;i<tapTimes.length;i++)diffs.push(tapTimes[i]-tapTimes[i-1]);const avg=diffs.reduce((a,b)=>a+b,0)/diffs.length;setBpm(60000/avg)}toast(tapTimes.length===1?'Sigue pulsando…':`${bpm} BPM`)}

function populateToneTools(){NOTE_NAMES.forEach(n=>{const o=document.createElement('option');o.value=n;o.textContent=n;$('toneNote').appendChild(o)});for(let i=1;i<=6;i++){const o=document.createElement('option');o.value=i;o.textContent=i;$('toneOctave').appendChild(o)}$('toneNote').value='A';$('toneOctave').value='4';updateToneDisplay()}
function currentToneNote(){return `${$('toneNote').value}${$('toneOctave').value}`}
function updateToneDisplay(){if(!$('toneNote'))return;const n=currentToneNote();$('toneNoteLabel').textContent=n;$('toneFreqLabel').textContent=`${noteToFrequency(n).toFixed(1)} Hz`;if(toneLabel?.startsWith('tool:')){stopTone();playToolTone()}}
function playToolTone(){const n=currentToneNote();if(toneLabel===`tool:${n}`){stopTone();return}const volume=+$('toneVolume').value/100;playFrequencies([noteToFrequency(n)],`tool:${n}`,volume);$('tonePlay').textContent='■ Detener tono'}

function renderChords(){const g=$('chordGrid');g.innerHTML='';Object.keys(CHORDS).forEach(name=>{const b=document.createElement('button');b.type='button';b.className='chord-btn'+(name===selectedChord?' active':'');b.textContent=name;b.onclick=()=>{selectedChord=name;renderChords();renderChordDetail()};g.appendChild(b)});renderChordDetail()}
function renderChordDetail(){const c=CHORDS[selectedChord];$('chordName').textContent=selectedChord;$('chordFingering').textContent=c.frets;$('chordNotes').textContent=`Notas: ${c.notes.map(n=>n.replace(/\d/g,'')).join(' · ')}`;if(!toneLabel?.startsWith('chord:'))$('playChord').textContent='▶ Escuchar acorde'}
function playChord(){const c=CHORDS[selectedChord],label=`chord:${selectedChord}`;if(toneLabel===label){stopTone();return}playFrequencies(c.notes.map(noteToFrequency),label,.038);$('playChord').textContent='■ Detener acorde'}

async function installApp(){
  if(window.matchMedia('(display-mode: standalone)').matches||navigator.standalone){toast('ISMAEL M ya está instalada');return}
  if(deferredPrompt){deferredPrompt.prompt();const choice=await deferredPrompt.userChoice;deferredPrompt=null;if(choice.outcome==='accepted')toast('Instalación iniciada');return}
  const isiOS=/iphone|ipad|ipod/i.test(navigator.userAgent);const isSafari=/safari/i.test(navigator.userAgent)&&!/chrome|crios|android/i.test(navigator.userAgent);
  if(isiOS||isSafari)showModal('Instalar ISMAEL M','En Safari pulsa <strong>Compartir</strong> y después <strong>Añadir a pantalla de inicio</strong>. Así se abrirá como una app independiente.');
  else showModal('Instalar ISMAEL M','Abre el menú del navegador y elige <strong>Instalar app</strong> o <strong>Añadir a pantalla de inicio</strong>.');
}

function bindEvents(){
  $('activateMic').onclick=startMic;$('micButton').onclick=toggleMic;$('a4Minus').onclick=()=>setA4(a4-1);$('a4Plus').onclick=()=>setA4(a4+1);$('referenceBtn').onclick=()=>toggleReference(a4,'A4');
  $('privacyBtn').onclick=showPrivacy;$('settingsBtn').onclick=showSettings;$('menuBtn').onclick=showMenu;$('closeModal').onclick=closeModal;$('modal').addEventListener('click',e=>{if(e.target===$('modal'))closeModal()});
  document.querySelectorAll('.nav-item').forEach(btn=>btn.onclick=()=>switchView(btn.dataset.tab));$('installBtn').onclick=installApp;
  $('bpmMinus').onclick=()=>setBpm(bpm-5);$('bpmPlus').onclick=()=>setBpm(bpm+5);$('bpmSlider').oninput=e=>setBpm(e.target.value);$('metroStart').onclick=toggleMetronome;$('tapTempo').onclick=tapTempo;
  $('signatureButtons').querySelectorAll('button').forEach(b=>b.onclick=()=>{signature=+b.dataset.signature;$('signatureButtons').querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));metroBeat=0;renderBeatDots()});
  $('toneNote').onchange=updateToneDisplay;$('toneOctave').onchange=updateToneDisplay;$('toneVolume').oninput=e=>{$('toneVolumeLabel').textContent=`${e.target.value}%`;if(toneGain&&toneLabel?.startsWith('tool:'))toneGain.gain.setTargetAtTime(+e.target.value/100,ensureAudio().currentTime,.02)};$('tonePlay').onclick=playToolTone;
  $('playChord').onclick=playChord;
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e;toast('ISMAEL M se puede instalar')});window.addEventListener('appinstalled',()=>{$('installBtn').classList.add('installed');toast('ISMAEL M instalada')});
  document.addEventListener('visibilitychange',async()=>{if(document.visibilityState==='visible'&&listening&&'wakeLock'in navigator&&!wakeLock){try{wakeLock=await navigator.wakeLock.request('screen')}catch{}}});
  window.addEventListener('pagehide',()=>{if(listening)stopMic();stopMetronome();stopTone()});
}

function init(){buildTicks();renderPresets();renderStrings();populateToneTools();renderChords();renderBeatDots();setA4(440);resetTunerUI();bindEvents();if(window.matchMedia('(display-mode: standalone)').matches||navigator.standalone)$('installBtn').classList.add('installed');}
init();
