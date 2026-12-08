function interpretarNota(texto, baseISO) {
const orig = String(texto || '').replace(/\s+/g, ' ').trim();
const t = semAcento(orig.toLowerCase());
const hoje = baseISO || dataHojeISO();
const dow = diaDaSemana(hoje);
const cortes = [];
const reservados = [];
let data = '', hora = '';
(() => {
const NUMD = '(\\d{1,2}|um|uma|dois|duas|tres|quatro)';
const res = [
new RegExp('\\b(?:por|durante|com duracao de|duracao de|duracao)\\s+' + NUMD + '\\s*(?:horas?|hs|h)(?:\\s*(?:e\\s*)?(?:\\d{2}|meia))?(?![\\da-z])', 'g'),
new RegExp('\\b' + NUMD + '\\s*(?:horas?|hs|h)(?:\\s*(?:e\\s*)?(?:\\d{2}|meia))?\\s+de\\s+duracao\\b', 'g'),
/\b(?:por|durante|duracao de|duracao)\s+\d{2,3}\s*min(?:utos?)?\b/g,
/\b(?:por|durante)\s+meia\s+hora\b/g
];
res.forEach(re => { let m; while ((m = re.exec(t))) reservados.push([m.index, m.index + m[0].length]); });
})();
const livre = (i, f) => !cortes.some(c => i < c[1] && f > c[0]) && !reservados.some(c => i < c[1] && f > c[0]);
const achar = (re, fn) => {
const g = new RegExp(re.source, 'g');
let m;
while ((m = g.exec(t))) {
if (!livre(m.index, m.index + m[0].length)) continue;
const r = fn(m);
if (r) { cortes.push([m.index, m.index + m[0].length]); return r; }
}
return '';
};
const NUM = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7 };
const MES = { janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
const SEM = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };
const PRE = '(?:(?:para|pra|no|na|em|ate|ate o|ate a)\\s+)?';
const valida = (a, m, d) => { const x = new Date(a, m - 1, d); return x.getMonth() === m - 1 && x.getDate() === d; };
const anoHoje = Number(hoje.slice(0, 4));
const mesHoje = Number(hoje.slice(5, 7));
const diaHoje = Number(hoje.slice(8, 10));
const dataFns = [
() => achar(new RegExp('\\b' + PRE + 'depois de amanha\\b'), () => adicionarDiasISO(hoje, 2)),
() => achar(new RegExp('\\b' + PRE + 'amanha\\b'), () => adicionarDiasISO(hoje, 1)),
() => achar(new RegExp('\\b' + PRE + 'hoje\\b'), () => hoje),
() => achar(new RegExp('\\b' + PRE + '(?:semana que vem|proxima semana)\\b'), () => adicionarDiasISO(hoje, ((8 - dow) % 7) || 7)),
() => achar(/\b(?:daqui a|em)\s+(\d{1,2}|um|uma|dois|duas|tres|quatro|cinco|seis|sete)\s+(dias?|semanas?)\b/, m => {
const n = NUM[m[1]] || Number(m[1]);
return n ? adicionarDiasISO(hoje, m[2].startsWith('semana') ? n * 7 : n) : '';
}),
() => achar(new RegExp('\\b' + PRE + '(?:dia\\s+)?(\\d{1,2})/(\\d{1,2})(?:/(\\d{2,4}))?(?![\\d/])'), m => {
const d = Number(m[1]), mes = Number(m[2]);
let a = m[3] ? Number(m[3]) : anoHoje;
if (a < 100) a += 2000;
if (!valida(a, mes, d)) return '';
let iso = montarISOvalido(a, mes, d);
if (!m[3] && iso < hoje) iso = montarISOvalido(a + 1, mes, d);
return iso;
}),
() => achar(new RegExp('\\b' + PRE + '(?:dia\\s+)?(\\d{1,2})\\s+de\\s+(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?:\\s+de\\s+(\\d{4}))?\\b'), m => {
const d = Number(m[1]), mes = MES[m[2]];
const a = m[3] ? Number(m[3]) : anoHoje;
if (!valida(a, mes, d)) return '';
let iso = montarISOvalido(a, mes, d);
if (!m[3] && iso < hoje) iso = montarISOvalido(a + 1, mes, d);
return iso;
}),
() => achar(new RegExp('\\b' + PRE + '(?:nesta|neste|esta|este)?\\s*(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:-feira| feira)?(?:\\s+(?:que vem|proxima|proximo))?\\b'), m => adicionarDiasISO(hoje, ((SEM[m[1]] - dow + 7) % 7) || 7)),
() => achar(new RegExp('\\b' + PRE + 'dia\\s+(\\d{1,2})\\b(?!\\s*(?:/|:|h\\b))'), m => {
const d = Number(m[1]);
if (d < 1 || d > 31) return '';
let a = anoHoje, mes = mesHoje;
if (d < diaHoje) { mes++; if (mes > 12) { mes = 1; a++; } }
return valida(a, mes, d) ? montarISOvalido(a, mes, d) : '';
})
];
for (const fn of dataFns) { data = fn(); if (data) break; }
const montarHora = (h, mm) => (h >= 0 && h <= 23 && mm >= 0 && mm <= 59) ? String(h).padStart(2, '0') + 'h' + String(mm).padStart(2, '0') : '';
const minutosDe = v => v === 'meia' || v === 'meio' ? 30 : (v ? Number(v) : 0);
const ajustaPeriodo = (h, fim) => {
const r = /^\s*(?:da|de|a)\s+(manha|tarde|noite)\b/.exec(t.slice(fim));
if (!r) return { h, fim };
if (h < 12 && r[1] !== 'manha') h += 12;
return { h, fim: fim + r[0].length };
};
const horaFns = [
[/\b(?:(?:as|ao)\s+)?(\d{1,2})\s*(?::|hs|h)\s*(\d{2})?(?![a-z0-9])/, m => [Number(m[1]), m[2] ? Number(m[2]) : 0]],
[/\bas\s+(\d{1,2})(?:\s+horas?)?(?:\s+e\s+(\d{2}|meia|meio))?(?![\d:/])\b/, m => [Number(m[1]), minutosDe(m[2])]],
[/\b(\d{1,2})\s+horas?(?:\s+e\s+(\d{2}|meia|meio))?\b/, m => [Number(m[1]), minutosDe(m[2])]],
[/\bmeio[- ]dia(?:\s+e\s+(meia|meio))?\b/, m => [12, minutosDe(m[1])]]
];
for (const [re, fn] of horaFns) {
const g = new RegExp(re.source, 'g');
let m, ok = false;
while ((m = g.exec(t))) {
const ini = m.index, fim0 = m.index + m[0].length;
if (!livre(ini, fim0)) continue;
let [h, mm] = fn(m);
let fim = fim0;
if (!/meio[- ]dia/.test(m[0])) { const aj = ajustaPeriodo(h, fim0); h = aj.h; fim = aj.fim; }
const valor = montarHora(h, mm);
if (!valor) continue;
hora = valor; cortes.push([ini, fim]); ok = true; break;
}
if (ok) break;
}
let limpo = orig;
cortes.sort((a, b) => b[0] - a[0]).forEach(c => { limpo = limpo.slice(0, c[0]) + ' ' + limpo.slice(c[1]); });
let anterior;
do {
anterior = limpo;
limpo = limpo.replace(/^[\s,.;:\-–]*(?:alexandre|anota(?:\s+a[ií])?|anote(?:\s+a[ií])?|ei|olha)(?=[\s,.;:\-–]|$)[\s,.;:\-–]*/i, '');
} while (limpo !== anterior);
do {
anterior = limpo;
limpo = limpo.replace(/[\s,.;:\-–]*\b(?:para|pra|no|na|em|as|às|ao|dia|de|da|do|ate|até|que)\s*$/i, '');
} while (limpo !== anterior);
limpo = limpo.replace(/\s+([,.;])/g, '$1').replace(/\s+/g, ' ').replace(/^[\s,.;:\-–]+|[\s,.;:\-–]+$/g, '');
if (limpo) limpo = limpo.charAt(0).toUpperCase() + limpo.slice(1);
return { texto: limpo, data, hora };
}
const ESTADOS_NOTA_PENDENTE = ['Confirmar paciente novo', 'Sem vaga', 'Revisar'];
function notasDoDia(ref) {
const hoje = dataHojeISO();
return (dados['Notas'] || []).filter(r => {
if (igual(r['Status'], 'Feita')) return false;
const d = converterParaISO(r['Data']);
if (ESTADOS_NOTA_PENDENTE.includes(String(r['Agendamento'] || '')) && ref === hoje) return true;
if (!d) return false;
return ref === hoje ? d <= ref : d === ref;
}).sort((a, b) => (converterParaISO(a['Data']) + normalizarHora(a['Horário'])).localeCompare(converterParaISO(b['Data']) + normalizarHora(b['Horário'])));
}
function rotuloDataNota(r, ref) {
const d = converterParaISO(r['Data']);
if (!d) return '';
const dif = diasEntre(ref || dataHojeISO(), d);
const hora = horaAmigavel(r['Horário']);
let base = dif === 0 ? 'Hoje' : (dif === 1 ? 'Amanhã' : (dif === -1 ? 'Ontem' : nomeDiaSemana(d).slice(0, 3) + ', ' + formatarData(d).slice(0, 5)));
if (dif > 1 && dif < 7) base = nomeDiaSemana(d).split('-')[0] + ', ' + formatarData(d).slice(0, 5);
return base + (hora ? ' • ' + hora : '');
}
function tarefaNota(r, ref) {
const st = String(r['Agendamento'] || '');
if (ESTADOS_NOTA_PENDENTE.includes(st)) {
const confirmar = st === 'Confirmar paciente novo';
return {
urgente: st === 'Sem vaga', aba: 'Notas', id: r.ID,
acao: confirmar ? 'confirmarNovoNota' : '', titleAcao: 'Sim, é paciente novo: cadastrar e agendar',
acao2: confirmar ? '' : 'tentarAgendarNota', icone2: '↻', titleAcao2: 'Tentar agendar de novo',
tag: confirmar ? 'Confirmar' : (st === 'Sem vaga' ? 'Sem vaga' : 'Revisar'), tagClass: st === 'Sem vaga' ? 'atraso' : 'lembrete',
titulo: String(r['Nota'] || ''),
descricao: String(r['Aviso'] || '')
};
}
const d = converterParaISO(r['Data']);
const atrasada = d && d < ref;
return {
urgente: atrasada, aba: 'Notas', id: r.ID,
acao: 'concluirNota', titleAcao: 'Marcar como feita',
tag: atrasada ? 'Atrasada' : 'Nota', tagClass: atrasada ? 'atraso' : 'lembrete',
titulo: String(r['Nota'] || ''),
descricao: rotuloDataNota(r, ref)
};
}
function htmlAgendamentoNota(r, id) {
const st = String(r['Agendamento'] || '');
if (!st) return '';
const aviso = escaparHTML(r['Aviso'] || '');
const btn = (rot, fn, forte) => '<button type="button" class="keep-link' + (forte ? ' forte' : '') + '" onclick="event.stopPropagation(); ' + fn + '(\'' + id + '\')">' + rot + '</button>';
if (st === 'Agendado') return '<div class="keep-ag ok" onclick="event.stopPropagation()">✓ ' + aviso + '<div class="keep-ag-botoes">' + btn('Desfazer', 'desfazerAgendamentoDaNota') + '</div></div>';
if (st === 'Desmarcado' || st === 'Remarcado') return '<div class="keep-ag ok" onclick="event.stopPropagation()">✓ ' + aviso + '</div>';
if (st === 'Confirmar paciente novo') return '<div class="keep-ag atencao" onclick="event.stopPropagation()">' + aviso + '<div class="keep-ag-botoes">' + btn('Sim, é paciente novo', 'confirmarNovoPacienteNota', true) + btn('Não', 'descartarAgendamentoNota') + '</div></div>';
return '<div class="keep-ag atencao" onclick="event.stopPropagation()">' + aviso + '<div class="keep-ag-botoes">' + btn('Tentar de novo', 'tentarAgendarNota', true) + btn('Ignorar', 'descartarAgendamentoNota') + '</div></div>';
}
function ordenarNotas(lista) {
return lista.slice().sort((a, b) => {
const fa = igual(a['Status'], 'Feita') ? 1 : 0, fb = igual(b['Status'], 'Feita') ? 1 : 0;
if (fa !== fb) return fa - fb;
const da = converterParaISO(a['Data']) || '9999-12-31', db = converterParaISO(b['Data']) || '9999-12-31';
if (da !== db) return da.localeCompare(db);
return normalizarHora(a['Horário']).localeCompare(normalizarHora(b['Horário']));
});
}
let notasPeriodo = 'todas', notasMes = null;
const MESES_NOTA = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
// Cores vivas dos cartões (as antigas de CORES_NOTA continuam valendo para notas que já têm cor salva)
const CORES_VIVAS_NOTA = ['#FFC86B', '#FF9F7A', '#C3A6F7', '#7FD6F0', '#E4EE8A', '#8FE0B8', '#FFB3C7'];
const NOMES_VIVAS_NOTA = ['Amarelo', 'Laranja', 'Lilás', 'Azul', 'Limão', 'Menta', 'Rosa'];
const CORES_PADRAO_NOTA = CORES_VIVAS_NOTA.slice(0, 5);
function somarDiasNota(iso, n) {
const [a, m, d] = iso.split('-').map(Number);
return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
}
function notaNoPeriodo(r, per, hoje) {
if (per === 'todas') return true;
const d = converterParaISO(r['Data']);
if (!d) return true;
const feita = igual(r['Status'], 'Feita');
if (per === 'hoje') return feita ? d === hoje : d <= hoje;
if (per === 'semana') { const ini = inicioDaSemanaISO(hoje), fim = somarDiasNota(ini, 6); return feita ? (d >= ini && d <= fim) : d <= fim; }
if (per === 'mes') return d.slice(0, 7) === (notasMes || hoje.slice(0, 7));
return true;
}
function corDaNota(r) {
const c = String(r['Cor'] || '').toUpperCase();
if ((CORES_VIVAS_NOTA.includes(c) || CORES_NOTA.includes(c)) && c !== '#FFFFFF') return c;
if (igual(r['Status'], 'Feita')) return '#E3E6EC';
if (ESTADOS_NOTA_PENDENTE.includes(String(r['Agendamento'] || ''))) return '#FF9F7A';
let h = 0; String(r.ID || '').split('').forEach(ch => { h = (h * 31 + ch.charCodeAt(0)) % 997; });
return CORES_PADRAO_NOTA[h % CORES_PADRAO_NOTA.length];
}
function mudarMesNotas(delta) {
const base = notasMes || dataHojeISO().slice(0, 7);
let [a, m] = base.split('-').map(Number);
m += delta; if (m < 1) { m = 12; a--; } if (m > 12) { m = 1; a++; }
notasMes = a + '-' + String(m).padStart(2, '0');
notasPeriodo = 'mes';
renderizarNotas();
}
function tituloCorpoNota(texto) {
const bruto = String(texto || '').trim();
if (!bruto) return { t: '', c: '' };
let m = bruto.match(/^t[ií]tulo\s*[:\-–]\s*([^\n]+?)\s*(?:\n+([\s\S]*))?$/i);
if (m) return { t: m[1].trim(), c: (m[2] || '').trim() };
const linhas = bruto.split(/\n/);
const primeira = linhas[0].trim();
if (linhas.length > 1 && primeira.length <= 70 && !/[.!?]$/.test(primeira)) return { t: primeira, c: linhas.slice(1).join('\n').trim() };
const tg = gerarTituloNota(bruto);
return { t: tg, c: tg.replace(/…$/, '') === bruto.replace(/[.!?\s]+$/, '') ? '' : bruto };
}
function gerarTituloNota(texto) {
let p = String(texto).replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s|\s[-–—]\s/)[0].replace(/[.!?:;,\s]+$/, '');
const ini = /^(?:(?:lembrar|lembre-?me|lembrete|anotar|n[aã]o esquecer|preciso|precisamos|tenho que|tenho de|temos que|precisa|[eé] preciso|nota|ah|ent[aã]o|olha|oi|bom dia)(?:\s+(?:de|que|para|pra|a|o))?[:,]?\s+)+/i;
const sem = p.replace(ini, '');
if (sem.length >= 3) p = sem;
const pal = p.split(' ');
let t = pal.slice(0, 6).join(' ');
if (pal.length > 6) t = t.replace(/\s+(?:de|da|do|das|dos|e|para|pra|com|a|o|as|os|em|no|na|à|às|ao|aos|um|uma)$/i, '') + '…';
return t.charAt(0).toUpperCase() + t.slice(1);
}
function notaEhLista(raw) {
const L = String(raw || '').split(/\n/);
const corpo = L.slice(1).filter(l => l.trim());
if (!corpo.length) return false;
if (corpo.some(l => /^\s*[-*•]\s*\[[ xX]\]/.test(l))) return true;
return (/lista|compras/i.test(L[0]) && L[0].length <= 70) || (corpo.length >= 2 && corpo.every(l => /^\s*[-*•]\s/.test(l)));
}
function itensDaNota(raw) {
const L = String(raw || '').split(/\n/);
return { titulo: L[0] || '', itens: L.slice(1).filter(l => l.trim()).map(l => { const m = /^\s*[-*•]\s*(?:\[([ xX])\]\s*)?(.*)$/.exec(l); return { txt: (m ? m[2] : l).trim(), ok: !!(m && m[1] && m[1].toLowerCase() === 'x') }; }) };
}
function textoDaLista(L) { return [L.titulo].concat(L.itens.map(x => '- [' + (x.ok ? 'x' : ' ') + '] ' + x.txt)).join('\n'); }
function htmlItensNota(r, id) {
const L = itensDaNota(r['Nota']);
let h = L.itens.map((x, k) => '<div class="nt-it' + (x.ok ? ' ok' : '') + '" onclick="event.stopPropagation(); alternarItemNota(\'' + id + '\', ' + k + ')"><button type="button" class="nt-ck">' + (x.ok ? '✓' : '') + '</button><span class="t">' + escaparHTML(x.txt) + '</span></div>').join('');
if (L.itens.some(x => x.ok)) h += '<button type="button" class="nt-limpar" onclick="event.stopPropagation(); limparItensNota(\'' + id + '\')">Limpar marcados</button>';
return h;
}
function alternarItemNota(id, k) {
const reg = (dados['Notas'] || []).find(x => String(x.ID) === String(id)); if (!reg) return;
const L = itensDaNota(reg['Nota']); if (!L.itens[k]) return;
L.itens[k].ok = !L.itens[k].ok;
salvarAlteracaoRapida('Notas', reg, { 'Nota': textoDaLista(L) });
}
function limparItensNota(id) {
const reg = (dados['Notas'] || []).find(x => String(x.ID) === String(id)); if (!reg) return;
const L = itensDaNota(reg['Nota']); L.itens = L.itens.filter(x => !x.ok);
salvarAlteracaoRapida('Notas', reg, { 'Nota': textoDaLista(L) });
}
function dataCurtaNota(iso) {
const [a, m, d] = iso.split('-').map(Number);
return d + ' ' + MESES_NOTA[m - 1].slice(0, 3) + (String(a) !== dataHojeISO().slice(0, 4) ? ' ' + a : '');
}
function renderizarNotas() {
const el = document.getElementById('notasLista');
const hoje = dataHojeISO();
const busca = pacNormaliza(document.getElementById('searchInput').value);
const todas = dados['Notas'] || [];
const ehFeita = r => igual(r['Status'], 'Feita');
const lista = ordenarNotas(todas.filter(r => {
if (!notaNoPeriodo(r, notasPeriodo, hoje)) return false;
return !busca || pacNormaliza(r['Nota']).includes(busca);
}));
const mesRef = notasMes || hoje.slice(0, 7);
const mesTxt = MESES_NOTA[Number(mesRef.slice(5)) - 1] + ' ' + mesRef.slice(0, 4);
const tabs = '<div class="nt-tabs">' + [['hoje', 'Hoje'], ['semana', 'Semana'], ['mes', 'Mês'], ['todas', 'Todas']].map(([k, rot]) => '<button type="button" class="' + (notasPeriodo === k ? 'ativa' : '') + '" onclick="definirPeriodoNotas(\'' + k + '\')">' + rot + '</button>').join('') + '</div>';
let h = '<div class="nt">' +
'<div class="nt-cab"><h1>Notas</h1>' +
'<div class="nt-cab-acoes">' + tabs +
(notasPeriodo === 'mes' ? '<div class="nt-mes"><button type="button" onclick="mudarMesNotas(-1)" title="Mês anterior">‹</button><span>' + mesTxt + '</span><button type="button" onclick="mudarMesNotas(1)" title="Próximo mês">›</button></div>' : '') +
'<button type="button" class="nt-bola claro" title="Nota por voz" onclick="alternarMic()">' + ICONE_NOTA.mic + '</button>' +
'<button type="button" class="nt-bola" title="Nova nota" onclick="editarNota(null)"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>' +
'</div></div>' +
'<div class="nt-grade">';
h += lista.map(r => {
const feita = ehFeita(r);
const d = converterParaISO(r['Data']);
const atrasada = !feita && d && d < hoje;
const id = escaparAtributo(r.ID);
const paleta = notaPaletaAberta === String(r.ID);
const ehLista = notaEhLista(r['Nota']);
let titulo, corpo = '', contagem = '';
if (ehLista) {
const L = itensDaNota(r['Nota']);
titulo = L.titulo || 'Lista';
contagem = L.itens.filter(x => x.ok).length + '/' + L.itens.length;
} else {
const tc = tituloCorpoNota(r['Nota']);
titulo = tc.t; corpo = tc.c;
}
const hora = horaAmigavel(r['Horário']);
const quando = (d ? dataCurtaNota(d) : '') + (d && hora ? ', ' : '') + (hora || '');
const cor = corDaNota(r);
const corAtual = String(r['Cor'] || '').toUpperCase();
return '<div class="nt-card' + (feita ? ' feita' : '') + (ehLista ? ' lista' : '') + (paleta ? ' paleta-aberta' : '') + '" style="--cor:' + cor + '" onclick="editarNota(\'' + id + '\')">' +
'<div class="nt-acoes">' +
'<button type="button" class="nt-ic" title="' + (feita ? 'Reabrir' : 'Marcar como concluída') + '" onclick="event.stopPropagation(); alternarNotaFeita(\'' + id + '\')">' + (feita ? ICONE_NOTA.desfazer : ICONE_NOTA.ok) + '</button>' +
'<button type="button" class="nt-ic" title="Cor da nota" onclick="event.stopPropagation(); abrirPaletaNota(\'' + id + '\')">' + ICONE_NOTA.cor + '</button>' +
'<button type="button" class="nt-ic" title="Apagar" onclick="event.stopPropagation(); apagarNota(\'' + id + '\')">' + ICONE_NOTA.lixo + '</button>' +
'</div>' +
'<div class="nt-tit">' + escaparHTML(titulo) + '</div>' +
'<div class="nt-corpo">' + (ehLista ? htmlItensNota(r, id) : escaparHTML(corpo)) + htmlAgendamentoNota(r, id) + '</div>' +
(paleta ? '<div class="nt-paleta" onclick="event.stopPropagation()">' + CORES_VIVAS_NOTA.map((c, k) => '<button type="button" class="nt-cor' + (c === corAtual ? ' sel' : '') + '" style="--cor:' + c + '" title="' + NOMES_VIVAS_NOTA[k] + '" onclick="mudarCorNota(\'' + id + '\', \'' + c + '\')"></button>').join('') + '</div>' : '') +
'<div class="nt-pe"><span class="nt-quando' + (atrasada ? ' atrasada' : '') + '">' + escaparHTML(quando) + (contagem ? '<span class="nt-conta">' + contagem + '</span>' : '') + '</span>' +
'<button type="button" class="nt-edit" title="Editar" onclick="event.stopPropagation(); editarNota(\'' + id + '\')">' + ICONE_NOTA.editar + '</button>' +
'</div></div>';
}).join('');
if (!lista.length) h += '<div class="nt-vazio">' + (busca ? 'Nenhuma nota encontrada.' : 'Nenhuma nota por aqui. Toque em + para criar.') + '</div>';
h += '</div></div>';
el.innerHTML = h;
}
function definirPeriodoNotas(k) { notasPeriodo = k; if (k === 'mes' && !notasMes) notasMes = dataHojeISO().slice(0, 7); renderizarNotas(); }
function abrirPaletaNota(id) {
notaPaletaAberta = notaPaletaAberta === String(id) ? null : String(id);
renderizarNotas();
}
function mudarCorNota(id, cor) {
const reg = notaPorId(id);
notaPaletaAberta = null;
if (!reg) { renderizarNotas(); return; }
salvarAlteracaoRapida('Notas', reg, { 'Cor': cor });
}
function abrirCriarNota() {
document.getElementById('keepFechado').style.display = 'none';
document.getElementById('keepAberto').style.display = 'block';
document.getElementById('keepTexto').focus();
}
function previaCriarNota() {
const p = interpretarNota(document.getElementById('keepTexto').value);
const c = [];
if (p.data) c.push(rotuloDataNota({ 'Data': p.data, 'Horário': p.hora }));
else if (p.hora) c.push(horaAmigavel(p.hora));
document.getElementById('keepPrevia').innerHTML = c.map(x => '<span class="keep-chip">' + ICONE_NOTA.relogio + escaparHTML(x) + '</span>').join('');
}
function fecharCriarNota() {
const caixa = document.getElementById('keepTexto');
const texto = caixa.value.trim();
const dataEsc = document.getElementById('keepData').value || '';
const horaEsc = normalizarHora(document.getElementById('keepHora').value);
document.getElementById('keepAberto').style.display = 'none';
document.getElementById('keepFechado').style.display = 'flex';
caixa.value = ''; document.getElementById('keepData').value = ''; document.getElementById('keepHora').value = ''; document.getElementById('keepPrevia').innerHTML = '';
if (!texto) return;
const lido = interpretarNota(texto);
const campos = { 'Nota': texto, 'Data': dataEsc, 'Horário': horaEsc, 'Cor': '' };
if (!campos['Data'] && lido.data) campos['Data'] = lido.data;
if (!campos['Horário'] && lido.hora) campos['Horário'] = lido.hora;
if ((lido.data || lido.hora) && lido.texto && (!dataEsc || !horaEsc)) campos['Nota'] = lido.texto;
criarNota(campos);
}
document.addEventListener('click', (e) => {
const aberto = document.getElementById('keepAberto');
if (aberto && aberto.style.display === 'block' && !document.getElementById('keepCriar').contains(e.target)) fecharCriarNota();
});
function notaPorId(id) {
const reg = (dados['Notas'] || []).find(r => String(r.ID) === String(id));
if (reg && String(reg.ID).startsWith('tmp-')) { mostrarToast('Aguarde um instante, a nota ainda está sendo salva.'); return null; }
return reg || null;
}
function alternarNotaFeita(id) {
const reg = notaPorId(id);
if (!reg) return;
salvarAlteracaoRapida('Notas', reg, { 'Status': igual(reg['Status'], 'Feita') ? 'Pendente' : 'Feita' });
}
function criarNota(campos) {
const reg = Object.assign({ ID: 'tmp-' + Date.now(), 'Nota': '', 'Data': '', 'Horário': '', 'Status': 'Pendente', 'Cor': '' }, campos);
if (!Array.isArray(dados['Notas'])) dados['Notas'] = [];
dados['Notas'].push(reg);
renderizarTelaAtual();
const envio = { 'Nota': reg['Nota'], 'Data': reg['Data'], 'Horário': reg['Horário'], 'Cor': reg['Cor'] };
chamarServidor('criarNotaInteligente', [envio], (resposta) => {
if (resposta && resposta.registro) aplicarRespostaAgendamento(reg, resposta);
else if (resposta && resposta.ids && resposta.ids[0]) { reg.ID = resposta.ids[0]; renderizarTelaAtual(); } else carregarDados();
}, () => {
dados['Notas'] = dados['Notas'].filter(r => r !== reg);
renderizarTelaAtual();
mostrarToast('Não foi possível salvar a nota. Tente de novo.');
});
}
function aplicarAgendaAtualizada(u) {
if (!u || !u.id) return;
const a = (dados['Agenda'] || []).find(x => String(x.ID) === String(u.id));
if (a) Object.assign(a, u.campos || {});
}
function aplicarRespostaAgendamento(reg, r) {
if (r.registro) Object.assign(reg, r.registro);
if (r.ids && r.ids[0]) reg.ID = r.ids[0];
if (r.agenda) { if (!Array.isArray(dados['Agenda'])) dados['Agenda'] = []; dados['Agenda'].push(r.agenda); }
if (r.pacienteNovo) dados['Pacientes'].push({ ID: 'tmp-pac-' + Date.now(), 'Paciente': r.pacienteNovo, 'Telefone': '' });
aplicarPosOpLocal(r.posop);
aplicarAgendaAtualizada(r.agendaAtualizada);
renderizarTelaAtual();
if (r.mensagem) mostrarToast(r.mensagem);
}
function confirmarNovoPacienteNota(id) {
const reg = notaPorId(id);
if (!reg) return;
perguntarSimNao('É um paciente novo?', 'Vou cadastrar o paciente novo e marcar na Agenda. Confirma?', () => {
mostrarToast('Agendando…');
chamarServidor('agendarNotaExistente', [reg.ID, true], (r) => aplicarRespostaAgendamento(reg, r), () => mostrarToast('Não consegui agendar agora. Tente de novo.'));
}, () => {});
}
function tentarAgendarNota(id) {
const reg = notaPorId(id);
if (!reg) return;
mostrarToast('Verificando a agenda…');
chamarServidor('agendarNotaExistente', [reg.ID, false], (r) => aplicarRespostaAgendamento(reg, r), () => mostrarToast('Não consegui agendar agora. Tente de novo.'));
}
function descartarAgendamentoNota(id) {
const reg = notaPorId(id);
if (!reg) return;
salvarAlteracaoRapida('Notas', reg, { 'Agendamento': '', 'Aviso': '' });
}
function desfazerAgendamentoDaNota(id) {
const reg = notaPorId(id);
if (!reg) return;
perguntarSimNao('Desfazer o agendamento?', 'O horário será liberado na Agenda e a nota volta para a sua lista.', () => {
chamarServidor('desfazerAgendamentoNota', [reg.ID], (r) => {
dados['Agenda'] = (dados['Agenda'] || []).filter(a => String(a.ID) !== String(reg['Agenda ID']));
aplicarPosOpLocal(r.posop);
Object.assign(reg, r.registro || {});
renderizarTelaAtual();
mostrarToast('Agendamento desfeito.');
}, () => mostrarToast('Não consegui desfazer agora. Tente de novo.'));
}, () => {});
}
let notaModoEdicao = 'texto';
function editarNota(id) {
const reg = id ? notaPorId(id) : null;
if (id && !reg) return;
abrirDialogo(reg ? 'Editar nota' : 'Nova nota', '',
'<div class="nt-modo"><button type="button" id="ntModoTexto" onclick="trocarModoNota(\'texto\')">Texto</button><button type="button" id="ntModoLista" onclick="trocarModoNota(\'lista\')">Lista de tarefas</button></div>' +
'<div id="ntCampoTexto"><textarea id="notaTexto" class="nt-campo" rows="5" placeholder="O que precisa ser feito?" oninput="previaNota()"></textarea><div id="notaPrevia" class="nt-previa"></div></div>' +
'<div id="ntCampoLista" style="display:none"><input type="text" id="notaTitulo" class="nt-campo nt-campo-tit" placeholder="Título da lista"><div id="notaItens" class="nt-ed-itens"></div><button type="button" class="nt-add" onclick="adicionarItemEdicao()">+ Adicionar item</button></div>' +
'<div class="nt-quando-ed"><label>Data<input type="date" id="notaData"></label><label>Horário<input type="time" id="notaHora"></label></div>' +
'<div class="nt-dica">Dica: aperte Windows + H para ditar. No texto, data e hora ditas (ex.: "amanhã às 15h") são reconhecidas ao salvar.</div>', []);
document.querySelector('#dlgFundo .dlg-caixa').classList.add('nt-dlg');
document.getElementById('notaData').value = reg ? (converterParaISO(reg['Data']) || '') : '';
const hn = reg ? normalizarHora(reg['Horário']) : '';
document.getElementById('notaHora').value = hn ? hn.replace('h', ':') : '';
if (reg && notaEhLista(reg['Nota'])) {
const L = itensDaNota(reg['Nota']);
document.getElementById('notaTitulo').value = L.titulo;
L.itens.forEach(x => adicionarItemEdicao(x.txt, x.ok, null, true));
trocarModoNota('lista', true);
} else {
document.getElementById('notaTexto').value = reg ? (reg['Nota'] || '') : '';
trocarModoNota('texto', true);
}
const area = document.querySelector('#dlgFundo .dlg-botoes');
const b1 = document.createElement('button'); b1.type = 'button'; b1.className = 'btn btn-secondary'; b1.textContent = 'Cancelar'; b1.onclick = fecharDialogo;
const b2 = document.createElement('button'); b2.type = 'button'; b2.className = 'btn btn-primary'; b2.textContent = 'Salvar';
b2.onclick = () => {
const dataEsc = document.getElementById('notaData').value || '', horaEsc = document.getElementById('notaHora').value;
const campos = { 'Data': dataEsc, 'Horário': normalizarHora(horaEsc) };
if (notaModoEdicao === 'lista') {
const itens = itensDaEdicao().filter(x => x.txt);
if (!itens.length) { mostrarToast('Escreva pelo menos um item.'); return; }
campos['Nota'] = textoDaLista({ titulo: document.getElementById('notaTitulo').value.trim() || 'Lista de tarefas', itens: itens });
} else {
const texto = document.getElementById('notaTexto').value.trim();
if (!texto) { mostrarToast('Escreva a nota.'); return; }
campos['Nota'] = texto;
const lido = interpretarNota(texto);
if (!campos['Data'] && lido.data) campos['Data'] = lido.data;
if (!campos['Horário'] && lido.hora) campos['Horário'] = lido.hora;
if ((lido.data || lido.hora) && lido.texto && (!dataEsc || !horaEsc)) campos['Nota'] = lido.texto;
}
fecharDialogo();
if (reg) salvarAlteracaoRapida('Notas', reg, campos); else criarNota(campos);
};
area.appendChild(b1); area.appendChild(b2);
if (notaModoEdicao === 'texto') document.getElementById('notaTexto').focus();
}
// Troca entre "Texto" e "Lista de tarefas" na janela, levando o que já foi escrito
function trocarModoNota(modo, inicio) {
const caixaTexto = document.getElementById('notaTexto');
if (!caixaTexto) return;
if (!inicio && modo !== notaModoEdicao) {
if (modo === 'lista') {
const linhas = caixaTexto.value.split(/\n/).map(l => l.replace(/^\s*[-*•]\s*(\[[ xX]\]\s*)?/, '').trim()).filter(Boolean);
if (linhas.length > 1 && !document.getElementById('notaTitulo').value.trim()) document.getElementById('notaTitulo').value = linhas.shift();
document.getElementById('notaItens').innerHTML = '';
linhas.forEach(l => adicionarItemEdicao(l, false, null, true));
} else {
const t = document.getElementById('notaTitulo').value.trim();
caixaTexto.value = [t].concat(itensDaEdicao().filter(x => x.txt).map(x => x.txt)).filter(Boolean).join('\n');
previaNota();
}
}
notaModoEdicao = modo;
document.getElementById('ntCampoTexto').style.display = modo === 'texto' ? '' : 'none';
document.getElementById('ntCampoLista').style.display = modo === 'lista' ? '' : 'none';
document.getElementById('ntModoTexto').classList.toggle('ativa', modo === 'texto');
document.getElementById('ntModoLista').classList.toggle('ativa', modo === 'lista');
if (modo === 'lista') {
if (!document.querySelector('#notaItens .nt-ed-it')) adicionarItemEdicao('', false, null, true);
if (!inicio) { const ins = document.querySelectorAll('#notaItens input'); ins[ins.length - 1].focus(); }
} else if (!inicio) caixaTexto.focus();
}
function adicionarItemEdicao(txt, ok, depoisDe, semFoco) {
const box = document.getElementById('notaItens');
if (!box) return;
const lin = document.createElement('div');
lin.className = 'nt-ed-it' + (ok ? ' ok' : '');
const ck = document.createElement('button'); ck.type = 'button'; ck.className = 'nt-ck'; ck.textContent = '✓'; ck.title = 'Marcar';
ck.onclick = () => lin.classList.toggle('ok');
const inp = document.createElement('input'); inp.type = 'text'; inp.placeholder = 'Item'; inp.value = txt || '';
inp.onkeydown = (e) => {
if (e.key === 'Enter') { e.preventDefault(); adicionarItemEdicao('', false, lin); }
else if (e.key === 'Backspace' && !inp.value && box.children.length > 1) {
e.preventDefault();
const ant = lin.previousElementSibling || lin.nextElementSibling;
lin.remove();
if (ant) ant.querySelector('input').focus();
}
};
const x = document.createElement('button'); x.type = 'button'; x.className = 'nt-ed-x'; x.textContent = '×'; x.title = 'Remover item';
x.onclick = () => { lin.remove(); if (!box.children.length) adicionarItemEdicao(''); };
lin.appendChild(ck); lin.appendChild(inp); lin.appendChild(x);
if (depoisDe && depoisDe.parentNode === box) box.insertBefore(lin, depoisDe.nextSibling); else box.appendChild(lin);
if (!semFoco) inp.focus();
}
function itensDaEdicao() {
return Array.from(document.querySelectorAll('#notaItens .nt-ed-it')).map(l => ({ txt: l.querySelector('input').value.trim(), ok: l.classList.contains('ok') }));
}
function previaNota() {
const el = document.getElementById('notaPrevia');
if (!el) return;
const p = interpretarNota(document.getElementById('notaTexto').value);
const c = [];
if (p.data) c.push(rotuloDataNota({ 'Data': p.data, 'Horário': p.hora }));
else if (p.hora) c.push(horaAmigavel(p.hora));
el.innerHTML = c.map(x => '<span class="keep-chip">' + ICONE_NOTA.relogio + escaparHTML(x) + '</span>').join('');
}
function apagarNota(id) {
const reg = notaPorId(id);
if (!reg) return;
perguntarSimNao('Apagar nota?', 'Esta nota será removida de vez.', () => {
dados['Notas'] = dados['Notas'].filter(r => r !== reg);
renderizarTelaAtual();
chamarServidor('excluirRegistro', ['Notas', reg.ID], () => mostrarToast('Nota apagada.'), () => { carregarDados(); mostrarToast('Não foi possível apagar a nota.'); });
});
}
function novoRegistroClick() {
if (abaAtual === 'Notas') editarNota(null); else abrirModal();
}
const URL_PAGINA_MIC = 'https://oalexandresjsj.github.io/gestao-clinica/microfone.html';
