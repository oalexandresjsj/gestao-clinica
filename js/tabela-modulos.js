let pendenciasHoje = { tarefas: 0, atencao: 0, extras: 0, total: 0 };
function ajustarAlturas() {
['agendaGrade', 'tableWrap'].forEach(id => {
const el = document.getElementById(id);
if (!el) return;
if (!el.offsetParent) { el.style.maxHeight = ''; return; }
const topo = el.getBoundingClientRect().top;
el.style.maxHeight = Math.max(240, window.innerHeight - topo - 66) + 'px';
el.style.overflowY = 'auto';
});
}
window.addEventListener('resize', () => ajustarAlturas());
window.addEventListener('beforeprint', () => {
let st = document.getElementById('estiloPaisagem');
if (!st) { st = document.createElement('style'); st.id = 'estiloPaisagem'; document.head.appendChild(st); }
st.textContent = document.body.classList.contains('imp-rel') ? '@page { size: A4; margin: 12mm; }' : abaAtual === 'Agenda' && !agendaDiaSel ? '@page { size: A4 landscape; margin: 8mm; }' : '@page { margin: 10mm; }';
});
function atualizarFaixaPendencias() {
const n = pendenciasHoje.total;
const badge = document.getElementById('badgeRotina');
if (badge) { badge.textContent = n > 99 ? '99+' : String(n); badge.style.display = n ? 'inline-flex' : 'none'; }
const faixa = document.getElementById('faixaPendencias');
if (!faixa) return;
const partes = [];
if (pendenciasHoje.tarefas) partes.push(pendenciasHoje.tarefas + (pendenciasHoje.tarefas === 1 ? ' tarefa do dia' : ' tarefas do dia'));
if (pendenciasHoje.extras) partes.push(pendenciasHoje.extras + (pendenciasHoje.extras === 1 ? ' nota/retorno' : ' notas/retornos'));
if (pendenciasHoje.atencao) partes.push(pendenciasHoje.atencao + (pendenciasHoje.atencao === 1 ? ' item de atenção' : ' itens de atenção'));
if (false && abaAtual === 'Agenda' && n && document /* faixa desligada: aba Rotina removida do menu */.getElementById('page-module').classList.contains('active')) {
faixa.style.display = 'flex';
faixa.innerHTML = '<strong>' + n + (n === 1 ? ' pendência hoje' : ' pendências hoje') + '</strong><span>' + escaparHTML(partes.join(' • ')) + '</span><span class="ir">Ver na Rotina ›</span>';
} else {
faixa.style.display = 'none';
}
setTimeout(ajustarAlturas, 0);
}
function atualizarDashboard() {
const pacientes = dados['Pacientes'] || [];
const pos = dados['Pós-operatório'] || [];
const laboratorio = dados['Laboratório'] || [];
const mBoletos = calcularMetricasBoletos();
const mInd = calcularMetricasIndicacoes();
const posPendentes = pos.filter(r =>
!igual(r['Status do 1º contato'], 'Realizado') || !igual(r['Status do 2º contato'], 'Realizado')
);
const labPendentes = laboratorio.filter(r => !r['Data de recebimento'] && !igual(r['Status'], 'Recebido'));
const orcAbertos = orcamentosAbertos();
document.getElementById('statBoletosAtrasados').textContent = formatarMoeda(mBoletos.somaAtrasado);
document.getElementById('statBoletosDesc').textContent =
`${mBoletos.atrasados.length} atrasados • ${formatarMoeda(mBoletos.somaVencerMes)} a vencer no mês`;
document.getElementById('statPos').textContent = posPendentes.length;
document.getElementById('statLab').textContent = labPendentes.length;
document.getElementById('statOrcamentos').textContent = orcAbertos.length;
const qtdAtencao = renderizarCartilhaDia();
document.getElementById('summaryList').innerHTML = [
['Itens que precisam de atenção', qtdAtencao],
['Boletos em atraso', formatarMoeda(mBoletos.somaAtrasado)],
['Boletos a vencer no mês', formatarMoeda(mBoletos.somaVencerMes)],
['Comissão indicações (1%)', formatarMoeda(mInd.comissaoFechada)],
['Indicações pendentes contato', mInd.pendentes],
['Pacientes cadastrados (sem leads)', pacientes.filter(p => gcSituacaoPessoa(p['Paciente']) !== 'lead').length],
['Pós-operatórios pendentes', posPendentes.length],
['Materiais no laboratório', labPendentes.length],
['Leads em aberto', orcAbertos.length]
].map(([rotulo, valor]) => `
<div class="alert-item">
<div class="alert-left">
<span class="alert-dot" style="background:var(--blue)"></span>
<span class="alert-title">${escaparHTML(rotulo)}</span>
</div>
<strong>${valor}</strong>
</div>
`).join('');
}
function abrirRegistroDireto(aba, id) {
if (aba === 'Notas') { editarNota(id); return; }
abrirPagina(aba);
abrirModal(id);
}
const ordenacaoPorAba = {};
function ordenarPor(campo) {
const atual = ordenacaoPorAba[abaAtual];
if (!atual || atual.campo !== campo) ordenacaoPorAba[abaAtual] = { campo, dir: 'asc' };
else if (atual.dir === 'asc') ordenacaoPorAba[abaAtual] = { campo, dir: 'desc' };
else delete ordenacaoPorAba[abaAtual];
renderizarTabela();
}
function valorParaOrdenar(registro, campo) {
if (abaAtual === 'Orçamentos' && campo === 'Próximo contato') {
const aberto = !registro['Resultado'] || registro['Resultado'] === 'Em aberto';
return { tipo: 'data', v: aberto ? proximoContatoLead(registro) : '' };
}
if (abaAtual === 'Orçamentos' && campo === 'Última conversa') {
const h = gcHistoricoLead(registro), u = h[h.length - 1];
return { tipo: 'data', v: (u && u.d) || converterParaISO(registro['Último contato']) || '' };
}
const bruto = registro[campo];
if (bruto === null || bruto === undefined || bruto === '') return { tipo: 'vazio', v: '' };
if (CAMPOS_DATA.has(campo)) return { tipo: 'data', v: converterParaISO(bruto) || '' };
if (/valor|comiss|parcela|contatos feitos/i.test(campo)) {
const n = parseNumero(bruto);
return { tipo: 'numero', v: isNaN(n) ? '' : n };
}
return { tipo: 'texto', v: String(bruto).trim() };
}
function aplicarOrdenacao(lista) {
const ord = ordenacaoPorAba[abaAtual];
if (!ord) return lista;
const sinal = ord.dir === 'asc' ? 1 : -1;
return lista
.map((registro, i) => ({ registro, i, chave: valorParaOrdenar(registro, ord.campo) }))
.sort((a, b) => {
const va = a.chave, vb = b.chave;
const vazioA = va.v === '' || va.v === null, vazioB = vb.v === '' || vb.v === null;
if (vazioA !== vazioB) return vazioA ? 1 : -1;      // vazios sempre no fim
let c = 0;
if (!vazioA) {
if (va.tipo === 'numero' && vb.tipo === 'numero') c = va.v - vb.v;
else if (va.tipo === 'data' && vb.tipo === 'data') c = va.v.localeCompare(vb.v);
else c = String(va.v).localeCompare(String(vb.v), 'pt-BR', { numeric: true, sensitivity: 'base' });
}
return c !== 0 ? c * sinal : a.i - b.i;
})
.map(x => x.registro);
}
function renderizarTabela() {
setTimeout(ajustarAlturas, 0);
atualizarResumosModulos();
const painel = document.getElementById('boletosPainel');
const wrap = document.getElementById('tableWrap');
const painelAg = document.getElementById('agendaPainel');
const painelNotas = document.getElementById('notasPainel');
if (abaAtual === 'Notas') {
painel.style.display = 'none'; painelAg.style.display = 'none';
document.getElementById('agendaGrade').style.display = 'none';
document.getElementById('bolPop').classList.remove('aberto');
renderizarRelatorioBoletos(false);
wrap.style.display = 'none';
document.getElementById('orcBarra').style.display = 'none';
document.getElementById('orcGrade').style.display = 'none';
painelNotas.style.display = 'block';
renderizarNotas();
return;
}
painelNotas.style.display = 'none';
if (abaAtual === 'Agenda') {
painelAg.style.display = 'block';
renderizarPainelAgenda();
} else {
painelAg.style.display = 'none';
}
if (abaAtual === 'Boletos') {
painel.style.display = 'block';
renderizarPainelBoletos();
} else {
painel.style.display = 'none';
document.getElementById('bolPop').classList.remove('aberto');
}
const campos = ABAS[abaAtual];
const colunas = COLUNAS_LISTA[abaAtual] || campos.filter(c => c !== 'ID');
const busca = pacNormaliza(document.getElementById('searchInput').value);
const buscaDig = pacDigitosDaBusca(document.getElementById('searchInput').value);
const filtroStatus = document.getElementById('statusFilter').value;
const baseRegistros = abaAtual === 'Indicações'
? obterListaCompletaIndicacoes()
: (dados[abaAtual] || []);
const _oculta = !busca && !filtroStatus && (abaAtual === 'Boletos' || abaAtual === 'Agenda');
const filtrados = _oculta ? [] : baseRegistros.filter(registro => {
const bateBusca = !busca || campos.some(campo => pacNormaliza(registro[campo] ?? '').includes(busca))
|| (!!buscaDig && campos.some(campo => /telefone|cpf/i.test(campo) && pacSoDigitos(registro[campo]).includes(buscaDig)));
if (!bateBusca) return false;
if (abaAtual === 'Agenda' && !busca && !agendaNoPeriodo(registro)) return false;
if (abaAtual === 'Agenda' && !busca && !filtroStatus && ehDesmarcado(registro)) return false;
if (filtroStatus && ![registro['Status'], registro['Resultado']].includes(filtroStatus)) {
return false;
}
return true;
});
if (abaAtual === 'Agenda') {
filtrados.sort((a, b) => (converterParaISO(a['Data do atendimento']) + normalizarHora(a['Horário'])).localeCompare(converterParaISO(b['Data do atendimento']) + normalizarHora(b['Horário'])));
}
if (abaAtual === 'Boletos') {
filtrados.sort((a, b) => {
const va = converterParaISO(a['Vencimento']) || '9999-12-31';
const vb = converterParaISO(b['Vencimento']) || '9999-12-31';
return va.localeCompare(vb);
});
}
if (abaAtual === 'Indicações') {
filtrados.sort((a, b) => {
const pA = igual(a['Status'] || 'Pendente', 'Pendente') ? 0 : 1;
const pB = igual(b['Status'] || 'Pendente', 'Pendente') ? 0 : 1;
if (pA !== pB) return pA - pB;
return String(a['Paciente'] || '').localeCompare(String(b['Paciente'] || ''), 'pt-BR');
});
}
/* Orçamento em aberto: filtro Lead / Paciente e visão em lista ou grade */
const orcBarra = document.getElementById('orcBarra'), orcGrade = document.getElementById('orcGrade');
let orcEmGrade = false;
if (abaAtual === 'Orçamentos') {
gcRenderizarBarraOrc(filtrados);
orcBarra.style.display = '';
if (gcFiltroTipoOrc) { const f = filtrados.filter(r => gcTipoOrc(r) === gcFiltroTipoOrc); filtrados.length = 0; filtrados.push(...f); }
orcEmGrade = gcVisaoOrc === 'grade';
} else orcBarra.style.display = 'none';
orcGrade.style.display = orcEmGrade ? '' : 'none';
const relatorioBoletos = abaAtual === 'Boletos' && !busca && !filtroStatus;
const esconderTabela = relatorioBoletos || orcEmGrade;
renderizarRelatorioBoletos(relatorioBoletos);
const mostrarGrade = abaAtual === 'Agenda' && !busca && !filtroStatus;
wrap.style.display = (esconderTabela || mostrarGrade) ? 'none' : '';
const gradeEl = document.getElementById('agendaGrade');
gradeEl.style.display = mostrarGrade ? 'block' : 'none';
if (mostrarGrade) renderizarAgendaGrade();
const ordAtual = ordenacaoPorAba[abaAtual];
const listaOrdenada = aplicarOrdenacao(filtrados);
if (orcEmGrade) gcRenderizarGradeOrc(listaOrdenada);
document.getElementById('tableHead').innerHTML = `
<tr>
${colunas.map(c => {
const ativo = ordAtual && ordAtual.campo === c;
const seta = ativo ? (ordAtual.dir === 'asc' ? '▲' : '▼') : '↕';
return `<th class="ordenavel ${ativo ? 'ordenado' : ''}" title="Clique para ordenar" onclick="ordenarPor('${escaparAtributo(c)}')">${escaparHTML(c)}<span class="seta-ord">${seta}</span></th>`;
}).join('')}
<th class="no-print sticky-actions">Ações</th>
</tr>
`;
document.getElementById('tableBody').innerHTML = listaOrdenada.length
? listaOrdenada.map(registro => {
const virtual = ehRegistroVirtual(registro.ID);
return `
<tr>
${colunas.map(campo => `<td>${renderizarCelula(campo, registro[campo], registro.ID)}</td>`).join('')}
<td class="no-print sticky-actions">
<div class="actions">
${gerarBotoesRapidos(registro)}
<button class="icon-btn" title="Preencher / Editar" onclick="abrirModal('${escaparAtributo(registro.ID)}')">✎</button>
${virtual ? '' : `<button class="icon-btn delete" title="Excluir registro salvo" onclick="confirmarExclusao('${escaparAtributo(registro.ID)}')">🗑</button>`}
</div>
</td>
</tr>
`;
}).join('')
: `<tr><td colspan="${colunas.length + 1}" class="empty">Nenhum registro encontrado.</td></tr>`;
document.getElementById('recordCount').textContent = mostrarGrade ? '' : relatorioBoletos
? 'Clique em um mês ou paciente para ver os detalhes. Para o relatório completo, use Exportar PDF.'
: `${filtrados.length} registro(s) exibido(s)`;
}
function gerarBotoesRapidos(r) {
const id = escaparAtributo(r.ID);
const aba = escaparAtributo(abaAtual);
let botoes = '';
if (abaAtual === 'Boletos') {
const pago = igual(r['Status'], 'Pago');
botoes += pago
? `<button class="icon-btn undo" title="Voltar para Pendente" onclick="executarAlternancia('${aba}', '${id}', 'alternarBoleto')">↺</button>`
: `<button class="icon-btn quick" title="Baixar como Pago" onclick="executarAlternancia('${aba}', '${id}', 'alternarBoleto')">✓</button>`;
if (!pago && !igual(r['Status'], 'Cancelado')) {
const chaveMsg = 'bol:' + r.ID;
mensagensCopiaveis[chaveMsg] = mensagemBoleto(r);
botoes += `<button class="icon-btn" title="Copiar mensagem de cobrança" onclick="copiarMensagem('${escaparAtributo(chaveMsg)}', '${aba}', '${id}')">${ICONE_ZAP}</button>`;
}
}
if (abaAtual === 'Agenda') {
const chaveAg = 'age:' + r.ID;
mensagensCopiaveis[chaveAg] = mensagemAgenda(r);
if (!igual(r['Status'], 'Cancelado')) {
botoes += `<button class="icon-btn quick" title="Copiar mensagem de confirmação" onclick="copiarMensagem('${escaparAtributo(chaveAg)}', '${aba}', '${id}')">${ICONE_ZAP}</button>`;
}
if (!['Confirmado', 'Cancelado', 'Desmarcou', 'Compareceu', 'Faltou'].some(x => igual(r['Status'], x))) {
botoes += `<button class="icon-btn quick" title="O paciente confirmou presença" onclick="executarAlternancia('${aba}', '${id}', 'confirmarAgenda')">✓</button>`;
}
}
if (abaAtual === 'Pós-operatório') {
if (!igual(r['Status do 1º contato'], 'Realizado')) {
botoes += `<button class="icon-btn quick" title="Concluir 1º Contato" onclick="executarAlternancia('${aba}', '${id}', 'alternarPos1')">✓</button>`;
} else if (!igual(r['Status do 2º contato'], 'Realizado')) {
botoes += `<button class="icon-btn quick" title="Concluir 2º Contato" onclick="executarAlternancia('${aba}', '${id}', 'alternarPos2')">✓</button>`;
}
const agendado = igual(r['Retorno agendado?'], 'Sim');
botoes += `<button class="icon-btn ${agendado ? 'undo' : ''}" title="${agendado ? 'Desmarcar retorno' : 'Marcar retorno como agendado'}" onclick="executarAlternancia('${aba}', '${id}', 'alternarRetorno')">▦</button>`;
}
if (abaAtual === 'Laboratório') {
const recebido = igual(r['Status'], 'Recebido');
botoes += recebido
? `<button class="icon-btn undo" title="Desfazer recebimento" onclick="executarAlternancia('${aba}', '${id}', 'alternarLab')">↺</button>`
: `<button class="icon-btn quick" title="Marcar como Recebido" onclick="executarAlternancia('${aba}', '${id}', 'alternarLab')">✓</button>`;
botoes += `<button class="icon-btn quick" title="Chamar o laboratório no WhatsApp" onclick="gcLabZap('${id}')">☎</button>`;
}
if (abaAtual === 'Pacientes' && gcSituacaoPessoa(r['Paciente']) !== 'lead') {
botoes += `<button class="icon-btn quick gc-virarlead" title="Transformar em lead (abre o orçamento)" onclick="virarLead('${id}')">➜</button>`;
}
if (abaAtual === 'Rotina') {
const concluido = igual(r['Status'], 'Concluído');
botoes += concluido
? `<button class="icon-btn undo" title="Reabrir tarefa" onclick="executarAlternancia('${aba}', '${id}', 'alternarRotina')">↺</button>`
: `<button class="icon-btn quick" title="Concluir tarefa" onclick="executarAlternancia('${aba}', '${id}', 'alternarRotina')">✓</button>`;
}
if (abaAtual === 'Orçamentos' && !RESULTADOS_ENCERRADOS.includes(r['Resultado'])) {
botoes += `<button class="icon-btn quick" title="Registrar conversa (o que foi falado e quando falar de novo)" onclick="gcRegistrarConversaLead('${id}')">✍</button>`;
botoes += `<button class="icon-btn quick" title="Registrar contato feito e agendar o próximo" onclick="executarAlternancia('${aba}', '${id}', 'contatoOrcamento')">☎</button>`;
botoes += `<button class="icon-btn quick" title="Fechou! Vira paciente" onclick="executarAlternancia('${aba}', '${id}', 'fecharOrcamento')">★</button>`;
botoes += `<button class="icon-btn delete" title="Marcar como Não fechou" onclick="executarAlternancia('${aba}', '${id}', 'perderOrcamento')">✕</button>`;
}
if (abaAtual === 'Indicações') {
const pendente = !r['Status'] || igual(r['Status'], 'Pendente');
const pacEsc = escaparAtributo(r['Paciente'] || '');
botoes += pendente
? `<button class="icon-btn quick" title="Marcar que já falei sobre indicação" onclick="executarAlternancia('${aba}', '${id}', 'alternarIndicacao')">✓</button>`
: `<button class="icon-btn undo" title="Voltar para Pendente" onclick="executarAlternancia('${aba}', '${id}', 'alternarIndicacao')">↺</button>`;
botoes += `<button class="icon-btn quick" title="Enviar mensagem ao indicado pelo WhatsApp" onclick="gcIndicacaoZap('${id}')">💬</button>`;
botoes += `<button class="icon-btn" title="Nova indicação deste paciente" onclick="novaIndicacaoDoPaciente('${pacEsc}')">+</button>`;
}
return botoes;
}
/* WhatsApp para o indicado: abre a conversa com a mensagem pronta; quem envia é a clínica, clicando em enviar */
function gcIndicacaoZap(id) {
const reg = obterListaCompletaIndicacoes().find(r => String(r.ID) === String(id));
if (!reg) return;
const indicado = primeiroNome(reg['Indicado'] || '');
if (!indicado) { mostrarToast('Esta indicação não tem o nome do indicado.'); return; }
const tel = String(reg['Telefone do indicado'] || '').replace(/\D/g, '');
if (!tel) { mostrarToast(indicado + ' está sem telefone. Cadastre o telefone do indicado primeiro.'); return; }
const numero = tel.length <= 11 ? '55' + tel : tel;
const indicou = primeiroNome(reg['Paciente'] || '') || 'uma pessoa da clínica';
const texto = 'Olá, ' + indicado + '! ' + saudacaoDoMomento() + ', tudo bem? 😊\n\n' +
'Meu nome é Alexandre, faço parte da equipe do Dr. Ítalo Neves!\n\n' +
'Estou entrando em contato porque ' + indicou + ' lembrou de você com muito carinho e deixou um presente especial aqui na nossa clínica!\n\n' +
indicou + ' presenteou você com *uma avaliação odontológica + um kit de higiene bucal*, tudo completamente gratuito, como uma forma de carinho da nossa clínica para você! 🎁\n\n' +
'Queremos muito entregar esse presente pessoalmente e aproveitar para conhecer você!\n\n' +
'Me conta, como está sua disponibilidade de horários nos próximos dias? Assim podemos encontrar um momento para receber você aqui na clínica!\n\n' +
'Será um prazer ter você com a gente!';
window.open('https://api.whatsapp.com/send?phone=' + numero + '&text=' + encodeURIComponent(texto), '_blank');
}
function novaIndicacaoDoPaciente(paciente) {
abrirModal(null, {
'Paciente': paciente,
'Status': 'Indicou',
'Data do contato': dataHojeISO(),
'Compareceu?': 'Não',
'Fechou?': 'Não'
});
}
function executarAlternancia(aba, id, tipo) {
const listaBusca = aba === 'Indicações' ? obterListaCompletaIndicacoes() : (dados[aba] || []);
const registro = listaBusca.find(r => String(r.ID) === String(id));
if (!registro) return;
const hoje = dataHojeISO();
let alteracoes = {};
let proximaTarefa = null;
if (tipo === 'alternarBoleto') {
const jaPago = igual(registro['Status'], 'Pago');
if (jaPago) {
if (!confirm('Este boleto está marcado como Pago. Deseja voltar para Pendente/Atrasado?')) return;
const vencido = dataPassou(registro['Vencimento']);
alteracoes = { 'Data do pagamento': '', 'Status': vencido ? 'Atrasado' : 'Pendente' };
} else {
alteracoes = { 'Data do pagamento': hoje, 'Status': 'Pago' };
}
}
if (tipo === 'contatoBoletoFeito') {
alteracoes = { 'Último contato': hoje, 'Retorno do paciente': 'Aguardando', 'Próxima cobrança': ajustarParaDiaUtil(adicionarDiasISO(hoje, 2)) };
}
if (tipo === 'confirmarNovoNota') { confirmarNovoPacienteNota(id); return; }
if (tipo === 'tentarAgendarNota') { tentarAgendarNota(id); return; }
if (tipo === 'concluirNota') {
ntAlternarFeita(id);   // mesmo caminho da bolinha: confirma e manda para a Lixeira
return;
}
if (tipo === 'retornoBoleto') {
perguntarRetornoBoleto(registro);
return;
}
if (tipo === 'confirmarAgenda') {
perguntarSimNao('O paciente confirmou?', primeiroNome(registro['Paciente'] || '') + ' confirmou a presença no atendimento?',
() => salvarAlteracaoRapida('Agenda', registro, { 'Status': 'Confirmado' }),
() => mostrarToast('Ok, segue sem confirmação.'));
return;
}
if (tipo === 'compareceuAgenda') { salvarAlteracaoRapida('Agenda', registro, { 'Status': 'Compareceu' }); return; }
if (tipo === 'faltouAgenda') { salvarAlteracaoRapida('Agenda', registro, { 'Status': 'Faltou' }); return; }
if (tipo === 'pendenteAgenda') {
salvarAlteracaoRapida('Agenda', registro, { 'Status': 'Pendente' });
return;
}
if (tipo === 'contatoAgendaFeito') {
if (igual(registro['Status'], 'Confirmado')) { mostrarToast('Esse paciente já está confirmado.'); return; }
salvarAlteracaoRapida('Agenda', registro, { 'Status': 'Avisado' });
return;
}
if (tipo === 'alternarPos1' || tipo === 'alternarPos2') {
const n = tipo === 'alternarPos1' ? '1º' : '2º';
const campoStatus = 'Status do ' + n + ' contato';
const campoData = 'Data do ' + n + ' contato';
const realizado = igual(registro[campoStatus], 'Realizado');
if (realizado) {
if (!confirm('Voltar o ' + n + ' contato para Pendente?')) return;
alteracoes = { [campoStatus]: 'Pendente' };
} else {
const prevista = converterParaISO(registro[campoData]);
if (prevista && prevista > hoje) {
perguntarSimNao('Você adiantou o ' + n + ' contato?', primeiroNome(registro['Paciente'] || '') + ': o ' + n + ' contato estava previsto para ' + formatarData(prevista).slice(0, 5) + '. Marco como feito hoje (' + formatarData(hoje).slice(0, 5) + ')?',
() => salvarAlteracaoRapida(aba, registro, { [campoStatus]: 'Realizado', [campoData]: hoje }),
() => mostrarToast('Ok, o contato continua pendente.'));
return;
}
alteracoes = { [campoStatus]: 'Realizado' };
}
}
if (tipo === 'alternarRetorno') {
alteracoes = { 'Retorno agendado?': igual(registro['Retorno agendado?'], 'Sim') ? 'Não' : 'Sim' };
}
/* clique no status: A enviar → Em andamento; depois segue Em andamento ↔ Recebido */
if (tipo === 'avancarLab' && igual(registro['Status'], 'A enviar')) {
alteracoes = { 'Status': 'Em andamento' };
}
if (tipo === 'alternarLab' || (tipo === 'avancarLab' && !igual(registro['Status'], 'A enviar'))) {
const recebido = igual(registro['Status'], 'Recebido');
if (recebido && !confirm('Voltar este material para Em andamento?')) return;
alteracoes = recebido
? { 'Data de recebimento': '', 'Status': 'Em andamento' }
: { 'Data de recebimento': hoje, 'Status': 'Recebido' };
}
if (tipo === 'alternarRotina') {
const concluido = igual(registro['Status'], 'Concluído');
if (concluido && !confirm('Reabrir esta tarefa como Pendente?')) return;
alteracoes = concluido
? { 'Data de execução': '', 'Status': 'Pendente' }
: { 'Data de execução': hoje, 'Status': 'Concluído' };
if (!concluido) proximaTarefa = gerarProximaTarefaRotina(registro, hoje);
}
if (tipo === 'contatoOrcamento') {
const feitos = contatosFeitosLead(registro) + 1;
if (feitos >= TOTAL_CONTATOS_LEAD) {
if (!confirm(`Esse foi o ${TOTAL_CONTATOS_LEAD}º e último contato da cadência. Encerrar ${registro['Paciente']} como "Não fechou"?`)) return;
alteracoes = { 'Último contato': hoje, 'Contatos feitos': feitos, 'Resultado': 'Não fechou', 'Aguardar até': '' };
} else {
/* contato feito: a data combinada já foi usada, volta o follow-up automático */
alteracoes = { 'Último contato': hoje, 'Contatos feitos': feitos, 'Aguardar até': '' };
}
}
if (tipo === 'fecharOrcamento') {
if (!confirm(`${registro['Paciente']} fechou o tratamento? Ele deixa de ser lead e passa a ser paciente.`)) return;
alteracoes = { 'Resultado': 'Fechou', 'Último contato': hoje, 'Status': 'Em andamento' }; /* Em andamento = tratamento a fazer */
}
if (tipo === 'perderOrcamento') {
if (!confirm(`Marcar o lead ${registro['Paciente']} como NÃO FECHOU? Os contatos param.`)) return;
alteracoes = { 'Resultado': 'Não fechou', 'Último contato': hoje };
}
if (tipo === 'alternarIndicacao') {
const pendente = !registro['Status'] || igual(registro['Status'], 'Pendente');
if (!pendente && !registro['Indicado'] && !registro['Observações'] && !ehRegistroVirtual(id)) {
mostrarToast('Atualizando...');
chamarServidor('excluirRegistro', ['Indicações', id], () => {
carregarDados(() => mostrarToast('Status atualizado para Pendente!'));
});
return;
}
alteracoes = pendente
? { 'Status': 'Já falei', 'Data do contato': hoje }
: { 'Status': 'Pendente', 'Data do contato': '' };
}
/* follow-up é um só por paciente: o contato vale para os outros orçamentos em aberto dele */
if (tipo === 'contatoOrcamento') gcSincronizarFollowupPessoa(registro, alteracoes);
const registroLocal = (dados[aba] || []).find(r => String(r.ID) === String(id));
const precisaRecarregar = ehRegistroVirtual(id) || !!proximaTarefa || tipo === 'fecharOrcamento' || !registroLocal;
if (!precisaRecarregar) {
salvarAlteracaoRapida(aba, registroLocal, alteracoes);
return;
}
mostrarToast('Atualizando...');
if (ehRegistroVirtual(id)) {
const novoReg = Object.assign({}, registro, alteracoes);
delete novoReg.ID;
delete novoReg._virtual;
chamarServidor('adicionarRegistro', [aba, novoReg], () => {
carregarDados(() => mostrarToast('Status atualizado!'));
});
} else {
chamarServidor('atualizarRegistro', [aba, id, alteracoes], () => {
const depois = () => carregarDados(() => {
mostrarToast('Status atualizado!');
if (tipo === 'fecharOrcamento') {
verificarProximoPassoOrcamento(aba, Object.assign({}, registro, alteracoes));
}
});
if (proximaTarefa) {
chamarServidor('adicionarRegistro', ['Rotina', proximaTarefa], depois);
} else {
depois();
}
});
}
}
const gravacoesPendentes = {};
function renderizarTelaAtual() {
atualizarListaPacientes();
atualizarDashboard();
if (document.getElementById('page-module').classList.contains('active')) {
renderizarTabela();
}
}
function salvarAlteracaoRapida(aba, registroLocal, alteracoes) {
const chave = aba + '|' + registroLocal.ID;
const copiaAnterior = Object.assign({}, registroLocal);
Object.assign(registroLocal, alteracoes);
gravacoesPendentes[chave] = (gravacoesPendentes[chave] || 0) + 1;
renderizarTelaAtual();
chamarServidor('atualizarRegistro', [aba, registroLocal.ID, alteracoes], (resposta) => {
gravacoesPendentes[chave]--;
if (!gravacoesPendentes[chave] && resposta && resposta.registro) {
Object.assign(registroLocal, resposta.registro);
renderizarTelaAtual();
}
let msg = 'Salvo!';
if (resposta && resposta.posop && aplicarPosOpLocal(resposta.posop)) {
msg = resposta.posop.acao === 'excluir' ? 'Salvo! Paciente atendido: saiu da lista do pós-operatório.' : 'Salvo! Pós-operatório: retorno voltou para "Não".';
renderizarTelaAtual();
}
mostrarToast(msg);
}, (erro) => {
console.error(erro);
gravacoesPendentes[chave]--;
Object.keys(alteracoes).forEach(campo => { registroLocal[campo] = copiaAnterior[campo]; });
renderizarTelaAtual();
mostrarToast('Não foi possível salvar. A alteração foi desfeita. ' + ((erro && erro.message) || ''));
});
}
function renderizarCelula(campo, valor, id) {
if (abaAtual === 'Orçamentos' && campo === 'Última conversa') {
const reg0 = (dados['Orçamentos'] || []).find(x => String(x.ID) === String(id));
return reg0 ? gcCelulaUltimaConversa(reg0) : '—';
}
if ((campo === 'Paciente' || campo === 'Indicado') && String(valor || '').trim() && typeof gcLinkPac === 'function') {
const seloLead = abaAtual === 'Pacientes' && campo === 'Paciente' && gcSituacaoPessoa(valor) === 'lead'
? ' <span class="alert-tag gc-lead" title="Ainda não fechou tratamento: está em Orçamento em aberto">lead</span>' : '';
const regOrc = abaAtual === 'Orçamentos' && campo === 'Paciente' && gcVisaoOrc === 'lista' ? (dados['Orçamentos'] || []).find(x => String(x.ID) === String(id)) : null;
return gcLinkPac(valor, escaparHTML(String(valor).toUpperCase())) + seloLead + (regOrc ? ' ' + gcEtiquetaTipoOrc(regOrc) : '');
}
if (campo === 'Telefone' && String(valor || '').replace(/\D/g, '')) {
return '<span style="cursor:pointer" title="Clique para copiar o contato" onclick="copiarContatoTexto(\'' + escaparAtributo(String(valor)) + '\')">' + escaparHTML(String(valor)) + '</span>';
}
if (abaAtual === 'Agenda' && campo === 'Procedimento') {
const vazio = !String(valor || '').trim();
return '<span class="proc-edit' + (vazio ? ' vazio' : '') + '" title="Clique para ' + (vazio ? 'definir' : 'alterar') + ' o procedimento" onclick="editarProcedimentoAgenda(' + "'" + escaparAtributo(id) + "'" + ')">' +
(vazio ? '—' : escaparHTML(formatarProcedimento(valor))) + '</span>';
}
if (abaAtual === 'Orçamentos' && campo === 'Próximo contato') {
const reg0 = (dados['Orçamentos'] || []).find(x => String(x.ID) === String(id)) || {};
const encerrado = reg0['Resultado'] && reg0['Resultado'] !== 'Em aberto';
const proxCalc = encerrado ? '' : proximoContatoLead(reg0);
if (proxCalc) valor = proxCalc;
else valor = '';
}
if (abaAtual === 'Orçamentos' && campo === 'Próximo contato' && (valor === null || valor === undefined || valor === '')) {
const reg0 = (dados['Orçamentos'] || []).find(x => String(x.ID) === String(id)) || {};
if (reg0['Resultado'] === 'Fechou') return '<span class="alert-tag lembrete">virou paciente</span>';
if (reg0['Resultado'] && reg0['Resultado'] !== 'Em aberto') return `<span class="alert-tag atraso">${escaparHTML(reg0['Resultado'])}</span>`;
if (contatosFeitosLead(reg0) >= TOTAL_CONTATOS_LEAD) return '<span class="alert-tag atraso">cadência concluída</span>';
return '—';
}
if (valor === null || valor === undefined || valor === '') return '—';
if (abaAtual === 'Orçamentos' && campo === 'Próximo contato') {
const prox = converterParaISO(valor);
const hojeISO = dataHojeISO();
const d = diasEntre(hojeISO, prox);
const textoData = escaparHTML(formatarData(prox));
const regP = (dados['Orçamentos'] || []).find(x => String(x.ID) === String(id)) || {};
const combinado = converterParaISO(regP['Aguardar até']) ? ' <small class="gc-combinado" title="Data combinada com a pessoa (substitui o follow-up automático)">combinado</small>' : '';
if (d <= 0) return `<span class="alert-tag lembrete">hoje</span> ${escaparHTML(formatarData(hojeISO))}${combinado}`;
return `<span class="alert-tag lembrete">em ${d} ${d === 1 ? 'dia' : 'dias'}</span> ${textoData}${combinado}`;
}
if (CAMPOS_DATA.has(campo)) return escaparHTML(formatarData(valor));
if (CAMPOS_MAIUSCULO.has(campo)) return escaparHTML(String(valor).toUpperCase());
if (campo.toLowerCase().includes('valor') || campo.toLowerCase().includes('comissão')) {
const numero = parseNumero(valor);
if (numero > 0 || String(valor) === '0') {
return escaparHTML(numero.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
}
return '—';
}
if (
campo.toLowerCase().includes('status') ||
['Resultado', 'Retorno agendado?', 'Compareceu?', 'Fechou?'].includes(campo)
) {
const classe = String(valor).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-');
const idEsc = escaparAtributo(id);
const abaEsc = escaparAtributo(abaAtual);
if (abaAtual === 'Agenda' && campo === 'Status') {
return `<span class="status clickable ${escaparAtributo(classe)}" title="Clique para mudar o status" onclick="abrirMenuStatusAgenda(event, '${idEsc}')">${escaparHTML(valor)}</span>`;
}
if (abaAtual === 'Pós-operatório') {
if (campo === 'Status do 1º contato') {
return `<span class="status clickable ${escaparAtributo(classe)}" title="Clique para alternar Pendente / Realizado" onclick="executarAlternancia('${abaEsc}', '${idEsc}', 'alternarPos1')">${escaparHTML(valor)}</span>`;
}
if (campo === 'Status do 2º contato') {
return `<span class="status clickable ${escaparAtributo(classe)}" title="Clique para alternar Pendente / Realizado" onclick="executarAlternancia('${abaEsc}', '${idEsc}', 'alternarPos2')">${escaparHTML(valor)}</span>`;
}
if (campo === 'Retorno agendado?') {
return `<span class="status clickable ${escaparAtributo(classe)}" title="Clique para alternar Sim / Não" onclick="executarAlternancia('${abaEsc}', '${idEsc}', 'alternarRetorno')">${escaparHTML(valor)}</span>`;
}
}
if (abaAtual === 'Boletos' && campo === 'Status') {
return `<span class="status clickable ${escaparAtributo(classe)}" title="Clique para alternar Pago / Pendente" onclick="executarAlternancia('${abaEsc}', '${idEsc}', 'alternarBoleto')">${escaparHTML(valor)}</span>`;
}
if (abaAtual === 'Laboratório' && campo === 'Status') {
return `<span class="status clickable ${escaparAtributo(classe)}" title="Clique para avançar: A enviar → Em andamento → Recebido" onclick="executarAlternancia('${abaEsc}', '${idEsc}', 'avancarLab')">${escaparHTML(valor)}</span>`;
}
if (abaAtual === 'Rotina' && campo === 'Status') {
return `<span class="status clickable ${escaparAtributo(classe)}" title="Clique para alternar Concluído / Pendente" onclick="executarAlternancia('${abaEsc}', '${idEsc}', 'alternarRotina')">${escaparHTML(valor)}</span>`;
}
if (abaAtual === 'Indicações' && campo === 'Status') {
return `<span class="status clickable ${escaparAtributo(classe)}" title="Clique para alternar Pendente / Já falei" onclick="executarAlternancia('${abaEsc}', '${idEsc}', 'alternarIndicacao')">${escaparHTML(valor)}</span>`;
}
return `<span class="status ${escaparAtributo(classe)}">${escaparHTML(valor)}</span>`;
}
return escaparHTML(valor);
}
