function abrirModal(id = null, dadosPrePreenchidos = null) {
if (!id && abaAtual === 'Agenda') { abrirAgendamentoNovo(dadosPrePreenchidos || {}); return; }
const ehVirtual = ehRegistroVirtual(id);
registroEditando = ehVirtual ? null : id;
let registro;
if (ehVirtual) {
const itemVirtual = obterListaCompletaIndicacoes().find(r => String(r.ID) === String(id));
registro = Object.assign({}, itemVirtual || {});
delete registro.ID;
delete registro._virtual;
if (!registro['Data do contato']) registro['Data do contato'] = dataHojeISO();
} else if (id) {
registro = Object.assign({}, (dados[abaAtual] || []).find(r => String(r.ID) === String(id)));
} else {
registro = Object.assign({}, dadosPrePreenchidos || {});
if (abaAtual === 'Indicações' && !registro['Data do contato']) {
registro['Data do contato'] = dataHojeISO();
}
if (abaAtual === 'Orçamentos' && (registro['Contatos feitos'] === undefined || registro['Contatos feitos'] === '')) {
registro['Contatos feitos'] = '0';
}
}
if (abaAtual === 'Orçamentos' && registro && (!registro['Resultado'] || registro['Resultado'] === 'Em aberto')) {
const proxCalc = proximoContatoLead(registro);
if (proxCalc) registro['Próximo contato'] = proxCalc;
}
if (!registro && id && !ehVirtual) {
mostrarToast('Registro não encontrado.');
return;
}
document.getElementById('modalTitle').textContent = registroEditando ? 'Editar registro' : 'Novo registro';
if (!registroEditando && abaAtual === 'Boletos') {
renderizarFormularioMultiBoletos(registro);
} else {
const campos = ABAS[abaAtual].filter(c => c !== 'ID');
document.getElementById('formFields').innerHTML = campos.map(c => criarCampo(c, registro[c])).join('');
}
if (abaAtual === 'Indicações') {
recalcularComissaoIndicacao();
}
if (abaAtual === 'Orçamentos' && !registroEditando) prepararTipoNovoOrcamento(registro['Paciente']);
const modalOv = document.getElementById('modalOverlay');
const editandoAg = abaAtual === 'Agenda' && !!registroEditando;
modalOv.classList.toggle('ag-editar', editandoAg);
if (!editandoAg) {
document.querySelectorAll('#recordForm .ag-ed-sub').forEach(e => e.remove());
document.getElementById('saveButton').textContent = 'Salvar registro';
const btnCancelar = document.querySelector('#recordForm .modal-footer .btn-secondary');
if (btnCancelar) btnCancelar.textContent = 'Cancelar';
} else agEditarPreparar(registro);
modalOv.classList.add('show');
}
/* Editar consulta (PC): mesmos campos, com a grade de horários do dia (Livre, Com 1 pessoa, Cheio, Indisponível) */
function agEditarPreparar(registro) {
const form = document.getElementById('recordForm');
const campos = document.getElementById('formFields');
if (!form || !campos) return;
document.getElementById('modalTitle').textContent = 'Editar consulta';
document.getElementById('saveButton').textContent = 'Salvar';
const cancelar = form.querySelector('.modal-footer .btn-secondary');
if (cancelar) cancelar.textContent = 'Voltar';
const pegar = (nome) => Array.from(campos.querySelectorAll('.field')).find(f => { const c = f.querySelector('[name]'); return c && c.getAttribute('name') === nome; });
const ordem = ['Paciente', 'Data do atendimento', 'Horário', 'Duração', 'Procedimento', 'Observações'];
ordem.slice().reverse().forEach(n => { const f = pegar(n); if (f) campos.insertBefore(f, campos.firstChild); });
const pac = pegar('Paciente'), obs = pegar('Observações');
if (pac) pac.classList.add('full');
if (obs) obs.classList.add('full');
let sub = form.querySelector('.ag-ed-sub');
if (!sub) { sub = document.createElement('div'); sub.className = 'ag-ed-sub'; form.insertBefore(sub, campos); }
const iso = converterParaISO(registro['Data do atendimento']) || '';
sub.textContent = [registro['Paciente'] || '', iso ? agDataLongaJanela(iso) + (registro['Horário'] ? ' às ' + horaAmigavel(registro['Horário']) : '') : ''].filter(Boolean).join(' · ');
let box = document.getElementById('agEdGrade');
if (box) box.remove();
box = document.createElement('div');
box.id = 'agEdGrade';
box.className = 'field full ag-ed-box';
if (obs) obs.after(box); else campos.appendChild(box);
form.onchange = agEditarAtualizar;
form.oninput = agEditarAtualizar;
form.onfocusout = agEditarAtualizar;
agEditarAtualizar();
}
function agEditarEscolherHorario(rot) {
const form = document.getElementById('recordForm');
const h = form && form.elements.namedItem('Horário');
if (h) h.value = rot;
agEditarAtualizar();
}
function agEditarAtualizar() {
const form = document.getElementById('recordForm');
const box = document.getElementById('agEdGrade');
if (!form || !box) return;
const campoData = form.elements.namedItem('Data do atendimento');
const iso = campoData ? campoData.value : '';
const campoHora = form.elements.namedItem('Horário');
const hor = campoHora ? normalizarHora(campoHora.value) || '' : '';
if (!iso) { box.innerHTML = '<div class="ag-ed-vazio">Escolha a data para ver os horários do dia.</div>'; return; }
const [a, m, d] = iso.split('-').map(Number);
const dow = new Date(a, m - 1, d).getDay();
const escala = slotsDoDiaSemana(dow);
let horas = Array.from(escala).sort((x, y) => x - y);
let aviso = '';
if (!horas.length) { for (let x = 420; x < 1140; x += 30) horas.push(x); aviso = 'Este dia não tem expediente pela escala; mostrando horários padrão.'; }
const selMin = hor ? minutosDe(hor) : -1;
if (selMin >= 0 && horas.indexOf(selMin) < 0) horas = horas.concat(selMin).sort((x, y) => x - y);
const { occ, longo } = ocupacaoAgendaDia(iso, registroEditando || '');
box.innerHTML = '<div class="ag-ed-titulo">Horários do dia</div>' + (aviso ? '<div class="ag-ed-vazio">' + aviso + '</div>' : '') +
'<div class="ag-ed-grade">' + horas.map(x => {
const rot = rotuloMinutos(x);
const n = occ[x] || 0;
let cls, rotulo, bloq = false;
if (!escala.has(x) && x !== selMin) { cls = 'indisp'; rotulo = 'Indisponível'; bloq = true; }
else if (longo[x] || n >= 2) { cls = 'cheio'; rotulo = 'Cheio'; bloq = true; }
else if (n === 1) { cls = 'um'; rotulo = 'Com 1 pessoa'; }
else { cls = 'livre'; rotulo = 'Livre'; }
const marcado = x === selMin;
if (marcado) bloq = false;
return '<button type="button" class="ag-ed-slot ' + cls + (marcado ? ' sel' : '') + '" title="' + rotulo + '"' + (bloq ? ' disabled' : '') + ' onclick="agEditarEscolherHorario(\'' + rot + '\')">' + rot + '</button>';
}).join('') + '</div>' +
'<div class="ag-ed-legenda"><span class="livre">Livre</span><span class="um">Com 1 pessoa</span><span class="cheio">Cheio</span><span class="indisp">Indisponível</span></div>';
}
/* novo orçamento: escolher se é lead novo ou paciente que já existe (novo tratamento) */
function prepararTipoNovoOrcamento(nome) {
const sel = gcSituacaoPessoa(nome) === 'paciente' ? 'paciente' : 'lead';
document.getElementById('formFields').insertAdjacentHTML('afterbegin',
'<div class="field"><label>Quem é</label><select id="orcTipoNovo">' +
'<option value="lead"' + (sel === 'lead' ? ' selected' : '') + '>Lead novo (ainda não é paciente)</option>' +
'<option value="paciente"' + (sel === 'paciente' ? ' selected' : '') + '>Já é paciente (novo tratamento)</option></select></div>');
const campoNome = document.getElementById('recordForm').elements.namedItem('Paciente');
if (campoNome && campoNome.addEventListener) campoNome.addEventListener('change', () => {
if (gcSituacaoPessoa(campoNome.value) === 'paciente') document.getElementById('orcTipoNovo').value = 'paciente';
});
}
function recalcularComissaoIndicacao() {
if (abaAtual !== 'Indicações') return;
const form = document.getElementById('recordForm');
const inputValor = form.elements.namedItem('Valor do tratamento');
const inputComissao = form.elements.namedItem('Comissão (1%)');
if (!inputValor || !inputComissao) return;
const val = parseNumero(inputValor.value);
inputComissao.value = val > 0 ? (val * 0.01).toFixed(2) : '';
}
function renderizarFormularioMultiBoletos(pre) {
const outrosCampos = ABAS['Boletos'].filter(c => !['ID', 'Paciente', 'Valor', 'Vencimento'].includes(c));
document.getElementById('formFields').innerHTML = `
${criarCampo('Paciente', pre['Paciente'] || '')}
<div class="parcelas-box">
<div class="parcelas-header">
<span>Boletos / Vencimentos deste paciente</span>
<button type="button" class="btn btn-secondary btn-small" onclick="adicionarLinhaParcela()">+ Adicionar mais um boleto</button>
</div>
<div id="listaParcelas"></div>
</div>
${outrosCampos.map(c => criarCampo(c, pre[c])).join('')}
`;
adicionarLinhaParcela(pre['Valor'] || '', converterParaISO(pre['Vencimento'] || ''));
}
/* botão "+ Novo registro" na aba Boletos: pergunta o paciente e oferece repetir o último boleto */
function iniciarNovoBoleto() {
abrirDialogo('Novo boleto', 'Para qual paciente?',
'<div class="field pac-campo" style="margin-bottom:16px"><input type="text" id="dlgData" class="uppercase-input" placeholder="Digite o nome do paciente" autocomplete="off" autocorrect="off" spellcheck="false" oninput="pacSugMostrar(this, \'\')" onblur="setTimeout(pacSugFechar, 150)"><div class="pac-lista"></div></div>', [
{ rotulo: 'Cancelar' },
{ rotulo: 'Continuar', primario: true, acao: escolherTipoNovoBoleto }
]);
const campo = document.getElementById('dlgData');
campo.addEventListener('keydown', e => {
const aberta = pacSugCaixa(campo).classList.contains('aberta') && pacSug.achados.length;
if (e.key === 'Enter' && !aberta) { e.preventDefault(); const nome = campo.value; fecharDialogo(); escolherTipoNovoBoleto(nome); }
else pacSugTecla(e);
});
campo.focus();
}
/* o boleto de vencimento mais distante é o modelo, para o mês seguinte não repetir um já lançado */
function ultimoBoletoDoPaciente(nome) {
const chave = chaveNomeBoleto(nome);
const venc = r => converterParaISO(r['Vencimento']) || '';
return (dados['Boletos'] || []).filter(r => !igual(r['Status'], 'Cancelado') && chaveNomeBoleto(r['Paciente']) === chave)
.sort((a, b) => venc(b).localeCompare(venc(a)))[0] || null;
}
function escolherTipoNovoBoleto(texto) {
const nome = String(texto || '').trim().toUpperCase();
if (!nome) { mostrarToast('Digite o nome do paciente.'); iniciarNovoBoleto(); return; }
const criarNovo = () => abrirModal(null, { 'Paciente': nome });
const ultimo = ultimoBoletoDoPaciente(nome);
if (!ultimo) { criarNovo(); return; }
const venc = converterParaISO(ultimo['Vencimento']) || '';
const proximo = somarUmMesISO(venc);
const valor = ultimo['Valor'] ? formatarMoeda(parseNumero(ultimo['Valor'])) : 'sem valor';
abrirDialogo(nome, 'Último boleto: ' + valor + (venc ? ', vencimento ' + formatarData(venc) : ', sem vencimento') + '.' +
(proximo ? ' Repetir cria o próximo com vencimento em ' + formatarData(proximo) + '.' : ''), '', [
{ rotulo: 'Cancelar' },
{ rotulo: 'Criar um novo', acao: criarNovo },
{ rotulo: 'Repetir o último', primario: true, acao: () => abrirModal(null, {
'Paciente': ultimo['Paciente'], 'Valor': ultimo['Valor'], 'Vencimento': proximo,
'Status': 'Pendente', 'Observações': ultimo['Observações'] || ''
}) }
]);
}
function somarUmMesISO(iso) {
if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
const [ano, mes, dia] = iso.split('-').map(Number);
const proximoMesIndex = mes;
const ultimoDiaProximoMes = new Date(ano, proximoMesIndex + 1, 0).getDate();
const diaAjustado = Math.min(dia, ultimoDiaProximoMes);
const novaData = new Date(ano, proximoMesIndex, diaAjustado, 12);
return formatarDataLocalISO(novaData);
}
function adicionarLinhaParcela(valor = '', vencimentoISO = '') {
const container = document.getElementById('listaParcelas');
if (!container) return;
if (container.children.length > 0 && !valor && !vencimentoISO) {
const ultimaLinha = container.lastElementChild;
valor = ultimaLinha.querySelector('.parcela-valor')?.value || '';
const ultimaDataISO = ultimaLinha.querySelector('.parcela-vencimento')?.value || '';
vencimentoISO = somarUmMesISO(ultimaDataISO);
}
const textoData = vencimentoISO ? formatarData(vencimentoISO) : '';
const row = document.createElement('div');
row.className = 'parcela-row';
row.innerHTML = `
<span class="parcela-num">#1</span>
<input type="number" step="0.01" min="0" class="parcela-valor" value="${escaparAtributo(valor)}" placeholder="Valor (R$)">
<div class="date-control">
<input class="date-hidden parcela-vencimento" type="hidden" value="${escaparAtributo(vencimentoISO)}">
<div class="date-input-wrap">
<input type="text" class="date-input-text" value="${escaparAtributo(textoData)}"
placeholder="Ex: 10/08" maxlength="10"
oninput="mascaraDataDigitada(this)" onblur="finalizarDataDigitada(this)">
<button type="button" class="date-cal-btn" title="Abrir calendário" onclick="abrirCalendario(this)">▦</button>
</div>
<div class="calendar"></div>
</div>
<button type="button" class="parcela-remove" title="Remover linha" onclick="removerLinhaParcela(this)">×</button>
`;
container.appendChild(row);
renumerarParcelas();
}
function removerLinhaParcela(botao) {
const container = document.getElementById('listaParcelas');
if (!container || container.children.length <= 1) {
mostrarToast('Mantenha pelo menos um boleto.');
return;
}
botao.closest('.parcela-row').remove();
renumerarParcelas();
}
function renumerarParcelas() {
document.querySelectorAll('#listaParcelas .parcela-num').forEach((el, idx) => {
el.textContent = `#${idx + 1}`;
});
}
function criarCampo(campo, valor) {
const auto = CAMPOS_AUTO.has(campo);
const obrigatorio = CAMPOS_OBRIGATORIOS.has(campo) ? 'required' : '';
const ehPaciente = CAMPOS_PACIENTE.has(campo);
const ehMaiusculo = CAMPOS_MAIUSCULO.has(campo);
const valorTexto = valor == null ? '' : (ehMaiusculo ? String(valor).toUpperCase() : valor);
if (campo === 'Paciente' && abaAtual === 'Agenda') {
return `
<div class="field pac-campo">
<label>Paciente</label>
<input type="text" id="agPacienteInput" name="Paciente" class="uppercase-input" value="${escaparAtributo(valorTexto)}" autocomplete="off" autocorrect="off" spellcheck="false" required placeholder="Digite parte do nome, telefone ou CPF..." onfocus="pacBuscaMostrar(this)" oninput="pacBuscaMostrar(this)" onkeydown="pacBuscaTecla(event)" onblur="setTimeout(pacBuscaFechar, 150)">
<div class="pac-lista" id="agPacienteLista"></div>
</div>
`;
}
if (campo === 'Paciente' && abaAtual === 'Indicações') {
const listaPacientes = obterNomesPacientesCadastrados();
const valorNormalizado = String(valorTexto).toUpperCase();
const existeNaLista = !valorNormalizado || listaPacientes.includes(valorNormalizado);
const opcaoExtra = !existeNaLista ? optionHTML(valorNormalizado, valorNormalizado) : '';
return `
<div class="field">
<label>Paciente (cadastrado)</label>
<select name="Paciente" required>
<option value="">Selecione o paciente</option>
${opcaoExtra}
${listaPacientes.map(p => optionHTML(p, valorNormalizado)).join('')}
</select>
</div>
`;
}
if (CAMPOS_DATA.has(campo)) {
const dataISO = converterParaISO(valorTexto);
const textoData = dataISO ? formatarData(dataISO) : '';
const bloqueado = auto ? 'disabled' : '';
return `
<div class="field">
<label>${escaparHTML(campo)}${auto ? ' (automático)' : ''}</label>
<div class="date-control">
<input class="date-hidden" type="hidden" name="${escaparAtributo(campo)}" value="${escaparAtributo(dataISO)}" ${bloqueado}>
<div class="date-input-wrap">
<input type="text" class="date-input-text" value="${escaparAtributo(textoData)}"
placeholder="${auto ? 'Automático' : 'DD/MM ou DD/MM/AAAA'}" maxlength="10"
oninput="mascaraDataDigitada(this)" onblur="finalizarDataDigitada(this)" ${bloqueado}>
<button type="button" class="date-cal-btn" title="Abrir calendário" onclick="abrirCalendario(this)" ${bloqueado}>▦</button>
</div>
<div class="calendar"></div>
</div>
</div>
`;
}
if (campo === 'Procedimento' && abaAtual === 'Pós-operatório') {
const grupos = Object.entries(PROCEDIMENTOS_GRUPO).map(([grupo, lista]) => `
<optgroup label="${escaparAtributo(grupo)}">
${lista.map(p => optionHTML(p, valorTexto)).join('')}
</optgroup>
`).join('');
return `
<div class="field">
<label>${escaparHTML(campo)}</label>
<select name="${escaparAtributo(campo)}" ${obrigatorio}>
<option value="">Selecione</option>
${grupos}
</select>
</div>
`;
}
const opcoesCampo = obterOpcoesCampo(campo, abaAtual);
if (opcoesCampo) {
const valorNormalizado = String(ehMaiusculo ? String(valorTexto).toUpperCase() : valorTexto);
const existeNaLista = !valorNormalizado || opcoesCampo.some(op => String(op).toUpperCase() === valorNormalizado.toUpperCase());
const opcaoExtra = !existeNaLista ? optionHTML(valorNormalizado, valorNormalizado) : '';
return `
<div class="field">
<label>${escaparHTML(campo)}</label>
<select name="${escaparAtributo(campo)}" ${obrigatorio}>
<option value="">${campo === 'Duração' ? 'Padrão (30 min)' : 'Selecione'}</option>
${opcaoExtra}
${opcoesCampo.map(op => optionHTML(op, valorNormalizado)).join('')}
</select>
</div>
`;
}
if (campo === 'Observações' || campo === 'Objeção do paciente') {
return `
<div class="field full">
<label>${escaparHTML(campo)}</label>
<textarea name="${escaparAtributo(campo)}" placeholder="Digite aqui...">${escaparHTML(valorTexto)}</textarea>
</div>
`;
}
const ehNumero = campo.toLowerCase().includes('valor') || campo.toLowerCase().includes('comissão');
const tipo = ehNumero ? 'number' : (campo.toLowerCase().includes('telefone') ? 'tel' : 'text');
const passo = ehNumero ? 'step="0.01" min="0"' : '';
const bloqueado = auto ? 'disabled' : '';
// Campo Paciente (fora do cadastro de pacientes): sugestões vêm do cadastro do sistema, não do navegador
const ehBuscaPac = ehPaciente && abaAtual !== 'Pacientes' && !auto;
const listAttr = ehBuscaPac
? 'autocomplete="off" autocorrect="off" spellcheck="false" onfocus="pacSugMostrar(this, \'campo\')" onkeydown="pacSugTecla(event)" onblur="setTimeout(pacSugFechar, 150)"'
: (ehPaciente ? 'autocomplete="off"' : '');
const upperClass = ehMaiusculo ? 'uppercase-input' : '';
let eventoInput = '';
if (ehBuscaPac) {
eventoInput = 'oninput="this.value = this.value.toUpperCase(); pacSugMostrar(this, \'campo\')"';
} else if (ehMaiusculo) {
eventoInput = 'oninput="this.value = this.value.toUpperCase()"';
} else if (campo === 'Valor do tratamento') {
eventoInput = 'oninput="recalcularComissaoIndicacao()"';
}
const fullClass = (!registroEditando && abaAtual === 'Boletos' && campo === 'Paciente') ? 'full' : '';
const placeholder = auto
? 'Calculado automaticamente (1%)'
: (campo.toLowerCase().includes('telefone') ? 'Ex: 92999999999' : `Digite ${campo.toLowerCase()}`);
return `
<div class="field ${fullClass}${ehBuscaPac ? ' pac-campo' : ''}">
<label>${escaparHTML(campo)}${auto ? ' (automático)' : ''}</label>
<input type="${tipo}" class="${upperClass}" name="${escaparAtributo(campo)}" value="${escaparAtributo(valorTexto)}"
${passo} ${obrigatorio} ${bloqueado} ${listAttr} ${eventoInput} placeholder="${escaparAtributo(placeholder)}">
${ehBuscaPac ? '<div class="pac-lista"></div>' : ''}
</div>
`;
}
function optionHTML(opcao, atual) {
const selecionado = String(opcao).toUpperCase() === String(atual).toUpperCase() ? 'selected' : '';
return `<option value="${escaparAtributo(opcao)}" ${selecionado}>${escaparHTML(opcao)}</option>`;
}
function salvarRegistro(event) {
event.preventDefault();
const form = document.getElementById('recordForm');
form.querySelectorAll('.date-input-text:not(:disabled)').forEach(input => finalizarDataDigitada(input));
if (!form.reportValidity()) return;
const dadosFormulario = {};
new FormData(form).forEach((valor, chave) => {
if (chave) {
dadosFormulario[chave] = CAMPOS_MAIUSCULO.has(chave) ? String(valor).trim().toUpperCase() : valor;
}
});
form.querySelectorAll('input[disabled][name]').forEach(el => {
dadosFormulario[el.name] = el.value || '';
});
if (abaAtual === 'Agenda' && dadosFormulario['Horário']) dadosFormulario['Horário'] = normalizarHora(dadosFormulario['Horário']) || dadosFormulario['Horário'];
if (abaAtual === 'Agenda' && dadosFormulario['Procedimento']) dadosFormulario['Procedimento'] = formatarProcedimento(dadosFormulario['Procedimento']);
if (abaAtual === 'Agenda') {
const conflito = conflitoAgenda(dadosFormulario, registroEditando || '');
if (conflito) { mostrarToast(conflito); return; }
}
if (abaAtual === 'Pós-operatório' && !dadosFormulario['Data da cirurgia']) {
mostrarToast('Selecione ou digite a data da cirurgia.');
return;
}
const botao = document.getElementById('saveButton');
botao.disabled = true;
botao.textContent = 'Salvando...';
const editando = registroEditando;
const abaSalva = abaAtual;
const selTipoOrc = document.getElementById('orcTipoNovo');
const tipoOrc = (!editando && abaSalva === 'Orçamentos' && selTipoOrc) ? selTipoOrc.value : '';
/* orçamento que já estava fechado: editar não pergunta o pagamento de novo */
const jaFechado = !!editando && abaSalva === 'Orçamentos' && ((dados['Orçamentos'] || []).find(x => String(x.ID) === String(editando)) || {})['Resultado'] === 'Fechou';
const concluir = (resposta) => {
const pendAg = (!editando && abaSalva === 'Pacientes' && agPendente && String(dadosFormulario['Paciente'] || '').trim().toUpperCase() === agPendente.paciente) ? agPendente : null;
botao.disabled = false;
botao.textContent = abaAtual === 'Agenda' ? 'Salvar' : 'Salvar registro';
fecharModal();
if (pendAg) {
carregarDados(() => { mostrarToast('Paciente cadastrado. Agendando...'); gravarAgendamentoNovo(pendAg.dados, null); });
return;
}
const terminar = () => carregarDados(() => {
mostrarToast(resposta?.mensagem || (editando ? 'Registro atualizado.' : 'Registro cadastrado.'));
if (!jaFechado) verificarProximoPassoOrcamento(abaSalva, dadosFormulario);
});
if (!editando && abaSalva === 'Agenda' && dadosFormulario['Paciente']) {
const r = classificarPacienteAgenda(dadosFormulario['Paciente'], dadosFormulario['Telefone'], dados['Pacientes'] || []);
if (r.tipo === 'novo') {
gcCadastrarPessoaDaAgenda(dadosFormulario, terminar);
return;
}
}
if (tipoOrc && dadosFormulario['Paciente']) {
gcDefinirTipoPessoa(dadosFormulario['Paciente'], tipoOrc, dadosFormulario['Telefone']).then(terminar, e => { console.error(e); terminar(); });
return;
}
terminar();
};
const falhar = (erro) => {
botao.disabled = false;
botao.textContent = abaAtual === 'Agenda' ? 'Salvar' : 'Salvar registro';
console.error(erro);
mostrarToast('Não foi possível salvar. Verifique a conexão e tente novamente.');
};
if (!editando && abaAtual === 'Boletos') {
const linhas = Array.from(document.querySelectorAll('#listaParcelas .parcela-row'));
const listaBoletos = linhas.map(row => ({
...dadosFormulario,
'Valor': row.querySelector('.parcela-valor')?.value || '',
'Vencimento': row.querySelector('.parcela-vencimento')?.value || ''
}));
chamarServidor('adicionarVariosRegistros', ['Boletos', listaBoletos], concluir, falhar);
} else if (editando) {
chamarServidor('atualizarRegistro', [abaAtual, editando, dadosFormulario], concluir, falhar);
} else {
chamarServidor('adicionarRegistro', [abaAtual, dadosFormulario], concluir, falhar);
}
}
function verificarProximoPassoOrcamento(abaOrigem, dadosOrcamento) {
if (abaOrigem !== 'Orçamentos' || dadosOrcamento['Resultado'] !== 'Fechou') return;
/* pergunta como foi pago; entrada e parcelas vão para Boletos (js/leads-avaliacao.js) */
gcPerguntarPagamentoOrc(dadosOrcamento);
}
function virarLead(id) {
const p = (dados['Pacientes'] || []).find(x => String(x.ID) === String(id));
if (!p) { mostrarToast('Paciente não encontrado.'); return; }
const nome = p['Paciente'] || 'Este paciente';
if (gcSituacaoPessoa(nome) === 'lead') { mostrarToast(nome + ' já é lead.'); return; }
const o = gcMapaSituacao()[gcChaveNome(nome)] || {};
if (o.trat || o.fechou) { mostrarToast(nome + ' tem boleto, pós-operatório, laboratório ou orçamento fechado: continua como paciente.'); return; }
/* não apaga de Pacientes: abre a janela de novo orçamento (Lead novo); ao salvar vira lead */
abrirPagina('Orçamentos');
abrirModal(null, { 'Paciente': p['Paciente'], 'Telefone': p['Telefone'] || '' });
}
function confirmarExclusao(id) {
if (ehRegistroVirtual(id)) return;
if (!confirm('Tem certeza de que deseja excluir este registro?')) return;
const abaExcluida = abaAtual;
chamarServidor('excluirRegistro', [abaExcluida, id], () => {
dados[abaExcluida] = (dados[abaExcluida] || []).filter(r => String(r.ID) !== String(id));
atualizarListaPacientes();
if (abaAtual === abaExcluida) renderizarTabela();
atualizarDashboard();
mostrarToast('Registro excluído.');
});
}
function fecharModal() {
agPendente = null;
document.getElementById('modalOverlay').classList.remove('show');
document.getElementById('recordForm').reset();
registroEditando = null;
fecharCalendarios();
}
function mascaraDataDigitada(inputTexto) {
let digitos = inputTexto.value.replace(/\D/g, '').slice(0, 8);
if (digitos.length >= 5) {
inputTexto.value = `${digitos.slice(0, 2)}/${digitos.slice(2, 4)}/${digitos.slice(4)}`;
} else if (digitos.length >= 3) {
inputTexto.value = `${digitos.slice(0, 2)}/${digitos.slice(2)}`;
} else {
inputTexto.value = digitos;
}
if (digitos.length === 4 || digitos.length === 8) {
sincronizarDataDigitada(inputTexto, false);
} else if (digitos.length === 0) {
const hidden = inputTexto.closest('.date-control')?.querySelector('.date-hidden');
if (hidden) hidden.value = '';
}
}
function finalizarDataDigitada(inputTexto) {
sincronizarDataDigitada(inputTexto, true);
}
function sincronizarDataDigitada(inputTexto, formatarCompleto) {
const controle = inputTexto.closest('.date-control');
if (!controle) return;
const hidden = controle.querySelector('.date-hidden');
const bruto = inputTexto.value.trim();
if (!bruto) {
hidden.value = '';
if (hidden.name === 'Data da cirurgia') recalcularPosOperatorio();
return;
}
const digitos = bruto.replace(/\D/g, '');
let dia, mes, ano;
if (digitos.length === 4) {
dia = Number(digitos.slice(0, 2));
mes = Number(digitos.slice(2, 4));
ano = new Date().getFullYear();
} else if (digitos.length === 8) {
dia = Number(digitos.slice(0, 2));
mes = Number(digitos.slice(2, 4));
ano = Number(digitos.slice(4, 8));
} else {
if (formatarCompleto) {
mostrarToast('Data incompleta. Use o formato DD/MM ou DD/MM/AAAA.');
inputTexto.value = hidden.value ? formatarData(hidden.value) : '';
}
return;
}
const teste = new Date(ano, mes - 1, dia, 12);
const dataValida =
teste.getFullYear() === ano &&
teste.getMonth() === mes - 1 &&
teste.getDate() === dia;
if (!dataValida) {
if (formatarCompleto) {
mostrarToast('Data inválida. Verifique o dia e o mês digitados.');
inputTexto.value = hidden.value ? formatarData(hidden.value) : '';
}
return;
}
const iso = formatarDataLocalISO(teste);
hidden.value = iso;
if (formatarCompleto) {
inputTexto.value = formatarData(iso);
}
if (hidden.name === 'Data da cirurgia') recalcularPosOperatorio();
}
function abrirCalendario(botao) {
fecharCalendarios();
const controle = botao.closest('.date-control');
const calendario = controle.querySelector('.calendar');
const hidden = controle.querySelector('.date-hidden');
const inputTexto = controle.querySelector('.date-input-text');
calendarioAberto = { calendario, hidden, inputTexto };
const data = hidden.value ? new Date(hidden.value + 'T12:00:00') : new Date();
calendario.dataset.ano = data.getFullYear();
calendario.dataset.mes = data.getMonth();
desenharCalendario();
calendario.classList.add('open');
}
function fecharCalendarios() {
document.querySelectorAll('.calendar.open').forEach(el => el.classList.remove('open'));
calendarioAberto = null;
}

// Fila de correções da voz (js/voz-ordens.js): quando o formulário aberto pela fila
// é fechado (salvando ou não), abre a próxima correção.
// Fica aqui porque precisa rodar DEPOIS que a função fecharModal (acima) existe.
const gcFecharModalOriginal = fecharModal;
fecharModal = function () {
  gcFecharModalOriginal.apply(this, arguments);
  if (gcModalDaFila) { gcModalDaFila = false; gcFilaAtiva = false; setTimeout(gcProximaRevisao, 350); }
};
