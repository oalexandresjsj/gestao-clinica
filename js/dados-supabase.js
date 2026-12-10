  // ===== Camada de dados: Supabase (substitui o Apps Script / planilha) =====
  const GC_MAPA = {"Pacientes": ["pacientes", [["id", "ID", "t"], ["paciente", "Paciente", "t"], ["telefone", "Telefone", "t"], ["data_nascimento", "Data de nascimento", "d"], ["observacoes", "Observações", "t"], ["situacao", "Situação", "t"]]], "Agenda": ["agenda", [["id", "ID", "t"], ["data_atendimento", "Data do atendimento", "d"], ["horario", "Horário", "h"], ["paciente", "Paciente", "t"], ["telefone", "Telefone", "t"], ["procedimento", "Procedimento", "t"], ["status", "Status", "t"], ["observacoes", "Observações", "t"], ["duracao", "Duração", "t"], ["desmarcado_em", "Desmarcado em", "d"]]], "Boletos": ["boletos", [["id", "ID", "t"], ["paciente", "Paciente", "t"], ["valor", "Valor", "n"], ["vencimento", "Vencimento", "d"], ["status", "Status", "t"], ["ultimo_contato", "Último contato", "d"], ["promessa_pagamento", "Promessa de pagamento", "d"], ["proxima_cobranca", "Próxima cobrança", "d"], ["data_pagamento", "Data do pagamento", "d"], ["observacoes", "Observações", "t"], ["retorno_paciente", "Retorno do paciente", "t"]]], "Pós-operatório": ["pos_operatorio", [["id", "ID", "t"], ["paciente", "Paciente", "t"], ["procedimento", "Procedimento", "t"], ["data_cirurgia", "Data da cirurgia", "d"], ["data_1_contato", "Data do 1º contato", "d"], ["status_1_contato", "Status do 1º contato", "t"], ["data_2_contato", "Data do 2º contato", "d"], ["status_2_contato", "Status do 2º contato", "t"], ["retorno_agendado", "Retorno agendado?", "t"]]], "Laboratório": ["laboratorio", [["id", "ID", "t"], ["paciente", "Paciente", "t"], ["material_servico", "Material/Serviço", "t"], ["laboratorio", "Laboratório", "t"], ["data_envio", "Data de envio", "d"], ["previsao_entrega", "Previsão de entrega", "d"], ["data_recebimento", "Data de recebimento", "d"], ["status", "Status", "t"], ["observacoes", "Observações", "t"]]], "Orçamentos": ["orcamentos", [["id", "ID", "t"], ["paciente", "Paciente", "t"], ["telefone", "Telefone", "t"], ["data_avaliacao", "Data da avaliação", "d"], ["contatos_feitos", "Contatos feitos", "t"], ["valor_orcamento", "Valor do orçamento", "n"], ["tratamento", "Tratamento", "t"], ["status", "Status", "t"], ["objecao_paciente", "Objeção do paciente", "t"], ["ultimo_contato", "Último contato", "d"], ["proximo_contato", "Próximo contato", "d"], ["etapa_followup", "Etapa do follow-up", "t"], ["resultado", "Resultado", "t"], ["observacoes", "Observações", "t"], ["queixa_principal", "Queixa principal", "t"], ["aguardar_ate", "Aguardar até", "d"], ["historico_conversas", "Histórico de conversas", "t"]]], "Indicações": ["indicacoes", [["id", "ID", "t"], ["paciente", "Paciente", "t"], ["status", "Status", "t"], ["data_contato", "Data do contato", "d"], ["indicado", "Indicado", "t"], ["telefone_indicado", "Telefone do indicado", "t"], ["compareceu", "Compareceu?", "t"], ["fechou", "Fechou?", "t"], ["valor_tratamento", "Valor do tratamento", "n"], ["comissao", "Comissão (1%)", "n"], ["observacoes", "Observações", "t"]]], "Notas": ["notas", [["id", "ID", "t"], ["nota", "Nota", "t"], ["data", "Data", "d"], ["horario", "Horário", "h"], ["status", "Status", "t"], ["cor", "Cor", "t"], ["agendamento", "Agendamento", "t"], ["aviso", "Aviso", "t"], ["agenda_id", "Agenda ID", "t"], ["posop_id", "Pós-op ID", "t"], ["titulo", "Título", "t"], ["categoria_id", "Categoria ID", "r"], ["favorita", "Favorita", "b"], ["fixada", "Fixada", "b"], ["arquivada_em", "Arquivada em", "ts"], ["excluida_em", "Excluída em", "ts"], ["lembrete_em", "Lembrete em", "ts"], ["lembrete_disparado_em", "Lembrete disparado em", "ts"], ["checklist", "Checklist", "j"], ["checklist_ocultar", "Ocultar concluídos", "b"], ["versao", "Versão", "ro"], ["criado_em", "Criado em", "ro"], ["atualizado_em", "Atualizado em", "ro"], ["criado_por", "Criado por", "ro"], ["atualizado_por", "Atualizado por", "ro"], ["equipe", "Equipe", "t"], ["texto_editado_em", "Texto editado em", "ro"]]], "Rotina": ["rotina", [["id", "ID", "t"], ["tarefa", "Tarefa", "t"], ["frequencia", "Frequência", "t"], ["dia_programado", "Dia programado", "t"], ["data_execucao", "Data de execução", "d"], ["prazo", "Prazo", "d"], ["desmarcado_em", "Desmarcado em", "d"], ["status", "Status", "t"], ["observacoes", "Observações", "t"]]]};
  const GC_MAIUSC = ['Paciente', 'Indicado', 'Material/Serviço', 'Laboratório'];


  function gcHojeISO(deslocDias) {
    const d = new Date(Date.now() + (deslocDias || 0) * 86400000);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function gcOk(r, rotulo) { if (r && r.error) throw new Error((rotulo ? rotulo + ': ' : '') + r.error.message); return r; }
  function gcISO(v) {
    if (!v) return '';
    const t = String(v).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(t)) return t.slice(0, 10);
    const br = t.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    return br ? br[3] + '-' + br[2] + '-' + br[1] : '';
  }
  function gcSomarDias(iso, dias) {
    const [a, m, d] = iso.split('-').map(Number);
    const x = new Date(a, m - 1, d, 12, 0, 0); x.setDate(x.getDate() + dias);
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  }
  function gcDiaUtil(iso) {
    const [a, m, d] = iso.split('-').map(Number);
    const x = new Date(a, m - 1, d, 12, 0, 0); const w = x.getDay();
    if (w === 6) x.setDate(x.getDate() + 2); else if (w === 0) x.setDate(x.getDate() + 1);
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  }
  function gcProximoDiaSemana(nome) {
    const mapa = { 'Domingo': 0, 'Segunda-feira': 1, 'Terça-feira': 2, 'Quarta-feira': 3, 'Quinta-feira': 4, 'Sexta-feira': 5, 'Sábado': 6 };
    if (!(nome in mapa)) return '';
    const x = new Date(); x.setHours(12, 0, 0, 0);
    x.setDate(x.getDate() + ((mapa[nome] - x.getDay() + 7) % 7));
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  }
  function gcMoeda(v) {
    if (typeof v === 'number') return v;
    const s = String(v == null ? '' : v).trim();
    if (!s) return NaN;
    if (s.includes(',')) return parseFloat(s.replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, ''));
    return parseFloat(s.replace(/[^\d.-]/g, ''));
  }
  function gcTokens(n) { return gcTokensNomeSrv(n); }
  function gcUneTokens(tk, pk) {
    const out = [];
    for (let i = 0; i < tk.length; i++) {
      const junto = i + 1 < tk.length ? (tk[i] + tk[i + 1]).replace(/(.)\1+/g, '$1') : '';
      if (junto && pk.indexOf(junto) >= 0 && pk.indexOf(tk[i]) < 0) { out.push(junto); i++; }
      else out.push(tk[i]);
    }
    return out;
  }
  function gcMesmoPaciente(a, b) {
    let x = gcTokens(a), y = gcTokens(b);
    if (!x.length || !y.length) return false;
    x = gcUneTokens(x, y); y = gcUneTokens(y, x);
    if (x.join(' ') === y.join(' ')) return true;
    if (x[0] !== y[0]) return false;
    const curto = x.length <= y.length ? x : y, longo = x.length <= y.length ? y : x;
    return curto.length >= 2 && curto.every(t => longo.indexOf(t) >= 0);
  }
  const gcDesmarcado = (st) => { st = String(st || '').trim(); return st === 'Desmarcou' || st === 'Cancelado'; };

  // linha do banco -> registro com os nomes de coluna da tela
  function gcParaTela(aba, linha) {
    const o = {};
    GC_MAPA[aba][1].forEach(c => {
      const v = linha[c[0]];
      if (c[2] === 'b') o[c[1]] = v === true;            // sim/não
      else if (c[2] === 'j') o[c[1]] = Array.isArray(v) ? v : [];   // lista em JSON
      else o[c[1]] = (v === null || v === undefined) ? '' : v;
    });
    return gcAjustarTela(aba, o);
  }
  function gcAjustarTela(aba, o) {
    if (aba === 'Boletos') {
      const st = String(o['Status'] || '').trim();
      if ((st === '' || st === 'Pendente') && o['Vencimento'] && o['Vencimento'] < gcHojeISO(0)) o['Status'] = 'Atrasado';
    }
    if (aba === 'Indicações') {
      if (!o['Status']) o['Status'] = 'Pendente';
      const vt = gcMoeda(o['Valor do tratamento']);
      if (!isNaN(vt) && vt > 0) o['Comissão (1%)'] = Number((vt * 0.01).toFixed(2));
    }
    return o;
  }
  // registro da tela -> linha do banco (só as colunas presentes em reg)
  function gcParaBanco(aba, reg) {
    const linha = {};
    GC_MAPA[aba][1].forEach(c => {
      if (!Object.prototype.hasOwnProperty.call(reg, c[1])) return;
      let v = reg[c[1]];
      if (c[2] === 'ro') return;   // só leitura: o banco preenche (versão, criado/atualizado em)
      if (c[2] === 'b') { linha[c[0]] = v === true || v === 'true'; return; }
      if (c[2] === 'j') { if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { v = []; } } linha[c[0]] = Array.isArray(v) ? v : []; return; }
      if (c[2] === 'r' || c[2] === 'ts') { linha[c[0]] = v ? String(v) : null; return; }   // vazio vira "sem valor"
      if (c[2] === 'd') { const iso = gcISO(v); linha[c[0]] = iso || null; }
      else if (c[2] === 'n') { const n = gcMoeda(v); linha[c[0]] = isNaN(n) ? null : n; }
      else linha[c[0]] = (v === null || v === undefined) ? '' : String(v);
    });
    return linha;
  }

  async function gcObterDados() {
    const sb = window.gcSb, saida = {};
    const abas = Object.keys(GC_MAPA);
    // Todas as consultas saem ao mesmo tempo (antes eram uma depois da outra)
    const ehAdmin = !!(window.gcPerfil && window.gcPerfil.papel === 'admin');
    const [respostas, rc, rt, rcp, rcol, rfa, rpf] = await Promise.all([
      Promise.all(abas.map(a => sb.from(GC_MAPA[a][0]).select('*').order('criado_em', { ascending: true }).order('id', { ascending: true }).limit(5000))),
      sb.from('checklist').select('data,item').gte('data', gcHojeISO(-60)).limit(5000),
      sb.from('notas_tarefas').select('*').limit(5000),
      sb.from('notas_compartilhamentos').select('*').limit(5000),
      sb.rpc('gc_colegas'),
      sb.from('notas_respostas').select('*').order('criado_em', { ascending: true }).limit(5000),
      ehAdmin ? sb.from('perfis').select('id,nome') : Promise.resolve({ data: null, error: null })
    ]);
    abas.forEach((aba, i) => { gcOk(respostas[i], aba); saida[aba] = (respostas[i].data || []).map(l => gcParaTela(aba, l)); });
    gcOk(rc, 'Checklist');
    const mapaCheck = {};
    (rc.data || []).forEach(x => { (mapaCheck[x.data] = mapaCheck[x.data] || []).push(String(x.item)); });
    saida['_checklist'] = mapaCheck;
    // Notas por usuário: tarefas, compartilhamentos, colegas e falas (o banco já filtra pelo acesso de cada um)
    if (rt.error || rcp.error || rcol.error || rfa.error) console.warn('Notas por usuário: ' + ((rt.error || rcp.error || rcol.error || rfa.error).message || 'erro'));
    let falasAntes = [];
    try { falasAntes = dados['_falas'] || []; } catch (e) { /* ainda não carregou nada */ }
    saida['_falas'] = rfa.error ? falasAntes : (rfa.data || []);
    saida['_tarefas'] = rt.data || [];
    saida['_compartilhamentos'] = rcp.data || [];
    saida['_colegas'] = rcol.data || [];
    // Administrador: nomes de todos os usuários (inclusive inativos), para mostrar de quem é cada nota
    if (ehAdmin) {
      (rpf.data || []).forEach(p => { if (!saida['_colegas'].some(c => String(c.id) === String(p.id))) saida['_colegas'].push({ id: p.id, nome: p.nome }); });
    }
    return saida;
  }

  // ---- regras de preenchimento antes de salvar (iguais às do Code.gs) ----
  function gcPrepararRegistro(aba, bruto, ehEdicao, alteracoes) {
    const reg = Object.assign({}, bruto);
    GC_MAIUSC.forEach(k => { if (reg[k]) reg[k] = String(reg[k]).trim().toUpperCase(); });
    if (aba === 'Agenda' && !reg['Status']) reg['Status'] = 'Pendente';
    if (aba === 'Boletos' && !reg['Status']) reg['Status'] = 'Pendente';
    if (aba === 'Laboratório' && !reg['Status']) reg['Status'] = reg['Data de recebimento'] ? 'Recebido' : 'Em andamento';
    if (aba === 'Rotina' && !reg['Status']) reg['Status'] = reg['Data de execução'] ? 'Concluído' : 'Pendente';
    if (aba === 'Indicações') {
      if (reg['Indicado'] && (!reg['Status'] || reg['Status'] === 'Pendente')) reg['Status'] = 'Indicou';
      if (!reg['Status']) reg['Status'] = 'Pendente';
      const vt = gcMoeda(reg['Valor do tratamento']);
      reg['Comissão (1%)'] = (!isNaN(vt) && vt > 0) ? Number((vt * 0.01).toFixed(2)) : '';
    }
    if (aba === 'Pós-operatório') {
      const dc = gcISO(reg['Data da cirurgia']);
      const mudou = !ehEdicao || Object.prototype.hasOwnProperty.call(alteracoes, 'Data da cirurgia');
      if (dc && mudou) {
        const p = gcDiaUtil(gcSomarDias(dc, 1));
        reg['Data do 1º contato'] = p;
        reg['Data do 2º contato'] = gcDiaUtil(gcSomarDias(p, 5));
      }
      if (!reg['Status do 1º contato']) reg['Status do 1º contato'] = 'Pendente';
      if (!reg['Status do 2º contato']) reg['Status do 2º contato'] = 'Pendente';
      if (!reg['Retorno agendado?']) reg['Retorno agendado?'] = 'Não';
    }
    if (aba === 'Orçamentos') {
      if (!reg['Resultado']) reg['Resultado'] = 'Em aberto';
      const encerrado = ['Fechou', 'Não fechou', 'Sem interesse'].includes(reg['Resultado']);
      if (encerrado) {
        // orçamento fechado: Status "Em andamento" = tratamento a fazer; "Concluído" = feito. Os demais encerrados ficam Concluído.
        if (!(reg['Resultado'] === 'Fechou' && reg['Status'] === 'Em andamento')) reg['Status'] = 'Concluído';
        reg['Próximo contato'] = '';
      } else {
        if (!reg['Status'] || reg['Status'] === 'Concluído') reg['Status'] = 'Em andamento';
        const INTERVALOS = [1, 3, 5, 10, 15, 30, 45, 60];
        let feitos = parseInt(reg['Contatos feitos'], 10);
        if (isNaN(feitos)) {
          const ix = ['1º contato', '2º contato', '3º contato', '4º contato', 'Último contato'].indexOf(String(reg['Etapa do follow-up'] || '').trim());
          feitos = ix >= 0 ? ix : 0;
        }
        feitos = Math.max(0, Math.min(INTERVALOS.length, feitos));
        reg['Contatos feitos'] = feitos;
        reg['Etapa do follow-up'] = feitos >= INTERVALOS.length ? 'Cadência concluída' : (feitos + 1) + 'º contato';
        const hoje = gcHojeISO(0), av = gcISO(reg['Data da avaliação']);
        if (feitos > 0 && !gcISO(reg['Último contato'])) reg['Último contato'] = hoje;
        const ult = gcISO(reg['Último contato']);
        if (feitos >= INTERVALOS.length) reg['Próximo contato'] = '';
        else {
          let base = '';
          if (feitos === 0) { if (av) base = gcSomarDias(av, INTERVALOS[0]); }
          else if (ult) base = gcSomarDias(ult, INTERVALOS[feitos]);
          if (base) { if (base < hoje) base = hoje; reg['Próximo contato'] = gcDiaUtil(base); }
        }
        // data combinada com o lead ("falar só daqui a 1 mês") substitui o cálculo automático
        const combinada = gcISO(reg['Aguardar até']);
        if (combinada) reg['Próximo contato'] = combinada;
      }
    }
    if (aba === 'Rotina' && !gcISO(reg['Prazo']) && reg['Dia programado']) reg['Prazo'] = gcProximoDiaSemana(reg['Dia programado']);
    return reg;
  }

  function gcDeveSincronizar(aba, reg) {
    if (aba === 'Agenda') return false;
    if (aba !== 'Orçamentos') return true;
    return String((reg && reg['Resultado']) || '').trim() === 'Fechou';
  }
  // Cadastra em Pacientes quem ainda não existe (e completa telefone que falta)
  async function gcSincronizarPacientes(nomes, telefones) {
    const sb = window.gcSb;
    const r = gcOk(await sb.from('pacientes').select('id,paciente,telefone').limit(5000), 'Pacientes');
    const existentes = new Set();
    for (const p of (r.data || [])) {
      const n = String(p.paciente || '').trim().toUpperCase();
      if (!n) continue;
      existentes.add(n);
      if (!p.telefone && telefones[n]) gcOk(await sb.from('pacientes').update({ telefone: telefones[n] }).eq('id', p.id), 'Pacientes');
    }
    const novos = [];
    nomes.forEach(n => {
      const limpo = String(n || '').trim().toUpperCase();
      if (!limpo || existentes.has(limpo)) return;
      existentes.add(limpo);
      novos.push({ id: 'PAC_' + crypto.randomUUID(), paciente: limpo, telefone: telefones[limpo] || '' });
    });
    if (novos.length) gcOk(await sb.from('pacientes').insert(novos), 'Pacientes');
  }
  function gcColetarSync(aba, regs) {
    const nomes = [], tels = {};
    if (aba === 'Pacientes' || aba === 'Indicações') return { nomes, tels };
    regs.forEach(reg => {
      if (!gcDeveSincronizar(aba, reg) || !reg['Paciente']) return;
      const n = String(reg['Paciente']).trim().toUpperCase();
      nomes.push(n);
      if (reg['Telefone']) tels[n] = String(reg['Telefone']).trim();
    });
    return { nomes, tels };
  }

  async function gcAdicionarVarios(aba, lista) {
    if (!GC_MAPA[aba]) throw new Error('Aba inválida: ' + aba);
    if (!Array.isArray(lista) || !lista.length) return { sucesso: true, mensagem: 'Nenhum registro para salvar.' };
    const sb = window.gcSb, tb = GC_MAPA[aba][0];
    const regs = lista.map(item => {
      const r = gcPrepararRegistro(aba, item, false, item);
      if (!r['ID']) r['ID'] = crypto.randomUUID();
      return r;
    });
    const colunas = GC_MAPA[aba][1].map(c => c[1]);
    const linhas = regs.map(r => { const base = {}; colunas.forEach(c => { if (!(c in r)) r[c] = ''; }); return gcParaBanco(aba, r); });
    gcOk(await sb.from(tb).insert(linhas), aba);
    const s = gcColetarSync(aba, regs);
    if (s.nomes.length) await gcSincronizarPacientes(s.nomes, s.tels);
    return { sucesso: true, ids: regs.map(r => r['ID']), mensagem: regs.length > 1 ? regs.length + ' registros cadastrados com sucesso!' : 'Registro cadastrado com sucesso!' };
  }

  // Linha do pós-operatório mais recente do paciente (cirurgia anterior ao atendimento)
  async function gcAcharPosOp(nome, dataISO, retornoSim) {
    const r = gcOk(await window.gcSb.from('pos_operatorio').select('id,paciente,data_cirurgia,retorno_agendado').limit(5000), 'Pós-operatório');
    let melhor = null, melhorData = '';
    (r.data || []).forEach(l => {
      if (!gcMesmoPaciente(l.paciente, nome)) return;
      const eSim = String(l.retorno_agendado || '').trim().toLowerCase() === 'sim';
      if (retornoSim !== null && eSim !== retornoSim) return;
      const dc = l.data_cirurgia || '';
      if (dataISO && dc && dc > dataISO) return;
      if (!melhor || dc >= melhorData) { melhor = l; melhorData = dc; }
    });
    return melhor;
  }
  async function gcDefinirRetornoPosOp(linha, valor) {
    gcOk(await window.gcSb.from('pos_operatorio').update({ retorno_agendado: valor }).eq('id', linha.id), 'Pós-operatório');
    return { acao: 'atualizar', id: linha.id, campos: { 'Retorno agendado?': valor } };
  }
  async function gcRegraPosOpAgenda(reg) {
    const st = String(reg['Status'] || '').trim();
    if (['Compareceu', 'Faltou', 'Cancelado', 'Desmarcou'].indexOf(st) < 0) return null;
    const achado = await gcAcharPosOp(reg['Paciente'], gcISO(reg['Data do atendimento']), st === 'Compareceu' ? null : true);
    if (!achado) return null;
    if (st === 'Compareceu') {
      gcOk(await window.gcSb.from('pos_operatorio').delete().eq('id', achado.id), 'Pós-operatório');
      return { acao: 'excluir', id: achado.id };
    }
    return gcDefinirRetornoPosOp(achado, 'Não');
  }

  async function gcAtualizar(aba, id, alteracoes) {
    if (!GC_MAPA[aba]) throw new Error('Aba inválida: ' + aba);
    alteracoes = alteracoes || {};
    const sb = window.gcSb, tb = GC_MAPA[aba][0];
    const r = gcOk(await sb.from(tb).select('*').eq('id', id).maybeSingle(), aba);
    if (!r.data) throw new Error('Registro não encontrado.');
    const atual = gcParaTela(aba, r.data);
    if (aba === 'Boletos') atual['Status'] = r.data.status; // não gravar o "Atrasado" que é só de tela
    if (aba === 'Indicações') atual['Status'] = r.data.status;
    const novo = Object.assign({}, atual, alteracoes);
    if (aba === 'Agenda' && Object.prototype.hasOwnProperty.call(alteracoes, 'Status')) {
      if (gcDesmarcado(alteracoes['Status'])) { if (!alteracoes['Desmarcado em']) novo['Desmarcado em'] = gcHojeISO(0); }
      else novo['Desmarcado em'] = '';
    }
    const prep = gcPrepararRegistro(aba, novo, true, alteracoes);
    prep['ID'] = id;
    // grava só o que mudou: regravar a linha inteira fazia o banco recusar e desfazia mudanças feitas por outra pessoa
    const mudou = {};
    Object.keys(prep).forEach(k => {
      if (k !== 'ID' && (Object.prototype.hasOwnProperty.call(alteracoes, k) || JSON.stringify(prep[k]) !== JSON.stringify(atual[k]))) mudou[k] = prep[k];
    });
    const linha = gcParaBanco(aba, mudou);
    let gravada = r.data;
    if (Object.keys(linha).length) {
      gravada = gcOk(await sb.from(tb).update(linha).eq('id', id).select('*').maybeSingle(), aba).data;
      if (!gravada) throw new Error('O banco não aceitou a alteração.');
    }
    const s = gcColetarSync(aba, [prep]);
    if (s.nomes.length) await gcSincronizarPacientes(s.nomes, s.tels);
    let posop = null;
    if (aba === 'Agenda' && Object.prototype.hasOwnProperty.call(alteracoes, 'Status')) posop = await gcRegraPosOpAgenda(prep);
    return { sucesso: true, mensagem: 'Registro atualizado com sucesso!', registro: gcParaTela(aba, gravada), posop: posop };
  }

  async function gcExcluir(aba, id) {
    if (!GC_MAPA[aba]) throw new Error('Aba inválida: ' + aba);
    const sb = window.gcSb, tb = GC_MAPA[aba][0];
    const extra = {};
    if (aba === 'Agenda') {
      const r = gcOk(await sb.from(tb).select('*').eq('id', id).maybeSingle(), aba);
      if (r.data) {
        const reg = gcParaTela(aba, r.data), st = String(reg['Status'] || '').trim();
        if (st !== 'Compareceu' && st !== 'Faltou' && !gcDesmarcado(st)) {
          const achado = await gcAcharPosOp(reg['Paciente'], gcISO(reg['Data do atendimento']), true);
          if (achado) extra.posop = await gcDefinirRetornoPosOp(achado, 'Não');
        }
        const n = gcOk(await sb.from('notas').select('id').eq('agenda_id', id).limit(1), 'Notas');
        if (n.data && n.data.length) {
          const campos = { 'Agendamento': '', 'Aviso': '', 'Status': 'Pendente', 'Agenda ID': '', 'Pós-op ID': '' };
          gcOk(await sb.from('notas').update({ agendamento: '', aviso: '', status: 'Pendente', agenda_id: '', posop_id: '' }).eq('id', n.data[0].id), 'Notas');
          extra.nota = { id: n.data[0].id, campos: campos };
        }
      }
    }
    const apagado = gcOk(await sb.from(tb).delete().eq('id', id).select('id'), aba);
    if (!apagado.data || !apagado.data.length) throw new Error('O banco não aceitou a exclusão.');
    return Object.assign({ sucesso: true, mensagem: 'Registro excluído!' }, extra);
  }

  async function gcChecklist(dataISO, item, marcado) {
    const sb = window.gcSb;
    if (marcado) gcOk(await sb.from('checklist').upsert({ data: dataISO, item: String(item) }, { onConflict: 'data,item', ignoreDuplicates: true }), 'Checklist');
    else gcOk(await sb.from('checklist').delete().eq('data', dataISO).eq('item', String(item)), 'Checklist');
    return { sucesso: true };
  }

  const gcPROCEDIMENTOS_CHAVE_SRV = ['avaliacao', 'reavaliacao', 'limpeza', 'consulta', 'retorno', 'revisao', 'implante', 'extracao', 'canal', 'clareamento', 'restauracao', 'manutencao', 'profilaxia', 'ortodontia', 'aparelho', 'protese', 'faceta', 'facetas', 'cirurgia', 'exodontia', 'raspagem', 'moldagem', 'orcamento', 'urgencia', 'instalacao', 'cimentacao', 'prova', 'ajuste', 'exame', 'radiografia', 'tratamento'];
  const gcTURNOS_PADRAO_SRV = { M: { ini: '08:00', fim: '12:30' }, T: { ini: '12:30', fim: '18:00' }, N: { ini: '18:00', fim: '22:30' } };
  const gcDIAS_ESCALA_PADRAO_SRV = { 0: [], 1: ['M'], 2: ['N'], 3: [], 4: ['T', 'N'], 5: ['M', 'N'], 6: [] };
  const gcNOMES_DIA_SRV = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  const gcVAGAS_POR_HORARIO = 2; // no máximo 2 pacientes por bloco de 30 min (15 min para cada)
  function gcSemAcentoSrv(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }

  // Chave pelo SOM do nome: o reconhecimento de voz erra a grafia (C/S/SS/Ç, Z/S, PH/F, Y/I, H mudo...)
  function gcFonetica(t) {
    t = String(t || '').toUpperCase();
    t = t.replace(/SC(?=[EI])/g, 'S').replace(/C(?=[EI])/g, 'S').replace(/Ç/g, 'S').replace(/CH/g, 'X').replace(/PH/g, 'F');
    t = t.replace(/QU(?=[EI])/g, 'K').replace(/[CQ]/g, 'K').replace(/Z/g, 'S').replace(/Y/g, 'I').replace(/W/g, 'V');
    t = t.replace(/([LN])H/g, '$1#').replace(/H/g, '').replace(/#/g, 'H');
    return t.replace(/(.)\1+/g, '$1');
  }
  function gcTokensNomeSrv(n) {
    return String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z\s]/g, ' ')
      .split(/\s+/).filter(t => t && ['DE', 'DA', 'DO', 'DOS', 'DAS', 'E'].indexOf(t) < 0).map(gcFonetica);
  }

  function gcMinutosSrv(hhmm) {
    const m = String(hhmm || '').match(/(\d{1,2})\s*[:hH]\s*(\d{2})?/);
    return m ? Number(m[1]) * 60 + Number(m[2] || 0) : -1;
  }

  function gcHoraSrv(minutos) {
    return String(Math.floor(minutos / 60)).padStart(2, '0') + 'h' + String(minutos % 60).padStart(2, '0');
  }

  function gcHoraAmigavelSrv(minutos) {
    const mm = minutos % 60;
    return Math.floor(minutos / 60) + 'h' + (mm ? String(mm).padStart(2, '0') : '');
  }

  const gcNUM_DURACAO_SRV = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, 'três': 3, quatro: 4 };
  const gcRE_NUM_DUR = '(\\d{1,2}|um|uma|dois|duas|tr[eê]s|quatro)';
  const gcRE_DURACAO_SRV = [
    // "por 1 hora", "durante 1h30", "duração de 2 horas", "duração 1 hora e meia"
    new RegExp('\\b(?:por|durante|com\\s+dura[cç][aã]o\\s+de|dura[cç][aã]o\\s+de|dura[cç][aã]o)\\s+' + gcRE_NUM_DUR + '\\s*(?:horas?|hs|h)(?:\\s*(?:e\\s*)?(\\d{2}|meia))?(?![\\dA-Za-z])', 'i'),
    // "1 hora de duração"
    new RegExp('\\b' + gcRE_NUM_DUR + '\\s*(?:horas?|hs|h)(?:\\s*(?:e\\s*)?(\\d{2}|meia))?\\s+de\\s+dura[cç][aã]o\\b', 'i'),
    // "por 90 minutos"
    /\b(?:por|durante|dura[cç][aã]o\s+de|dura[cç][aã]o)\s+(\d{2,3})\s*(?:min(?:utos?)?)\b/i,
    // "por meia hora"
    /\b(?:por|durante)\s+(meia)\s+hora\b/i
  ];

  // Devolve { minutos, ini, fim } com o trecho da frase que fala da duração, ou null
  function gcAcharDuracaoSrv(texto) {
    const t = String(texto || '');
    for (let i = 0; i < gcRE_DURACAO_SRV.length; i++) {
      const m = gcRE_DURACAO_SRV[i].exec(t);
      if (!m) continue;
      let min = 0;
      if (i === 2) min = Number(m[1]);
      else if (i === 3) min = 30;
      else {
        const k = gcSemAcentoSrv(m[1]);
        const h = gcNUM_DURACAO_SRV[k] || Number(k);
        const ex = m[2] ? (m[2] === 'meia' ? 30 : Number(m[2])) : 0;
        min = h * 60 + ex;
      }
      if (min > 0 && min <= 480) return { minutos: min, ini: m.index, fim: m.index + m[0].length };
    }
    return null;
  }

  // "1 hora", "1h30", "2 horas", "90 min" -> minutos (0 se vazio/padrão)
  function gcDuracaoEmMinutosSrv(valor) {
    const v = gcSemAcentoSrv(String(valor == null ? '' : valor)).trim();
    if (!v) return 0;
    let m = /^(\d+)\s*h\s*(\d{2})?/.exec(v);
    if (m) return Number(m[1]) * 60 + Number(m[2] || 0);
    m = /^(\d+)\s*(?:horas?)(?:\s*e\s*(meia|\d{2}))?/.exec(v);
    if (m) return Number(m[1]) * 60 + (m[2] ? (m[2] === 'meia' ? 30 : Number(m[2])) : 0);
    m = /^(\d+)\s*(?:min|m)/.exec(v);
    if (m) return Number(m[1]);
    m = /^(\d+)$/.exec(v);
    return m ? Number(m[1]) : 0;
  }

  function gcRotuloDuracaoSrv(min) {
    if (!min || min <= 30) return '';
    const h = Math.floor(min / 60), mm = min % 60;
    if (h === 0) return mm + ' min';
    if (mm === 0) return h === 1 ? '1 hora' : h + ' horas';
    return h + 'h' + String(mm).padStart(2, '0');
  }

  function gcBlocosDaDuracaoSrv(min) { return min > 30 ? Math.ceil(min / 30) : 1; }
  function gcEhOrtoSrv(proc) { return /ortod|\borto\b/.test(gcSemAcentoSrv(String(proc == null ? '' : proc)).toLowerCase()); }

  // Reconhece "agendar / marcar ... <paciente> [procedimento]" e devolve { nome, procedimento } ou null
  function gcExtrairPedidoAgendamento(texto) {
    const dur = gcAcharDuracaoSrv(texto);
    if (dur) texto = String(texto).slice(0, dur.ini) + ' ' + String(texto).slice(dur.fim);
    texto = String(texto || '').replace(/\s+/g, ' ');
    const pedido = gcExtrairPedidoSemDuracao(texto);
    if (pedido) pedido.duracao = dur ? dur.minutos : 0;
    return pedido;
  }

  function gcExtrairPedidoSemDuracao(texto) {
    const m = /^\s*(?:por favor[,\s]+)?(agendar|agende|agenda|agendo|marcar|marque|marca|marco|encaixar|encaixe|encaixa|reservar|reserve|reserva|desmarcar|desmarque|desmarca|desmarco|cancelar|cancele|cancela|cancelo|remarcar|remarque|remarca|remarco|reagendar|reagende|reagenda|reagendo)\b[\s,:\-]*(.*)$/i.exec(String(texto || ''));
    if (!m) return null;
    const verbo = gcSemAcentoSrv(m[1].toLowerCase());
    const acao = /^(desmarc|cancel)/.test(verbo) ? 'desmarcar' : (/^(remarc|reagend)/.test(verbo) ? 'remarcar' : 'agendar');
    let resto = m[2].replace(/^(?:(?:o|a|os|as|um|uma|pro|pra|para|paciente|pacientes)\s+)+/i, '').trim();
    if (!resto) return { nome: '', procedimento: '', acao: acao };
    let nome = resto, proc = '';
    const sep = /\s*(?:[,;–—]|\s-\s)\s*/.exec(nome);
    if (sep) { proc = nome.slice(sep.index + sep[0].length); nome = nome.slice(0, sep.index); }
    const m2 = /\s+(?:para|pra|pro|com)\s+/i.exec(nome);
    if (m2) { proc = (nome.slice(m2.index + m2[0].length) + ' ' + proc).trim(); nome = nome.slice(0, m2.index); }
    let tokens = nome.split(/\s+/).filter(Boolean);
    const e = new Set(gcPROCEDIMENTOS_CHAVE_SRV);
    if (tokens.length && e.has(gcSemAcentoSrv(tokens[0]))) {
      // "limpeza da Maria Silva": procedimento primeiro, nome depois do conector
      const j = tokens.findIndex((tk, i) => i > 0 && /^(de|da|do|para|pra|pro|com)$/i.test(tk));
      if (j > 0) { proc = (tokens.slice(0, j).join(' ') + ' ' + proc).trim(); tokens = tokens.slice(j + 1); }
    } else {
      const idx = tokens.findIndex((tk, i) => i > 0 && e.has(gcSemAcentoSrv(tk)));
      if (idx > 0) { proc = (tokens.slice(idx).join(' ') + ' ' + proc).trim(); tokens = tokens.slice(0, idx); }
    }
    nome = tokens.join(' ').replace(/[.,;:]+$/, '').replace(/(?:\s+(?:de|do|da|para|pra|pro|dia|no|na|em|ao|as|às|a|e))+$/i, '').trim();
    proc = proc.replace(/^[\s,;:\-–—]+/, '').replace(/^(?:para|pra|pro|com|de|do|da)\s+/i, '').replace(/[.,;:]+$/, '').trim();
    if (proc) proc = proc.charAt(0).toUpperCase() + proc.slice(1).toLowerCase();
    return { nome: nome, procedimento: proc, acao: acao };
  }
  function gcSlotsDaEscala(escala, dow) {
    const set = {};
    (escala.dias[dow] || []).forEach(t => {
      const cfg = escala.turnos[t];
      if (!cfg) return;
      for (let m = gcMinutosSrv(cfg.ini); m < gcMinutosSrv(cfg.fim); m += 30) set[m] = true;
    });
    return set;
  }


