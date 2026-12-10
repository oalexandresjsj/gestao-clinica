/* ===== Agenda: arrastar um agendamento para outro horário da grade =====
   Mouse: segure e arraste. Celular/tablet: segure o dedo ~0,4 s e arraste.
   Perto da borda de cima/baixo da tela, a página rola sozinha. Ao soltar, pede confirmação. */
const gcArr = { id: '', item: null, ativo: false };
function gcArrAlvoEm(x, y) {
const el = document.elementFromPoint(x, y);
const alvo = el && el.closest ? el.closest('#agendaGrade [data-ag-min]') : null;
return alvo;
}
function gcArrProblema(r, iso, m) {
const novo = Object.assign({}, r, { 'Data do atendimento': iso, 'Horário': normalizarHora(rotuloMinutos(m)) });
const c = conflitoAgenda(novo, r.ID);
if (c) return c;
const { occ } = ocupacaoAgendaDia(iso, r.ID);
if ((occ[m] || 0) >= 2) return 'O horário das ' + horaAmigavel(rotuloMinutos(m)) + ' já tem 2 pacientes.';
return '';
}
function gcArrInicio(ev) {
if (ev.button !== undefined && ev.button !== 0) return;
const item = ev.target && ev.target.closest ? ev.target.closest('#agendaGrade [data-ag-id]') : null;
if (!item || document.body.classList.contains('gc-ro')) return;
if (ev.target.closest('button, input, select, textarea, a')) return;
const id = item.getAttribute('data-ag-id');
if (String(id).indexOf('tmp-') === 0) return;
gcArrCancelar();
const toque = ev.pointerType === 'touch' || ev.pointerType === 'pen';
Object.assign(gcArr, { id, item, x0: ev.clientX, y0: ev.clientY, x: ev.clientX, y: ev.clientY, toque, ativo: false, alvo: null, fantasma: null, timer: null });
if (toque) gcArr.timer = setTimeout(gcArrComecar, 400);
}
function gcArrComecar() {
clearTimeout(gcArr.timer);
const r = registroAgendaPorId(gcArr.id);
if (!r || !gcArr.item || !document.body.contains(gcArr.item)) { gcArrCancelar(); return; }
gcArr.ativo = true;
fecharMenuStatus();
const f = document.createElement('div');
f.className = 'ag-fantasma';
f.textContent = nomeCurto(r['Paciente']) + ' • ' + horaAmigavel(r['Horário']);
document.body.appendChild(f);
gcArr.fantasma = f;
gcArr.item.classList.add('ag-arrastando');
document.body.classList.add('ag-arrastando-on');
if (navigator.vibrate && gcArr.toque) { try { navigator.vibrate(15); } catch (e) {} }
gcArrMover();
requestAnimationFrame(gcArrRolar);
}
function gcArrMover() {
const f = gcArr.fantasma;
if (f) { f.style.left = (gcArr.x + 12) + 'px'; f.style.top = (gcArr.y + 12) + 'px'; }
const alvo = gcArrAlvoEm(gcArr.x, gcArr.y);
if (alvo === gcArr.alvo) return;
if (gcArr.alvo) gcArr.alvo.classList.remove('ag-alvo-ok', 'ag-alvo-ruim');
gcArr.alvo = alvo;
if (!alvo) return;
const r = registroAgendaPorId(gcArr.id);
const ruim = r && gcArrProblema(r, alvo.getAttribute('data-ag-iso'), Number(alvo.getAttribute('data-ag-min')));
alvo.classList.add(ruim ? 'ag-alvo-ruim' : 'ag-alvo-ok');
}
function gcArrRolar() {
if (!gcArr.ativo) return;
const zona = 70;
const vel = (dist) => Math.ceil(Math.min(1, (zona - dist) / zona) * 16) + 2;
const raiz = document.scrollingElement || document.documentElement;
const conts = [];
let el = document.getElementById('agendaGrade');
while (el && el !== document.body && el !== document.documentElement) {
const cs = getComputedStyle(el);
if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1) conts.push({ el, eixo: 'y' });
if (/(auto|scroll)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1) conts.push({ el, eixo: 'x' });
el = el.parentElement;
}
conts.push({ el: raiz, eixo: 'y' });
let rolou = false;
const tentou = { x: false, y: false };
conts.forEach(c => {
if (tentou[c.eixo]) return;
const rc = c.el === raiz ? { top: 0, bottom: window.innerHeight, left: 0, right: window.innerWidth } : c.el.getBoundingClientRect();
const ini = Math.max(c.eixo === 'y' ? rc.top : rc.left, 0);
const fim = Math.min(c.eixo === 'y' ? rc.bottom : rc.right, c.eixo === 'y' ? window.innerHeight : window.innerWidth);
const p = c.eixo === 'y' ? gcArr.y : gcArr.x;
let d = 0;
if (p < ini + zona) d = -vel(p - ini);
else if (p > fim - zona) d = vel(fim - p);
if (!d) return;
const prop = c.eixo === 'y' ? 'scrollTop' : 'scrollLeft';
const antes = c.el[prop];
c.el[prop] = antes + d;
if (c.el[prop] !== antes) { rolou = true; tentou[c.eixo] = true; }
});
if (rolou) { gcArr.alvo && gcArr.alvo.classList.remove('ag-alvo-ok', 'ag-alvo-ruim'); gcArr.alvo = null; gcArrMover(); }
requestAnimationFrame(gcArrRolar);
}
function gcArrMovimento(ev) {
if (!gcArr.item) return;
gcArr.x = ev.clientX; gcArr.y = ev.clientY;
if (gcArr.ativo) { gcArrMover(); return; }
const dist = Math.hypot(gcArr.x - gcArr.x0, gcArr.y - gcArr.y0);
if (gcArr.toque) { if (dist > 10) gcArrCancelar(); }
else if (dist > 6) gcArrComecar();
}
function gcArrSoltar() {
if (!gcArr.item) return;
if (!gcArr.ativo) { gcArrCancelar(); return; }
const alvo = gcArrAlvoEm(gcArr.x, gcArr.y);
const id = gcArr.id;
gcArr.bloquearCliqueAte = Date.now() + 400;
gcArrCancelar();
if (alvo) gcArrConfirmar(id, alvo.getAttribute('data-ag-iso'), Number(alvo.getAttribute('data-ag-min')));
}
function gcArrCancelar() {
clearTimeout(gcArr.timer);
if (gcArr.fantasma) gcArr.fantasma.remove();
if (gcArr.item) gcArr.item.classList.remove('ag-arrastando');
if (gcArr.alvo) gcArr.alvo.classList.remove('ag-alvo-ok', 'ag-alvo-ruim');
document.body.classList.remove('ag-arrastando-on');
Object.assign(gcArr, { id: '', item: null, ativo: false, alvo: null, fantasma: null, timer: null });
}
function gcArrConfirmar(id, iso, m) {
const r = registroAgendaPorId(id);
if (!r || !iso || !(m >= 0)) return;
const isoAntes = converterParaISO(r['Data do atendimento']);
if (isoAntes === iso && slotDoAtendimento(r) === m) return;
const problema = gcArrProblema(r, iso, m);
if (problema) { mostrarToast('Não dá para reagendar aqui: ' + problema); return; }
const quando = (d, hora) => DIAS_CURTOS[diaDaSemana(d)] + ' ' + formatarData(d).slice(0, 5) + ' às ' + horaAmigavel(hora);
const novaHora = normalizarHora(rotuloMinutos(m));
const voltaPendente = igual(r['Status'], 'Confirmado') || igual(r['Status'], 'Avisado');
const dia = (d) => DIAS_CURTOS[diaDaSemana(d)] + ', ' + formatarData(d).slice(0, 5);
const cartao = (cls, rot, hora, d) => '<div class="reag-card ' + cls + '"><div class="reag-rot">' + rot + '</div><div class="reag-hora">' + escaparHTML(hora) + '</div><div class="reag-dia">' + escaparHTML(d) + '</div></div>';
const corpo = '<div class="reag-nome">' + escaparHTML(String(r['Paciente'] || 'Paciente')) + '</div>' +
'<div class="reag-troca">' +
cartao('antigo', 'Antes', isoAntes ? horaAmigavel(r['Horário']) : '—', isoAntes ? dia(isoAntes) : 'sem data') +
'<div class="reag-seta" aria-hidden="true">→</div>' +
cartao('novo', 'Novo horário', horaAmigavel(novaHora), dia(iso)) +
'</div>' +
(iso < dataHojeISO() ? '<div class="reag-aviso"><b>⚠</b><span>Atenção: essa data já passou.</span></div>' : '') +
(voltaPendente ? '<div class="reag-aviso info"><b>ℹ</b><span>O status volta para "Pendente", porque a confirmação anterior não vale mais.</span></div>' : '');
abrirDialogo('Mudar horário do paciente', '', corpo, [
{ rotulo: 'Cancelar' },
{ rotulo: 'Confirmar mudança', primario: true, acao: () => {
const r2 = registroAgendaPorId(id);
if (!r2) { mostrarToast('Agendamento não encontrado. Recarregue a página.'); return; }
const p2 = gcArrProblema(r2, iso, m);
if (p2) { mostrarToast('Não dá para reagendar aqui: ' + p2); return; }
const alt = { 'Data do atendimento': iso, 'Horário': novaHora };
if (igual(r2['Status'], 'Confirmado') || igual(r2['Status'], 'Avisado')) alt['Status'] = 'Pendente';
salvarAlteracaoRapida('Agenda', r2, alt);
} }
]);
const cx = document.querySelector('#dlgFundo .dlg-caixa');
if (cx) cx.classList.add('dlg-reag');
}
document.addEventListener('pointerdown', gcArrInicio);
document.addEventListener('pointermove', gcArrMovimento);
document.addEventListener('pointerup', gcArrSoltar);
document.addEventListener('pointercancel', () => { if (!gcArr.ativo) gcArrCancelar(); });
document.addEventListener('touchmove', (ev) => {
if (!gcArr.ativo) return;
ev.preventDefault();
const t = ev.touches && ev.touches[0];
if (t) { gcArr.x = t.clientX; gcArr.y = t.clientY; gcArrMover(); }
}, { passive: false });
document.addEventListener('touchend', () => { if (gcArr.ativo) gcArrSoltar(); });
document.addEventListener('contextmenu', (ev) => { if (gcArr.item) ev.preventDefault(); });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && gcArr.item) gcArrCancelar(); });
document.addEventListener('click', (ev) => { if (gcArr.bloquearCliqueAte && Date.now() < gcArr.bloquearCliqueAte) { ev.stopPropagation(); ev.preventDefault(); } }, true);
document.addEventListener('dragstart', (ev) => { if (gcArr.item) ev.preventDefault(); });
function abrirConfigEscala() {
fecharDialogo();
const nomesDias = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
let h = '<div class="imp-aviso">Marque os turnos em que há atendimento em cada dia. Os horários livres aparecem a cada 30 minutos dentro dos turnos.</div>' +
'<table class="imp-tabela esc-tabela"><thead><tr><th>Dia</th><th>Manhã</th><th>Tarde</th><th>Noite</th></tr></thead><tbody>';
for (let d = 0; d < 7; d++) {
h += '<tr><td>' + nomesDias[d] + '</td>' + ['M', 'T', 'N'].map(t => '<td><input type="checkbox" style="width:auto" id="esc_' + d + t + '"' + ((escalaAgenda.dias[d] || []).indexOf(t) >= 0 ? ' checked' : '') + '></td>').join('') + '</tr>';
}
h += '</tbody></table><div class="esc-secao">Horário de cada turno</div><table class="imp-tabela esc-tabela esc-horas"><thead><tr><th>Turno</th><th>Início</th><th>Fim</th></tr></thead><tbody>' +
['M', 'T', 'N'].map(t => '<tr><td>' + TURNOS_PADRAO[t].nome + '</td><td><input type="time" id="escI_' + t + '" value="' + escalaAgenda.turnos[t].ini + '"></td><td><input type="time" id="escF_' + t + '" value="' + escalaAgenda.turnos[t].fim + '"></td></tr>').join('') + '</tbody></table>';
const fundo = document.createElement('div');
fundo.className = 'dlg-fundo';
fundo.id = 'dlgFundo';
fundo.innerHTML = '<div class="dlg-caixa imp-caixa esc-caixa"><div class="dlg-titulo">Escala de atendimento</div>' + h +
'<div class="dlg-botoes"><button type="button" class="btn btn-secondary" onclick="fecharDialogo()">Cancelar</button>' +
'<button type="button" class="btn btn-secondary" onclick="restaurarEscalaPadrao()">Restaurar padrão</button>' +
'<button type="button" class="btn btn-primary" onclick="salvarConfigEscala()">Salvar</button></div></div>';
document.body.appendChild(fundo);
}
function restaurarEscalaPadrao() {
aplicarEscala({ turnos: JSON.parse(JSON.stringify(TURNOS_PADRAO)), dias: JSON.parse(JSON.stringify(DIAS_ESCALA_PADRAO)) });
}
function salvarConfigEscala() {
const nova = { turnos: {}, dias: {} };
['M', 'T', 'N'].forEach(t => {
const ini = document.getElementById('escI_' + t).value || TURNOS_PADRAO[t].ini;
const fim = document.getElementById('escF_' + t).value || TURNOS_PADRAO[t].fim;
nova.turnos[t] = { nome: TURNOS_PADRAO[t].nome, ini, fim };
});
for (let d = 0; d < 7; d++) nova.dias[d] = ['M', 'T', 'N'].filter(t => document.getElementById('esc_' + d + t).checked);
aplicarEscala(nova);
}
function aplicarEscala(nova) {
escalaAgenda = nova;
fecharDialogo();
salvarPreferencia('escalaAgenda', JSON.stringify(nova));
const antigos = ((checklist && checklist[CHAVE_ESCALA_DATA]) || []).filter(x => String(x).indexOf('escala:') === 0);
const item = 'escala:' + JSON.stringify(nova);
checklist[CHAVE_ESCALA_DATA] = [item];
const ops = antigos.map(a => ({ metodo: 'salvarChecklistItem', args: [CHAVE_ESCALA_DATA, a, false] }));
ops.push({ metodo: 'salvarChecklistItem', args: [CHAVE_ESCALA_DATA, item, true] });
executarFilaServidor(ops, 0, () => {});
mostrarToast('Escala salva.');
renderizarTabela();
}
let agendaSemanaIni = '';
let agendaDiaSel = '';
const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
function agendaNoPeriodo(r) {
if (!agendaSemanaIni) agendaSemanaIni = inicioSemanaDomingoISO(dataHojeISO());
const d = converterParaISO(r['Data do atendimento']);
if (!d) return true;
if (agendaDiaSel) return d === agendaDiaSel;
return d >= agendaSemanaIni && d <= adicionarDiasISO(agendaSemanaIni, 6);
}
function escolherDiaAgenda(iso) {
agendaDiaSel = iso;
renderizarTabela();
}
function mudarSemanaAgenda(delta) {
if (!agendaSemanaIni) agendaSemanaIni = inicioSemanaDomingoISO(dataHojeISO());
agendaSemanaIni = adicionarDiasISO(agendaSemanaIni, delta * 7);
agendaDiaSel = (window.matchMedia('(max-width: 700px)').matches) ? adicionarDiasISO(agendaDiaSel || dataHojeISO(), delta * 7) : '';
renderizarTabela();
}
function irParaHojeAgenda() {
agendaSemanaIni = inicioSemanaDomingoISO(dataHojeISO());
agendaDiaSel = dataHojeISO();
renderizarTabela();
}
function renderizarPainelAgenda() {
const el = document.getElementById('agendaPainel');
if (!agendaSemanaIni) { agendaSemanaIni = inicioSemanaDomingoISO(dataHojeISO()); agendaDiaSel = (window.matchMedia('(max-width: 700px)').matches) ? dataHojeISO() : ''; }
const hoje = dataHojeISO();
const lista = (dados['Agenda'] || []).filter(r => !ehDesmarcado(r));
const fim = adicionarDiasISO(agendaSemanaIni, 6);
let dias = '';
let totalSemana = 0;
for (let i = 0; i < 7; i++) {
const iso = adicionarDiasISO(agendaSemanaIni, i);
const doDia = lista.filter(r => converterParaISO(r['Data do atendimento']) === iso);
totalSemana += doDia.length;
const conf = doDia.filter(r => igual(r['Status'], 'Confirmado')).length;
dias += '<button type="button" title="' + (doDia.length ? doDia.length + (doDia.length === 1 ? ' paciente' : ' pacientes') : 'Dia livre') + '" class="ag-dia' + (iso === hoje ? ' hoje' : '') + (doDia.length ? '' : ' vazio') + (agendaDiaSel === iso ? ' ativo' : '') + '" onclick="escolherDiaAgenda(' + "'" + iso + "'" + ')">' +
'<span class="n">' + DIAS_CURTOS[i] + '</span><span class="d">' + Number(iso.slice(8)) + '</span>' +
(doDia.length ? '<span class="q" title="' + doDia.length + (doDia.length === 1 ? ' paciente' : ' pacientes') + ' • ' + conf + ' confirmado(s)">' + doDia.length + '</span>' : '') + '</button>';
}
let resumo;
if (agendaDiaSel) {
const doDia = lista.filter(r => converterParaISO(r['Data do atendimento']) === agendaDiaSel);
const conf = doDia.filter(r => igual(r['Status'], 'Confirmado')).length;
const avis = doDia.filter(r => igual(r['Status'], 'Avisado')).length;
resumo = nomeDiaSemana(agendaDiaSel) + ', ' + formatarData(agendaDiaSel).slice(0, 5) + ': ' + doDia.length + (doDia.length === 1 ? ' atendimento' : ' atendimentos') + ' • ' + conf + ' confirmado(s) • ' + avis + ' avisado(s)';
} else {
resumo = totalSemana + (totalSemana === 1 ? ' atendimento' : ' atendimentos') + ' na semana';
}
el.innerHTML = '<div class="ag-semana"><div class="titulo">Semana de ' + formatarData(agendaSemanaIni).slice(0, 5) + ' a ' + formatarData(fim).slice(0, 5) + '<span class="sub">' + escaparHTML(resumo) + '</span></div>' +
'<div class="bol-chips"><button type="button" class="bol-chip" onclick="mudarSemanaAgenda(-1)">‹ Semana anterior</button>' +
'<button type="button" class="bol-chip" onclick="irParaHojeAgenda()">Hoje</button>' +
'<button type="button" class="bol-chip' + (agendaDiaSel ? '' : ' ativo') + '" onclick="escolherDiaAgenda(' + "''" + ')">Semana toda</button>' +
'<button type="button" class="bol-chip" onclick="mudarSemanaAgenda(1)">Próxima semana ›</button>' +
'<button type="button" class="bol-chip" title="Configurar a escala de atendimento" onclick="abrirConfigEscala()">⚙ Escala</button>' +
'<button type="button" class="bol-chip ic" title="Importar agenda (PDF)" onclick="abrirImportacaoAgenda()"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4M7.500 8.500 12 4l4.500 4.500"/><path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/></svg><span>Importar agenda</span></button>' +
'<button type="button" class="bol-chip ic" title="Relatório diário" onclick="abrirRelatorioDiario()"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6v3H9z"/><path d="M15 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2"/><path d="M9 12h6M9 16h4"/></svg><span>Relatório diário</span></button>' +
'<button type="button" class="bol-chip ic" title="Imprimir / exportar PDF" onclick="window.print()"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 9V3h10v6"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v7H7z"/></svg><span>Imprimir</span></button></div></div>' +
'<div class="ag-dias">' + dias + '</div>';
setTimeout(ajustarAlturas, 0);
}
const PARTICULAS_NOME = ['DE', 'DA', 'DO', 'DOS', 'DAS', 'E'];
function tokensDoNome(n) {
return String(n || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z\s]/g, ' ')
.split(/\s+/).filter(t => t && PARTICULAS_NOME.indexOf(t) < 0);
}
function finalTelefone(t) {
const d = String(t || '').replace(/\D/g, '');
return d.length >= 8 ? d.slice(-8) : '';
}
function classificarPacienteAgenda(nome, telefone, listaPacientes) {
const tk = tokensDoNome(nome);
if (!tk.length) return { tipo: 'novo', paciente: null };
const tel = finalTelefone(telefone);
let similar = null;
for (let i = 0; i < listaPacientes.length; i++) {
const p = listaPacientes[i];
const pk = tokensDoNome(p['Paciente']);
if (!pk.length) continue;
if (pk.join(' ') === tk.join(' ')) return { tipo: 'existe', paciente: p };
if (pk[0] !== tk[0]) continue;
const curto = pk.length <= tk.length ? pk : tk;
const longo = pk.length <= tk.length ? tk : pk;
const contido = curto.length >= 2 && curto.every(t => longo.indexOf(t) >= 0);
const mesmoTel = tel && finalTelefone(p['Telefone']) === tel;
if (contido || mesmoTel) { if (!similar || contido) similar = p; }
}
return similar ? { tipo: 'similar', paciente: similar } : { tipo: 'novo', paciente: null };
}
function resolverPacientesDaAgenda(itens) {
const base = (dados['Pacientes'] || []).map(p => ({ 'Paciente': p['Paciente'], 'Telefone': p['Telefone'] }));
const novos = [];
const nomes = itens.map(it => {
const r = classificarPacienteAgenda(it.nome, it.telefone, base);
if (r.tipo === 'novo') {
const nome = String(it.nome || '').trim().toUpperCase();
const registro = { 'Paciente': nome, 'Telefone': it.telefone || '' };
base.push(registro);
novos.push(registro);
return nome;
}
return r.paciente['Paciente'];
});
return { nomes, novos };
}
