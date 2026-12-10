/* ===== Novo agendamento: tela própria com grade de horários ===== */
let agPendente = null; // agendamento esperando o cadastro completo do paciente
function abrirAgendamentoNovo(pre) {
pre = pre || {};
registroEditando = null;
const dataIni = pre['Data do atendimento'] ? converterParaISO(pre['Data do atendimento']) : '';
document.getElementById('agNovoData').value = dataIni || dataHojeISO();
document.getElementById('agPacienteInput').value = String(pre['Paciente'] || '').toUpperCase();
document.getElementById('agNovoProc').value = pre['Procedimento'] || '';
const selDur = document.getElementById('agNovoDur');
selDur.innerHTML = '<option value="">Padrão (30 min)</option>' + (OPCOES['Duração'] || []).map(d => `<option value="${escaparAtributo(d)}">${escaparHTML(d)}</option>`).join('');
selDur.value = pre['Duração'] || '';
document.getElementById('agNovoHorario').value = normalizarHora(pre['Horário'] || '') || '';
pacBuscaFechar();
document.getElementById('agOverlay').classList.add('show');
agNovoAtualizar();
setTimeout(() => { const campo = document.getElementById('agPacienteInput'); if (campo) campo.focus(); }, 60);
}
function fecharAgendamentoNovo() {
const ov = document.getElementById('agOverlay');
if (ov) ov.classList.remove('show');
pacBuscaFechar();
}
function montarAgendamentoNovo() {
const horario = document.getElementById('agNovoHorario').value;
const proc = String(document.getElementById('agNovoProc').value || '').trim();
return {
'Data do atendimento': document.getElementById('agNovoData').value,
'Horário': normalizarHora(horario) || horario,
'Paciente': String(document.getElementById('agPacienteInput').value || '').trim().toUpperCase(),
'Procedimento': proc ? formatarProcedimento(proc) : '',
'Status': 'Pendente',
'Observações': '',
'Duração': document.getElementById('agNovoDur').value
};
}
function agNovoEscolherHorario(rotulo) {
document.getElementById('agNovoHorario').value = rotulo;
agNovoAtualizar();
}
function agNovoAtualizar() {
const ov = document.getElementById('agOverlay');
if (!ov || !ov.classList.contains('show')) return;
const iso = document.getElementById('agNovoData').value;
const dur = document.getElementById('agNovoDur').value;
const proc = document.getElementById('agNovoProc').value;
const nome = String(document.getElementById('agPacienteInput').value || '').trim().toUpperCase();
const hidden = document.getElementById('agNovoHorario');
const grade = document.getElementById('agNovoGrade');
const titulo = document.getElementById('agNovoTitulo');
const aviso = document.getElementById('agNovoAviso');
// 1) grade de horários do dia
let aviso1 = '';
if (!iso) {
grade.innerHTML = '<div class="ag-novo-vazio">Escolha a data.</div>';
titulo.textContent = 'Horários do dia';
} else {
const [a, m, d] = iso.split('-').map(Number);
const dow = new Date(a, m - 1, d).getDay();
let horas = Array.from(slotsDoDiaSemana(dow)).sort((x, y) => x - y);
if (!horas.length) {
for (let x = 420; x < 1140; x += 30) horas.push(x);
aviso1 = 'Este dia não tem expediente pela escala; mostrando horários padrão.';
}
titulo.textContent = 'Horários de ' + formatarData(iso) + ' (' + diaDaSemanaISO(iso) + ')';
// o horário clicado na agenda chega como "17h30" e os botões usam "17:30": compara no mesmo formato
const sel = normalizarHora(hidden.value);
const selMin = sel ? minutosDe(sel) : -1;
if (selMin >= 0 && horas.indexOf(selMin) < 0) horas = horas.concat(selMin).sort((x, y) => x - y); // clique fora do expediente
let selOk = false;
grade.innerHTML = horas.map(x => {
const rot = rotuloMinutos(x);
const conf = conflitoAgenda({ 'Data do atendimento': iso, 'Horário': rot, 'Duração': dur, 'Procedimento': proc }, '');
if (conf) return `<div class="ag-novo-slot ocupado" title="${escaparAtributo(conf)}">${rot}<small>ocupado</small></div>`;
const marcado = normalizarHora(rot) === sel;
if (marcado) selOk = true;
return `<button type="button" class="ag-novo-slot livre${marcado ? ' sel' : ''}" onclick="agNovoEscolherHorario('${rot}')">${rot}<small>${marcado ? 'escolhido' : 'livre'}</small></button>`;
}).join('');
if (!selOk) hidden.value = '';
}
// 2) situação do paciente
const cls = nome ? classificarPacienteAgenda(nome, '', dados['Pacientes'] || []) : null;
const existe = !!cls && cls.tipo === 'existe';
const novo = !!cls && !existe;
const pronto = !!iso && !!hidden.value && !!nome;
if (!nome) aviso.textContent = aviso1;
else if (novo && cls.tipo === 'similar') aviso.textContent = 'Não achei "' + nome + '" exatamente. Parecido no cadastro: ' + cls.paciente['Paciente'] + '. Escolha esse na lista, ou cadastre.';
else if (novo) aviso.textContent = '"' + nome + '" não está no cadastro. Cadastre o paciente completo e agende, ou agende só com o nome.';
else aviso.textContent = aviso1;
// 3) botões do rodapé
document.getElementById('agNovoSalvar').style.display = existe ? '' : 'none';
document.getElementById('agNovoSalvar').disabled = !(existe && pronto);
document.getElementById('agNovoExtra').classList.toggle('show', novo);
document.getElementById('agNovoSoNomeBtn').disabled = !pronto;
document.getElementById('agNovoCompletoBtn').disabled = !pronto;
}
function agNovoCadastrarCompleto() {
const ag = montarAgendamentoNovo();
if (!ag['Paciente'] || !ag['Data do atendimento'] || !ag['Horário']) { mostrarToast('Escolha a data e um horário livre antes.'); return; }
const conflito = conflitoAgenda(ag, '');
if (conflito) { mostrarToast(conflito); return; }
agPendente = { paciente: ag['Paciente'], dados: ag };
fecharAgendamentoNovo();
abrirPagina('Pacientes');
abrirModal(null, { 'Paciente': ag['Paciente'] });
mostrarToast('Complete o cadastro. Ao salvar, o horário será marcado.');
}
function agNovoSoNome() {
const ag = montarAgendamentoNovo();
if (!ag['Paciente'] || !ag['Data do atendimento'] || !ag['Horário']) { mostrarToast('Escolha a data e um horário livre.'); return; }
gcCadastrarPessoaDaAgenda(Object.assign({}, ag, { 'Telefone': '' }), () => gravarAgendamentoNovo(ag, null));
}
function salvarAgendamentoNovo(event) {
event.preventDefault();
const ag = montarAgendamentoNovo();
if (!ag['Paciente'] || !ag['Data do atendimento'] || !ag['Horário']) { mostrarToast('Escolha o paciente, a data e um horário livre.'); return; }
const existe = classificarPacienteAgenda(ag['Paciente'], '', dados['Pacientes'] || []).tipo === 'existe';
if (!existe) { mostrarToast('Esse paciente não está no cadastro. Use uma das opções abaixo.'); return; }
gravarAgendamentoNovo(ag, null);
}
function gravarAgendamentoNovo(ag, depois) {
const conflito = conflitoAgenda(ag, '');
if (conflito) { mostrarToast(conflito); agNovoAtualizar(); return; }
const botao = document.getElementById('agNovoSalvar');
botao.disabled = true;
botao.textContent = 'Salvando...';
const falhar = (erro) => {
console.error(erro);
botao.disabled = false;
botao.textContent = 'Agendar';
mostrarToast('Não foi possível salvar. Verifique a conexão e tente novamente.');
};
chamarServidor('adicionarRegistro', ['Agenda', ag], (resposta) => {
botao.disabled = false;
botao.textContent = 'Agendar';
fecharAgendamentoNovo();
carregarDados(() => {
mostrarToast(resposta?.mensagem || 'Agendado.');
if (depois) depois();
});
}, falhar);
}
