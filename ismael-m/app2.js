function stopTone(){toneOscillators.forEach(o=>{try{o.stop()}catch{}});toneOscillators=[];if(toneGain){try{toneGain.disconnect()}catch{}}toneGain=null;toneLabel=null;$('referenceBtn')?.classList.remove('playing');$('referenceBtn')?.setAttribute('aria-pressed','false');$('referenceText').textContent=`Reproduce A4 (${a4} Hz)`;$('tonePlay').textContent='▶ Reproducir tono';$('playChord').textContent='▶ Escuchar acorde'}
function playFrequencies(freqs,label,volume=.08,duration=null){
  stopTone();const ctx=ensureAudio();toneGain=ctx.createGain();toneGain.gain.setValueAtTime(Math.max(.005,Math.min(.22,volume)),ctx.currentTime);toneGain.connect(ctx.destination);
  freqs.forEach((f,i)=>{const o=ctx.createOscillator();o.type=i===0?'sine':'triangle';o.frequency.value=f;o.connect(toneGain);o.start();toneOscillators.push(o)});toneLabel=label;
  if(duration){setTimeout(()=>{if(toneLabel===label)stopTone()},duration)}
}
function toggleReference(freq,label){
  if(toneLabel===`ref:${label}`){stopTone();return} playFrequencies([freq],`ref:${label}`,.075); $('referenceBtn').classList.add('playing');$('referenceBtn').setAttribute('aria-pressed','true');$('referenceText').textContent=`Sonando ${label} · toca para parar`;
}
function setA4(v){a4=Math.max(430,Math.min(450,Math.round(v)));$('a4Value').textContent=a4;$('a4Label').textContent=a4;if(!toneLabel)$('referenceText').textContent=`Reproduce A4 (${a4} Hz)`;updateToneDisplay();renderStrings()}

function showModal(title,html){$('modalTitle').textContent=title;$('modalBody').innerHTML=html.includes('<')?html:`<p>${html}</p>`;const m=$('modal');if(!m.open)m.showModal()}
function closeModal(){if($('modal').open)$('modal').close()}
function showMenu(){
  showModal('ISMAEL M',`<p>Centro de control del afinador.</p><div class="modal-actions">
    <button data-go="tuner"><strong>〽 Afinador</strong><small>Volver a la afinación en tiempo real</small></button>
    <button data-go="metro"><strong>♩ Metrónomo</strong><small>Tempo, compases y tap tempo</small></button>
    <button data-go="tools"><strong>🛠 Herramientas</strong><small>Generador de tonos y referencias</small></button>
    <button data-go="chords"><strong>▦ Acordes</strong><small>Biblioteca de acordes de guitarra</small></button>
    <button id="menuInstall"><strong>⬇ Instalar ISMAEL M</strong><small>Añadir la app a tu dispositivo</small></button>
  </div>`);
  $('modalBody').querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{closeModal();switchView(b.dataset.go)});$('menuInstall').onclick=()=>{closeModal();installApp()};
}
function showSettings(){
  showModal('Ajustes',`<div class="setting-row"><label>Calibración A4<br><small>${a4} Hz</small></label><input id="setA4Range" type="range" min="430" max="450" value="${a4}"></div>
  <div class="setting-row"><label>Sensibilidad<br><small>Más alta detecta señales suaves</small></label><select id="sensitivitySelect"><option value="0.018">Baja</option><option value="0.012">Normal</option><option value="0.007">Alta</option></select></div>
  <div class="setting-row"><label>Estabilidad<br><small>Suavizado de la lectura</small></label><select id="stabilitySelect"><option value="0.65">Rápida</option><option value="0.80">Normal</option><option value="0.90">Muy estable</option></select></div>
  <div class="modal-actions"><button id="testA4"><strong>🔊 Probar A4</strong><small>Reproduce la referencia actual</small></button><button id="resetSettings"><strong>↺ Restablecer</strong><small>440 Hz · sensibilidad normal · estabilidad normal</small></button></div>`);
  $('setA4Range').oninput=e=>{$('setA4Range').previousElementSibling.querySelector('small').textContent=`${e.target.value} Hz`;setA4(+e.target.value)};
  $('sensitivitySelect').value=String(sensitivity);$('sensitivitySelect').onchange=e=>sensitivity=+e.target.value;
  $('stabilitySelect').value=String(stability);$('stabilitySelect').onchange=e=>stability=+e.target.value;
  $('testA4').onclick=()=>toggleReference(a4,'A4');$('resetSettings').onclick=()=>{sensitivity=.012;stability=.80;setA4(440);closeModal();toast('Ajustes restablecidos')};
}
function showPrivacy(){showModal('Privacidad','El audio del micrófono se procesa localmente en tu dispositivo para estimar la frecuencia. ISMAEL M no graba, no guarda y no envía el audio a ningún servidor.')}
function toast(msg){let t=document.querySelector('.toast');if(!t){t=document.createElement('div');t.className='toast';document.body.appendChild(t)}t.textContent=msg;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),1800)}

