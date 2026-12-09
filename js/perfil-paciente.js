(function(){
  'use strict';
  var GP = { aberto: false, nome: '', aba: 'linha', ordem: 'desc', ver: false }; /* ver=false: resumo; true: detalhe da aba */
  var TIPOS = {
    'Agenda': { r: 'Atendimento', c: 'var(--blue)', i: '▦' },
    'Boletos': { r: 'Boleto', c: '#C98A2B', i: '$' },
    'Laboratório': { r: 'Laboratório', c: '#7A5FB0', i: '⚗' },
    'Pós-operatório': { r: 'Pós-operatório', c: '#2A9D6F', i: '✚' },
    'Orçamentos': { r: 'Orçamento', c: '#E2701F', i: '★' },
    'Indicações': { r: 'Indicação', c: '#3C8DAD', i: '♥' },
    'Notas': { r: 'Nota', c: '#89909B', i: '✎' },
    'Pacientes': { r: 'Cadastro', c: 'var(--blue-dark)', i: '☺' }
  };
  var ABAS_PERFIL = [['linha','Linha do tempo'],['pend','Pendências'],['Agenda','Agenda'],['Boletos','Boletos'],['Laboratório','Laboratório'],['Pós-operatório','Pós-op'],['Orçamentos','Orçamento em aberto'],['Indicações','Indicações'],['Notas','Notas']];
  var MESES = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];

  function H(s){ return escaparHTML(String(s == null ? '' : s)); }
  function A(s){ return escaparAtributo(String(s == null ? '' : s)); }
  function norm(s){ return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim(); }
  function iso(v){ try { return converterParaISO(v) || ''; } catch (e) { return ''; } }
  function hoje(){ return dataHojeISO(); }
  function fd(v){ var i = iso(v); return i ? formatarData(i) : '—'; }
  function num(v){ try { return parseNumero(v) || 0; } catch (e) { return 0; } }
  function moeda(v){ var n = num(v); return n > 0 ? formatarMoeda(n) : ''; }
  function slug(v){ return String(v || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-'); }
  function chip(v){ return v ? '<span class="status gp2-st ' + A(slug(v)) + '">' + H(v) + '</span>' : ''; }
  function hora(v){ try { return v ? horaAmigavel(v) : ''; } catch (e) { return ''; } }
  function proc(v){ try { return formatarProcedimento(v); } catch (e) { return String(v || ''); } }
  function desm(r){ return igual(r['Status'], 'Cancelado') || igual(r['Status'], 'Desmarcou'); }
  function pago(r){ return igual(r['Status'], 'Pago') || igual(r['Status'], 'Cancelado'); }
  function atrasado(r){ try { return boletoAtrasado(r); } catch (e) { var v = iso(r['Vencimento']); return !pago(r) && v && v < hoje(); } }
  function leadAberto(r){ return !RESULTADOS_ENCERRADOS.includes(r['Resultado']); }
  function proxLead(r){ try { return proximoContatoLead(r) || ''; } catch (e) { return iso(r['Próximo contato']); } }
  function labAberto(r){ return !igual(r['Status'], 'Recebido') && !igual(r['Status'], 'Cancelado') && !iso(r['Data de recebimento']); }
  function nomePaciente(n){ return String(n || '').trim().toUpperCase(); }

  /* nome do registro pertence ao paciente? igual (sem acento) ou parecido pela regra do sistema, desde que não seja outro paciente cadastrado */
  function pertence(nomeReg, alvo, cad){
    var a = norm(nomeReg); if (!a) return false;
    if (a === alvo) return true;
    if (cad[a]) return false;
    try { return typeof gcMesmoPaciente === 'function' && !!gcMesmoPaciente(a, alvo); } catch (e) { return false; }
  }

  function coletar(nome){
    var alvo = norm(nome), cad = {};
    (dados['Pacientes'] || []).forEach(function(p){ var n = norm(p['Paciente']); if (n) cad[n] = 1; });
    function f(aba, campo){ return (dados[aba] || []).filter(function(r){ return pertence(r[campo || 'Paciente'], alvo, cad); }); }
    var pac = (dados['Pacientes'] || []).filter(function(p){ return norm(p['Paciente']) === alvo; });
    var ag = f('Agenda'), pos = f('Pós-operatório');
    var ind = [], vistos = {};
    f('Indicações', 'Paciente').forEach(function(r){ vistos[r.ID] = 1; ind.push(Object.assign({ _papel: 'indicou' }, r)); });
    f('Indicações', 'Indicado').forEach(function(r){ if (!vistos[r.ID]) ind.push(Object.assign({ _papel: 'indicado' }, r)); });
    var idsAg = {}, idsPos = {};
    ag.forEach(function(r){ idsAg[String(r.ID)] = 1; });
    pos.forEach(function(r){ idsPos[String(r.ID)] = 1; });
    var completo = alvo.split(' ').length >= 2;
    var notas = (dados['Notas'] || []).filter(function(n){
      if (n['Excluída em'] || n['Arquivada em']) return false;   // lixeira e arquivadas não aparecem no perfil
      if (n['Agenda ID'] && idsAg[String(n['Agenda ID'])]) return true;
      if (n['Pós-op ID'] && idsPos[String(n['Pós-op ID'])]) return true;
      if (!completo) return false;
      var t = ' ' + norm(n['Nota']).replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ') + ' ';
      return t.indexOf(' ' + alvo + ' ') >= 0;
    });
    return {
      alvo: alvo, cad: pac[0] || null,
      'Agenda': ag, 'Boletos': f('Boletos'), 'Laboratório': f('Laboratório'), 'Pós-operatório': pos,
      'Orçamentos': f('Orçamentos'), 'Indicações': ind, 'Notas': notas
    };
  }

  function telefone(D, nome){
    var t = D.cad && String(D.cad['Telefone'] || '').trim();
    if (t) return t;
    try { t = obterTelefonePaciente(nome); } catch (e) { t = ''; }
    if (t) return t;
    var achou = ''; ['Agenda', 'Orçamentos'].forEach(function(a){ D[a].forEach(function(r){ if (!achou && String(r['Telefone'] || '').trim()) achou = String(r['Telefone']).trim(); }); });
    return achou;
  }
  function idade(nasc){
    var n = iso(nasc); if (!n) return '';
    var h = hoje(), anos = Number(h.slice(0, 4)) - Number(n.slice(0, 4));
    if (h.slice(5) < n.slice(5)) anos--;
    return anos >= 0 && anos < 130 ? anos : '';
  }

  /* ---------- linha do tempo ---------- */
  function eventos(D){
    var ev = [], H0 = hoje();
    function add(aba, data, o){ var d = iso(data); if (!d) return; o.aba = aba; o.d = d; o.fut = d > H0; ev.push(o); }
    D['Agenda'].forEach(function(r){
      add('Agenda', r['Data do atendimento'], { h: hora(r['Horário']), t: r['Procedimento'] ? proc(r['Procedimento']) : 'Atendimento', s: [r['Duração'], r['Observações']].filter(Boolean).join(' · '), st: r['Status'] || 'Pendente', id: r.ID });
    });
    D['Boletos'].forEach(function(r){
      var v = moeda(r['Valor']);
      add('Boletos', r['Vencimento'], { t: 'Vencimento do boleto' + (v ? ' de ' + v : ''), s: r['Observações'] || '', st: atrasado(r) ? 'Atrasado' : (r['Status'] || 'Pendente'), id: r.ID });
      if (iso(r['Data do pagamento'])) add('Boletos', r['Data do pagamento'], { t: 'Boleto pago' + (v ? ' — ' + v : ''), s: 'Vencimento em ' + fd(r['Vencimento']), st: 'Pago', id: r.ID });
    });
    D['Laboratório'].forEach(function(r){
      var oq = [r['Material/Serviço'], r['Laboratório']].filter(Boolean).join(' — ');
      add('Laboratório', r['Data de envio'], { t: 'Enviado ao laboratório', s: oq, st: r['Status'], id: r.ID });
      if (iso(r['Data de recebimento'])) add('Laboratório', r['Data de recebimento'], { t: 'Trabalho recebido do laboratório', s: oq, st: 'Recebido', id: r.ID });
      else if (labAberto(r)) add('Laboratório', r['Previsão de entrega'], { t: 'Previsão de entrega do laboratório', s: oq, st: r['Status'] || 'Em andamento', id: r.ID });
    });
    D['Pós-operatório'].forEach(function(r){
      add('Pós-operatório', r['Data da cirurgia'], { t: 'Cirurgia' + (r['Procedimento'] ? ': ' + proc(r['Procedimento']) : ''), s: 'Retorno agendado? ' + (r['Retorno agendado?'] || 'Não'), id: r.ID });
      add('Pós-operatório', r['Data do 1º contato'], { t: '1º contato pós-operatório', s: '', st: r['Status do 1º contato'], id: r.ID });
      add('Pós-operatório', r['Data do 2º contato'], { t: '2º contato pós-operatório', s: '', st: r['Status do 2º contato'], id: r.ID });
    });
    D['Orçamentos'].forEach(function(r){
      var v = moeda(r['Valor do orçamento']);
      add('Orçamentos', r['Data da avaliação'], { t: 'Avaliação / orçamento' + (r['Tratamento'] ? ': ' + r['Tratamento'] : ''), s: [v, r['Objeção do paciente'] ? 'Objeção: ' + r['Objeção do paciente'] : ''].filter(Boolean).join(' · '), st: r['Resultado'] || 'Em aberto', id: r.ID });
      var conv = (typeof gcHistoricoLead === 'function') ? gcHistoricoLead(r) : [], diasConv = {};
      conv.forEach(function(x){ diasConv[x.d] = 1; add('Orçamentos', x.d, { t: 'Conversa com o lead', s: x.t + (x.p ? ' · Próximo contato combinado: ' + fd(x.p) : ''), id: r.ID }); });
      if (iso(r['Último contato']) && !diasConv[iso(r['Último contato'])]) add('Orçamentos', r['Último contato'], { t: 'Último contato de follow-up', s: r['Etapa do follow-up'] || '', id: r.ID });
      if (leadAberto(r)) { var p = proxLead(r); if (p) add('Orçamentos', p, { t: 'Próximo contato com o lead', s: (function(){ try { return textoEtapaLead(r); } catch (e) { return ''; } })(), st: 'Em aberto', id: r.ID, prox: true }); }
    });
    D['Indicações'].forEach(function(r){
      var t = r._papel === 'indicado' ? 'Foi indicado(a) por ' + nomePaciente(r['Paciente']) : (r['Indicado'] ? 'Indicou ' + nomePaciente(r['Indicado']) : 'Conversa sobre indicação');
      add('Indicações', r['Data do contato'], { t: t, s: [r['Compareceu?'] ? 'Compareceu: ' + r['Compareceu?'] : '', r['Fechou?'] ? 'Fechou: ' + r['Fechou?'] : '', moeda(r['Valor do tratamento'])].filter(Boolean).join(' · '), st: r['Status'], id: r.ID });
    });
    D['Notas'].forEach(function(r){
      add('Notas', r['Data'], { h: hora(r['Horário']), t: String(r['Nota'] || '').slice(0, 160), s: r['Aviso'] || '', st: r['Status'], id: r.ID });
    });
    return ev;
  }

  /* ---------- pendências e próximos ---------- */
  function pendencias(D, tel){
    var p = [], H0 = hoje();
    D['Boletos'].forEach(function(r){
      if (pago(r)) return;
      if (atrasado(r)) { var v = iso(r['Vencimento']); p.push({ n: 'alto', aba: 'Boletos', id: r.ID, t: 'Boleto atrasado' + (moeda(r['Valor']) ? ' — ' + moeda(r['Valor']) : ''), d: 'Venceu em ' + fd(v) + (v ? ' · ' + diasEntre(v, H0) + ' dia(s) de atraso' : '') }); }
    });
    D['Laboratório'].forEach(function(r){
      if (!labAberto(r)) return;
      var pr = iso(r['Previsão de entrega']), at = pr && pr < H0;
      p.push({ n: at ? 'alto' : 'medio', aba: 'Laboratório', id: r.ID, t: (at ? 'Laboratório atrasado: ' : 'No laboratório: ') + (r['Material/Serviço'] || 'trabalho'), d: (r['Laboratório'] ? r['Laboratório'] + ' · ' : '') + (pr ? 'Previsão ' + fd(pr) : 'Sem previsão de entrega') });
    });
    D['Pós-operatório'].forEach(function(r){
      ['1º', '2º'].forEach(function(k){
        var d = iso(r['Data do ' + k + ' contato']);
        if (d && d <= H0 && !igual(r['Status do ' + k + ' contato'], 'Realizado')) p.push({ n: d < H0 ? 'alto' : 'medio', aba: 'Pós-operatório', id: r.ID, t: k + ' contato do pós-operatório pendente', d: 'Previsto para ' + fd(d) });
      });
      if (!igual(r['Retorno agendado?'], 'Sim')) p.push({ n: 'medio', aba: 'Pós-operatório', id: r.ID, t: 'Retorno pós-operatório não agendado', d: 'Cirurgia em ' + fd(r['Data da cirurgia']) });
    });
    D['Orçamentos'].forEach(function(r){
      if (!leadAberto(r)) return;
      var pr = proxLead(r);
      if (pr && pr <= H0) p.push({ n: 'alto', aba: 'Orçamentos', id: r.ID, t: 'Follow-up do lead para hoje', d: (r['Tratamento'] || 'Orçamento') + (moeda(r['Valor do orçamento']) ? ' · ' + moeda(r['Valor do orçamento']) : '') });
    });
    D['Agenda'].forEach(function(r){
      var d = iso(r['Data do atendimento']);
      if (d && d >= H0 && diasEntre(H0, d) <= 7 && (igual(r['Status'], 'Pendente') || !r['Status'])) p.push({ n: 'medio', aba: 'Agenda', id: r.ID, t: 'Confirmar presença no atendimento', d: fd(d) + (r['Horário'] ? ' às ' + hora(r['Horário']) : '') });
    });
    D['Notas'].forEach(function(r){
      if (igual(r['Status'], 'Pendente')) p.push({ n: 'medio', aba: 'Notas', id: r.ID, t: 'Nota pendente', d: String(r['Nota'] || '').slice(0, 90) });
    });
    if (!tel) p.push({ n: 'medio', aba: D.cad ? 'Pacientes' : '', id: D.cad ? D.cad.ID : '', t: 'Sem telefone cadastrado', d: 'Complete o cadastro para facilitar os contatos' });
    p.sort(function(a, b){ return (a.n === 'alto' ? 0 : 1) - (b.n === 'alto' ? 0 : 1); });
    return p;
  }
  function proximos(ev){
    var H0 = hoje();
    return ev.filter(function(e){
      if (e.d < H0) return false;
      if (e.aba === 'Agenda' && desm({ Status: e.st })) return false;
      if (e.aba === 'Boletos' && (e.st === 'Pago' || e.st === 'Cancelado')) return false;
      if (e.aba === 'Pós-operatório' && (e.st === 'Realizado' || !e.st)) return false;
      if (e.aba === 'Notas' && !igual(e.st, 'Pendente')) return false;
      if (e.aba === 'Indicações' || (e.aba === 'Orçamentos' && !e.prox)) return false;
      return true;
    }).sort(function(a, b){ return (a.d + (a.h || '')).localeCompare(b.d + (b.h || '')); }).slice(0, 8);
  }

  /* ---------- HTML ---------- */
  function btnAbrir(aba, id){
    return (aba && id) ? '<button type="button" class="gp2-abrir" onclick="gcPerfilAbrirRegistro(\'' + A(aba) + '\', \'' + A(id) + '\')">Abrir ›</button>' : '';
  }
  function htmlPend(p){
    if (!p.length) return '<div class="gp2-vazio ok">✓ Nenhuma pendência para este paciente.</div>';
    return '<div class="gp2-lista">' + p.map(function(x){
      var tp = TIPOS[x.aba] || TIPOS['Pacientes'];
      return '<div class="gp2-card ' + x.n + '"><span class="ico">' + (x.n === 'alto' ? '!' : H(tp.i)) + '</span><div class="tx"><div class="t">' + H(x.t) + '</div><div class="d">' + H(x.d) + '</div></div>' + btnAbrir(x.aba, x.id) + '</div>';
    }).join('') + '</div>';
  }
  function htmlProx(lst){
    if (!lst.length) return '<div class="gp2-vazio">Nenhum compromisso futuro.</div>';
    var H0 = hoje();
    return '<div class="gp2-lista">' + lst.map(function(e){
      var tp = TIPOS[e.aba], dd = e.d.slice(8, 10), mm = MESES[Number(e.d.slice(5, 7)) - 1];
      var dias = diasEntre(H0, e.d), rel = dias === 0 ? 'Hoje' : (dias === 1 ? 'Amanhã' : 'Em ' + dias + ' dias');
      return '<div class="gp2-card" style="--c:' + tp.c + '"><div class="gp2-quando' + (dias === 0 ? ' hoje' : '') + '"><div class="dd">' + dd + '</div><div class="mm">' + mm + '</div></div><div class="tx"><div class="t">' + H(e.t) + '</div><div class="d">' + H(tp.r + ' · ' + rel + (e.h ? ' · ' + e.h : '')) + '</div></div>' + btnAbrir(e.aba, e.id) + '</div>';
    }).join('') + '</div>';
  }
  function htmlLinha(ev){
    if (!ev.length) return '<div class="gp2-vazio">Ainda não há registros com data para este paciente.</div>';
    var lst = ev.slice().sort(function(a, b){ var x = (a.d + (a.h || '')).localeCompare(b.d + (b.h || '')); return GP.ordem === 'desc' ? -x : x; });
    var out = '', mesAtual = '';
    lst.forEach(function(e){
      var ym = e.d.slice(0, 7);
      if (ym !== mesAtual) {
        if (mesAtual) out += '</div>';
        mesAtual = ym;
        var nomeM = ''; try { nomeM = nomeMes(ym); } catch (x) { nomeM = MESES[Number(ym.slice(5)) - 1] + ' ' + ym.slice(0, 4); }
        out += '<div class="gp2-mes">' + H(nomeM) + '</div><div class="gp2-tl">';
      }
      var tp = TIPOS[e.aba];
      out += '<div class="gp2-ev' + (e.fut ? ' fut' : '') + '" style="--c:' + tp.c + '"><div class="dt"><b>' + e.d.slice(8, 10) + '/' + e.d.slice(5, 7) + '</b>' + H(e.h || '') + '</div>' +
        '<div class="tx"><div class="tp">' + H(tp.r) + '</div><div class="t">' + H(e.t) + '</div>' + (e.s ? '<div class="d">' + H(e.s) + '</div>' : '') + '</div>' +
        '<div class="lado">' + (e.fut ? '<span class="gp2-prev">previsto</span>' : '') + chip(e.st) + btnAbrir(e.aba, e.id) + '</div></div>';
    });
    return out + '</div>';
  }
  function linhaReg(aba, r, titulo, detalhes, status){
    return '<div class="gp2-reg"><div class="tx"><div class="t">' + titulo + '</div><div class="d">' + detalhes.filter(Boolean).map(function(x){ return '<span>' + x + '</span>'; }).join('') + '</div></div>' + chip(status) + btnAbrir(aba, r.ID) + '</div>';
  }
  function ordData(lst, campo){ return lst.slice().sort(function(a, b){ return (iso(b[campo]) || '').localeCompare(iso(a[campo]) || ''); }); }
  function htmlTabela(D, aba){
    var L = D[aba] || [];
    if (!L.length) return '<div class="gp2-vazio">Nenhum registro em ' + H(aba === 'Orçamentos' ? 'Orçamento em aberto' : aba) + '.</div>';
    if (aba === 'Agenda') return ordData(L, 'Data do atendimento').map(function(r){ return linhaReg(aba, r, H(fd(r['Data do atendimento'])) + (r['Horário'] ? ' · ' + H(hora(r['Horário'])) : ''), [H(r['Procedimento'] ? proc(r['Procedimento']) : 'Sem procedimento'), H(r['Duração'] || ''), H(r['Observações'] || '')], r['Status'] || 'Pendente'); }).join('');
    if (aba === 'Boletos') return ordData(L, 'Vencimento').map(function(r){ return linhaReg(aba, r, H(moeda(r['Valor']) || 'Valor não informado'), ['Vencimento ' + H(fd(r['Vencimento'])), iso(r['Data do pagamento']) ? 'Pago em ' + H(fd(r['Data do pagamento'])) : '', iso(r['Último contato']) ? 'Último contato ' + H(fd(r['Último contato'])) : '', H(r['Observações'] || '')], atrasado(r) ? 'Atrasado' : (r['Status'] || 'Pendente')); }).join('');
    if (aba === 'Laboratório') return ordData(L, 'Data de envio').map(function(r){ return linhaReg(aba, r, H(r['Material/Serviço'] || 'Trabalho'), [H(r['Laboratório'] || ''), 'Envio ' + H(fd(r['Data de envio'])), 'Previsão ' + H(fd(r['Previsão de entrega'])), iso(r['Data de recebimento']) ? 'Recebido ' + H(fd(r['Data de recebimento'])) : ''], r['Status']); }).join('');
    if (aba === 'Pós-operatório') return ordData(L, 'Data da cirurgia').map(function(r){ return linhaReg(aba, r, H(r['Procedimento'] ? proc(r['Procedimento']) : 'Cirurgia') + ' · ' + H(fd(r['Data da cirurgia'])), ['1º contato ' + H(fd(r['Data do 1º contato'])) + ' (' + H(r['Status do 1º contato'] || 'Pendente') + ')', '2º contato ' + H(fd(r['Data do 2º contato'])) + ' (' + H(r['Status do 2º contato'] || 'Pendente') + ')'], 'Retorno: ' + (r['Retorno agendado?'] || 'Não')); }).join('');
    if (aba === 'Orçamentos') return ordData(L, 'Data da avaliação').map(function(r){ var p = leadAberto(r) ? proxLead(r) : ''; return linhaReg(aba, r, H(r['Tratamento'] || 'Orçamento') + (moeda(r['Valor do orçamento']) ? ' · ' + H(moeda(r['Valor do orçamento'])) : ''), [r['Resultado'] === 'Fechou' ? '<b>' + (r['Status'] === 'Concluído' ? 'Tratamento feito' : 'Tratamento a fazer') + '</b>' : '', 'Avaliação ' + H(fd(r['Data da avaliação'])), leadAberto(r) ? H(r['Etapa do follow-up'] || '') : '', p ? 'Próximo contato ' + H(fd(p)) : '', r['Objeção do paciente'] ? 'Objeção: ' + H(r['Objeção do paciente']) : ''], r['Resultado'] || 'Em aberto'); }).join('');
    if (aba === 'Indicações') return ordData(L, 'Data do contato').map(function(r){
      var outro = r._papel === 'indicado' ? r['Paciente'] : r['Indicado'];
      var tit = r._papel === 'indicado' ? 'Indicado(a) por ' : (r['Indicado'] ? 'Indicou ' : 'Conversa sobre indicação');
      return linhaReg(aba, r, H(tit) + (outro ? '<span class="gc-pac-link" data-gc-pac="' + A(nomePaciente(outro)) + '">' + H(nomePaciente(outro)) + '</span>' : ''), [iso(r['Data do contato']) ? H(fd(r['Data do contato'])) : '', r['Compareceu?'] ? 'Compareceu: ' + H(r['Compareceu?']) : '', r['Fechou?'] ? 'Fechou: ' + H(r['Fechou?']) : '', H(moeda(r['Valor do tratamento']))], r['Status']);
    }).join('');
    if (aba === 'Notas') return ordData(L, 'Data').map(function(r){ return linhaReg(aba, r, H(String(r['Nota'] || '').slice(0, 200)), [H(fd(r['Data'])) + (r['Horário'] ? ' ' + H(hora(r['Horário'])) : ''), H(r['Aviso'] || '')], r['Status']); }).join('');
    return '';
  }

  /* ---------- resumo: um cartão por assunto, só a informação mais recente ---------- */
  function fdc(v){ var i = iso(v); if (!i) return '—'; var f = formatarData(i); return i.slice(0, 4) === hoje().slice(0, 4) ? f.slice(0, 5) : f; }
  function ultimo(lst, campo){ return ordData(lst, campo)[0] || null; }
  function cartao(aba, rot, ico, cor, selo, corSelo, t, d, total, rotMais){
    var pode = total > 0;
    return '<button type="button" class="gp2-res" style="--c:' + cor + '"' + (pode ? ' onclick="gcPerfilVer(\'' + A(aba) + '\')"' : ' disabled') + '>' +
      '<span class="gp2-res-top"><span class="ico">' + H(ico) + '</span><span class="rot">' + H(rot) + '</span>' + (selo ? '<span class="gp2-selo ' + corSelo + '">' + H(selo) + '</span>' : '') + '</span>' +
      '<span class="t">' + H(t) + '</span>' + (d ? '<span class="d">' + H(d) + '</span>' : '') +
      (pode ? '<span class="mais">' + H(rotMais || (total > 1 ? 'Ver todos (' + total + ')' : 'Ver detalhes')) + ' ›</span>' : '') + '</button>';
  }
  function htmlResumo(D, pend, futAg, ev){
    var H0 = hoje(), c = [];
    /* Pendências */
    var urg = pend.filter(function(p){ return p.n === 'alto'; }).length;
    c.push(cartao('pend', 'Pendências', '!', urg ? 'var(--red)' : '#2A9D6F', pend.length ? (urg ? 'Urgente' : 'Atenção') : 'Tudo certo', pend.length ? (urg ? 'vermelho' : 'laranja') : 'verde',
      pend.length ? pend[0].t : 'Nenhuma pendência', pend.length ? pend[0].d : '', pend.length, pend.length > 1 ? 'Ver todas (' + pend.length + ')' : 'Ver detalhes'));
    /* Agenda: próximo atendimento; se não houver, o último */
    var tpA = TIPOS['Agenda'], ag = D['Agenda'];
    if (futAg) c.push(cartao('Agenda', 'Agenda', tpA.i, tpA.c, 'Agendado', '', 'Próximo: ' + fdc(futAg['Data do atendimento']) + (futAg['Horário'] ? ' às ' + hora(futAg['Horário']) : ''), futAg['Procedimento'] ? proc(futAg['Procedimento']) : (futAg['Status'] || 'Pendente'), ag.length));
    else {
      var ua = ultimo(ag.filter(function(r){ return !desm(r) && iso(r['Data do atendimento']) && iso(r['Data do atendimento']) <= H0; }), 'Data do atendimento');
      c.push(cartao('Agenda', 'Agenda', tpA.i, tpA.c, 'Sem horário futuro', 'cinza', ua ? 'Último: ' + fdc(ua['Data do atendimento']) : 'Nenhum atendimento', ua ? [ua['Procedimento'] ? proc(ua['Procedimento']) : '', ua['Status'] || ''].filter(Boolean).join(' · ') : '', ag.length));
    }
    /* Boletos: só a situação (atrasado / em dia / quitado) */
    var bo = D['Boletos'];
    if (bo.length) {
      var tpB = TIPOS['Boletos'], ab = bo.filter(function(r){ return !pago(r); });
      var atr = ab.filter(atrasado).sort(function(a, b){ return (iso(a['Vencimento']) || '').localeCompare(iso(b['Vencimento']) || ''); });
      var aVencer = ab.filter(function(r){ return !atrasado(r); }).sort(function(a, b){ return (iso(a['Vencimento']) || '9').localeCompare(iso(b['Vencimento']) || '9'); });
      if (atr.length) c.push(cartao('Boletos', 'Boletos', tpB.i, 'var(--red)', 'Atrasado', 'vermelho', 'Vencido desde ' + fdc(atr[0]['Vencimento']), moeda(atr[0]['Valor']), bo.length));
      else if (aVencer.length) c.push(cartao('Boletos', 'Boletos', tpB.i, tpB.c, 'Em dia', 'verde', 'Próximo vencimento: ' + fdc(aVencer[0]['Vencimento']), moeda(aVencer[0]['Valor']), bo.length));
      else { var up = ultimo(bo, 'Data do pagamento'); c.push(cartao('Boletos', 'Boletos', tpB.i, tpB.c, 'Quitado', 'verde', 'Nenhum boleto em aberto', up && iso(up['Data do pagamento']) ? 'Último pagamento em ' + fdc(up['Data do pagamento']) : '', bo.length)); }
    }
    /* Pós-operatório: última cirurgia e se o retorno está agendado */
    if (D['Pós-operatório'].length) {
      var tpP = TIPOS['Pós-operatório'], uc = ultimo(D['Pós-operatório'], 'Data da cirurgia'), ret = igual(uc['Retorno agendado?'], 'Sim');
      var contato = '';
      ['1º', '2º'].forEach(function(k){ if (!contato && iso(uc['Data do ' + k + ' contato']) && !igual(uc['Status do ' + k + ' contato'], 'Realizado')) contato = k + ' contato: ' + fdc(uc['Data do ' + k + ' contato']); });
      c.push(cartao('Pós-operatório', 'Cirurgia', tpP.i, tpP.c, ret ? 'Retorno agendado' : 'Retorno não agendado', ret ? 'verde' : 'laranja',
        (uc['Procedimento'] ? proc(uc['Procedimento']) : 'Cirurgia') + ' · ' + fdc(uc['Data da cirurgia']), contato || 'Contatos pós-operatórios em dia', D['Pós-operatório'].length));
    }
    /* Laboratório: último trabalho */
    if (D['Laboratório'].length) {
      var tpL = TIPOS['Laboratório'], ul = ultimo(D['Laboratório'], 'Data de envio'), abL = labAberto(ul), prL = iso(ul['Previsão de entrega']), atL = abL && prL && prL < H0;
      c.push(cartao('Laboratório', 'Laboratório', tpL.i, tpL.c, abL ? (atL ? 'Atrasado' : 'No laboratório') : (igual(ul['Status'], 'Cancelado') ? 'Cancelado' : 'Recebido'), abL ? (atL ? 'vermelho' : 'laranja') : 'verde',
        ul['Material/Serviço'] || 'Trabalho', [ul['Laboratório'] || '', abL ? (prL ? 'Previsão ' + fdc(prL) : 'Sem previsão') : (iso(ul['Data de recebimento']) ? 'Recebido ' + fdc(ul['Data de recebimento']) : '')].filter(Boolean).join(' · '), D['Laboratório'].length));
    }
    /* Leads / orçamentos: o último */
    if (D['Orçamentos'].length) {
      var tpO = TIPOS['Orçamentos'], uo = ultimo(D['Orçamentos'], 'Data da avaliação'), abO = leadAberto(uo), pO = abO ? proxLead(uo) : '';
      c.push(cartao('Orçamentos', 'Orçamento', tpO.i, tpO.c, uo['Resultado'] || 'Em aberto', abO ? 'laranja' : (uo['Resultado'] === 'Fechou' ? 'verde' : 'cinza'),
        (uo['Tratamento'] || 'Orçamento') + (moeda(uo['Valor do orçamento']) ? ' · ' + moeda(uo['Valor do orçamento']) : ''), pO ? 'Próximo contato ' + fdc(pO) : 'Avaliação ' + fdc(uo['Data da avaliação']), D['Orçamentos'].length));
    }
    /* Indicações: a última */
    if (D['Indicações'].length) {
      var tpI = TIPOS['Indicações'], ui = ultimo(D['Indicações'], 'Data do contato');
      var tI = ui._papel === 'indicado' ? 'Indicado(a) por ' + nomePaciente(ui['Paciente']) : (ui['Indicado'] ? 'Indicou ' + nomePaciente(ui['Indicado']) : 'Conversa sobre indicação');
      c.push(cartao('Indicações', 'Indicação', tpI.i, tpI.c, ui['Status'] || '', 'cinza', tI, iso(ui['Data do contato']) ? fdc(ui['Data do contato']) : '', D['Indicações'].length));
    }
    /* Notas: a última */
    if (D['Notas'].length) {
      var tpN = TIPOS['Notas'], un = ultimo(D['Notas'], 'Data'), txt = String(un['Nota'] || '');
      c.push(cartao('Notas', 'Nota', tpN.i, tpN.c, un['Status'] || '', igual(un['Status'], 'Pendente') ? 'laranja' : 'cinza', txt.length > 90 ? txt.slice(0, 90) + '…' : txt, fdc(un['Data']), D['Notas'].length));
    }
    return '<div class="gp2-resumo">' + c.join('') + '</div>' +
      (ev.length ? '<button type="button" class="gp2-btn gp2-tudo" onclick="gcPerfilVer(\'linha\')">Ver linha do tempo completa (' + ev.length + ')</button>' : '');
  }

  function render(){
    var ov = document.getElementById('gcPerfilOv'); if (!ov || !GP.aberto) return;
    var nome = GP.nome, D = coletar(nome), tel = telefone(D, nome);
    var ev = eventos(D), pend = pendencias(D, tel), prox = proximos(ev), H0 = hoje();
    var ini = nome.split(/\s+/).filter(Boolean); ini = ((ini[0] || '?')[0] + (ini.length > 1 ? ini[ini.length - 1][0] : '')).toUpperCase();
    var nasc = D.cad && iso(D.cad['Data de nascimento']), id = nasc ? idade(nasc) : '';
    var atend = D['Agenda'].filter(function(r){ var d = iso(r['Data do atendimento']); return d && d <= H0 && !desm(r); });
    var comp = atend.filter(function(r){ return igual(r['Status'], 'Compareceu'); }).length, falt = atend.filter(function(r){ return igual(r['Status'], 'Faltou'); }).length;
    var futAg = D['Agenda'].filter(function(r){ var d = iso(r['Data do atendimento']); return d && d >= H0 && !desm(r); }).sort(function(a, b){ return (iso(a['Data do atendimento']) + (a['Horário'] || '')).localeCompare(iso(b['Data do atendimento']) + (b['Horário'] || '')); })[0];
    var abertos = D['Boletos'].filter(function(r){ return !pago(r); }), somaAb = abertos.reduce(function(s, r){ return s + num(r['Valor']); }, 0), nAtr = abertos.filter(atrasado).length;
    var urg = pend.filter(function(p){ return p.n === 'alto'; }).length;
    var leadAb = D['Orçamentos'].some(leadAberto);
    var primeira = ev.filter(function(e){ return !e.fut; }).map(function(e){ return e.d; }).sort()[0];

    var sit = (typeof gcSituacaoPessoa === 'function') ? gcSituacaoPessoa(nome) : '';
    var selos = (sit === 'lead' ? '<span class="gp2-selo laranja">Lead: ainda não fechou</span>' :
      (D.cad ? '<span class="gp2-selo verde">Paciente cadastrado</span>' : '<span class="gp2-selo cinza">Fora do cadastro de Pacientes</span>')) +
      (leadAb ? '<span class="gp2-selo laranja">Orçamento em aberto</span>' : '') +
      (D['Orçamentos'].some(function(r){ return r['Resultado'] === 'Fechou'; }) ? '<span class="gp2-selo">Fechou tratamento</span>' : '') +
      (D['Pós-operatório'].length ? '<span class="gp2-selo">Pós-operatório</span>' : '');
    var meta = (tel ? '<span class="gp2-tel" title="Clique para copiar o contato" onclick="copiarContatoTexto(\'' + A(tel) + '\')">📞 <b>' + H(tel) + '</b></span>' : '<span>Sem telefone</span>') +
      (nasc ? '<span>🎂 <b>' + H(fd(nasc)) + '</b>' + (id !== '' ? ' · ' + id + ' anos' : '') + '</span>' : '') +
      (primeira ? '<span>Primeiro registro: <b>' + H(fd(primeira)) + '</b></span>' : '');
    var botoes = (sit === 'lead' ? '<button type="button" class="gp2-btn" title="Fechou tratamento: confirmar como paciente" onclick="gcConfirmarPaciente(\'' + A(nome) + '\', \'' + A(tel || '') + '\')">✓ Virou paciente</button>' : '') +
      (D.cad ? '<button type="button" class="gp2-btn" onclick="gcPerfilAbrirRegistro(\'Pacientes\', \'' + A(D.cad.ID) + '\')">✎ Editar cadastro</button>' : '<button type="button" class="gp2-btn" onclick="gcPerfilCadastrar()">＋ Cadastrar</button>') +
      '<button type="button" class="gp2-btn pri" onclick="gcPerfilAgendar()">▦ Agendar</button>' +
      '<button type="button" class="gp2-x" title="Fechar (Esc)" aria-label="Fechar" onclick="gcFecharPerfilPaciente()">×</button>';

    var kpis = '<div class="gp2-kpis">' +
      '<div class="gp2-kpi"><div class="r">Atendimentos</div><div class="v">' + atend.length + '</div><div class="s">' + comp + ' compareceu · ' + falt + ' falta(s)</div></div>' +
      '<div class="gp2-kpi"><div class="r">Próximo atendimento</div><div class="v">' + (futAg ? H(fd(futAg['Data do atendimento']).slice(0, 5)) + (futAg['Horário'] ? ' · ' + H(hora(futAg['Horário'])) : '') : '—') + '</div><div class="s">' + (futAg ? H(futAg['Procedimento'] ? proc(futAg['Procedimento']) : (futAg['Status'] || 'Pendente')) : 'Nada agendado') + '</div></div>' +
      '<div class="gp2-kpi' + (nAtr ? ' alerta' : '') + '"><div class="r">Em aberto</div><div class="v">' + H(formatarMoeda(somaAb)) + '</div><div class="s">' + abertos.length + ' boleto(s)' + (nAtr ? ' · ' + nAtr + ' atrasado(s)' : '') + '</div></div>' +
      '<div class="gp2-kpi' + (urg ? ' alerta' : '') + '"><div class="r">Pendências</div><div class="v">' + pend.length + '</div><div class="s">' + (urg ? urg + ' urgente(s)' : 'Nada urgente') + '</div></div>' +
      '</div>';

    var tabs = '<div class="gp2-tabs">' + ABAS_PERFIL.map(function(t){
      var n = t[0] === 'linha' ? ev.length : (t[0] === 'pend' ? pend.length : (D[t[0]] || []).length);
      return '<button type="button" class="gp2-tab' + (GP.aba === t[0] ? ' on' : '') + '"' + (t[0] !== 'linha' && t[0] !== 'pend' && !n ? ' disabled' : '') + ' onclick="gcPerfilAba(\'' + A(t[0]) + '\')">' + H(t[1]) + '<span class="n">' + n + '</span></button>';
    }).join('') + (GP.aba === 'linha' && ev.length ? '<button type="button" class="gp2-tab gp2-ordem" onclick="gcPerfilOrdem()">' + (GP.ordem === 'desc' ? '↓ Mais recentes' : '↑ Mais antigos') + '</button>' : '') + '</div>';
    var conteudo = GP.aba === 'linha' ? htmlLinha(ev) : (GP.aba === 'pend' ? htmlPend(pend) + '<section class="gp2-sec" style="margin-top:18px"><h3>Próximos compromissos <span class="n">' + prox.length + '</span></h3>' + htmlProx(prox) + '</section>' : htmlTabela(D, GP.aba));
    var corpoHTML = GP.ver
      ? '<div class="gp2-volta"><button type="button" class="gp2-btn" onclick="gcPerfilResumo()">‹ Voltar ao resumo</button></div>' + tabs + conteudo
      : htmlResumo(D, pend, futAg, ev);

    var corpoAnt = ov.querySelector('.gp2-corpo'), rolagem = corpoAnt ? corpoAnt.scrollTop : 0;
    ov.innerHTML = '<aside class="gp2" role="dialog" aria-modal="true" aria-label="Perfil do paciente">' +
      '<header class="gp2-head"><div class="gp2-av">' + H(ini) + '</div><div class="gp2-id"><div class="gp2-nome">' + H(nome) + '</div><div class="gp2-meta">' + meta + '</div><div class="gp2-selos">' + selos + '</div></div><div class="gp2-hbtns">' + botoes + '</div></header>' +
      '<div class="gp2-corpo"><section class="gp2-sec">' + corpoHTML + '</section>' +
      '<div class="gp2-aviso">Os registros são ligados pelo nome do paciente em cada aba.</div>' +
      '</div></aside>';
    var corpo = ov.querySelector('.gp2-corpo'); if (corpo) corpo.scrollTop = rolagem;
  }

  window.gcAbrirPerfilPaciente = function(nome){
    nome = nomePaciente(nome);
    if (!nome) return;
    try { if (typeof fecharMenuStatus === 'function') fecharMenuStatus(); } catch (e) {}
    var ov = document.getElementById('gcPerfilOv');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'gcPerfilOv'; ov.className = 'gp2-ov';
      ov.addEventListener('click', function(e){ if (e.target === ov) window.gcFecharPerfilPaciente(); });
      document.body.appendChild(ov);
    }
    var trocou = GP.nome !== nome, reabriu = !GP.aberto;
    GP.nome = nome; GP.aberto = true;
    if (trocou || reabriu) { GP.aba = 'linha'; GP.ver = false; ov.innerHTML = ''; }
    render();
    var c = ov.querySelector('.gp2-corpo'); if (c && trocou) c.scrollTop = 0;
    document.body.classList.add('gp2-lock');
    requestAnimationFrame(function(){ ov.classList.add('show'); });
  };
  window.gcFecharPerfilPaciente = function(){
    var ov = document.getElementById('gcPerfilOv');
    GP.aberto = false;
    document.body.classList.remove('gp2-lock');
    if (ov) ov.classList.remove('show');
  };
  window.gcPerfilAba = function(aba){ GP.aba = aba; render(); };
  /* resumo → detalhe de um assunto, e volta */
  function topo(){ var c = document.querySelector('#gcPerfilOv .gp2-corpo'); if (c) c.scrollTop = 0; }
  window.gcPerfilVer = function(aba){ GP.aba = aba; GP.ver = true; render(); topo(); };
  window.gcPerfilResumo = function(){ GP.ver = false; render(); topo(); };
  window.gcPerfilOrdem = function(){ GP.ordem = GP.ordem === 'desc' ? 'asc' : 'desc'; render(); };
  window.gcPerfilAbrirRegistro = function(aba, id){ window.gcFecharPerfilPaciente(); abrirRegistroDireto(aba, id); };
  window.gcPerfilCadastrar = function(){
    var nome = GP.nome, D = coletar(nome), tel = telefone(D, nome);
    window.gcFecharPerfilPaciente(); abrirPagina('Pacientes'); abrirModal(null, { 'Paciente': nome, 'Telefone': tel });
  };
  window.gcPerfilAgendar = function(){
    var nome = GP.nome, D = coletar(nome), tel = telefone(D, nome);
    window.gcFecharPerfilPaciente(); abrirPagina('Agenda'); abrirAgendamentoNovo({ 'Paciente': nome, 'Telefone': tel });
  };
  /* atributo para deixar um nome clicável */
  window.gcLinkPac = function(nome, html){
    var n = nomePaciente(nome);
    return n ? '<span class="gc-pac-link" data-gc-pac="' + A(n) + '" title="Ver perfil do paciente">' + html + '</span>' : html;
  };

  document.addEventListener('click', function(e){
    var el = e.target && e.target.closest ? e.target.closest('[data-gc-pac]') : null;
    if (!el) return;
    var nome = el.getAttribute('data-gc-pac'); if (!nome) return;
    // Celular: com o cartão da agenda fechado, tocar no nome só abre os detalhes (celular.js)
    if (window.matchMedia('(max-width: 700px)').matches && el.closest('#agendaGrade .ag-item:not(.aberto)')) return;
    e.preventDefault(); e.stopPropagation();
    window.gcAbrirPerfilPaciente(nome);
  }, true);
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && GP.aberto && !document.querySelector('.modal-overlay.show, .dlg-fundo')) { if (GP.ver) window.gcPerfilResumo(); else window.gcFecharPerfilPaciente(); } });

  /* quando os dados recarregam, o perfil aberto se atualiza sozinho */
  var adOrig = window.atualizarDashboard;
  if (typeof adOrig === 'function') window.atualizarDashboard = function(){ var r = adOrig.apply(this, arguments); if (GP.aberto) { try { render(); } catch (e) { console.error(e); } } return r; };
})();
