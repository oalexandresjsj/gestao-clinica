/* ===== Perfil, preferências (foto, apelido, tema, cor) ===== */
(function(){
  var COR = {azul:'#4D6080', verde:'#3F7D6A', roxo:'#6B5BA8', grafite:'#4B5563', vinho:'#8E4A63', laranja:'#D9701F'};
  var NOMECOR = {azul:'Azul', verde:'Verde', roxo:'Roxo', grafite:'Grafite', vinho:'Vinho', laranja:'Laranja'};
  var NOMETEMA = {claro:'Claro', escuro:'Escuro', auto:'Automático'};
  var P = {apelido:'', foto:'', tema:'claro', cor:'azul'};
  var uid = '', email = '', semTabela = false, avisou = false, tmr = null;
  var mq = window.matchMedia('(prefers-color-scheme: dark)');
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function ler(){ try { var o = JSON.parse(localStorage.getItem('gcPref')||'null'); if (o && typeof o==='object') return o; } catch(e){} return null; }
  function guardar(){ try { localStorage.setItem('gcPref', JSON.stringify(Object.assign({uid:uid}, P))); } catch(e){} }
  function aplicar(){
    var t = P.tema==='auto' ? (mq.matches ? 'escuro' : 'claro') : P.tema;
    document.documentElement.setAttribute('data-tema', t);
    document.documentElement.setAttribute('data-cor', COR[P.cor] ? P.cor : 'azul');
    var m = document.querySelector('meta[name=theme-color]'); if (!m) { m = document.createElement('meta'); m.name='theme-color'; document.head.appendChild(m); }
    m.content = t==='escuro' ? '#14181F' : '#F7F5F1';
    atualizarBotao();
  }
  mq.addEventListener && mq.addEventListener('change', function(){ if (P.tema==='auto') aplicar(); });
  var c0 = ler(); if (c0) { ['apelido','foto','tema','cor'].forEach(function(k){ if (c0[k]!=null) P[k]=c0[k]; }); }
  aplicar();

  function primeiroNome(){ var n = (window.gcPerfil && window.gcPerfil.nome) || ''; n = String(n).trim().split(/\s+/)[0]; return n || (email ? email.split('@')[0] : 'Usuário'); }
  function nomeExibido(){ return (P.apelido && P.apelido.trim()) || primeiroNome(); }
  function iniciais(){ var n = nomeExibido().trim(); return (n[0]||'?').toUpperCase(); }
  function avatar(cls){ return P.foto ? '<span class="gp-av '+cls+'"><img alt="" src="'+esc(P.foto)+'"></span>' : '<span class="gp-av '+cls+' gp-ini">'+esc(iniciais())+'</span>'; }

  async function carregar(){
    try {
      await window.gcSessao;
      var r = await window.gcSb.auth.getUser(); var u = r.data && r.data.user; if (!u) return;
      uid = u.id; email = u.email || '';
      var c = ler(); if (c && c.uid && c.uid !== uid) { P = {apelido:'', foto:'', tema:'claro', cor:'azul'}; }
      var q = await window.gcSb.from('preferencias').select('apelido,foto,tema,cor').eq('user_id', uid).maybeSingle();
      if (q.error) { semTabela = true; } else if (q.data) { ['apelido','foto','tema','cor'].forEach(function(k){ if (q.data[k]!=null) P[k]=q.data[k]; }); }
      else if (!semTabela && (c && c.uid===uid) && (P.apelido||P.foto||P.tema!=='claro'||P.cor!=='azul')) { salvarJa(); }
      guardar(); aplicar();
    } catch(e){ console.error(e); }
  }
  function salvar(){ guardar(); clearTimeout(tmr); tmr = setTimeout(salvarJa, 500); }
  async function salvarJa(){
    if (!uid) return;
    try {
      var r = await window.gcSb.from('preferencias').upsert({user_id:uid, apelido:P.apelido||null, foto:P.foto||null, tema:P.tema, cor:P.cor, atualizado_em:new Date().toISOString()}, {onConflict:'user_id'});
      if (r && r.error) throw r.error;
    } catch(e){ if (!avisou) { avisou = true; try { mostrarToast('Salvo só neste aparelho. Falta criar a tabela de preferências no Supabase.'); } catch(x){} } }
  }

  /* botão no menu lateral (computador) */
  function atualizarBotao(){
    var b = document.getElementById('gcPerfilBtn'); if (!b) return;
    b.innerHTML = avatar('gp-mini') + '<span class="gp-bn">'+esc(nomeExibido())+'</span>';
  }
  var sb = document.getElementById('sidebar');
  /* botão de perfil removido do menu (pedido do usuário) */

  /* ----- telas ----- */
  var ic = {
    voltar:'<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    seta:'<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
    user:'<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>',
    paleta:'<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 1.6-2-.5-1.200.2-2.500 1.600-2.500H17a4 4 0 0 0 4-4C21 6.500 17 3 12 3z"/><circle cx="7.500" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.500" r="1"/></svg>',
    sair:'<svg viewBox="0 0 24 24"><path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9"/></svg>'
  };
  function fechar(){ var o = document.getElementById('gcPerfil'); if (o) o.remove(); }
  function abrir(){
    if (document.getElementById('gcPerfil')) return;
    var o = document.createElement('div'); o.id='gcPerfil'; document.body.appendChild(o);
    try { history.pushState({gcp:1}, ''); } catch(e){}
    tela('menu');
  }
  function topo(titulo, voltarPara){ return '<div class="gp-top"><button type="button" class="gp-voltar" data-v="'+voltarPara+'" aria-label="Voltar">'+ic.voltar+'</button><b>'+titulo+'</b><span></span></div>'; }
  function tela(v){
    var o = document.getElementById('gcPerfil'); if (!o) return; o.dataset.v = v; var h = '';
    if (v==='menu') {
      h += topo('Perfil','fechar');
      h += '<button type="button" class="gp-card gp-perfil" data-ir="editar" aria-label="Editar meu perfil">'+avatar('gp-g')+'<div class="gp-pt"><div class="gp-nome">'+esc(nomeExibido())+'</div><div class="gp-mail">'+esc(email)+'</div><div class="gp-edit">Editar perfil</div></div><span class="gp-s">'+ic.seta+'</span></button>';
      h += '<div class="gp-sec">Navegar</div><div class="gp-lista">';
      document.querySelectorAll('.sidebar .nav-btn').forEach(function(b, i){
        if (b.classList.contains('gc-perfil-btn')) return;
        var ico = b.querySelector('.nav-icon'); var tx = (b.querySelector('.nav-text')||b).textContent.trim();
        h += '<button type="button" class="gp-linha" data-nav="'+i+'"><span class="gp-i">'+(ico?ico.innerHTML:'')+'</span><span class="gp-t">'+esc(tx)+'</span><span class="gp-s">'+ic.seta+'</span></button>';
      });
      h += '</div><div class="gp-sec">Configurações</div><div class="gp-lista">' +
        '<button type="button" class="gp-linha" data-ir="aparencia"><span class="gp-i">'+ic.paleta+'</span><span class="gp-t">Aparência</span><span class="gp-v">'+NOMETEMA[P.tema]+' · '+NOMECOR[P.cor]+'</span><span class="gp-s">'+ic.seta+'</span></button></div>' +
        '<div class="gp-lista gp-ultima"><button type="button" class="gp-linha gp-sair" data-sair="1"><span class="gp-i">'+ic.sair+'</span><span class="gp-t">Sair</span></button></div>';
    } else if (v==='editar') {
      h += topo('Meu perfil','menu');
      h += '<div class="gp-foto">'+avatar('gp-gg')+'<div class="gp-fb"><label class="gp-btn">Trocar foto<input type="file" id="gpArq" accept="image/*" hidden></label>'+(P.foto?'<button type="button" class="gp-btn gp-sec2" id="gpTirar">Remover foto</button>':'')+'</div></div>';
      h += '<div class="gp-sec">Apelido</div><div class="gp-card"><input id="gpApelido" maxlength="40" placeholder="'+esc(primeiroNome())+'" value="'+esc(P.apelido)+'" autocomplete="off"><div class="gp-dica">É o nome que aparece para você no aplicativo.</div></div>';
      h += '<button type="button" class="gp-salvar" id="gpSalvar">Salvar</button>';
    } else if (v==='recortar') {
      h += topo('Ajustar foto','editar');
      h += '<div class="gp-cropw"><canvas id="gpCv" width="240" height="240"></canvas></div><div class="gp-dica" style="text-align:center">Arraste para posicionar e use o controle para dar zoom.</div>' +
           '<div class="gp-zoom"><span>−</span><input type="range" id="gpZ" min="1" max="4" step="0.01" value="'+CR.z+'"><span>+</span></div>' +
           '<button type="button" class="gp-salvar" id="gpUsar">Usar esta foto</button>';
    } else if (v==='aparencia') {
      h += o.classList.contains('gp-solo') ? '<div class="gp-top"><span></span><b>Aparência</b><button type="button" class="gp-voltar" data-v="fechar" aria-label="Fechar"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' : topo('Aparência','menu');
      h += '<div class="gp-sec">Tema</div><div class="gp-seg">'+['claro','escuro','auto'].map(function(t){ return '<button type="button" data-tema="'+t+'" class="'+(P.tema===t?'on':'')+'">'+NOMETEMA[t]+'</button>'; }).join('')+'</div>';
      h += '<div class="gp-sec">Cor de destaque</div><div class="gp-cores">'+Object.keys(COR).map(function(k){ return '<button type="button" data-cor="'+k+'" class="'+(P.cor===k?'on':'')+'"><i style="background:'+COR[k]+'"></i><span>'+NOMECOR[k]+'</span></button>'; }).join('')+'</div>';
      h += '<div class="gp-dica gp-solta">A cor de destaque muda o dia selecionado, o microfone e o menu. As suas escolhas ficam salvas na sua conta e seguem você em qualquer aparelho.</div>';
    }
    o.innerHTML = '<div class="gp-in">'+h+'</div>'; o.scrollTop = 0;
    if (v==='recortar') iniciarCorte();
  }
  var CR = {img:null, z:1, x:0, y:0}, rascunho = null;
  function carregarImg(file){
    var fr = new FileReader();
    fr.onload = function(){ var im = new Image(); im.onload = function(){ CR = {img:im, z:1, x:0, y:0}; tela('recortar'); };
      im.onerror = function(){ try { mostrarToast('Não consegui ler essa imagem.'); } catch(e){} }; im.src = fr.result; };
    fr.readAsDataURL(file);
  }
  function desenhar(cv, tam){
    var im = CR.img, x = cv.getContext('2d'), f = tam/240;
    var s = (240/Math.min(im.width, im.height)) * CR.z;
    var mx = Math.max(0, (im.width*s - 240)/2), my = Math.max(0, (im.height*s - 240)/2);
    CR.x = Math.max(-mx, Math.min(mx, CR.x)); CR.y = Math.max(-my, Math.min(my, CR.y));
    x.fillStyle = '#000'; x.fillRect(0,0,tam,tam);
    var w = im.width*s*f, h = im.height*s*f;
    x.drawImage(im, tam/2 - w/2 + CR.x*f, tam/2 - h/2 + CR.y*f, w, h);
  }
  function iniciarCorte(){
    var cv = document.getElementById('gpCv'), z = document.getElementById('gpZ'); if (!cv) return;
    desenhar(cv, 240);
    var ptrs = {}, d0 = 0, z0 = 1;
    cv.addEventListener('pointerdown', function(e){ cv.setPointerCapture(e.pointerId); ptrs[e.pointerId] = {x:e.clientX, y:e.clientY}; var k = Object.keys(ptrs); if (k.length===2) { d0 = dist(); z0 = CR.z; } });
    function dist(){ var k = Object.keys(ptrs); var a = ptrs[k[0]], b = ptrs[k[1]]; return Math.hypot(a.x-b.x, a.y-b.y); }
    cv.addEventListener('pointermove', function(e){
      var p = ptrs[e.pointerId]; if (!p) return; var k = Object.keys(ptrs);
      if (k.length===2) { ptrs[e.pointerId] = {x:e.clientX, y:e.clientY}; if (d0) { CR.z = Math.max(1, Math.min(4, z0 * dist()/d0)); z.value = CR.z; } }
      else { CR.x += e.clientX - p.x; CR.y += e.clientY - p.y; ptrs[e.pointerId] = {x:e.clientX, y:e.clientY}; }
      desenhar(cv, 240);
    });
    function solta(e){ delete ptrs[e.pointerId]; d0 = 0; }
    cv.addEventListener('pointerup', solta); cv.addEventListener('pointercancel', solta);
    cv.addEventListener('wheel', function(e){ e.preventDefault(); CR.z = Math.max(1, Math.min(4, CR.z - e.deltaY/500)); z.value = CR.z; desenhar(cv, 240); }, {passive:false});
    z.addEventListener('input', function(){ CR.z = Number(z.value); desenhar(cv, 240); });
  }
  function fotoPronta(){ var c = document.createElement('canvas'); c.width = c.height = 256; desenhar(c, 256); return c.toDataURL('image/jpeg', 0.85); }
  document.addEventListener('click', function(e){
    var o = document.getElementById('gcPerfil'); if (!o || !o.contains(e.target)) return;
    if (o.classList.contains('gp-solo') && e.target === o) { try { history.back(); } catch(x){ fechar(); } return; }
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.v) { if (b.dataset.v==='editar' && o.dataset.v==='recortar') { tela('editar'); var a4 = document.getElementById('gpApelido'); if (a4 && rascunho!=null) a4.value = rascunho; return; } if (b.dataset.v==='fechar') { try { history.back(); } catch(x){ fechar(); } } else tela(b.dataset.v); return; }
    if (b.dataset.ir) { tela(b.dataset.ir); return; }
    if (b.dataset.nav!=null) { var nb = document.querySelectorAll('.sidebar .nav-btn')[Number(b.dataset.nav)]; fechar(); if (nb) nb.click(); return; }
    if (b.dataset.sair) { fechar(); var s = document.getElementById('gcSair'); if (s) s.click(); return; }
    if (b.dataset.tema) { P.tema = b.dataset.tema; aplicar(); salvar(); tela('aparencia'); return; }
    if (b.dataset.cor) { P.cor = b.dataset.cor; aplicar(); salvar(); tela('aparencia'); return; }
    if (b.id==='gpUsar') { P.foto = fotoPronta(); salvar(); atualizarBotao(); tela('editar'); if (rascunho!=null) { var a3 = document.getElementById('gpApelido'); if (a3) a3.value = rascunho; } return; }
    if (b.id==='gpTirar') { P.foto=''; salvar(); atualizarBotao(); tela('editar'); return; }
    if (b.id==='gpSalvar') { var a = document.getElementById('gpApelido'); P.apelido = (a.value||'').trim().slice(0,40); salvar(); atualizarBotao(); try { mostrarToast('Perfil salvo.'); } catch(x){} tela('menu'); return; }
  });
  document.addEventListener('change', function(e){
    if (e.target && e.target.id==='gpArq' && e.target.files && e.target.files[0]) {
      var ap = document.getElementById('gpApelido'); rascunho = ap ? ap.value : null;
      carregarImg(e.target.files[0]); e.target.value = '';
    }
  });
  window.addEventListener('popstate', function(){
    var o = document.getElementById('gcPerfil'); if (!o) return;
    window.__gcPop = true; setTimeout(function(){ window.__gcPop = false; }, 50);
    if (o.classList.contains('gp-solo')) { fechar(); return; }
    if (o.dataset.v==='recortar') { try { history.pushState({gcp:1}, ''); } catch(e){} tela('editar'); } else if (o.dataset.v && o.dataset.v!=='menu') { try { history.pushState({gcp:1}, ''); } catch(e){} tela('menu'); } else fechar();
  });
  window.gcAbrirPerfil = abrir;
  window.gcAbrirAparencia = function(){
    if (document.getElementById('gcPerfil')) return;
    var o = document.createElement('div'); o.id = 'gcPerfil'; o.className = 'gp-solo'; document.body.appendChild(o);
    try { history.pushState({gcp:1}, ''); } catch(e){}
    tela('aparencia');
  };
  document.addEventListener('keydown', function(e){ var o = document.getElementById('gcPerfil'); if (e.key === 'Escape' && o && o.classList.contains('gp-solo')) { try { history.back(); } catch(x){ fechar(); } } });
  carregar();
})();

/* Importar agenda (PDF): arrastar e soltar (ou colar) o arquivo */
(function(){
  function ehPdf(f){ return f && (f.type === 'application/pdf' || /\.pdf$/i.test(f.name||'')); }
  function pegaPdf(lista){ for (var i=0;i<(lista||[]).length;i++){ if (ehPdf(lista[i])) return lista[i]; } return null; }
  function enviar(f){
    var inp = document.getElementById('impArquivo'); if (!inp) return;
    try { var dt = new DataTransfer(); dt.items.add(f); inp.files = dt.files; } catch(e){ return; }
    if (typeof processarArquivoAgenda === 'function') processarArquivoAgenda(inp);
  }
  function zona(){
    var inp = document.getElementById('impArquivo'); if (!inp || document.getElementById('gcDrop')) return;
    var z = document.createElement('label'); z.id = 'gcDrop'; z.className = 'gc-drop'; z.setAttribute('for','impArquivo');
    z.innerHTML = '<b>Arraste o PDF para cá</b><span>ou toque para escolher o arquivo (também dá para colar com Ctrl+V)</span>';
    inp.parentNode.insertBefore(z, inp); inp.style.display = 'none';
    ['dragenter','dragover'].forEach(function(ev){ z.addEventListener(ev, function(e){ e.preventDefault(); z.classList.add('sobre'); }); });
    ['dragleave','drop'].forEach(function(ev){ z.addEventListener(ev, function(){ z.classList.remove('sobre'); }); });
  }
  var orig = window.abrirImportacaoAgenda;
  if (typeof orig === 'function') window.abrirImportacaoAgenda = function(){ var r = orig.apply(this, arguments); zona(); return r; };
  // solta em qualquer lugar da tela: abre a importação (se preciso) e já lê o PDF
  window.addEventListener('dragover', function(e){ if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types||[],'Files')>=0) e.preventDefault(); });
  window.addEventListener('drop', function(e){
    var f = e.dataTransfer && pegaPdf(e.dataTransfer.files); if (!f) return;
    e.preventDefault();
    if (!document.getElementById('impArquivo')) window.abrirImportacaoAgenda();
    setTimeout(function(){ enviar(f); }, 50);
  });
  window.addEventListener('paste', function(e){
    var f = e.clipboardData && pegaPdf(e.clipboardData.files); if (!f) return;
    e.preventDefault();
    if (!document.getElementById('impArquivo')) window.abrirImportacaoAgenda();
    setTimeout(function(){ enviar(f); }, 50);
  });
})();

/* Aviso de versão nova: confere (leve, só o cabeçalho do arquivo) ao voltar para o app e a cada 1 min */
(function(){
  if (!window.fetch || location.protocol === 'file:') return;
  var mostrado = false, ultimo = 0, base = Date.parse(document.lastModified) || 0;
  function assinatura(){
    // o "?_=" muda a cada consulta e obriga o GitHub Pages a responder com o arquivo atual (sem a cópia guardada de até 10 min)
    return fetch(location.pathname + '?_=' + Date.now(), { method: 'HEAD', cache: 'no-store' })
      .then(function(r){ var lm = r.ok && r.headers.get('last-modified'); return lm ? (Date.parse(lm) || 0) : 0; })
      .catch(function(){ return 0; });
  }
  function aviso(){
    if (mostrado || document.getElementById('gcNova')) return; mostrado = true;
    var d = document.createElement('div'); d.id = 'gcNova';
    d.innerHTML = '<span>Nova versão disponível</span><button type="button" data-a="1">Atualizar</button><button type="button" data-f="1" aria-label="Fechar">✕</button>';
    d.addEventListener('click', function(e){
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.a) { fetch(location.pathname, { cache: 'reload' }).catch(function(){}).then(function(){ location.reload(); }); }
      else { d.remove(); setTimeout(function(){ mostrado = false; }, 600000); }
    });
    document.body.appendChild(d);
  }
  function checar(){
    if (mostrado || !base) return;
    var t = Date.now(); if (t - ultimo < 15000) return; ultimo = t;
    assinatura().then(function(s){ if (s && s > base + 1000) aviso(); });
  }
  window.gcChecarVersao = checar;
  checar();
  setInterval(checar, 60000);
  document.addEventListener('visibilitychange', function(){ if (!document.hidden) checar(); });
  window.addEventListener('focus', checar);
})();

/* Boletos: ao pesquisar/filtrar, esconde os cartões de meses e mostra só a lista */
(function(){
  function marcaBol(){
    var i = document.getElementById('searchInput'), s = document.getElementById('statusFilter');
    document.body.classList.toggle('gc-bol-busca', document.body.getAttribute('data-aba')==='Boletos' && !!((i && i.value) || (s && s.value)));
  }
  var rt = window.renderizarTabela;
  if (typeof rt === 'function') window.renderizarTabela = function(){ var r = rt.apply(this, arguments); try { marcaBol(); } catch(e){} return r; };
  document.addEventListener('input', function(e){ if (e.target && e.target.id==='searchInput') marcaBol(); });
  document.addEventListener('change', function(e){ if (e.target && e.target.id==='statusFilter') marcaBol(); });
})();

/* Pacientes: coluna "Boletos" (Atrasado / A vencer / Em dia / —) */
(function(){
  function chave(s){ try { s = semAcento(String(s||'')); } catch(e){ s = String(s||''); } return s.toLowerCase().replace(/\s+/g,' ').trim(); }
  function resumo(){
    var mapa = {};
    (dados['Boletos']||[]).forEach(function(r){
      if (igual(r['Status'],'Cancelado')) return;
      var k = chave(r['Paciente']); if (!k) return;
      var o = mapa[k] || (mapa[k] = {atr:0, abr:0, tot:0});
      o.tot++;
      if (boletoEmAberto(r)) { if (boletoAtrasado(r)) o.atr++; else o.abr++; }
    });
    return mapa;
  }
  function etiqueta(o){
    if (!o) return {c:'nada', t:'—', tit:'Sem boletos'};
    if (o.atr) return {c:'atr', t:'Atrasado'+(o.atr>1?' · '+o.atr:''), tit:o.atr+' boleto(s) em atraso'};
    if (o.abr) return {c:'abr', t:'A vencer', tit:o.abr+' boleto(s) a vencer'};
    return {c:'ok', t:'Em dia', tit:'Sem boletos em aberto'};
  }
  function marcar(){
    if (typeof abaAtual==='undefined' || abaAtual!=='Pacientes') return;
    var corpo = document.getElementById('tableBody'), cab = document.querySelector('#tableHead tr'); if (!corpo || !cab) return;
    if (!cab.querySelector('.gc-fin-th')) {
      var th = document.createElement('th'); th.className = 'gc-fin-th'; th.textContent = 'Boletos';
      cab.insertBefore(th, cab.lastElementChild);
    }
    var m = resumo();
    corpo.querySelectorAll('tr').forEach(function(tr){
      if (tr.dataset.gcFin || tr.cells.length < 3) return;
      tr.dataset.gcFin = '1';
      var nome = tr.cells[0].textContent, e = etiqueta(m[chave(nome)]);
      var mk = function(cls){ var b = document.createElement('button'); b.type='button'; b.className = cls+' gc-fin '+e.c; b.textContent = e.t; b.title = e.tit; b.dataset.nome = nome.trim(); return b; };
      var td = document.createElement('td'); td.className = 'gc-fin-td'; td.appendChild(mk('gc-fin-pc'));
      tr.insertBefore(td, tr.lastElementChild);
      tr.cells[0].appendChild(mk('gc-fin-m'));
    });
  }
  var rt2 = window.renderizarTabela;
  if (typeof rt2 === 'function') window.renderizarTabela = function(){ var r = rt2.apply(this, arguments); try { marcar(); } catch(e){ console.error(e); } return r; };
  document.addEventListener('click', function(e){
    var b = e.target.closest && e.target.closest('.gc-fin'); if (!b || b.classList.contains('nada')) return;
    abrirPagina('Boletos');
    var i = document.getElementById('searchInput'), box = document.querySelector('.search-box');
    if (i) { i.value = b.dataset.nome; if (box) box.classList.add('gc-aberta'); }
    renderizarTabela();
  });
})();

/* ===== Engrenagem de configurações ===== */
(function(){
  var SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
  function abrir(e){ if (e) e.stopPropagation(); if (typeof window.gcAbrirAparencia === 'function') window.gcAbrirAparencia(); }
  function montar(){
    var b = document.querySelector('.sidebar .brand');
    if (b && !document.getElementById('gcEng')) {
      var g = document.createElement('button'); g.type = 'button'; g.id = 'gcEng'; g.title = 'Configurações'; g.setAttribute('aria-label', 'Configurações'); g.innerHTML = SVG;
      g.addEventListener('click', abrir); b.appendChild(g);
    }
    if (!document.getElementById('gcConfig')) {
      var c = document.createElement('button'); c.type = 'button'; c.id = 'gcConfig'; c.title = 'Configurações'; c.setAttribute('aria-label', 'Configurações'); c.innerHTML = SVG.replace(/18/g, '19');
      c.addEventListener('click', abrir); document.body.appendChild(c);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();
})();
/* ícone de sair */
(function(){ var SV = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg>'; function p(){ var b = document.getElementById('gcSair'); if (b && !b.querySelector('svg')) { b.innerHTML = SV + '<span>Sair da conta</span>'; } var g = document.getElementById('gcGavSair'); if (g && !g.querySelector('svg')) { g.innerHTML = SV.replace(/13/g,'18') + '<span>Sair</span>'; } }
  p(); new MutationObserver(p).observe(document.body, {childList:true, subtree:true}); })();
