/* ===== Leads: quem só veio para avaliação é lead (aba Orçamentos), não paciente.
   Só vira paciente quando o lead é marcado como "Fechou" (ou tem tratamento/boleto/cirurgia/laboratório). ===== */
function gcTextoAvaliacao(proc, obs) {
const t = String((proc || '') + ' ' + (obs || '')).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
return /avaliac|\blead|orcament|primeira consulta|1a consulta|consulta inicial/.test(t);
}
function gcAgendaEhAvaliacao(r) { return gcTextoAvaliacao(r['Procedimento'], r['Observações']); }
function gcChaveNome(n) { return tokensDoNome(n).join(' '); }
/* há algo que mostra que a pessoa já é paciente em tratamento? */
let gcTratCache = { ref: null, assin: '', chaves: null };
function gcTemTratamento(nome) {
const k = gcChaveNome(nome);
if (!k) return false;
/* monta uma vez a lista de nomes "em tratamento" (refaz quando os dados mudam) */
const abas = ['Agenda', 'Boletos', 'Pós-operatório', 'Laboratório', 'Orçamentos'];
const assin = abas.map(a => (dados[a] || []).length).join('|');
if (gcTratCache.ref !== dados || gcTratCache.assin !== assin) {
const s = new Set();
(dados['Agenda'] || []).forEach(r => { if (!ehDesmarcado(r) && !gcAgendaEhAvaliacao(r)) s.add(gcChaveNome(r['Paciente'])); });
['Boletos', 'Pós-operatório', 'Laboratório'].forEach(a => (dados[a] || []).forEach(r => s.add(gcChaveNome(r['Paciente']))));
(dados['Orçamentos'] || []).forEach(r => { if (r['Resultado'] === 'Fechou') s.add(gcChaveNome(r['Paciente'])); });
gcTratCache = { ref: dados, assin, chaves: s };
}
return gcTratCache.chaves.has(k);
}
/* agendamento de avaliação de alguém sem tratamento → é lead */
function gcEhLeadDaAgenda(ag) { return gcAgendaEhAvaliacao(ag) && !gcTemTratamento(ag['Paciente']); }
/* cria o lead (se ainda não houver um com esse nome) a partir de agendamentos */
function gcCriarLeads(lista, depois) {
const ja = new Set((dados['Orçamentos'] || []).map(r => gcChaveNome(r['Paciente'])));
const novos = [];
lista.forEach(a => {
const k = gcChaveNome(a['Paciente']);
if (!k || ja.has(k)) return;
ja.add(k);
novos.push({ 'Paciente': String(a['Paciente']).trim().toUpperCase(), 'Telefone': a['Telefone'] || '', 'Data da avaliação': a['Data do atendimento'] || '', 'Observações': 'Lead criado pela agenda (avaliação).' });
});
if (!novos.length) { depois(); return; }
chamarServidor('adicionarVariosRegistros', ['Orçamentos', novos], () => depois(), () => { mostrarToast('Não consegui criar o orçamento em aberto.'); depois(); });
}
/* pessoa nova na agenda: se é avaliação vira lead; senão, paciente (como antes) */
function gcCadastrarPessoaDaAgenda(ag, depois) {
if (gcEhLeadDaAgenda(ag)) { gcCriarLeads([ag], depois); return; }
criarPacientesNovos([{ 'Paciente': String(ag['Paciente']).trim().toUpperCase(), 'Telefone': ag['Telefone'] || '' }], depois);
}
/* importação: separa quem é só avaliação (lead) de quem é paciente */
function gcSepararLeadsImportacao(novosPacientes) {
const pacientes = [], leads = [];
(novosPacientes || []).forEach(p => {
const k = gcChaveNome(p['Paciente']);
const linhas = (linhasImportacao || []).filter(l => l.data && gcChaveNome(l.paciente) === k);
if (linhas.length && linhas.every(l => gcTextoAvaliacao(l.procedimento, l.obs)) && !gcTemTratamento(p['Paciente'])) {
const dt = linhas.map(l => l.data).sort()[0];
leads.push({ 'Paciente': p['Paciente'], 'Telefone': p['Telefone'] || '', 'Data do atendimento': dt });
} else pacientes.push(p);
});
return { pacientes, leads };
}

/* ----- Lead ou paciente: escolha feita no menu da agenda, em Pacientes ou no perfil -----
   Paciente confirmado: lead marcado como "Fechou", tem boleto/pós-op/laboratório, ou Situação = "Paciente" em Pacientes.
   Lead: Situação = "Lead" em Pacientes, ou tem registro em Orçamento em aberto. O lead continua em Pacientes, com a marca "lead". */
let gcSitCache = { ref: null, assin: '', mapa: null };
function gcMapaSituacao() {
const orc = dados['Orçamentos'] || [], pac = dados['Pacientes'] || [], fortes = ['Boletos', 'Pós-operatório', 'Laboratório'];
const assin = fortes.map(a => (dados[a] || []).length).join('|') + '#' + orc.map(r => (r['Paciente'] || '') + ':' + (r['Resultado'] || '')).join(',') + '#' + pac.map(p => (p['Paciente'] || '') + ':' + (p['Situação'] || '')).join(',');
if (gcSitCache.ref === dados && gcSitCache.assin === assin) return gcSitCache.mapa;
const m = {};
const de = k => (m[k] = m[k] || {});
orc.forEach(r => { const k = gcChaveNome(r['Paciente']); if (!k) return; de(k).orc = true; if (r['Resultado'] === 'Fechou') de(k).fechou = true; });
fortes.forEach(a => (dados[a] || []).forEach(r => { const k = gcChaveNome(r['Paciente']); if (k) de(k).trat = true; }));
pac.forEach(p => { const s = String(p['Situação'] || '').trim(), k = gcChaveNome(p['Paciente']); if (s && k && !de(k).marcado) de(k).marcado = s; });
gcSitCache = { ref: dados, assin, mapa: m };
return m;
}
/* 'paciente', 'lead' ou '' (ainda não definido) */
function gcSituacaoPessoa(nome) {
const k = gcChaveNome(nome);
if (!k) return '';
const o = gcMapaSituacao()[k];
if (!o) return '';
if (o.fechou || o.trat || o.marcado === 'Paciente') return 'paciente';
if (o.marcado === 'Lead' || o.orc) return 'lead';
return '';
}
function gcPacientesDoNome(nome) { const k = gcChaveNome(nome); return k ? (dados['Pacientes'] || []).filter(p => gcChaveNome(p['Paciente']) === k && !ehRegistroVirtual(p.ID)) : []; }
function gcOrcamentosDoNome(nome) { const k = gcChaveNome(nome); return k ? (dados['Orçamentos'] || []).filter(r => gcChaveNome(r['Paciente']) === k) : []; }

/* marca como lead: abre (ou reabre) o Orçamento em aberto e põe a marca "Lead" em Pacientes, sem apagar nada */
async function gcTornarLead(nome, telefone, dataAvaliacao) {
nome = String(nome || '').trim().toUpperCase();
if (!nome) return;
const sit = gcSituacaoPessoa(nome);
if (sit === 'paciente') { mostrarToast(nome + ' já está confirmado como paciente.'); return; }
mostrarToast('Marcando ' + nome + ' como lead...');
try {
const orcs = gcOrcamentosDoNome(nome);
if (!orcs.some(r => !RESULTADOS_ENCERRADOS.includes(r['Resultado']))) {
if (orcs.length) {
const ult = orcs.slice().sort((a, b) => (converterParaISO(a['Data da avaliação']) || '').localeCompare(converterParaISO(b['Data da avaliação']) || '')).pop();
await gcChamar('atualizarRegistro', ['Orçamentos', ult.ID, { 'Resultado': 'Em aberto', 'Contatos feitos': '0', 'Aguardar até': '', 'Data da avaliação': converterParaISO(ult['Data da avaliação']) || dataHojeISO() }]);
} else {
await gcChamar('adicionarVariosRegistros', ['Orçamentos', [{ 'Paciente': nome, 'Telefone': telefone || '', 'Data da avaliação': dataAvaliacao || dataHojeISO(), 'Contatos feitos': '0', 'Observações': 'Lead marcado pela agenda.' }]]);
}
}
for (const p of gcPacientesDoNome(nome)) {
if (p['Situação'] !== 'Lead') await gcChamar('atualizarRegistro', ['Pacientes', p.ID, { 'Situação': 'Lead' }]);
}
mostrarToast(nome + ' agora é lead e está em Orçamento em aberto.');
} catch (e) { console.error(e); mostrarToast('Não consegui marcar como lead. Tente de novo.'); }
carregarDados();
}
/* confirma como paciente (pede confirmação). Depois disso a opção "lead" some. */
function gcConfirmarPaciente(nome, telefone) {
nome = String(nome || '').trim().toUpperCase();
if (!nome) return;
if (gcSituacaoPessoa(nome) === 'paciente') { mostrarToast(nome + ' já está confirmado como paciente.'); return; }
perguntarSimNao('Confirmar como paciente?', 'Tem certeza de que ' + nome + ' fechou tratamento e é paciente? Depois de confirmar, a opção de marcar como lead deixa de aparecer.', async () => {
mostrarToast('Confirmando ' + nome + ' como paciente...');
try {
/* primeiro Pacientes (evita cadastro duplicado), depois fecha o lead em aberto */
const pacs = gcPacientesDoNome(nome);
if (pacs.length) { for (const p of pacs) await gcChamar('atualizarRegistro', ['Pacientes', p.ID, { 'Situação': 'Paciente' }]); }
else await gcChamar('adicionarVariosRegistros', ['Pacientes', [{ 'Paciente': nome, 'Telefone': telefone || '', 'Situação': 'Paciente' }]]);
const hoje = dataHojeISO();
for (const r of gcOrcamentosDoNome(nome).filter(r => !RESULTADOS_ENCERRADOS.includes(r['Resultado']))) {
await gcChamar('atualizarRegistro', ['Orçamentos', r.ID, { 'Resultado': 'Fechou', 'Último contato': hoje }]);
}
mostrarToast(nome + ' confirmado como paciente.');
} catch (e) { console.error(e); mostrarToast('Não consegui confirmar como paciente. Tente de novo.'); }
carregarDados();
}, null);
}
/* bloco "Lead ou paciente?" do menu da agenda */
function gcHtmlSituacaoAgenda(r, idEsc) {
const s = gcSituacaoPessoa(r['Paciente']);
if (s === 'paciente') return '<div class="st-situacao"><span class="st-selo-pac">✓ Paciente</span></div>';
return '<div class="st-situacao"><span class="st-sit-rot">' + (s === 'lead' ? 'É lead (ainda não fechou)' : 'É lead ou paciente?') + '</span>' +
'<button type="button" class="st-sit-btn' + (s === 'lead' ? ' ativo' : '') + '" onclick="gcMarcarLeadAgenda(\'' + idEsc + '\')">' + (s === 'lead' ? '✓ Lead' : 'Lead') + '</button>' +
'<button type="button" class="st-sit-btn" onclick="gcMarcarPacienteAgenda(\'' + idEsc + '\')">Paciente</button></div>';
}
function gcMarcarLeadAgenda(id) {
const r = registroAgendaPorId(id);
if (!r) return;
fecharMenuStatus();
if (gcSituacaoPessoa(r['Paciente']) === 'lead') { mostrarToast(String(r['Paciente']).toUpperCase() + ' já é lead. Para virar paciente, toque em "Paciente".'); return; }
gcTornarLead(r['Paciente'], telefoneDaAgenda(r), converterParaISO(r['Data do atendimento']));
}
function gcMarcarPacienteAgenda(id) {
const r = registroAgendaPorId(id);
if (!r) return;
fecharMenuStatus();
gcConfirmarPaciente(r['Paciente'], telefoneDaAgenda(r));
}

/* ----- Orçamento em aberto: lead novo ou paciente com novo tratamento -----
   O tipo vem da situação da pessoa (Situação em Pacientes, boletos, pós-op, laboratório ou orçamento fechado). */
function gcTipoOrc(r) { return gcSituacaoPessoa(r && r['Paciente']) === 'paciente' ? 'paciente' : 'lead'; }
function gcEtiquetaTipoOrc(r) {
const t = gcTipoOrc(r);
return '<button type="button" class="gc-tipo-orc ' + t + '" title="' + (t === 'lead' ? 'Lead novo (ainda não é paciente). Clique para trocar' : 'Já é paciente: orçamento de novo tratamento. Clique para trocar') +
'" onclick="event.stopPropagation(); gcTrocarTipoOrc(\'' + escaparAtributo(r.ID) + '\')">' + (t === 'lead' ? 'Lead' : 'Paciente') + '</button>';
}
/* grava a situação da pessoa em Pacientes (não mexe no orçamento). Devolve false se não deu para mudar. */
async function gcDefinirTipoPessoa(nome, tipo, telefone) {
nome = String(nome || '').trim().toUpperCase();
if (!nome) return false;
const pacs = gcPacientesDoNome(nome);
if (tipo === 'paciente') {
if (pacs.length) { for (const p of pacs) if (p['Situação'] !== 'Paciente') await gcChamar('atualizarRegistro', ['Pacientes', p.ID, { 'Situação': 'Paciente' }]); }
else await gcChamar('adicionarVariosRegistros', ['Pacientes', [{ 'Paciente': nome, 'Telefone': telefone || '', 'Situação': 'Paciente' }]]);
return true;
}
const o = gcMapaSituacao()[gcChaveNome(nome)] || {};
if (o.trat || o.fechou) { mostrarToast(nome + ' tem boleto, pós-operatório, laboratório ou orçamento fechado: continua como paciente.'); return false; }
for (const p of pacs) if (p['Situação'] !== 'Lead') await gcChamar('atualizarRegistro', ['Pacientes', p.ID, { 'Situação': 'Lead' }]);
return true;
}
function gcTrocarTipoOrc(id) {
const r = (dados['Orçamentos'] || []).find(x => String(x.ID) === String(id));
if (!r) return;
const nome = String(r['Paciente'] || '').toUpperCase(), novo = gcTipoOrc(r) === 'lead' ? 'paciente' : 'lead';
const texto = novo === 'paciente'
? nome + ' já é paciente da clínica e este é um orçamento de novo tratamento? O orçamento continua em aberto.'
: nome + ' ainda não é paciente (é um lead novo)? O orçamento continua em aberto.';
perguntarSimNao(novo === 'paciente' ? 'Marcar como paciente?' : 'Marcar como lead?', texto, async () => {
try { if (await gcDefinirTipoPessoa(nome, novo, r['Telefone'])) mostrarToast(nome + (novo === 'paciente' ? ' agora aparece como paciente.' : ' agora aparece como lead.')); }
catch (e) { console.error(e); mostrarToast('Não consegui trocar. Tente de novo.'); }
carregarDados();
}, null);
}
/* filtro (todos / leads / pacientes) e visão (lista / grade) da aba Orçamento em aberto */
let gcFiltroTipoOrc = '';
let gcVisaoOrc = (function () { try { return localStorage.getItem('gcVisaoOrc') === 'grade' ? 'grade' : 'lista'; } catch (e) { return 'lista'; } })();
function gcMudarFiltroTipoOrc(t) { gcFiltroTipoOrc = t; renderizarTabela(); }
function gcMudarVisaoOrc(v) { gcVisaoOrc = v; try { localStorage.setItem('gcVisaoOrc', v); } catch (e) {} renderizarTabela(); }
function gcRenderizarBarraOrc(lista) {
const nL = lista.filter(r => gcTipoOrc(r) === 'lead').length, nP = lista.length - nL;
const chip = (v, rot, n) => '<button type="button" class="orc-chip' + (gcFiltroTipoOrc === v ? ' ativo' : '') + '" onclick="gcMudarFiltroTipoOrc(\'' + v + '\')">' + rot + ' <b>' + n + '</b></button>';
const vis = (v, rot, tit) => '<button type="button" class="orc-vis' + (gcVisaoOrc === v ? ' ativo' : '') + '" title="' + tit + '" onclick="gcMudarVisaoOrc(\'' + v + '\')">' + rot + '</button>';
document.getElementById('orcBarra').innerHTML =
'<div class="orc-chips">' + chip('', 'Todos', lista.length) + chip('lead', 'Leads novos', nL) + chip('paciente', 'Pacientes (novo tratamento)', nP) + '</div>' +
'<div class="orc-visoes">' + vis('lista', '☰ Lista', 'Ver em lista') + vis('grade', '▦ Grade', 'Ver em caixas, com mais detalhes') + '</div>';
}
/* visão em grade: uma caixa por orçamento, com os detalhes da última conversa */
function gcRenderizarGradeOrc(lista) {
const el = document.getElementById('orcGrade');
if (!lista.length) { el.innerHTML = '<div class="empty">Nenhum registro encontrado.</div>'; return; }
el.innerHTML = lista.map(r => {
const id = escaparAtributo(r.ID), tipo = gcTipoOrc(r), h = gcHistoricoLead(r), u = h[h.length - 1];
const tel = r['Telefone'] || ((gcPacientesDoNome(r['Paciente'])[0] || {})['Telefone']) || '';
const valor = parseNumero(r['Valor do orçamento']);
const linha = (rot, html) => html ? '<div class="orc-card-linha"><span class="orc-card-rot">' + rot + '</span>' + html + '</div>' : '';
let conv;
if (u) conv = '<div class="orc-card-conv-data">' + escaparHTML(formatarData(u.d)) + (u.p ? ' · próximo contato combinado: ' + escaparHTML(formatarData(u.p)) : '') + '</div><div class="orc-card-conv-txt">' + escaparHTML(u.t) + '</div>';
else if (converterParaISO(r['Último contato'])) conv = '<div class="orc-card-conv-data">' + escaparHTML(formatarData(converterParaISO(r['Último contato']))) + '</div><div class="gc-conv-mudo">contato sem anotação</div>';
else conv = '<div class="gc-conv-mudo">Nenhuma conversa registrada.</div>';
return '<div class="orc-card ' + tipo + '">' +
'<div class="orc-card-topo"><div class="orc-card-nome">' + renderizarCelula('Paciente', r['Paciente'], r.ID) + '</div>' + gcEtiquetaTipoOrc(r) + '</div>' +
'<div class="orc-card-tel">' + (String(tel).replace(/\D/g, '') ? '📞 ' + renderizarCelula('Telefone', tel, r.ID) : '<span class="gc-conv-mudo">sem telefone</span>') + '</div>' +
linha('Queixa principal', r['Queixa principal'] ? escaparHTML(r['Queixa principal']) : '') +
linha('Tratamento', [r['Tratamento'] ? escaparHTML(r['Tratamento']) : '', valor > 0 ? escaparHTML(formatarMoeda(valor)) : ''].filter(Boolean).join(' · ')) +
linha('Objeção', r['Objeção do paciente'] ? escaparHTML(r['Objeção do paciente']) : '') +
'<div class="orc-card-conv" title="Clique para ver todas as conversas" onclick="gcAbrirConversasLead(\'' + id + '\')"><span class="orc-card-rot">Última conversa' + (h.length > 1 ? ' <span class="gc-conv-n">+' + (h.length - 1) + ' anteriores</span>' : '') + '</span>' + conv + '</div>' +
linha('Próximo contato', renderizarCelula('Próximo contato', r['Próximo contato'], r.ID)) +
linha('Avaliação', converterParaISO(r['Data da avaliação']) ? escaparHTML(formatarData(converterParaISO(r['Data da avaliação']))) + ' · ' + contatosFeitosLead(r) + ' de ' + TOTAL_CONTATOS_LEAD + ' contatos' : '') +
'<div class="orc-card-acoes actions">' + gerarBotoesRapidos(r) +
'<button class="icon-btn" title="Preencher / Editar" onclick="abrirModal(\'' + id + '\')">✎</button>' +
'<button class="icon-btn delete" title="Excluir registro salvo" onclick="confirmarExclusao(\'' + id + '\')">🗑</button></div>' +
'</div>';
}).join('');
}

/* ----- Conversas com o lead: guardadas no próprio Orçamento (coluna "Histórico de conversas", em JSON) ----- */
function gcHistoricoLead(r) {
try { const a = JSON.parse((r && r['Histórico de conversas']) || '[]'); return Array.isArray(a) ? a.filter(x => x && x.d) : []; } catch (e) { return []; }
}
/* célula "Última conversa": resumo; o balão (ao passar o mouse) mostra as 3 últimas; o clique abre tudo */
function gcCelulaUltimaConversa(r) {
const h = gcHistoricoLead(r), u = h[h.length - 1], idEsc = escaparAtributo(r.ID);
const balao = h.slice(-3).reverse().map(x => formatarData(x.d) + ': ' + x.t + (x.p ? ' (próximo contato: ' + formatarData(x.p) + ')' : '')).join('\n');
let txt;
if (u) txt = '<b>' + escaparHTML(formatarData(u.d).slice(0, 5)) + '</b> ' + escaparHTML(u.t.length > 60 ? u.t.slice(0, 60) + '…' : u.t);
else if (converterParaISO(r['Último contato'])) txt = '<b>' + escaparHTML(formatarData(converterParaISO(r['Último contato'])).slice(0, 5)) + '</b> <span class="gc-conv-mudo">sem anotação</span>';
else txt = '<span class="gc-conv-mudo">nenhuma conversa</span>';
return '<span class="gc-conv" title="' + escaparAtributo(balao || 'Clique para ver ou registrar conversas') + '" onclick="gcAbrirConversasLead(\'' + idEsc + '\')">' + txt +
(h.length > 1 ? ' <span class="gc-conv-n">+' + (h.length - 1) + '</span>' : '') + '</span>';
}
function gcAbrirConversasLead(id) {
const r = (dados['Orçamentos'] || []).find(x => String(x.ID) === String(id));
if (!r) return;
const h = gcHistoricoLead(r).slice().reverse();
const queixa = '<div class="gc-conv-queixa"><b>Queixa principal:</b> ' + (r['Queixa principal'] ? escaparHTML(r['Queixa principal']) : '<span class="gc-conv-mudo">não preenchida (use ✎ Editar)</span>') +
(converterParaISO(r['Data da avaliação']) ? '<br><b>Primeira vez:</b> ' + escaparHTML(formatarData(converterParaISO(r['Data da avaliação']))) : '') + '</div>';
const lista = h.length
? '<div class="gc-conv-lista">' + h.map(x => '<div class="gc-conv-item"><div class="gc-conv-data">' + escaparHTML(formatarData(x.d)) + (x.p ? ' · próximo contato combinado: ' + escaparHTML(formatarData(x.p)) : '') + '</div><div>' + escaparHTML(x.t) + '</div></div>').join('') + '</div>'
: '<p class="gc-conv-mudo">Nenhuma conversa registrada ainda.</p>';
abrirDialogo('Conversas com ' + String(r['Paciente'] || '').toUpperCase(), h.length + ' conversa(s) registrada(s), da mais recente para a mais antiga.', queixa + lista, [
{ rotulo: 'Fechar' },
...(RESULTADOS_ENCERRADOS.includes(r['Resultado']) ? [] : [{ rotulo: '+ Registrar conversa', primario: true, acao: () => gcRegistrarConversaLead(id) }])
]);
}
/* os campos do diálogo somem ao fechar; por isso os valores ficam guardados aqui enquanto você digita */
let gcConvTmp = null;
function gcRegistrarConversaLead(id) {
const r = (dados['Orçamentos'] || []).find(x => String(x.ID) === String(id));
if (!r) return;
if (!gcConvTmp || gcConvTmp.id !== String(id)) gcConvTmp = { id: String(id), d: dataHojeISO(), t: '', op: 'auto', data: '' };
const f = gcConvTmp;
const opcoes = [['auto', 'Seguir o follow-up automático'], ['7', 'Daqui a 1 semana'], ['15', 'Daqui a 15 dias'], ['30', 'Daqui a 1 mês'], ['data', 'Escolher uma data']];
const campos = '<div class="gc-conv-form">' +
'<label>Data da conversa<input type="date" id="dlgData" value="' + escaparAtributo(f.d) + '" oninput="gcConvTmp.d=this.value"></label>' +
'<label>O que foi conversado (tratativa)<textarea rows="4" placeholder="Ex.: achou o valor alto; vai ver com o marido e responde na sexta." oninput="gcConvTmp.t=this.value">' + escaparHTML(f.t) + '</textarea></label>' +
'<label>Quando falar de novo<select onchange="gcConvTmp.op=this.value;document.getElementById(\'gcConvDataBox\').style.display=this.value===\'data\'?\'\':\'none\'">' +
opcoes.map(o => '<option value="' + o[0] + '"' + (f.op === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></label>' +
'<label id="gcConvDataBox" style="' + (f.op === 'data' ? '' : 'display:none') + '">Data combinada<input type="date" value="' + escaparAtributo(f.data) + '" oninput="gcConvTmp.data=this.value"></label>' +
'</div>';
abrirDialogo('Registrar conversa — ' + String(r['Paciente'] || '').toUpperCase(), 'Se a pessoa pediu para falar só daqui a um tempo, escolha em "Quando falar de novo". Isso substitui o cálculo automático.', campos, [
{ rotulo: 'Cancelar', acao: () => { gcConvTmp = null; } },
{ rotulo: 'Salvar conversa', primario: true, acao: (v) => { if (v) f.d = v; gcSalvarConversaLead(id); } }
]);
}
function gcSalvarConversaLead(id) {
const r = (dados['Orçamentos'] || []).find(x => String(x.ID) === String(id));
const f = gcConvTmp;
if (!r || !f) return;
const texto = String(f.t || '').trim();
if (!texto) { mostrarToast('Escreva o que foi conversado.'); gcRegistrarConversaLead(id); return; }
const d = converterParaISO(f.d) || dataHojeISO();
let prox = '';
if (f.op === 'data') {
prox = converterParaISO(f.data);
if (!prox) { mostrarToast('Escolha a data combinada.'); gcRegistrarConversaLead(id); return; }
} else if (f.op !== 'auto') prox = ajustarParaDiaUtil(adicionarDiasISO(d, Number(f.op)));
const h = gcHistoricoLead(r);
h.push({ d: d, t: texto, p: prox });
h.sort((a, b) => a.d.localeCompare(b.d));
/* cada conversa conta como um contato da cadência; com data combinada, a cadência não se encerra */
let feitos = contatosFeitosLead(r) + 1;
feitos = Math.min(feitos, prox ? TOTAL_CONTATOS_LEAD - 1 : TOTAL_CONTATOS_LEAD);
const ultimo = [converterParaISO(r['Último contato']) || '', d].sort().pop();
gcConvTmp = null;
salvarAlteracaoRapida('Orçamentos', r, { 'Histórico de conversas': JSON.stringify(h), 'Último contato': ultimo, 'Contatos feitos': String(feitos), 'Aguardar até': prox });
}

let agendaSincronizadaNaSessao = false;
function sincronizarPacientesDaAgenda(silencioso) {
/* quem só tem avaliação não é cadastrado como paciente (é lead) */
const agenda = (dados['Agenda'] || []).filter(r => !ehDesmarcado(r) && String(r['Paciente'] || '').trim() && !gcEhLeadDaAgenda(r));
if (!agenda.length) { if (!silencioso) mostrarToast('A agenda está vazia.'); return; }
const base = (dados['Pacientes'] || []).map(p => ({ ID: p.ID, 'Paciente': p['Paciente'], 'Telefone': p['Telefone'] }));
const novos = [];
const telefones = [];
agenda.forEach(a => {
const tel = String(a['Telefone'] || '').trim();
const r = classificarPacienteAgenda(a['Paciente'], tel, base);
if (r.tipo === 'novo') {
const reg = { 'Paciente': String(a['Paciente']).trim().toUpperCase(), 'Telefone': tel };
base.push(reg);
novos.push(reg);
} else if (tel && !String(r.paciente['Telefone'] || '').trim() && r.paciente.ID) {
r.paciente['Telefone'] = tel;
telefones.push({ id: r.paciente.ID, tel });
}
});
if (!novos.length && !telefones.length) { if (!silencioso) mostrarToast('Todos os pacientes da agenda já estão cadastrados.'); return; }
criarPacientesNovos(novos, () => {
let restantes = telefones.length;
const fim = () => {
mostrarToast((novos.length ? novos.length + (novos.length === 1 ? ' paciente cadastrado' : ' pacientes cadastrados') : '') +
(novos.length && telefones.length ? ' • ' : '') + (telefones.length ? telefones.length + ' telefone(s) completado(s)' : '') + ' a partir da agenda.');
carregarDados();
};
if (!restantes) { fim(); return; }
telefones.forEach(t => chamarServidor('atualizarRegistro', ['Pacientes', t.id, { 'Telefone': t.tel }], () => { if (--restantes === 0) fim(); }, () => { if (--restantes === 0) fim(); }));
});
}
function criarPacientesNovos(novos, depois) {
if (!novos.length) { depois(); return; }
chamarServidor('adicionarVariosRegistros', ['Pacientes', novos], () => depois(), () => { mostrarToast('Não consegui cadastrar os pacientes novos.'); depois(); });
}
const MESES_PT = { janeiro: 1, fevereiro: 2, 'março': 3, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
let linhasImportacao = [];
function montarISOvalido(ano, mes, dia) {
ano = Number(ano); mes = Number(mes); dia = Number(dia);
if (!(mes >= 1 && mes <= 12 && dia >= 1 && dia <= 31)) return '';
return ano + '-' + String(mes).padStart(2, '0') + '-' + String(dia).padStart(2, '0');
}
function acharDataNoTexto(t) {
const anoAtual = Number(dataHojeISO().slice(0, 4));
let m = t.match(/(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})(?!\d)/);
if (m) { let a = Number(m[3]); if (a < 100) a += 2000; const iso = montarISOvalido(a, m[2], m[1]); if (iso) return { iso, token: m[0] }; }
m = t.match(/(\d{1,2})\s+de\s+([A-Za-zÀ-ÿ]+)(?:\s+de\s+(\d{4}))?/i);
if (m && MESES_PT[m[2].toLowerCase()]) {
const iso = montarISOvalido(m[3] ? m[3] : anoAtual, MESES_PT[m[2].toLowerCase()], m[1]);
if (iso) return { iso, token: m[0] };
}
m = t.match(/(?<![\d/])(\d{1,2})\/(\d{1,2})(?![\d/])/);
if (m) { const iso = montarISOvalido(anoAtual, m[2], m[1]); if (iso) return { iso, token: m[0] }; }
return null;
}
function interpretarAgendaGenerica(linhas) {
const resultado = [];
let dataAtual = '';
linhas.forEach(bruta => {
let l = String(bruta || '').trim();
if (!l) return;
if (/emitid|impress|gerad[oa] em|p[áa]gina|pag\.\s*\d/i.test(l)) return;
const reHora = /(?<![\d/])(\d{1,2})\s*[:h]\s*(\d{2})(?!\d)/g;
const horas = [];
let mh;
while ((mh = reHora.exec(l)) !== null) horas.push({ txt: mh[0], hh: mh[1], mm: mh[2] });
const dt = acharDataNoTexto(l);
if (dt) { dataAtual = dt.iso; }
if (!horas.length) return; // sem horário: é título/cabeçalho
let resto = l;
if (dt) resto = resto.replace(dt.token, ' | ');
horas.forEach(h => { resto = resto.replace(h.txt, ' | '); });
let telefone = '';
const mt = resto.match(/(\(?\d{2}\)?\s*9?\s*\d{4}[-\s]?\d{4})/);
if (mt) { telefone = mt[1].replace(/\D/g, ''); resto = resto.replace(mt[1], ' | '); }
const segmentos = resto.split(/\s*\|\s*|\t|\s{2,}/).map(x => x.replace(/^[\s\-–—:;,.]+|[\s\-–—:;,.]+$/g, '')).filter(x => x && /[A-Za-zÀ-ÿ]/.test(x));
if (!segmentos.length) return;
let iNome = segmentos.findIndex(x => x.split(/\s+/).filter(w => /[A-Za-zÀ-ÿ]/.test(w)).length >= 2);
if (iNome < 0) iNome = 0;
const paciente = segmentos[iNome];
const procedimento = segmentos.filter((x, i) => i !== iNome).join(' · ');
resultado.push({
data: dt ? dt.iso : dataAtual,
hora: String(Number(horas[0].hh)).padStart(2, '0') + ':' + horas[0].mm,
paciente: paciente.toUpperCase(), telefone, procedimento
});
});
return resultado;
}
