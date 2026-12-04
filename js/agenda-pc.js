/* Agenda no PC: calendário e lembretes na lateral, navegação ‹ Hoje ›, grade na altura toda */
(function(){
  var mq = window.matchMedia('(max-width: 700px)');
  function pc(){ return !mq.matches; }
  var calMes = '', ultSem = '', destaque = '';
  var MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  function pad(n){ return (n<10?'0':'')+n; }
  function caixa(){
    var sb = document.getElementById('sidebar'); if (!sb) return null;
    var w = document.getElementById('sbRolagem');
    if (!w) {
      var nav = sb.querySelector('.nav'); if (!nav) return null;
      var lab = sb.querySelector('.nav-label');
      w = document.createElement('div'); w.id = 'sbRolagem';
      sb.insertBefore(w, lab || nav);
      if (lab) w.appendChild(lab);
      w.appendChild(nav);
      var cal = document.createElement('div'); cal.id = 'agCalBox'; sb.insertBefore(cal, w);
      var lem = document.createElement('div'); lem.id = 'agLemb'; w.appendChild(lem);
    }
    return { cal: document.getElementById('agCalBox'), lem: document.getElementById('agLemb') };
  }
  var aberto = '';
  function bonito(n){ return String(n||'').toLowerCase().replace(/(^|\s)([a-zà-ú])/g, function(m, e, c){ return e + c.toUpperCase(); }).replace(/\s(De|Da|Do|Dos|Das|E)(?=\s)/g, function(m){ return m.toLowerCase(); }); }
  function diasComAtendimento(){
    var s = {};
    (dados['Agenda']||[]).forEach(function(r){ if (ehDesmarcado(r)) return; var d = converterParaISO(r['Data do atendimento']); if (d) s[d] = (s[d]||0)+1; });
    return s;
  }
  function htmlCal(){
    var hoje = dataHojeISO(), ini = agendaSemanaIni || inicioSemanaDomingoISO(hoje), fim = adicionarDiasISO(ini, 6);
    var a = Number(calMes.slice(0,4)), m = Number(calMes.slice(5,7));
    var primeiro = calMes + '-01', comeco = inicioSemanaDomingoISO(primeiro), usados = diasComAtendimento();
    var h = '<div class="agc-topo"><button type="button" class="agc-nav" title="Mês anterior" onclick="gcAgMes(-1)">‹</button>' +
      '<button type="button" class="agc-mes" title="Voltar para hoje" onclick="gcAgHoje()">' + (MESES[m-1].charAt(0).toUpperCase() + MESES[m-1].slice(1)) + ' de ' + a + '</button>' +
      '<button type="button" class="agc-nav" title="Próximo mês" onclick="gcAgMes(1)">›</button></div>' +
      '<div class="agc-sem">' + ['D','S','T','Q','Q','S','S'].map(function(x){ return '<span>'+x+'</span>'; }).join('') + '</div><div class="agc-grade">';
    for (var i = 0; i < 42; i++) {
      var iso = adicionarDiasISO(comeco, i);
      if (i >= 35 && Number(iso.slice(5,7)) !== m) break;
      var cls = 'agc-dia' + (Number(iso.slice(5,7)) !== m ? ' fora' : '') + (iso === hoje ? ' hoje' : '') + (iso >= ini && iso <= fim ? ' sem' : '') + (iso === ini ? ' sem-i' : '') + (iso === fim ? ' sem-f' : '') + (iso === destaque ? ' sel' : '');
      h += '<button type="button" class="' + cls + '" onclick="gcAgData(\'' + iso + '\')"' + '>' + Number(iso.slice(8)) + '</button>';
    }
    return h + '</div>';
  }
  function htmlLembretes(){
    var hoje = dataHojeISO(), itens = [];
    try { itens = calcularAtencao(hoje, { ref: hoje, coberto: new Set() }).itens || []; } catch(e){}
    var tar = (typeof pendenciasHoje !== 'undefined' && pendenciasHoje.tarefas) || 0;
    var h = '<div class="agl-titulo">Lembretes</div>';
    if (tar) h += '<button type="button" class="agl-item" onclick="abrirPagina(\'Rotina\')"><span class="agl-nome">' + tar + (tar===1?' tarefa do dia':' tarefas do dia') + '</span><span class="agl-seta">›</span></button>';
    itens.slice(0, 15).forEach(function(t, i){
      var partes = String(t.titulo||'').split(' — '), nome = bonito(partes[0]), resto = partes.slice(1).join(' — ');
      var chave = (t.tag||'') + '|' + (t.titulo||''), abre = aberto === chave;
      h += '<div class="agl-bloco' + (abre ? ' aberto' : '') + (t.urgente ? ' urg' : '') + '"><button type="button" class="agl-item" onclick="gcAgLemb(' + i + ')"><span class="agl-nome">' + escaparHTML(nome) + '</span><span class="agl-seta">' + (abre ? '⌃' : '⌄') + '</span></button>';
      if (abre) h += '<div class="agl-det"><span class="agl-tag ' + escaparAtributo(t.tagClass||'') + '">' + escaparHTML(t.tag||'') + '</span>' +
        (resto ? '<div>' + escaparHTML(resto) + '</div>' : '') + (t.descricao ? '<div>' + escaparHTML(t.descricao) + '</div>' : '') +
        (t.telefone ? '<div>📞 ' + escaparHTML(t.telefone) + '</div>' : '') +
        '<button type="button" class="agl-ir" onclick="abrirPagina(\'Rotina\')">Abrir na Rotina ›</button></div>';
      h += '</div>';
    });
    if (itens.length > 15) h += '<button type="button" class="agl-mais" onclick="abrirPagina(\'Rotina\')">+ ' + (itens.length-15) + ' na Rotina</button>';
    if (!tar && !itens.length) h += '<div class="agl-vazio">Nada pendente por hoje.</div>';
    window.gcAgItens = itens;
    return h;
  }
  function ajustaAltura(){
    var p = document.getElementById('agendaPainel'); if (!p || !p.offsetParent) return;
    var panel = p.parentElement;
    if (!pc()) { panel.style.height = ''; return; }
    var top = panel.getBoundingClientRect().top;
    panel.style.height = Math.max(320, window.innerHeight - top - 14) + 'px';
  }
  function pos(){
    if (typeof abaAtual === 'undefined' || abaAtual !== 'Agenda' || !pc()) return;
    var hoje = dataHojeISO(); if (!agendaSemanaIni) agendaSemanaIni = inicioSemanaDomingoISO(hoje);
    if (ultSem !== agendaSemanaIni) { ultSem = agendaSemanaIni; calMes = adicionarDiasISO(agendaSemanaIni, 3).slice(0,7); }
    var p = document.getElementById('agendaPainel');
    if (p) {
      var bar = p.querySelector('.ag-semana');
      if (bar && !bar.dataset.gc) {
        bar.dataset.gc = '1';
        var t = bar.querySelector('.titulo'); if (t) t.remove();
        bar.querySelectorAll('.bol-chip').forEach(function(b){ var o = b.getAttribute('onclick')||''; if (/mudarSemanaAgenda|irParaHojeAgenda|escolherDiaAgenda/.test(o)) b.remove(); });
        var bus = document.createElement('div'); bus.className = 'agbusca';
        bus.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="agBusca" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Buscar paciente na agenda..." onfocus="gcAgBuscar(this.value)" oninput="gcAgBuscar(this.value)" onkeydown="gcAgTecla(event)"><div id="agBuscaRes"></div>';
        var nav = document.createElement('div'); nav.className = 'agnav';
        nav.innerHTML = '<button type="button" title="Semana anterior" onclick="gcAgSemana(-1)">‹</button><button type="button" class="hj" onclick="gcAgHoje()">Hoje</button><button type="button" title="Próxima semana" onclick="gcAgSemana(1)">›</button>';
        bar.insertBefore(bus, bar.firstChild); bar.insertBefore(nav, bar.firstChild);
      }
    }
    var l = caixa(); if (l) { l.cal.innerHTML = '<div id="agCal">' + htmlCal() + '</div>'; l.lem.innerHTML = htmlLembretes(); }
    var ths = document.querySelectorAll('#agendaGrade .ag-grade thead th');
    if (ths.length === 8) {
      var usados = diasComAtendimento();
      for (var i = 1; i < 8; i++) {
        var iso = adicionarDiasISO(agendaSemanaIni, i-1), th = ths[i];
        th.classList.toggle('sel', iso === destaque && iso !== hoje);
        if (!th.querySelector('.q') && usados[iso]) { var q = document.createElement('span'); q.className = 'q'; q.textContent = usados[iso]; th.appendChild(q); }
      }
    }
    ajustaAltura();
  }
  ['renderizarPainelAgenda','renderizarAgendaGrade'].forEach(function(n){
    var o = window[n]; if (typeof o !== 'function') return;
    window[n] = function(){
      var bi = document.getElementById('agBusca'), val = bi ? bi.value : '', foco = bi && document.activeElement === bi;
      var r = o.apply(this, arguments);
      try { pos(); var b2 = document.getElementById('agBusca'); if (b2 && val) { b2.value = val; if (foco) b2.focus(); gcAgBuscar(val); } } catch(e){ console.error(e); }
      return r; };
  });
  var af = window.atualizarFaixaPendencias;
  if (typeof af === 'function') window.atualizarFaixaPendencias = function(){ var r = af.apply(this, arguments); try { pos(); setTimeout(ajustaAltura, 0); } catch(e){} return r; };
  window.addEventListener('resize', function(){ try { ajustaAltura(); } catch(e){} });
  window.gcAgLemb = function(i){ var t = (window.gcAgItens||[])[i]; if (!t) return; var k = (t.tag||'') + '|' + (t.titulo||''); aberto = aberto === k ? '' : k; pos(); };
  function resultadosBusca(q){
    var chaves = semAcento(String(q||'')).toLowerCase().split(/\s+/).filter(Boolean); if (!chaves.length) return [];
    var hoje = dataHojeISO(), l = [], dig = pacDigitosDaBusca(q);
    (dados['Agenda']||[]).forEach(function(r){
      if (ehDesmarcado(r)) return; var d = converterParaISO(r['Data do atendimento']); if (!d) return;
      var n = semAcento(String(r['Paciente']||'')).toLowerCase();
      if (chaves.every(function(c){ return n.indexOf(c) >= 0; }) || (dig && pacSoDigitos(r['Telefone']).indexOf(dig) >= 0)) l.push({ r: r, d: d });
    });
    var fut = l.filter(function(x){ return x.d >= hoje; }).sort(function(a,b){ return a.d < b.d ? -1 : 1; });
    var pas = l.filter(function(x){ return x.d < hoje; }).sort(function(a,b){ return a.d < b.d ? 1 : -1; });
    return fut.concat(pas);
  }
  // Ao clicar na busca vazia: lista os pacientes cadastrados; escolher um mostra os agendamentos dele
  window.gcAgEscolhePac = function(i){
    var p = (window.gcAgSugPac||[])[i], inp = document.getElementById('agBusca'); if (!p || !inp) return;
    inp.value = p.nome; inp.focus(); gcAgBuscar(p.nome);
  };
  window.gcAgBuscar = function(q){
    var box = document.getElementById('agBuscaRes'); if (!box) return;
    if (!String(q||'').trim()) {
      var inp = document.getElementById('agBusca');
      if (!inp || document.activeElement !== inp) { box.style.display = 'none'; box.innerHTML = ''; return; }
      window.gcAgSugPac = pacientesBusca('');
      box.style.display = 'block';
      box.innerHTML = gcAgSugPac.length ? gcAgSugPac.map(function(p, i){
        return '<button type="button" onclick="gcAgEscolhePac(' + i + ')"><b>' + escaparHTML(bonito(p.nome)) + '</b>' + (p.tel ? '<span>' + escaparHTML(p.tel) + '</span>' : '') + '</button>';
      }).join('') : '<div class="agb-vazio">Nenhum paciente encontrado.</div>';
      return;
    }
    var res = resultadosBusca(q);
    box.style.display = 'block';
    box.innerHTML = res.length ? res.map(function(x){
      var hr = String(x.r['Horário']||'').slice(0,5), pr = x.r['Procedimento'] ? ' · ' + formatarProcedimento(x.r['Procedimento']) : '';
      return '<button type="button" onclick="gcAgData(\'' + x.d + '\'); gcAgLimpaBusca()"><b>' + escaparHTML(bonito(x.r['Paciente'])) + '</b><span>' + formatarData(x.d) + ' (' + diaDaSemanaISO(x.d) + ')' + (hr ? ' · ' + hr : '') + escaparHTML(pr) + '</span></button>';
    }).join('') : '<div class="agb-vazio">Nenhum agendamento encontrado.</div>';
  };
  window.gcAgLimpaBusca = function(){ var i = document.getElementById('agBusca'); if (i) i.value = ''; gcAgBuscar(''); };
  window.gcAgTecla = function(e){ if (e.key === 'Escape') gcAgLimpaBusca(); if (e.key === 'Enter') { var b = document.querySelector('#agBuscaRes button'); if (b) b.click(); } };
  document.addEventListener('click', function(e){ if (!e.target.closest || !e.target.closest('.agbusca')) { var b = document.getElementById('agBuscaRes'); if (b) b.style.display = 'none'; } });
  window.gcAgSemana = function(d){ mudarSemanaAgenda(d); };
  window.gcAgHoje = function(){ var h = dataHojeISO(); agendaSemanaIni = inicioSemanaDomingoISO(h); agendaDiaSel = ''; destaque = h; ultSem = ''; renderizarTabela(); };
  window.gcAgData = function(iso){ agendaSemanaIni = inicioSemanaDomingoISO(iso); agendaDiaSel = ''; destaque = iso; ultSem = agendaSemanaIni; renderizarTabela(); };
  window.gcAgMes = function(d){ var a = Number(calMes.slice(0,4)), m = Number(calMes.slice(5,7)) + d; if (m < 1) { m = 12; a--; } if (m > 12) { m = 1; a++; } calMes = a + '-' + pad(m); pos(); };

  /* Dados do agendamento: aparecem na hora ao passar o mouse e também ao clicar */
  var tipEl = null;
  function tipDe(c){ return c.getAttribute('data-tip') || c.getAttribute('title') || ''; }
  function esconderTip(){ if (tipEl) tipEl.style.display = 'none'; }
  document.addEventListener('mouseover', function(e){
    if (!pc()) return;
    var c = e.target.closest && e.target.closest('.ag-pac'); if (!c) return;
    if (c.hasAttribute('title')) { c.setAttribute('data-tip', c.getAttribute('title')); c.removeAttribute('title'); }
    var t = c.getAttribute('data-tip'); if (!t || document.getElementById('stMenu')) return;
    if (!tipEl) { tipEl = document.createElement('div'); tipEl.id = 'agTip'; document.body.appendChild(tipEl); }
    tipEl.textContent = t; tipEl.style.display = 'block';
    var r = c.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    var x = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
    var y = r.bottom + 6; if (y + h > window.innerHeight - 8) y = Math.max(8, r.top - h - 6);
    tipEl.style.left = x + 'px'; tipEl.style.top = y + 'px';
  });
  document.addEventListener('mouseout', function(e){ var c = e.target.closest && e.target.closest('.ag-pac'); if (c && !(e.relatedTarget && c.contains(e.relatedTarget))) esconderTip(); });
  document.addEventListener('scroll', esconderTip, true);
  if (typeof window.fecharMenuStatus === 'function') {
    var fecharOrig = window.fecharMenuStatus;
    window.fecharMenuStatus = function(){ var f = document.getElementById('stFundo'); if (f) f.remove(); return fecharOrig.apply(this, arguments); };
  }
  if (typeof window.abrirMenuStatusAgenda === 'function') {
    var menuOrig = window.abrirMenuStatusAgenda;
    window.abrirMenuStatusAgenda = function(ev, id){
      var chip = ev && ev.currentTarget, tip = chip && chip.getAttribute ? tipDe(chip) : '';
      esconderTip();
      var out = menuOrig.apply(this, arguments);
      var m = document.getElementById('stMenu'), nome = m && m.querySelector('.st-nome');
      if (m && nome && tip && !m.querySelector('.st-info')) {
        var linhas = tip.split('\n'); linhas[0] = linhas[0].replace(/^.*?(?= — | \()/, '').replace(/^ — /, '');
        var r = (typeof registroAgendaPorId === 'function') ? registroAgendaPorId(id) : null;
        if (r && r['Observações']) linhas.push('Obs.: ' + r['Observações']);
        var d = document.createElement('div'); d.className = 'st-info';
        d.innerHTML = linhas.filter(Boolean).map(function(l){ return '<div>' + escaparHTML(l) + '</div>'; }).join('');
        nome.insertAdjacentElement('afterend', d);
      }
      if (m && pc()) {
        m.classList.add('st-janela'); m.style.left = ''; m.style.top = '';
        if (!m.querySelector('.st-x')) { var x = document.createElement('button'); x.type = 'button'; x.className = 'st-x'; x.title = 'Fechar'; x.textContent = '×'; x.onclick = function(e){ e.stopPropagation(); fecharMenuStatus(); }; m.appendChild(x); }
        if (!document.getElementById('stFundo')) { var f = document.createElement('div'); f.id = 'stFundo'; document.body.appendChild(f); }
      }
      return out;
    };
  }
})();
