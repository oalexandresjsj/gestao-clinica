function calcularAtencao(ref, ctx) {
const itens = [];
const resumos = [];
const coberto = (aba, id) => ctx.coberto.has(aba + ':' + id);
let atrasados = 0, somaAtrasados = 0;
const [ay, am, ad] = ref.split('-').map(Number);
const ehQuarta = new Date(ay, am - 1, ad).getDay() === 3;
boletosNaoQuitados().forEach(r => {
if (coberto('Boletos', r.ID)) return;
const venc = converterParaISO(r['Vencimento']);
const prox = converterParaISO(r['Próxima cobrança']);
const prom = converterParaISO(r['Promessa de pagamento']);
const ult = converterParaISO(r['Último contato']);
const atrasado = venc && venc < ref;
if (!ehQuarta && !(prom && prom <= ref)) return; // cobrança só na quarta, exceto no dia da promessa
if (ult === ref) return; // já tratado hoje
if (prom && prom <= ref && !(prox && prox > ref)) {
itens.push(tarefaBoleto(r, {
tag: 'Promessa de pagamento', tagClass: prom < ref ? 'atraso' : 'lembrete', urgente: prom < ref,
descricao: prom < ref ? `Prometeu pagar em ${formatarData(prom)} e ainda não pagou` : 'Prometeu pagar hoje — confirmar o pagamento'
}));
} else if (prox && prox <= ref) {
itens.push(tarefaBoleto(r, {
tag: 'Cobrança agendada', tagClass: atrasado ? 'atraso' : 'lembrete', urgente: !!atrasado,
descricao: `Contato combinado para ${formatarData(prox)}${ult ? ` • Último contato: ${formatarData(ult)}` : ''}`
}));
} else if (venc === ref) {
itens.push(tarefaBoleto(r, {
tag: 'Vence hoje', tagClass: 'lembrete', urgente: false,
descricao: 'Lembrar o paciente do vencimento de hoje'
}));
} else if (atrasado && !(prox && prox > ref) && !(prom && prom > ref)) {
atrasados++;
somaAtrasados += parseNumero(r['Valor']);
}
});
if (atrasados) {
resumos.push({
texto: `${atrasados} ${atrasados === 1 ? 'boleto vencido' : 'boletos vencidos'} (${formatarMoeda(somaAtrasados)}) sem contato agendado. A cobrança é na quarta-feira.`,
aba: 'Boletos'
});
}
(dados['Pós-operatório'] || []).forEach(r => {
if (coberto('Pós-operatório', r.ID)) return;
const d1 = converterParaISO(r['Data do 1º contato']);
const d2 = converterParaISO(r['Data do 2º contato']);
const feito1 = igual(r['Status do 1º contato'], 'Realizado');
const feito2 = igual(r['Status do 2º contato'], 'Realizado');
if (!feito1 && d1 && d1 <= ref) {
itens.push(tarefaPosOp(r, {
tag: 'Pós-op 1º contato', urgente: d1 < ref,
acao: 'alternarPos1', titleAcao: 'Marcar 1º contato como Realizado',
descricao: `1º contato previsto para ${formatarData(d1)}`
}));
} else if (feito1 && !feito2 && d2 && d2 <= ref) {
itens.push(tarefaPosOp(r, {
tag: 'Pós-op 2º contato', urgente: d2 < ref,
acao: 'alternarPos2', titleAcao: 'Marcar 2º contato como Realizado',
descricao: `2º contato previsto para ${formatarData(d2)}`
}));
}
});
const semRetorno = (dados['Pós-operatório'] || []).filter(r => igual(r['Status do 1º contato'], 'Realizado') && igual(r['Status do 2º contato'], 'Realizado') && !igual(r['Retorno agendado?'], 'Sim')).length;
if (semRetorno) {
resumos.push({
texto: `${semRetorno} ${semRetorno === 1 ? 'paciente do pós-operatório já fez' : 'pacientes do pós-operatório já fizeram'} os 2 contatos e ainda ${semRetorno === 1 ? 'não tem' : 'não têm'} retorno agendado.`,
aba: 'Pós-operatório'
});
}
let labAtrasados = 0;
(dados['Laboratório'] || [])
.filter(r => !r['Data de recebimento'] && !igual(r['Status'], 'Recebido') && !igual(r['Status'], 'Cancelado'))
.forEach(r => {
if (coberto('Laboratório', r.ID)) return;
const prev = converterParaISO(r['Previsão de entrega']);
if (prev === ref) {
itens.push(tarefaLab(r, ref, `Entrega prevista para hoje (${(r['Laboratório'] || 'LAB').toUpperCase()})`));
} else if (prev && prev < ref) {
labAtrasados++;
}
});
if (labAtrasados) {
resumos.push({
texto: `${labAtrasados} ${labAtrasados === 1 ? 'trabalho com entrega atrasada' : 'trabalhos com entrega atrasada'} no laboratório. O dia de cobrar os laboratórios é terça-feira.`,
aba: 'Laboratório'
});
}
orcamentosAbertos().forEach(r => {
if (coberto('Orçamentos', r.ID)) return;
const prox = proximoContatoLead(r);
if (prox && prox <= ref) {
itens.push(tarefaOrcamento(r, {
tag: 'Lead', tagClass: 'lembrete', urgente: false,
descricao: `Contato para hoje • ${textoEtapaLead(r)}`
}));
}
});
(dados['Pacientes'] || []).forEach(p => {
if (coberto('Pacientes', p.ID)) return;
const nasc = converterParaISO(p['Data de nascimento']);
if (nasc && nasc.slice(5) === ref.slice(5)) {
const nome = String(p['Paciente'] || '').toUpperCase();
itens.push({
urgente: false, aba: 'Pacientes', id: p.ID, acao: null,
tag: 'Aniversário', tagClass: 'lembrete',
telefone: p['Telefone'] ? String(p['Telefone']).trim() : '',
msg: `Olá, ${primeiroNome(nome)}! Feliz aniversário! A equipe do Dr. Ítalo Neves deseja muita saúde e um sorriso cada vez mais feliz!`,
titulo: `${nome} faz aniversário hoje`,
descricao: 'Enviar mensagem de parabéns'
});
}
});
(dados['Rotina'] || []).forEach(r => {
const prazo = converterParaISO(r['Prazo']);
if (!igual(r['Status'], 'Concluído') && !igual(r['Status'], 'Cancelado') && prazo && prazo <= ref) {
itens.push({
urgente: prazo < ref, aba: 'Rotina', id: r.ID,
acao: 'alternarRotina', titleAcao: 'Concluir tarefa',
tag: 'Rotina', tagClass: prazo < ref ? 'atraso' : 'lembrete', telefone: '',
titulo: r['Tarefa'] || 'Tarefa operacional',
descricao: `Prazo: ${formatarData(prazo)} (${r['Frequência'] || 'Avulsa'})`
});
}
});
const [y, m] = ref.split('-').map(Number);
const fech = diaFechamentoMesISO(y, m - 1);
const dd = diasEntre(ref, fech);
if (dd > 0 && dd <= 3) {
resumos.push({
texto: `Fechamento do mês em ${dd} ${dd === 1 ? 'dia' : 'dias'} (${nomeDiaSemana(fech)}, ${formatarData(fech)}).`,
aba: null
});
}
itens.sort((a, b) => Number(b.urgente) - Number(a.urgente));
return { itens, resumos };
}
function htmlTarefa(t) {
const idEsc = escaparAtributo(t.id);
const abaEsc = escaparAtributo(t.aba);
let botaoMsg = '';
/* orçamentos: o contato é por ligação ou áudio, sem mensagem pronta */
if ((t.aba === 'Boletos' || t.aba === 'Agenda') && t.msg) {
const chave = (t.aba === 'Agenda' ? 'age:' : 'bol:') + t.id;
mensagensCopiaveis[chave] = t.msg;
botaoMsg = `<button class="icon-btn quick" title="Copiar mensagem" onclick="copiarMensagem('${escaparAtributo(chave)}', '${abaEsc}', '${idEsc}')">${ICONE_MSG}</button>`;
}
return `
<div class="alert-item ${t.urgente ? 'urgent-item' : ''} ${t.esmaecido ? 'dim' : ''}">
<div class="alert-left">
<span class="alert-dot ${t.urgente ? 'urgent' : ''}"></span>
<div>
<div class="alert-title">
<span class="alert-tag ${t.tagClass || ''}">${escaparHTML(t.tag)}</span>${(() => { const rp = (t.aba && t.aba !== 'Notas' && t.aba !== 'Rotina') ? (dados[t.aba] || []).find(x => String(x.ID) === String(t.id)) : null; const np = rp && String(rp['Paciente'] || '').trim(); return (np && typeof gcLinkPac === 'function') ? gcLinkPac(np, escaparHTML(t.titulo)) : escaparHTML(t.titulo); })()}
${t.telefone ? `<span class="alert-phone" style="cursor:pointer" title="Clique para copiar o contato" onclick="copiarContatoTexto('${escaparAtributo(t.telefone)}')">📞 ${escaparHTML(t.telefone)}</span>` : ''}
</div>
<div class="alert-description">${escaparHTML(t.descricao || '')}</div>
</div>
</div>
<div class="alert-actions">
${botaoMsg}
${t.acao ? `<button class="icon-btn quick" title="${escaparAtributo(t.titleAcao || '')}" onclick="executarAlternancia('${abaEsc}', '${idEsc}', '${t.acao}')">✓</button>` : ''}
${t.acao2 ? `<button class="icon-btn" title="${escaparAtributo(t.titleAcao2 || '')}" onclick="executarAlternancia('${abaEsc}', '${idEsc}', '${t.acao2}')">${t.icone2 || '☎'}</button>` : ''}
${t.menuStatus ? `<button class="icon-btn" title="Mudar status (avisado, confirmado, compareceu, faltou...)" onclick="abrirMenuStatusAgenda(event, '${idEsc}')">▾</button>` : ''}
<button class="icon-btn" title="Abrir registro" onclick="abrirRegistroDireto('${abaEsc}', '${idEsc}')">✎</button>
</div>
</div>
`;
}
function htmlSmart(r, ctx) {
let h = '';
(r.textos || []).forEach(t => { h += `<div class="smart-note">${escaparHTML(t)}</div>`; });
const todasLinhas = (r.linhas || []).concat(r.apos || []);
if (todasLinhas.length) {
todasLinhas.forEach(t => ctx.coberto.add(t.aba + ':' + t.id));
h += `<div class="smart-list">${todasLinhas.map(htmlTarefa).join('')}</div>`;
} else if (r.vazio) {
h += `<div class="smart-empty">${escaparHTML(r.vazio)}</div>`;
}
if (r.detalhes && r.detalhes.length) {
r.detalhes.forEach(t => ctx.coberto.add(t.aba + ':' + t.id));
h += `<details class="smart-detalhes"><summary>${escaparHTML(r.detalhesTitulo || 'Ver detalhes')} (${r.detalhes.length})</summary><div class="smart-list">${r.detalhes.map(htmlTarefa).join('')}</div></details>`;
}
return h;
}
function lerPreferencia(chave) {
try { return localStorage.getItem(chave); } catch (e) { return null; }
}
function salvarPreferencia(chave, valor) {
try { localStorage.setItem(chave, valor); } catch (e) { /* ignora */ }
}
let blocosAbertos = new Set();
function alternarBloco(chave) {
const abrindo = !blocosAbertos.has(chave);
if (abrindo) blocosAbertos.add(chave); else blocosAbertos.delete(chave);
renderizarCartilhaDia();
if (abrindo) {
const el = document.querySelector('#cartilhaDia .bloco.aberto');
if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
}
document.addEventListener('keydown', function (e) {
if (e.key !== 'Escape') return;
if (document.getElementById('dlgFundo') || document.querySelector('.modal-overlay.show')) return;
if (document.querySelector('#cartilhaDia .bloco.aberto')) { blocosAbertos.clear(); renderizarCartilhaDia(); }
});
function htmlBlocoCartilha(b, ctx, feitos) {
let feitosBloco = 0;
let contatos = 0;
const itens = b.itens.map(it => typeof it === 'string' ? { t: it } : it);
const aberto = blocosAbertos.has(b.chave);
const pendentes = [];
const corpo = itens.map((it, i) => {
const id = `${b.chave}-${i}`;
const marcado = feitos.has(id);
if (marcado) feitosBloco++; else pendentes.push(it.t);
let smartHtml = '';
if (it.smart && SMART[it.smart]) {
const resultado = SMART[it.smart](ctx.ref, ctx) || {};
contatos += (resultado.linhas || []).length;
smartHtml = htmlSmart(resultado, ctx);
}
if (b.semCheck) return `<div class="check-wrap">${smartHtml}</div>`;
return `
<div class="check-wrap">
<label class="check-item ${marcado ? 'done' : ''}">
<input type="checkbox" ${marcado ? 'checked' : ''} onchange="alternarChecklist('${escaparAtributo(id)}', this.checked)">
<span>${escaparHTML(it.t)}</span>
</label>
${smartHtml}
</div>
`;
}).join('');
const faltam = b.semCheck ? contatos : itens.length - feitosBloco;
const resumo = faltam === 0
? 'Tudo concluído'
: (b.unidade ? `${contatos} ${contatos === 1 ? b.unidade[0] : b.unidade[1]}` : `${faltam} ${faltam === 1 ? 'tarefa' : 'tarefas'}` + (contatos ? ` • ${contatos} ${contatos === 1 ? 'contato' : 'contatos'}` : ''));
const previa = (b.previaFn ? b.previaFn(ctx.ref) : pendentes.slice(0, 2)).map(t => `<div class="bloco-linha">${escaparHTML(t)}</div>`).join('');
const html = `
<div class="bloco ${aberto ? 'aberto' : ''} ${faltam === 0 ? 'completo' : ''}" style="--accent:${b.cor || '#4D6080'}">
<div class="bloco-head" onclick="alternarBloco('${escaparAtributo(b.chave)}')">
<span class="bloco-icone">${b.icone || '•'}</span>
<div class="bloco-tit">
<div class="bloco-nome">${escaparHTML(b.titulo)}</div>
<div class="bloco-resumo">${escaparHTML(resumo)}</div>
</div>
${b.semCheck ? '' : `<span class="bloco-prog">${feitosBloco}/${itens.length}</span>`}
${aberto ? '<span class="bloco-fechar">✕ Fechar</span>' : '<span class="bloco-seta">▾</span>'}
</div>
${aberto ? `<div class="bloco-corpo">${corpo}</div>` : `<div class="bloco-previa">${previa || '<div class="bloco-linha ok">✓ Nada pendente</div>'}</div>`}
</div>
`;
return { html, total: b.semCheck ? 0 : itens.length, feitos: feitosBloco };
}
function navegarDia(delta) {
dataRefDashboard = adicionarDiasISO(dataRefISO(), delta);
if (dataRefDashboard === dataHojeISO()) dataRefDashboard = null;
renderizarCartilhaDia();
}
function irParaHoje() {
dataRefDashboard = null;
renderizarCartilhaDia();
}
function alternarChecklist(itemId, marcado) {
const ref = dataRefISO();
const lista = new Set(checklist[ref] || []);
if (marcado) lista.add(itemId); else lista.delete(itemId);
checklist[ref] = Array.from(lista);
renderizarCartilhaDia();
chamarServidor('salvarChecklistItem', [ref, itemId, marcado], null, () => {
mostrarToast('Não foi possível salvar o check na planilha.');
});
}
function renderizarCartilhaDia() {
const ref = dataRefISO();
const hoje = dataHojeISO();
const ehHoje = ref === hoje;
const dow = diaDaSemana(ref);
const ctx = { ref, coberto: new Set() };
const feitos = new Set(checklist[ref] || []);
const blocos = [];
if (notasDoDia(ref).length) blocos.push(BLOCO_NOTAS_DIA);
if (ehHoje && presencaPendente(ref).length) blocos.push(BLOCO_PRESENCA_DIA);
const [y, m] = ref.split('-').map(Number);
if (ref === diaFechamentoMesISO(y, m - 1)) FECHAMENTO_MES.forEach(b => blocos.push(b));
if (dow >= 1 && dow <= 5) blocos.push(BLOCO_TODO_DIA);
((CARTILHA[dow] || {}).turnos || []).forEach(t => blocos.push(t));
if (dow >= 1 && dow <= 5) blocos.push(BLOCO_LEADS_DIA);
let total = 0, concluidos = 0;
const htmlBlocos = blocos.map(b => {
const r = htmlBlocoCartilha(b, ctx, feitos);
total += r.total;
concluidos += r.feitos;
return r.html;
}).join('');
document.getElementById('diaTitulo').textContent =
`${nomeDiaSemana(ref)}, ${formatarData(ref)}${ehHoje ? ' • Hoje' : ''}`;
const nomesBlocos = ((CARTILHA[dow] || {}).turnos || []).map(t => t.titulo);
document.getElementById('diaSub').textContent = nomesBlocos.length
? 'Foco do dia: ' + nomesBlocos.join(' • ')
: 'Sem rotina fixa na cartilha para este dia';
const pct = total ? Math.round((concluidos / total) * 100) : 0;
document.getElementById('progressoBarra').style.width = pct + '%';
document.getElementById('progressoTexto').textContent = total
? `${concluidos} de ${total} tarefas concluídas (${pct}%) — clique em um bloco para ver o que fazer`
: '';
document.getElementById('cartilhaDia').innerHTML = htmlBlocos
? `<div class="bloco-grid">${htmlBlocos}</div>`
: '<div class="empty">Sem tarefas na cartilha para este dia. Aproveite o descanso!</div>';
document.getElementById('page-dashboard').classList.toggle('foco-ativo', !!document.querySelector('#cartilhaDia .bloco.aberto'));
const atencao = calcularAtencao(ref, ctx);
const htmlResumos = atencao.resumos.map(r => `
<div class="alert-item">
<div class="alert-left">
<span class="alert-dot" style="background:var(--blue)"></span>
<span class="alert-title">${escaparHTML(r.texto)}</span>
</div>
${r.aba ? `<div class="alert-actions"><button class="btn btn-secondary btn-small" onclick="abrirPagina('${escaparAtributo(r.aba)}')">Ver ${escaparHTML(r.aba.toLowerCase())}</button></div>` : ''}
</div>
`).join('');
const qtd = atencao.itens.length + atencao.resumos.length;
document.getElementById('atencaoList').innerHTML = qtd
? atencao.itens.map(htmlTarefa).join('') + htmlResumos
: '<div class="empty">Nada pendente de atenção neste dia. 🎉</div>';
if (ehHoje) {
const tarefasFaltando = Math.max(0, total - concluidos);
const extras = notasDoDia(ref).length + presencaPendente(ref).length;
pendenciasHoje = { tarefas: tarefasFaltando, atencao: qtd, extras: extras, total: tarefasFaltando + qtd + extras };
atualizarFaixaPendencias();
}
return qtd;
}
