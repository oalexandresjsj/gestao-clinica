/* ===== Acesso: pedidos de acesso (administrador) e abas liberadas por usuário ===== */
(function(){
  var ABAS = ['Pacientes','Agenda','Boletos','Pós-operatório','Laboratório','Orçamentos','Indicações','Rotina','Notas'];
  var ROTULO = { 'Orçamentos': 'Orçamento em aberto' };
  var NAVPAG = { 'Rotina': 'dashboard' };
  var perm = null, ehAdmin = false, sbx = function(){ return window.gcSb; };
  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function aviso(t){ try{ mostrarToast(t); }catch(e){} }

  /* ---- usuário comum: esconde abas sem acesso e trava edição nas abas "só ver" ---- */
  function aplicarPermissoes(){
    document.querySelectorAll('.sidebar .nav-btn').forEach(function(b){
      var pg = b.getAttribute('data-page'), aba = pg === 'dashboard' ? 'Rotina' : pg;
      if (ABAS.indexOf(aba) >= 0 && !(aba in perm)) b.style.display = 'none';
    });
    var liberadas = ABAS.filter(function(a){ return a in perm; });
    var atual = typeof abaAtual !== 'undefined' ? abaAtual : 'Agenda';
    if (liberadas.length && !(atual in perm)) window.abrirPagina(NAVPAG[liberadas[0]] || liberadas[0]);
    marcarLeitura(atual);
  }
  function marcarLeitura(p){
    var aba = p === 'dashboard' ? 'Rotina' : p;
    document.body.classList.toggle('gc-ro', !!perm && (aba in perm) && perm[aba] === false);
  }
  var abrirAnt = window.abrirPagina;
  window.abrirPagina = function(p){
    var r = abrirAnt.apply(this, arguments);
    if (perm) marcarLeitura(p);
    return r;
  };

  /* ---- administrador: bolinha vermelha na cabeça + pedidos + equipe ---- */
  var pendentes = [], eq = null, aba = 'eq', aberto = '', carregando = false;
  function ponto(){
    var ic = document.querySelector('.brand-icon'); if (!ic) return null;
    var d = document.getElementById('gcPonto');
    if (!d) { d = document.createElement('span'); d.id = 'gcPonto'; ic.appendChild(d); }
    return d;
  }
  function consultar(){
    var sb = sbx(); if (!sb || !ehAdmin) return Promise.resolve();
    var q = sb.from('perfis').select('id,nome,email,criado_em').eq('ativo', false).is('liberado_em', null).order('criado_em');
    return Promise.resolve(q).then(function(r){
      if (r && r.error) return sb.from('perfis').select('id,nome,email,criado_em').eq('ativo', false).order('criado_em');
      return r;
    }).then(function(r){
      pendentes = (r && !r.error && r.data) ? r.data : [];
      var d = ponto(); if (d) { d.textContent = pendentes.length > 9 ? '9+' : String(pendentes.length); d.style.display = pendentes.length ? 'flex' : 'none'; }
      var ic = document.querySelector('.brand-icon'); if (ic) ic.title = pendentes.length ? pendentes.length + ' pedido(s) de acesso' : 'Equipe e acessos';
      var o = document.getElementById('gcPed'); if (o) desenhar(o);
    }, function(){});
  }
  function carregarEquipe(){
    var sb = sbx(); if (!sb || !ehAdmin) return Promise.resolve();
    carregando = true;
    return Promise.all([Promise.resolve(sb.from('perfis').select('*')), Promise.resolve(sb.from('permissoes').select('user_id,aba,pode_editar'))]).then(function(rs){
      var pf = rs[0], pm = rs[1];
      if (pf && !pf.error) {
        var perms = {}; ((pm && pm.data) || []).forEach(function(q){ (perms[q.user_id] = perms[q.user_id] || {})[q.aba] = !!q.pode_editar; });
        eq = { perfis: pf.data || [], perms: perms };
      }
      carregando = false;
      var o = document.getElementById('gcPed'); if (o) desenhar(o);
    }, function(){ carregando = false; });
  }
  function fechar(){ var o = document.getElementById('gcPed'); if (o) o.remove(); }
  function dh(iso){ var d = new Date(iso); if (isNaN(d)) return ''; return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}); }
  function dd(iso){ var d = new Date(iso); if (isNaN(d)) return ''; return d.toLocaleDateString('pt-BR'); }
  function seletores(mapa, padrao){
    var h = '<div class="gp2-g">';
    ABAS.forEach(function(a){
      var v = mapa ? (a in mapa ? (mapa[a] ? 'e' : 'v') : 'n') : (a === 'Rotina' ? 'n' : 'e');
      h += '<label><span>'+esc(ROTULO[a]||a)+'</span><select data-aba="'+esc(a)+'"><option value="n"'+(v==='n'?' selected':'')+'>Sem acesso</option><option value="v"'+(v==='v'?' selected':'')+'>Só ver</option><option value="e"'+(v==='e'?' selected':'')+'>Ver e editar</option></select></label>';
    });
    return h + '</div>';
  }
  function cartao(p){
    return '<div class="gp2-c" data-id="'+esc(p.id)+'"><div class="gp2-n">'+esc(p.nome)+'</div><div class="gp2-m">'+esc(p.email||'')+(p.criado_em ? ' · pediu em '+dh(p.criado_em) : '')+'</div>' + seletores(null) +
      '<div class="gp2-b"><button type="button" class="btn btn-secondary" data-rec="1">Recusar</button><button type="button" class="btn btn-primary" data-lib="1">Liberar acesso</button></div></div>';
  }
  function situacao(p){ return p.ativo ? 'ativo' : (p.liberado_em ? 'bloqueado' : 'pendente'); }
  function nomeDe(id){ var f = eq && eq.perfis.filter(function(x){ return x.id === id; })[0]; return f ? f.nome : ''; }
  function cartaoEquipe(p, eu){
    var st = situacao(p), adm = p.papel === 'admin', online = p.ultimo_acesso && (Date.now() - new Date(p.ultimo_acesso).getTime() < 10*60000);
    var chip = adm ? '<span class="gp2-chip adm">Administrador</span>' : '<span class="gp2-chip '+st+'">'+(st==='ativo'?'Ativo':st==='bloqueado'?'Bloqueado':'Pendente')+'</span>';
    var linhas = [];
    if (p.criado_em) linhas.push('Conta criada em ' + dd(p.criado_em));
    if (p.liberado_em && !adm) linhas.push('Liberado em ' + dd(p.liberado_em) + (p.liberado_por && nomeDe(p.liberado_por) ? ' por ' + esc(nomeDe(p.liberado_por)) : ''));
    linhas.push(online ? '<b class="gp2-on">● online agora</b>' : (p.ultimo_acesso ? 'Último acesso: ' + dh(p.ultimo_acesso) : 'Nunca acessou'));
    var abre = aberto === p.id && !adm && st !== 'pendente';
    var h = '<div class="gp2-c gp2-eq'+(abre?' aberto':'')+'" data-id="'+esc(p.id)+'" data-st="'+st+'"><div class="gp2-linha"><div class="gp2-n">'+esc(p.nome)+(p.id===eu?' <span class="gp2-voce">você</span>':'')+'</div>'+chip+'</div><div class="gp2-m">'+esc(p.email||'')+'</div><div class="gp2-info">'+linhas.join(' · ')+'</div>';
    if (abre) {
      h += seletores(eq.perms[p.id] || null) + '<div class="gp2-b">' +
        (st === 'ativo' ? '<button type="button" class="btn btn-secondary" data-blq="1">Bloquear</button><button type="button" class="btn btn-primary" data-sal="1">Salvar acessos</button>' : '<button type="button" class="btn btn-primary" data-sal="1">Liberar de novo</button>') + '</div>';
    } else if (!adm && st !== 'pendente') h += '<div class="gp2-ver">Toque para ver ou mudar os acessos ›</div>';
    else if (st === 'pendente') h += '<div class="gp2-ver">Aguardando liberação, veja em Pedidos ›</div>';
    return h + '</div>';
  }
  /* ===== Clinicorp (teste, só leitura): mostra quantos registros vêm e quais campos existem, sem exibir dados de pacientes ===== */
  var cliRes = '';
  function isoDia(d){ var x = new Date(Date.now() + d*86400000); return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0'); }
  function painelCli(o, l){
    o.querySelector('.gp2-dica').textContent = 'Teste de integração. Só lê; mostra contagem e nomes dos campos, não os dados dos pacientes. Limite do Clinicorp: 25 pedidos por hora.';
    l.innerHTML = '<div class="gp2-c" style="cursor:default">' +
      '<div class="gp2-btns" style="display:flex;flex-wrap:wrap;gap:6px">' +
      '<button type="button" class="btn btn-primary" data-cli="prof">1. Testar conexão</button>' +
      '<button type="button" class="btn btn-secondary" data-cli="orc">2. Orçamentos (60 dias)</button>' +
      '<button type="button" class="btn btn-secondary" data-cli="ag">3. Agenda (14 dias)</button></div>' +
      '<div style="margin-top:10px;font-size:12px;color:var(--muted)">Ou teste um caminho:</div>' +
      '<input id="gcCliCam" placeholder="/estimates/list" style="width:100%;margin-top:4px;padding:8px;border:1px solid var(--border);border-radius:8px;box-sizing:border-box">' +
      '<input id="gcCliPar" placeholder="from=2026-11-01&to=2026-11-30" style="width:100%;margin-top:6px;padding:8px;border:1px solid var(--border);border-radius:8px;box-sizing:border-box">' +
      '<button type="button" class="btn btn-secondary" data-cli="x" style="margin-top:6px">Testar caminho</button>' +
      '<div id="gcCliRes" style="margin-top:12px;font-size:13px;line-height:1.5;word-break:break-word">'+cliRes+'</div></div>';
  }
  function esc2(x){ return String(x == null ? '' : x).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function rodarCli(o, tipo){
    var cam, par = {};
    if (tipo === 'prof') cam = '/professional/list_all_professionals';
    else if (tipo === 'orc') { cam = '/estimates/list'; par = { from: isoDia(-60), to: isoDia(0) }; }
    else if (tipo === 'ag') { cam = '/appointment/list'; par = { from: isoDia(0), to: isoDia(14) }; }
    else {
      cam = (document.getElementById('gcCliCam').value || '').trim();
      (document.getElementById('gcCliPar').value || '').split('&').forEach(function(kv){ var i = kv.indexOf('='); if (i > 0) par[kv.slice(0,i).trim()] = kv.slice(i+1).trim(); });
    }
    var box = document.getElementById('gcCliRes'); if (!box) return;
    if (!cam) { box.textContent = 'Digite o caminho.'; return; }
    box.textContent = 'Consultando o Clinicorp…';
    Promise.resolve(sbx().functions.invoke('clinicorp-teste', { body: { caminho: cam, params: par } })).then(function(r){
      var d = r && r.data, h;
      if (!d) h = '<b>Não consegui chamar a função.</b><br>' + esc2((r && r.error && r.error.message) || 'Confira se a função clinicorp-teste foi publicada.');
      else if (d.erro && d.status == null) h = '<b>' + esc2(d.erro) + '</b>';
      else h = '<b>' + (d.ok ? 'Funcionou' : 'Erro ' + esc2(d.status)) + '</b> · ' + esc2(d.caminho) +
        (d.total != null ? '<br>Registros: <b>' + d.total + '</b>' : '') +
        (d.campos && d.campos.length ? '<br>Campos: ' + d.campos.map(esc2).join(', ') : '') +
        (d.erro ? '<br>Resposta: ' + esc2(d.erro) : '') +
        (d.limite_restante ? '<br>Pedidos restantes nesta hora: ' + esc2(d.limite_restante) : '');
      cliRes = h; var b2 = document.getElementById('gcCliRes'); if (b2) b2.innerHTML = h;
    });
  }
  function desenhar(o){
    var l = o.querySelector('.gp2-lista'); if (!l) return;
    var t = o.querySelector('.gp2-abas');
    t.innerHTML = '<button type="button" data-aba="eq" class="'+(aba==='eq'?'on':'')+'">Equipe</button><button type="button" data-aba="ped" class="'+(aba==='ped'?'on':'')+'">Pedidos'+(pendentes.length?' <i>'+pendentes.length+'</i>':'')+'</button><button type="button" data-aba="cli" class="'+(aba==='cli'?'on':'')+'">Clinicorp</button>';
    if (aba === 'cli') { painelCli(o, l); return; }
    if (aba === 'ped') {
      o.querySelector('.gp2-dica').textContent = 'Escolha o que cada pessoa pode ver ou editar e toque em Liberar. Quem você recusar é apagado.';
      l.innerHTML = pendentes.length ? pendentes.map(cartao).join('') : '<div class="gp2-vazio">Nenhum pedido de acesso no momento.</div>';
      return;
    }
    if (!eq) { o.querySelector('.gp2-dica').textContent = ''; l.innerHTML = '<div class="gp2-vazio">' + (carregando ? 'Carregando…' : 'Não consegui carregar a lista.') + '</div>'; return; }
    var eu = (window.gcPerfil && window.gcPerfil.id) || '';
    var ord = { ativo: 1, bloqueado: 2, pendente: 3 };
    var lista = eq.perfis.slice().sort(function(a, b){
      if ((a.papel === 'admin') !== (b.papel === 'admin')) return a.papel === 'admin' ? -1 : 1;
      var sa = ord[situacao(a)], sb2 = ord[situacao(b)]; if (sa !== sb2) return sa - sb2;
      return String(b.ultimo_acesso || '').localeCompare(String(a.ultimo_acesso || ''));
    });
    var on = lista.filter(function(p){ return p.ultimo_acesso && Date.now() - new Date(p.ultimo_acesso).getTime() < 10*60000; }).length;
    o.querySelector('.gp2-dica').textContent = lista.length + (lista.length === 1 ? ' conta' : ' contas') + ' · ' + on + ' online agora';
    l.innerHTML = lista.map(function(p){ return cartaoEquipe(p, eu); }).join('');
  }
  function abas(c){ var r = []; c.querySelectorAll('select').forEach(function(s){ if (s.value !== 'n') r.push({ aba: s.dataset.aba, editar: s.value === 'e' }); }); return r; }
  function abrir(){
    if (!ehAdmin || document.getElementById('gcPed')) return;
    aba = pendentes.length ? 'ped' : 'eq'; aberto = '';
    var o = document.createElement('div'); o.id = 'gcPed';
    o.innerHTML = '<div class="gp2-box"><div class="gp2-top"><b>Equipe e acessos</b><button type="button" class="gp2-x" data-f="1" aria-label="Fechar">✕</button></div><div class="gp2-abas"></div><div class="gp2-dica"></div><div class="gp2-lista"></div></div>';
    document.body.appendChild(o); desenhar(o); consultar(); carregarEquipe();
    o.addEventListener('click', function(e){
      if (e.target === o || e.target.closest('[data-f]')) { fechar(); return; }
      var bc = e.target.closest('[data-cli]'); if (bc) { rodarCli(o, bc.dataset.cli); return; }
      var tb = e.target.closest('.gp2-abas button');
      if (tb) { aba = tb.dataset.aba; aberto = ''; desenhar(o); if (aba === 'eq') carregarEquipe(); return; }
      var c = e.target.closest('.gp2-c'); if (!c) return;
      var id = c.dataset.id, sb = sbx(), b = e.target.closest('button');
      if (c.classList.contains('gp2-eq')) {
        if (e.target.closest('select')) return;
        if (!b) { if (c.dataset.st === 'pendente') { aba = 'ped'; desenhar(o); } else if (!c.querySelector('.gp2-chip.adm')) { aberto = (aberto === id ? '' : id); desenhar(o); } return; }
        if (b.hasAttribute('data-sal')) {
          var ab = abas(c); if (!ab.length) { aviso('Marque pelo menos uma aba.'); return; }
          b.disabled = true; b.textContent = 'Salvando…';
          Promise.resolve(sb.rpc('liberar_acesso', { p_user: id, p_abas: ab })).then(function(r){
            if (r && r.error) { aviso('Não consegui salvar: ' + r.error.message); b.disabled = false; return; }
            aviso('Acessos atualizados.'); aberto = ''; carregarEquipe(); consultar();
          });
        } else if (b.hasAttribute('data-blq')) {
          perguntarSimNao('Bloquear acesso?', (c.querySelector('.gp2-n').childNodes[0].textContent.trim()) + ' não vai mais conseguir ver nada no app. A conta continua existindo e você pode liberar de novo.', function(){
            Promise.resolve(sb.rpc('bloquear_acesso', { p_user: id })).then(function(r){
              if (r && r.error) { aviso('Não consegui bloquear: ' + r.error.message); return; }
              aviso('Acesso bloqueado.'); aberto = ''; carregarEquipe(); consultar();
            });
          }, null);
        }
        return;
      }
      if (e.target.closest('[data-lib]')) {
        var abas2 = abas(c);
        if (!abas2.length) { aviso('Marque pelo menos uma aba.'); return; }
        var bt = e.target.closest('button'); bt.disabled = true; bt.textContent = 'Liberando…';
        Promise.resolve(sb.rpc('liberar_acesso', { p_user: id, p_abas: abas2 })).then(function(r){
          if (r && r.error) { bt.disabled = false; bt.textContent = 'Liberar acesso'; aviso('Não consegui liberar: ' + r.error.message); return; }
          aviso('Acesso liberado.'); consultar(); carregarEquipe();
        });
      } else if (e.target.closest('[data-rec]')) {
        perguntarSimNao('Recusar pedido?', 'A conta de ' + (c.querySelector('.gp2-n').textContent) + ' será apagada. Ela poderá pedir de novo depois.', function(){
          Promise.resolve(sb.rpc('recusar_acesso', { p_user: id })).then(function(r){
            if (r && r.error) { aviso('Não consegui recusar: ' + r.error.message); return; }
            aviso('Pedido recusado.'); consultar(); carregarEquipe();
          });
        }, null);
      }
    });
  }
  window.gcAbrirPedidos = abrir;

  function iniciarAdmin(){
    ehAdmin = true;
    var ic = document.querySelector('.brand-icon');
    if (ic) { ic.style.cursor = 'pointer'; ic.addEventListener('click', abrir); }
    consultar(); setInterval(consultar, 60000);
    document.addEventListener('visibilitychange', function(){ if (!document.hidden) consultar(); });
    window.addEventListener('focus', consultar);
  }

  function registrarAcesso(){
    var sb = sbx(); if (!sb || document.hidden) return;
    try { Promise.resolve(sb.rpc('registrar_acesso')).then(function(){}, function(){}); } catch(e){}
  }
  window.gcSessao.then(function(){
    registrarAcesso(); setInterval(registrarAcesso, 5 * 60000);
    document.addEventListener('visibilitychange', function(){ if (!document.hidden) registrarAcesso(); });
    var p = window.gcPerfil || {};
    if (p.papel === 'admin') { iniciarAdmin(); return; }
    var sb = sbx();
    sb.auth.getUser().then(function(r){
      var u = r.data && r.data.user; if (!u) return;
      return sb.from('permissoes').select('aba,pode_editar').eq('user_id', u.id).then(function(x){
        if (x.error) return;
        perm = {}; (x.data||[]).forEach(function(q){ perm[q.aba] = !!q.pode_editar; });
        aplicarPermissoes();
      });
    });
  });
})();
