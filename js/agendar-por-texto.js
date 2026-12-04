  // ===== Agendar / desmarcar / remarcar por texto ou voz =====
  const gcDiaTxt = (iso) => iso.split('-').reverse().join('/').slice(0, 5);
  const gcDow = (iso) => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d, 12).getDay(); };

  async function gcLerEscala() {
    let escala = { turnos: gcTURNOS_PADRAO_SRV, dias: gcDIAS_ESCALA_PADRAO_SRV };
    const r = await window.gcSb.from('checklist').select('data,item').eq('data', '9999-12-31').limit(50);
    ((r && r.data) || []).forEach(x => {
      if (String(x.item).indexOf('escala:') !== 0) return;
      try { const e = JSON.parse(String(x.item).slice(7)); if (e && e.turnos && e.dias) escala = e; } catch (e) { /* mantém */ }
    });
    return escala;
  }

  async function gcLocalizarPaciente(nome) {
    const tk = gcTokensNomeSrv(nome);
    if (!tk.length) return { tipo: 'novo' };
    const lista = gcOk(await window.gcSb.from('pacientes').select('paciente,telefone').limit(5000), 'Pacientes').data || [];
    const achados = [];
    for (const p of lista) {
      const pk = gcTokensNomeSrv(p.paciente);
      if (!pk.length) continue;
      const tku = gcUneTokens(tk, pk);
      if (pk.join(' ') === tku.join(' ')) return { tipo: 'existe', paciente: p };
      if (pk[0] !== tku[0]) continue;
      if (tku.length === 1) { achados.push(p); continue; }
      const curto = pk.length <= tku.length ? pk : tku, longo = pk.length <= tku.length ? tku : pk;
      if (curto.length >= 2 && curto.every(t => longo.indexOf(t) >= 0)) achados.push(p);
    }
    if (achados.length === 1) return { tipo: 'existe', paciente: achados[0] };
    if (achados.length > 1) return { tipo: 'ambiguo', paciente: null, opcoes: achados.slice(0, 3).map(a => String(a.paciente)) };
    return { tipo: 'novo' };
  }

  async function gcMarcarRetornoPosOp(nome, dataISO) {
    const achado = await gcAcharPosOp(nome, dataISO, false);
    return achado ? gcDefinirRetornoPosOp(achado, 'Sim') : null;
  }

  async function gcTentarAlterar(nota, pedido) {
    const sb = window.gcSb;
    const rev = (aviso, estado) => ({ campos: { 'Agendamento': estado || 'Revisar', 'Aviso': aviso, 'Status': 'Pendente', 'Agenda ID': '' }, agenda: null, mensagem: aviso });
    const nome = String(pedido.nome || '').trim();
    if (!gcTokensNomeSrv(nome).length) return null;
    const pac = await gcLocalizarPaciente(nome);
    if (pac.tipo === 'novo') return null;
    if (pac.tipo === 'ambiguo') return rev('Há mais de um paciente parecido com "' + nome + '": ' + pac.opcoes.join(', ') + '. Escreva o nome completo e toque em "Tentar de novo".');
    const nomeFinal = String(pac.paciente.paciente).trim().toUpperCase();
    const desmarcar = pedido.acao === 'desmarcar';
    const dataNota = gcISO(nota['Data']) || '';
    const minNota = gcMinutosSrv(nota['Horário']);
    const hojeISO = gcHojeISO(0);
    const todos = (gcOk(await sb.from('agenda').select('id,data_atendimento,horario,paciente,status,duracao,procedimento').gte('data_atendimento', hojeISO).limit(5000), 'Agenda').data) || [];
    let cand = todos.map(r => ({ r: r, d: r.data_atendimento || '' }))
      .filter(x => x.d >= hojeISO && ['Cancelado', 'Desmarcou', 'Compareceu', 'Faltou'].indexOf(String(x.r.status || '').trim()) < 0 && gcMesmoPaciente(x.r.paciente, nomeFinal));
    if (!cand.length) return rev('Não achei agendamento futuro de ' + nomeFinal + ' na Agenda.');
    if (desmarcar && dataNota) {
      cand = cand.filter(x => x.d === dataNota);
      if (!cand.length) return rev('Não achei agendamento de ' + nomeFinal + ' em ' + gcDiaTxt(dataNota) + '.');
      if (minNota >= 0 && cand.length > 1) { const f = cand.filter(x => Math.floor(gcMinutosSrv(x.r.horario) / 30) * 30 === Math.floor(minNota / 30) * 30); if (f.length) cand = f; }
    }
    cand.sort((a, b) => (a.d + gcHoraSrv(Math.max(0, gcMinutosSrv(a.r.horario)))).localeCompare(b.d + gcHoraSrv(Math.max(0, gcMinutosSrv(b.r.horario)))));
    const alvo = cand[0];
    const antes = gcNOMES_DIA_SRV[gcDow(alvo.d)] + ' ' + gcDiaTxt(alvo.d) + ' às ' + gcHoraAmigavelSrv(gcMinutosSrv(alvo.r.horario));
    const extraOutros = cand.length > 1 && !(desmarcar && dataNota) ? ' (havia mais de um agendamento; usei o mais próximo)' : '';

    if (desmarcar) {
      gcOk(await sb.from('agenda').update({ status: 'Desmarcou', desmarcado_em: hojeISO }).eq('id', alvo.r.id), 'Agenda');
      const posop = await gcRegraPosOpAgenda({ 'Status': 'Desmarcou', 'Data do atendimento': alvo.d, 'Paciente': nomeFinal });
      const aviso = 'Desmarcado: ' + nomeFinal + ', ' + antes + '.' + extraOutros + (posop ? ' Pós-operatório: retorno voltou para "Não".' : '');
      return { campos: { 'Agendamento': 'Desmarcado', 'Aviso': aviso, 'Status': 'Feita', 'Agenda ID': alvo.r.id, 'Pós-op ID': '' }, agenda: null, agendaAtualizada: { id: alvo.r.id, campos: { 'Status': 'Desmarcou', 'Desmarcado em': hojeISO } }, posop: posop, mensagem: aviso };
    }

    const novaData = dataNota || alvo.d;
    const minAtual = gcMinutosSrv(alvo.r.horario);
    const novaMin = minNota >= 0 ? minNota : minAtual;
    if (novaMin < 0) return rev('Faltou a hora para remarcar ' + nomeFinal + '. Edite a nota e toque em "Tentar de novo".');
    if (!dataNota && minNota < 0) return rev('Faltou o novo dia e/ou a nova hora para remarcar ' + nomeFinal + '. Ex.: "remarcar ' + nomeFinal.toLowerCase() + ' para sexta às 10h".');
    if (novaData < hojeISO) return rev('A data ' + novaData.split('-').reverse().join('/') + ' já passou.');
    if (novaData === alvo.d && novaMin === minAtual) return rev(nomeFinal + ' já está marcado(a) nesse horário.');
    const slot = Math.floor(novaMin / 30) * 30;
    const dm = gcDuracaoEmMinutosSrv(alvo.r.duracao);
    const nBlocos = gcBlocosDaDuracaoSrv(dm > 30 ? dm : 0);
    const exclusivoR = dm > 30 || gcEhOrtoSrv(alvo.r.procedimento);
    const doDia = (gcOk(await sb.from('agenda').select('id,horario,status,duracao,procedimento').eq('data_atendimento', novaData).limit(2000), 'Agenda').data) || [];
    const contagem = {};
    doDia.forEach(r => {
      if (r.id === alvo.r.id || gcDesmarcado(r.status)) return;
      const m = gcMinutosSrv(r.horario);
      if (m < 0) return;
      const s0 = Math.floor(m / 30) * 30, dr = gcDuracaoEmMinutosSrv(r.duracao);
      if (dr > 30 || gcEhOrtoSrv(r.procedimento)) { for (let b = 0; b < gcBlocosDaDuracaoSrv(dr); b++) contagem[s0 + b * 30] = gcVAGAS_POR_HORARIO; }
      else contagem[s0] = (contagem[s0] || 0) + 1;
    });
    let cabe = true;
    for (let b = 0; b < nBlocos; b++) { const x = slot + b * 30, c = contagem[x] || 0; if (exclusivoR ? c !== 0 : c >= gcVAGAS_POR_HORARIO) cabe = false; }
    const depois = gcNOMES_DIA_SRV[gcDow(novaData)] + ' ' + gcDiaTxt(novaData) + ' às ' + gcHoraAmigavelSrv(novaMin);
    if (!cabe) return rev('Não consegui remarcar ' + nomeFinal + ': ' + depois + ' não tem vaga' + (exclusivoR ? ' para ' + (dm > 30 ? gcRotuloDuracaoSrv(dm) : '30 min') : '') + '. O agendamento continua em ' + antes + '.', 'Sem vaga');
    gcOk(await sb.from('agenda').update({ data_atendimento: novaData, horario: gcHoraSrv(novaMin) }).eq('id', alvo.r.id), 'Agenda');
    const aviso = 'Remarcado: ' + nomeFinal + ' de ' + antes + ' para ' + depois + '.' + extraOutros;
    return { campos: { 'Agendamento': 'Remarcado', 'Aviso': aviso, 'Status': 'Feita', 'Agenda ID': alvo.r.id, 'Pós-op ID': '' }, agenda: null, agendaAtualizada: { id: alvo.r.id, campos: { 'Data do atendimento': novaData, 'Horário': gcHoraSrv(novaMin) } }, posop: null, mensagem: aviso };
  }

  async function gcTentarAgendar(nota, pedido, confirmarNovo) {
    const sb = window.gcSb;
    const rev = (aviso) => ({ campos: { 'Agendamento': 'Revisar', 'Aviso': aviso, 'Status': 'Pendente', 'Agenda ID': '' }, agenda: null, mensagem: aviso });
    const nome = String(pedido.nome || '').trim();
    const dataISO = gcISO(nota['Data']) || '';
    const minutos = gcMinutosSrv(nota['Horário']);
    if (!gcTokensNomeSrv(nome).length) return rev('Não entendi o nome do paciente. Ex.: "agendar Maria Silva segunda às 8h".');
    if (!dataISO || minutos < 0) {
      const falta = !dataISO && minutos < 0 ? 'o dia e a hora' : (!dataISO ? 'o dia' : 'a hora');
      return rev('Faltou ' + falta + ' para agendar ' + nome.toUpperCase() + '. Edite a nota e toque em "Tentar de novo".');
    }
    if (dataISO < gcHojeISO(0)) return rev('A data ' + dataISO.split('-').reverse().join('/') + ' já passou.');
    const [a, mes, d] = dataISO.split('-').map(Number);
    const dow = new Date(a, mes - 1, d, 12).getDay();
    const slot = Math.floor(minutos / 30) * 30;
    const quando = gcNOMES_DIA_SRV[dow] + ' ' + String(d).padStart(2, '0') + '/' + String(mes).padStart(2, '0') + ' às ' + gcHoraAmigavelSrv(minutos);

    const doDia = ((gcOk(await sb.from('agenda').select('horario,paciente,status,duracao,procedimento').eq('data_atendimento', dataISO).limit(2000), 'Agenda').data) || []).filter(r => !gcDesmarcado(r.status));
    const contagem = {};
    doDia.forEach(r => {
      const m = gcMinutosSrv(r.horario);
      if (m < 0) return;
      const s0 = Math.floor(m / 30) * 30, dm = gcDuracaoEmMinutosSrv(r.duracao);
      if (dm > 30 || gcEhOrtoSrv(r.procedimento)) { for (let b = 0; b < gcBlocosDaDuracaoSrv(dm); b++) contagem[s0 + b * 30] = gcVAGAS_POR_HORARIO; }
      else contagem[s0] = (contagem[s0] || 0) + 1;
    });
    const duracao = pedido.duracao > 30 ? pedido.duracao : 0;
    const orto = gcEhOrtoSrv(pedido.procedimento);
    const exclusivo = duracao > 0 || orto;
    const rotDur = duracao ? gcRotuloDuracaoSrv(duracao) : (orto ? '30 min' : '');
    const nBlocos = gcBlocosDaDuracaoSrv(duracao);
    const blocosDe = (ini) => { const l = []; for (let b = 0; b < nBlocos; b++) l.push(ini + b * 30); return l; };
    const cabe = (ini) => blocosDe(ini).every(x => (exclusivo ? (contagem[x] || 0) === 0 : (contagem[x] || 0) < gcVAGAS_POR_HORARIO));
    const periodo = exclusivo ? gcHoraAmigavelSrv(slot) + ' às ' + gcHoraAmigavelSrv(slot + nBlocos * 30) : '';
    const semVaga = async (motivo) => {
      const sug = Object.keys(gcSlotsDaEscala(await gcLerEscala(), dow)).map(Number).filter(cabe)
        .sort((x, y) => Math.abs(x - slot) - Math.abs(y - slot)).slice(0, 3).sort((x, y) => x - y)
        .map(s0 => gcHoraAmigavelSrv(s0) + (!exclusivo && (contagem[s0] || 0) === 1 ? ' (1 vaga)' : ' (livre)'));
      const aviso = motivo + (sug.length ? ' Horários com vaga neste dia' + (exclusivo ? ' para ' + rotDur : '') + ': ' + sug.join(', ') + '.' : ' Não há outros horários com vaga neste dia.');
      return { campos: { 'Agendamento': 'Sem vaga', 'Aviso': aviso, 'Status': 'Pendente', 'Agenda ID': '' }, agenda: null, mensagem: aviso };
    };
    if (exclusivo) {
      if (!cabe(slot)) return semVaga('O período de ' + quando + ' por ' + rotDur + ' (' + periodo + ') não está livre: já há paciente nele.');
    } else if ((contagem[slot] || 0) >= gcVAGAS_POR_HORARIO) {
      return semVaga('O horário de ' + quando + ' já está completamente preenchido' + (doDia.some(r => gcDuracaoEmMinutosSrv(r.duracao) > 30 || gcEhOrtoSrv(r.procedimento)) ? '.' : ' (2 pacientes).'));
    }

    const pac = await gcLocalizarPaciente(nome);
    if (pac.tipo === 'ambiguo') return rev('Há mais de um paciente parecido com "' + nome + '": ' + pac.opcoes.join(', ') + '. Escreva o nome completo e toque em "Tentar de novo".');
    const alvoNome = pac.tipo === 'existe' ? gcTokensNomeSrv(pac.paciente.paciente).join(' ') : gcTokensNomeSrv(nome).join(' ');
    const mesmo = doDia.some(r => { const m = gcMinutosSrv(r.horario); return m >= 0 && Math.floor(m / 30) * 30 === slot && gcTokensNomeSrv(r.paciente).join(' ') === alvoNome; });
    if (mesmo) return rev(nome.toUpperCase() + ' já está agendado(a) nesse horário.');
    if (pac.tipo === 'novo' && !confirmarNovo) {
      const aviso = '"' + nome.toUpperCase() + '" não está na lista de Pacientes. É um paciente novo? Se sim, cadastro e agendo ' + quando + '.';
      return { campos: { 'Agendamento': 'Confirmar paciente novo', 'Aviso': aviso, 'Status': 'Pendente', 'Agenda ID': '' }, agenda: null, mensagem: aviso };
    }
    const nomeFinal = pac.tipo === 'existe' ? String(pac.paciente.paciente).trim().toUpperCase() : nome.toUpperCase();
    const telefone = pac.tipo === 'existe' ? String(pac.paciente.telefone || '').trim() : '';
    if (pac.tipo === 'novo') {
      /* avaliação de pessoa nova vira lead (Orçamentos), não paciente */
      if (gcTextoAvaliacao(pedido.procedimento, '') && !gcTemTratamento(nomeFinal)) {
        if (!(dados['Orçamentos'] || []).some(r => gcChaveNome(r['Paciente']) === gcChaveNome(nomeFinal)))
          await gcAdicionarVarios('Orçamentos', [{ 'Paciente': nomeFinal, 'Telefone': '', 'Data da avaliação': dataISO, 'Observações': 'Lead criado pela agenda (avaliação).' }]);
      } else await gcSincronizarPacientes([nomeFinal], {});
    }
    const registroAgenda = {
      'Data do atendimento': dataISO, 'Horário': gcHoraSrv(minutos), 'Paciente': nomeFinal, 'Telefone': telefone,
      'Procedimento': pedido.procedimento || '', 'Status': 'Pendente', 'Observações': '', 'Duração': rotDur
    };
    const res = await gcAdicionarVarios('Agenda', [registroAgenda]);
    registroAgenda['ID'] = res.ids[0];
    const posop = await gcMarcarRetornoPosOp(nomeFinal, dataISO);
    const total = (contagem[slot] || 0) + 1;
    const aviso = 'Agendado: ' + nomeFinal + ', ' + quando + (exclusivo ? ' por ' + rotDur + ' (' + periodo + '). Horário inteiro reservado para este paciente.' : '.') +
      (exclusivo ? '' : total >= 2 ? ' Agora são 2 pacientes neste horário: 15 min para cada.' : ' Ainda cabe mais 1 paciente neste horário.') +
      (pac.tipo === 'novo' ? ' Paciente novo cadastrado.' : '') +
      (posop ? ' Pós-operatório atualizado: retorno agendado.' : '');
    return { campos: { 'Agendamento': 'Agendado', 'Aviso': aviso, 'Status': 'Feita', 'Agenda ID': registroAgenda['ID'], 'Pós-op ID': posop ? posop.id : '' }, agenda: registroAgenda, posop: posop, mensagem: aviso, pacienteNovo: pac.tipo === 'novo' ? nomeFinal : '' };
  }

  // Cria a nota e, se for um pedido de agendamento, tenta marcar na Agenda
  async function gcCriarNota(campos, opcoes) {
    const nota = {
      'Nota': String((campos && campos['Nota']) || '').trim().slice(0, 500),
      'Data': (campos && campos['Data']) || '', 'Horário': (campos && campos['Horário']) || '',
      'Status': 'Pendente', 'Cor': (campos && campos['Cor']) || '', 'Agendamento': '', 'Aviso': '', 'Agenda ID': '', 'Pós-op ID': ''
    };
    if (!nota['Nota']) throw new Error('Nota vazia.');
    let resultado = null;
    const pedido = gcExtrairPedidoAgendamento(nota['Nota']);
    if (pedido) {
      resultado = pedido.acao === 'agendar' ? await gcTentarAgendar(nota, pedido, false) : await gcTentarAlterar(nota, pedido);
      if (resultado) Object.assign(nota, resultado.campos);
    }
    const resolvido = opcoes && opcoes.semNotaSeAgendou && ['Agendado', 'Desmarcado', 'Remarcado'].indexOf(String(nota['Agendamento'])) >= 0;
    let ids = [];
    if (!resolvido) {
      nota['ID'] = crypto.randomUUID();
      gcOk(await window.gcSb.from('notas').insert(gcParaBanco('Notas', nota)), 'Notas');
      ids = [nota['ID']];
    }
    return { sucesso: true, ids: ids, registro: nota, agenda: resultado ? resultado.agenda : null, agendaAtualizada: resultado ? resultado.agendaAtualizada || null : null, posop: resultado ? resultado.posop || null : null, mensagem: resultado ? resultado.mensagem : '' };
  }

  async function gcAgendarNotaExistente(idNota, confirmarNovo) {
    const sb = window.gcSb;
    const r = gcOk(await sb.from('notas').select('*').eq('id', idNota).maybeSingle(), 'Notas');
    if (!r.data) throw new Error('Nota não encontrada.');
    const atual = gcParaTela('Notas', r.data);
    const limpar = async (msg) => {
      gcOk(await sb.from('notas').update({ agendamento: '', aviso: '', agenda_id: '' }).eq('id', idNota), 'Notas');
      return { sucesso: true, registro: { 'Agendamento': '', 'Aviso': '', 'Status': atual['Status'], 'Agenda ID': '' }, agenda: null, mensagem: msg };
    };
    if (['Agendado', 'Desmarcado', 'Remarcado'].indexOf(String(atual['Agendamento'])) >= 0 && atual['Agenda ID']) throw new Error('Esta nota já foi aplicada na Agenda.');
    const pedido = gcExtrairPedidoAgendamento(atual['Nota']);
    if (!pedido) return limpar('Esta nota não é um pedido de agendamento.');
    const res = pedido.acao === 'agendar' ? await gcTentarAgendar(atual, pedido, !!confirmarNovo) : await gcTentarAlterar(atual, pedido);
    if (!res) return limpar('Não achei esse paciente. A nota ficou como nota comum.');
    gcOk(await sb.from('notas').update(gcParaBanco('Notas', res.campos)).eq('id', idNota), 'Notas');
    return { sucesso: true, registro: res.campos, agenda: res.agenda, agendaAtualizada: res.agendaAtualizada || null, posop: res.posop || null, mensagem: res.mensagem, pacienteNovo: res.pacienteNovo || '' };
  }

  async function gcDesfazerAgendamentoNota(idNota) {
    const sb = window.gcSb;
    const r = gcOk(await sb.from('notas').select('*').eq('id', idNota).maybeSingle(), 'Notas');
    if (!r.data) throw new Error('Nota não encontrada.');
    let posop = null, removido = '';
    if (r.data.posop_id) {
      gcOk(await sb.from('pos_operatorio').update({ retorno_agendado: 'Não' }).eq('id', r.data.posop_id), 'Pós-operatório');
      posop = { acao: 'atualizar', id: r.data.posop_id, campos: { 'Retorno agendado?': 'Não' } };
    }
    if (r.data.agenda_id) { gcOk(await sb.from('agenda').delete().eq('id', r.data.agenda_id), 'Agenda'); removido = r.data.agenda_id; }
    const campos = { 'Agendamento': '', 'Aviso': 'Agendamento desfeito.', 'Status': 'Pendente', 'Agenda ID': '', 'Pós-op ID': '' };
    gcOk(await sb.from('notas').update({ agendamento: '', aviso: campos['Aviso'], status: 'Pendente', agenda_id: '', posop_id: '' }).eq('id', idNota), 'Notas');
    return { sucesso: true, registro: campos, agendaRemovida: removido, posop: posop };
  }

      function gcSemAcentoMic(s) {
      return s.replace(/[áàâãä]/g, 'a').replace(/[éèêë]/g, 'e').replace(/[íìîï]/g, 'i').replace(/[óòôõö]/g, 'o').replace(/[úùûü]/g, 'u').replace(/ç/g, 'c');
    }

    function gcInterpretarNota(texto, baseISO) {
      const orig = String(texto || '').replace(/\s+/g, ' ').trim();
      const t = gcSemAcentoMic(orig.toLowerCase());
      const hoje = baseISO || gcHojeISO();
      const dow = gcDow(hoje);
      const cortes = [];
      const reservados = [];
      let data = '', hora = '';
      // Trechos de duração ("por 1 hora", "1h30 de duração") não são horário: ficam na nota, mas fora da busca de data/hora
      (() => {
        const NUMD = '(\\d{1,2}|um|uma|dois|duas|tres|quatro)';
        const res = [
          new RegExp('\\b(?:por|durante|com duracao de|duracao de|duracao)\\s+' + NUMD + '\\s*(?:horas?|hs|h)(?:\\s*(?:e\\s*)?(?:\\d{2}|meia))?(?![\\da-z])', 'g'),
          new RegExp('\\b' + NUMD + '\\s*(?:horas?|hs|h)(?:\\s*(?:e\\s*)?(?:\\d{2}|meia))?\\s+de\\s+duracao\\b', 'g'),
          /\b(?:por|durante|duracao de|duracao)\s+\d{2,3}\s*min(?:utos?)?\b/g,
          /\b(?:por|durante)\s+meia\s+hora\b/g
        ];
        res.forEach(re => { let m; while ((m = re.exec(t))) reservados.push([m.index, m.index + m[0].length]); });
      })();
      const livre = (i, f) => !cortes.some(c => i < c[1] && f > c[0]) && !reservados.some(c => i < c[1] && f > c[0]);
      const achar = (re, fn) => {
        const g = new RegExp(re.source, 'g');
        let m;
        while ((m = g.exec(t))) {
          if (!livre(m.index, m.index + m[0].length)) continue;
          const r = fn(m);
          if (r) { cortes.push([m.index, m.index + m[0].length]); return r; }
        }
        return '';
      };
      const NUM = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7 };
      const MES = { janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
      const SEM = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };
      const PRE = '(?:(?:para|pra|no|na|em|ate|ate o|ate a)\\s+)?';
      const valida = (a, m, d) => { const x = new Date(a, m - 1, d); return x.getMonth() === m - 1 && x.getDate() === d; };
      const anoHoje = Number(hoje.slice(0, 4));
      const mesHoje = Number(hoje.slice(5, 7));
      const diaHoje = Number(hoje.slice(8, 10));

      const dataFns = [
        () => achar(new RegExp('\\b' + PRE + 'depois de amanha\\b'), () => gcSomarDias(hoje, 2)),
        () => achar(new RegExp('\\b' + PRE + 'amanha\\b'), () => gcSomarDias(hoje, 1)),
        () => achar(new RegExp('\\b' + PRE + 'ontem\\b'), () => gcSomarDias(hoje, -1)),
        () => achar(new RegExp('\\b' + PRE + 'hoje\\b'), () => hoje),
        () => achar(new RegExp('\\b' + PRE + '(?:semana que vem|proxima semana)\\b'), () => gcSomarDias(hoje, ((8 - dow) % 7) || 7)),
        () => achar(/\b(?:daqui a|em)\s+(\d{1,2}|um|uma|dois|duas|tres|quatro|cinco|seis|sete)\s+(dias?|semanas?)\b/, m => {
          const n = NUM[m[1]] || Number(m[1]);
          return n ? gcSomarDias(hoje, m[2].startsWith('semana') ? n * 7 : n) : '';
        }),
        () => achar(new RegExp('\\b' + PRE + '(?:dia\\s+)?(\\d{1,2})/(\\d{1,2})(?:/(\\d{2,4}))?(?![\\d/])'), m => {
          const d = Number(m[1]), mes = Number(m[2]);
          let a = m[3] ? Number(m[3]) : anoHoje;
          if (a < 100) a += 2000;
          if (!valida(a, mes, d)) return '';
          let iso = gcMontarISO(a, mes, d);
          if (!m[3] && iso < hoje) iso = gcMontarISO(a + 1, mes, d);
          return iso;
        }),
        () => achar(new RegExp('\\b' + PRE + '(?:dia\\s+)?(\\d{1,2})\\s+de\\s+(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?:\\s+de\\s+(\\d{4}))?\\b'), m => {
          const d = Number(m[1]), mes = MES[m[2]];
          const a = m[3] ? Number(m[3]) : anoHoje;
          if (!valida(a, mes, d)) return '';
          let iso = gcMontarISO(a, mes, d);
          if (!m[3] && iso < hoje) iso = gcMontarISO(a + 1, mes, d);
          return iso;
        }),
        () => achar(new RegExp('\\b' + PRE + '(?:nesta|neste|esta|este)?\\s*(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:-feira| feira)?(?:\\s+(?:que vem|proxima|proximo))?\\b'), m => gcSomarDias(hoje, ((SEM[m[1]] - dow + 7) % 7) || 7)),
        () => achar(new RegExp('\\b' + PRE + 'dia\\s+(\\d{1,2})\\b(?!\\s*(?:/|:|h\\b))'), m => {
          const d = Number(m[1]);
          if (d < 1 || d > 31) return '';
          let a = anoHoje, mes = mesHoje;
          if (d < diaHoje) { mes++; if (mes > 12) { mes = 1; a++; } }
          return valida(a, mes, d) ? gcMontarISO(a, mes, d) : '';
        })
      ];
      for (const fn of dataFns) { data = fn(); if (data) break; }

      const montarHora = (h, mm) => (h >= 0 && h <= 23 && mm >= 0 && mm <= 59) ? String(h).padStart(2, '0') + 'h' + String(mm).padStart(2, '0') : '';
      const minutosDe = v => v === 'meia' || v === 'meio' ? 30 : (v ? Number(v) : 0);
      const ajustaPeriodo = (h, fim) => {
        const r = /^\s*(?:da|de|a)\s+(manha|tarde|noite)\b/.exec(t.slice(fim));
        if (!r) return { h, fim };
        if (h < 12 && r[1] !== 'manha') h += 12;
        return { h, fim: fim + r[0].length };
      };
      const horaFns = [
        [/\b(?:(?:as|ao)\s+)?(\d{1,2})\s*(?::|hs|h)\s*(\d{2})?(?![a-z0-9])/, m => [Number(m[1]), m[2] ? Number(m[2]) : 0]],
        [/\bas\s+(\d{1,2})(?:\s+horas?)?(?:\s+e\s+(\d{2}|meia|meio))?(?![\d:/])\b/, m => [Number(m[1]), minutosDe(m[2])]],
        [/\b(\d{1,2})\s+horas?(?:\s+e\s+(\d{2}|meia|meio))?\b/, m => [Number(m[1]), minutosDe(m[2])]],
        [/\bmeio[- ]dia(?:\s+e\s+(meia|meio))?\b/, m => [12, minutosDe(m[1])]]
      ];
      for (const [re, fn] of horaFns) {
        const g = new RegExp(re.source, 'g');
        let m, ok = false;
        while ((m = g.exec(t))) {
          const ini = m.index, fim0 = m.index + m[0].length;
          if (!livre(ini, fim0)) continue;
          let [h, mm] = fn(m);
          let fim = fim0;
          if (!/meio[- ]dia/.test(m[0])) { const aj = ajustaPeriodo(h, fim0); h = aj.h; fim = aj.fim; }
          const valor = montarHora(h, mm);
          if (!valor) continue;
          hora = valor; cortes.push([ini, fim]); ok = true; break;
        }
        if (ok) break;
      }

      let limpo = orig;
      cortes.sort((a, b) => b[0] - a[0]).forEach(c => { limpo = limpo.slice(0, c[0]) + ' ' + limpo.slice(c[1]); });
      let anterior;
      do {
        anterior = limpo;
        limpo = limpo.replace(/^[\s,.;:\-–]*(?:alexandre|anota(?:\s+a[ií])?|anote(?:\s+a[ií])?|ei|olha)(?=[\s,.;:\-–]|$)[\s,.;:\-–]*/i, '');
      } while (limpo !== anterior);
      do {
        anterior = limpo;
        limpo = limpo.replace(/[\s,.;:\-–]*\b(?:para|pra|no|na|em|as|às|ao|dia|de|da|do|ate|até|que)\s*$/i, '');
      } while (limpo !== anterior);
      limpo = limpo.replace(/\s+([,.;])/g, '$1').replace(/\s+/g, ' ').replace(/^[\s,.;:\-–]+|[\s,.;:\-–]+$/g, '');
      if (limpo) limpo = limpo.charAt(0).toUpperCase() + limpo.slice(1);
      return { texto: limpo, data, hora };
    }

    function gcMontarISO(ano, mes, dia) { ano = Number(ano); mes = Number(mes); dia = Number(dia); if (!(mes >= 1 && mes <= 12 && dia >= 1 && dia <= 31)) return ''; return ano + '-' + String(mes).padStart(2, '0') + '-' + String(dia).padStart(2, '0'); }
    const gcVERBOS_ORDEM = 'agendar|agende|agenda|agendo|marcar|marque|marca|marco|encaixar|encaixe|encaixa|reservar|reserve|reserva|desmarcar|desmarque|desmarca|desmarco|cancelar|cancele|cancela|cancelo|remarcar|remarque|remarca|remarco|reagendar|reagende|reagenda|reagendo';
    function gcDividirOrdens(texto) {
      const base = String(texto || '').replace(/\s+/g, ' ').trim();
      if (!base) return [];
      const ehOrdem = new RegExp('^(?:por favor[,\\s]+)?(?:' + gcVERBOS_ORDEM + ')\\b', 'i');
      let partes = base.split(/[\s,.;]*\b(?:pronto|prontinho)\b[\s,.;]*/i).map(x => x.replace(/^[\s,.;]+|[\s,.;]+$/g, '')).filter(Boolean);
      const saida = [];
      partes.forEach(parte => {
        if (!ehOrdem.test(parte)) { saida.push(parte); return; }
        const re = new RegExp('[\\s,;]+(?=(?:' + gcVERBOS_ORDEM + ')\\b)', 'gi');
        parte.split(re).map(x => x.trim()).filter(Boolean).forEach(x => saida.push(x));
      });
      return saida.slice(0, 10);
    }


