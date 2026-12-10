const TURNOS_PADRAO = { M: { nome: 'Manhã', ini: '08:00', fim: '12:30' }, T: { nome: 'Tarde', ini: '12:30', fim: '18:00' }, N: { nome: 'Noite', ini: '18:00', fim: '22:30' } };
const DIAS_ESCALA_PADRAO = { 0: [], 1: ['M'], 2: ['N'], 3: [], 4: ['T', 'N'], 5: ['M', 'N'], 6: [] };
let escalaAgenda = { turnos: JSON.parse(JSON.stringify(TURNOS_PADRAO)), dias: JSON.parse(JSON.stringify(DIAS_ESCALA_PADRAO)) };
const CHAVE_ESCALA_DATA = '9999-12-31';
function minutosDe(hhmm) {
const m = String(hhmm || '').match(/(\d{1,2})\s*[:hH]\s*(\d{2})?/);
return m ? Number(m[1]) * 60 + Number(m[2] || 0) : -1;
}
const ICONE_AGENDAR = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2v4M16 2v4M3 10h18M12 13v5M9.5 15.5h5"/></svg>';
function pilulaHorario(m) { return '<span class="ag-hover">' + ICONE_AGENDAR + '<b>' + rotuloMinutos(m) + '</b></span>'; }
function rotuloMinutos(min) {
return String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');
}
function carregarEscalaAgenda() {
let texto = '';
const itens = (checklist && checklist[CHAVE_ESCALA_DATA]) || [];
itens.forEach(x => { if (String(x).indexOf('escala:') === 0) texto = String(x).slice(7); });
if (!texto) texto = lerPreferencia('escalaAgenda') || '';
if (!texto) return;
try {
const e = JSON.parse(texto);
if (e && e.turnos && e.dias) escalaAgenda = e;
} catch (x) { /* mantém a escala padrão */ }
}
function slotsDoDiaSemana(dow) {
const set = new Set();
(escalaAgenda.dias[dow] || []).forEach(t => {
const cfg = escalaAgenda.turnos[t];
if (!cfg) return;
for (let m = minutosDe(cfg.ini); m < minutosDe(cfg.fim); m += 30) set.add(m);
});
return set;
}
function duracaoMin(v) {
const t = semAcento(String(v == null ? '' : v).toLowerCase()).trim();
if (!t) return 0;
let m = /^(\d+)\s*h\s*(\d{2})?/.exec(t);
if (m) return Number(m[1]) * 60 + Number(m[2] || 0);
m = /^(\d+)\s*horas?(?:\s*e\s*(meia|\d{2}))?/.exec(t);
if (m) return Number(m[1]) * 60 + (m[2] ? (m[2] === 'meia' ? 30 : Number(m[2])) : 0);
m = /^(\d+)\s*(?:min|m)/.exec(t);
if (m) return Number(m[1]);
m = /^(\d+)$/.exec(t);
return m ? Number(m[1]) : 0;
}
function blocosDuracao(min) { return min > 30 ? Math.ceil(min / 30) : 1; }
function classeProcedimento(r) {
const p = semAcento(String(r['Procedimento'] || '').toLowerCase());
return /ortod|\borto\b/.test(p) ? ' p-orto' : '';
}
function ehOrtoExclusivo(r) { return classeProcedimento(r) !== '' && duracaoMin(r['Duração']) <= 30; }
function ehLongo(r) { return duracaoMin(r['Duração']) > 30 || ehOrtoExclusivo(r); }
function rotuloDuracaoAg(r) {
const min = duracaoMin(r['Duração']);
if (min <= 30) return ehOrtoExclusivo(r) ? '30 min' : '';
const h = Math.floor(min / 60), mm = min % 60;
return h === 0 ? mm + ' min' : (mm === 0 ? (h === 1 ? '1 hora' : h + ' horas') : h + 'h' + String(mm).padStart(2, '0'));
}
function ocupacaoAgendaDia(iso, ignorarId) {
const occ = {}, longo = {};
(dados['Agenda'] || []).forEach(r => {
if (ehDesmarcado(r) || (ignorarId && r.ID === ignorarId)) return;
if (converterParaISO(r['Data do atendimento']) !== iso) return;
const s0 = slotDoAtendimento(r);
if (s0 < 0) return;
if (ehLongo(r)) { for (let b = 0; b < blocosDuracao(duracaoMin(r['Duração'])); b++) { occ[s0 + b * 30] = 99; longo[s0 + b * 30] = true; } }
else occ[s0] = (occ[s0] || 0) + 1;
});
return { occ, longo };
}
function conflitoAgenda(f, ignorarId) {
if (ehDesmarcado(f)) return '';
const iso = converterParaISO(f['Data do atendimento']);
const m = minutosDe(f['Horário']);
if (!iso || m < 0) return '';
const dm = duracaoMin(f['Duração']);
const s0 = Math.floor(m / 30) * 30;
const { occ, longo } = ocupacaoAgendaDia(iso, ignorarId);
for (let b = 0; b < blocosDuracao(dm); b++) {
const x = s0 + b * 30;
if (longo[x]) return 'O horário das ' + horaAmigavel(rotuloMinutos(x)) + ' já está reservado para um atendimento longo.';
if ((dm > 30 || ehOrtoExclusivo(f)) && (occ[x] || 0) > 0) return 'Já há paciente às ' + horaAmigavel(rotuloMinutos(x)) + '; um atendimento de ' + rotuloDuracaoAg(f) + ' precisa do horário inteiro livre.';
}
return '';
}
const ehDesmarcado = (r) => igual(r['Status'], 'Cancelado') || igual(r['Status'], 'Desmarcou');
const STATUS_RAPIDOS_AGENDA = ['Avisado', 'Confirmado', 'Compareceu', 'Faltou', 'Desmarcou', 'Cancelado'];
function registroAgendaPorId(id) {
return (dados['Agenda'] || []).find(r => String(r.ID) === String(id)) || null;
}
let chipMenuStatus = null;
function abrirPerfilPacienteDaAgenda(id) {
const r = registroAgendaPorId(id);
fecharMenuStatus();
if (!r) return;
if (typeof gcAbrirPerfilPaciente === 'function' && String(r['Paciente'] || '').trim()) { gcAbrirPerfilPaciente(r['Paciente']); return; }
const pac = (dados['Pacientes'] || []).find(p => igual(p['Paciente'], r['Paciente']));
if (!pac) { mostrarToast('Este paciente ainda não está no cadastro de Pacientes.'); return; }
abrirPagina('Pacientes');
abrirModal(pac.ID);
}
function fecharMenuStatus() {
const m = document.getElementById('stMenu');
if (m) m.remove();
}
/* Janela do paciente no PC (visual novo): avatar, Prontuário, observação, data, ações e status */
const ICONE_PERFIL_AG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3"/><path d="M6.2 18.2c1.4-2 3.5-3 5.8-3s4.4 1 5.8 3"/></svg>';
const ICONE_LAPIS_AG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>';
const ICONE_LIXO_AG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3"/></svg>';
const ICONE_OBS_AG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h7"/></svg>';
const ICONE_CAL_AG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/></svg>';
const AG_DIAS_CURTOS_JANELA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const AG_MESES_JANELA = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
function agDataLongaJanela(iso) {
const [a, m, d] = iso.split('-').map(Number);
return AG_DIAS_CURTOS_JANELA[new Date(a, m - 1, d).getDay()] + ', ' + String(d).padStart(2, '0') + ' de ' + AG_MESES_JANELA[m - 1];
}
function agJanelaPc() { return window.matchMedia('(min-width: 701px)').matches; }
function htmlCartaoAgendaPc(r, idEsc, atual, tel) {
const iso = converterParaISO(r['Data do atendimento']) || '';
const ini = minutosDe(r['Horário']);
const dur = duracaoMin(r['Duração']) || 30;
const hIni = ini >= 0 ? rotuloMinutos(ini) : '';
const hFim = ini >= 0 ? rotuloMinutos(ini + dur) : '';
const nome = String(r['Paciente'] || '').trim();
const partes = nome.split(/\s+/).filter(Boolean);
const iniciais = ((partes[0] || '').charAt(0) + (partes.length > 1 ? partes[partes.length - 1].charAt(0) : '')).toUpperCase();
const obs = String(r['Observações'] || '').trim();
const semZap = ['Cancelado', 'Desmarcou', 'Compareceu', 'Faltou'].some(x => igual(atual, x));
const opcoes = STATUS_RAPIDOS_AGENDA.concat(['Pendente']);
if (opcoes.indexOf(atual) < 0) opcoes.unshift(atual);
const abrePront = 'abrirPerfilPacienteDaAgenda(\'' + idEsc + '\')';
return '<div class="ag-cartao">' +
'<div class="ag-topo"><span class="ag-avatar">' + escaparHTML(iniciais || '?') + '</span><div class="ag-idnome">' +
'<div class="ag-nome">' + escaparHTML(nome) + '</div>' +
(tel ? '<button type="button" class="ag-tel" title="Copiar o contato" onclick="copiarContatoAgenda(\'' + idEsc + '\')">' + escaparHTML(tel) + '</button>' : '<div class="ag-tel sem">Sem telefone</div>') +
'</div></div>' +
'<button type="button" class="ag-pront" onclick="' + abrePront + '">' + ICONE_PERFIL_AG + '<span>Prontuário</span></button>' +
(typeof gcHtmlSituacaoAgenda === 'function' ? gcHtmlSituacaoAgenda(r, idEsc) : '') +
'<div class="ag-obs-linha"><span class="ag-ic" title="Observação">' + ICONE_OBS_AG + '</span><div class="ag-obs">' + (obs ? escaparHTML(obs) : '<span>Nada anotado</span>') + '</div></div>' +
'<div class="ag-data"><span class="ag-ic" title="Data e horário">' + ICONE_CAL_AG + '</span><div class="ag-data-txt"><b>' + (iso ? escaparHTML(agDataLongaJanela(iso)) : '') + (hIni ? ' | ' + hIni + ' – ' + hFim : '') + '</b>' +
'<small>' + escaparHTML(r['Procedimento'] ? formatarProcedimento(r['Procedimento']) : 'Sem procedimento') + '</small></div>' +
'<div class="ag-data-acoes">' +
(semZap ? '' : '<button type="button" class="ag-ac" title="Copiar mensagem de confirmação" aria-label="Copiar mensagem de confirmação" onclick="fecharMenuStatus();copiarMensagem(\'age:' + idEsc + '\', \'Agenda\', \'' + idEsc + '\')">' + ICONE_ZAP + '</button>') +
'<button type="button" class="ag-ac" title="Editar agendamento" aria-label="Editar agendamento" onclick="fecharMenuStatus();abrirModal(\'' + idEsc + '\')">' + ICONE_LAPIS_AG + '</button>' +
'<button type="button" class="ag-ac perigo" title="Excluir agendamento" aria-label="Excluir agendamento" onclick="fecharMenuStatus();excluirAgendamentoAgenda(\'' + idEsc + '\')">' + ICONE_LIXO_AG + '</button>' +
'</div></div>' +
'<div class="ag-status"><span class="pt ' + escaparAtributo(atual.toLowerCase()) + '"></span><select aria-label="Status do agendamento" onchange="definirStatusAgenda(\'' + idEsc + '\', this.value)">' +
opcoes.map(st => '<option value="' + escaparAtributo(st) + '"' + (igual(atual, st) ? ' selected' : '') + '>' + escaparHTML(st) + '</option>').join('') +
'</select></div></div>';
}
function abrirMenuStatusAgenda(ev, id) {
if (ev && ev.stopPropagation) ev.stopPropagation();
fecharMenuStatus();
const r = registroAgendaPorId(id);
if (!r) return;
if (String(id).indexOf('tmp-') === 0) { mostrarToast('Aguarde um instante: este agendamento ainda está sendo salvo.'); return; }
const atual = String(r['Status'] || 'Pendente');
const idEsc = escaparAtributo(id);
const menu = document.createElement('div');
menu.className = 'st-menu';
menu.id = 'stMenu';
const tel = telefoneDaAgenda(r);
chipMenuStatus = ev && ev.currentTarget ? ev.currentTarget : null;
menu.dataset.id = String(id);
menu.innerHTML = agJanelaPc() ? htmlCartaoAgendaPc(r, idEsc, atual, tel) : '<div class="st-nome" title="Abrir cadastro do paciente" onclick="abrirPerfilPacienteDaAgenda(\'' + idEsc + '\')">' + escaparHTML(String(r['Paciente'] || '')) + (r['Horário'] ? ' • ' + escaparHTML(horaAmigavel(r['Horário'])) : '') + '</div>' +
(tel ? '<button type="button" class="st-tel" title="Copiar o contato" onclick="copiarContatoAgenda(\'' + idEsc + '\')"><span>' + escaparHTML(tel) + '</span><span class="cp">⧉</span></button>'
: '<div class="st-tel sem">Sem telefone cadastrado</div>') +
(typeof gcHtmlSituacaoAgenda === 'function' ? gcHtmlSituacaoAgenda(r, idEsc) : '') +
STATUS_RAPIDOS_AGENDA.concat(['Pendente']).map(st =>
'<button type="button" class="' + (igual(atual, st) ? 'ativo' : '') + '" onclick="definirStatusAgenda(\'' + idEsc + '\', \'' + st + '\')"><span class="pt ' + st.toLowerCase() + '"></span>' + st + '</button>'
).join('') +
'<div class="st-sep"></div>' +
'<div class="st-acoes">' +
(['Cancelado', 'Desmarcou', 'Compareceu', 'Faltou'].some(x => igual(atual, x)) ? '' :
'<button type="button" class="ico" title="Copiar mensagem de confirmação" aria-label="Copiar mensagem de confirmação" onclick="fecharMenuStatus();copiarMensagem(\'age:' + idEsc + '\', \'Agenda\', \'' + idEsc + '\')">' + ICONE_ZAP + '</button>') +
'<button type="button" class="ico" title="Editar registro" aria-label="Editar registro" onclick="fecharMenuStatus();abrirModal(\'' + idEsc + '\')">✎</button>' +
'<button type="button" class="ico perigo" title="Excluir agendamento" aria-label="Excluir agendamento" onclick="fecharMenuStatus();excluirAgendamentoAgenda(\'' + idEsc + '\')">🗑</button>' +
'</div>';
document.body.appendChild(menu);
const alvo = ev && ev.currentTarget && ev.currentTarget.getBoundingClientRect ? ev.currentTarget.getBoundingClientRect() : { left: (ev && ev.clientX) || 100, bottom: (ev && ev.clientY) || 100, top: (ev && ev.clientY) || 100 };
const mw = menu.offsetWidth, mh = menu.offsetHeight;
let x = Math.min(alvo.left, window.innerWidth - mw - 8);
let y = alvo.bottom + 4;
if (y + mh > window.innerHeight - 8) y = Math.max(8, alvo.top - mh - 4);
menu.style.left = Math.max(8, x) + 'px';
menu.style.top = y + 'px';
}
document.addEventListener('click', (e) => {
if (!document.getElementById('stMenu')) return;
if (e.target.closest && e.target.closest('#stMenu')) return;
const menu = document.getElementById('stMenu');
const chip = e.target.closest && e.target.closest('.ag-pac');
const id = menu.dataset.id;
if (chip && chip !== chipMenuStatus) { fecharMenuStatus(); return; }
e.stopPropagation();
e.preventDefault();
if (chip && chip === chipMenuStatus) abrirPerfilPacienteDaAgenda(id); else fecharMenuStatus();
}, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharMenuStatus(); });
function telefoneDaAgenda(r) {
return obterTelefonePaciente(r['Paciente'] || '') || String(r['Telefone'] || '').trim();
}
function copiarContatoAgenda(id) {
const r = registroAgendaPorId(id);
const tel = r ? String(telefoneDaAgenda(r) || '').replace(/\D/g, '') : '';
if (!tel) return;
const ok = () => mostrarToast('Contato copiado: ' + tel);
const fb = () => {
const ta = document.createElement('textarea');
ta.value = tel; ta.style.position = 'fixed'; ta.style.opacity = '0';
document.body.appendChild(ta); ta.select();
let feito = false;
try { feito = document.execCommand('copy'); } catch (e) {}
document.body.removeChild(ta);
if (feito) ok(); else mostrarToast('Não consegui copiar');
};
if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(tel).then(ok, fb); else fb();
}
function excluirAgendamentoAgenda(id) {
const r = registroAgendaPorId(id);
if (!r || String(id).indexOf('tmp-') === 0) return;
perguntarSimNao('Excluir agendamento?', 'Excluir o agendamento de ' + primeiroNome(r['Paciente'] || '') + '? Não fica registro na Agenda.', () => {
dados['Agenda'] = (dados['Agenda'] || []).filter(x => String(x.ID) !== String(id));
renderizarTelaAtual();
chamarServidor('excluirRegistro', ['Agenda', id], (resp) => {
if (resp && resp.posop) aplicarPosOpLocal(resp.posop);
if (resp && resp.nota) {
const n = (dados['Notas'] || []).find(x => String(x.ID) === String(resp.nota.id));
if (n) Object.assign(n, resp.nota.campos);
}
renderizarTelaAtual();
atualizarDashboard();
mostrarToast('Agendamento excluído.');
}, () => { mostrarToast('Não consegui excluir. Recarregando…'); carregarDados(); });
}, null);
}
function definirStatusAgenda(id, status) {
fecharMenuStatus();
const r = registroAgendaPorId(id);
if (!r || igual(r['Status'], status)) return;
if (String(id).indexOf('tmp-') === 0) { mostrarToast('Aguarde um instante: este agendamento ainda está sendo salvo.'); return; }
salvarAlteracaoRapida('Agenda', r, { 'Status': status, 'Desmarcado em': (status === 'Desmarcou' || status === 'Cancelado') ? dataHojeISO() : '' });
}
function chipsStatusAgenda(r) {
const atual = String(r['Status'] || 'Pendente');
const idEsc = escaparAtributo(r.ID);
return '<div class="st-chips">' + STATUS_RAPIDOS_AGENDA.map(st =>
'<button type="button" class="st-chip' + (igual(atual, st) ? ' ativo' : '') + '" onclick="definirStatusAgenda(\'' + idEsc + '\', \'' + st + '\')">' + st + '</button>'
).join('') + '</div>';
}
function aplicarPosOpLocal(po) {
if (!po || !po.id) return false;
const lista = dados['Pós-operatório'] || [];
const i = lista.findIndex(x => String(x.ID) === String(po.id));
if (i < 0) return false;
if (po.acao === 'excluir') lista.splice(i, 1);
else Object.assign(lista[i], po.campos || {});
return true;
}
function coberturaLongos(lista, linhasExistentes) {
const cobertos = new Set(), inicio = {};
lista.forEach(r => {
if (!ehLongo(r)) return;
const s0 = slotDoAtendimento(r);
if (s0 < 0) return;
const n = blocosDuracao(duracaoMin(r['Duração']));
let span = 0;
for (let b = 0; b < n; b++) {
const x = s0 + b * 30;
if (linhasExistentes && linhasExistentes.indexOf(x) < 0) continue;
span++;
if (b > 0) cobertos.add(x);
}
inicio[s0] = Math.max(inicio[s0] || 1, span || 1);
});
return { cobertos, inicio };
}
function slotDoAtendimento(r) {
const m = minutosDe(r['Horário']);
return m < 0 ? -1 : Math.floor(m / 30) * 30;
}
function agendarNoHorario(iso, minutos) {
abrirModal(null, { 'Data do atendimento': iso, 'Horário': minutos >= 0 ? normalizarHora(rotuloMinutos(minutos)) : '' });
}
function nomeCurto(nome) {
const p = String(nome || '').trim().split(/\s+/);
return primeiroNome(p[0] || '') + (p[1] && p[1].length > 2 ? ' ' + primeiroNome(p[1]) : '');
}
function renderizarAgendaGrade() {
const el = document.getElementById('agendaGrade');
if (!agendaSemanaIni) agendaSemanaIni = inicioSemanaDomingoISO(dataHojeISO());
const hoje = dataHojeISO();
if (!Object.keys(dados).length) { el.innerHTML = '<div class="loading">Carregando a agenda...</div>'; return; }
const ativos = (dados['Agenda'] || []).filter(r => !ehDesmarcado(r));
const legenda = '<div class="ag-legenda">' + [['avisado', 'Avisado'], ['confirmado', 'Confirmado'], ['compareceu', 'Compareceu'], ['faltou', 'Faltou'], ['pendente', 'Pendente']].map(x => '<span><i class="' + x[0] + '"></i>' + x[1] + '</span>').join('') + '</div>';
if (agendaDiaSel) {
const iso = agendaDiaSel;
const dow = diaDaSemana(iso);
const doDia = ativos.filter(r => converterParaISO(r['Data do atendimento']) === iso);
const slots = slotsDoDiaSemana(dow);
doDia.forEach(r => { const sl = slotDoAtendimento(r); if (sl >= 0) slots.add(sl); });
const ordenados = Array.from(slots).sort((a, b) => a - b);
if (!ordenados.length) {
el.innerHTML = legenda + '<div class="empty">Sem expediente neste dia pela escala. <button type="button" class="bol-chip" onclick="agendarNoHorario(\'' + iso + '\', -1)">+ Agendar mesmo assim</button></div>';
return;
}
const escalaDia = slotsDoDiaSemana(dow);
const coberturaDia = coberturaLongos(doDia);
el.innerHTML = legenda + ordenados.map(m => {
if (coberturaDia.cobertos.has(m)) return '';
const itens = doDia.filter(r => slotDoAtendimento(r) === m).sort((a, b) => minutosDe(a['Horário']) - minutosDe(b['Horário']));
const fora = !escalaDia.has(m);
const temLongo = itens.some(ehLongo);
let conteudo;
if (itens.length) {
conteudo = itens.map(r => {
const st = String(r['Status'] || 'Pendente');
const classe = st.toLowerCase();
return '<div class="ag-item' + classeProcedimento(r) + '" data-ag-id="' + escaparAtributo(r.ID) + '"><div><div class="nome"><span class="gc-pac-link" data-gc-pac="' + escaparAtributo(String(r['Paciente'] || '').trim().toUpperCase()) + '" title="Ver perfil do paciente">' + escaparHTML(String(r['Paciente'] || '')) + '</span> <span class="status ' + escaparAtributo(classe) + '">' + escaparHTML(st) + '</span></div>' +
'<div class="sub">' + escaparHTML(horaAmigavel(r['Horário']) + (ehLongo(r) ? ' às ' + horaAmigavel(rotuloMinutos(minutosDe(r['Horário']) + blocosDuracao(duracaoMin(r['Duração'])) * 30)) + ' (' + rotuloDuracaoAg(r) + ', horário inteiro)' : '') + (r['Procedimento'] ? ' • ' + formatarProcedimento(r['Procedimento']) : '')) + '</div>' + chipsStatusAgenda(r) + '</div>' +
'<div class="actions">' + gerarBotoesRapidos(r) +
'<button class="icon-btn" title="Preencher / Editar" onclick="abrirModal(' + "'" + escaparAtributo(r.ID) + "'" + ')">✎</button>' +
'<button class="icon-btn delete" title="Excluir registro salvo" onclick="confirmarExclusao(' + "'" + escaparAtributo(r.ID) + "'" + ')">🗑</button></div></div>';
}).join('');
if (!temLongo) conteudo += '<div class="ag-livre"><button type="button" class="bol-chip" onclick="agendarNoHorario(' + "'" + iso + "', " + m + ')">' + (itens.length === 1 ? '+ Cabe mais 1 paciente (15 min para cada)' : '+ Agendar neste horário') + '</button></div>';
} else {
conteudo = '<div class="ag-livre">Livre <button type="button" class="bol-chip" onclick="agendarNoHorario(' + "'" + iso + "', " + m + ')">+ Agendar</button></div>';
}
return '<div class="ag-slot' + (fora ? ' fora' : '') + '" data-ag-iso="' + iso + '" data-ag-min="' + m + '"><div class="h">' + rotuloMinutos(m) + (fora ? '<div class="ag-fora">fora do expediente</div>' : '') + '</div><div class="c">' + conteudo + '</div></div>';
}).join('');
return;
}
const dias = [];
for (let i = 0; i < 7; i++) dias.push(adicionarDiasISO(agendaSemanaIni, i));
const doPeriodo = ativos.filter(r => { const d = converterParaISO(r['Data do atendimento']); return d >= dias[0] && d <= dias[6]; });
const todos = new Set();
dias.forEach((iso, i) => slotsDoDiaSemana(i).forEach(m => todos.add(m)));
doPeriodo.forEach(r => { const sl = slotDoAtendimento(r); if (sl >= 0) todos.add(sl); });
const linhas = Array.from(todos).sort((a, b) => a - b);
if (!linhas.length) { el.innerHTML = legenda + '<div class="empty">Nenhum horário na escala. Use "⚙ Escala" para configurar.</div>'; return; }
let h = legenda + '<div class="table-wrap"><table class="ag-grade"><thead><tr><th style="width:54px"></th>' +
dias.map((iso, i) => '<th class="' + (iso === hoje ? 'hoje' : '') + '">' + DIAS_CURTOS[i] + ' ' + formatarData(iso).slice(0, 5) + '</th>').join('') + '</tr></thead><tbody>';
const coberturaSemana = {};
dias.forEach(iso => { coberturaSemana[iso] = coberturaLongos(doPeriodo.filter(r => converterParaISO(r['Data do atendimento']) === iso), linhas); });
linhas.forEach(m => {
const faixa = rotuloMinutos(m) + ' às ' + rotuloMinutos(m + 30);
h += '<tr' + (m % 60 === 0 ? ' class="hcheia"' : '') + '><td class="hora">' + rotuloMinutos(m) + '</td>';
dias.forEach((iso, i) => {
const itens = doPeriodo.filter(r => converterParaISO(r['Data do atendimento']) === iso && slotDoAtendimento(r) === m);
const naEscala = slotsDoDiaSemana(i).has(m);
const cls = 'ag-cel' + (iso === hoje ? ' hoje' : '') + (naEscala ? '' : ' fechado');
const alvoCel = ' data-ag-iso="' + iso + '" data-ag-min="' + m + '"';
if (coberturaSemana[iso].cobertos.has(m)) return;
const longos = itens.filter(r => duracaoMin(r['Duração']) > 30); // ortodontia de 30 min usa o cartão normal (só a cor muda)
if (longos.length) {
const span = coberturaSemana[iso].inicio[m] || 1;
const r = longos[0];
const fimMin = m + blocosDuracao(duracaoMin(r['Duração'])) * 30;
const classe = String(r['Status'] || 'Pendente').toLowerCase();
const tip = String(r['Paciente'] || '') + (r['Procedimento'] ? ' — ' + formatarProcedimento(r['Procedimento']) : '') + ' (' + (r['Status'] || 'Pendente') + ')\n' + rotuloMinutos(minutosDe(r['Horário']) < 0 ? m : minutosDe(r['Horário'])) + ' às ' + rotuloMinutos(fimMin) + ' • ' + rotuloDuracaoAg(r) + ' (horário inteiro deste paciente)';
h += '<td class="' + cls + '" rowspan="' + span + '"' + alvoCel + '><div class="ag-cel-in longo"><span class="ag-pac longo ' + escaparAtributo(classe) + classeProcedimento(r) + '" data-ag-id="' + escaparAtributo(r.ID) + '" title="' + escaparAtributo(tip) + '" onclick="abrirMenuStatusAgenda(event, ' + "'" + escaparAtributo(r.ID) + "'" + ')"><span>' + escaparHTML(nomeCurto(r['Paciente'])) + '</span><span class="dur">' + escaparHTML(rotuloDuracaoAg(r)) + '</span></span></div></td>';
} else if (itens.length) {
const cabeMais = itens.length === 1 && !ehOrtoExclusivo(itens[0]);
const aviso = itens.length > 1 ? ' • ' + itens.length + ' pacientes neste horário: cerca de ' + Math.floor(30 / itens.length) + ' min para cada' : (cabeMais ? ' • 30 min (ainda cabe mais 1 paciente: 15 min para cada)' : ' • 30 min de atendimento');
const vaga = cabeMais ? '<span class="ag-vaga" title="' + faixa + ' — cabe mais 1 paciente (15 min para cada)" onclick="agendarNoHorario(' + "'" + iso + "', " + m + ')">+</span>' : '';
h += '<td class="' + cls + '"' + alvoCel + '><div class="ag-cel-in' + (itens.length > 2 ? ' mult' : '') + '">' + itens.map(r => {
const classe = String(r['Status'] || 'Pendente').toLowerCase();
return '<span class="ag-pac ' + escaparAtributo(classe) + classeProcedimento(r) + (cabeMais ? ' sozinho' : '') + '" data-ag-id="' + escaparAtributo(r.ID) + '" title="' + escaparAtributo(String(r['Paciente'] || '') + (r['Procedimento'] ? ' — ' + formatarProcedimento(r['Procedimento']) : '') + ' (' + (r['Status'] || 'Pendente') + ')\n' + faixa + aviso) + '" onclick="abrirMenuStatusAgenda(event, ' + "'" + escaparAtributo(r.ID) + "'" + ')">' + escaparHTML(nomeCurto(r['Paciente'])) + '</span>';
}).join('') + vaga + '</div></td>';
} else if (naEscala) {
h += '<td class="' + cls + ' livre"' + alvoCel + ' aria-label="Agendar ' + faixa + '" onclick="agendarNoHorario(' + "'" + iso + "', " + m + ')">' + pilulaHorario(m) + '</td>';
} else {
h += '<td class="' + cls + ' livre"' + alvoCel + ' aria-label="Agendar ' + faixa + ' (fora do expediente)" onclick="agendarNoHorario(' + "'" + iso + "', " + m + ')">' + pilulaHorario(m) + '</td>';
}
});
h += '</tr>';
});
el.innerHTML = h + '</tbody></table></div>';
}
