function fecharDialogo() {
const el = document.getElementById('dlgFundo');
if (el) el.remove();
}
function abrirDialogo(titulo, texto, campoHtml, botoes) {
fecharDialogo();
const fundo = document.createElement('div');
fundo.className = 'dlg-fundo';
fundo.id = 'dlgFundo';
const caixa = document.createElement('div');
caixa.className = 'dlg-caixa';
caixa.innerHTML = '<div class="dlg-titulo">' + escaparHTML(titulo) + '</div><div class="dlg-texto">' + escaparHTML(texto) + '</div>' + (campoHtml || '') + '<div class="dlg-botoes"></div>';
const area = caixa.querySelector('.dlg-botoes');
botoes.forEach(b => {
const btn = document.createElement('button');
btn.type = 'button';
btn.className = 'btn ' + (b.primario ? 'btn-primary' : 'btn-secondary');
btn.textContent = b.rotulo;
btn.addEventListener('click', () => { const v = (document.getElementById('dlgData') || {}).value || ''; fecharDialogo(); if (b.acao) b.acao(v); });
area.appendChild(btn);
});
fundo.appendChild(caixa);
document.body.appendChild(fundo);
}
function perguntarSimNao(titulo, texto, aoSim, aoNao) {
abrirDialogo(titulo, texto, '', [
{ rotulo: 'Não', acao: aoNao },
{ rotulo: 'Sim', primario: true, acao: aoSim }
]);
}
function perguntarRetornoBoleto(registro) {
const nome = primeiroNome(registro['Paciente'] || '');
perguntarSimNao('O paciente respondeu?', nome + ' já deu um retorno sobre o boleto?', () => {
abrirDialogo('Quando ele vai pagar?', 'Informe a data que ' + nome + ' prometeu pagar. Se ele não disse uma data, escolha "Sem data" e vamos considerar o vencimento.',
'<input type="date" id="dlgData">', [
{ rotulo: 'Sem data', acao: () => aplicarRetornoBoleto(registro, '') },
{ rotulo: 'Confirmar', primario: true, acao: (v) => { if (!v) { mostrarToast('Escolha uma data ou use "Sem data".'); return; } aplicarRetornoBoleto(registro, v); } }
]);
}, () => mostrarToast('Ok, segue aguardando o retorno de ' + nome + '.'));
}
function aplicarRetornoBoleto(registro, promessa) {
const hoje = dataHojeISO();
const venc = converterParaISO(registro['Vencimento']);
const dataBase = promessa || (venc && venc >= hoje ? venc : '');
salvarAlteracaoRapida('Boletos', registro, {
'Retorno do paciente': 'Respondeu',
'Promessa de pagamento': promessa,
'Próxima cobrança': promessa ? ajustarParaDiaUtil(promessa) : ajustarParaDiaUtil(adicionarDiasISO(dataBase || hoje, dataBase ? 1 : 2))
});
}
const ICONE_MSG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h7M8.5 14h4"/></svg>';
function copiarTexto(texto, aviso) {
if (!texto) return;
const ok = () => mostrarToast(aviso || 'Copiado!');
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
function copiarContatoTexto(tel) {
const d = String(tel || '').replace(/\D/g, '');
if (!d) return;
copiarTexto(d, 'Contato copiado: ' + d);
}
function copiarMensagem(chave, aba, id, escolha) {
/* escolha: resposta da pergunta "este boleto ou todos os atrasados"; escolha.lista = mensagem combinada */
if (aba === 'Boletos' && !escolha && escolherMensagemBoleto(chave, id)) return;
const lista = escolha && escolha.lista;
let texto = mensagensCopiaveis[chave] || '';
if (aba === 'Boletos' || aba === 'Agenda' || aba === 'Orçamentos') {
const reg = (dados[aba] || []).find(x => String(x.ID) === String(id));
if (reg) texto = aba === 'Agenda' ? mensagemAgenda(reg) : (aba === 'Orçamentos' ? mensagemLeadPadrao(reg) : mensagemBoleto(reg));
}
if (lista) texto = mensagemBoletosPaciente(lista);
if (!texto) return;
const depois = () => {
mostrarToast('Mensagem copiada! É só colar no WhatsApp.');
if (aba === 'Agenda') {
const regAg = (dados['Agenda'] || []).find(x => String(x.ID) === String(id)) || {};
if (igual(regAg['Status'], 'Confirmado')) return;
if (igual(regAg['Status'], 'Avisado')) {
perguntarSimNao('Voltar para pendente?', 'Mensagem copiada. ' + primeiroNome(regAg['Paciente'] || '') + ' já está como avisado. Quer voltar para pendente?', () => executarAlternancia('Agenda', id, 'pendenteAgenda'), null);
} else {
perguntarSimNao('Mensagem copiada!', 'Você já entrou em contato com ' + primeiroNome(regAg['Paciente'] || '') + '?', () => executarAlternancia('Agenda', id, 'contatoAgendaFeito'), null);
}
return;
}
if (aba === 'Orçamentos') { perguntarSimNao('Mensagem copiada!', 'Você já enviou a mensagem ao paciente? Se sim, registro o contato feito e agendo o próximo.', () => executarAlternancia(aba, id, 'contatoOrcamento'), null); return; }
if (aba === 'Boletos') { perguntarSimNao('Mensagem copiada!', 'Você já enviou a mensagem ao paciente? Se sim, vamos registrar o contato ' + (lista ? 'nos ' + lista.length + ' boletos.' : 'neste boleto.'), () => registrarContatoBoletos(id, lista), null); return; }
if (aba) perguntarSimNao('Mensagem copiada!', 'Você já enviou a mensagem ao paciente? Se sim, vamos registrar que ele foi avisado.', () => executarAlternancia(aba, id, aba === 'Agenda' ? 'contatoAgendaFeito' : 'contatoBoletoFeito'), null);
};
const fallback = () => {
const ta = document.createElement('textarea');
ta.value = texto; ta.style.position = 'fixed'; ta.style.opacity = '0';
document.body.appendChild(ta); ta.select();
let ok = false;
try { ok = document.execCommand('copy'); } catch (e) {}
document.body.removeChild(ta);
if (ok) depois(); else mostrarToast('Não consegui copiar');
};
if (navigator.clipboard && navigator.clipboard.writeText) {
navigator.clipboard.writeText(texto).then(depois, fallback);
} else { fallback(); }
}
function retornoBoleto(r) {
if (String(r['Retorno do paciente'] || '').trim() === 'Respondeu') return 'respondeu';
if (String(r['Retorno do paciente'] || '').trim() === 'Aguardando') return 'aguardando';
return converterParaISO(r['Último contato']) ? 'aguardando' : '';
}
function textoRetornoBoleto(r) {
const est = retornoBoleto(r);
const ult = converterParaISO(r['Último contato']);
const prom = converterParaISO(r['Promessa de pagamento']);
if (est === 'aguardando') return 'Avisado' + (ult ? ' em ' + formatarData(ult) : '') + ' — aguardando retorno';
if (est === 'respondeu') return 'Respondeu' + (prom ? ' — vai pagar em ' + formatarData(prom) : ' — sem data combinada (considerar o vencimento)');
return '';
}
