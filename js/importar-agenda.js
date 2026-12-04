function interpretarAgendaClinicorp(linhas) {
const resultado = [];
let dataAtual = '';
let bloco = null;
let ignorados = 0;
const hoje = dataHojeISO();
const fecharBloco = () => {
if (!bloco) return;
if (bloco.tipo === 'AGENDAMENTO' && bloco.id && dataAtual) {
const restante = bloco.extra.filter(x => x);
const primeira = restante[0] || '';
const curta = primeira.length <= 60;
const obsTodas = [bloco.obsId].concat(curta ? restante.slice(1) : [restante.join(' ')]).filter(Boolean).join(' · ');
const textoTodo = [bloco.obsId].concat(restante).join(' ');
resultado.push({
data: bloco.data, hora: bloco.hora, paciente: bloco.nome.toUpperCase(), telefone: bloco.telefone,
procedimento: curta ? primeira : '', obs: obsTodas.slice(0, 400),
confirmado: /confirmou/i.test(textoTodo) && !/n[ãa]o\s+confirmou/i.test(textoTodo)
});
} else if (bloco.tipo !== 'AGENDAMENTO') { ignorados++; }
bloco = null;
};
linhas.forEach(bruta => {
let l = String(bruta || '').replace(/\s*\|\s*/g, '   ').replace(/\s+$/, '').replace(/^\s+/, '');
if (!l) return;
if (/clinicorp|https?:|^\d+\s*\/\s*\d+$/i.test(l)) return;
if (/^\d{1,2}\/\d{1,2}\/\d{4},?\s+\d{1,2}:\d{2}/.test(l)) return;
const cab = l.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s*-\s*(segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado|domingo)/i);
if (cab) {
fecharBloco();
let ano = cab[3] ? Number(cab[3]) : Number(hoje.slice(0, 4));
if (ano < 100) ano += 2000;
let iso = montarISOvalido(ano, cab[2], cab[1]);
if (iso && !cab[3] && diasEntre(iso, hoje) > 200) iso = montarISOvalido(ano + 1, cab[2], cab[1]);
dataAtual = iso || dataAtual;
return;
}
const th = l.match(/^(\d{1,2}):(\d{2})\s*-\s*\d{1,2}:\d{2}\s*(.*)$/);
if (th) {
fecharBloco();
bloco = { hora: String(Number(th[1])).padStart(2, '0') + ':' + th[2], tipo: (th[3] || '').trim().toUpperCase() || 'AGENDAMENTO', data: dataAtual, id: false, nome: '', telefone: '', obsId: '', extra: [] };
return;
}
if (!bloco) return;
if (!bloco.id) {
let t = l;
let telefone = '';
const mt = t.match(/\+?\(?\d[\d\s().-]{8,}\d/);
if (mt) { telefone = mt[0].replace(/\D/g, ''); t = t.replace(mt[0], ' '); }
if (telefone.length >= 12 && telefone.startsWith('55')) telefone = telefone.slice(2);
t = t.replace(/^\d+\s*-\s*/, '').trim();
let obsId = '';
const par = t.match(/\(([^)]*)\)/);
if (par) { obsId = par[0]; t = t.replace(par[0], ' '); }
const partes = t.split(/\s+-\s+/);
let nome = (partes.shift() || '').replace(/[\s\-–—]+$/, '').replace(/\s+/g, ' ').trim();
const sobra = partes.join(' - ').replace(/[\s\-–—]+$/, '').trim();
if (sobra) obsId = (obsId ? obsId + ' ' : '') + sobra;
bloco.nome = nome; bloco.telefone = telefone; bloco.obsId = obsId.trim(); bloco.id = !!nome;
return;
}
bloco.extra.push(l);
});
fecharBloco();
resultado.ignorados = ignorados;
return resultado;
}
function interpretarAgenda(linhas) {
const clinicorp = interpretarAgendaClinicorp(linhas);
if (clinicorp.length) return clinicorp;
return interpretarAgendaGenerica(linhas);
}
function carregarPdfJs() {
return new Promise((resolve, reject) => {
if (window.pdfjsLib) { resolve(window.pdfjsLib); return; }
const sc = document.createElement('script');
sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
sc.onload = () => {
window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
resolve(window.pdfjsLib);
};
sc.onerror = () => reject(new Error('Não foi possível carregar o leitor de PDF.'));
document.head.appendChild(sc);
});
}
async function lerLinhasDoPdf(arquivo) {
const pdfjs = await carregarPdfJs();
const buffer = await arquivo.arrayBuffer();
const doc = await pdfjs.getDocument({ data: buffer }).promise;
const linhas = [];
for (let pg = 1; pg <= doc.numPages; pg++) {
const pagina = await doc.getPage(pg);
const conteudo = await pagina.getTextContent();
const itens = conteudo.items
.filter(it => String(it.str || '').trim() !== '')
.map(it => ({ x: it.transform[4], y: it.transform[5], w: it.width || 0, s: it.str }))
.sort((a, b) => (b.y - a.y) || (a.x - b.x));
let grupo = [];
let yAtual = null;
const fechar = () => {
if (!grupo.length) return;
grupo.sort((a, b) => a.x - b.x);
let texto = '';
let fimAnterior = null;
grupo.forEach(it => {
if (fimAnterior !== null) {
const folga = it.x - fimAnterior;
texto += folga > 10 ? ' | ' : (folga > 1 ? ' ' : '');
}
texto += it.s;
fimAnterior = it.x + it.w;
});
linhas.push(texto);
grupo = [];
};
itens.forEach(it => {
if (yAtual === null || Math.abs(it.y - yAtual) > 3) { fechar(); yAtual = it.y; }
grupo.push(it);
});
fechar();
}
return linhas;
}
function fecharImportacao() {
const el = document.getElementById('impFundo');
if (el) el.remove();
}
function abrirImportacaoAgenda() {
fecharImportacao();
linhasImportacao = [];
const fundo = document.createElement('div');
fundo.className = 'dlg-fundo';
fundo.id = 'impFundo';
fundo.innerHTML = '<div class="dlg-caixa imp-caixa">' +
'<div class="dlg-titulo">Importar agenda (PDF)</div>' +
'<div class="imp-aviso">Envie o PDF gerado no sistema de agenda do consultório. O app lê os atendimentos e mostra uma prévia para você conferir e corrigir antes de importar.</div>' +
'<input type="file" id="impArquivo" accept="application/pdf,.pdf" onchange="processarArquivoAgenda(this)" style="margin-bottom:12px">' +
'<div class="imp-aviso" id="impStatus"></div>' +
'<div id="impPrevia"></div>' +
'<div id="impPlano"></div>' +
'<details style="margin-bottom:14px"><summary style="cursor:pointer;font-size:13px;color:var(--muted)">Texto lido do PDF (ou cole aqui o texto da agenda)</summary>' +
'<textarea class="imp-bruto" id="impBruto" placeholder="Uma linha por atendimento, por exemplo: 26/11/2026 09:30 MARIA SOUZA Limpeza"></textarea>' +
'<button type="button" class="btn btn-secondary btn-small" style="margin-top:6px" onclick="interpretarTextoColado()">Ler este texto</button></details>' +
'<div class="dlg-botoes"><button type="button" class="btn btn-secondary" onclick="fecharImportacao()">Cancelar</button>' +
'<button type="button" class="btn btn-primary" id="impConfirmar" onclick="confirmarImportacaoAgenda()" disabled>Importar</button></div></div>';
document.body.appendChild(fundo);
renderizarPreviaImportacao();
}
async function processarArquivoAgenda(input) {
const arquivo = input.files && input.files[0];
if (!arquivo) return;
const status = document.getElementById('impStatus');
status.textContent = 'Lendo o PDF...';
try {
const linhas = await lerLinhasDoPdf(arquivo);
document.getElementById('impBruto').value = linhas.join(String.fromCharCode(10));
linhasImportacao = interpretarAgenda(linhas);
const ign = linhasImportacao.ignorados || 0;
status.textContent = linhasImportacao.length
? linhasImportacao.length + ' atendimento(s) encontrado(s)' + (ign ? ' (' + ign + ' compromisso(s) da agenda ignorado(s))' : '') + '. Confira os dados abaixo.'
: 'Li o PDF, mas não encontrei atendimentos no formato esperado. Veja o texto lido abaixo, adicione as linhas manualmente ou me envie esse PDF para eu ajustar a leitura.';
} catch (e) {
status.textContent = 'Não consegui ler o PDF (' + (e && e.message ? e.message : 'erro') + '). Você pode colar o texto da agenda abaixo ou adicionar as linhas manualmente.';
}
renderizarPreviaImportacao();
}
function interpretarTextoColado() {
const texto = document.getElementById('impBruto').value || '';
linhasImportacao = interpretarAgenda(texto.split(String.fromCharCode(10)));
document.getElementById('impStatus').textContent = linhasImportacao.length ? linhasImportacao.length + ' atendimento(s) encontrado(s).' : 'Nenhum atendimento encontrado nesse texto.';
renderizarPreviaImportacao();
}
function renderizarPreviaImportacao() {
const el = document.getElementById('impPrevia');
if (!el) return;
const linhas = linhasImportacao.map((l, i) =>
'<tr>' +
'<td style="width:150px"><input type="date" class="' + (l.data ? '' : 'erro') + '" value="' + escaparAtributo(l.data) + '" oninput="editarLinhaImportacao(' + i + ', ' + "'data'" + ', this.value)"></td>' +
'<td style="width:100px"><input type="time" class="' + (l.hora ? '' : 'erro') + '" value="' + escaparAtributo(l.hora) + '" oninput="editarLinhaImportacao(' + i + ', ' + "'hora'" + ', this.value)"></td>' +
'<td><input type="text" class="' + (l.paciente ? '' : 'erro') + '" value="' + escaparAtributo(l.paciente) + '" oninput="editarLinhaImportacao(' + i + ', ' + "'paciente'" + ', this.value)"></td>' +
'<td style="width:130px"><input type="text" value="' + escaparAtributo(l.telefone) + '" placeholder="Telefone" oninput="editarLinhaImportacao(' + i + ', ' + "'telefone'" + ', this.value)"></td>' +
'<td><input type="text" value="' + escaparAtributo(l.procedimento) + '" placeholder="Procedimento" oninput="editarLinhaImportacao(' + i + ', ' + "'procedimento'" + ', this.value)"></td>' +
'<td><input type="text" value="' + escaparAtributo(l.obs || '') + '" placeholder="Observações" oninput="editarLinhaImportacao(' + i + ', ' + "'obs'" + ', this.value)"></td>' +
'<td style="width:150px;font-size:12px" id="impCad' + i + '">' + textoCadastroLinha(l) + '</td>' +
'<td style="width:36px"><button type="button" class="icon-btn delete" title="Remover linha" onclick="removerLinhaImportacao(' + i + ')">✕</button></td></tr>').join('');
el.innerHTML = '<table class="imp-tabela"><thead><tr><th>Data</th><th>Hora</th><th>Paciente</th><th>Telefone</th><th>Procedimento</th><th>Observações</th><th>Cadastro</th><th></th></tr></thead><tbody>' + linhas + '</tbody></table>' +
'<button type="button" class="btn btn-secondary btn-small" style="margin-bottom:14px" onclick="adicionarLinhaImportacao()">+ Adicionar linha</button>';
atualizarBotaoImportar();
}
function atualizarBotaoImportar() {
const b = document.getElementById('impConfirmar');
if (!b) return;
const validos = linhasImportacao.filter(l => l.data && l.paciente).length;
b.disabled = validos === 0;
b.textContent = validos ? 'Atualizar a agenda com este PDF' : 'Importar';
renderizarPlanoImportacao();
}
function textoCadastroLinha(l) {
if (!l.paciente) return '';
const r = classificarPacienteAgenda(l.paciente, l.telefone, dados['Pacientes'] || []);
if (r.tipo === 'existe') return '<span style="color:var(--green)">✓ já cadastrado</span>';
if (r.tipo === 'similar') return '<span style="color:var(--blue)">↔ mesmo que ' + escaparHTML(r.paciente['Paciente']) + '</span>';
return '<span style="color:var(--orange)">+ será cadastrado</span>';
}
function editarLinhaImportacao(i, campo, valor) {
if (linhasImportacao[i]) linhasImportacao[i][campo] = campo === 'paciente' ? valor.toUpperCase() : valor;
const cel = document.getElementById('impCad' + i);
if (cel && linhasImportacao[i]) cel.innerHTML = textoCadastroLinha(linhasImportacao[i]);
atualizarBotaoImportar();
}
function removerLinhaImportacao(i) {
linhasImportacao.splice(i, 1);
renderizarPreviaImportacao();
}
function adicionarLinhaImportacao() {
const ultima = linhasImportacao[linhasImportacao.length - 1];
linhasImportacao.push({ data: ultima ? ultima.data : dataHojeISO(), hora: '', paciente: '', telefone: '', procedimento: '', obs: '' });
renderizarPreviaImportacao();
}
function mesmoPacienteAgenda(a, b) {
const ta = tokensDoNome(a), tb = tokensDoNome(b);
if (!ta.length || !tb.length) return false;
if (ta.join(' ') === tb.join(' ')) return true;
if (ta[0] !== tb[0]) return false;
const curto = ta.length <= tb.length ? ta : tb;
const longo = ta.length <= tb.length ? tb : ta;
return curto.length >= 2 && curto.every(t => longo.indexOf(t) >= 0);
}
function planejarImportacao() {
const vistos = new Set();
const validas = linhasImportacao.filter(l => {
if (!l.data || !l.paciente) return false;
const k = l.data + '|' + normalizarHora(l.hora) + '|' + tokensDoNome(l.paciente).join(' ');
if (vistos.has(k)) return false;
vistos.add(k);
return true;
});
const res = resolverPacientesDaAgenda(validas.map(l => ({ nome: l.paciente, telefone: l.telefone })));
const porData = {};
validas.forEach((l, i) => { (porData[l.data] = porData[l.data] || []).push({ l, nome: res.nomes[i], hora: normalizarHora(l.hora) }); });
const plano = { novos: [], atualizacoes: [], cancelar: [], mantidos: 0, novosPacientes: res.novos, dias: Object.keys(porData).length };
const complementos = (reg, x) => {
const alt = {};
if (tokensDoNome(reg['Paciente']).join(' ') !== tokensDoNome(x.nome).join(' ')) alt['Paciente'] = x.nome;
if (!String(reg['Procedimento'] || '').trim() && x.l.procedimento) alt['Procedimento'] = formatarProcedimento(x.l.procedimento);
if (!String(reg['Telefone'] || '').trim() && x.l.telefone) alt['Telefone'] = x.l.telefone;
if (!String(reg['Observações'] || '').trim() && x.l.obs) alt['Observações'] = x.l.obs;
return alt;
};
Object.keys(porData).forEach(data => {
const rows = porData[data];
const existentes = (dados['Agenda'] || []).filter(r => converterParaISO(r['Data do atendimento']) === data);
const ativos = existentes.filter(r => !ehDesmarcado(r));
const cancelados = existentes.filter(r => ehDesmarcado(r));
const usados = new Set();
const achar = (lista, x, comHora) => lista.find(r => !usados.has(r.ID) && mesmoPacienteAgenda(r['Paciente'], x.nome) && (!comHora || normalizarHora(r['Horário']) === x.hora));
let restantes = [];
rows.forEach(x => {
const m = achar(ativos, x, true);
if (m) {
usados.add(m.ID);
plano.mantidos++;
const alt = complementos(m, x);
if (Object.keys(alt).length) plano.atualizacoes.push({ tipo: 'completar', reg: m, x, alteracoes: alt });
} else restantes.push(x);
});
const semHorario = [];
restantes.forEach(x => {
const m = achar(ativos, x, false);
if (m) {
usados.add(m.ID);
plano.atualizacoes.push({ tipo: 'mover', reg: m, x, alteracoes: Object.assign({ 'Horário': x.hora, 'Status': 'Pendente' }, complementos(m, x)) });
} else semHorario.push(x);
});
semHorario.forEach(x => {
const m = achar(cancelados, x, true) || achar(cancelados, x, false);
if (m) {
usados.add(m.ID);
plano.atualizacoes.push({ tipo: 'reativar', reg: m, x, alteracoes: Object.assign({ 'Horário': x.hora, 'Status': 'Pendente' }, complementos(m, x)) });
} else plano.novos.push(x);
});
ativos.forEach(r => { if (!usados.has(r.ID)) plano.cancelar.push(r); });
});
return plano;
}
function resumoPlano(plano) {
const mov = plano.atualizacoes.filter(a => a.tipo === 'mover');
const rea = plano.atualizacoes.filter(a => a.tipo === 'reativar');
return { mov, rea };
}
function renderizarPlanoImportacao() {
const el = document.getElementById('impPlano');
if (!el) return;
if (!linhasImportacao.length) { el.innerHTML = ''; return; }
const plano = planejarImportacao();
const { mov, rea } = resumoPlano(plano);
let h = '<div class="imp-aviso"><b>O que vai acontecer:</b> ' + plano.novos.length + ' novo(s) • ' + plano.mantidos + ' sem mudança • ' + mov.length + ' reagendado(s) • ' + rea.length + ' reativado(s) • ' + plano.cancelar.length + ' será(ão) cancelado(s)' +
(plano.novosPacientes.length ? ' • ' + plano.novosPacientes.length + ' paciente(s) novo(s) no cadastro' : '') + ' (' + plano.dias + (plano.dias === 1 ? ' dia' : ' dias') + ' no PDF)</div>';
if (mov.length) h += '<div class="imp-aviso">↻ Reagendados: ' + mov.map(a => escaparHTML(a.reg['Paciente']) + ' (' + horaAmigavel(a.reg['Horário']) + ' → ' + horaAmigavel(a.x.hora) + ')').join(', ') + '. Eles voltam para "Pendente", porque a confirmação anterior não vale mais.</div>';
if (plano.cancelar.length) h += '<div class="imp-aviso" style="color:var(--red)">✕ Não estão mais no PDF e serão cancelados: ' + plano.cancelar.map(r => escaparHTML(r['Paciente']) + ' (' + formatarData(converterParaISO(r['Data do atendimento'])).slice(0, 5) + ' ' + horaAmigavel(r['Horário']) + ')').join(', ') + '.</div>';
el.innerHTML = h;
}
function executarFilaServidor(ops, i, aoTerminar) {
if (i >= ops.length) { aoTerminar(); return; }
const op = ops[i];
chamarServidor(op.metodo, op.args, () => executarFilaServidor(ops, i + 1, aoTerminar), () => { mostrarToast('Houve um erro ao salvar parte da agenda.'); executarFilaServidor(ops, i + 1, aoTerminar); });
}
function confirmarImportacaoAgenda() {
const plano = planejarImportacao();
const mudancas = plano.novos.length + plano.atualizacoes.length + plano.cancelar.length;
if (!mudancas) { mostrarToast('A agenda já está igual ao PDF.'); fecharImportacao(); return; }
const b = document.getElementById('impConfirmar');
if (b) { b.disabled = true; b.textContent = 'Aplicando...'; }
const ops = [];
plano.atualizacoes.forEach(a => ops.push({ metodo: 'atualizarRegistro', args: ['Agenda', a.reg.ID, a.alteracoes] }));
plano.cancelar.forEach(r => ops.push({ metodo: 'atualizarRegistro', args: ['Agenda', r.ID, { 'Status': 'Cancelado' }] }));
if (plano.novos.length) {
const lista = plano.novos.map(x => ({
'Data do atendimento': x.l.data, 'Horário': x.hora, 'Paciente': x.nome,
'Telefone': x.l.telefone, 'Procedimento': formatarProcedimento(x.l.procedimento), 'Observações': x.l.obs || '',
'Status': x.l.confirmado ? 'Confirmado' : 'Pendente'
}));
ops.push({ metodo: 'adicionarVariosRegistros', args: ['Agenda', lista] });
}
const sepLeads = gcSepararLeadsImportacao(plano.novosPacientes);
plano.novosPacientes = sepLeads.pacientes;
criarPacientesNovos(plano.novosPacientes, () => gcCriarLeads(sepLeads.leads, () => {
executarFilaServidor(ops, 0, () => {
fecharImportacao();
const mov = plano.atualizacoes.filter(a => a.tipo === 'mover').length;
const partes = [];
if (plano.novos.length) partes.push(plano.novos.length + ' novo(s)');
if (mov) partes.push(mov + ' reagendado(s)');
if (plano.cancelar.length) partes.push(plano.cancelar.length + ' cancelado(s)');
if (plano.novosPacientes.length) partes.push(plano.novosPacientes.length + ' paciente(s) cadastrado(s)');
if (sepLeads.leads.length) partes.push(sepLeads.leads.length + ' avaliação(ões) em Orçamento em aberto');
mostrarToast('Agenda atualizada: ' + (partes.join(' • ') || 'sem mudanças') + '.');
carregarDados();
});
}));
}
function formatarProcedimento(t) {
const baixo = String(t || '').trim().toLowerCase();
if (!baixo) return '';
return baixo.replace(/(^|[.!?]\s+)([a-zà-ÿ])/g, (m, a, b) => a + b.toUpperCase());
}
function editarProcedimentoAgenda(id) {
const reg = (dados['Agenda'] || []).find(r => String(r.ID) === String(id));
if (!reg) return;
const atual = String(reg['Procedimento'] || '').trim();
abrirDialogo('Procedimento', primeiroNome(reg['Paciente'] || '') + ' — ' + (atual ? 'alterar o procedimento.' : 'sem descrição no PDF. Escreva o procedimento ou marque como avaliação.'),
'<input type="text" id="dlgData" value="' + escaparAtributo(atual) + '" placeholder="Ex: Avaliação, Limpeza, Retorno..." style="width:100%;padding:10px 12px;border:1px solid var(--border);border-radius:10px;font:inherit;margin-bottom:16px;box-sizing:border-box">', [
{ rotulo: atual ? 'Cancelar' : 'Deixar em branco (—)' },
{ rotulo: 'Avaliação', acao: () => salvarAlteracaoRapida('Agenda', reg, { 'Procedimento': 'Avaliação' }) },
{ rotulo: 'Salvar', primario: true, acao: (v) => { const t = String(v || '').trim(); if (!t) { mostrarToast('Escreva algo ou escolha Avaliação.'); return; } salvarAlteracaoRapida('Agenda', reg, { 'Procedimento': formatarProcedimento(t) }); } }
]);
setTimeout(() => { const i = document.getElementById('dlgData'); if (i) i.focus(); }, 50);
}
