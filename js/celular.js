/* ===== Celular: agenda compacta, menu, arrastar ===== */
(function(){
  var mq = window.matchMedia('(max-width: 700px)');
  function mob(){ return mq.matches; }
  function tipoDe(p){
    p = String(p||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
    if (/ortod|\borto\b|\bortho?\b/.test(p)) return 'orto';
    if (/retorno|retorn/.test(p)) return 'ret';
    if (/avalia/.test(p)) return 'aval';
    return 'out';
  }
  function idDoItem(it){
    var b = it.querySelector('.icon-btn.delete'); if(!b) return '';
    var m = /confirmarExclusao\('([^']*)'/.exec(b.getAttribute('onclick')||''); return m ? m[1] : '';
  }
  function transformar(){
    if (!mob()) return;
    var raiz = document.getElementById('agendaGrade'); if(!raiz) return;
    raiz.querySelectorAll('.ag-slot').forEach(function(sl){
      var c = sl.querySelector('.c'); if(!c) return;
      var itens = sl.querySelectorAll('.ag-item');
      var liv = sl.querySelector('.ag-livre');
      sl.classList.toggle('gc-vazio', !itens.length);
      sl.classList.toggle('gc-um', itens.length===1);
      sl.classList.toggle('gc-dois', itens.length>1);
      itens.forEach(function(it){
        var id = idDoItem(it); it.dataset.id = id;
        var r = id && typeof registroAgendaPorId==='function' ? registroAgendaPorId(id) : null;
        it.classList.add('t-'+tipoDe(r && r['Procedimento']));
        it.classList.add('s-'+String(r && r['Status'] || 'Pendente').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''));
        if (r && !it.querySelector('.gc-extra')) {
          var ex = document.createElement('div'); ex.className='gc-extra';
          var tel = typeof telefoneDaAgenda==='function' ? telefoneDaAgenda(r) : '';
          ex.innerHTML = (tel ? '<button type="button" class="gc-b" data-a="tel">Copiar telefone</button>' : '') +
            '<button type="button" class="gc-b" data-a="remarcar">Remarcar</button>';
          var ac = it.querySelector('.actions'); if (ac) ac.appendChild(ex);
        }
      });
      if (liv) {
        var bt = liv.querySelector('button');
        if (itens.length && bt) { bt.textContent = '+'; bt.setAttribute('aria-label','Agendar mais um paciente neste horário'); }
        if (!itens.length && bt) { bt.textContent = '+'; bt.setAttribute('aria-label','Agendar neste horário'); }
        if (!itens.length) { var t = liv.firstChild; if (t && t.nodeType===3) t.textContent = 'Livre'; }
      }
    });
  }
  var orig = window.renderizarAgendaGrade;
  if (typeof orig === 'function') {
    window.renderizarAgendaGrade = function(){ if (mob()) document.body.classList.add('gc-ag'); var r = orig.apply(this, arguments); try{ transformar(); }catch(e){ console.error(e); } return r; };
  }

  var origP = window.renderizarPainelAgenda;
  if (typeof origP === 'function') {
    window.renderizarPainelAgenda = function(){ var r = origP.apply(this, arguments); try{
      if (mob()) { var t = document.querySelector('#agendaPainel .titulo');
        if (t && agendaSemanaIni) t.innerHTML = '<span class="gc-faixa">' + formatarData(agendaSemanaIni).slice(0,5) + ' a ' + formatarData(adicionarDiasISO(agendaSemanaIni,6)).slice(0,5) + '</span>'; }
    }catch(e){} return r; };
  }
  /* toque: abrir/fechar detalhes + botões extras */
  document.addEventListener('click', function(e){
    if (!mob()) return;
    var b = e.target.closest && e.target.closest('.gc-b');
    if (b) {
      var it = b.closest('.ag-item'); var id = it && it.dataset.id; var r = id && registroAgendaPorId(id);
      if (!r) return;
      if (b.dataset.a==='tel') copiarContatoAgenda(id);
      if (b.dataset.a==='remarcar') remarcar(id);
      return;
    }
    var item = e.target.closest && e.target.closest('#agendaGrade .ag-item');
    if (!item || e.target.closest('button, a, input')) return;
    var abrir = !item.classList.contains('aberto');
    document.querySelectorAll('#agendaGrade .ag-item.aberto').forEach(function(x){ x.classList.remove('aberto'); });
    if (abrir) item.classList.add('aberto');
  });

  /* remarcar */
  function remarcar(id){
    var r = registroAgendaPorId(id); if(!r) return;
    var atual = converterParaISO(r['Data do atendimento']);
    var nome = primeiroNome(r['Paciente']||'');
    abrirDialogo('Remarcar ' + nome + '?', 'Escolha o novo dia. O horário continua o mesmo.',
      '<input type="date" id="dlgData" value="' + atual + '" style="width:100%;margin:10px 0;font-size:16px;padding:10px;border:1.5px solid #DDE2EA;border-radius:12px">',
      [ {rotulo:'Cancelar'},
        {rotulo:'Remarcar', primario:true, acao:function(v){
          if (!v || v===atual) { mostrarToast('Mesmo dia: nada mudou.'); return; }
          var sl = slotDoAtendimento(r), oc = ocupacaoAgendaDia(v, r.ID);
          var cheio = (oc.occ[sl]||0) >= 2 || ehLongo(r) && Object.keys(oc.occ).length && (oc.occ[sl]||0) > 0;
          function aplicar(){
            var alt = {'Data do atendimento': v};
            if (igual(r['Status'],'Confirmado') || igual(r['Status'],'Avisado')) alt['Status'] = 'Pendente';
            salvarAlteracaoRapida('Agenda', r, alt);
            mostrarToast('Remarcado para ' + formatarData(v).slice(0,5) + '.');
          }
          if (cheio) perguntarSimNao('Horário cheio', 'Esse horário já está ocupado em ' + formatarData(v).slice(0,5) + '. Remarcar mesmo assim?', aplicar, null);
          else aplicar();
        }} ]);
  }

  /* arrastar: esquerda = excluir, direita = remarcar */
  var T = null;
  document.addEventListener('touchstart', function(e){
    if (!mob()) return;
    var it = e.target.closest && e.target.closest('#agendaGrade .ag-item');
    if (!it || e.target.closest('button, input, a')) { T=null; return; }
    var t = e.touches[0]; T = {it:it, x:t.clientX, y:t.clientY, dx:0, trava:null};
  }, {passive:true});
  document.addEventListener('touchmove', function(e){
    if (!T) return; var t = e.touches[0]; var dx = t.clientX-T.x, dy = t.clientY-T.y;
    if (T.trava===null) { if (Math.abs(dx)>10 && Math.abs(dx)>Math.abs(dy)*1.5) T.trava='h'; else if (Math.abs(dy)>10) { T.trava='v'; } }
    if (T.trava!=='h') return;
    T.dx = dx; var it=T.it;
    it.style.transition='none'; it.style.transform='translateX('+Math.max(-140,Math.min(140,dx))+'px)';
    it.dataset.dica = dx<-40 ? 'Excluir' : dx>40 ? 'Remarcar' : '';
    it.classList.toggle('gc-sw-e', dx<-40); it.classList.toggle('gc-sw-d', dx>40);
  }, {passive:true});
  function fim(){
    if (!T) return; var it=T.it, dx=T.dx, trava=T.trava; T=null;
    it.style.transition='transform .18s'; it.style.transform=''; it.dataset.dica='';
    it.classList.remove('gc-sw-e','gc-sw-d');
    if (trava!=='h') return;
    it.dataset.passou = '1'; setTimeout(function(){ delete it.dataset.passou; }, 350);
    var id = it.dataset.id; if (!id) return;
    if (dx<-90) excluirAgendamentoAgenda(id);
    else if (dx>90) remarcar(id);
  }
  document.addEventListener('touchend', fim); document.addEventListener('touchcancel', fim);
  document.addEventListener('click', function(e){ var it=e.target.closest && e.target.closest('.ag-item'); if (it && it.dataset.passou) { e.stopPropagation(); e.preventDefault(); } }, true);

  /* deslizar fora dos agendamentos = trocar de semana */
  var S = null;
  document.addEventListener('touchstart', function(e){
    S = null;
    if (!mob() || typeof abaAtual==='undefined' || abaAtual!=='Agenda') return;
    var t = e.target; if (!t.closest || !t.closest('.main') || t.closest('.ag-item, #gcMenu, .dlg-fundo, .modal-overlay')) return;
    S = {x:e.touches[0].clientX, y:e.touches[0].clientY};
  }, {passive:true});
  document.addEventListener('touchend', function(e){
    if (!S) return; var t = e.changedTouches[0], dx = t.clientX-S.x, dy = t.clientY-S.y; S = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy)*1.5) return;
    mudarSemanaAgenda(dx < 0 ? 1 : -1);
  });

  /* microfone direto na tela (sem abrir outra aba) */
  var micOrig = window.alternarMic, rec = null, micAtivo = false, micTexto = '', micTimer = null, micCancel = false;
  function SRc(){ return window.SpeechRecognition || window.webkitSpeechRecognition; }
  function caixa(){ var b = document.getElementById('gcMicBox'); if (!b) { b = document.createElement('div'); b.id='gcMicBox';
      b.innerHTML = '<div class="mb-t" id="mbT">Ouvindo…</div><div class="mb-x" id="mbX">Pode falar…</div><div class="mb-a"><button type="button" id="mbC">Cancelar</button><button type="button" class="pri" id="mbE">Enviar agora</button></div>';
      document.body.appendChild(b);
      b.querySelector('#mbC').onclick = function(){ micCancel = true; if (micAtivo && rec) { try{ rec.stop(); }catch(e){} } fechar(); };
      b.querySelector('#mbE').onclick = function(){ if (micAtivo && rec) { try{ rec.stop(); }catch(e){} } else enviar(); };
    } return b; }
  function fechar(){ var b = document.getElementById('gcMicBox'); if (b) b.remove(); var m = document.getElementById('micBtn'); if (m) { m.classList.remove('ouvindo'); m.style.zIndex = ''; } micAtivo = false; clearTimeout(micTimer); }
  var enviado = false;
  function enviar(){
    if (micCancel || enviado) return; var t = micTexto.trim();
    if (!t) { var x = document.getElementById('mbX'); if (x) x.textContent = 'Não ouvi nada. Toque no microfone e tente de novo.'; setTimeout(fechar, 1800); return; }
    enviado = true; fechar();
    try { window.gcProcessarFala(t.slice(0,2000)); } catch(e){ console.error(e); mostrarToast('Não consegui processar o que você falou.'); }
  }
  window.alternarMic = function(){
    if (!mob()) return micOrig.apply(this, arguments);
    var SR = SRc(); if (!SR || typeof window.gcProcessarFala !== 'function') return micOrig.apply(this, arguments);
    if (micAtivo && rec) { try{ rec.stop(); }catch(e){} return; }
    micTexto=''; micCancel=false; enviado=false;
    var b = caixa(); b.querySelector('#mbT').textContent='Ouvindo…'; b.querySelector('#mbX').textContent='Pode falar…';
    rec = new SR(); rec.lang='pt-BR'; rec.continuous=true; rec.interimResults=true;
    rec.onresult = function(e){ var t=''; for (var i=0;i<e.results.length;i++) t += e.results[i][0].transcript+' ';
      micTexto = t.replace(/\s+/g,' ').trim(); var x=document.getElementById('mbX'); if (x) x.textContent = micTexto;
      clearTimeout(micTimer); micTimer = setTimeout(function(){ try{ rec.stop(); }catch(e){} }, 2500); };
    rec.onerror = function(e){ if (e.error==='not-allowed' || e.error==='service-not-allowed') { micCancel=true; var x=document.getElementById('mbX'); if (x) x.textContent='Microfone bloqueado. Permita o microfone para este site nas configurações do navegador.'; var t=document.getElementById('mbT'); if (t) t.textContent='Sem permissão'; setTimeout(fechar, 4000); }
      else if (e.error==='audio-capture') { micCancel=true; var x2=document.getElementById('mbX'); if (x2) x2.textContent='Não encontrei um microfone.'; setTimeout(fechar, 3000); } };
    rec.onend = function(){ micAtivo=false; var m=document.getElementById('micBtn'); if (m) m.classList.remove('ouvindo'); clearTimeout(micTimer); if (!micCancel) enviar(); };
    try { rec.start(); } catch(e){ fechar(); return; }
    micAtivo = true; document.getElementById('micBtn').classList.add('ouvindo'); document.getElementById('micBtn').style.zIndex = '260';
    micTimer = setTimeout(function(){ if (!micTexto && rec) { try{ rec.stop(); }catch(e){} } }, 6000);
  };

  /* WhatsApp direto (celular): abre a conversa com a mensagem pronta */
  var copiarOrig = window.copiarMensagem;
  function numeroWpp(t){
    var d = String(t||'').replace(/\D/g,''); if (!d) return '';
    if (d.indexOf('55')===0 && d.length>=12) return d;
    if (d.length===10 || d.length===11) return '55'+d;
    if (d.length===8 || d.length===9) return '5592'+d;
    return d.length>=10 ? d : '';
  }
  window.copiarMensagem = function(chave, aba, id, escolha){
    if (!mob() || typeof copiarOrig !== 'function') return copiarOrig.apply(this, arguments);
    if (aba === 'Boletos' && !escolha && escolherMensagemBoleto(chave, id)) return;
    var lista = escolha && escolha.lista;
    var reg = (dados[aba]||[]).find(function(x){ return String(x.ID)===String(id); });
    var texto = (typeof mensagensCopiaveis!=='undefined' && mensagensCopiaveis[chave]) || '';
    if (reg) { try { texto = aba==='Agenda' ? mensagemAgenda(reg) : (aba==='Orçamentos' ? mensagemLeadPadrao(reg) : mensagemBoleto(reg)); } catch(e){} }
    if (lista) texto = mensagemBoletosPaciente(lista);
    var tel = reg ? numeroWpp(obterTelefonePaciente(reg['Paciente']||'') || (reg['Telefone']||'')) : '';
    if (!texto) return copiarOrig.apply(this, arguments);
    if (!tel) {
      var cp = function(){ try { var ta=document.createElement('textarea'); ta.value=texto; ta.style.cssText='position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); } catch(e){} };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).catch(cp); else cp();
      var nm = primeiroNome((reg && reg['Paciente']) || '') || 'Esse paciente';
      var acaoEnv = aba==='Agenda' ? 'contatoAgendaFeito' : (aba==='Orçamentos' ? 'contatoOrcamento' : 'contatoBoletoFeito');
      perguntarSimNao('Sem telefone cadastrado', nm + ' não tem telefone na aba Pacientes, então não consegui abrir o WhatsApp. A mensagem foi copiada. Você já enviou?', function(){ if (aba === 'Boletos') registrarContatoBoletos(id, lista); else executarAlternancia(aba, id, acaoEnv); }, null);
      return;
    }
    // copia a mensagem em silêncio (caso o WhatsApp não encontre o contato, é só colar) e abre a conversa com o texto pronto
    try {
      var cp2 = function(){ try { var ta=document.createElement('textarea'); ta.value=texto; ta.style.cssText='position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); } catch(e){} };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).catch(cp2); else cp2();
    } catch(e){}
    mostrarToast('Abrindo o WhatsApp…');
    window.location.href = 'https://api.whatsapp.com/send?phone=' + tel + '&text=' + encodeURIComponent(texto);
    var nome = reg ? primeiroNome(reg['Paciente'] || '') : 'o paciente';
    setTimeout(function(){
      if (aba === 'Agenda') {
        if (igual(reg['Status'], 'Confirmado')) return;
        if (igual(reg['Status'], 'Avisado')) { perguntarSimNao('Voltar para pendente?', nome + ' já está como avisado. Quer voltar para pendente?', function(){ executarAlternancia('Agenda', id, 'pendenteAgenda'); }, null); return; }
        perguntarSimNao('Conseguiu entrar em contato?', 'Você já entrou em contato com ' + nome + '? Se o WhatsApp não achou o contato, a mensagem já está copiada para você colar.', function(){ executarAlternancia('Agenda', id, 'contatoAgendaFeito'); }, null); return;
      }
      if (aba === 'Orçamentos') { perguntarSimNao('Conseguiu entrar em contato?', 'Você já enviou a mensagem ao paciente? Se sim, registro o contato feito e agendo o próximo. Se o WhatsApp não achou o contato, a mensagem já está copiada para você colar.', function(){ executarAlternancia(aba, id, 'contatoOrcamento'); }, null); return; }
      perguntarSimNao('Conseguiu entrar em contato?', 'Você já enviou a mensagem ao paciente? Se sim, vamos registrar que ele foi avisado. Se o WhatsApp não achou o contato, a mensagem já está copiada para você colar.', function(){ registrarContatoBoletos(id, lista); }, null);
    }, 1200);
  };

  /* no celular os botões de "copiar mensagem" passam a dizer WhatsApp */
  (function(){
    var agendado = false;
    function rotular(){
      agendado = false; if (!mob()) return;
      document.querySelectorAll('[onclick*="copiarMensagem"]').forEach(function(b){
        if (b.dataset.gcWpp) return; b.dataset.gcWpp = '1';
        b.title = 'Enviar pelo WhatsApp'; b.setAttribute('aria-label','Enviar pelo WhatsApp');
        if (b.classList.contains('btn')) { b.childNodes.forEach(function(n){ if (n.nodeType===3) n.textContent = n.textContent.replace(/Copiar mensagem/i,'Enviar no WhatsApp'); }); }
      });
    }
    new MutationObserver(function(){ if (!agendado) { agendado = true; requestAnimationFrame(rotular); } }).observe(document.body,{childList:true,subtree:true});
    rotular();
  })();

  /* gaveta lateral (igual ao menu do computador): logo, Developed by Alexandre, abas, perfil e sair */
  function gaveta(abrir){
    var bg = document.getElementById('gcGavetaBg');
    if (!abrir) { document.body.classList.remove('gc-drawer'); if (bg) bg.remove(); return; }
    if (document.body.classList.contains('gc-drawer')) return;
    var sb = document.querySelector('.sidebar'); if (!sb) return;
    sb.classList.remove('collapsed');
    bg = document.createElement('div'); bg.id = 'gcGavetaBg';
    bg.addEventListener('click', function(){ gaveta(false); });
    document.body.appendChild(bg);
    document.body.classList.add('gc-drawer');
    if (!document.getElementById('gcGavSair')) { var sr = document.createElement('button'); sr.type='button'; sr.id='gcGavSair'; sr.textContent='Sair'; sr.addEventListener('click', function(){ gaveta(false); var s=document.getElementById('gcSair'); if (s) s.click(); }); sb.appendChild(sr); }
    sb.onclick = function(e){ if (e.target.closest('.nav-btn, .gc-perfil-btn, #gcSair')) gaveta(false); };
  }
  window.gcFecharGaveta = function(){ gaveta(false); };
  var mb = document.getElementById('menuToggleBtn');
  if (mb) { mb.removeAttribute('onclick'); mb.addEventListener('click', function(e){ if (mob()) { e.stopPropagation(); gaveta(true); } else alternarMenu(); }); }
  var abrirOrig = window.abrirPagina;
  window.abrirPagina = function(p){
    document.body.classList.toggle('gc-ag', p === 'Agenda' && mob());
    document.body.setAttribute('data-aba', p);
    if (window.gcChecarVersao) window.gcChecarVersao();
    var r = abrirOrig.apply(this, arguments);
    if (mob() && p !== 'Agenda' && !window.__gcVoltando && (!history.state || !history.state.gc)) { try{ history.pushState({gc:1}, ''); }catch(e){} }
    return r;
  };
  window.addEventListener('popstate', function(){
    if (!mob() || window.__gcPop) return;
    if (document.body.classList.contains('gc-drawer')) { gaveta(false); history.pushState({gc:1}, ''); return; }
    var f = document.getElementById('gcMenu'); if (f) { f.remove(); history.pushState({gc:1}, ''); return; }
    var abertoModal = document.querySelector('.modal-overlay.show, .modal-overlay.active');
    window.__gcVoltando = true; try{ abrirOrig('Agenda'); }finally{ window.__gcVoltando = false; }
  });

  /* Boletos: sem faixas no topo; busca vira lupa; filtro de status vira ícone */
  document.body.setAttribute('data-aba', typeof abaAtual!=='undefined' ? abaAtual : 'Agenda');
  (function(){
    var tl = document.getElementById('searchInput').closest('.toolbar-left'); if (!tl || document.getElementById('gcLupa')) return;
    var bt = document.createElement('button'); bt.type='button'; bt.id='gcLupa'; bt.className='gc-lupa'; bt.setAttribute('aria-label','Buscar');
    bt.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
    tl.insertBefore(bt, tl.firstChild);
    var inp = document.getElementById('searchInput'), box = document.querySelector('.search-box'), sel = document.getElementById('statusFilter');
    function marca(){ bt.classList.toggle('ativo', !!(inp && inp.value)); if (sel) sel.classList.toggle('gc-filtrando', !!sel.value); document.body.classList.toggle('gc-bol-busca', document.body.getAttribute('data-aba')==='Boletos' && !!((inp && inp.value) || (sel && sel.value))); }
    bt.addEventListener('click', function(){ var abre = !box.classList.contains('gc-aberta'); box.classList.toggle('gc-aberta', abre); if (abre) setTimeout(function(){ inp.focus(); }, 30); });
    inp.addEventListener('blur', function(){ if (!inp.value) box.classList.remove('gc-aberta'); marca(); });
    inp.addEventListener('input', marca);
    if (sel) sel.addEventListener('change', marca);
    new MutationObserver(marca).observe(document.body, {attributes:true, attributeFilter:['data-aba']});
    setInterval(marca, 800);
  })();

  (function(){ var e = document.querySelector('.toolbar-right .btn-secondary'), n = document.getElementById('btnNovoRegistro'); if (e) { e.title = 'Exportar PDF'; e.setAttribute('aria-label','Exportar PDF'); } if (n) { n.title = 'Novo registro'; n.setAttribute('aria-label','Novo registro'); } })();

  /* Pós-operatório no celular: cartão compacto com o próximo passo */
  function etiquetaPos(r){
    var hoje = dataHojeISO();
    function dt(c){ var d = converterParaISO(r[c]); return d ? ' · ' + formatarData(d).slice(0,5) : ''; }
    function passou(c){ var d = converterParaISO(r[c]); return !!d && d < hoje; }
    if (!igual(r['Status do 1º contato'],'Realizado')) return {t:'1º contato · pendente'+dt('Data do 1º contato'), c: passou('Data do 1º contato')?'atraso':'', a:'p1'};
    if (!igual(r['Status do 2º contato'],'Realizado')) return {t:'2º contato · pendente'+dt('Data do 2º contato'), c: passou('Data do 2º contato')?'atraso':'', a:'p2'};
    if (!igual(r['Retorno agendado?'],'Sim')) return {t:'Retorno a agendar', c:'retorno', a:'ret'};
    return {t:'Concluído ✓', c:'ok', a:''};
  }
  function transformarPos(){
    if (!mob() || typeof abaAtual==='undefined' || abaAtual!=='Pós-operatório') return;
    var corpo = document.getElementById('tableBody'); if (!corpo) return;
    corpo.querySelectorAll('tr').forEach(function(tr){
      if (tr.dataset.gc) return;
      var ed = tr.querySelector('.actions .icon-btn[title^="Preencher"]'); if (!ed) return;
      var m = /abrirModal\('([^']*)'/.exec(ed.getAttribute('onclick')||''); if (!m) return;
      var id = m[1], r = (dados['Pós-operatório']||[]).find(function(x){ return String(x.ID)===String(id); }); if (!r) return;
      var e = etiquetaPos(r), proc = String(r['Procedimento']||''); try { proc = formatarProcedimento(proc); } catch(x){}
      tr.dataset.gc = '1';
      tr.innerHTML = '<td colspan="9" class="gc-po-td"><div class="gc-po"><div class="po-main"><div class="po-nome"><span class="gc-pac-link" data-gc-pac="'+escaparAtributo(String(r['Paciente']||'').trim().toUpperCase())+'">'+escaparHTML(String(r['Paciente']||''))+'</span></div>' +
        (proc ? '<div class="po-proc">'+escaparHTML(proc)+'</div>' : '') +
        '<button type="button" class="po-et '+e.c+'" data-id="'+escaparAtributo(id)+'" data-a="'+e.a+'"'+(e.a?'':' disabled')+'>'+escaparHTML(e.t)+'</button></div>' +
        '<button type="button" class="icon-btn po-edit" title="Editar" onclick="abrirModal(\''+escaparAtributo(id)+'\')">✎</button></div></td>';
    });
  }
  /* Boletos: cartão com vencimento, dias de atraso, valor e status */
  function transformarBol(){
    if (!mob() || typeof abaAtual==='undefined' || abaAtual!=='Boletos') return;
    var corpo = document.getElementById('tableBody'); if (!corpo) return;
    var hoje = dataHojeISO();
    corpo.querySelectorAll('tr').forEach(function(tr){
      if (tr.dataset.gc) return;
      var ac = tr.querySelector('.actions'); if (!ac) return;
      var ed = ac.querySelector('.icon-btn[title^="Preencher"]'); if (!ed) return;
      var m = /abrirModal\('([^']*)'/.exec(ed.getAttribute('onclick')||''); if (!m) return;
      var id = m[1], r = (dados['Boletos']||[]).find(function(x){ return String(x.ID)===String(id); }); if (!r) return;
      var venc = converterParaISO(r['Vencimento']), st = String(r['Status']||'');
      var atr = false; try { atr = boletoAtrasado(r); } catch(e){}
      var dias = (atr && venc) ? diasEntre(venc, hoje) : 0;
      var cls = /pago/i.test(st) ? 'ok' : (atr ? 'atraso' : '');
      var rot = atr ? 'Atrasado' : (st || 'Pendente');
      var val = r['Valor'] ? formatarMoeda(parseNumero(r['Valor'])) : '—';
      tr.dataset.gc = '1';
      var td = document.createElement('td'); td.colSpan = 9; td.className = 'gc-bl-td';
      td.innerHTML = '<div class="gc-bl"><div class="bl-main"><div class="bl-nome"><span class="gc-pac-link" data-gc-pac="'+escaparAtributo(String(r['Paciente']||'').trim().toUpperCase())+'">'+escaparHTML(String(r['Paciente']||''))+'</span></div>' +
        '<div class="bl-lin"><span class="bl-v">'+val+'</span><span class="bl-d">Venc. '+(venc?formatarData(venc):'—')+'</span></div>' +
        '<div class="bl-lin"><span class="bl-et '+cls+'">'+escaparHTML(rot)+(dias?' · '+dias+(dias===1?' dia':' dias'):'')+'</span></div></div></div>';
      td.firstChild.appendChild(ac);
      tr.innerHTML = ''; tr.appendChild(td);
    });
  }
  var rtOrig = window.renderizarTabela;
  if (typeof rtOrig === 'function') window.renderizarTabela = function(){ var r = rtOrig.apply(this, arguments); try { transformarBol(); } catch(e){ console.error(e); } try { transformarPos(); } catch(e){ console.error(e); } return r; };
  document.addEventListener('click', function(e){
    var b = e.target.closest && e.target.closest('.po-et'); if (!b || !mob() || b.disabled) return;
    var id = b.dataset.id, r = (dados['Pós-operatório']||[]).find(function(x){ return String(x.ID)===String(id); }); if (!r) return;
    var nome = primeiroNome(r['Paciente']||''), a = b.dataset.a;
    if (a==='ret') { perguntarSimNao('Retorno agendado?', nome + ' já teve o retorno agendado?', function(){ executarAlternancia('Pós-operatório', id, 'alternarRetorno'); }, null); return; }
    var n = a==='p1' ? '1º' : '2º', prev = converterParaISO(r['Data do '+n+' contato']);
    if (prev && prev > dataHojeISO()) { executarAlternancia('Pós-operatório', id, a==='p1' ? 'alternarPos1' : 'alternarPos2'); return; }
    perguntarSimNao('Confirmar contato?', 'Você já fez o ' + n + ' contato com ' + nome + '?', function(){ executarAlternancia('Pós-operatório', id, a==='p1' ? 'alternarPos1' : 'alternarPos2'); }, null);
  });
  /* excluir dentro do formulário de editar (pós-operatório) */
  var amOrig = window.abrirModal;
  if (typeof amOrig === 'function') window.abrirModal = function(id){
    var r = amOrig.apply(this, arguments);
    try {
      if (mob() && abaAtual==='Pós-operatório' && id && !document.getElementById('gcExcluirPos')) {
        var ft = document.querySelector('#modalOverlay .modal-footer');
        if (ft && !(typeof ehRegistroVirtual==='function' && ehRegistroVirtual(id))) {
          var b = document.createElement('button'); b.type='button'; b.id='gcExcluirPos'; b.className='gc-excluir'; b.textContent='Excluir este registro';
          b.addEventListener('click', function(){ fecharModal(); confirmarExclusao(id); });
          ft.parentNode.insertBefore(b, ft.nextSibling);
        }
      }
    } catch(e){ console.error(e); }
    return r;
  };
})();

/* 04/12/2026 — Celular: nos cartões das tabelas, esconde células vazias ("—") para não virar fileira de tracinhos.
   Só marca a classe gc-vazio; o CSS (celular.css) é que esconde, e só em telas até 700px. */
(function(){
  function gcMarcarVazias(){
    var w = document.getElementById('tableWrap'); if (!w) return;
    w.querySelectorAll('tbody td').forEach(function(td){
      td.classList.toggle('gc-vazio', !td.children.length && td.textContent.trim() === '—');
    });
  }
  function gcLigar(){
    var w = document.getElementById('tableWrap'); if (!w) return;
    var t = null;
    new MutationObserver(function(){ clearTimeout(t); t = setTimeout(gcMarcarVazias, 30); }).observe(w, { childList: true, subtree: true });
    gcMarcarVazias();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', gcLigar); else gcLigar();
})();
