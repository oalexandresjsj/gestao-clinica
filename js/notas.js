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
if (igual(r['Status'], 'Feita') || r['Excluída em'] || r['Arquivada em']) return false;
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
titulo: String(r['Título'] || r['Nota'] || ''),
descricao: String(r['Aviso'] || '')
};
}
const d = converterParaISO(r['Data']);
const atrasada = d && d < ref;
return {
urgente: atrasada, aba: 'Notas', id: r.ID,
acao: 'concluirNota', titleAcao: 'Marcar como feita',
tag: atrasada ? 'Atrasada' : 'Nota', tagClass: atrasada ? 'atraso' : 'lembrete',
titulo: String(r['Título'] || r['Nota'] || ''),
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
/* ===================== NOTAS — tela nova (barra lateral, lista e editor) ===================== */
// Estado da tela. A nota aberta no editor fica em NT.ed (ver ntAbrir).
const NT = { area: 'minhas', pessoa: '', ed: null, recuperou: false, tDash: null };   // area: minhas | lixeira | usuarios (pessoa = id do usuário escolhido; vazio = todos)
const NT_ESPERA = 800;                 // ms sem digitar para salvar sozinho
const NT_RASC = 'gcNotaRascunho:';     // prefixo do rascunho guardado neste aparelho
const ntEcos = {};                     // id -> versão gravada aqui (para o tempo real não recarregar tudo à toa)
const NT_SITUACOES = { pendente: 'Pendente', andamento: 'Em andamento', concluida: 'Concluída' };
// Cores dos post-its (gravadas na coluna "Cor"). Nota sem cor fica branca.
const NT_CORES = [['#FFFFFF', 'Branco'], ['#FFE57A', 'Amarelo'], ['#FFC86B', 'Laranja'], ['#FF9F7A', 'Coral'], ['#FFB3C7', 'Rosa'], ['#C3A6F7', 'Lilás'], ['#7FD6F0', 'Azul'], ['#8FE0B8', 'Verde'], ['#E4EE8A', 'Lima']];
const NT_COR_PADRAO = NT_CORES[0][0];
function ntCorValida(c) {
  c = String(c || '').trim().toUpperCase();
  return /^#[0-9A-F]{6}$/.test(c) ? c : '';   // só aceita #RRGGBB (vai direto para o style)
}
function ntCorDe(r) { return ntCorValida(r && r['Cor']) || NT_COR_PADRAO; }
function ntCorDoEditor(ed) {
  if (ed.extra['Cor'] !== undefined) return ntCorValida(ed.extra['Cor']) || NT_COR_PADRAO;
  return ntCorDe(ntPorId(ed.id));
}

function ntEl(id) { return document.getElementById(id); }
function ntApagada(r) { return !!r['Excluída em']; }
function ntArquivada(r) { return !!r['Arquivada em']; }
function ntFeita(r) { return igual(r['Status'], 'Feita'); }
function ntPorId(id) { return (dados['Notas'] || []).find(r => String(r.ID) === String(id)) || null; }
// Quem está logado (id da tabela perfis, igual ao id do usuário no Supabase)
function ntEu() { return String((window.gcPerfil && window.gcPerfil.id) || ''); }
// Nota minha: criada por mim (notas antigas sem autor também contam como minhas)
function ntMinha(r) { return !r['Criado por'] || String(r['Criado por']) === ntEu(); }
// Administrador: o banco libera a leitura de todas as notas; as dos outros ficam em "Usuários" (ntNotasUsuario)
function ntEhAdmin() { return !!(window.gcPerfil && window.gcPerfil.papel === 'admin'); }
// Compartilhada comigo: de outra pessoa. Para o administrador, só as que de fato foram abertas para ele
function ntNaCompartilhadas(r) {
  if (ntMinha(r)) return false;
  if (!ntEhAdmin()) return true;
  return !!r['Equipe'] || (dados['_compartilhamentos'] || []).some(c => String(c.nota_id) === String(r.ID) && String(c.usuario_id) === ntEu());
}
// Lista de tarefas: tem alguma linha com caixa ☐/☑. Lista compartilhada qualquer um com acesso altera
function ntEhLista(r) {
  return String((r && r['Nota']) || '').split('\n').some(l => !!ntTarefaLinha(l));
}
// Pode mexer na nota (concluir, editar, mandar para a lixeira)? Quem recebeu a nota pode tudo, como o dono.
// Única exceção: o administrador só lê notas de outras pessoas que não foram para ele (regra do banco).
function ntPodeEditar(r) {
  return !r || !ntEhAdmin() || ntMinha(r) || ntNaCompartilhadas(r);
}
// Marca "resolvida" só visual, para o administrador acompanhar notas de outras pessoas. Fica neste navegador (localStorage), nunca vai ao banco.
function ntChaveResolvidas() { return 'gcNotasResolvidas:' + ntEu(); }
function ntLerResolvidas() { try { return JSON.parse(localStorage.getItem(ntChaveResolvidas()) || '[]'); } catch (e) { return []; } }
function ntResolvidaLocal(id) { return ntLerResolvidas().includes(String(id)); }
function ntMarcarResolvidaLocal(id, marcar) {
  const lista = ntLerResolvidas().filter(x => x !== String(id));
  if (marcar) lista.push(String(id));
  try { localStorage.setItem(ntChaveResolvidas(), JSON.stringify(lista)); } catch (e) { mostrarToast('Não consegui guardar a marca neste aparelho.'); }
}
// Só leitura: a tela inteira (permissão da aba) ou só esta nota (compartilhada para ver)
function ntSoVer() {
  if (document.body.classList.contains('gc-ro')) return true;
  const ed = NT.ed;
  if (!ed || ed.novo) return false;
  const reg = ntPorId(ed.id);
  return !!reg && !ntPodeEditar(reg);
}
function ntNomeColega(id) {
  const c = (dados['_colegas'] || []).find(x => String(x.id) === String(id));
  return c && c.nome ? c.nome : 'Colega';
}
// Colegas (sem eu), em ordem de nome
function ntColegas() {
  const eu = ntEu();
  return (dados['_colegas'] || []).filter(c => String(c.id) !== eu)
    .sort((a, b) => String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR'));
}
// Para quem a nota foi aberta ou atribuída (ids, sem repetir; vazio = ninguém)
function ntDestinosIds(r) {
  const id = String(r.ID), out = new Set();
  (dados['_compartilhamentos'] || []).forEach(c => { if (String(c.nota_id) === id) out.add(String(c.usuario_id)); });
  (dados['_tarefas'] || []).forEach(t => { if (String(t.nota_id) === id && t.responsavel_id) out.add(String(t.responsavel_id)); });
  return Array.from(out);
}
// Na Lixeira: o que foi apagado ou concluído
function ntNaLixeira(r) { return ntApagada(r) || (!ntArquivada(r) && ntFeita(r)); }
// Em aberto: nem concluída, nem apagada, nem arquivada
function ntAberta(r) { return !ntApagada(r) && !ntArquivada(r) && !ntFeita(r); }
// Botão "Usuários". Sem uid: tudo o que é de outras pessoas. Com uid: o que a pessoa escreveu (para si ou para outros)
// e o que foi mandado para ela. Quem não é administrador só recebe do banco o que foi aberto para si.
function ntNotasUsuario(uid) {
  uid = String(uid || '');
  return (dados['Notas'] || []).filter(r => {
    if (!ntAberta(r)) return false;
    if (!uid) return !ntMinha(r);
    return (!ntMinha(r) && String(r['Criado por']) === uid) || ntDestinosIds(r).includes(uid);
  });
}
// Notas de cada botão do topo
function ntNotasDaArea(area) {
  if (area === 'lembretes') return ntNotasDaArea('minhas').filter(r => converterParaISO(r['Data']));
  if (area === 'usuarios') return ntNotasUsuario(NT.pessoa);
  if (area === 'lixeira') return (dados['Notas'] || []).filter(r => ntNaLixeira(r) && (ntMinha(r) || ntNaCompartilhadas(r)));
  return (dados['Notas'] || []).filter(r => (ntMinha(r) || ntNaCompartilhadas(r)) && ntAberta(r));
}
// Atalho "@Ana": acha o colega pelo começo do nome; avisa se não achar ou se houver mais de um
function ntAcharColega(termo) {
  const t = pacNormaliza(termo);
  const lista = ntColegas();
  const nomeN = c => pacNormaliza(String(c.nome || ''));
  const exato = lista.filter(c => nomeN(c).split(/\s+/)[0] === t);
  if (exato.length === 1) return exato[0];
  const ini = lista.filter(c => nomeN(c).startsWith(t));
  if (ini.length === 1) return ini[0];
  mostrarToast(ini.length ? 'Mais de um colega começa com "' + termo + '". Escreva mais letras do nome.' : 'Não encontrei colega com o nome "' + termo + '".');
  return null;
}

// ---------- texto: título, resumo e Markdown simples ----------
function ntTextoPuro(md) {
  return String(md || '')
    .replace(/^\s*#{1,3}\s+/gm, '')
    .replace(/^\s*[-*•]\s*\[[ xX]\]\s*/gm, '')
    .replace(/^\s*(?:[-*•]|\d+[.)])\s+/gm, '')
    .replace(/\[([^\]\n]*)\]\([^)\s]*\)/g, '$1')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1');
}
function ntTitulo(r) {
  const t = String(r['Título'] || '').trim();
  if (t) return t;
  const prim = ntTextoPuro(String(r['Nota'] || '').trim().split(/\n/)[0]).trim();
  return prim ? (prim.length > 80 ? prim.slice(0, 80).trim() + '…' : prim) : 'Sem título';
}
// Texto da nota sem a linha que já virou título (nota sem título: a 1ª linha é o título)
function ntCorpo(r) {
  const corpo = String(r['Nota'] || '');
  return String(r['Título'] || '').trim() ? corpo : corpo.split(/\n/).slice(1).join('\n');
}
// Linha de tarefa: "☐ texto" / "☑ texto" (formato atual) ou "- [ ] texto" / "- [x] texto" (notas antigas)
function ntTarefaLinha(l) {
  let m;
  if ((m = /^\s*(?:[-*•]\s*)?\[([ xX])\]\s*(.*)$/.exec(l))) return { ok: m[1].toLowerCase() === 'x', txt: m[2] };
  if ((m = /^\s*([☐☑])\s*(.*)$/.exec(l))) return { ok: m[1] === '☑', txt: m[2] };
  return null;
}
// Mostra as caixas antigas "[ ]" como ☐ na janela de edição (o texto só muda se você editar a nota)
function ntParaVisual(md) {
  return String(md || '').replace(/^(\s*)(?:[-*•]\s*)?\[([ xX])\](?=\s|$)/gm, (m, ind, x) => ind + (x.trim() ? '☑' : '☐'));
}
// Ao digitar "[ ]" seguido de espaço no começo da linha, vira ☐ sozinho
function ntAutoCaixa(ta) {
  const v = ta.value, a = ta.selectionStart;
  const ini = v.lastIndexOf('\n', a - 1) + 1;
  const m = /^(\s*)(?:[-*•]\s*)?\[([ xX]?)\]\s$/.exec(v.slice(ini, a));
  if (!m) return;
  ta.setRangeText(m[1] + (m[2].trim() ? '☑' : '☐') + ' ', ini, a, 'end');
}
function ntContaTarefas(md) {
  let total = 0, ok = 0;
  String(md || '').split('\n').forEach(l => { const t = ntTarefaLinha(l); if (t) { total++; if (t.ok) ok++; } });
  return total ? { ok: ok, total: total } : null;
}
function ntUrlSegura(u) {
  u = String(u || '').trim();
  if (/^(https?:\/\/|mailto:|tel:)/i.test(u)) return u;
  if (/^www\./i.test(u)) return 'https://' + u;
  return '';   // javascript:, data: e outros ficam como texto
}
function ntEnfase(h) {
  return h.replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*\w])\*([^*\s][^*\n]*?)\*(?!\w)/g, '$1<em>$2</em>');
}
function ntInline(bruto) {
  const guarda = [];
  const marca = (html) => '\u0001' + (guarda.push(html) - 1) + '\u0002';
  let s = String(bruto || '').replace(/[\u0001\u0002]/g, '');
  s = s.replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (m, t, u) => {
    const url = ntUrlSegura(u);
    return url ? marca('<a href="' + escaparAtributo(url) + '" target="_blank" rel="noopener noreferrer">' + ntEnfase(escaparHTML(t)) + '</a>') : m;
  });
  s = s.replace(/\bhttps?:\/\/[^\s<>"']*[^\s<>"'.,;:!?)\]]/g, (m) => marca('<a href="' + escaparAtributo(m) + '" target="_blank" rel="noopener noreferrer">' + escaparHTML(m) + '</a>'));
  s = ntEnfase(escaparHTML(s));
  return s.replace(/\u0001(\d+)\u0002/g, (m, i) => guarda[Number(i)] || '');
}
// Markdown simples -> HTML seguro (todo texto passa por escaparHTML)
function ntMarkdown(md) {
  const linhas = String(md || '').replace(/\r/g, '').split('\n');
  let h = '', lista = null;
  const fechar = () => { if (lista) { h += lista === 'ol' ? '</ol>' : '</ul>'; lista = null; } };
  const abrir = (tipo) => { if (lista !== tipo) { fechar(); h += tipo === 'ol' ? '<ol>' : (tipo === 'tarefa' ? '<ul class="nt2-tarefas">' : '<ul>'); lista = tipo; } };
  linhas.forEach((l, i) => {
    let m;
    const t = ntTarefaLinha(l);
    if (t) {
      abrir('tarefa');
      const ok = t.ok;
      h += '<li class="nt2-tarefa' + (ok ? ' ok' : '') + '"><button type="button" class="nt2-ck" data-linha="' + i + '" title="' + (ok ? 'Desmarcar' : 'Marcar') + '">' + (ok ? '✓' : '') + '</button><span>' + ntInline(t.txt) + '</span></li>';
    } else if ((m = /^\s*[-*•]\s+(.*)$/.exec(l))) { abrir('ul'); h += '<li>' + ntInline(m[1]) + '</li>'; }
    else if ((m = /^\s*\d+[.)]\s+(.*)$/.exec(l))) { abrir('ol'); h += '<li>' + ntInline(m[1]) + '</li>'; }
    else if ((m = /^(#{1,3})\s+(.*)$/.exec(l))) { fechar(); const n = m[1].length + 1; h += '<h' + n + '>' + ntInline(m[2]) + '</h' + n + '>'; }
    else if (!l.trim()) { fechar(); h += '<div class="nt2-esp"></div>'; }
    else { fechar(); h += '<p>' + ntInline(l) + '</p>'; }
  });
  fechar();
  return h;
}
function ntQuando(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d)) return '';
  const hojeISO = dataHojeISO();
  const p = (n) => String(n).padStart(2, '0');
  const diaISO = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  if (diaISO === hojeISO) return p(d.getHours()) + ':' + p(d.getMinutes());
  if (diaISO === adicionarDiasISO(hojeISO, -1)) return 'Ontem';
  return d.getDate() + ' ' + MESES_NOTA[d.getMonth()].slice(0, 3) + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '');
}
const MESES_NOTA = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

// ---------- rascunho local (protege o texto sem internet ou se o app fechar) ----------
function ntGuardarRascunho(ed) {
  try { localStorage.setItem(NT_RASC + ed.id, JSON.stringify({ id: ed.id, novo: ed.novo, base: ed.base, campos: ed.campos, em: Date.now() })); } catch (e) {}
}
function ntLerRascunho(id) { try { return JSON.parse(localStorage.getItem(NT_RASC + id) || 'null'); } catch (e) { return null; } }
function ntLimparRascunho(id) { try { localStorage.removeItem(NT_RASC + id); } catch (e) {} }
function ntRascunhos() {
  const lista = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.indexOf(NT_RASC) === 0) { const d = ntLerRascunho(k.slice(NT_RASC.length)); if (d && d.id && d.campos) lista.push(d); }
    }
  } catch (e) {}
  return lista;
}
function ntMesmoConteudo(a, b) {
  return String(a['Título'] || '') === String(b['Título'] || '') && String(a['Nota'] || '') === String(b['Nota'] || '') &&
    (converterParaISO(a['Data']) || '') === (converterParaISO(b['Data']) || '') && normalizarHora(a['Horário']) === normalizarHora(b['Horário']);
}
// Ao abrir a tela: envia rascunhos que ficaram para trás (sem internet, app fechado no meio)
async function ntRecuperarRascunhos() {
  if (NT.recuperou || !window.gcSb || !Array.isArray(dados['Notas'])) return;   // só depois que as notas carregaram
  NT.recuperou = true;
  for (const d of ntRascunhos()) {
    if (NT.ed && NT.ed.id === d.id) continue;
    const reg = ntPorId(d.id);
    try {
      if (!reg && d.novo) {
        if (!String(d.campos['Título'] || '').trim() && !String(d.campos['Nota'] || '').trim()) { ntLimparRascunho(d.id); continue; }
        const linha = Object.assign({ ID: d.id, 'Status': 'Pendente', 'Cor': '', 'Agendamento': '', 'Aviso': '', 'Agenda ID': '', 'Pós-op ID': '' }, d.campos);
        ntEcos[d.id] = 1;
        const r = await window.gcSb.from('notas').insert(gcParaBanco('Notas', linha)).select('*').maybeSingle();
        if (r.error) throw r.error;
        if (r.data) { (dados['Notas'] = dados['Notas'] || []).push(gcParaTela('Notas', r.data)); ntLimparRascunho(d.id); mostrarToast('Rascunho recuperado: ' + ntTitulo(d.campos)); }
      } else if (reg && Number(reg['Versão']) === Number(d.base)) {
        if (ntMesmoConteudo(reg, d.campos)) { ntLimparRascunho(d.id); continue; }
        ntEcos[d.id] = Number(d.base) + 1;
        const r = await window.gcSb.from('notas').update(gcParaBanco('Notas', d.campos)).eq('id', d.id).eq('versao', d.base).select('*').maybeSingle();
        if (r.error) throw r.error;
        if (r.data) { Object.assign(reg, gcParaTela('Notas', r.data)); ntLimparRascunho(d.id); mostrarToast('Rascunho salvo: ' + ntTitulo(reg)); }
      }
      // versão diferente ou nota apagada: o rascunho fica guardado e aparece ao abrir a nota
    } catch (e) { console.warn('Rascunho de nota não enviado agora', e); }
  }
  ntRenderItens();
}

// ---------- tempo real: avisos para js/sincronizacao.js ----------
window.gcNotasEco = function (ev) {
  if (!ev || ev.table !== 'notas' || !ev.new || ev.eventType === 'DELETE') return false;
  const id = ev.new.id;
  if (ntEcos[id] !== undefined && Number(ntEcos[id]) === Number(ev.new.versao)) { delete ntEcos[id]; return true; }
  return false;
};
window.addEventListener('resize', () => { if (NT.ed) ntDesenharCaixas(); });
window.gcNotasOcupado = function () {
  const ed = NT.ed;
  if (!ed) return false;
  if (ntDit) return true;
  if (ed.salvando) return true;
  return ed.sujo && !ed.conflito && Date.now() - (ed.tDigitou || 0) < 15000;
};

// ---------- tela no estilo Google Keep: menu lateral, caixa "Criar uma nota…" e cartões ----------
const ntSvg = d => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
const NT_IC = {
  notas: ntSvg('<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.1V17h6v-.2c0-.8.4-1.6 1-2.1A7 7 0 0 0 12 2z"/>'),
  sino: ntSvg('<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>'),
  lixeira: ntSvg('<path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3"/>'),
  pessoas: ntSvg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 5a3.5 3.5 0 0 1 0 6.5M18 14.5c2.1.8 3.5 2.8 3.5 5.5"/>'),
  tarefa: ntSvg('<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 12l3 3 5-6"/>'),
  mic: ntSvg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  letra: ntSvg('<path d="M6 17l6-13 6 13M8.5 12h7M4 21h16"/>'),
  paleta: ntSvg('<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.5-2.2-.6-1.3.2-2.3 1.5-2.3h2.5c2 0 3.5-1.5 3.5-3.8C21 7 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7.5" r="1"/><circle cx="15" cy="7.5" r="1"/>'),
  compartilhar: ntSvg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M19 8v6M16 11h6"/>'),
  mais: ntSvg('<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>'),
  desfazer: ntSvg('<path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/>'),
  refazer: ntSvg('<path d="M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3"/>')
};
const NT_AREAS = { minhas: 'Notas', lembretes: 'Lembretes', lixeira: 'Lixeira', usuarios: 'Usuários' };
function renderizarNotas() {
  const raiz = ntEl('notasLista');
  if (!raiz) return;
  if (!ntEl('nt2')) {
    raiz.innerHTML =
      '<div class="nt2" id="nt2">' +
        '<aside class="nt2-lado" id="ntLado"></aside>' +
        '<section class="nt2-lista">' +
          '<div class="nt2-criar" id="ntCriar">' +
            '<button type="button" class="nt2-criar-txt" onclick="ntNova()">Criar uma nota…</button>' +
            '<button type="button" class="nt2-ic" title="Nova lista de tarefas" aria-label="Nova lista de tarefas" onclick="ntNovaLista()">' + NT_IC.tarefa + '</button>' +
            '<button type="button" class="nt2-ic" title="Ditar uma nota" aria-label="Ditar uma nota" onclick="ntDitar()">' + NT_IC.mic + '</button>' +
          '</div>' +
          '<section class="nt2-editor" id="ntEditor"></section>' +
          '<div class="nt2-lista-cab" id="ntListaCab"></div>' +
          '<div class="nt2-itens" id="ntItens"></div>' +
        '</section>' +
      '</div>';
    if (NT.ed) ntMontarEditor(NT.ed); else ntEditorVazio();
  }
  ntRenderLado();
  ntRenderItens();
  ntSincronizarEditor();
  ntRecuperarRascunhos();
}
function ntRenderLado() {
  const el = ntEl('ntLado');
  if (!el) return;
  const botao = (area, icone, total) => '<button type="button" class="' + (NT.area === area ? 'ativo' : '') + '" onclick="ntVer(\'' + area + '\')" title="' + NT_AREAS[area] + '">' + icone + '<span>' + NT_AREAS[area] + '</span><b>' + total + '</b></button>';
  el.innerHTML = '<nav class="nt2-filtros">' +
      botao('minhas', NT_IC.notas, ntNotasDaArea('minhas').length) +
      botao('lembretes', NT_IC.sino, ntNotasDaArea('lembretes').length) +
      botao('lixeira', NT_IC.lixeira, ntNotasDaArea('lixeira').length) +
      (ntColegas().length ? botao('usuarios', NT_IC.pessoas, ntNotasUsuario('').length) : '') +
    '</nav>';
  const criar = ntEl('ntCriar');
  if (criar) criar.hidden = NT.area === 'lixeira' || NT.area === 'usuarios';
}
function ntVer(area) {
  NT.area = area; NT.pessoa = '';
  ntRenderLado(); ntRenderItens();
}
function ntVerUsuario(uid) { NT.pessoa = String(uid || ''); ntRenderItens(); }
function ntListaFiltrada() {
  const busca = pacNormaliza((ntEl('searchInput') || {}).value || '');
  const quando = (r) => String(r['Atualizado em'] || r['Criado em'] || '9999');   // recém-criada (ainda sem data do banco) fica no topo
  return ntNotasDaArea(NT.area)
    .filter(r => !busca || pacNormaliza(ntTitulo(r) + ' ' + (r['Nota'] || '')).includes(busca))
    .sort((a, b) => quando(b).localeCompare(quando(a)));
}
function ntRenderItens() {
  const el = ntEl('ntItens');
  if (!el) return;
  const cab = ntEl('ntListaCab');
  const lista = ntListaFiltrada();
  const usuarios = NT.area === 'usuarios';
  const pessoa = usuarios ? (ntColegas().find(c => String(c.id) === String(NT.pessoa)) || null) : null;
  if (cab) cab.innerHTML = (NT.area === 'minhas' ? '' : '<b>' + NT_AREAS[NT.area] + '</b>') +
    (usuarios ? '<select class="nt2-dono" onchange="ntVerUsuario(this.value)" title="Escolher o usuário"><option value="">Todos</option>' + ntColegas().map(c => '<option value="' + escaparAtributo(c.id) + '"' + (String(NT.pessoa) === String(c.id) ? ' selected' : '') + '>' + escaparHTML(c.nome || 'Colega') + ' (' + ntNotasUsuario(c.id).length + ')</option>').join('') + '</select>' : '') +
    (pessoa ? '<button type="button" class="nt2-nova-pessoa" onclick="ntNova(\'' + escaparAtributo(pessoa.id) + '\')">+ Nota para ' + escaparHTML(pessoa.nome || 'Colega') + '</button>' : '');
  const lix = NT.area === 'lixeira';
  const hoje = dataHojeISO();
  el.innerHTML = lista.map(r => {
    const id = escaparAtributo(r.ID);
    const sel = NT.ed && String(NT.ed.id) === String(r.ID);
    const resolvida = usuarios && !ntPodeEditar(r) && ntResolvidaLocal(r.ID);   // marca só deste navegador
    const feita = ntFeita(r) || resolvida;
    const d = converterParaISO(r['Data']);
    const chips = [];
    if (d) chips.push('<span class="nt2-chip' + (!feita && d < hoje ? ' atraso' : '') + '">' + ICONE_NOTA.relogio + escaparHTML(rotuloDataNota(r)) + '</span>');
    const tc = ntContaTarefas(r['Nota']);
    if (tc) chips.push('<span class="nt2-chip">☑ ' + tc.ok + '/' + tc.total + '</span>');
    const ag = String(r['Agendamento'] || '');
    if (ESTADOS_NOTA_PENDENTE.includes(ag)) chips.push('<span class="nt2-chip atraso">' + escaparHTML(ag) + '</span>');
    else if (ag) chips.push('<span class="nt2-chip ok">' + escaparHTML(ag) + '</span>');
    if (!ntMinha(r)) {
      chips.push('<span class="nt2-chip">De ' + escaparHTML(ntNomeColega(r['Criado por'])) + '</span>');
      if (!ntPodeEditar(r)) chips.push('<span class="nt2-chip">Só ver</span>');
      if (usuarios) {
        const dn = ntDestinosIds(r).filter(u => u !== String(r['Criado por'])).map(ntNomeColega);
        if (r['Equipe']) dn.unshift('Equipe');
        if (dn.length) chips.push('<span class="nt2-chip">Para: ' + escaparHTML(dn.join(', ')) + '</span>');
      }
    } else if (r['Equipe']) chips.push('<span class="nt2-chip">Equipe</span>');
    if (ntMinha(r)) { const cc = ntChipCompart(r.ID); if (cc) chips.push(cc); }
    if (ntLerRascunho(r.ID)) chips.push('<span class="nt2-chip rasc" title="Há alterações guardadas só neste aparelho">rascunho</span>');
    const acoes = lix && ntPodeEditar(r)
      ?'<div class="nt2-item-acoes"><button type="button" onclick="event.stopPropagation(); ntRestaurar(\'' + id + '\')">Restaurar</button><button type="button" class="perigo" onclick="event.stopPropagation(); ntExcluirDeVez(\'' + id + '\')">Excluir de vez</button></div>'
      : '';
    const check = lix ? '' : '<button type="button" class="nt2-feito' + (feita ? ' ok' : '') + '" title="' + (feita ? 'Reabrir' : 'Marcar como concluída') + '" onclick="event.stopPropagation(); ntAlternarFeita(\'' + id + '\')">' + (feita ? '✓' : '') + '</button>';
    const titulo = String(r['Título'] || '').trim();
    const corpo = String(r['Nota'] || '').trim();
    const pend = lix ? 0 : ntFaltaResponder(r);
    return '<div class="nt2-item nt2-cor' + (ntCorDe(r) === NT_COR_PADRAO ? ' sem-cor' : '') + (sel ? ' sel' : '') + (feita ? ' feita' : '') + '" style="--cor:' + ntCorDe(r) + '" role="button" tabindex="0" onclick="if(!event.target.closest(\'a\'))ntAbrir(\'' + id + '\')" onkeydown="if(event.key===\'Enter\')ntAbrir(\'' + id + '\')">' +
      check +
      (pend ? '<span class="nt2-pend" title="' + (pend === 1 ? '1 mensagem espera sua resposta' : pend + ' mensagens esperam sua resposta') + '" aria-label="' + pend + ' esperando resposta">' + (pend > 99 ? '99+' : pend) + '</span>' : '') +
      '<div class="nt2-item-txt">' +
        (titulo ? '<div class="nt2-item-tit">' + escaparHTML(titulo) + '</div>' : '') +
        (corpo ? '<div class="nt2-item-res nt2-ler">' + ntMarkdown(corpo) + '</div>' : (titulo ? '' : '<div class="nt2-item-res nt2-ler-vazio">Nota vazia</div>')) +
        (chips.length ? '<div class="nt2-item-chips">' + chips.join('') + '</div>' : '') +
        acoes +
      '</div></div>';
  }).join('') || '<div class="nt2-vazio">' + (pacNormaliza((ntEl('searchInput') || {}).value || '') ? 'Nenhuma nota encontrada.' : (lix ? 'A lixeira está vazia.' : 'Nenhuma nota por aqui.')) + '</div>';
  ntAtualizarBolinhaMenu();
}


// ---------- criação por texto: "@Ana texto" e agendamento por texto (nota de uma linha, sem título) ----------
function ntCriarPorTexto(texto) {
  // atalho: "@Ana texto" envia a nota para a Ana; "@Ana tarefa: texto" também atribui a tarefa a ela
  let colega = null, tarefa = false;
  const m = /^@(\S+)\s*([\s\S]*)$/.exec(texto);
  if (m) {
    colega = ntAcharColega(m[1]);
    if (!colega) return false;   // a nota continua aberta para corrigir o nome
    texto = m[2].trim();
    const mt = /^tarefa:\s*/i.exec(texto);
    if (mt) { tarefa = true; texto = texto.slice(mt[0].length).trim(); }
    if (!texto) { mostrarToast('Escreva o texto da nota depois do nome.'); return false; }
  }
  const lido = interpretarNota(texto);
  const campos = { 'Nota': texto, 'Data': lido.data || '', 'Horário': lido.hora || '', 'Cor': '' };
  if ((lido.data || lido.hora) && lido.texto) campos['Nota'] = lido.texto;
  criarNota(campos, colega ? (reg) => ntCompartirRapido(reg.ID, colega.id, tarefa) : null);
  return true;
}

// ---------- editor ----------
function editarNota(id) {
  const pag = ntEl('page-module');
  if (abaAtual !== 'Notas' || !pag || !pag.classList.contains('active')) abrirPagina('Notas');
  if (id) ntAbrir(id); else ntNova();
}
function ntNovoEd(id, novo, reg) {
  return {
    id: String(id), novo: novo, base: reg ? Number(reg['Versão']) || 1 : 1,
    campos: { 'Título': reg ? String(reg['Título'] || '') : '', 'Nota': reg ? String(reg['Nota'] || '') : '', 'Data': reg ? (converterParaISO(reg['Data']) || '') : '', 'Horário': reg ? normalizarHora(reg['Horário']) : '' },
    extra: {}, sujo: false, salvando: false, pendente: false, conflito: null, estado: '', timer: null, tDigitou: 0, modo: 'editar', tentativas: 0, orig: null
  };
}
function ntCriarEd(id, novo, reg) {
  const ed = ntNovoEd(id, novo, reg);
  ed.orig = Object.assign({}, ed.campos);   // conteúdo como está no banco (base para saber se houve conflito de texto)
  return ed;
}
function ntTrocarPara(ed) {
  const ant = NT.ed;
  if (ant && ant !== ed && (ant.sujo || ant.salvando)) ntSalvar(ant);   // salva a anterior antes de trocar
  if (ant && ant.timer) { clearTimeout(ant.timer); ant.timer = null; }
  NT.ed = ed;
  ntMontarEditor(ed);
  ntRenderItens();
}
// paraUid: nota nova já enviada a esse colega (botão "+ Nota para ..." da pessoa)
function ntNova(paraUid) {
  if (ntSoVer()) { mostrarToast('Você só pode ver as notas.'); return; }
  if (!paraUid && NT.area !== 'minhas') {   // a nota nova aparece em "Minhas notas"
    NT.area = 'minhas';
    ntRenderLado();
  }
  const ed = ntCriarEd(crypto.randomUUID(), true, null);
  if (paraUid) ed.paraPessoa = String(paraUid);
  ed.inline = !!ntEl('ntCriar') && !paraUid;   // abre no lugar da caixa "Criar uma nota…", como no Keep
  ed.segurar = !paraUid;   // só grava ao fechar: assim o "@Nome" e o agendamento por texto continuam valendo
  ntTrocarPara(ed);
  const t = ntEl('ntTexto'); if (t) t.focus();
}
function ntNovaLista() {
  ntNova();
  const t = ntEl('ntTexto');
  if (!t) return;
  t.value = '☐ ';
  t.focus();
  t.setSelectionRange(2, 2);
  ntDigitou(); ntAjustarAltura();
}
function ntAbrir(id) {
  if (String(id).startsWith('tmp-')) { mostrarToast('Aguarde um instante, a nota ainda está sendo salva.'); return; }
  if (NT.ed && String(NT.ed.id) === String(id)) { ntMostrarEditorCelular(); return; }
  const reg = ntPorId(id);
  if (!reg) { mostrarToast('Nota não encontrada.'); return; }
  const ed = ntCriarEd(id, false, reg);
  const rasc = ntLerRascunho(id);
  if (rasc && !ntMesmoConteudo(reg, rasc.campos)) {
    if (Number(rasc.base) === ed.base) { ed.campos = Object.assign({}, ed.campos, rasc.campos); ed.sujo = true; }   // continua de onde parou
    else ed.conflito = { tipo: 'rascunho', remoto: reg, meu: rasc.campos };
  } else if (rasc) ntLimparRascunho(id);
  ed.modo = 'editar';   // clicar na nota já abre para editar (quem só vê cai em leitura, em ntMontarEditor)
  ntTrocarPara(ed);
  if (ed.sujo) ntAgendarSalvar(ed, 300);
}
function ntEditorVazio() {
  const el = ntEl('ntEditor');
  if (!el) return;
  ntEl('nt2').classList.remove('com-editor', 'inline');   // fecha a janela da nota
  ntDitarParar();
  el.innerHTML = '';
}
function ntMostrarEditorCelular() { const n = ntEl('nt2'); if (n) n.classList.add('com-editor'); }
function ntMontarEditor(ed) {
  const el = ntEl('ntEditor');
  if (!el) return;
  const reg = ntPorId(ed.id);
  const lix = reg && ntNaLixeira(reg);
  const ro = ntSoVer() || lix;
  const feita = reg ? ntFeita(reg) : false;
  const hn = ed.campos['Horário'] ? String(ed.campos['Horário']).replace('h', ':') : '';
  const btn = (acao, rot, titulo) => '<button type="button" onmousedown="event.preventDefault()" onclick="ntFormatar(\'' + acao + '\')" title="' + titulo + '">' + rot + '</button>';
  const ic = (icone, titulo, acao, extra) => '<button type="button" class="nt2-ic" title="' + titulo + '" aria-label="' + titulo + '" onmousedown="event.preventDefault()" onclick="' + acao + '"' + (extra || '') + '>' + icone + '</button>';
  el.innerHTML =
    '<div class="nt2-ed nt2-cor' + (ro ? ' so-ver' : '') + '" id="ntJanela" role="dialog" aria-label="Nota" style="--cor:' + ntCorDoEditor(ed) + '">' +
      '<div id="ntConflito"></div>' +
      (lix ? '<div class="nt2-aviso">Esta nota está na lixeira. Restaure para editar.</div>' : '') +
      '<div id="ntResumo"></div>' +
      '<div id="ntCompart"></div>' +
      '<div id="ntAgenda"></div>' +
      '<input type="text" id="ntTitulo" class="nt2-titulo" maxlength="200" placeholder="Título" autocomplete="off"' + (ro ? ' readonly' : '') + ' oninput="ntDigitou()" onblur="ntSalvar()" onkeydown="if(event.key===\'Enter\'){event.preventDefault();ntModo(\'editar\', true);}">' +
      '<div class="nt2-tw" id="ntTw">' +
        '<div class="nt2-mir nt2-texto" id="ntMir" aria-hidden="true"></div>' +
        '<textarea id="ntTexto" class="nt2-texto" placeholder="Criar uma nota…"' + (ro ? ' readonly' : '') + ' oninput="ntAutoCaixa(this); ntDigitou(); ntAjustarAltura()" onblur="ntSalvar()" onkeydown="ntTecla(event)"></textarea>' +
        '<div class="nt2-ov" id="ntOv"></div>' +
      '</div>' +
      '<div id="ntLer" class="nt2-ler" onclick="ntCliqueLer(event)"></div>' +
      '<div class="nt2-meta">' +
        '<span class="nt2-quando" id="ntLembreteCampos" hidden>' +
          '<input type="date" id="ntData" title="A nota aparece no Hoje a partir desta data"' + (ro ? ' disabled' : '') + ' onchange="ntDigitou(true); ntMostrarLembrete()">' +
          '<input type="time" id="ntHora"' + (ro ? ' disabled' : '') + ' onchange="ntDigitou(true); ntMostrarLembrete()">' +
          (ro ? '' : '<button type="button" class="nt2-quando-x" onclick="ntTirarLembrete()" title="Tirar o lembrete" aria-label="Tirar o lembrete">×</button>') +
        '</span>' +
        '<span class="nt2-estado" id="ntEstado"></span>' +
        '<span class="nt2-datas" id="ntDatas"></span>' +
      '</div>' +
      (ro ? '' : '<div class="nt2-cores" id="ntCores" role="radiogroup" aria-label="Cor da nota" hidden>' + NT_CORES.map(([c, nome]) =>
        '<button type="button" role="radio" style="--cor:' + c + '" data-cor="' + c + '" title="' + nome + '" aria-label="' + nome + '" onclick="ntMudarCor(\'' + c + '\')"></button>').join('') + '</div>') +
      (ro ? '' :
      '<div class="nt2-barra" id="ntBarra" hidden>' +
        btn('negrito', '<b>B</b>', 'Negrito (Ctrl+B)') + btn('italico', '<i>I</i>', 'Itálico (Ctrl+I)') + btn('titulo', 'T', 'Título de seção') +
        '<span class="sep"></span>' +
        btn('lista', '•', 'Lista') + btn('numerada', '1.', 'Lista numerada') + btn('tarefa', '☐', 'Lista de tarefas') +
        '<span class="sep"></span>' + btn('link', '🔗', 'Link (Ctrl+K)') +
        '<button type="button" class="nt2-modo" id="ntBtnModo" onclick="ntModo(NT.ed && NT.ed.modo === \'ler\' ? \'editar\' : \'ler\', true)"></button>' +
      '</div>') +
      '<div class="nt2-rodape">' +
        (lix ? '<button type="button" class="nt2-txt-bt" onclick="ntRestaurar(\'' + escaparAtributo(ed.id) + '\')">Restaurar</button>' : '') +
        (ro ? '' :
          ic(NT_IC.letra, 'Formatação', 'ntMostrarFaixa(\'ntBarra\')') +
          ic(NT_IC.paleta, 'Cor da nota', 'ntMostrarFaixa(\'ntCores\')') +
          ic(NT_IC.sino, 'Lembrete: escolher data e hora', 'ntAbrirLembrete()', ' id="ntBtnRelogio"') +
          (!reg || ntMinha(reg) ? ic(NT_IC.compartilhar, 'Compartilhar ou atribuir tarefa', 'ntBotaoCompartilhar()') : '') +
          ic(NT_IC.mic, 'Ditar (diga “título …” e depois o assunto)', 'ntDitar()', ' id="ntBtnDitar"') +
          '<span class="nt2-mais">' + ic(NT_IC.mais, 'Mais opções', 'ntMostrarFaixa(\'ntMaisMenu\')') +
            '<span class="nt2-mais-menu" id="ntMaisMenu" hidden>' +
              '<button type="button" id="ntBtnFeita" onclick="ntBotaoConcluir()">' + (feita ? ICONE_NOTA.desfazer : ICONE_NOTA.ok) + '<span>' + (feita ? 'Reabrir' : 'Concluir') + '</span></button>' +
              '<button type="button" onclick="ntMoverLixeira()">' + ICONE_NOTA.lixo + '<span>Mover para a lixeira</span></button>' +
            '</span></span>' +
          ic(NT_IC.desfazer, 'Desfazer', 'ntHistorico(-1)') +
          ic(NT_IC.refazer, 'Refazer', 'ntHistorico(1)')) +
        '<button type="button" class="nt2-txt-bt nt2-fechar" onclick="ntFechar()">Fechar</button>' +
      '</div>' +
      '<div id="ntConversa"></div>' +
    '</div>';
  ntEl('ntTitulo').value = ed.campos['Título'];
  ntEl('ntTexto').value = ntParaVisual(ed.campos['Nota']);
  ntEl('ntData').value = ed.campos['Data'] || '';
  ntEl('ntHora').value = hn;
  ntMostrarLembrete();
  ntEl('nt2').classList.add('com-editor');
  ntEl('nt2').classList.toggle('inline', !!ed.inline);
  ntDitarParar();
  if (!ed.hist) { ed.hist = [{ t: ntEl('ntTitulo').value, n: ntEl('ntTexto').value }]; ed.hpos = 0; ed.hEm = 0; }
  if (ro) ed.modo = 'ler';
  ntModo(ed.modo);
  ntAtualizarExtras(ed);
  ntMostrarConflito(ed);
  ntEstado(ed, ed.sujo ? 'pendente' : (ed.estado === 'salvo' ? 'salvo' : ''));
  ntCvPararMic();
  NT.cvResp = null; NT.cvEd = null;
  ntRenderConversa();
  if (!ed.novo && ntConversaVale(reg)) ntCarregarConversa(ed.id);
}
// Lembrete (data e hora): fica só o reloginho; os campos aparecem ao clicar nele ou quando a nota já tem data
function ntMostrarLembrete(abrir) {
  const q = ntEl('ntLembreteCampos'), b = ntEl('ntBtnRelogio');
  if (!q || !b) return;
  const tem = !!(ntEl('ntData').value || ntEl('ntHora').value);
  q.hidden = !(tem || abrir);
  b.classList.toggle('ativo', tem);
  b.setAttribute('aria-expanded', String(!q.hidden));
}
function ntAbrirLembrete() {
  const q = ntEl('ntLembreteCampos');
  if (!q) return;
  ntMostrarLembrete(q.hidden);
  if (!q.hidden) ntEl('ntData').focus();
}
function ntTirarLembrete() {
  if (ntSoVer()) return;
  ntEl('ntData').value = '';
  ntEl('ntHora').value = '';
  ntMostrarLembrete();
  ntDigitou(true);
}
function ntAtualizarExtras(ed) {
  const reg = ntPorId(ed.id);
  const ag = ntEl('ntAgenda');
  if (ag) ag.innerHTML = reg ? htmlAgendamentoNota(reg, escaparAtributo(reg.ID)) : '';
  const rs = ntEl('ntResumo');
  if (rs) rs.innerHTML = ntHtmlResumoCompart(reg);
  const ds = ntEl('ntDatas');
  if (ds) ds.textContent = reg && reg['Criado em'] ? 'Criada ' + ntQuando(reg['Criado em']) + (reg['Texto editado em'] ? ' · editada ' + ntQuando(reg['Texto editado em']) : '') : (ed.novo ? 'Nota nova' : '');
  ntPintarJanela(ed);
}
// ---------- conversa da nota: a nota é o assunto e as falas vêm abaixo (tabela notas_respostas) ----------
// Só notas de texto (lista de tarefas não tem conversa). Cada pessoa edita e apaga só a própria fala.
function ntConversaVale(reg) { return !!reg && !ntEhLista(reg) && !ntApagada(reg) && !String(reg.ID).startsWith('tmp-'); }
// As falas de todas as notas ficam em dados['_falas'] (carregadas junto com as notas e atualizadas em tempo real)
function ntFalas(id) {
  return (dados['_falas'] || []).filter(f => String(f.nota_id) === String(id))
    .sort((a, b) => String(a.criado_em).localeCompare(String(b.criado_em)));
}
function ntGuardarFalas(id, falas) {
  dados['_falas'] = (dados['_falas'] || []).filter(f => String(f.nota_id) !== String(id)).concat(falas);
}
// ---------- "falta responder": bolinha vermelha na lista e no menu ----------
// Regra: a nota fica pendente para mim enquanto a última mensagem da conversa for de outra pessoa.
// Título ou texto da nota contam como a primeira mensagem do autor (nota vazia não conta); as falas vêm depois.
// Abrir a nota não tira a bolinha: só responder (ou concluir a nota). O número é quantas mensagens seguidas esperam resposta.
function ntEnvolvido(r) {
  if (ntMinha(r) || ntNaCompartilhadas(r)) return true;
  return (dados['_tarefas'] || []).some(t => String(t.nota_id) === String(r.ID) && String(t.responsavel_id) === ntEu());
}
function ntFaltaResponder(r) {
  const eu = ntEu();
  if (!r || !eu || ntApagada(r) || ntArquivada(r) || ntFeita(r) || !ntConversaVale(r) || !ntEnvolvido(r)) return 0;
  const seq = ntFalas(r.ID).map(f => String(f.autor_id));
  if (String(r['Título'] || '').trim() || String(r['Nota'] || '').trim()) seq.unshift(ntMinha(r) ? eu : String(r['Criado por']));
  let n = 0;
  for (let i = seq.length - 1; i >= 0 && seq[i] !== eu; i--) n++;
  return n;
}
// Bolinha no botão "Notas" do menu: quantas notas esperam resposta minha
function ntAtualizarBolinhaMenu() {
  const b = document.getElementById('badgeNotas');
  if (!b) return;
  const n = (dados['Notas'] || []).reduce((s, r) => s + (ntFaltaResponder(r) ? 1 : 0), 0);
  b.textContent = n > 99 ? '99+' : String(n);
  b.style.display = n ? 'inline-flex' : 'none';
}
// toda vez que o app recarrega os dados (inclusive em tempo real), a bolinha do menu acompanha
(function () {
  const adOrig = window.atualizarDashboard;
  if (typeof adOrig !== 'function') return;
  window.atualizarDashboard = function () {
    const r = adOrig.apply(this, arguments);
    try { ntAtualizarBolinhaMenu(); } catch (e) { /* a bolinha é só um aviso */ }
    return r;
  };
})();
async function ntCarregarConversa(id) {
  try {
    const r = await window.gcSb.from('notas_respostas').select('*').eq('nota_id', id).order('criado_em', { ascending: true });
    if (r.error) throw r.error;
    ntGuardarFalas(id, r.data || []);
    if (NT.ed && String(NT.ed.id) === String(id)) NT.respErro = false;
  } catch (e) {
    console.error('Erro ao carregar a conversa', e);
    if (NT.ed && String(NT.ed.id) === String(id)) NT.respErro = true;
  }
  if (NT.ed && String(NT.ed.id) === String(id)) ntRenderConversa();
}
// ---------- conversa instantânea: aviso rápido entre os aparelhos e "está digitando…" ----------
// O aviso (broadcast do Supabase) leva só os códigos da nota e do usuário, nunca o texto.
// Quem recebe busca a conversa no banco, com as permissões de sempre.
let ntCanal = null, ntCanalOk = false, ntDigEnviado = 0, ntDigTimer = null;
const ntDig = {};   // nota -> { usuário: até quando mostrar }
if (window.gcSessao) window.gcSessao.then(() => {
  const sb = window.gcSb;
  if (!sb || !sb.channel) return;
  try {
    ntCanal = sb.channel('gc-conversa')
      .on('broadcast', { event: 'fala' }, m => ntReceberFala(m.payload || {}))
      .on('broadcast', { event: 'digitando' }, m => ntReceberDigitando(m.payload || {}));
    ntCanal.subscribe(st => { ntCanalOk = (st === 'SUBSCRIBED'); });
  } catch (e) { console.error('Conversa ao vivo indisponível', e); }
});
function ntAvisar(evento, notaId, extra) {
  if (!ntCanal || !ntCanalOk) return;
  try { ntCanal.send({ type: 'broadcast', event: evento, payload: Object.assign({ nota_id: String(notaId), autor_id: ntEu() }, extra || {}) }); }
  catch (e) { /* o aviso é só um atalho: a sincronização normal continua */ }
}
// busca de novo só esta conversa e acompanha na lista e na bolinha do menu
async function ntAtualizarConversa(id) {
  const l = ntEl('ntCvLista');
  const noFim = !!l && l.scrollHeight - l.scrollTop - l.clientHeight < 40;
  await ntCarregarConversa(id);
  if (noFim && NT.ed && String(NT.ed.id) === String(id)) l.scrollTop = l.scrollHeight;
  ntRenderItens();
  ntAtualizarBolinhaMenu();
}
function ntReceberFala(p) {
  if (!p.nota_id || !ntPorId(p.nota_id)) return;
  if (ntDig[p.nota_id]) delete ntDig[p.nota_id][p.autor_id];
  ntMostrarDigitando();
  ntAtualizarConversa(p.nota_id);
}
// aviso do banco sobre uma fala (chamado por sincronizacao.js): evita recarregar o sistema inteiro
window.gcNotasFala = function (ev) {
  if (!ev || ev.table !== 'notas_respostas') return false;
  const fala = ev.eventType === 'DELETE'
    ? (dados['_falas'] || []).find(f => ev.old && String(f.id) === String(ev.old.id))
    : ev.new;
  if (!fala) return ev.eventType === 'DELETE';   // já saiu da tela
  if (!ntPorId(fala.nota_id)) return false;
  ntAtualizarConversa(fala.nota_id);
  return true;
};
function ntCvDigitando() {
  const ed = NT.ed, ta = ntEl('ntCvTexto');
  if (!ed || !ta) return;
  if (!ta.value.trim()) {
    if (ntDigEnviado) { ntDigEnviado = 0; ntAvisar('digitando', ed.id, { parou: true }); }
    return;
  }
  if (Date.now() - ntDigEnviado < 2000) return;
  ntDigEnviado = Date.now();
  ntAvisar('digitando', ed.id);
}
function ntReceberDigitando(p) {
  if (!p.nota_id || !p.autor_id || String(p.autor_id) === ntEu() || !ntPorId(p.nota_id)) return;
  const quem = ntDig[p.nota_id] || (ntDig[p.nota_id] = {});
  if (p.parou) delete quem[p.autor_id];
  else quem[p.autor_id] = Date.now() + 4000;
  ntMostrarDigitando();
}
function ntMostrarDigitando() {
  const el = ntEl('ntCvDig');
  clearTimeout(ntDigTimer);
  if (!el || !NT.ed) return;
  const quem = ntDig[NT.ed.id] || {}, agora = Date.now();
  const ids = Object.keys(quem).filter(a => quem[a] > agora);
  el.textContent = !ids.length ? '' : ids.map(ntNomeColega).join(' e ') + (ids.length > 1 ? ' estão digitando…' : ' está digitando…');
  if (ids.length) ntDigTimer = setTimeout(ntMostrarDigitando, 1000);
}
function ntRenderConversa() {
  const box = ntEl('ntConversa'), ed = NT.ed;
  if (!box || !ed) return;
  const reg = ntPorId(ed.id);
  if (ed.novo || !ntConversaVale(reg)) { box.innerHTML = ''; return; }
  if (!ntEl('ntCvLista')) {
    box.innerHTML = '<div class="nt2-cv"><div class="nt2-cv-tit">Conversa</div><div id="ntCvLista" class="nt2-cv-lista"></div>' +
      '<div id="ntCvDig" class="nt2-cv-dig" aria-live="polite"></div>' +
      '<div id="ntCvCita" class="nt2-cv-cita"></div>' +
      (document.body.classList.contains('gc-ro') ? '' :
      '<div class="nt2-cv-form"><textarea id="ntCvTexto" rows="1" placeholder="Escreva uma resposta…" oninput="this.style.height=\'auto\';this.style.height=Math.min(this.scrollHeight,140)+\'px\';ntCvDigitando()" onkeydown="if(event.key===\'Enter\'&&(event.ctrlKey||event.metaKey)){event.preventDefault();ntEnviarFala();}"></textarea>' +
      '<button type="button" id="ntCvMic" class="nt2-cv-mic" onclick="ntCvMic()" title="Falar (vira texto)" aria-label="Falar">🎤</button>' +
      '<button type="button" class="nt2-cv-env" onclick="ntEnviarFala()">Enviar</button></div>') +
      '</div>';
  }
  const falas = ntFalas(ed.id), eu = ntEu();
  const nomeDe = f => String(f.autor_id) === eu ? 'Você' : ntNomeColega(f.autor_id);
  const lista = ntEl('ntCvLista');
  // se chegar mensagem enquanto edito uma fala minha, o que já digitei na edição não se perde
  const emEd = ntEl('ntCvEdTexto');
  const rascEd = emEd && emEd.dataset.fala === NT.cvEd ? { v: emEd.value, foco: document.activeElement === emEd } : null;
  lista.innerHTML = NT.respErro ? '<p class="nt2-cv-vazio">Não foi possível carregar a conversa.</p>'
    : !falas.length ? '<p class="nt2-cv-vazio">Nenhuma resposta ainda.</p>'
    : falas.map(f => {
      const meu = String(f.autor_id) === eu, id = escaparAtributo(f.id);
      const cit = f.resposta_a ? falas.find(x => String(x.id) === String(f.resposta_a)) : null;
      const corpo = NT.cvEd === String(f.id)
        ? '<textarea id="ntCvEdTexto" data-fala="' + id + '" class="nt2-cv-edit" rows="2">' + escaparHTML(f.texto) + '</textarea><div class="nt2-fala-rod"><button type="button" onclick="ntSalvarFala(\'' + id + '\')">Salvar</button><button type="button" onclick="ntEditarFala(null)">Cancelar</button></div>'
        : '<div class="nt2-fala-txt">' + escaparHTML(f.texto) + '</div>' +
          '<div class="nt2-fala-rod"><span>' + escaparHTML(ntQuando(f.criado_em)) + (f.editado_em ? ' · editada ' + escaparHTML(ntQuando(f.editado_em)) : '') + '</span>' +
          (document.body.classList.contains('gc-ro') ? '' : '<button type="button" onclick="ntResponderFala(\'' + id + '\')">Responder</button>') +
          (meu && !document.body.classList.contains('gc-ro') ? '<button type="button" onclick="ntEditarFala(\'' + id + '\')">Editar</button><button type="button" onclick="ntApagarFala(\'' + id + '\')">Apagar</button>' : '') + '</div>';
      return '<div class="nt2-fala ' + (meu ? 'minha' : 'outra') + '">' +
        (meu ? '' : '<b class="nt2-fala-nome">' + escaparHTML(nomeDe(f)) + '</b>') +
        (f.resposta_a ? '<div class="nt2-fala-cit">' + (cit ? '<b>' + escaparHTML(nomeDe(cit)) + '</b> ' + escaparHTML(cit.texto.length > 90 ? cit.texto.slice(0, 90) + '…' : cit.texto) : 'Fala apagada') + '</div>' : '') +
        corpo + '</div>';
    }).join('');
  const novoEd = ntEl('ntCvEdTexto');
  if (rascEd && novoEd) { novoEd.value = rascEd.v; if (rascEd.foco) novoEd.focus(); }
  ntMostrarDigitando();
  const cita = ntEl('ntCvCita');
  if (cita) {
    const alvo = NT.cvResp ? falas.find(x => String(x.id) === String(NT.cvResp)) : null;
    if (NT.cvResp && !alvo) NT.cvResp = null;
    cita.innerHTML = alvo ? 'Respondendo a <b>' + escaparHTML(nomeDe(alvo)) + '</b>: ' + escaparHTML(alvo.texto.length > 70 ? alvo.texto.slice(0, 70) + '…' : alvo.texto) + ' <button type="button" onclick="ntResponderFala(null)" aria-label="Cancelar resposta">×</button>' : '';
  }
}
function ntResponderFala(id) {
  NT.cvResp = id;
  ntRenderConversa();
  const ta = ntEl('ntCvTexto'); if (ta && id) ta.focus();
}
function ntEditarFala(id) {
  NT.cvEd = id;
  ntRenderConversa();
  const ta = ntEl('ntCvEdTexto'); if (ta) ta.focus();
}
function ntAtualizarFalaLocal(f) {
  const id = String(NT.ed.id);
  ntGuardarFalas(id, ntFalas(id).map(x => String(x.id) === String(f.id) ? f : x));
}
async function ntEnviarFala() {
  const ed = NT.ed, ta = ntEl('ntCvTexto');
  if (!ed || !ta) return;
  const texto = ta.value.trim();
  if (!texto) return;
  if (!navigator.onLine) { mostrarToast('Sem internet. Tente de novo quando voltar.'); return; }
  const id = ed.id;
  try {
    const r = await window.gcSb.from('notas_respostas').insert({ id: crypto.randomUUID(), nota_id: id, texto: texto, resposta_a: NT.cvResp || null }).select('*').maybeSingle();
    if (r.error) throw r.error;
    if (r.data) ntGuardarFalas(id, ntFalas(id).filter(f => String(f.id) !== String(r.data.id)).concat([r.data]));
    NT.cvResp = null;
    ntDigEnviado = 0;
    ntAvisar('fala', id);
    ntRenderItens();   // minha resposta tira a bolinha desta nota
    if (NT.ed && String(NT.ed.id) === String(id)) {
      ta.value = ''; ta.style.height = 'auto';
      ntRenderConversa();
      const l = ntEl('ntCvLista'); if (l) l.scrollTop = l.scrollHeight;
    }
  } catch (e) {
    console.error('Erro ao enviar a fala', e);
    mostrarToast('Não foi possível enviar a resposta. Confira a conexão e tente de novo.');
  }
}
async function ntSalvarFala(fid) {
  const ta = ntEl('ntCvEdTexto'), ed = NT.ed;
  if (!ta || !ed) return;
  const texto = ta.value.trim();
  if (!texto) { mostrarToast('A resposta não pode ficar vazia.'); return; }
  const atual = ntFalas(ed.id).find(x => String(x.id) === String(fid));
  if (atual && atual.texto === texto) { ntEditarFala(null); return; }
  try {
    const r = await window.gcSb.from('notas_respostas').update({ texto: texto }).eq('id', fid).select('*').maybeSingle();
    if (r.error) throw r.error;
    if (r.data) ntAtualizarFalaLocal(r.data);
    NT.cvEd = null;
    ntAvisar('fala', ed.id);
    ntRenderConversa();
  } catch (e) {
    console.error('Erro ao editar a fala', e);
    mostrarToast('Não foi possível salvar a edição. Confira a conexão e tente de novo.');
  }
}
async function ntApagarFala(fid) {
  const ed = NT.ed;
  if (!ed || !confirm('Apagar esta resposta?')) return;
  try {
    const r = await window.gcSb.from('notas_respostas').delete().eq('id', fid);
    if (r.error) throw r.error;
    ntGuardarFalas(ed.id, ntFalas(ed.id).filter(x => String(x.id) !== String(fid)));
    ntAvisar('fala', ed.id);
    ntRenderConversa();
    ntRenderItens();
  } catch (e) {
    console.error('Erro ao apagar a fala', e);
    mostrarToast('Não foi possível apagar a resposta.');
  }
}
// Microfone dentro da conversa: transcreve a fala, passa pelo corretor (gcCorrigirTexto) e deixa no campo para enviar. Não guarda áudio.
let ntRec = null;
function ntCvPararMic() { if (ntRec) { try { ntRec.stop(); } catch (e) { /* já parou */ } } }
function ntCvMic() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const ta = ntEl('ntCvTexto');
  if (!ta) return;
  if (!SR) { mostrarToast('Este navegador não reconhece voz. Use o Chrome ou o Edge.'); return; }
  if (ntRec) { ntCvPararMic(); return; }
  const base = ta.value.trim();
  let falado = '', timer = null;
  const rec = new SR();
  rec.lang = 'pt-BR'; rec.continuous = true; rec.interimResults = true;
  const parar = ms => { clearTimeout(timer); timer = setTimeout(() => { try { rec.stop(); } catch (e) { /* já parou */ } }, ms); };
  rec.onresult = e => {
    falado = Array.from(e.results).map(r => r[0].transcript).join(' ').replace(/\s+/g, ' ').trim();
    ta.value = (base ? base + ' ' : '') + falado;
    ntCvDigitando();
    parar(2500);   // 2,5 s de silêncio encerra
  };
  rec.onerror = e => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') mostrarToast('Microfone bloqueado. Permita o microfone para este site no navegador.');
    else if (e.error === 'audio-capture') mostrarToast('Não encontrei um microfone.');
  };
  rec.onend = () => {
    clearTimeout(timer); ntRec = null;
    const b = ntEl('ntCvMic'); if (b) b.classList.remove('ouvindo');
    const t = ntEl('ntCvTexto');
    if (!t) return;
    if (falado) {
      const c = typeof window.gcCorrigirTexto === 'function' ? window.gcCorrigirTexto(falado) : falado;
      t.value = (base ? base + ' ' : '') + c;
      t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 140) + 'px';
    }
    t.focus();
  };
  try { rec.start(); } catch (e) { return; }
  ntRec = rec;
  const b = ntEl('ntCvMic'); if (b) b.classList.add('ouvindo');
  parar(6000);   // se ninguém falar em 6 s, encerra
}
// ---------- resumo: com quem a nota foi compartilhada e status da tarefa (só para o dono) ----------
function ntDadosCompart(id) {
  return {
    comp: (dados['_compartilhamentos'] || []).filter(c => String(c.nota_id) === String(id)),
    tar: (dados['_tarefas'] || []).find(t => String(t.nota_id) === String(id)) || null
  };
}
function ntHtmlResumoCompart(reg) {
  if (!reg || !ntMinha(reg) || ntApagada(reg)) return '';
  const { comp, tar } = ntDadosCompart(reg.ID);
  if (!comp.length && !tar) return '<div class="nt2-resumo">Não compartilhada. Use o botão Compartilhar para enviar a um colega.</div>';
  const partes = [];
  if (comp.length) partes.push('<span>Compartilhada com: ' + comp.map(c => escaparHTML(ntNomeColega(c.usuario_id)) + '').join(', ') + '</span>');
  if (tar) {
    const sit = tar.situacao || 'pendente';
    partes.push('<span>Tarefa para ' + escaparHTML(ntNomeColega(tar.responsavel_id)) + ': ' + escaparHTML(NT_SITUACOES[sit] || 'Pendente') +
      (tar.prazo ? ' · prazo ' + escaparHTML(String(tar.prazo).split('-').reverse().join('/')) : '') + '</span>');
  }
  return '<div class="nt2-resumo">' + partes.join('<br>') + '</div>';
}
// Selo do cartão na lista (só para o dono)
function ntChipCompart(id) {
  const { comp, tar } = ntDadosCompart(id);
  let h = '';
  if (comp.length) h += '<span class="nt2-chip">Para ' + (comp.length > 1 ? comp.length + ' pessoas' : '1 pessoa') + '</span>';
  if (tar) {
    const sit = tar.situacao || 'pendente';
    h += '<span class="nt2-chip' + (sit === 'concluida' ? ' ok' : '') + '">Tarefa: ' + escaparHTML(NT_SITUACOES[sit] || 'Pendente') + '</span>';
  }
  return h;
}
// ---------- compartilhar e atribuir tarefa (só o dono da nota) ----------
// Abre/fecha o painel dentro da janela. Grava em notas_compartilhamentos e notas_tarefas.
function ntAbrirCompartilhar() {
  const ed = NT.ed;
  if (!ed || ed.novo || ntSoVer()) return;
  const reg = ntPorId(ed.id);
  if (!reg || !ntMinha(reg) || ntApagada(reg)) return;
  const box = ntEl('ntCompart');
  if (!box) return;
  if (ed.compartAberto && box.innerHTML) { ed.compartAberto = false; box.innerHTML = ''; return; }
  const colegas = (dados['_colegas'] || []).filter(c => String(c.id) !== ntEu());
  if (!colegas.length) { mostrarToast('Não há outros colegas cadastrados.'); return; }
  ed.compartAberto = true;
  const comp = (dados['_compartilhamentos'] || []).filter(c => String(c.nota_id) === String(ed.id));
  const tar = (dados['_tarefas'] || []).find(t => String(t.nota_id) === String(ed.id));
  const linhas = colegas.map(c => {
    const m = comp.find(x => String(x.usuario_id) === String(c.id));
    const uid = escaparAtributo(c.id);
    return '<div class="nt2-cmp-linha"><label><input type="checkbox" data-cmp-user="' + uid + '"' + (m ? ' checked' : '') + '> ' + escaparHTML(c.nome || 'Colega') + '</label></div>';
  }).join('');
  const opts = '<option value="">Ninguém</option>' + colegas.map(c =>
    '<option value="' + escaparAtributo(c.id) + '"' + (tar && String(tar.responsavel_id) === String(c.id) ? ' selected' : '') + '>' + escaparHTML(c.nome || 'Colega') + '</option>').join('');
  box.innerHTML = '<div class="nt2-compart" id="ntCompartBox">' +
    '<p class="nt2-cmp-tit">Compartilhar esta nota com</p>' + linhas +
    '<p class="nt2-cmp-tit">Atribuir como tarefa a</p><select id="ntCmpTarefa">' + opts + '</select>' +
    '<div class="nt2-cmp-acoes"><button type="button" id="ntCmpSalvar" onclick="ntSalvarCompartilhar()">Salvar</button><button type="button" onclick="ntAbrirCompartilhar()">Cancelar</button></div>' +
    '</div>';
}
async function ntSalvarCompartilhar() {
  const ed = NT.ed;
  const box = ntEl('ntCompartBox');
  if (!ed || !box || ntSoVer()) return;
  const id = ed.id;
  const escolhidos = {};   // id do colega -> pode_editar
  box.querySelectorAll('input[data-cmp-user]').forEach(i => {
    if (!i.checked) return;
    escolhidos[i.getAttribute('data-cmp-user')] = true;   // sem "ver/editar": quem recebe tem acesso (o texto só o dono altera, regra do banco)
  });
  const tarSel = ntEl('ntCmpTarefa') ? ntEl('ntCmpTarefa').value : '';
  const btn = ntEl('ntCmpSalvar');
  if (btn) btn.disabled = true;
  try {
    await ntGravarCompart(id, escolhidos, tarSel);
    ed.compartAberto = false;
    const painel = ntEl('ntCompart'); if (painel) painel.innerHTML = '';
    ntRenderLado();
    ntRenderItens();
    ntAtualizarExtras(ed);
    mostrarToast('Compartilhamento salvo.');
  } catch (e) {
    console.error('Erro ao salvar compartilhamento', e);
    mostrarToast('Não foi possível salvar o compartilhamento. Confira a conexão e tente de novo.');
    if (btn) btn.disabled = false;
  }
}
// Grava quem recebe a nota e se é tarefa (usado pelo painel e pelos atalhos). escolhidos: id do colega -> pode_editar
async function ntGravarCompart(id, escolhidos, tarSel) {
  const sb = window.gcSb;
  if (!navigator.onLine) throw new Error('Sem internet');
  // 1) compartilhamentos: remove os desmarcados, libera os antigos que eram só leitura e acrescenta os novos
    const atuais = (dados['_compartilhamentos'] || []).filter(c => String(c.nota_id) === String(id));
    for (const c of atuais) {
      if (Object.prototype.hasOwnProperty.call(escolhidos, String(c.usuario_id))) continue;
      const r = await sb.from('notas_compartilhamentos').delete().eq('nota_id', id).eq('usuario_id', c.usuario_id);
      if (r.error) throw r.error;
    }
    const mantidos = [];
    for (const uid of Object.keys(escolhidos)) {
      const antes = atuais.find(c => String(c.usuario_id) === uid);
      if (antes) {
        if (!!antes.pode_editar === escolhidos[uid]) { mantidos.push(antes); continue; }
        const r = await sb.from('notas_compartilhamentos').update({ pode_editar: escolhidos[uid] }).eq('nota_id', id).eq('usuario_id', uid).select('*').maybeSingle();
        if (r.error) throw r.error;
        mantidos.push(r.data || Object.assign({}, antes, { pode_editar: escolhidos[uid] }));
      } else {
        const r = await sb.from('notas_compartilhamentos').insert({ nota_id: id, usuario_id: uid, pode_editar: escolhidos[uid] }).select('*').maybeSingle();
        if (r.error) throw r.error;
        mantidos.push(r.data || { nota_id: id, usuario_id: uid, pode_editar: escolhidos[uid] });
      }
    }
    dados['_compartilhamentos'] = (dados['_compartilhamentos'] || []).filter(c => String(c.nota_id) !== String(id)).concat(mantidos);
    // 2) tarefa: uma por nota
    const tAtual = (dados['_tarefas'] || []).find(t => String(t.nota_id) === String(id));
    let tNova = null;
    if (!tarSel) {
      if (tAtual) { const r = await sb.from('notas_tarefas').delete().eq('nota_id', id); if (r.error) throw r.error; }
    } else if (!tAtual) {
      const r = await sb.from('notas_tarefas').insert({ nota_id: id, responsavel_id: tarSel, situacao: 'pendente' }).select('*').maybeSingle();
      if (r.error) throw r.error;
      tNova = r.data || { nota_id: id, responsavel_id: tarSel, situacao: 'pendente' };
    } else if (String(tAtual.responsavel_id) !== tarSel) {
      const r = await sb.from('notas_tarefas').update({ responsavel_id: tarSel }).eq('nota_id', id).select('*').maybeSingle();
      if (r.error) throw r.error;
      tNova = r.data || Object.assign({}, tAtual, { responsavel_id: tarSel });
    } else tNova = tAtual;
    dados['_tarefas'] = (dados['_tarefas'] || []).filter(t => String(t.nota_id) !== String(id)).concat(tarSel && tNova ? [tNova] : []);
}
// Atalho: envia a nota a um colega (e atribui tarefa, se pedido). Sempre como "pode ver".
async function ntCompartirRapido(id, uid, comTarefa) {
  try {
    await ntGravarCompart(id, { [String(uid)]: true }, comTarefa ? String(uid) : '');
    ntRenderLado();
    ntRenderItens();
    mostrarToast(comTarefa ? 'Nota enviada como tarefa.' : 'Nota enviada.');
  } catch (e) {
    console.error('Erro ao enviar nota', e);
    mostrarToast('Não foi possível enviar a nota. Confira a conexão e abra a nota para tentar de novo.');
  }
}
// Pinta a janela com a cor da nota e marca a bolinha escolhida
function ntPintarJanela(ed) {
  const jan = ntEl('ntJanela');
  if (!jan || ed !== NT.ed) return;
  const cor = ntCorDoEditor(ed);
  jan.style.setProperty('--cor', cor);
  jan.classList.toggle('sem-cor', cor === NT_COR_PADRAO);
  (ntEl('ntCores') ? ntEl('ntCores').querySelectorAll('button') : []).forEach(b => {
    const sel = b.dataset.cor === cor;
    b.classList.toggle('sel', sel);
    b.setAttribute('aria-checked', sel ? 'true' : 'false');
  });
}
function ntMudarCor(cor) {
  const ed = NT.ed;
  if (!ed || ntSoVer() || !ntCorValida(cor)) return;
  ed.extra['Cor'] = cor;
  const reg = ntPorId(ed.id);
  if (reg) reg['Cor'] = cor;   // mostra na hora; o salvamento confirma
  ed.sujo = true;
  ntPintarJanela(ed);
  ntRenderItens();
  if (!ed.segurar) ntSalvar(ed);
}
function ntModo(modo, foco) {
  const ed = NT.ed;
  if (!ed) return;
  const ro = ntSoVer() || !!(ntPorId(ed.id) && ntApagada(ntPorId(ed.id)));
  if (ro) modo = 'ler';
  ed.modo = modo;
  const ta = ntEl('ntTexto'), ler = ntEl('ntLer'), tw = ntEl('ntTw'), b = ntEl('ntBtnModo'), barra = ntEl('ntBarra');
  if (!ta || !ler || !tw) return;
  if (modo === 'ler') {
    ler.innerHTML = ntMarkdown(ta.value) || '<p class="nt2-ler-vazio">' + (ro ? 'Sem conteúdo.' : 'Sem conteúdo. Toque para escrever.') + '</p>';
    ler.style.display = ''; tw.style.display = 'none';
    if (barra) barra.classList.add('lendo');
  } else {
    ler.style.display = 'none'; tw.style.display = '';
    if (barra) barra.classList.remove('lendo');
    ntAjustarAltura();
    if (foco) ta.focus();
  }
  if (b) b.textContent = modo === 'ler' ? 'Editar' : 'Visualizar';
}
function ntCliqueLer(e) {
  const ck = e.target.closest('.nt2-ck');
  if (ck) { e.preventDefault(); ntAlternarTarefa(Number(ck.dataset.linha)); return; }
  if (e.target.closest('a')) return;
  if (ntSoVer()) return;
  ntModo('editar', true);
}
function ntAlternarTarefa(i) {
  if (ntSoVer()) return;
  const ta = ntEl('ntTexto');
  if (!ta) return;
  const L = ta.value.split('\n');
  if (L[i] == null) return;
  const t = ntTarefaLinha(L[i]);
  if (!t) return;
  const recuo = L[i].match(/^\s*/)[0];
  L[i] = recuo + (t.ok ? '☐' : '☑') + ' ' + t.txt;   // troca para o formato novo (☐/☑)
  ta.value = L.join('\n');
  ntModo(NT.ed.modo);
  ntDigitou(true);
}
function ntAjustarAltura() {
  const ta = ntEl('ntTexto'), tw = ntEl('ntTw');
  if (!ta || !tw || tw.style.display === 'none') return;
  ta.style.height = 'auto';
  ta.style.height = Math.max(ta.scrollHeight + 2, NT.ed && NT.ed.inline ? 46 : 120) + 'px';
  ntDesenharCaixas();
}
// Por cima da caixa de texto aparecem, em cada linha de tarefa, uma caixa de verdade e um × para apagar.
// O texto é repetido por trás (ntMir) com a mesma largura, então as caixas ficam na posição certa.
function ntDesenharCaixas() {
  const ta = ntEl('ntTexto'), mir = ntEl('ntMir'), ov = ntEl('ntOv'), tw = ntEl('ntTw');
  if (!ta || !mir || !ov || !tw) return;
  mir.innerHTML = ta.value.split('\n').map((l, i) => {
    const m = /^(\s*)([☐☑])/.exec(l);
    return m ? escaparHTML(m[1]) + '<span class="nt2-mk" data-linha="' + i + '" data-ok="' + (m[2] === '☑' ? '1' : '') + '">' + m[2] + '</span>' + escaparHTML(l.slice(m[0].length))
      : escaparHTML(l);
  }).join('\n') + '​';
  let h = '';
  mir.querySelectorAll('.nt2-mk').forEach(s => {
    const i = Number(s.dataset.linha), ok = !!s.dataset.ok;
    const meio = s.offsetTop + s.offsetHeight / 2;
    h += '<button type="button" class="nt2-ck' + (ok ? ' ok' : '') + '" style="left:' + (s.offsetLeft + s.offsetWidth / 2 - 10) + 'px;top:' + (meio - 10) + 'px" title="' + (ok ? 'Desmarcar' : 'Marcar') + '" onclick="ntAlternarTarefa(' + i + ')">' + (ok ? '✓' : '') + '</button>' +
      '<button type="button" class="nt2-xdel" style="left:' + (tw.offsetWidth - 26) + 'px;top:' + (meio - 10) + 'px" title="Apagar esta linha" onclick="ntApagarLinha(' + i + ')">×</button>';
  });
  ov.innerHTML = h;
}
// Apaga uma linha de tarefa inteira (pelo Ctrl+Z ainda dá para desfazer, pois o texto muda pela própria caixa)
function ntApagarLinha(i) {
  if (ntSoVer()) return;
  const ta = ntEl('ntTexto');
  if (!ta) return;
  const L = ta.value.split('\n');
  if (L[i] == null || !ntTarefaLinha(L[i])) return;
  let ini = 0;
  for (let k = 0; k < i; k++) ini += L[k].length + 1;
  let fim = ini + L[i].length + 1;
  if (i === L.length - 1 && i > 0) { ini -= 1; fim -= 1; }   // última linha: tira também a quebra anterior
  ta.focus();
  ta.setRangeText('', ini, Math.min(fim, ta.value.length), 'end');
  ntDigitou(true);
  ntAjustarAltura();
}
function ntLerCamposTela() {
  return {
    'Título': ntEl('ntTitulo').value.trim().slice(0, 200),
    'Nota': ntEl('ntTexto').value,
    'Data': ntEl('ntData').value || '',
    'Horário': normalizarHora(ntEl('ntHora').value)
  };
}
function ntDigitou(imediato) {
  const ed = NT.ed;
  if (!ed || !ntEl('ntTitulo') || ntSoVer()) return;
  ed.campos = ntLerCamposTela();
  ntGuardarPasso(ed);
  ed.sujo = true;
  ed.tDigitou = Date.now();
  ntGuardarRascunho(ed);
  if (!ed.conflito) { ntEstado(ed, 'pendente'); ntAgendarSalvar(ed, imediato ? 250 : NT_ESPERA); }
}
function ntAgendarSalvar(ed, ms) {
  if (ed.timer) clearTimeout(ed.timer);
  ed.timer = setTimeout(() => { ed.timer = null; if (!ed.segurar) ntSalvar(ed); }, ms);
}
function ntEstado(ed, estado) {
  if (ed) ed.estado = estado;
  if (!ed || ed !== NT.ed) return;
  const el = ntEl('ntEstado');
  if (!el) return;
  const textos = {
    '': '', pendente: ed.segurar ? '' : 'Não salvo', salvando: 'Salvando…', salvo: '✓ Salvo',
    erro: 'Erro ao salvar · tentar de novo', offline: 'Sem internet · guardado neste aparelho', conflito: 'Conflito de edição'
  };
  el.textContent = textos[estado] || '';
  el.className = 'nt2-estado ' + estado;
  el.onclick = estado === 'erro' ? () => { ed.sujo = true; ntSalvar(ed); } : null;
}

// Salva a nota no banco. Só grava se a versão no banco for a mesma que o editor leu (evita sobrescrever outro aparelho).
async function ntSalvar(ed) {
  if (!ed && NT.ed && NT.ed.segurar) return;   // nota nova ainda aberta: sair de um campo não grava
  ed = ed || NT.ed;
  if (!ed || ed.conflito || ntSoVer()) return;
  ed.segurar = false;
  if (ed.timer) { clearTimeout(ed.timer); ed.timer = null; }
  if (!ed.sujo) return;
  if (ed.salvando) { ed.pendente = true; return; }
  const campos = Object.assign({}, ed.campos, ed.extra);
  const extraEnviado = ed.extra;
  if (ed.novo && !String(campos['Título']).trim() && !String(campos['Nota']).trim()) {
    ed.sujo = false; ntLimparRascunho(ed.id); ntEstado(ed, ''); return;   // nota nova vazia: nada a salvar
  }
  ed.salvando = true; ed.sujo = false; ed.extra = {};
  ntEstado(ed, 'salvando');
  try {
    if (!navigator.onLine) { const e = new Error('Sem internet'); e.offline = true; throw e; }
    let linha;
    if (ed.novo) {
      const reg = Object.assign({ ID: ed.id, 'Status': 'Pendente', 'Cor': '', 'Agendamento': '', 'Aviso': '', 'Agenda ID': '', 'Pós-op ID': '' }, campos);
      ntEcos[ed.id] = 1;
      const r = await window.gcSb.from('notas').insert(gcParaBanco('Notas', reg)).select('*').maybeSingle();
      if (r.error) throw r.error;
      linha = r.data;
      ed.novo = false;
    } else {
      ntEcos[ed.id] = ed.base + 1;
      const r = await window.gcSb.from('notas').update(gcParaBanco('Notas', campos)).eq('id', ed.id).eq('versao', ed.base).select('*').maybeSingle();
      if (r.error) throw r.error;
      linha = r.data;
      if (!linha) {   // versão mudou (outro aparelho) ou a nota foi apagada
        delete ntEcos[ed.id];
        ed.extra = Object.assign({}, extraEnviado, ed.extra);
        ed.sujo = true;
        await ntBuscarConflito(ed);
        return;
      }
    }
    ed.orig = { 'Título': campos['Título'], 'Nota': campos['Nota'], 'Data': campos['Data'], 'Horário': campos['Horário'] };
    ed.tentativas = 0;
    ntAplicarGravado(ed, linha);
    if (ed.paraPessoa) { const p = ed.paraPessoa; ed.paraPessoa = null; ntCompartirRapido(ed.id, p, false); }   // nota criada no botão "+ Nota para ..."
  } catch (e) {
    delete ntEcos[ed.id];
    console.error('Erro ao salvar nota', e);
    ed.sujo = true;
    ed.extra = Object.assign({}, extraEnviado, ed.extra);
    ntGuardarRascunho(ed);
    ntEstado(ed, e && e.offline ? 'offline' : 'erro');
    ed.tentativas = (ed.tentativas || 0) + 1;
    if (!(e && e.offline) && ed.tentativas < 5) ntAgendarSalvar(ed, 15000);   // tenta de novo sozinho; sem internet, espera o evento "online"
  } finally {
    ed.salvando = false;
    if (ed.pendente && !ed.conflito) { ed.pendente = false; if (ed.sujo) ntSalvar(ed); }
  }
}
function ntAplicarGravado(ed, linha) {
  if (!linha) return;
  const tela = gcParaTela('Notas', linha);
  const reg = ntPorId(tela.ID);
  if (reg) Object.assign(reg, tela); else (dados['Notas'] = dados['Notas'] || []).push(tela);
  ed.base = Number(tela['Versão']) || ed.base;
  if (!ed.sujo) ntLimparRascunho(ed.id);
  ntEstado(ed, ed.sujo ? 'pendente' : 'salvo');
  if (ed === NT.ed) { ntAtualizarExtras(ed); ntAtualizarBotaoFeita(); }
  ntRenderLado();
  ntRenderItens();
  clearTimeout(NT.tDash);
  NT.tDash = setTimeout(() => { try { atualizarDashboard(); } catch (e) {} }, 1500);
}
async function ntBuscarConflito(ed) {
  const r = await window.gcSb.from('notas').select('*').eq('id', ed.id).maybeSingle();
  if (r.error) throw r.error;
  if (r.data && ed.orig && ntMesmoConteudo(gcParaTela('Notas', r.data), ed.orig)) {
    // mudou só outra coisa (ex.: status ou agendamento): o texto não conflita, grava em cima da versão nova
    ed.base = Number(r.data.versao) || ed.base;
    ed.pendente = true;
    return;
  }
  ed.conflito = r.data ? { tipo: 'versao', remoto: gcParaTela('Notas', r.data) } : { tipo: 'apagada' };
  if (r.data) { const reg = ntPorId(ed.id); if (reg) Object.assign(reg, ed.conflito.remoto); }
  ntGuardarRascunho(ed);
  ntEstado(ed, 'conflito');
  ntMostrarConflito(ed);
}
function ntMostrarConflito(ed) {
  if (ed !== NT.ed) return;
  const el = ntEl('ntConflito');
  if (!el) return;
  const c = ed.conflito;
  if (!c) { el.innerHTML = ''; return; }
  let msg;
  if (c.tipo === 'apagada') msg = 'Esta nota foi apagada em outro aparelho.';
  else if (c.tipo === 'rascunho') msg = 'Há alterações desta nota guardadas só neste aparelho, mas a nota também mudou em outro aparelho.';
  else msg = 'Esta nota foi alterada em outro aparelho enquanto você editava.';
  const outra = c.remoto ? '<div class="nt2-conf-outra"><b>' + escaparHTML(ntTitulo(c.remoto)) + '</b> ' + escaparHTML(ntTextoPuro(c.remoto['Nota']).slice(0, 220)) + '</div>' : '';
  el.innerHTML = '<div class="nt2-conflito"><p>' + msg + ' Qual versão fica?</p>' + outra +
    '<div class="nt2-conf-bt"><button type="button" class="forte" onclick="ntResolverConflito(true)">Manter a minha</button>' +
    '<button type="button" onclick="ntResolverConflito(false)">' + (c.tipo === 'apagada' ? 'Descartar a minha' : 'Manter a outra') + '</button></div></div>';
}
function ntResolverConflito(manterMinha) {
  const ed = NT.ed;
  if (!ed || !ed.conflito) return;
  const c = ed.conflito;
  ed.conflito = null;
  if (manterMinha) {
    if (c.meu) ed.campos = Object.assign({}, ed.campos, c.meu);
    if (c.tipo === 'apagada') ed.novo = true;
    else if (c.remoto) { ed.base = Number(c.remoto['Versão']) || ed.base; ed.orig = ntCriarEd(ed.id, false, c.remoto).orig; }
    ed.sujo = true;
    ntPreencherCampos(ed);
    ntSalvar(ed);
  } else {
    ed.sujo = false; ed.extra = {};
    ntLimparRascunho(ed.id);
    if (c.tipo === 'apagada') { dados['Notas'] = (dados['Notas'] || []).filter(r => String(r.ID) !== String(ed.id)); NT.ed = null; ntEditorVazio(); ntRenderLado(); ntRenderItens(); return; }
    const novo = ntCriarEd(ed.id, false, c.remoto);
    novo.modo = ed.modo;
    NT.ed = novo;
    ntMontarEditor(novo);
    ntRenderItens();
  }
  ntMostrarConflito(NT.ed);
}
function ntPreencherCampos(ed) {
  if (ed !== NT.ed || !ntEl('ntTitulo')) return;
  ntEl('ntTitulo').value = ed.campos['Título'] || '';
  const ta = ntEl('ntTexto'), a = ta.selectionStart, b = ta.selectionEnd, foco = document.activeElement === ta;
  ta.value = ed.campos['Nota'] || '';
  if (foco) { try { ta.setSelectionRange(Math.min(a, ta.value.length), Math.min(b, ta.value.length)); } catch (e) {} }
  ntEl('ntData').value = ed.campos['Data'] || '';
  ntEl('ntHora').value = ed.campos['Horário'] ? String(ed.campos['Horário']).replace('h', ':') : '';
  ntMostrarLembrete();
  ntModo(ed.modo);
}
// Depois que os dados recarregam (tempo real), confere se a nota aberta mudou em outro aparelho
function ntSincronizarEditor() {
  const ed = NT.ed;
  if (!ed || ed.novo || ed.salvando) return;
  const reg = ntPorId(ed.id);
  if (!reg) {
    if (!ed.sujo) { NT.ed = null; ntEditorVazio(); return; }
    if (!ed.conflito) { ed.conflito = { tipo: 'apagada' }; ntEstado(ed, 'conflito'); ntMostrarConflito(ed); }
    return;
  }
  const v = Number(reg['Versão']) || 0;
  if (ed.conflito) { if (ed.conflito.remoto && v > Number(ed.conflito.remoto['Versão'])) { ed.conflito.remoto = reg; ntMostrarConflito(ed); } return; }
  if (v > ed.base) {
    if (ed.sujo && ed.orig && ntMesmoConteudo(reg, ed.orig)) { ed.base = v; ntAtualizarExtras(ed); return; }   // o texto não mudou lá: sem conflito
    if (ed.sujo) { ed.conflito = { tipo: 'versao', remoto: reg }; ntEstado(ed, 'conflito'); ntMostrarConflito(ed); return; }
    ed.base = v;
    ed.campos = ntNovoEd(ed.id, false, reg).campos;
    ed.orig = Object.assign({}, ed.campos);
    ntPreencherCampos(ed);
  }
  ntAtualizarExtras(ed);
  ntAtualizarBotaoFeita();
  // conversa aberta: mostra na hora a fala nova de quem está do outro lado (sem atrapalhar uma edição em andamento)
  if (ntEl('ntCvLista') && !NT.cvEd) {
    const lista = ntEl('ntCvLista'), fim = lista.scrollTop + lista.clientHeight >= lista.scrollHeight - 40;
    ntRenderConversa();
    if (fim) lista.scrollTop = lista.scrollHeight;
  }
}
function ntAtualizarBotaoFeita() {
  const ed = NT.ed, b = ntEl('ntBtnFeita');
  if (!ed || !b) return;
  const reg = ntPorId(ed.id);
  const feita = ed.extra['Status'] ? ed.extra['Status'] === 'Feita' : (reg ? ntFeita(reg) : false);
  b.innerHTML = (feita ? ICONE_NOTA.desfazer : ICONE_NOTA.ok) + '<span>' + (feita ? 'Reabrir' : 'Concluir') + '</span>';
  b.title = feita ? 'Reabrir' : 'Marcar como concluída';
}
function ntFechar() {
  const ed = NT.ed;
  ntDitarParar();
  if (ed && ed.segurar && ed.sujo && !ntSoVer()) {
    const c = ed.campos, texto = String(c['Nota'] || '').trim();
    const simples = texto && texto.length <= 500 && !texto.includes('\n') && !/[☐☑]/.test(texto) && !String(c['Título'] || '').trim() && !c['Data'] && !c['Horário'] && !ed.extra['Cor'];
    if (simples) {
      if (!ntCriarPorTexto(texto)) return;
      ed.sujo = false; ntLimparRascunho(ed.id);
    }
  }
  if (ed && (ed.sujo || ed.timer)) ntSalvar(ed);
  NT.ed = null;
  ntEditorVazio();
  ntRenderItens();
}

// ---------- ações da nota ----------
// Bolinha (e botão "Concluir" da janela): concluir manda a nota para a Lixeira, depois de perguntar; reabrir só troca o status.
function ntAlternarFeita(id) {
  if (document.body.classList.contains('gc-ro')) { mostrarToast('Você só pode ver as notas.'); return; }
  id = String(id);
  if (id.startsWith('tmp-')) { mostrarToast('Aguarde um instante, a nota ainda está sendo salva.'); return; }
  const reg = ntPorId(id);
  if (!reg) return;
  if (NT.area === 'usuarios' && !ntPodeEditar(reg)) {   // nota de outra pessoa: marca só visual, neste navegador (não grava no banco)
    ntMarcarResolvidaLocal(id, !ntResolvidaLocal(id));
    ntRenderItens();
    return;
  }
  if (!ntPodeEditar(reg)) { mostrarToast('Você só pode ver as notas.'); return; }
  if (NT.ed && String(NT.ed.id) === id && NT.ed.sujo) { mostrarToast('Aguarde a nota terminar de salvar e tente de novo.'); return; }
  if (ntFeita(reg)) { ntGravarNota(reg, { 'Status': 'Pendente' }, 'Nota reaberta.'); return; }
  perguntarSimNao('Concluir esta nota?', 'Ela vai para a Lixeira e some da lista. Dá para restaurar pela Lixeira. Tem certeza que concluiu?', () => {
    ntGravarNota(reg, { 'Status': 'Feita', 'Excluída em': new Date().toISOString() }, 'Nota concluída e enviada para a Lixeira.');
  });
}
// Grava só os campos informados, direto no banco, e confere se o banco realmente alterou a linha.
// Antes, a alteração era dada como salva mesmo quando o banco não mudava nada; aí a nota voltava sozinha ao recarregar.
async function ntGravarNota(reg, campos, msgOk) {
  const id = String(reg.ID);
  const antes = {};
  Object.keys(campos).forEach(k => { antes[k] = reg[k]; });
  Object.assign(reg, campos);
  ntRenderLado(); ntRenderItens();
  const r = await window.gcSb.from('notas').update(gcParaBanco('Notas', campos)).eq('id', id).select('*').maybeSingle();
  if (r.error || !r.data) {
    console.error('Nota não gravada:', r.error || 'o banco não devolveu a linha alterada');
    Object.assign(reg, antes);
    ntRenderLado(); ntRenderItens();
    mostrarToast('Não foi possível salvar a nota: ' + (r.error ? r.error.message : 'o banco não aceitou a alteração.'));
    return false;
  }
  Object.assign(reg, gcParaTela('Notas', r.data));
  const ed = NT.ed;
  if (ed && String(ed.id) === id) {
    Object.keys(campos).forEach(k => { delete ed.extra[k]; });   // o editor não pode reenviar um status antigo
    if (campos['Excluída em']) { NT.ed = null; ntEditorVazio(); }
    else ntAplicarGravado(ed, r.data);
  }
  ntRenderLado(); ntRenderItens();
  mostrarToast(msgOk);
  return true;
}
async function ntMoverLixeira() {
  const ed = NT.ed;
  if (!ed || ntSoVer()) return;
  const vazia = !String(ntEl('ntTitulo').value).trim() && !String(ntEl('ntTexto').value).trim();
  if (ed.novo && vazia) { ed.sujo = false; ntLimparRascunho(ed.id); ntFechar(); return; }
  for (let i = 0; ed.salvando && i < 100; i++) await new Promise(r => setTimeout(r, 100));   // espera um salvamento em andamento
  ed.extra['Excluída em'] = new Date().toISOString();
  ed.sujo = true;
  await ntSalvar(ed);
  if (ed.estado === 'salvo') { mostrarToast('Nota movida para a lixeira.'); if (NT.ed === ed) { NT.ed = null; ntEditorVazio(); } ntRenderItens(); }
  else if (ed.estado === 'offline' || ed.estado === 'erro') mostrarToast('Não consegui mover para a lixeira agora. Vou tentar de novo.');
}
function ntRestaurar(id) {
  const reg = notaPorId(id);
  if (!reg) return;
  if (document.body.classList.contains('gc-ro') || !ntPodeEditar(reg)) { mostrarToast('Você só pode ver as notas.'); return; }
  if (NT.ed && String(NT.ed.id) === String(id)) { NT.ed = null; ntEditorVazio(); }
  ntGravarNota(reg, ntFeita(reg) ? { 'Excluída em': '', 'Status': 'Pendente' } : { 'Excluída em': '' }, 'Nota restaurada.');   // concluída volta como pendente
}
function ntExcluirDeVez(id) {
  const reg = notaPorId(id);
  if (!reg) return;
  if (document.body.classList.contains('gc-ro') || !ntPodeEditar(reg)) { mostrarToast('Você só pode ver as notas.'); return; }
  perguntarSimNao('Excluir de vez?', 'A nota "' + ntTitulo(reg) + '" será apagada para sempre. Não dá para desfazer.', () => {
    dados['Notas'] = dados['Notas'].filter(r => r !== reg);
    ntLimparRascunho(id);
    if (NT.ed && String(NT.ed.id) === String(id)) { NT.ed = null; ntEditorVazio(); }
    renderizarTelaAtual();
    chamarServidor('excluirRegistro', ['Notas', reg.ID], () => mostrarToast('Nota excluída.'), () => { carregarDados(); mostrarToast('Não foi possível excluir a nota.'); });
  });
}

// ---------- botões do rodapé ----------
function ntMostrarFaixa(id) {
  const el = ntEl(id);
  if (!el) return;
  el.hidden = !el.hidden;
  if (id === 'ntBarra') ntAjustarAltura();
}
// Nota recém-criada precisa existir no banco antes de compartilhar ou concluir
async function ntGarantirGravada() {
  const ed = NT.ed;
  if (!ed) return false;
  if (!ed.novo) return true;
  if (!String(ed.campos['Título']).trim() && !String(ed.campos['Nota']).trim()) { mostrarToast('Escreva a nota primeiro.'); return false; }
  await ntSalvar(ed);
  return !ed.novo && NT.ed === ed;
}
async function ntBotaoCompartilhar() { if (await ntGarantirGravada()) ntAbrirCompartilhar(); }
async function ntBotaoConcluir() { if (await ntGarantirGravada()) ntAlternarFeita(NT.ed.id); }
// Desfazer e refazer do título e do texto (vale para o que foi digitado, ditado ou formatado)
function ntGuardarPasso(ed) {
  if (!ed.hist) return;
  const passo = { t: ntEl('ntTitulo').value, n: ntEl('ntTexto').value };
  const atual = ed.hist[ed.hpos];
  if (atual.t === passo.t && atual.n === passo.n) return;
  const junta = ed.hpos > 0 && ed.hpos === ed.hist.length - 1 && Date.now() - ed.hEm < 700;
  ed.hist.length = junta ? ed.hpos : ed.hpos + 1;
  ed.hist.push(passo);
  ed.hpos = ed.hist.length - 1;
  ed.hEm = Date.now();
}
function ntHistorico(sentido) {
  const ed = NT.ed;
  if (!ed || !ed.hist || ntSoVer()) return;
  ntDitarParar();
  const i = ed.hpos + sentido;
  if (i < 0 || i >= ed.hist.length) return;
  ed.hpos = i; ed.hEm = 0;
  ntEl('ntTitulo').value = ed.hist[i].t;
  ntEl('ntTexto').value = ed.hist[i].n;
  ntModo('editar');
  ntDigitou();
}

// ---------- ditado: "título …" vai para o título; o assunto aparece no texto enquanto a pessoa fala ----------
let ntDit = null;
// Recebe os trechos reconhecidos (cada pausa abre um trecho) e separa título e texto
function ntSepararDitado(trechos) {
  const comando = /^(?:(?:nova|criar|crie uma|cria uma)\s+nota[\s,.:;-]*)?(?:com\s+)?(?:o\s+)?t[íi]tulo(?:\s+(?:é|vai\s+ser|ser[áa]|seria|fica)(?=[\s,.:;]|$))?[\s,.:;-]*/i;
  const chave = /(?:^|[\s,.;:]+)(?:(?:o\s+)?(?:conte[úu]do|assunto|texto)(?:\s+(?:é|vai\s+ser|ser[áa]|seria))?|anota(?:\s+(?:para|pra)\s+mim)?|anote|escreve|escreva)(?=[\s,.:;]|$)[\s,.:;-]*/i;
  const semChave = s => s.replace(/^(?:(?:o\s+)?(?:conte[úu]do|assunto)(?:\s+(?:é|vai\s+ser|ser[áa]|seria))?|anota(?:\s+(?:para|pra)\s+mim)?|anote|escreve|escreva)(?=[\s,.:;]|$)[\s,.:;-]*/i, '');
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
  const m = comando.exec(trechos[0] || '');
  if (!m) return { titulo: '', texto: cap(semChave(trechos.join(' ').trim())) };
  let resto = trechos[0].slice(m[0].length).trim(), i = 1;
  while (!resto && i < trechos.length) resto = trechos[i++];
  let titulo = resto, texto = trechos.slice(i).join(' ');
  const c = chave.exec(resto);
  if (c) { titulo = resto.slice(0, c.index); texto = resto.slice(c.index + c[0].length) + ' ' + texto; }
  else texto = semChave(texto.trim());
  return { titulo: cap(titulo.replace(/[\s,.;:-]+$/, '')).slice(0, 200), texto: cap(texto.trim()) };
}
function ntDitarParar() {
  if (!ntDit) return;
  const r = ntDit;
  ntDit = null;
  try { r.stop(); } catch (e) { /* já parou */ }
}
function ntDitar() {
  if (ntSoVer()) { mostrarToast('Você só pode ver as notas.'); return; }
  if (ntDit) { try { ntDit.stop(); } catch (e) { /* já parou */ } return; }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { mostrarToast('Este navegador não reconhece voz. Use o Chrome ou o Edge.'); return; }
  if (!NT.ed) ntNova();
  const ed = NT.ed;
  if (!ed || !ntEl('ntTexto')) return;
  ntModo('editar');
  const tituloAntes = ntEl('ntTitulo').value, textoAntes = ntEl('ntTexto').value;
  let ouvido = null, timer = null;
  const rec = new SR();
  rec.lang = 'pt-BR'; rec.continuous = true; rec.interimResults = true;
  const escrever = (p) => {
    if (NT.ed !== ed || !ntEl('ntTexto')) return;
    ntEl('ntTitulo').value = p.titulo || tituloAntes;
    const item = /[☐☑]\s*$/.test(textoAntes);   // ditando dentro de um item de lista: continua na mesma linha
    ntEl('ntTexto').value = textoAntes + (textoAntes && p.texto && !item ? '\n' : '') + p.texto;
    ntDigitou(); ntAjustarAltura();
  };
  const parar = ms => { clearTimeout(timer); timer = setTimeout(() => { try { rec.stop(); } catch (e) { /* já parou */ } }, ms); };
  rec.onresult = e => {
    ouvido = ntSepararDitado(Array.from(e.results).map(r => r[0].transcript.trim()).filter(Boolean));
    escrever(ouvido);
    parar(5000);   // 5 s de silêncio encerra (dá tempo de pensar entre o título e o assunto)
  };
  rec.onerror = e => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') mostrarToast('Microfone bloqueado. Permita o microfone para este site no navegador.');
    else if (e.error === 'audio-capture') mostrarToast('Não encontrei um microfone.');
  };
  rec.onend = () => {
    clearTimeout(timer);
    if (ntDit === rec) ntDit = null;
    const b = ntEl('ntBtnDitar'); if (b) b.classList.remove('ouvindo');
    if (ouvido && ouvido.texto && typeof window.gcCorrigirTexto === 'function') { ouvido.texto = window.gcCorrigirTexto(ouvido.texto); escrever(ouvido); }
  };
  try { rec.start(); } catch (e) { return; }
  ntDit = rec;
  const b = ntEl('ntBtnDitar'); if (b) b.classList.add('ouvindo');
  mostrarToast('Ouvindo… diga “título” e o nome, faça uma pausa e fale o assunto.');
  parar(8000);
}

// ---------- menu do app (computador, todas as telas): escondido, abre por cima pelo botão ☰ ----------
function ntMenuApp(abrir) {
  const sb = document.getElementById('sidebar'), aberto = document.body.classList.contains('gc-menu-aberto');
  if (!sb) return;
  if (abrir === undefined) abrir = !aberto;
  if (abrir === aberto) return;
  if (abrir) { NT.menuRecolhido = sb.classList.contains('collapsed'); sb.classList.remove('collapsed'); }
  else if (NT.menuRecolhido) sb.classList.add('collapsed');
  document.body.classList.toggle('gc-menu-aberto', abrir);
}
// Clique fora: fecha o menu do app e a nota nova aberta no topo (como no Keep)
let ntApertouDentro = false;
document.addEventListener('mousedown', e => { ntApertouDentro = !!(e.target.closest && e.target.closest('#ntEditor, #ntCriar')); }, true);
document.addEventListener('click', e => {
  const t = e.target;
  if (!t.closest) return;
  if (document.body.classList.contains('gc-menu-aberto') && !t.closest('#menuToggleBtn') && (!t.closest('#sidebar') || t.closest('.nav-btn, .agc-dia, .agl-ir'))) ntMenuApp(false);
  if (NT.ed && NT.ed.inline && !ntApertouDentro && !t.closest('#ntEditor, #ntCriar') && t.closest('.main, #sidebar')) ntFechar();
}, true);

// ---------- barra de formatação e atalhos do editor ----------
function ntFormatar(acao) {
  const ed = NT.ed, ta = ntEl('ntTexto');
  if (!ed || !ta || ntSoVer()) return;
  if (ed.modo === 'ler') ntModo('editar');
  if (acao === 'negrito') return ntEnvolver('**', '**', 'negrito');
  if (acao === 'italico') return ntEnvolver('*', '*', 'itálico');
  if (acao === 'link') return ntLink();
  ntPrefixo({ titulo: '## ', lista: '- ', numerada: '1. ', tarefa: '☐ ' }[acao]);
}
function ntEnvolver(antes, depois, exemplo) {
  const ta = ntEl('ntTexto');
  const a = ta.selectionStart, b = ta.selectionEnd;
  const sel = ta.value.slice(a, b) || exemplo;
  ta.focus();
  ta.setRangeText(antes + sel + depois, a, b, 'end');
  ta.setSelectionRange(a + antes.length, a + antes.length + sel.length);
  ntDigitou(); ntAjustarAltura();
}
function ntLink() {
  const ta = ntEl('ntTexto');
  const a = ta.selectionStart, b = ta.selectionEnd;
  const sel = ta.value.slice(a, b) || 'texto do link';
  ta.focus();
  ta.setRangeText('[' + sel + '](https://)', a, b, 'end');
  const ini = a + sel.length + 3;
  ta.setSelectionRange(ini, ini + 8);
  ntDigitou(); ntAjustarAltura();
}
const NT_MARCAS = /^(\s*)(#{1,3}\s+|[☐☑]\s*|[-*•]\s*\[[ xX]\]\s*|[-*•]\s+|\d+[.)]\s+)/;
function ntPrefixo(pref) {
  const ta = ntEl('ntTexto');
  const v = ta.value, a = ta.selectionStart, b = ta.selectionEnd;
  const ini = v.lastIndexOf('\n', a - 1) + 1;
  let fim = v.indexOf('\n', b); if (fim < 0) fim = v.length;
  const linhas = v.slice(ini, fim).split('\n');
  const jaTem = (l) => pref === '1. ' ? /^\s*\d+[.)]\s/.test(l) : (pref === '- ' ? /^\s*[-*•]\s+(?!\[[ xX]\])/.test(l) : l.trimStart().startsWith(pref.trim()));
  // (☐ e ☑ são tratados pelo startsWith acima)
  const tirar = linhas.filter(l => l.trim()).every(jaTem);
  let n = 0;
  const novo = linhas.map(l => {
    const limpa = l.replace(NT_MARCAS, '$1');
    if (tirar || !l.trim()) return tirar ? limpa : l;
    n++;
    return (pref === '1. ' ? n + '. ' : pref) + limpa.trimStart();
  }).join('\n');
  ta.focus();
  ta.setRangeText(novo, ini, fim, 'end');
  ntDigitou(); ntAjustarAltura();
}
function ntTecla(e) {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
    const k = e.key.toLowerCase();
    if (k === 'b') { e.preventDefault(); ntEnvolver('**', '**', 'negrito'); return; }
    if (k === 'i') { e.preventDefault(); ntEnvolver('*', '*', 'itálico'); return; }
    if (k === 'k') { e.preventDefault(); ntLink(); return; }
    if (k === 's') { e.preventDefault(); ntSalvar(); return; }
  }
  if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
  const ta = e.target, a = ta.selectionStart;
  if (a !== ta.selectionEnd) return;
  const v = ta.value, ini = v.lastIndexOf('\n', a - 1) + 1;
  const m = /^(\s*)([☐☑]\s+|[-*•]\s*\[[ xX]\]\s*|[-*•]\s+|(\d+)([.)])\s+)(.*)$/.exec(v.slice(ini, a));
  if (!m) return;
  e.preventDefault();
  if (!m[5].trim()) { ta.setRangeText(m[1], ini, a, 'end'); ntDigitou(); return; }   // item vazio: termina a lista
  let marca = m[2];
  if (/[☐☑]|\[[ xX]\]/.test(marca)) marca = '☐ ';   // nova tarefa com caixa
  else if (m[3]) marca = (Number(m[3]) + 1) + m[4] + ' ';
  ta.setRangeText('\n' + m[1] + marca, a, a, 'end');
  ntDigitou(); ntAjustarAltura();
}

// Esc fecha a janela da nota (salvando antes), se nenhuma outra janela estiver por cima
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.isComposing || !NT.ed) return;
  const n = ntEl('nt2');
  if (!n || !n.classList.contains('com-editor') || !n.offsetParent) return;
  if (document.activeElement && document.activeElement !== document.body && !document.activeElement.closest('#ntEditor')) return;
  e.preventDefault();
  ntFechar();
});
// Salva ao sair do app/aba e tenta de novo quando a internet volta
document.addEventListener('visibilitychange', () => { if (document.hidden && NT.ed && (NT.ed.sujo || NT.ed.timer)) ntSalvar(NT.ed); });
window.addEventListener('pagehide', () => { if (NT.ed && (NT.ed.sujo || NT.ed.timer)) { if (NT.ed.campos) ntGuardarRascunho(NT.ed); ntSalvar(NT.ed); } });
window.addEventListener('online', () => {
  if (NT.ed && NT.ed.sujo && !NT.ed.conflito) ntSalvar(NT.ed);
  NT.recuperou = false;
  if (abaAtual === 'Notas') ntRecuperarRascunhos();
});
/* ---------- agendamento a partir da nota e criação pelo caminho "inteligente" (texto e voz) ---------- */
function notaPorId(id) {
const reg = (dados['Notas'] || []).find(r => String(r.ID) === String(id));
if (reg && String(reg.ID).startsWith('tmp-')) { mostrarToast('Aguarde um instante, a nota ainda está sendo salva.'); return null; }
return reg || null;
}
function criarNota(campos, aposCriar) {
const reg = Object.assign({ ID: 'tmp-' + Date.now(), 'Nota': '', 'Data': '', 'Horário': '', 'Status': 'Pendente', 'Cor': '' }, campos);
if (!Array.isArray(dados['Notas'])) dados['Notas'] = [];
dados['Notas'].push(reg);
renderizarTelaAtual();
const envio = { 'Nota': reg['Nota'], 'Data': reg['Data'], 'Horário': reg['Horário'], 'Cor': reg['Cor'] };
chamarServidor('criarNotaInteligente', [envio], (resposta) => {
if (resposta && resposta.registro) aplicarRespostaAgendamento(reg, resposta);
else if (resposta && resposta.ids && resposta.ids[0]) { reg.ID = resposta.ids[0]; renderizarTelaAtual(); } else carregarDados();
if (aposCriar && !String(reg.ID).startsWith('tmp-')) aposCriar(reg);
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
function novoRegistroClick() {
if (abaAtual === 'Notas') editarNota(null); else if (abaAtual === 'Boletos') iniciarNovoBoleto(); else abrirModal();
}
const URL_PAGINA_MIC = 'https://oalexandresjsj.github.io/gestao-clinica/microfone.html';
