function mensagemBoleto(r) {
const c = contatoDoBoleto(r);
const venc = converterParaISO(r['Vencimento']);
const hoje = dataHojeISO();
const valor = r['Valor'] ? ' no valor de ' + formatarMoeda(parseNumero(r['Valor'])) : '';
const boleto = c.terceiro ? 'o boleto ' + c.meu : 'o seu boleto';
const abertura = 'Olá, ' + c.tratamento + '! ' + saudacaoDoMomento() + ', tudo bem?';
const fecho = ' Atenciosamente, equipe do Dr. Ítalo Neves.';
const promD = converterParaISO(r['Promessa de pagamento']);
if (promD && String(r['Retorno do paciente'] || '').trim() === 'Respondeu' && promD <= hoje && boletoEmAberto(r)) {
const diaProm = formatarData(promD) + ' (' + diaDaSemanaISO(promD) + ')';
if (promD === hoje) return abertura + ' Passando com carinho para relembrar que ' + boleto + valor + ' ficou combinado para ser pago hoje, dia ' + diaProm + '. ' +
'Se precisar da segunda via ou de qualquer ajuda, é só me chamar por aqui. Obrigado!' + fecho;
return abertura + ' Passando com carinho para relembrar que ' + boleto + valor + ' ficou combinado para ser pago no dia ' + diaProm + ', e ainda não identificamos o pagamento. ' +
'Imprevistos acontecem, então, se precisar, é só nos avisar uma nova data ou pedir a segunda via por aqui. Ficamos à disposição!' + fecho;
}
if (!venc || venc >= hoje) {
let quando = venc ? 'vence no dia ' + formatarData(venc) + ' (' + diaDaSemanaISO(venc) + ')' : 'está próximo do vencimento';
if (venc === hoje) quando = 'vence hoje';
else if (venc && diasEntre(hoje, venc) === 1) quando = 'vence amanhã, dia ' + formatarData(venc);
return abertura + ' Espero que sua semana esteja sendo ótima. Estou entrando em contato para lembrar que ' + boleto + valor + ' ' + quando + '. ' +
'Caso precise da segunda via ou tenha qualquer dúvida, é só me chamar por aqui. Ficamos à disposição.' + fecho;
}
const dias = diasEntre(venc, hoje);
let tempo;
if (dias < 30) tempo = dias === 1 ? 'há 1 dia' : 'há ' + dias + ' dias';
else { const meses = Math.max(1, Math.round(dias / 30)); tempo = meses === 1 ? 'há cerca de 1 mês' : 'há cerca de ' + meses + ' meses'; }
if (dias < 30) {
return abertura + ' Sabemos que a rotina é corrida e que imprevistos acontecem. Estou passando para avisar que ' + boleto + valor +
', com vencimento em ' + formatarData(venc) + ', ainda consta em aberto (' + tempo + '). ' +
'Quando puder, poderia nos confirmar o pagamento ou me dizer uma data prevista? Se precisar da segunda via, eu envio rapidinho.' + fecho;
}
return abertura + ' Sabemos que imprevistos acontecem, por isso estamos entrando em contato para entender como podemos ajudar. ' +
'Identificamos que ' + boleto + valor + ', com vencimento em ' + formatarData(venc) + ', segue em aberto ' + tempo + '. ' +
'Gostaríamos muito de ajudar a regularizar essa pendência. ' + c.senhor + ' consegue nos informar quando poderá realizar o pagamento? ' +
'Se for mais fácil, podemos enviar a segunda via ou combinar outra forma de pagamento. Agradecemos a atenção!' + fecho;
}
/* mesma regra do perfil do paciente: acentos, maiúsculas e espaços sobrando não separam os boletos */
function chaveNomeBoleto(nome) {
return String(nome || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
}
function atrasadosDoPaciente(nome) {
const chave = chaveNomeBoleto(nome);
return (dados['Boletos'] || []).filter(r => boletoAtrasado(r) && chaveNomeBoleto(r['Paciente']) === chave)
.sort((a, b) => (converterParaISO(a['Vencimento']) || '9999').localeCompare(converterParaISO(b['Vencimento']) || '9999'));
}
function mensagemBoletosPaciente(lista) {
const c = contatoDoBoleto(lista[0]);
const linhas = lista.map(r => {
const venc = converterParaISO(r['Vencimento']);
return '• ' + (venc ? 'vencimento em ' + formatarData(venc) : 'sem data de vencimento') +
(r['Valor'] ? ', no valor de ' + formatarMoeda(parseNumero(r['Valor'])) : '');
});
const total = somarValores(lista, 'Valor');
return 'Olá, ' + c.tratamento + '! ' + saudacaoDoMomento() + ', tudo bem? ' +
'Entendemos que a rotina é corrida e que imprevistos acontecem. Estou passando para lembrar que há ' + lista.length + ' boletos ' +
(c.terceiro ? c.meu + ' ' : '') + 'em atraso:\n\n' + linhas.join('\n') +
(total ? '\n\nTotal: ' + formatarMoeda(total) + '.' : '') +
'\n\nQuando puder, poderia nos confirmar o pagamento ou me dizer uma data prevista? ' +
'Se precisar da segunda via ou combinar outra forma de pagamento, é só me chamar por aqui. Atenciosamente, equipe do Dr. Ítalo Neves.';
}
/* Se o paciente tem 2 ou mais boletos em atraso, pergunta qual mensagem enviar. Retorna true quando abriu a pergunta. */
function escolherMensagemBoleto(chave, id) {
const reg = (dados['Boletos'] || []).find(x => String(x.ID) === String(id));
if (!reg || !String(reg['Paciente'] || '').trim()) return false;
const lista = atrasadosDoPaciente(reg['Paciente']);
if (lista.length < 2) return false;
abrirDialogo('Qual mensagem?', (primeiroNome(reg['Paciente'] || '') || 'Esse paciente') + ' tem ' + lista.length + ' boletos em atraso.', '', [
{ rotulo: 'Cancelar' },
{ rotulo: 'Só este boleto', acao: () => copiarMensagem(chave, 'Boletos', id, {}) },
{ rotulo: 'Todos os atrasados (' + lista.length + ')', primario: true, acao: () => copiarMensagem(chave, 'Boletos', id, { lista: lista }) }
]);
return true;
}
/* registra o contato só no boleto clicado, ou em todos os que foram na mensagem combinada */
function registrarContatoBoletos(id, lista) {
(lista || [{ ID: id }]).forEach(r => executarAlternancia('Boletos', r.ID, 'contatoBoletoFeito'));
}
/* janela da lista de atrasados: do dia 1º do mês anterior até hoje */
function inicioJanelaAtraso() {
const [a, m] = dataHojeISO().split('-').map(Number);
const ano = m === 1 ? a - 1 : a;
const mes = m === 1 ? 12 : m - 1;
return ano + '-' + String(mes).padStart(2, '0') + '-01';
}
function atrasadoNaJanela(r) {
const venc = converterParaISO(r['Vencimento']);
return boletoAtrasado(r) && !!venc && venc >= inicioJanelaAtraso();
}
const ENDERECO_CLINICA = 'The Place Business Center, 5º andar, sala 511, Rua Belo Horizonte, nº 19 - Adrianópolis, em frente ao banco Santander';
function normalizarHora(txt) {
const m = String(txt || '').trim().match(/(\d{1,2})\s*[:hH]\s*(\d{2})?/);
if (!m) return '';
const hh = String(Number(m[1])).padStart(2, '0');
const mm = m[2] ? m[2] : '00';
return hh + 'h' + mm;
}
function horaAmigavel(txt) {
const n = normalizarHora(txt);
if (!n) return '';
const [hh, mm] = n.split('h');
return String(Number(hh)) + 'h' + (mm === '00' ? '' : mm);
}
function mensagemAgenda(r) {
const c = contatoDoBoleto(r);
const data = converterParaISO(r['Data do atendimento']);
const hoje = dataHojeISO();
const d = data ? diasEntre(hoje, data) : null;
let quando = data ? diaDaSemanaISO(data) + ', dia ' + formatarData(data).slice(0, 5) : '';
if (d === 0) quando = 'hoje';
else if (d === 1) quando = 'amanhã, ' + diaDaSemanaISO(data) + ' (' + formatarData(data).slice(0, 5) + ')';
const hora = horaAmigavel(r['Horário']);
const atendimento = c.terceiro ? 'do atendimento ' + c.meu : 'do seu atendimento';
const abertura = 'Olá, ' + c.tratamento + '! ' + saudacaoDoMomento() + ', tudo bem?';
return abertura + ' Aqui é o Alexandre, da equipe do Dr. Ítalo Neves. Estou entrando em contato para lembrar ' + atendimento +
(quando ? ' ' + quando : '') + (hora ? ', às ' + hora : '') + '. ' +
'Caso precise remarcar, é só nos avisar com antecedência. ' +
'Nosso endereço: ' + ENDERECO_CLINICA + '.\n\n' +
'Pode nos enviar um "ok" para confirmar a presença?\n\n' +
'Agradecemos desde já! Atenciosamente, Alexandre, equipe do Dr. Ítalo Neves.';
}
function tarefaAgenda(r, ref, esmaecido) {
const data = converterParaISO(r['Data do atendimento']);
const d = diasEntre(ref, data);
const rotuloDia = d === 0 ? 'Hoje' : (d === 1 ? 'Amanhã' : nomeDiaSemana(data));
const st = String(r['Status'] || 'Pendente');
const hora = horaAmigavel(r['Horário']);
return {
urgente: false, aba: 'Agenda', id: r.ID, esmaecido: !!esmaecido,
acao: st === 'Confirmado' ? '' : 'confirmarAgenda', titleAcao: 'O paciente confirmou presença',
menuStatus: true,
tag: esmaecido ? st : rotuloDia, tagClass: 'lembrete',
telefone: obterTelefonePaciente(r['Paciente'] || '') || String(r['Telefone'] || '').trim(),
msg: mensagemAgenda(r),
titulo: (hora ? hora + ' — ' : '') + String(r['Paciente'] || '').toUpperCase(),
descricao: [esmaecido ? rotuloDia + ', ' + formatarData(data).slice(0, 5) : formatarData(data), formatarProcedimento(r['Procedimento'])].filter(Boolean).join(' • ')
};
}
const mensagensCopiaveis = {};
const ICONE_ZAP = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.600 15.100L2 22l5-1.300A10 10 0 1 0 12 2zm0 18.200a8.200 8.200 0 0 1-4.200-1.200l-.3-.2-3 .8.8-2.900-.2-.3A8.200 8.200 0 1 1 12 20.200zm4.500-6.100c-.2-.1-1.500-.7-1.700-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.700 6.700 0 0 1-3.300-2.900c-.2-.4.200-.4.700-1.300.1-.2 0-.3 0-.5l-.8-1.800c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.200s1 2.600 1.100 2.800c.1.200 1.900 2.900 4.600 4.100 1.700.7 2.400.8 3.200.7.500-.1 1.500-.6 1.700-1.200.2-.6.2-1.100.2-1.200-.1-.1-.3-.2-.5-.3z"/></svg>';
let popupBoleto = null;
let painelPacientes = [];
const MESES_NOME = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
function boletoEmAberto(r) {
return !igual(r['Status'], 'Pago') && !igual(r['Status'], 'Cancelado');
}
function boletoAtrasado(r) {
const venc = converterParaISO(r['Vencimento']);
return boletoEmAberto(r) && ((venc && venc < dataHojeISO()) || (!venc && igual(r['Status'], 'Atrasado')));
}
function nomeMes(ym) {
const [a, m] = ym.split('-');
return MESES_NOME[Number(m) - 1] + ' de ' + a;
}
function boletosDoPopup() {
const f = popupBoleto;
if (!f) return [];
const todos = (dados['Boletos'] || []).filter(r => !igual(r['Status'], 'Cancelado'));
let lista = [];
if (f.tipo === 'todos') lista = todos;
else if (f.tipo === 'atrasados') lista = todos.filter(boletoAtrasado);
else if (f.tipo === 'vencer') lista = todos.filter(r => boletoEmAberto(r) && !boletoAtrasado(r));
else if (f.tipo === 'pagos') lista = todos.filter(r => igual(r['Status'], 'Pago'));
else if (f.tipo === 'paciente') lista = todos.filter(r => atrasadoNaJanela(r) && chaveNomeBoleto(r['Paciente']) === chaveNomeBoleto(f.valor));
return lista.sort((a, b) => (converterParaISO(a['Vencimento']) || '9999').localeCompare(converterParaISO(b['Vencimento']) || '9999'));
}
function abrirPopupBoleto(tipo, valor) {
popupBoleto = { tipo, valor: valor || '' };
renderizarPainelBoletos();
}
function fecharPopupBoleto() {
popupBoleto = null;
renderizarPainelBoletos();
}
function abrirDevedor(i) {
const nome = painelPacientes[i];
if (nome) abrirPopupBoleto('paciente', nome);
}
function renderizarPopupBoleto() {
const pop = document.getElementById('bolPop');
if (!popupBoleto || abaAtual !== 'Boletos') { pop.classList.remove('aberto'); pop.innerHTML = ''; return; }
const f = popupBoleto;
const hoje = dataHojeISO();
const lista = boletosDoPopup();
const nomes = { todos: 'Todos os boletos', atrasados: 'Boletos em atraso', vencer: 'Boletos a vencer', pagos: 'Boletos pagos' };
const titulo = f.tipo === 'paciente' ? f.valor : nomes[f.tipo];
const total = somarValores(lista, 'Valor');
let sub = lista.length + (lista.length === 1 ? ' boleto' : ' boletos') + ' · ' + formatarMoeda(total);
if (f.tipo === 'paciente') {
const antigos = atrasadosDoPaciente(f.valor).length - lista.length;
sub += ' · de ' + formatarData(inicioJanelaAtraso()) + ' até hoje' + (antigos > 0 ? ' (+' + antigos + ' mais antigo' + (antigos === 1 ? '' : 's') + ')' : '');
}
const corpo = lista.length ? lista.map(r => {
const venc = converterParaISO(r['Vencimento']);
const pago = igual(r['Status'], 'Pago');
const tel = obterTelefonePaciente(r['Paciente']);
let situ = '';
if (pago) situ = 'Pago';
else if (venc && venc < hoje) { const d = diasEntre(venc, hoje); situ = '<b>' + d + (d === 1 ? ' dia' : ' dias') + ' de atraso</b>'; }
else if (venc) { const d = diasEntre(hoje, venc); situ = d === 0 ? 'Vence hoje' : 'Vence em ' + d + (d === 1 ? ' dia' : ' dias'); }
const ult = converterParaISO(r['Último contato']);
const infoContato = ult ? ' · Último contato: ' + formatarData(ult) : '';
const chave = 'bol:' + r.ID;
const idEsc = escaparAtributo(r.ID);
let acoes = '';
const textoRet = pago ? '' : textoRetornoBoleto(r);
if (!pago && retornoBoleto(r) === 'aguardando') {
acoes += '<button type="button" class="btn btn-secondary" onclick="executarAlternancia(' + "'Boletos', '" + idEsc + "', 'retornoBoleto'" + ')">↩ Paciente respondeu</button>';
}
if (!pago) {
mensagensCopiaveis[chave] = mensagemBoleto(r);
acoes += '<button type="button" class="btn btn-primary" onclick="copiarMensagem(' + "'" + escaparAtributo(chave) + "', 'Boletos', '" + idEsc + "'" + ')">' + ICONE_ZAP + ' Copiar mensagem</button>';
acoes += '<button type="button" class="btn btn-secondary" onclick="executarAlternancia(' + "'Boletos', '" + idEsc + "', 'alternarBoleto'" + ')">✓ Marcar como pago</button>';
}
acoes += '<button type="button" class="btn btn-secondary" onclick="abrirModal(' + "'" + idEsc + "'" + ')">✎ Editar</button>';
return '<div class="bol-item"><div class="bol-item-topo"><div><div class="nome"><span class="gc-pac-link" data-gc-pac="' + escaparAtributo(String(r['Paciente'] || '').trim().toUpperCase()) + '" title="Ver perfil do paciente">' + escaparHTML(r['Paciente'] || '') + '</span></div>' +
'<div class="info">Vencimento ' + formatarData(venc) + ' · ' + situ + (tel ? ' · ' + escaparHTML(tel) : '') + infoContato + '</div>' +
(textoRet ? '<div class="info"><b style="color:var(--blue)">' + escaparHTML(textoRet) + '</b></div>' : '') + '</div>' +
'<div class="valor">' + (r['Valor'] ? formatarMoeda(parseNumero(r['Valor'])) : '—') + '</div></div>' +
(pago ? '' : '<div class="msg">' + (contatoDoBoleto(r).aviso ? '<div class="info"><b style="color:var(--blue)">' + escaparHTML(contatoDoBoleto(r).aviso) + '</b></div>' : '') + escaparHTML(mensagemBoleto(r)) + '</div>') +
'<div class="acoes">' + acoes + '</div></div>';
}).join('') : '<div class="bol-dica">Nenhum boleto aqui.</div>';
pop.innerHTML = '<div class="bol-pop-head"><div><div class="bol-pop-titulo">' + escaparHTML(titulo) + '</div><div class="bol-pop-sub">' + sub + '</div></div>' +
'<button type="button" class="bol-pop-fechar" title="Fechar" onclick="fecharPopupBoleto()">×</button></div>' +
'<div class="bol-pop-corpo">' + corpo + '</div>';
pop.classList.add('aberto');
}
function renderizarRelatorioBoletos(visivel) {
const el = document.getElementById('boletosRelatorio');
el.classList.toggle('ativo', !!visivel);
if (!visivel) { el.innerHTML = ''; return; }
const hoje = dataHojeISO();
const atrasados = (dados['Boletos'] || []).filter(boletoAtrasado)
.sort((a, b) => (converterParaISO(a['Vencimento']) || '').localeCompare(converterParaISO(b['Vencimento']) || ''));
const grupos = {};
atrasados.forEach(r => {
const ym = (converterParaISO(r['Vencimento']) || '0000-00').slice(0, 7);
(grupos[ym] = grupos[ym] || []).push(r);
});
let h = '<h2>Boletos em atraso — ' + formatarData(hoje) + ' · ' + atrasados.length + ' boleto(s) · ' + formatarMoeda(somarValores(atrasados, 'Valor')) + '</h2>';
Object.keys(grupos).sort().forEach(ym => {
const g = grupos[ym];
h += '<h3>' + (ym === '0000-00' ? 'Sem data' : nomeMes(ym)) + ' — ' + g.length + ' boleto(s) · ' + formatarMoeda(somarValores(g, 'Valor')) + '</h3>';
h += '<table><thead><tr><th>Paciente</th><th>Vencimento</th><th>Valor</th><th>Dias de atraso</th><th>Telefone</th><th>Último contato</th></tr></thead><tbody>';
g.forEach(r => {
const venc = converterParaISO(r['Vencimento']);
const ult = converterParaISO(r['Último contato']);
h += '<tr><td><span class="gc-pac-link" data-gc-pac="' + escaparAtributo(String(r['Paciente'] || '').trim().toUpperCase()) + '" title="Ver perfil do paciente">' + escaparHTML(r['Paciente'] || '') + '</span></td><td>' + formatarData(venc) + '</td><td>' + (r['Valor'] ? formatarMoeda(parseNumero(r['Valor'])) : '—') + '</td><td>' +
(venc ? diasEntre(venc, hoje) : '') + '</td><td>' + escaparHTML(obterTelefonePaciente(r['Paciente'])) + '</td><td>' + (ult ? formatarData(ult) : '—') + '</td></tr>';
});
h += '</tbody></table>';
});
el.innerHTML = h;
}
function renderizarPainelBoletos() {
const el = document.getElementById('boletosPainel');
const hoje = dataHojeISO();
const todos = (dados['Boletos'] || []).filter(r => !igual(r['Status'], 'Cancelado'));
const abertos = todos.filter(boletoEmAberto);
const atrasados = abertos.filter(boletoAtrasado);
const aVencer = abertos.length - atrasados.length;
const pagos = todos.filter(r => igual(r['Status'], 'Pago')).length;
const ativo = (t, v) => (popupBoleto && popupBoleto.tipo === t && popupBoleto.valor === (v || '')) ? ' ativo' : '';
const porPac = {};
atrasados.filter(atrasadoNaJanela).forEach(r => {
const nome = String(r['Paciente'] || '').trim();
if (!nome) return;
const chave = chaveNomeBoleto(nome);
const venc = converterParaISO(r['Vencimento']);
if (!porPac[chave]) porPac[chave] = { nome, qtd: 0, soma: 0, primeiro: venc, ultimo: venc };
const p = porPac[chave];
p.qtd++;
p.soma += parseNumero(r['Valor']);
if (venc < p.primeiro) p.primeiro = venc;
if (venc > p.ultimo) p.ultimo = venc;
});
const devedores = Object.values(porPac).sort((a, b) => a.primeiro.localeCompare(b.primeiro) || a.nome.localeCompare(b.nome));
painelPacientes = devedores.map(d => d.nome);
const htmlDev = devedores.length ? devedores.map((d, i) => {
const periodo = d.primeiro === d.ultimo ? 'vencimento ' + formatarData(d.primeiro) : 'vencimentos de ' + formatarData(d.primeiro) + ' a ' + formatarData(d.ultimo);
return '<button type="button" class="bol-dev' + ativo('paciente', d.nome) + '" onclick="abrirDevedor(' + i + ')">' +
'<div class="n">' + escaparHTML(d.nome) + '</div>' +
'<div class="d"><b>' + d.qtd + (d.qtd === 1 ? ' boleto' : ' boletos') + ' em atraso</b> · ' + formatarMoeda(d.soma) + ' · ' + periodo + '</div></button>';
}).join('') : '<div class="bol-dica">Nenhum boleto em atraso neste período. 🎉</div>';
const antigos = atrasados.filter(r => !atrasadoNaJanela(r));
const htmlAntigos = antigos.length ? '<div class="bol-dica">Fora deste período há mais ' + antigos.length + (antigos.length === 1 ? ' boleto' : ' boletos') + ' em atraso (' + formatarMoeda(somarValores(antigos, 'Valor')) + '). Veja no botão “Em atraso”, abaixo.</div>' : '';
el.innerHTML =
'<div class="bol-secao"><h4>Em atraso de ' + formatarData(inicioJanelaAtraso()) + ' até ' + formatarData(hoje) + '</h4><div class="bol-lista">' + htmlDev + '</div>' + htmlAntigos + '</div>' +
'<div class="bol-secao"><h4>Ver lista completa</h4><div class="bol-chips">' +
'<button type="button" class="bol-chip' + ativo('atrasados') + '" onclick="abrirPopupBoleto(' + "'atrasados'" + ')">Em atraso (' + atrasados.length + ')</button>' +
'<button type="button" class="bol-chip' + ativo('vencer') + '" onclick="abrirPopupBoleto(' + "'vencer'" + ')">A vencer (' + aVencer + ')</button>' +
'<button type="button" class="bol-chip' + ativo('pagos') + '" onclick="abrirPopupBoleto(' + "'pagos'" + ')">Pagos (' + pagos + ')</button>' +
'<button type="button" class="bol-chip' + ativo('todos') + '" onclick="abrirPopupBoleto(' + "'todos'" + ')">Todos (' + todos.length + ')</button>' +
'</div></div>';
renderizarPopupBoleto();
}
