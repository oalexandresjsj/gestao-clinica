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

/* ----- Tela "Revisar leads": tira de Pacientes quem só fez avaliação e cria o lead ----- */
let gcRevLeads = [], gcRevSel = new Set();
function gcCandidatosLead() {
const porPessoa = {};
(dados['Agenda'] || []).forEach(r => {
const k = gcChaveNome(r['Paciente']);
if (!k || !gcAgendaEhAvaliacao(r)) return;
const p = porPessoa[k] = porPessoa[k] || { k, nome: String(r['Paciente']).trim().toUpperCase(), tel: '', data: '', texto: '' };
const d = converterParaISO(r['Data do atendimento']) || '';
if (!p.tel && r['Telefone']) p.tel = String(r['Telefone']).trim();
if (d >= p.data) { p.data = d; p.texto = [r['Procedimento'], r['Observações']].filter(Boolean).join(' · '); }
});
const pacPorChave = {}, comLead = new Set((dados['Orçamentos'] || []).map(x => gcChaveNome(x['Paciente'])));
(dados['Pacientes'] || []).forEach(x => { const k = gcChaveNome(x['Paciente']); if (k) (pacPorChave[k] = pacPorChave[k] || []).push(x); });
return Object.values(porPessoa).map(p => {
const pcs = pacPorChave[p.k] || [];
p.pacIds = pcs.map(x => x.ID);
p.temLead = comLead.has(p.k);
if (!p.tel) { const pc = pcs.find(x => x['Telefone']); if (pc) p.tel = String(pc['Telefone']).trim(); }
return p;
}).filter(p => !gcTemTratamento(p.nome) && (p.pacIds.length || !p.temLead))
.sort((a, b) => b.data.localeCompare(a.data));
}
function gcRevisarLeads() {
gcRevLeads = gcCandidatosLead();
gcRevSel = new Set(gcRevLeads.map(p => p.k));
if (!gcRevLeads.length) { mostrarToast('Ninguém que só fez avaliação está em Pacientes. Tudo certo!'); return; }
const lista = '<div style="max-height:50vh;overflow:auto;margin:10px 0;border:1px solid var(--border);border-radius:10px">' + gcRevLeads.map((p, i) =>
'<label style="display:flex;gap:10px;align-items:flex-start;padding:9px 12px;border-bottom:1px solid var(--border);cursor:pointer;text-align:left">' +
'<input type="checkbox" checked style="margin-top:3px" onchange="gcRevMarcar(' + i + ', this.checked)">' +
'<span style="flex:1;min-width:0"><b>' + escaparHTML(p.nome) + '</b><br><small style="color:var(--muted)">' +
escaparHTML((p.data ? formatarData(p.data) : 'sem data') + (p.texto ? ' · ' + p.texto : '')) + '<br>' +
(p.pacIds.length ? 'Sai de Pacientes' : 'Não está em Pacientes') + ' · ' + (p.temLead ? 'já está em Orçamento em aberto' : 'vai para Orçamento em aberto') + '</small></span></label>'
).join('') + '</div>';
abrirDialogo('Revisar avaliações', gcRevLeads.length + ' pessoa(s) só fizeram avaliação e não têm tratamento, boleto, cirurgia ou laboratório. Desmarque quem já é paciente. Ao confirmar, cada pessoa marcada vai para Orçamento em aberto e sai de Pacientes (isso não pode ser desfeito).', lista, [
{ rotulo: 'Cancelar' },
{ rotulo: 'Confirmar', primario: true, acao: () => gcAplicarRevisaoLeads() }
]);
}
function gcRevMarcar(i, marcado) { const p = gcRevLeads[i]; if (!p) return; if (marcado) gcRevSel.add(p.k); else gcRevSel.delete(p.k); }
async function gcAplicarRevisaoLeads() {
const escolhidos = gcRevLeads.filter(p => gcRevSel.has(p.k));
if (!escolhidos.length) { mostrarToast('Nenhuma pessoa marcada.'); return; }
mostrarToast('Movendo ' + escolhidos.length + ' pessoa(s) para Orçamento em aberto...');
let leads = 0, removidos = 0, erros = 0;
for (const p of escolhidos) {
try {
/* primeiro cria o lead; só tira de Pacientes se o lead existir */
if (!p.temLead) {
await gcChamar('adicionarVariosRegistros', ['Orçamentos', [{ 'Paciente': p.nome, 'Telefone': p.tel, 'Data da avaliação': p.data, 'Observações': 'Lead criado pela revisão (avaliação).' }]]);
leads++;
}
for (const id of p.pacIds) { await gcChamar('excluirRegistro', ['Pacientes', id]); removidos++; }
} catch (e) { console.error(e); erros++; }
}
mostrarToast(leads + ' orçamento(s) em aberto criado(s) • ' + removidos + ' removido(s) de Pacientes' + (erros ? ' • ' + erros + ' erro(s)' : '') + '.');
carregarDados();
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
