'use strict';
(() => {
const {rooms,exhibits,quiz}=window.MemoriaData;
const core=window.MemoriaCore;
const $=id=>document.getElementById(id);
const key='memoria-2026-v1';
let storageOK=true, raw;
try{raw=JSON.parse(localStorage.getItem(key)||'null')}catch{raw=null;storageOK=false}
let state=core.sanitizeState(raw,exhibits);
const modal=$('modal'), content=$('modal-content');
let tourIndex=0, quizIndex=0, answers=[], modalOrigin=null;
const roomOf=e=>rooms.find(r=>r.id===e.room);
const systemMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
const reducedMotion=()=>state.settings.motion||systemMotion.matches;
const archiveSignal=$('archive-signal');
function save(){try{localStorage.setItem(key,JSON.stringify(state));storageOK=true;return true}catch{storageOK=false;return false}}
function announce(text){$('announce').textContent=text}
function applySettings(){
  const root=document.documentElement;
  root.classList.toggle('large-text',state.settings.large);
  root.classList.toggle('high-contrast',state.settings.contrast);
  root.classList.toggle('no-motion',state.settings.motion);
  const signalPath=reducedMotion()?'assets/signal.webp':'assets/signal-loop.webp';
  if(archiveSignal.getAttribute('src')!==signalPath)archiveSignal.src=signalPath;
}
systemMotion.addEventListener('change',applySettings);
function illustration(path){return `<img class="room-image" src="assets/${path}.webp" alt="" loading="lazy" decoding="async">`}
function roomImage(id){return illustration(id)}
function art(e){return `<div class="exhibit-art" style="--art:${roomOf(e).color}" aria-hidden="true">${illustration(`events/${e.id}`)}</div>`}
function tag(e){return `<span class="tag ${e.era==='future'?'future':''}">${e.era==='future'?'Fiction · projection':'Fait documenté'}</span>`}
function renderRooms(){const wrap=$('rooms');wrap.innerHTML=rooms.map(r=>`<button class="room" data-room="${r.id}">${roomImage(r.id)}<span class="symbol" aria-hidden="true">${r.symbol}</span><span class="arrow" aria-hidden="true">↗</span><span class="room-copy"><strong>${r.name}</strong><small>${r.desc} · ${exhibits.filter(e=>e.room===r.id).length} archives</small></span></button>`).join('');$('category').insertAdjacentHTML('beforeend',rooms.map(r=>`<option value="${r.id}">${r.name}</option>`).join(''));wrap.addEventListener('click',ev=>{const b=ev.target.closest('[data-room]');if(!b)return;clearFilters();$('category').value=b.dataset.room;renderExhibits();location.hash='chronologie';$('category').focus({preventScroll:true})})}
function clearFilters(){$('search').value='';$('category').value='all';$('era').value='all';$('year').value='2046'}
function readFilters(){
  return {query:$('search').value,room:$('category').value,era:$('era').value,year:$('year').value};
}
function filteredArchives(filters){
  return core.filterExhibits(exhibits,filters,rooms);
}
function auditSnapshot(filters=readFilters()){
  const {query,room,era,year}=filters;
  const context=[];
  if(room&&room!=='all')context.push(rooms.find(item=>item.id===room)?.name??room);
  if(era==='real')context.push('Faits documentés');
  if(era==='future')context.push('Futurs imaginaires');
  if(year&&Number(year)<2046)context.push('Jusqu’en '+year);
  if(query?.trim())context.push('Recherche « '+query.trim().slice(0,200)+' »');
  const rows=filteredArchives(filters).map(({id,title,year,room,era})=>({id,title,year,room,era}));
  return {rows,context:context.join(' · ')||'Catalogue complet de MÉMORIA'};
}
function renderExhibits(){const list=filteredArchives(readFilters());$('year-output').value=$('year').value;$('result-count').textContent=`${list.length} archive${list.length===1?'':'s'} sur ${exhibits.length}`;$('exhibits').innerHTML=list.length?list.map(e=>`<article class="exhibit">${art(e)}<div class="exhibit-body"><div class="metadata">${tag(e)}<strong>${e.year}</strong></div><h3>${e.title}</h3><p>${e.summary}</p><button class="outline" data-exhibit="${e.id}" aria-label="Découvrir : ${e.title}">${state.saved.includes(e.id)?'✓ Fragment conservé':'Découvrir l’archive'} <span aria-hidden="true">↗</span></button></div></article>`).join(''):'<p class="empty">Aucune archive ne correspond à ces filtres. Modifiez la recherche ou réinitialisez les filtres.</p>'}
function updateProgress(){const n=state.saved.length,p=core.progress(state.saved,exhibits.length);$('progress').max=exhibits.length;$('progress').value=n;$('progress-label').textContent=`${n} / ${exhibits.length} fragments`;$('progress-percent').textContent=`${p} %`;$('mission-message').textContent=n===exhibits.length?'Mission accomplie ! Toutes les archives ont été préservées.':n?'La mémoire du futur se reconstitue. Continuez votre exploration.':'Votre carnet est encore vide. Explorez une première archive.';$('memory-grid').innerHTML=exhibits.map(e=>`<span class="fragment ${state.saved.includes(e.id)?'saved':''}">${state.saved.includes(e.id)?'◈':'·'}</span>`).join('');if(!storageOK)$('mission-message').textContent+=' Le stockage local est indisponible : la progression ne survivra pas à la fermeture de cette page.'}
function open(html){if(!modal.open)modalOrigin=document.activeElement;content.innerHTML=html;if(!modal.open)modal.showModal();$('close-modal').focus()}
function showExhibit(e, guided=false){const source=e.source?`<h3>Source historique</h3><p><a href="${e.source}" target="_blank" rel="noopener noreferrer">${e.sourceName} ↗</a></p>`:'<p><strong>Note éditoriale :</strong> cette archive est un scénario original de fiction. Elle ne décrit pas un événement réel ou garanti.</p>';open(`${guided?`<p class="eyebrow">VISITE GUIDÉE / ${tourIndex+1} SUR ${exhibits.length}</p>`:''}${art(e)}<div class="metadata">${tag(e)}<strong>${e.year} · ${roomOf(e).name}</strong></div><h2 id="modal-title">${e.title}</h2><p>${e.detail}</p><h3>Pourquoi cela compte</h3><p>${e.impact}</p><h3>Que faire dès 2026 ?</h3><p>${e.action}</p>${source}<div class="actions"><button class="primary" data-save="${e.id}" ${state.saved.includes(e.id)?'disabled':''}>${state.saved.includes(e.id)?'✓ Fragment conservé':'Conserver ce fragment'}</button>${guided?`<button class="outline" data-tour="prev" ${tourIndex===0?'disabled':''}>← Précédent</button><button class="outline" data-tour="next">${tourIndex===exhibits.length-1?'Terminer la visite':'Suivant →'}</button>`:''}</div><p id="save-feedback" role="status" class="small"></p>`)}
function showCarnet(){open(`<p class="eyebrow">VOTRE COLLECTION</p><h2 id="modal-title">Carnet de mémoire</h2><p>${state.saved.length} / ${exhibits.length} fragments conservés.</p>${state.saved.length?`<ul>${exhibits.filter(e=>state.saved.includes(e.id)).map(e=>`<li><button class="outline" data-carnet="${e.id}">${e.year} · ${e.title}</button></li>`).join('')}</ul>`:'<p>Votre carnet est vide. Ouvrez une archive puis choisissez de conserver son fragment.</p>'}`)}
function showSettings(){open(`<h2 id="modal-title">Accessibilité</h2><p>Adaptez votre expérience de visite.</p><label><input type="checkbox" data-setting="large" ${state.settings.large?'checked':''}> Agrandir les textes</label><label><input type="checkbox" data-setting="contrast" ${state.settings.contrast?'checked':''}> Renforcer les contrastes</label><label><input type="checkbox" data-setting="motion" ${state.settings.motion?'checked':''}> Réduire les animations et défilements</label><p>Le musée est utilisable au clavier. Échap ferme cette fenêtre. Les préférences de mouvement du système sont également respectées.</p>`)}
function renderQuiz(){const box=$('quiz-box');if(quizIndex>=quiz.length){const n=core.score(quiz,answers);box.innerHTML=`<p class="eyebrow">VISITE TERMINÉE</p><h3>Votre score : ${n} / ${quiz.length}</h3><p>${n===quiz.length?'Parfait ! Vous distinguez les faits historiques des projections.':'Les archives restent disponibles pour approfondir les réponses.'}</p><div class="actions"><button class="primary" data-quiz="restart">Rejouer</button><a class="outline" href="#chronologie">Revoir les archives</a></div>`;return}const q=quiz[quizIndex],selected=answers[quizIndex],done=selected!==undefined;box.innerHTML=`<p class="eyebrow">QUESTION ${quizIndex+1} / ${quiz.length}</p><h3>${q.q}</h3><div class="answers">${q.options.map((o,i)=>`<button class="outline ${done&&i===q.answer?'correct':done&&i===selected?'wrong':''}" data-answer="${i}" ${done?'disabled':''}>${String.fromCharCode(65+i)}. ${o}${done&&i===q.answer?' — bonne réponse':done&&i===selected?' — réponse incorrecte':''}</button>`).join('')}</div>${done?`<p class="feedback" role="status">${selected===q.answer?'Bonne réponse !':'Pas tout à fait.'} ${q.why}</p><button class="primary" data-quiz="next">${quizIndex===quiz.length-1?'Voir le score':'Question suivante'}</button>`:''}`}
window.MemoriaUI={openExhibit(id){const e=exhibits.find(e=>e.id===id);if(e)showExhibit(e)},openCarnet:showCarnet,isModalOpen:()=>modal.open||$('dd-dialog').open,reducedMotion,auditSnapshot};
$('stat-count').textContent=exhibits.length;renderRooms();renderExhibits();updateProgress();applySettings();renderQuiz();$('pledge').value=state.pledge;
for(const id of ['search','category','era','year'])$(id).addEventListener('input',renderExhibits);
$('clear').addEventListener('click',()=>{clearFilters();renderExhibits()});
$('exhibits').addEventListener('click',ev=>{const b=ev.target.closest('[data-exhibit]');if(b)showExhibit(exhibits.find(e=>e.id===b.dataset.exhibit))});
$('start-tour').addEventListener('click',()=>{tourIndex=0;showExhibit(exhibits[tourIndex],true)});
$('open-carnet').addEventListener('click',showCarnet);$('settings').addEventListener('click',showSettings);
$('close-modal').addEventListener('click',()=>modal.close());modal.addEventListener('close',()=>{if(modalOrigin?.isConnected)modalOrigin.focus();else $('chronologie').scrollIntoView();modalOrigin=null});
content.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;if(b.dataset.save){if(!state.saved.includes(b.dataset.save))state.saved.push(b.dataset.save);const ok=save();updateProgress();const id=b.dataset.save;renderExhibits();if(modalOrigin?.dataset.exhibit===id)modalOrigin=$('exhibits').querySelector(`[data-exhibit="${id}"]`);b.textContent='✓ Fragment conservé';b.disabled=true;$('save-feedback').textContent=ok?'Fragment ajouté à votre carnet.':'Fragment ajouté pour cette session seulement.';announce('Fragment conservé');$('close-modal').focus()}else if(b.dataset.tour){if(b.dataset.tour==='prev')tourIndex=Math.max(0,tourIndex-1);else if(tourIndex===exhibits.length-1){open('<h2 id="modal-title">Fin du voyage</h2><p>Vous avez parcouru toutes les archives. À vous maintenant de transmettre ces connaissances.</p><div class="actions"><a class="primary" href="#quiz" data-finish>Passer au quiz</a></div>');return}else tourIndex++;showExhibit(exhibits[tourIndex],true)}else if(b.dataset.carnet)showExhibit(exhibits.find(e=>e.id===b.dataset.carnet))});
content.addEventListener('click',ev=>{if(ev.target.closest('[data-finish]')){modalOrigin=null;modal.close();requestAnimationFrame(()=>$('quiz').scrollIntoView())}});
content.addEventListener('change',ev=>{const s=ev.target.dataset.setting;if(s&&Object.hasOwn(state.settings,s)){state.settings[s]=ev.target.checked;save();applySettings()}});
$('reset-progress').addEventListener('click',()=>{if(confirm('Effacer tous les fragments conservés ?')){state.saved=[];save();updateProgress();renderExhibits();announce('Progression effacée')}});
$('quiz-box').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;if(b.dataset.answer!==undefined&&answers[quizIndex]===undefined){answers[quizIndex]=Number(b.dataset.answer);renderQuiz();$('quiz-box').querySelector('[data-quiz="next"]').focus()}else if(b.dataset.quiz==='next'){quizIndex++;renderQuiz();$('quiz-box').querySelector('button')?.focus()}else if(b.dataset.quiz==='restart'){quizIndex=0;answers=[];renderQuiz();$('quiz-box').querySelector('button')?.focus()}});
$('save-pledge').addEventListener('click',()=>{state.pledge=$('pledge').value.trim().slice(0,500);$('pledge-status').textContent=save()?'Idée conservée sur cet appareil.':'Stockage indisponible : idée conservée pour cette session.'});
$('delete-pledge').addEventListener('click',()=>{state.pledge='';$('pledge').value='';$('pledge-status').textContent=save()?'Idée effacée.':'Idée effacée pour cette session.'});
})();
