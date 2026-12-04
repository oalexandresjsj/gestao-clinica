function alternarMic() {
abrirPaginaMic(URL_PAGINA_MIC);
}
function abrirPaginaMic(url) {
const alvo = url;
const LJ = 420, AJ = 440;
const esq = Math.max(0, Math.round((window.screenX || 0) + ((window.outerWidth || screen.availWidth) - LJ) / 2));
const topo = Math.max(0, Math.round((window.screenY || 0) + ((window.outerHeight || screen.availHeight) - AJ) / 2));
const w = window.open(alvo, 'micnota', 'popup=yes,width=' + LJ + ',height=' + AJ + ',left=' + esq + ',top=' + topo);
if (!w) { mostrarToast('O navegador bloqueou a janela. Permita pop-ups para este site e tente de novo.'); return; }
janelaMic = w;
micAplicouResultado = false;
const vigia = setInterval(() => {
if (w.closed) {
clearInterval(vigia);
if (!micAplicouResultado) carregarDados();
}
}, 800);
}
let janelaMic = null;
let micAplicouResultado = false;
window.addEventListener('message', (e) => {
try {
if (!janelaMic || e.source !== janelaMic) return;
if (e.origin !== new URL(URL_PAGINA_MIC).origin) return;
const d = e.data;
if (!d || d.tipo !== 'notaMic') return;
const lista = Array.isArray(d.resultados) ? d.resultados : (d.resultado ? [d.resultado] : []);
if (!lista.length) return;
const linhas = [];
let todosOk = true;
lista.forEach(r => {
if (!r || !r.registro) return;
if (r.registro.ID) {
if (!Array.isArray(dados['Notas'])) dados['Notas'] = [];
if (!dados['Notas'].some(n => String(n.ID) === String(r.registro.ID))) dados['Notas'].push(r.registro);
}
if (r.agenda && r.agenda.ID) {
if (!Array.isArray(dados['Agenda'])) dados['Agenda'] = [];
if (!dados['Agenda'].some(a => String(a.ID) === String(r.agenda.ID))) dados['Agenda'].push(r.agenda);
}
aplicarPosOpLocal(r.posop);
aplicarAgendaAtualizada(r.agendaAtualizada);
const ag = String(r.agendamento || r.registro['Agendamento'] || '');
const msg = String(r.mensagem || r.registro['Aviso'] || '');
const ok = ['Agendado', 'Desmarcado', 'Remarcado'].indexOf(ag) >= 0;
if (!ok) todosOk = false;
if (msg) linhas.push(ok ? msg.split(/\.\s/)[0].replace(/\.$/, '') : msg);
});
micAplicouResultado = true;
renderizarTelaAtual();
if (linhas.length) mostrarToast(linhas.join('\n'), { tipo: todosOk ? 'ok' : 'aviso', ms: todosOk ? 6000 + 1500 * (linhas.length - 1) : 9000 });
} catch (err) { /* se algo falhar, o recarregamento normal ao fechar a janela cobre */ }
});
function resumoChecklistDia(ref) {
const dow = diaDaSemana(ref);
const feitos = new Set((checklist && checklist[ref]) || []);
const blocos = [];
const [y, m] = ref.split('-').map(Number);
if (ref === diaFechamentoMesISO(y, m - 1)) FECHAMENTO_MES.forEach(b => blocos.push(b));
if (dow >= 1 && dow <= 5) blocos.push(BLOCO_TODO_DIA);
((CARTILHA[dow] || {}).turnos || []).forEach(t => blocos.push(t));
if (dow >= 1 && dow <= 5) blocos.push(BLOCO_LEADS_DIA);
const faltou = [];
blocos.forEach(b => {
if (b.semCheck) return;
b.itens.map(it => typeof it === 'string' ? { t: it } : it).forEach((it, i) => { if (!feitos.has(b.chave + '-' + i)) faltou.push(it.t); });
});
return faltou;
}
function dadosRelatorio(ref) {
const amanha = adicionarDiasISO(ref, 1);
const ag = (dados['Agenda'] || []);
const doDia = (iso) => ag.filter(a => converterParaISO(a['Data do atendimento']) === iso);
const amanhaAtivos = doDia(amanha).filter(a => !ehDesmarcado(a));
const amanhaConf = amanhaAtivos.filter(a => igual(a['Status'], 'Confirmado')).length;
const faltas = ag.filter(a => (igual(a['Status'], 'Faltou') && converterParaISO(a['Data do atendimento']) === ref) ||
(ehDesmarcado(a) && (a['Desmarcado em'] ? converterParaISO(a['Desmarcado em']) === ref : converterParaISO(a['Data do atendimento']) === ref)));
const linhasFaltas = faltas.map(a => {
const dAt = converterParaISO(a['Data do atendimento']);
const futuro = ag.filter(b => b !== a && converterParaISO(b['Data do atendimento']) > ref && !['Cancelado', 'Desmarcou', 'Faltou'].some(s => igual(b['Status'], s)) && tokensDoNome(b['Paciente']).join(' ') === tokensDoNome(a['Paciente']).join(' '))
.sort((x, y) => converterParaISO(x['Data do atendimento']).localeCompare(converterParaISO(y['Data do atendimento'])))[0];
const oque = igual(a['Status'], 'Faltou') ? 'faltou' : (igual(a['Status'], 'Cancelado') ? 'cancelou' : 'desmarcou') + (dAt && dAt !== ref ? ' o atendimento de ' + formatarData(dAt).slice(0, 5) : '');
return nomeCurto(a['Paciente']) + ' (' + oque + (futuro ? ', remarcado para ' + formatarData(converterParaISO(futuro['Data do atendimento'])).slice(0, 5) : ', sem remarcação') + ')';
});
const orc = (dados['Orçamentos'] || []).filter(o => converterParaISO(o['Último contato']) === ref && !igual(o['Resultado'], 'Fechou'));
const po = dados['Pós-operatório'] || [];
let poFeitos = 0;
po.forEach(p => {
if (converterParaISO(p['Data do 1º contato']) === ref && igual(p['Status do 1º contato'], 'Realizado')) poFeitos++;
if (converterParaISO(p['Data do 2º contato']) === ref && igual(p['Status do 2º contato'], 'Realizado')) poFeitos++;
});
const bol = dados['Boletos'] || [];
const cobrados = bol.filter(b => converterParaISO(b['Último contato']) === ref).length;
const recebidos = bol.filter(b => converterParaISO(b['Data do pagamento']) === ref);
const ind = (dados['Indicações'] || []).filter(i => converterParaISO(i['Data do contato']) === ref);
const indAg = ind.filter(i => i['Indicado'] && ag.some(a => tokensDoNome(a['Paciente']).join(' ') === tokensDoNome(i['Indicado']).join(' ') && !igual(a['Status'], 'Cancelado'))).length;
const faltouCheck = resumoChecklistDia(ref);
return {
confirmados: amanhaConf + ' de ' + amanhaAtivos.length,
faltas: linhasFaltas.length ? linhasFaltas.join('; ') : 'nenhuma',
orc: orc.length + ' contatados / R$ 0,00 recuperados',
pos: poFeitos + ' feitos',
boletos: cobrados + ' cobrados / ' + formatarMoeda(somarValores(recebidos, 'Valor')) + ' recebidos (' + recebidos.length + ')',
indic: ind.length + ' pedidas / ' + indAg + ' agendaram',
checklist: faltouCheck.length ? 'incompleto (faltou: ' + faltouCheck.map(t => { const p = String(t).split(/\s+/); return p.slice(0, 6).join(' ') + (p.length > 6 ? '…' : ''); }).join('; ') + ')' : 'completo'
};
}
const LINHAS_RELATORIO = [
{ k: 'confirmados', rot: 'Pacientes de amanhã confirmados', auto: true },
{ k: 'faltas', rot: 'Faltas/desmarcações de hoje e remarcadas', auto: true, area: true },
{ k: 'orc', rot: 'Orçamentos em aberto contatados / recuperados (R$)', auto: 'parcial' },
{ k: 'pos', rot: 'Pós-operatórios feitos (algum alerta?)', auto: 'parcial' },
{ k: 'boletos', rot: 'Boletos cobrados / recebidos (R$)', auto: true },
{ k: 'stories', rot: 'Stories postados' },
{ k: 'indic', rot: 'Indicações pedidas / indicados que agendaram', auto: 'parcial' },
{ k: 'google', rot: 'Avaliações novas no Google' },
{ k: 'duvida', rot: 'Dúvida ou problema', area: true },
{ k: 'checklist', rot: 'Checklist do dia: completo / incompleto (o que faltou)', auto: true, area: true }
];
let relData = '';
let relValores = {};
function chaveRelatorio(iso) { return 'relatorio:' + iso; }
function abrirRelatorioDiario(iso) {
relData = iso || dataHojeISO();
montarRelatorio();
}
function montarRelatorio() {
fecharRelatorio();
const auto = dadosRelatorio(relData);
let salvos = {};
try { salvos = JSON.parse(lerPreferencia(chaveRelatorio(relData)) || '{}') || {}; } catch (e) { salvos = {}; }
relValores = {};
LINHAS_RELATORIO.forEach(l => { relValores[l.k] = salvos[l.k] !== undefined ? salvos[l.k] : (auto[l.k] || ''); });
const ov = document.createElement('div');
ov.className = 'rel-ov';
ov.id = 'relOverlay';
ov.innerHTML = '<div class="rel-cx"><div class="rel-top"><h2>Relatório diário</h2><input type="date" id="relData" value="' + escaparAtributo(relData) + '" onchange="relData=this.value||dataHojeISO();montarRelatorio()" style="font:inherit;font-size:13px;padding:5px 8px;border:1px solid var(--border);border-radius:8px"></div>' +
'<div class="rel-corpo">' + LINHAS_RELATORIO.map(l => {
const dica = l.auto === true ? '<span class="auto">preenchido automaticamente</span>' : (l.auto === 'parcial' ? '<span class="auto">automático; complete o que faltar</span>' : '');
const campo = l.area ? '<textarea rows="2" oninput="relEditar(\'' + l.k + '\', this.value)">' + escaparHTML(relValores[l.k]) + '</textarea>'
: '<input type="text" value="' + escaparAtributo(relValores[l.k]) + '" oninput="relEditar(\'' + l.k + '\', this.value)">';
return '<div class="rel-lin"><label>' + escaparHTML(l.rot) + dica + '</label>' + campo + '</div>';
}).join('') + '</div>' +
'<pre class="rel-pre" id="relPre"></pre>' +
'<div class="rel-base"><button type="button" class="btn btn-secondary" onclick="fecharRelatorio()">Fechar</button><button type="button" class="btn btn-secondary" onclick="exportarRelatorioPDF()">Exportar PDF</button><button type="button" class="btn btn-primary" onclick="copiarRelatorio()">Copiar relatório</button></div></div>';
document.body.appendChild(ov);
atualizarPreviaRelatorio();
}
function textoRelatorio() {
const dd = formatarData(relData).slice(0, 5);
return 'RELATÓRIO DIÁRIO CRC/RECEPÇÃO – ' + dd + '\n' + LINHAS_RELATORIO.map(l => l.rot + ': ' + String(relValores[l.k] || '').trim()).join('\n');
}
function atualizarPreviaRelatorio() {
const p = document.getElementById('relPre');
if (p) p.textContent = textoRelatorio();
}
function relEditar(k, v) {
relValores[k] = v;
atualizarPreviaRelatorio();
salvarPreferencia(chaveRelatorio(relData), JSON.stringify(relValores));
}
function fecharRelatorio() {
const o = document.getElementById('relOverlay');
if (o) o.remove();
}
function exportarRelatorioPDF() {
const esc = escaparHTML;
const faltou = resumoChecklistDia(relData);
const duvida = String(relValores.duvida || '').trim();
const linhas = LINHAS_RELATORIO.filter(l => l.k !== 'duvida').map(l => {
let v = String(relValores[l.k] || '').trim();
if (l.k === 'checklist' && faltou.length && /^incompleto/i.test(v)) v = 'Incompleto (veja as pendências abaixo)';
return '<tr><th>' + esc(l.rot) + '</th><td>' + (v ? esc(v) : '—') + '</td></tr>';
}).join('');
const temPend = faltou.length || duvida;
const pend = '<div class="rf-pend' + (temPend ? '' : ' ok') + '"><h2>' + (temPend ? 'Pendências' : 'Sem pendências ✓') + '</h2>' +
(faltou.length ? '<h3>Checklist: o que faltou</h3><ul>' + faltou.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>' : '') +
(duvida ? '<h3>Dúvida ou problema</h3><p>' + esc(duvida) + '</p>' : '') + '</div>';
const f = document.createElement('div');
f.id = 'relFolha';
f.innerHTML = '<div class="rf-cab"><div class="rf-marca">G</div><div><h1>Relatório diário CRC/Recepção</h1><p class="rf-data">' + esc(nomeDiaSemana(relData) + ', ' + formatarData(relData)) + '</p></div></div>' +
'<table><tbody>' + linhas + '</tbody></table>' + pend +
'<div class="rf-rod">Alexandre, equipe do Dr. Ítalo Neves</div>';
document.body.appendChild(f);
document.body.classList.add('imp-rel');
const limpar = () => { document.body.classList.remove('imp-rel'); f.remove(); window.removeEventListener('afterprint', limpar); };
window.addEventListener('afterprint', limpar);
window.print();
}
function copiarRelatorio() {
const texto = textoRelatorio();
const ok = () => mostrarToast('Relatório copiado! É só colar.');
const fb = () => {
const ta = document.createElement('textarea');
ta.value = texto; ta.style.position = 'fixed'; ta.style.opacity = '0';
document.body.appendChild(ta); ta.select();
let feito = false;
try { feito = document.execCommand('copy'); } catch (e) {}
document.body.removeChild(ta);
if (feito) ok(); else mostrarToast('Não consegui copiar');
};
if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).then(ok, fb); else fb();
}
