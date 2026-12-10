function obterListaCompletaIndicacoes() {
const salvos = dados['Indicações'] || [];
const pacientesComRegistro = new Set(
salvos.map(r => String(r['Paciente'] || '').trim().toUpperCase()).filter(Boolean)
);
const virtuais = (dados['Pacientes'] || [])
.filter(p => {
const nome = String(p['Paciente'] || '').trim().toUpperCase();
return nome && !pacientesComRegistro.has(nome);
})
.map(p => {
const nome = String(p['Paciente']).trim().toUpperCase();
return {
'ID': 'VIRTUAL_' + nome,
'Paciente': nome,
'Status': 'Pendente',
'Data do contato': '',
'Indicado': '',
'Telefone do indicado': '',
'Compareceu?': '',
'Fechou?': '',
'Valor do tratamento': '',
'Comissão (1%)': '',
'Observações': '',
'_virtual': true
};
});
return [...salvos, ...virtuais];
}
function ehRegistroVirtual(id) {
return String(id || '').startsWith('VIRTUAL_');
}
function obterTelefonePaciente(nome) {
if (!nome) return '';
const p = (dados['Pacientes'] || []).find(item => igual(item['Paciente'], nome));
return p?.['Telefone'] ? String(p['Telefone']).trim() : '';
}
function alternarMenu() {
if (document.body.getAttribute('data-aba') === 'Notas' && window.matchMedia('(min-width: 701px)').matches) { ntMenuApp(); return; }
const sidebar = document.getElementById('sidebar');
const recolhido = sidebar.classList.toggle('collapsed');
salvarPreferencia('menuRecolhido', recolhido);
}
function abrirPagina(pagina) {
document.querySelectorAll('.page, .nav-btn').forEach(el => el.classList.remove('active'));
if (pagina === 'dashboard') {
document.getElementById('page-dashboard').classList.add('active');
} else {
abaAtual = pagina;
popupBoleto = null;
if (pagina === 'Agenda') { agendaSemanaIni = inicioSemanaDomingoISO(dataHojeISO()); agendaDiaSel = (window.matchMedia('(max-width: 700px)').matches) ? dataHojeISO() : ''; }
document.getElementById('page-module').classList.add('active');
document.getElementById('searchInput').value = '';
configurarFiltroStatus();
renderizarTabela();
}
document.getElementById('pageTitle').textContent = pagina === 'dashboard' ? 'Rotina' : (pagina === 'Orçamentos' ? 'Orçamento em aberto' : pagina);
document.getElementById('pageSubtitle').textContent = pagina === 'Agenda' ? '' : (DESCRICOES[pagina] || '');
const ehRotina = pagina === 'dashboard' || pagina === 'Rotina';
document.querySelector(`.nav-btn[data-page="${ehRotina ? 'dashboard' : pagina}"]`)?.classList.add('active');
document.getElementById('rotinaAbas').style.display = ehRotina ? 'inline-flex' : 'none';
document.getElementById('rotinaAbaHoje').classList.toggle('ativo', pagina === 'dashboard');
document.getElementById('rotinaAbaTarefas').classList.toggle('ativo', pagina === 'Rotina');
atualizarFaixaPendencias();
}
function configurarFiltroStatus() {
const select = document.getElementById('statusFilter');
const campos = ABAS[abaAtual] || [];
const campoStatus = campos.find(c => c === 'Status' || c === 'Resultado');
const listaOpcoes = campoStatus ? obterOpcoesCampo(campoStatus, abaAtual) : null;
document.getElementById('btnImportarAgenda').style.display = 'none';
const barraFerramentas = document.querySelector('.module-toolbar');
if (barraFerramentas) barraFerramentas.style.display = abaAtual === 'Agenda' ? 'none' : '';
document.getElementById('btnNovoRegistro').style.display = abaAtual === 'Notas' ? 'none' : '';
if (abaAtual === 'Notas') { select.style.display = 'none'; select.innerHTML = ''; return; }
if (!campoStatus || !listaOpcoes) {
select.style.display = 'none';
select.innerHTML = '';
return;
}
select.style.display = 'inline-block';
select.innerHTML = `<option value="">Todos (${campoStatus})</option>` +
listaOpcoes.map(op => `<option value="${escaparAtributo(op)}">${escaparHTML(op)}</option>`).join('');
}
function parseNumero(valor) {
if (typeof valor === 'number') return isNaN(valor) ? 0 : valor;
const limpo = String(valor ?? '').trim();
if (!limpo) return 0;
const normalizado = limpo.includes(',')
? limpo.replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, '')
: limpo.replace(/[^\d.-]/g, '');
const num = parseFloat(normalizado);
return isNaN(num) ? 0 : num;
}
function somarValores(lista, campo) {
return lista.reduce((acumulado, item) => acumulado + parseNumero(item[campo]), 0);
}
const FMT_BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
function formatarMoeda(valor) {
return FMT_BRL.format(Number(valor || 0));
}
function fimDoMesAtualISO() {
const agora = new Date();
const ultimoDia = new Date(agora.getFullYear(), agora.getMonth() + 1, 0, 12);
return formatarDataLocalISO(ultimoDia);
}
function calcularMetricasBoletos() {
const hoje = dataHojeISO();
const fimMes = fimDoMesAtualISO();
const boletos = dados['Boletos'] || [];
const naoQuitados = boletos.filter(r => !igual(r['Status'], 'Pago') && !igual(r['Status'], 'Cancelado'));
const atrasados = naoQuitados.filter(r => {
const venc = converterParaISO(r['Vencimento']);
return (venc && venc < hoje) || (!venc && igual(r['Status'], 'Atrasado'));
});
const aVencerMes = naoQuitados.filter(r => {
const venc = converterParaISO(r['Vencimento']);
return venc && venc >= hoje && venc <= fimMes && !igual(r['Status'], 'Atrasado');
});
return {
naoQuitados,
atrasados,
aVencerMes,
somaAtrasado: somarValores(atrasados, 'Valor'),
somaVencerMes: somarValores(aVencerMes, 'Valor')
};
}
function calcularMetricasIndicacoes() {
const lista = obterListaCompletaIndicacoes();
const pendentes = lista.filter(r => !r['Status'] || igual(r['Status'], 'Pendente'));
const falados = lista.filter(r => igual(r['Status'], 'Já falei') || igual(r['Status'], 'Indicou'));
const comIndicado = lista.filter(r => String(r['Indicado'] || '').trim() !== '');
const fechadas = comIndicado.filter(r => igual(r['Fechou?'], 'Sim'));
const negociando = comIndicado.filter(r => igual(r['Fechou?'], 'Em negociação'));
const comissaoFechada = fechadas.reduce((acc, r) => acc + (parseNumero(r['Valor do tratamento']) * 0.01), 0);
const comissaoPrevista = negociando.reduce((acc, r) => acc + (parseNumero(r['Valor do tratamento']) * 0.01), 0);
return {
pendentes: pendentes.length,
falados: falados.length,
totalIndicados: comIndicado.length,
comissaoFechada,
comissaoPrevista
};
}
function atualizarResumosModulos() {
const barraBoletos = document.getElementById('boletosResumoBar');
const barraInd = document.getElementById('indicacoesResumoBar');
const barraOrc = document.getElementById('orcamentosResumoBar');
barraBoletos.classList.remove('show');
barraInd.classList.remove('show');
barraOrc.classList.remove('show');
if (abaAtual === 'Boletos') {
const m = calcularMetricasBoletos();
document.getElementById('boletosTotalAtrasado').textContent = formatarMoeda(m.somaAtrasado);
document.getElementById('boletosQtdAtrasado').textContent =
`${m.atrasados.length} ${m.atrasados.length === 1 ? 'boleto vencido' : 'boletos vencidos'}`;
document.getElementById('boletosTotalVencer').textContent = formatarMoeda(m.somaVencerMes);
document.getElementById('boletosQtdVencer').textContent =
`${m.aVencerMes.length} ${m.aVencerMes.length === 1 ? 'boleto' : 'boletos'} até o fim do mês`;
barraBoletos.classList.add('show');
}
if (abaAtual === 'Indicações') {
const mi = calcularMetricasIndicacoes();
document.getElementById('indQtdPendentes').textContent = mi.pendentes;
document.getElementById('indQtdFalados').textContent = mi.falados;
document.getElementById('indSubAtivas').textContent =
`${mi.totalIndicados} ${mi.totalIndicados === 1 ? 'pessoa indicada' : 'pessoas indicadas'}`;
document.getElementById('indTotalComissao').textContent = formatarMoeda(mi.comissaoFechada);
document.getElementById('indSubComissao').textContent =
`+ ${formatarMoeda(mi.comissaoPrevista)} em negociação`;
barraInd.classList.add('show');
}
if (abaAtual === 'Orçamentos') {
const lista = dados['Orçamentos'] || [];
const abertos = lista.filter(r => !RESULTADOS_ENCERRADOS.includes(r['Resultado']));
const fechados = lista.filter(r => r['Resultado'] === 'Fechou');
const encerrados = lista.filter(r => RESULTADOS_ENCERRADOS.includes(r['Resultado']));
const taxa = encerrados.length ? Math.round((fechados.length / encerrados.length) * 100) : 0;
document.getElementById('orcQtdAberto').textContent =
(n => `${n} ${n === 1 ? 'lead' : 'leads'} · ${abertos.length - n} ${abertos.length - n === 1 ? 'paciente' : 'pacientes'}`)(abertos.filter(r => gcTipoOrc(r) === 'lead').length);
document.getElementById('orcValorAberto').textContent = formatarMoeda(somarValores(abertos, 'Valor do orçamento'));
document.getElementById('orcQtdFechado').textContent =
`${fechados.length} ${fechados.length === 1 ? 'orçamento fechado' : 'orçamentos fechados'}`;
document.getElementById('orcValorFechado').textContent = formatarMoeda(somarValores(fechados, 'Valor do orçamento'));
document.getElementById('orcConversao').textContent = `${taxa}%`;
barraOrc.classList.add('show');
}
}
const DIAS_SEMANA = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
let checklist = {};          // { 'AAAA-MM-DD': ['id-do-item', ...] }
let dataRefDashboard = null; // null = hoje
const BLOCO_TODO_DIA = {
chave: 'todo', titulo: 'Rotina diária', icone: '☑', cor: '#4D6080',
itens: [
'Responder leads e mensagens do WhatsApp em até 5 minutos no horário de trabalho',
{ t: 'Lembrar os pacientes do atendimento de hoje e do dia seguinte (confirmar presença)', smart: 'agendaConfirmar' },
'Registrar tudo na planilha de pacientes (status, data do contato, próximo passo)'
]
};
const BLOCO_LEADS_DIA = {
chave: 'leads-dia', titulo: 'Leads para contatar', icone: '▧', cor: '#C98A2B',
itens: [
{ t: 'Leads para contatar hoje', smart: 'leadsHoje' }
]
};
const BLOCO_NOTAS_DIA = {
chave: 'notas-dia', titulo: 'Notas do dia', icone: '✎', cor: '#C98A2B', unidade: ['nota', 'notas'], semCheck: true,
itens: [
{ t: 'Notas para hoje', smart: 'notasDia' }
],
previaFn: (ref) => notasDoDia(ref).slice(0, 2).map(r => String(r['Título'] || r['Nota'] || ''))
};
function presencaPendente(ref) {
const limite = adicionarDiasISO(ref, -30);
const posRetorno = (dados['Pós-operatório'] || []).filter(p => igual(p['Retorno agendado?'], 'Sim'));
if (!posRetorno.length) return [];
return (dados['Agenda'] || []).filter(r => {
const d = converterParaISO(r['Data do atendimento']);
if (!d || d >= ref || d < limite) return false;
if (!['Pendente', 'Avisado', 'Confirmado', ''].some(x => igual(r['Status'] || '', x))) return false;
return posRetorno.some(p => mesmoPacienteAgenda(p['Paciente'], r['Paciente']));
}).sort((a, b) => (converterParaISO(a['Data do atendimento']) + normalizarHora(a['Horário'])).localeCompare(converterParaISO(b['Data do atendimento']) + normalizarHora(b['Horário'])));
}
const BLOCO_PRESENCA_DIA = {
chave: 'presenca-retorno', titulo: 'Retornos: compareceu?', icone: '✔', cor: '#39856A', unidade: ['retorno', 'retornos'], semCheck: true,
itens: [
{ t: 'Retornos que já passaram', smart: 'presencaRetorno' }
],
previaFn: (ref) => presencaPendente(ref).slice(0, 2).map(r => String(r['Paciente'] || ''))
};
const CARTILHA = {
0: { turnos: [] },
1: { turnos: [
{ chave: 'seg-leads', titulo: 'Leads e carteira', icone: '☺', cor: '#4D6080', itens: [
'Follow-up dos leads que ainda não agendaram avaliação (sempre mandar mensagem de uma em uma semana)',
'Gestão da carteira: revisar a planilha e atualizar o status de cada paciente',
'Contatar pacientes sumidos (sem retorno há mais de 6 meses) para revisão/limpeza'
] }
] },
2: { turnos: [
{ chave: 'ter-lab', titulo: 'Laboratório', icone: '◈', cor: '#7A6AA8', itens: [
{ t: 'Mandar mensagem para os laboratórios: status de cada trabalho e data de entrega', smart: 'labPendentes' },
{ t: 'Avisar os pacientes cujo trabalho já tem data e agendar a instalação/prova', smart: 'labAvisar' }
] },
{ chave: 'ter-orc', titulo: 'Leads', icone: '▧', cor: '#C98A2B', itens: [
{ t: 'Mandar mensagem para todos que fizeram orçamento na semana passada e não fecharam, convidando para fechar ainda esta semana (oferecer horário na quinta ou sexta)', smart: 'orcSemanaPassada' }
] },
{ chave: 'ter-pos', titulo: 'Pós-operatório', icone: '＋', cor: '#39856A', itens: [
{ t: 'Relacionamento: pós-operatório de quem fez procedimento na semana passada', smart: 'posSemanaPassada' }
] }
] },
3: { turnos: [
{ chave: 'qua-bolsem', titulo: 'Boletos da semana', icone: '▤', cor: '#C85B5B', itens: [
{ t: 'Conferir os boletos que vencem nesta semana e mandar lembrete aos pacientes', smart: 'boletosSemana' }
] },
{ chave: 'qua-bol', titulo: 'Cobrança e baixas', icone: '▤', cor: '#C85B5B', itens: [
{ t: 'Cobrar os boletos vencidos (mensagem educada; sem resposta em 2 dias, ligar)', smart: 'boletosVencidos' },
'Dar baixa nos pagamentos recebidos na planilha financeira',
'Enviar ao doutor a lista de quem está em atraso e há quantos dias'
] },
{ chave: 'qua-rel', titulo: 'Relacionamento', icone: '♧', cor: '#2F8F9D', itens: [
{ t: 'Mensagem de aniversário para os aniversariantes da semana', smart: 'aniversariosSemana' },
'Ortodontia: conferir a lista de manutenções e agendar quem está com manutenção pendente',
'Contatar pacientes com tratamento parado para remarcar'
] }
] },
4: { turnos: [
{ chave: 'qui-orc', titulo: 'Leads', icone: '▧', cor: '#C98A2B', itens: [
{ t: 'Segundo contato com os leads que na terça não fecharam', smart: 'orcSegundoContato' },
'Follow-up dos leads da semana'
] }
] },
5: { turnos: [
{ chave: 'sex-rel', titulo: 'Fechamento da semana', icone: '★', cor: '#354761', itens: [
{ t: 'Relatório da semana para o doutor: leads recebidos, avaliações, orçamentos feitos, fechamentos, boletos em atraso', smart: 'relatorioSemana' }
] }
] },
6: { turnos: [] }
};
const FECHAMENTO_MES = [
{
chave: 'fech-fin', icone: '▤', cor: '#C85B5B', titulo: 'Fechamento do mês — Financeiro', local: 'Dia 30', quando: [], destaque: true,
itens: [
{ t: 'Conferir todos os boletos do mês: pagos, em aberto e em atraso', smart: 'boletosMes' },
{ t: 'Listar os pacientes inadimplentes (nome, valor, dias de atraso) e enviar ao doutor', smart: 'inadimplentes' },
{ t: 'Conferir os boletos do próximo mês e se todos já foram emitidos e enviados', smart: 'boletosProxMes' },
{ t: 'Somar o faturamento do mês (fechado x recebido) e enviar ao doutor', smart: 'faturamentoMes' }
]
},
{
chave: 'fech-trat', icone: '▧', cor: '#C98A2B', titulo: 'Fechamento do mês — Tratamentos pendentes', local: 'Dia 30', quando: [], destaque: true,
itens: [
'Revisar a planilha: quem começou tratamento e não terminou',
'Contatar cada um e agendar a próxima sessão',
{ t: 'Orçamentos do mês que não fecharam: última mensagem antes de arquivar', smart: 'orcMes' },
'Pacientes de ortodontia sem manutenção no mês: agendar'
]
},
{
chave: 'fech-rel', icone: '★', cor: '#354761', titulo: 'Fechamento do mês — Relatórios', local: 'Dia 30', quando: [], destaque: true,
itens: ['Relatório do mês para o doutor: orçamentos x fechamentos, tratamentos pendentes, inadimplência']
}
];
function dataRefISO() { return dataRefDashboard || dataHojeISO(); }
function diaDaSemana(iso) {
const [a, m, d] = iso.split('-').map(Number);
return new Date(a, m - 1, d, 12).getDay();
}
function nomeDiaSemana(iso) { return DIAS_SEMANA[diaDaSemana(iso)]; }
function inicioDaSemanaISO(iso) { // segunda-feira
const dow = diaDaSemana(iso);
return adicionarDiasISO(iso, dow === 0 ? -6 : 1 - dow);
}
function inicioSemanaDomingoISO(iso) {
const [a, m, d] = iso.split('-').map(Number);
const diaSemana = new Date(Date.UTC(a, m - 1, d)).getUTCDay(); // 0 = domingo
return adicionarDiasISO(iso, -diaSemana);
}
function diasEntre(isoA, isoB) {
const [a1, m1, d1] = isoA.split('-').map(Number);
const [a2, m2, d2] = isoB.split('-').map(Number);
return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86400000);
}
function diaFechamentoMesISO(ano, mes0) {
const ultimo = new Date(ano, mes0 + 1, 0).getDate();
const d = new Date(ano, mes0, Math.min(30, ultimo), 12);
while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1);
return formatarDataLocalISO(d);
}
function primeiroNome(nome) {
const p = String(nome || '').trim().split(/\s+/)[0] || '';
return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
}
function ordenarPorVencimento(a, b) {
return (converterParaISO(a['Vencimento']) || '').localeCompare(converterParaISO(b['Vencimento']) || '');
}
function boletosNaoQuitados() {
return (dados['Boletos'] || []).filter(r => !igual(r['Status'], 'Pago') && !igual(r['Status'], 'Cancelado'));
}
function orcamentosAbertos() {
return (dados['Orçamentos'] || []).filter(r => !RESULTADOS_ENCERRADOS.includes(r['Resultado']));
}
const NOMES_FEMININOS = ['beatriz','ingrid','isabel','raquel','rachel','miriam','mirian','carmen','lis','iris','ester','esther','alice','joyce','michele','michelle','rute','ruth','nicole','aline','simone','maite','maitê','cleide','eliane','suzane','lilian','lillian','karen','kelly','jaqueline','solange','rosemeire','rosane','daniele','danielle','edilene','marlene','neide','nadir','leide','luciene','lucilene','sueli','suely','ines','inês','dagmar','elis','liz','viviane','tatiane','tatiana','heloise','heloísa','abigail','sarah','sara','jessica','jéssica','thais','thaís','rebeca','rebecca','lais','laís','noemi','naomi','eloá','eloa'];
const NOMES_MASCULINOS_EM_A = ['luca','lucca','joshua','nikita','mica','jonata','sasha'];
function generoPeloNome(nome) {
const p = String(nome || '').trim().split(/\s+/)[0].toLowerCase();
if (!p) return 'M';
if (NOMES_FEMININOS.indexOf(p) >= 0) return 'F';
if (NOMES_MASCULINOS_EM_A.indexOf(p) >= 0) return 'M';
if (p.endsWith('a') || p.endsWith('ã')) return 'F';
if (/(ene|ane|ine|ice|ise|ide|ete|ice)$/.test(p)) return 'F';
return 'M';
}
function tratamentoPorNome(nome) {
return (generoPeloNome(nome) === 'F' ? 'Sra. ' : 'Sr. ') + primeiroNome(nome);
}
function observacaoDoPaciente(nome) {
const p = (dados['Pacientes'] || []).find(item => igual(item['Paciente'], nome));
return p ? String(p['Observações'] || '') : '';
}
function lerContatoNaObservacao(obs) {
const texto = String(obs || '');
const rel = texto.match(/\b(filh[oa]|espos[oa]|marido|neto|neta|sobrinh[oa]|irm[ãa]o|irm[ãa]|m[ãa]e|pai)\s+(?:de|do|da)\s+(?:(?:dona|seu|sr|sra|senhora|senhor)\.?\s+)?([A-Za-zÀ-ÿ]{2,})/i);
if (rel) {
const parentesco = rel[1].toLowerCase();
const mapa = {
filho: 'do seu filho', filha: 'da sua filha', esposa: 'da sua esposa', esposo: 'do seu esposo', marido: 'do seu marido',
neto: 'do seu neto', neta: 'da sua neta', sobrinho: 'do seu sobrinho', sobrinha: 'da sua sobrinha',
'irmão': 'do seu irmão', irmao: 'do seu irmão', 'irmã': 'da sua irmã', 'mãe': 'da sua mãe', mae: 'da sua mãe', pai: 'do seu pai'
};
return { nome: rel[2], de: mapa[parentesco] || 'do paciente', origem: rel[0] };
}
const sem = texto.match(/\b(filh[oa]|espos[oa]|marido|neto|neta|sobrinh[oa]|irm[ãa]o|irm[ãa]|m[ãa]e|pai)\s+([A-ZÀ-Ý][a-zà-ÿ]{2,})/i);
if (sem && /^[A-ZÀ-Ý]/.test(sem[2]) && !/^(de|do|da|dos|das)$/i.test(sem[2])) {
const mapa2 = { filho: 'do seu filho', filha: 'da sua filha', esposa: 'da sua esposa', esposo: 'do seu esposo', marido: 'do seu marido', neto: 'do seu neto', neta: 'da sua neta', sobrinho: 'do seu sobrinho', sobrinha: 'da sua sobrinha', 'irmão': 'do seu irmão', 'irmã': 'da sua irmã', 'mãe': 'da sua mãe', pai: 'do seu pai' };
return { nome: sem[2], de: mapa2[sem[1].toLowerCase()] || 'do paciente', origem: sem[0] };
}
const resp = texto.match(/respons[áa]vel(?:\s+financeiro)?\s*[:\-]?\s*(?:(?:dona|seu|sr|sra)\.?\s+)?([A-Za-zÀ-ÿ]{2,})/i);
if (resp) return { nome: resp[1], de: 'de', origem: resp[0] };
return null;
}
function saudacaoDoMomento() {
const h = new Date().getHours();
return h < 12 ? 'Bom dia' : (h < 18 ? 'Boa tarde' : 'Boa noite');
}
function diaDaSemanaISO(iso) {
const nomes = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const [a, m, d] = iso.split('-').map(Number);
return nomes[new Date(a, m - 1, d).getDay()];
}
function contatoDoBoleto(r) {
const pacienteNome = r['Paciente'] || '';
const obs = observacaoDoPaciente(pacienteNome) + ' ' + String(r['Observações'] || '');
const lido = lerContatoNaObservacao(obs);
if (lido) {
return {
tratamento: tratamentoPorNome(lido.nome),
senhor: generoPeloNome(lido.nome) === 'F' ? 'A senhora' : 'O senhor',
meu: lido.de + ' ' + primeiroNome(pacienteNome),
aviso: 'Mensagem para ' + tratamentoPorNome(lido.nome) + ' (observação: "' + lido.origem + '")',
terceiro: true
};
}
return { tratamento: tratamentoPorNome(pacienteNome), senhor: generoPeloNome(pacienteNome) === 'F' ? 'A senhora' : 'O senhor', meu: 'seu', aviso: '', terceiro: false };
}
