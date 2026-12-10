  // ===== Microfone: ordens por voz (a página do microfone só ouve e entrega o texto aqui) =====
  const GC_ROTULO_STATUS = { Confirmado: 'confirmou', Faltou: 'faltou', Compareceu: 'compareceu', Cancelado: 'cancelou', Desmarcou: 'desmarcou' };
  const GC_STATUS_PALAVRA = { confirmou: 'Confirmado', confirmada: 'Confirmado', confirmado: 'Confirmado', faltou: 'Faltou', compareceu: 'Compareceu', cancelou: 'Cancelado', desmarcou: 'Desmarcou' };
  const GC_ORIGEM_MIC = 'https://oalexandresjsj.github.io';
  const gcFila = [];
  let gcFilaAtiva = false, gcModalDaFila = false;
  const gcCap = (s) => { s = String(s || '').trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : ''; };
  const gcPrimeiraFrase = (m) => String(m || '').split(/\.\s/)[0].replace(/\.$/, '');
  const gcDataCurta = (iso) => { if (!iso) return ''; const [a, m, d] = iso.split('-'); return d + '/' + m; };

  async function gcStatusPaciente(nome, st, dataISO) {
    const pac = await gcLocalizarPaciente(nome);
    if (pac.tipo === 'novo') return { rev: 'Não achei "' + nome + '" na lista de Pacientes.' };
    if (pac.tipo === 'ambiguo') return { rev: 'Há mais de um paciente parecido com "' + nome + '": ' + pac.opcoes.join(', ') + '. Fale o nome completo.' };
    const nomeFinal = String(pac.paciente.paciente).trim().toUpperCase();
    const hoje = gcHojeISO(0);
    const rows = gcOk(await window.gcSb.from('agenda').select('id,data_atendimento,horario,paciente,status').gte('data_atendimento', gcHojeISO(-45)).limit(5000), 'Agenda').data || [];
    let cand = rows.filter(x => gcMesmoPaciente(x.paciente, nomeFinal) && !gcDesmarcado(x.status));
    const adiante = st === 'Confirmado' || st === 'Cancelado' || st === 'Desmarcou';
    if (dataISO) cand = cand.filter(x => x.data_atendimento === dataISO);
    else if (adiante) cand = cand.filter(x => x.data_atendimento >= hoje && ['Compareceu', 'Faltou'].indexOf(x.status) < 0);
    else cand = cand.filter(x => x.data_atendimento <= hoje);
    const chave = (x) => x.data_atendimento + gcHoraSrv(Math.max(0, gcMinutosSrv(x.horario)));
    cand.sort((a, b) => adiante || dataISO ? chave(a).localeCompare(chave(b)) : chave(b).localeCompare(chave(a)));
    if (!cand.length) return { rev: 'Não achei um atendimento de ' + nomeFinal + (dataISO ? ' em ' + gcDataCurta(dataISO) : (adiante ? ' daqui para frente' : ' de hoje ou anterior')) + ' na Agenda.' };
    const alvo = cand[0];
    await gcAtualizar('Agenda', alvo.id, { Status: st });
    return { ok: nomeFinal + ' ' + GC_ROTULO_STATUS[st] + ' (' + gcDataCurta(alvo.data_atendimento) + ' às ' + gcHoraAmigavelSrv(gcMinutosSrv(alvo.horario)) + ')' };
  }

  // Devolve { ok: 'mensagem' } se executou, ou { rev: 'motivo', abrir: {aba, pre} | null } se precisa de correção
  /* ===== Laboratório: "laboratório Maria Souza, coroa de zircônia, Dental X, envio hoje, entrega dia 5" ===== */
  function gcLabDoTexto(resto) {
    const segs = String(resto || '').split(/\s*,\s*/).map(x => x.trim()).filter(Boolean);
    const d = { nome: segs[0] || '', material: segs[1] || '', lab: '', envio: '', entrega: '' };
    segs.slice(2).forEach(sg => {
      if (/\b(envio|enviad[oa]|enviei|enviamos|mandei|mandamos)\b/i.test(sg)) d.envio = gcInterpretarNota(sg).data || d.envio;
      else if (/\b(entrega|previs[ãa]o|previsto|pronto|chega|volta)\b/i.test(sg)) d.entrega = gcInterpretarNota(sg).data || d.entrega;
      else if (!d.lab) d.lab = sg.replace(/^laborat[óo]rio\s+(?:d[aeo]s?\s+)?/i, '').trim();
    });
    return d;
  }
  async function gcRegistrarLab(d) {
    const nome = String(d.nome || '').replace(/\s+/g, ' ').trim();
    const material = gcCap(String(d.material || '').trim());
    const lab = String(d.lab || '').trim().toUpperCase();
    const envio = d.envio || gcHojeISO();
    const pre = { 'Paciente': nome.toUpperCase(), 'Material/Serviço': material, 'Laboratório': lab, 'Data de envio': envio, 'Previsão de entrega': d.entrega || '' };
    const abrir = { aba: 'Laboratório', pre: pre };
    const leg = 'laboratório ' + nome + ', ' + material + (lab ? ', ' + lab : '');
    if (!nome) return { rev: 'Não entendi o nome do paciente do laboratório.', original: leg, abrir: abrir };
    if (!material) return { rev: 'Faltou dizer o material ou serviço do laboratório de ' + nome.toUpperCase() + '.', original: leg, abrir: abrir };
    const pac = await gcLocalizarPaciente(nome);
    if (pac.tipo === 'ambiguo') return { rev: 'Há mais de um paciente parecido com "' + nome + '": ' + pac.opcoes.join(', ') + '. Complete o nome.', original: leg, abrir: abrir };
    if (pac.tipo === 'novo') return { rev: '"' + nome.toUpperCase() + '" não está na lista de Pacientes. Confira o nome.', original: leg, abrir: abrir };
    pre['Paciente'] = String(pac.paciente.paciente).trim().toUpperCase();
    await gcAdicionarVarios('Laboratório', [{ 'Paciente': pre['Paciente'], 'Material/Serviço': material, 'Laboratório': lab, 'Data de envio': envio, 'Previsão de entrega': d.entrega || '', 'Status': 'Em andamento' }]);
    return { ok: 'Laboratório: ' + pre['Paciente'] + ', ' + material.toLowerCase() + (lab ? ', ' + lab : '') + ', envio ' + gcDataCurta(envio) + (d.entrega ? ', entrega ' + gcDataCurta(d.entrega) : '') };
  }


  /* ===== Lista de compras por voz: cada coisa vira um item da nota "Lista de compras" ===== */
  const GC_ITEM_ART = /^(?:o|a|os|as)\s+/i;
  function gcItensDaFala(txt) {
    return String(txt || '').split(/\s*(?:,|;|\be\b)\s*/i).map(x => x.replace(/[.!?]+$/, '').replace(GC_ITEM_ART, '').trim()).filter(x => x.length > 1)
      .map(x => x.charAt(0).toUpperCase() + x.slice(1));
  }
  function gcOrdemLista(original) {
    const t = String(original || '').replace(/\s+/g, ' ').trim();
    const LST = '(?:n[ao]|à|a|em|pra|para)\\s+(?:minha\\s+|nossa\\s+)?lista(?:\\s+de\\s+compras?)?';
    let m = new RegExp('^(?:por favor[,\\s]+)?(?:adicion(?:a|ar|e)|coloc(?:a|ar|e)|inclu(?:i|ir|a)|anot(?:a|ar|e)|p[õo]e|p[ôo]r|bota|acrescent(?:a|ar|e)|comprar|preciso comprar|tenho que comprar|falta(?:m)?|acabou(?:\\s+o|\\s+a)?)\\s+(.+?)\\s+' + LST + '[.!]?$', 'i').exec(t);
    if (m) return { acao: 'add', itens: gcItensDaFala(m[1]) };
    m = /^(?:por favor[,\s]+)?(?:minha\s+)?lista(?:\s+de\s+compras?)?\s*[:,\-–]\s*(.+)$/i.exec(t);
    if (m) return { acao: 'add', itens: gcItensDaFala(m[1]) };
    m = new RegExp('^(?:por favor[,\\s]+)?(?:adicion(?:a|ar|e)|coloc(?:a|ar|e)|anot(?:a|ar|e)|acrescent(?:a|ar|e))\\s+(?:na|à|a)\\s+(?:minha\\s+|nossa\\s+)?lista(?:\\s+de\\s+compras?)?\\s*[:,]?\\s+(.+)$', 'i').exec(t);
    if (m) return { acao: 'add', itens: gcItensDaFala(m[1]) };
    m = /^(?:por favor[,\s]+)?(?:tira|tirar|tire|remove|remover|remova|apaga|apagar|apague|retira|retirar|retire)\s+(.+?)\s+d[ao]\s+(?:minha\s+|nossa\s+)?lista(?:\s+de\s+compras?)?[.!]?$/i.exec(t);
    if (m) return { acao: 'del', itens: gcItensDaFala(m[1]) };
    m = /^(?:por favor[,\s]+)?(?:risca|riscar|risque|marca|marcar|marque)\s+(.+?)\s+d[ao]\s+(?:minha\s+|nossa\s+)?lista(?:\s+de\s+compras?)?[.!]?$/i.exec(t)
      || /^(?:por favor[,\s]+)?(?:j[áa]\s+comprei|comprei)\s+(.+?)[.!]?$/i.exec(t);
    if (m) return { acao: 'ok', itens: gcItensDaFala(m[1]) };
    return null;
  }
  const gcLinhaItem = (x) => '- [' + (x.ok ? 'x' : ' ') + '] ' + x.txt;
  function gcLerLista(texto) {
    const linhas = String(texto || '').split(/\n/);
    return { titulo: linhas[0] || 'Lista de compras', itens: linhas.slice(1).filter(l => l.trim()).map(l => {
      const mm = /^\s*[-*•]\s*(?:\[([ xX])\]\s*)?(.*)$/.exec(l); return { txt: (mm ? mm[2] : l).trim(), ok: !!(mm && mm[1] && mm[1].toLowerCase() === 'x') };
    }) };
  }
  async function gcAplicarLista(o) {
    const sb = window.gcSb;
    const rows = gcOk(await sb.from('notas').select('id,nota,status').ilike('nota', '%compras%').is('excluida_em', null).is('arquivada_em', null).limit(100), 'Notas').data || [];
    const alvo = rows.find(r => String(r.status || '') !== 'Feita' && /lista|compras/i.test(String(r.nota || '').split(/\n/)[0]));
    const norm = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
    if (!o.itens.length) return { rev: 'Não entendi quais itens colocar na lista de compras.', original: 'adiciona ' };
    if (!alvo) {
      if (o.acao !== 'add') return { rev: 'Não achei a lista de compras.', original: '' };
      const nota = { 'ID': crypto.randomUUID(), 'Nota': 'Lista de compras\n' + o.itens.map(i => gcLinhaItem({ txt: i, ok: false })).join('\n'), 'Data': '', 'Horário': '', 'Status': 'Pendente', 'Cor': '', 'Agendamento': '', 'Aviso': '', 'Agenda ID': '', 'Pós-op ID': '' };
      gcOk(await sb.from('notas').insert(gcParaBanco('Notas', nota)), 'Notas');
      return { ok: 'Criei a lista de compras: ' + o.itens.join(', ') + '.' };
    }
    const L = gcLerLista(alvo.nota);
    const achados = [];
    if (o.acao === 'add') {
      o.itens.forEach(i => { const ex = L.itens.find(x => norm(x.txt) === norm(i)); if (ex) { ex.ok = false; } else { L.itens.push({ txt: i, ok: false }); achados.push(i); } });
    } else {
      o.itens.forEach(i => {
        const k = L.itens.findIndex(x => norm(x.txt) === norm(i) || norm(x.txt).indexOf(norm(i)) >= 0);
        if (k < 0) return;
        achados.push(L.itens[k].txt);
        if (o.acao === 'del') L.itens.splice(k, 1); else L.itens[k].ok = true;
      });
      if (!achados.length) return { rev: 'Não achei ' + o.itens.join(', ') + ' na lista de compras.', original: String(o.itens.join(', ')) };
    }
    const novo = [L.titulo].concat(L.itens.map(gcLinhaItem)).join('\n');
    gcOk(await sb.from('notas').update({ nota: novo }).eq('id', alvo.id), 'Notas');
    const lista = (o.acao === 'add' ? achados : achados).join(', ');
    if (o.acao === 'add') return { ok: lista ? 'Na lista de compras: ' + lista + '.' : 'Esses itens já estavam na lista de compras.' };
    return { ok: (o.acao === 'del' ? 'Tirei da lista: ' : 'Marquei como comprado: ') + lista + '.' };
  }
  /* Nota com título por voz. Começa com "título", "o título é", "o título vai ser" (pode vir depois de "nova nota"). O conteúdo começa em "conteúdo", "o conteúdo é", "anota", "anota para mim", "escreve", "o texto é". Sem nenhuma dessas palavras, só o título é salvo. */
  function gcSepararTituloConteudo(original) {
    const m = /^\s*(?:por favor[,\s]+)?(?:(?:nova\s+nota|criar\s+nota|crie\s+uma\s+nota|cria\s+uma\s+nota|nota)[\s,.:;-]+)?(?:com\s+)?(?:o\s+)?t[íi]tulo(?:\s+(?:é|vai\s+ser|ser[áa]|seria|fica)(?=[\s,.:;]|$))?[\s,.:;-]*([\s\S]*)$/i.exec(String(original || ''));
    if (!m) return null;
    const resto = m[1].trim();
    const corte = /[\s,.;:]*(?:^|\s)(?:(?:o\s+)?conte[úu]do(?:\s+(?:é|vai\s+ser|ser[áa]|seria))?|anota(?:\s+(?:para|pra)\s+mim)?(?:\s+que)?|anote(?:\s+(?:para|pra)\s+mim)?(?:\s+que)?|escreve(?:\s+(?:para|pra)\s+mim)?|escreva|(?:o\s+)?texto(?:\s+(?:é|vai\s+ser))?)(?=[\s,.:;]|$)[\s,.:;-]*/i.exec(resto);
    const limpa = (s) => s.replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '');
    const cap = (s) => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
    const titulo = limpa(corte ? resto.slice(0, corte.index) : resto);
    const conteudo = limpa(corte ? resto.slice(corte.index + corte[0].length) : '');
    if (!titulo) return null;
    return { titulo: cap(titulo).slice(0, 200), conteudo: cap(conteudo) };
  }
  async function gcSalvarNotaComTitulo(tc) {
    const p = tc.conteudo ? gcInterpretarNota(tc.conteudo) : { texto: '', data: '', hora: '' };
    const texto = (p.texto || tc.conteudo || '').slice(0, 500);
    const nota = { 'ID': crypto.randomUUID(), 'Título': tc.titulo, 'Nota': texto, 'Data': p.data || '', 'Horário': p.hora || '', 'Status': 'Pendente', 'Cor': '', 'Agendamento': '', 'Aviso': '', 'Agenda ID': '', 'Pós-op ID': '' };
    gcOk(await window.gcSb.from('notas').insert(gcParaBanco('Notas', nota)), 'Notas');
    gcEnviarNotaAoColegaAberto(nota.ID);
    return { ok: 'Nota criada: ' + tc.titulo.slice(0, 60) + (tc.titulo.length > 60 ? '…' : '') };
  }
  async function gcExecutarOrdem(original) {
    const oLista = gcOrdemLista(original);
    if (oLista) return gcAplicarLista(oLista);
    if (String(original).indexOf('LAB|') === 0) {
      let dl = null; try { dl = JSON.parse(String(original).slice(4)); } catch (e) {}
      if (dl) return gcRegistrarLab(dl);
    }
    const tc = gcSepararTituloConteudo(original);
    if (tc) return gcSalvarNotaComTitulo(tc);
    const mlab = /^\s*(?:por favor[,\s]+)?laborat[óo]rio\b[\s,.:;-]*(.*)$/i.exec(String(original));
    if (mlab && mlab[1] && mlab[1].indexOf(',') > 0) return gcRegistrarLab(gcLabDoTexto(mlab[1]));
    const p = gcInterpretarNota(original);
    const texto = p.texto || (original.charAt(0).toUpperCase() + original.slice(1));
    const nota = { 'Nota': texto, 'Data': p.data, 'Horário': p.hora, 'Status': 'Pendente', 'Cor': '', 'Agendamento': '', 'Aviso': '', 'Agenda ID': '', 'Pós-op ID': '' };

    // 1) Agenda: agendar / desmarcar / remarcar
    const pedido = gcExtrairPedidoAgendamento(texto);
    if (pedido) {
      const res = pedido.acao === 'agendar' ? await gcTentarAgendar(nota, pedido, false) : await gcTentarAlterar(nota, pedido);
      if (!res) return { rev: 'Não achei esse paciente para ' + pedido.acao + '.', original: original };
      const est = res.campos['Agendamento'];
      if (['Agendado', 'Desmarcado', 'Remarcado'].indexOf(est) >= 0) return { ok: gcPrimeiraFrase(res.mensagem) };
      if (pedido.acao === 'agendar') {
        return { rev: res.mensagem, original: original, abrir: { aba: 'Agenda', pre: { 'Paciente': String(pedido.nome || '').toUpperCase(), 'Data do atendimento': p.data || '', 'Horário': p.hora ? p.hora.replace('h', ':') : '', 'Procedimento': pedido.procedimento || '', 'Duração': gcRotuloDuracaoSrv(pedido.duracao) } } };
      }
      return { rev: res.mensagem, original: original };
    }

    // 2) Status do paciente: "Maria confirmou / faltou / compareceu / cancelou"
    const ms = /^(?:o\s+|a\s+|paciente\s+)?(.+?)\s+(confirmou|confirmada|confirmado|faltou|compareceu|cancelou|desmarcou)\b/i.exec(texto);
    if (ms && gcTokensNomeSrv(ms[1]).length >= 1 && ms[1].trim().split(/\s+/).length <= 5 && !/[,;]/.test(ms[1])) {
      const r = await gcStatusPaciente(ms[1].trim(), GC_STATUS_PALAVRA[ms[2].toLowerCase()], p.data);
      return r.ok ? r : { rev: r.rev, original: original };
    }

    // 3a) Pós-operatório com a palavra-chave: "Pós-operatório Maria Souza, implante, dia 27" (procedimento opcional)
    const mk = /^\s*p[óo]s[-\s]?operat[óo]rio\b[\s,.:;-]*(?:d[aeo]s?\s+)?(.*)$/i.exec(texto);
    if (mk) {
      let resto = mk[1].replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '');
      let nome = '', proc = '';
      const vir = resto.indexOf(',');
      if (vir > 0) { nome = resto.slice(0, vir); proc = resto.slice(vir + 1); }
      else {
        const pal = resto.split(/\s+/).filter(Boolean);
        let corte = -1;
        // 1º: o nome completo de algum paciente cadastrado no começo da frase (o mais longo vence)
        const listaP = gcOk(await window.gcSb.from('pacientes').select('paciente').limit(5000), 'Pacientes').data || [];
        const chv = pal.map(w => gcTokensNomeSrv(w).join(''));
        let melhor = 0;
        for (const q of listaP) {
          const pk = gcTokensNomeSrv(q.paciente);
          if (!pk.length || pk.length > pal.length || pk.length <= melhor) continue;
          let igual = true;
          for (let i = 0; i < pk.length; i++) if (chv[i] !== pk[i]) { igual = false; break; }
          if (igual) melhor = pk.length;
        }
        if (melhor) corte = melhor;
        for (let k = 1; k <= pal.length && corte < 0; k++) {
          const r = await gcLocalizarPaciente(pal.slice(0, k).join(' '));
          if (r.tipo === 'existe') corte = k;
        }
        if (corte < 0) {
          const i = pal.findIndex((w, ix) => ix > 0 && /^(cirurgia|cirurgias|implantes?|exodontias?|extra[çc][ãa]o|extra[çc][õo]es|sisos?|enxertos?|mini[-\s]?pilar|lente|faceta|protocolo|bichectomia|gengivoplastia|frenectomia)$/i.test(w));
          corte = i > 0 ? i : pal.length;
        }
        nome = pal.slice(0, corte).join(' '); proc = pal.slice(corte).join(' ');
      }
      nome = nome.replace(/[,\s]+$/, '').trim();
      proc = proc.replace(/^[\s,.;:-]*(?:cirurgia\s+)?(?:d[aeo]s?\s+)?/i, '').replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '');
      proc = proc ? gcCap(proc) : '';
      const pre = { 'Paciente': nome.toUpperCase(), 'Procedimento': proc, 'Data da cirurgia': p.data || '' };
      const abrir = { aba: 'Pós-operatório', pre: pre };
      if (!nome) return { rev: 'Não entendi o nome do paciente do pós-operatório.', original: original, abrir: abrir };
      if (!p.data) return { rev: 'Faltou a data da cirurgia de ' + nome.toUpperCase() + '.', original: original, abrir: abrir };
      const pac = await gcLocalizarPaciente(nome);
      if (pac.tipo === 'ambiguo') return { rev: 'Há mais de um paciente parecido com "' + nome + '": ' + pac.opcoes.join(', ') + '. Complete o nome.', original: original, abrir: abrir };
      if (pac.tipo === 'novo') return { rev: '"' + nome.toUpperCase() + '" não está na lista de Pacientes. Confira o nome.', original: original, abrir: abrir };
      pre['Paciente'] = String(pac.paciente.paciente).trim().toUpperCase();
      const res = await gcAdicionarVarios('Pós-operatório', [{ 'Paciente': pre['Paciente'], 'Procedimento': proc, 'Data da cirurgia': p.data }]);
      const lin = gcOk(await window.gcSb.from('pos_operatorio').select('data_1_contato,data_2_contato').eq('id', res.ids[0]).maybeSingle(), 'Pós-operatório').data || {};
      return { ok: 'Pós-operatório: ' + pre['Paciente'] + (proc ? ', ' + proc.toLowerCase() : '') + ', cirurgia ' + gcDataCurta(p.data) + '. Contatos: ' + gcDataCurta(lin.data_1_contato) + ' e ' + gcDataCurta(lin.data_2_contato) };
    }

    // 3) Pós-operatório: "Maria, cirurgia de implante, dia 27"
    const mp = /^(?:p[óo]s[-\s]?operat[óo]rio\s+(?:d[aeo]s?\s+)?)?(.*?)[,\s]*\bcirurgia\b\s*(?:d[aeo]s?\s+)?(.*)$/i.exec(texto);
    if (mp) {
      const nome = mp[1].replace(/[,\s]+$/, '').trim();
      const proc = gcCap(mp[2].replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, ''));
      const pre = { 'Paciente': nome.toUpperCase(), 'Procedimento': proc, 'Data da cirurgia': p.data || '' };
      const abrir = { aba: 'Pós-operatório', pre: pre };
      if (!nome) return { rev: 'Não entendi o nome do paciente do pós-operatório.', original: original, abrir: abrir };
      if (!p.data) return { rev: 'Faltou a data da cirurgia de ' + nome.toUpperCase() + '.', original: original, abrir: abrir };
      const pac = await gcLocalizarPaciente(nome);
      if (pac.tipo === 'ambiguo') return { rev: 'Há mais de um paciente parecido com "' + nome + '": ' + pac.opcoes.join(', ') + '. Complete o nome.', original: original, abrir: abrir };
      if (pac.tipo === 'novo') return { rev: '"' + nome.toUpperCase() + '" não está na lista de Pacientes. Confira o nome.', original: original, abrir: abrir };
      pre['Paciente'] = String(pac.paciente.paciente).trim().toUpperCase();
      const res = await gcAdicionarVarios('Pós-operatório', [{ 'Paciente': pre['Paciente'], 'Procedimento': proc, 'Data da cirurgia': p.data }]);
      const lin = gcOk(await window.gcSb.from('pos_operatorio').select('data_1_contato,data_2_contato').eq('id', res.ids[0]).maybeSingle(), 'Pós-operatório').data || {};
      return { ok: 'Pós-operatório: ' + pre['Paciente'] + (proc ? ', ' + proc.toLowerCase() : '') + ', cirurgia ' + gcDataCurta(p.data) + '. Contatos: ' + gcDataCurta(lin.data_1_contato) + ' e ' + gcDataCurta(lin.data_2_contato) };
    }

    // 4) Qualquer outra fala vira nota
    nota['ID'] = crypto.randomUUID();
    gcOk(await window.gcSb.from('notas').insert(gcParaBanco('Notas', nota)), 'Notas');
    return { ok: 'Anotado: ' + texto.slice(0, 60) + (texto.length > 60 ? '…' : '') };
  }

  // ---- balão de correção (para o que não foi entendido) ----
  function gcEstiloBalao() {
    if (document.getElementById('gcBalaoCss')) return;
    const st = document.createElement('style'); st.id = 'gcBalaoCss';
    st.textContent = '#gcBalao{position:fixed;inset:0;z-index:100001;display:none;align-items:center;justify-content:center;background:rgba(31,41,55,.38);padding:16px;font-family:"Nunito","Segoe UI",system-ui,sans-serif}'
      + '#gcBalao.show{display:flex}#gcBalao .gb{width:100%;max-width:440px;background:#FBD3AE;border-radius:20px;padding:20px 22px;box-shadow:0 14px 40px rgba(42,53,69,.25);color:#1F2937}'
      + '#gcBalao .gb small{font-size:10px;font-weight:700;letter-spacing:.2px;color:rgba(31,41,55,.65)}#gcBalao h3{margin:4px 0 8px;font-size:18px;font-weight:800}'
      + '#gcBalao p{margin:0 0 10px;font-size:13.5px;font-weight:600;line-height:1.5}#gcBalao textarea{width:100%;min-height:62px;border:none;border-radius:12px;padding:10px 12px;font:600 14px "Nunito",sans-serif;background:rgba(255,255,255,.8);resize:vertical;color:#1F2937}'
      + '#gcBalao .gbx{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap}#gcBalao button{font:700 13px "Nunito",sans-serif;border:none;border-radius:999px;padding:10px 16px;cursor:pointer}'
      + '#gcBalao .p{background:#1F2937;color:#fff}#gcBalao .s{background:rgba(255,255,255,.75);color:#1F2937}';
    document.head.appendChild(st);
    const d = document.createElement('div'); d.id = 'gcBalao'; document.body.appendChild(d);
  }
  function gcBalaoRevisao(item, posicao, total) {
    gcEstiloBalao();
    const el = document.getElementById('gcBalao');
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    el.innerHTML = '<div class="gb"><small>Não entendi bem' + (total > 1 ? ' · ' + posicao + ' de ' + total : '') + '</small><h3>Corrija esta ordem</h3>'
      + '<p>' + esc(item.rev) + '</p><textarea id="gcBalaoTexto">' + esc(item.original) + '</textarea>'
      + '<div class="gbx"><button class="p" id="gcBTentar">Tentar de novo</button><button class="s" id="gcBNota">Salvar como nota</button><button class="s" id="gcBDescartar">Descartar</button></div></div>';
    el.classList.add('show');
    const fechar = () => { el.classList.remove('show'); el.innerHTML = ''; gcFilaAtiva = false; setTimeout(gcProximaRevisao, 250); };
    document.getElementById('gcBDescartar').onclick = fechar;
    document.getElementById('gcBNota').onclick = async () => {
      try {
        const t = document.getElementById('gcBalaoTexto').value.trim();
        if (t) { const q = gcInterpretarNota(t); await gcCriarNotaSimples(q.texto || t, q.data, q.hora); mostrarToast('Salvo como nota.'); carregarDados(); }
      } catch (e) { mostrarToast('Não consegui salvar a nota.'); }
      fechar();
    };
    document.getElementById('gcBTentar').onclick = async () => {
      const t = document.getElementById('gcBalaoTexto').value.trim();
      if (!t) return;
      try {
        const r = await gcExecutarOrdem(t);
        if (r.ok) { mostrarToast(r.ok, { tipo: 'ok', ms: 5000 }); carregarDados(); fechar(); return; }
        if (r.abrir) { el.classList.remove('show'); el.innerHTML = ''; gcAbrirFormulario(r); return; }
        item.rev = r.rev; item.original = t; gcBalaoRevisao(item, posicao, total);
      } catch (e) { mostrarToast('Não consegui processar agora. Tente de novo.'); }
    };
  }
  async function gcCriarNotaSimples(texto, data, hora) {
    const nota = { 'ID': crypto.randomUUID(), 'Nota': texto.slice(0, 500), 'Data': data || '', 'Horário': hora || '', 'Status': 'Pendente', 'Cor': '', 'Agendamento': '', 'Aviso': '', 'Agenda ID': '', 'Pós-op ID': '' };
    gcOk(await window.gcSb.from('notas').insert(gcParaBanco('Notas', nota)), 'Notas');
    gcEnviarNotaAoColegaAberto(nota.ID);
  }
  // Se a Notas está aberta numa pessoa ("Usuários"), a nota por voz já sai enviada a ela
  function gcEnviarNotaAoColegaAberto(id) {
    if (typeof NT === 'undefined' || abaAtual !== 'Notas' || NT.area !== 'usuarios' || !NT.pessoa || typeof ntCompartirRapido !== 'function') return;
    ntCompartirRapido(id, NT.pessoa, false);
  }
  function gcAbrirFormulario(item) {
    gcModalDaFila = true;
    abrirPagina(item.abrir.aba);
    abrirModal(null, item.abrir.pre);
    mostrarToast(item.rev, { tipo: 'aviso', ms: 9000 });
  }
  function gcProximaRevisao() {
    if (gcFilaAtiva) return;
    const item = gcFila.shift();
    if (!item) return;
    gcFilaAtiva = true;
    const total = item._total || 1, pos = item._pos || 1;
    if (item.abrir) gcAbrirFormulario(item); else gcBalaoRevisao(item, pos, total);
  }
  // (o trecho que "envolve" fecharModal para abrir a próxima correção da fila
  //  está no fim de js/modal-cadastro.js, porque precisa rodar depois que fecharModal existe)

