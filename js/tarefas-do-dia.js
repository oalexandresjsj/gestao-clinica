function tarefaBoleto(r, { tag, tagClass, urgente, descricao }) {
const nome = (r['Paciente'] || 'PACIENTE').toUpperCase();
const venc = converterParaISO(r['Vencimento']);
const valorFmt = r['Valor'] ? ` • ${formatarMoeda(parseNumero(r['Valor']))}` : '';
const msg = mensagemBoleto(r);
return {
urgente, aba: 'Boletos', id: r.ID,
acao: 'alternarBoleto', titleAcao: 'Dar baixa (Pago)',
acao2: retornoBoleto(r) === 'aguardando' ? 'retornoBoleto' : '', titleAcao2: 'O paciente respondeu — registrar retorno', icone2: '↩',
tag, tagClass, telefone: obterTelefonePaciente(nome), msg,
titulo: `${nome} — ${formatarData(venc)}${valorFmt}`,
descricao: [descricao, textoRetornoBoleto(r)].filter(Boolean).join(' • ')
};
}
function contatosFeitosLead(r) {
const bruto = r['Contatos feitos'];
if (bruto !== '' && bruto !== null && bruto !== undefined && !isNaN(Number(bruto))) return Number(bruto);
const idx = ['1º contato', '2º contato', '3º contato', '4º contato', 'Último contato'].indexOf(r['Etapa do follow-up']);
return idx >= 0 ? idx : 0;
}
function proximoContatoLead(r) {
/* data combinada com o lead tem prioridade sobre o follow-up automático */
const combinada = converterParaISO(r['Aguardar até']);
if (combinada) { const h = dataHojeISO(); return combinada < h ? h : combinada; }
const feitos = contatosFeitosLead(r);
if (feitos >= TOTAL_CONTATOS_LEAD) return '';
const hoje = dataHojeISO();
let base = '';
if (feitos === 0) {
const aval = converterParaISO(r['Data da avaliação']);
if (aval) base = adicionarDiasISO(aval, INTERVALOS_LEAD[0]);
} else {
const ultimo = converterParaISO(r['Último contato']);
if (ultimo) base = adicionarDiasISO(ultimo, INTERVALOS_LEAD[feitos]);
}
if (!base) return converterParaISO(r['Próximo contato']) || '';
if (base < hoje) base = hoje;
return ajustarParaDiaUtil(base);
}
function textoEtapaLead(r) {
const f = contatosFeitosLead(r);
return f >= TOTAL_CONTATOS_LEAD ? 'Cadência concluída' : `Contato ${f + 1} de ${TOTAL_CONTATOS_LEAD}`;
}
function mensagemLeadPadrao(r) {
return `Olá, ${primeiroNome((r['Paciente'] || 'PACIENTE').toUpperCase())}! Ficou alguma dúvida sobre o seu plano de tratamento? Temos horário nesta quinta/sexta para darmos início. Posso reservar para você?`;
}
function tarefaOrcamento(r, { tag, tagClass, urgente, descricao }) {
const nome = (r['Paciente'] || 'PACIENTE').toUpperCase();
const valorFmt = parseNumero(r['Valor do orçamento']) > 0 ? ` • ${formatarMoeda(parseNumero(r['Valor do orçamento']))}` : '';
const objecao = r['Objeção do paciente'] ? ` • Objeção: ${r['Objeção do paciente']}` : '';
return {
urgente, aba: 'Orçamentos', id: r.ID,
acao: 'contatoOrcamento', titleAcao: 'Registrar contato feito e agendar o próximo',
acao2: 'fecharOrcamento', titleAcao2: 'Fechou! Vira paciente', icone2: '★',
tag, tagClass, telefone: obterTelefonePaciente(nome) || (r['Telefone'] ? String(r['Telefone']).trim() : ''),
msg: mensagemLeadPadrao(r),
titulo: `${nome} — ${r['Tratamento'] || 'Orçamento'}${valorFmt}`,
descricao: descricao + objecao
};
}
function tarefaPosOp(r, { tag, urgente, acao, titleAcao, descricao }) {
const nome = (r['Paciente'] || 'PACIENTE').toUpperCase();
return {
urgente, aba: 'Pós-operatório', id: r.ID,
acao, titleAcao, tag, tagClass: urgente ? 'atraso' : 'lembrete',
telefone: obterTelefonePaciente(nome),
titulo: `${nome} — ${r['Procedimento'] || 'Procedimento'}`,
descricao
};
}
function tarefaLab(r, ref, descricaoExtra) {
const nome = (r['Paciente'] || 'PACIENTE').toUpperCase();
const prev = converterParaISO(r['Previsão de entrega']);
const atrasado = prev && prev < ref;
return {
urgente: !!atrasado, aba: 'Laboratório', id: r.ID,
acao: 'alternarLab', titleAcao: 'Marcar como Recebido',
tag: 'Laboratório', tagClass: atrasado ? 'atraso' : 'lembrete', telefone: '',
titulo: `${nome} — ${(r['Material/Serviço'] || 'MATERIAL').toUpperCase()}`,
descricao: descricaoExtra
};
}
const SMART = {
presencaRetorno(ref) {
const lista = presencaPendente(ref);
return {
linhas: lista.map(r => {
const d = converterParaISO(r['Data do atendimento']);
const dif = diasEntre(d, ref);
return {
urgente: false, aba: 'Agenda', id: r.ID,
acao: 'compareceuAgenda', titleAcao: 'Compareceu (sai da lista do pós-operatório)',
acao2: 'faltouAgenda', icone2: '✗', titleAcao2: 'Faltou (o retorno volta para "Não")',
tag: dif === 1 ? 'Ontem' : nomeDiaSemana(d).split('-')[0], tagClass: 'lembrete',
titulo: String(r['Paciente'] || '').toUpperCase(),
descricao: formatarData(d).slice(0, 5) + (r['Horário'] ? ' às ' + horaAmigavel(r['Horário']) : '') + ' • ' + (r['Status'] || 'Pendente') + ' — o paciente veio?'
};
}),
vazio: 'Nenhum retorno pendente de presença.'
};
},
notasDia(ref) {
const notas = notasDoDia(ref);
return { linhas: notas.map(r => tarefaNota(r, ref)), vazio: 'Nenhuma nota para este dia.' };
},
boletosSemana(ref) {
const inicio = inicioSemanaDomingoISO(ref);
const fim = adicionarDiasISO(inicio, 6);
const daSemana = boletosNaoQuitados()
.filter(r => { const v = converterParaISO(r['Vencimento']); return v && v >= inicio && v <= fim; })
.sort(ordenarPorVencimento);
const lista = daSemana.filter(r => {
const ult = converterParaISO(r['Último contato']);
return !(ult && ult >= inicio);
});
const jaLembrados = daSemana.length - lista.length;
const textos = [`Semana de ${formatarData(inicio).slice(0, 5)} a ${formatarData(fim).slice(0, 5)}`];
if (jaLembrados > 0 && lista.length > 0) textos.push(`${jaLembrados} ${jaLembrados === 1 ? 'boleto da semana já foi lembrado' : 'boletos da semana já foram lembrados'}.`);
const contatados = daSemana.filter(r => lista.indexOf(r) < 0).map(r => {
const v = converterParaISO(r['Vencimento']);
const resp = retornoBoleto(r) === 'respondeu';
return tarefaBoleto(r, { tag: resp ? 'Respondeu' : 'Avisado', tagClass: 'lembrete', urgente: false, descricao: 'Vencimento: ' + nomeDiaSemana(v) + ', ' + formatarData(v).slice(0, 5) });
});
return {
detalhes: contatados, detalhesTitulo: 'Ver quem já foi avisado',
linhas: lista.map(r => {
const v = converterParaISO(r['Vencimento']);
const d = diasEntre(ref, v);
const dataTxt = `${nomeDiaSemana(v)}, ${formatarData(v).slice(0, 5)}`;
if (d < 0) {
return tarefaBoleto(r, { tag: 'Venceu', tagClass: 'atraso', urgente: true, descricao: `Venceu ${d === -1 ? 'ontem' : `há ${-d} dias`} (${dataTxt})` });
}
const quando = d === 0 ? 'Vence hoje' : (d === 1 ? 'Vence amanhã' : `Vence em ${d} dias`);
return tarefaBoleto(r, { tag: 'Lembrete', tagClass: 'lembrete', urgente: false, descricao: `${quando} (${dataTxt})` });
}),
textos,
vazio: jaLembrados > 0
? (jaLembrados === 1
? 'O paciente que tinha boleto com vencimento nesta semana já foi contatado.'
: 'Os ' + jaLembrados + ' pacientes que tinham boleto com vencimento nesta semana já foram contatados.')
: 'Nenhum boleto vence nesta semana.'
};
},
boletosVencidos(ref, ctx, todos = false) {
const vencidos = boletosNaoQuitados()
.filter(r => { const v = converterParaISO(r['Vencimento']); return v && v < ref; })
.sort(ordenarPorVencimento);
let aguardando = 0;
let soma = 0;
const linhas = [];
const detalhes = [];
vencidos.forEach(r => {
if (!todos && ctx && ctx.coberto && ctx.coberto.has('Boletos:' + r.ID)) return; // já listado em "Boletos da semana"
const prox = converterParaISO(r['Próxima cobrança']);
const prom = converterParaISO(r['Promessa de pagamento']);
const ult = converterParaISO(r['Último contato']);
if (!todos) {
if (ult === ref || (prox && prox > ref) || (prom && prom > ref)) {
if (!(ult === ref)) aguardando++;
detalhes.push(tarefaBoleto(r, { tag: retornoBoleto(r) === 'respondeu' ? 'Respondeu' : 'Avisado', tagClass: 'lembrete', urgente: false,
descricao: diasEntre(converterParaISO(r['Vencimento']), ref) + ' dias em atraso' }));
return;
}
}
const dias = diasEntre(converterParaISO(r['Vencimento']), ref);
let desc = `${dias} ${dias === 1 ? 'dia' : 'dias'} em atraso`;
if (ult) {
desc += ` • Último contato: ${formatarData(ult)}`;
if (diasEntre(ult, ref) >= 2) desc += ' (sem resposta há 2+ dias — ligar)';
}
if (prom) desc += ` • Promessa: ${formatarData(prom)}`;
soma += parseNumero(r['Valor']);
linhas.push(tarefaBoleto(r, { tag: 'Cobrar', tagClass: 'atraso', urgente: true, descricao: desc }));
});
const textos = [];
if (linhas.length) textos.push(`${linhas.length} ${linhas.length === 1 ? 'boleto' : 'boletos'} • ${formatarMoeda(soma)} em atraso`);
if (aguardando) textos.push(`${aguardando} ${aguardando === 1 ? 'boleto aguarda' : 'boletos aguardam'} a data combinada com o paciente e só voltam à lista nesse dia.`);
return { linhas, textos, detalhes, detalhesTitulo: 'Ver quem já foi cobrado', vazio: 'Nenhum boleto vencido para cobrar.' };
},
agendaConfirmar(ref, ctx) {
const amanha = ajustarParaDiaUtil(adicionarDiasISO(ref, 1));
const doPeriodo = (dados['Agenda'] || [])
.filter(r => { const d = converterParaISO(r['Data do atendimento']); return (d === ref || d === amanha) && !['Cancelado', 'Desmarcou', 'Compareceu', 'Faltou'].some(x => igual(r['Status'], x)); })
.sort((a, b) => (converterParaISO(a['Data do atendimento']) + normalizarHora(a['Horário'])).localeCompare(converterParaISO(b['Data do atendimento']) + normalizarHora(b['Horário'])));
const pendentes = doPeriodo.filter(r => !igual(r['Status'], 'Avisado') && !igual(r['Status'], 'Confirmado'));
const feitos = doPeriodo.filter(r => igual(r['Status'], 'Avisado') || igual(r['Status'], 'Confirmado'));
const hojeN = doPeriodo.filter(r => converterParaISO(r['Data do atendimento']) === ref).length;
const textos = [];
if (doPeriodo.length) textos.push('Hoje: ' + hojeN + (hojeN === 1 ? ' paciente' : ' pacientes') + ' • ' + (amanha === adicionarDiasISO(ref, 1) ? 'Amanhã' : nomeDiaSemana(amanha)) + ': ' + (doPeriodo.length - hojeN) + ' • já avisados/confirmados: ' + feitos.length + ' de ' + doPeriodo.length);
return {
textos,
linhas: pendentes.map(r => tarefaAgenda(r, ref, false)),
apos: feitos.map(r => tarefaAgenda(r, ref, true)),
vazio: (dados['Agenda'] || []).length ? 'Nenhum atendimento para hoje ou amanhã na agenda.' : 'Agenda vazia: use "Importar agenda (PDF)" para carregar os atendimentos.'
};
},
inadimplentes(ref, ctx) { return SMART.boletosVencidos(ref, ctx, true); },
boletosMes(ref) {
const prefixo = ref.slice(0, 7);
const doMes = (dados['Boletos'] || []).filter(r => converterParaISO(r['Vencimento']).startsWith(prefixo) && !igual(r['Status'], 'Cancelado'));
const pagos = doMes.filter(r => igual(r['Status'], 'Pago'));
const abertos = doMes.filter(r => !igual(r['Status'], 'Pago') && converterParaISO(r['Vencimento']) >= ref);
const atrasados = doMes.filter(r => !igual(r['Status'], 'Pago') && converterParaISO(r['Vencimento']) < ref);
return {
textos: [
`Pagos: ${pagos.length} (${formatarMoeda(somarValores(pagos, 'Valor'))})`,
`Em aberto: ${abertos.length} (${formatarMoeda(somarValores(abertos, 'Valor'))})`,
`Em atraso: ${atrasados.length} (${formatarMoeda(somarValores(atrasados, 'Valor'))})`
]
};
},
boletosProxMes(ref) {
const [y, m] = ref.split('-').map(Number);
const prefixo = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
const lista = (dados['Boletos'] || []).filter(r => converterParaISO(r['Vencimento']).startsWith(prefixo) && !igual(r['Status'], 'Cancelado'));
return {
textos: [lista.length
? `${lista.length} ${lista.length === 1 ? 'boleto lançado' : 'boletos lançados'} para o próximo mês (${formatarMoeda(somarValores(lista, 'Valor'))}). Conferir se todos foram emitidos e enviados.`
: 'Nenhum boleto lançado para o próximo mês — conferir se já foram emitidos.']
};
},
faturamentoMes(ref) {
const prefixo = ref.slice(0, 7);
const fechados = (dados['Orçamentos'] || []).filter(r => {
if (r['Resultado'] !== 'Fechou') return false;
const ref2 = converterParaISO(r['Último contato']) || converterParaISO(r['Data da avaliação']);
return ref2.startsWith(prefixo);
});
const recebidos = (dados['Boletos'] || []).filter(r => igual(r['Status'], 'Pago') && converterParaISO(r['Data do pagamento']).startsWith(prefixo));
return {
textos: [
`Fechado no mês: ${formatarMoeda(somarValores(fechados, 'Valor do orçamento'))} (${fechados.length} ${fechados.length === 1 ? 'orçamento' : 'orçamentos'})`,
`Recebido no mês: ${formatarMoeda(somarValores(recebidos, 'Valor'))} (${recebidos.length} ${recebidos.length === 1 ? 'boleto pago' : 'boletos pagos'})`
]
};
},
labPendentes(ref) {
const lista = (dados['Laboratório'] || [])
.filter(r => !r['Data de recebimento'] && !igual(r['Status'], 'Recebido') && !igual(r['Status'], 'Cancelado'))
.sort((a, b) => (converterParaISO(a['Previsão de entrega']) || '9999').localeCompare(converterParaISO(b['Previsão de entrega']) || '9999'));
return {
linhas: lista.map(r => {
const prev = converterParaISO(r['Previsão de entrega']);
const envio = converterParaISO(r['Data de envio']);
const desc = `${(r['Laboratório'] || 'LAB').toUpperCase()} • Enviado: ${envio ? formatarData(envio) : '—'} • Previsão: ${prev ? formatarData(prev) : 'sem previsão'}${prev && prev < ref ? ' (atrasado)' : ''}`;
return tarefaLab(r, ref, desc);
}),
vazio: 'Nenhum trabalho pendente nos laboratórios.'
};
},
labAvisar(ref) {
const limite = adicionarDiasISO(ref, -10);
const lista = (dados['Laboratório'] || []).filter(r => {
const rec = converterParaISO(r['Data de recebimento']);
return rec && rec >= limite && rec <= ref;
});
return {
linhas: lista.map(r => {
const nome = (r['Paciente'] || 'PACIENTE').toUpperCase();
return {
urgente: false, aba: 'Laboratório', id: r.ID, acao: null,
tag: 'Trabalho pronto', tagClass: 'lembrete', telefone: obterTelefonePaciente(nome),
msg: `Olá, ${primeiroNome(nome)}! Seu trabalho já chegou do laboratório. Vamos agendar a instalação?`,
titulo: `${nome} — ${(r['Material/Serviço'] || 'MATERIAL').toUpperCase()}`,
descricao: `Chegou em ${formatarData(r['Data de recebimento'])} • Agendar instalação/prova`
};
}),
vazio: 'Nenhum trabalho recebido nos últimos 10 dias aguardando aviso.'
};
},
orcSemanaPassada(ref) {
const ini = adicionarDiasISO(inicioDaSemanaISO(ref), -7);
const fim = adicionarDiasISO(ini, 6);
const lista = orcamentosAbertos().filter(r => {
const av = converterParaISO(r['Data da avaliação']);
return av && av >= ini && av <= fim && converterParaISO(r['Último contato']) !== ref;
});
return {
linhas: lista.map(r => tarefaOrcamento(r, {
tag: 'Lead', tagClass: 'lembrete', urgente: false,
descricao: `Avaliação em ${formatarData(r['Data da avaliação'])} • ${textoEtapaLead(r)}`
})),
vazio: 'Nenhum lead em aberto da semana passada.'
};
},
leadsHoje(ref, ctx) {
const devidos = [];
orcamentosAbertos().forEach(r => {
if (ctx && ctx.coberto && ctx.coberto.has('Orçamentos:' + r.ID)) return;
const prox = proximoContatoLead(r);
if (prox && prox <= ref) devidos.push(r);
});
devidos.sort((a, b) => proximoContatoLead(a).localeCompare(proximoContatoLead(b)));
/* paciente com mais de um orçamento em aberto: um contato só (o mais próximo) */
const vistos = new Set();
const unicos = devidos.filter(r => { const k = gcChaveNome(r['Paciente']) || ('id:' + r.ID); if (vistos.has(k)) return false; vistos.add(k); return true; });
devidos.length = 0; devidos.push(...unicos);
const LIMITE = 10;
const linhas = devidos.slice(0, LIMITE).map(r => tarefaOrcamento(r, {
tag: 'Hoje', tagClass: 'lembrete', urgente: false,
descricao: textoEtapaLead(r)
}));
const textos = [];
if (devidos.length > LIMITE) textos.push(`Mostrando ${LIMITE} de ${devidos.length} leads para contatar — veja os demais na aba Orçamento em aberto.`);
return { linhas, textos, vazio: 'Nenhum lead para contatar hoje.' };
},
orcSegundoContato(ref) {
const lista = orcamentosAbertos().filter(r => contatosFeitosLead(r) === 1 && converterParaISO(r['Último contato']) !== ref);
return {
linhas: lista.map(r => {
const ult = converterParaISO(r['Último contato']);
return tarefaOrcamento(r, {
tag: '2º contato', tagClass: 'lembrete', urgente: false,
descricao: ult ? `1º contato feito em ${formatarData(ult)}` : 'Ainda sem contato registrado'
});
}),
vazio: 'Nenhum lead aguardando segundo contato.'
};
},
orcMes(ref) {
const prefixo = ref.slice(0, 7);
const lista = orcamentosAbertos().filter(r => converterParaISO(r['Data da avaliação']).startsWith(prefixo));
return {
linhas: lista.map(r => tarefaOrcamento(r, {
tag: 'Última msg', tagClass: 'atraso', urgente: true,
descricao: `Avaliação em ${formatarData(r['Data da avaliação'])} • ${textoEtapaLead(r)}`
})),
vazio: 'Nenhum lead do mês em aberto.'
};
},
posSemanaPassada(ref) {
const ini = adicionarDiasISO(inicioDaSemanaISO(ref), -7);
const fim = adicionarDiasISO(ini, 6);
const lista = (dados['Pós-operatório'] || []).filter(r => {
const c = converterParaISO(r['Data da cirurgia']);
return c && c >= ini && c <= fim;
});
return {
linhas: lista.map(r => {
const feito1 = igual(r['Status do 1º contato'], 'Realizado');
const feito2 = igual(r['Status do 2º contato'], 'Realizado');
return tarefaPosOp(r, {
tag: 'Pós-op', urgente: false,
acao: !feito1 ? 'alternarPos1' : (!feito2 ? 'alternarPos2' : null),
titleAcao: !feito1 ? 'Marcar 1º contato como Realizado' : 'Marcar 2º contato como Realizado',
descricao: `Cirurgia em ${formatarData(r['Data da cirurgia'])} • 1º contato: ${r['Status do 1º contato'] || 'Pendente'} • 2º contato: ${r['Status do 2º contato'] || 'Pendente'}`
});
}),
vazio: 'Nenhum procedimento registrado na semana passada.'
};
},
aniversariosSemana(ref) {
const ini = inicioDaSemanaISO(ref);
const fim = adicionarDiasISO(ini, 6);
const anos = Array.from(new Set([ini.slice(0, 4), fim.slice(0, 4)]));
const lista = [];
(dados['Pacientes'] || []).forEach(p => {
const nasc = converterParaISO(p['Data de nascimento']);
if (!nasc) return;
anos.forEach(ano => {
const aniv = `${ano}-${nasc.slice(5)}`;
if (aniv >= ini && aniv <= fim) lista.push({ p, aniv });
});
});
lista.sort((a, b) => a.aniv.localeCompare(b.aniv));
return {
linhas: lista.map(({ p, aniv }) => {
const nome = String(p['Paciente'] || '').toUpperCase();
return {
urgente: false, aba: 'Pacientes', id: p.ID, acao: null,
tag: 'Aniversário', tagClass: 'lembrete',
telefone: p['Telefone'] ? String(p['Telefone']).trim() : '',
msg: `Olá, ${primeiroNome(nome)}! Feliz aniversário! A equipe do Dr. Ítalo Neves deseja muita saúde e um sorriso cada vez mais feliz!`,
titulo: nome,
descricao: `${nomeDiaSemana(aniv)}, ${formatarData(aniv)}${aniv === ref ? ' — é hoje!' : ''}`
};
}),
vazio: 'Nenhum aniversariante nesta semana.'
};
},
relatorioSemana(ref) {
const ini = inicioDaSemanaISO(ref);
const fim = adicionarDiasISO(ini, 6);
const naSemana = (iso) => iso && iso >= ini && iso <= fim;
const avaliacoes = (dados['Orçamentos'] || []).filter(r => naSemana(converterParaISO(r['Data da avaliação'])));
const fechados = (dados['Orçamentos'] || []).filter(r => r['Resultado'] === 'Fechou' && naSemana(converterParaISO(r['Último contato'])));
const mB = calcularMetricasBoletos();
return {
textos: [
`Avaliações / orçamentos feitos na semana: ${avaliacoes.length} (${formatarMoeda(somarValores(avaliacoes, 'Valor do orçamento'))})`,
`Fechamentos na semana: ${fechados.length} (${formatarMoeda(somarValores(fechados, 'Valor do orçamento'))})`,
`Boletos em atraso: ${mB.atrasados.length} (${formatarMoeda(mB.somaAtrasado)})`,
'Leads recebidos: preencher manualmente (o app ainda não registra leads).'
]
};
}
};
