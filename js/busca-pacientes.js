/* ===== Busca de paciente no agendamento: acha o trecho em qualquer parte do nome ===== */
let pacAchados = [];
let pacAtivo = 0;
function pacNormaliza(s) {
return semAcento(String(s || '').toLowerCase()).replace(/\s+/g, ' ').trim();
}
function pacSoDigitos(s) {
return String(s == null ? '' : s).replace(/\D/g, '');
}
// Se o texto digitado é só número (com ou sem pontos, traços, parênteses), devolve os dígitos; senão, ''
function pacDigitosDaBusca(trecho) {
const t = String(trecho || '').trim();
if (!t || /[^\d\s().\-\/+]/.test(t)) return '';
const d = pacSoDigitos(t);
return d.length >= 3 ? d : '';
}
// Pacientes cadastrados no sistema (tabela de pacientes), um por nome, com telefone e CPF quando houver
function pacientesCadastrados() {
const mapa = new Map();
(dados['Pacientes'] || []).forEach(r => {
const nome = String(r['Paciente'] || '').trim().toUpperCase();
if (!nome) return;
const p = mapa.get(nome) || { nome, tel: '', cpf: '', dig: '' };
if (!p.tel && r['Telefone']) p.tel = String(r['Telefone']).trim();
if (!p.cpf && r['CPF']) p.cpf = String(r['CPF']).trim();
p.dig += ' ' + pacSoDigitos(r['Telefone']) + ' ' + pacSoDigitos(r['CPF']);
mapa.set(nome, p);
});
return Array.from(mapa.values());
}
// Busca por nome (qualquer parte, sem diferenciar maiúsculas/acentos), telefone ou CPF. Sem limite de resultados.
function pacientesBusca(trecho) {
const q = pacNormaliza(trecho);
const termos = q.split(' ').filter(Boolean);
const todos = pacientesCadastrados();
const porNome = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR');
if (!termos.length) return todos.sort(porNome);
const dig = pacDigitosDaBusca(trecho);
const achados = todos.filter(p => {
const alvo = pacNormaliza(p.nome);
if (termos.every(t => alvo.indexOf(t) >= 0)) return true;
return !!dig && p.dig.indexOf(dig) >= 0;
});
// Ordem: nomes que começam com o que foi digitado primeiro; depois os que têm uma palavra começando com o trecho
const posicao = p => {
const alvo = pacNormaliza(p.nome);
if (alvo.indexOf(q) === 0) return 0;
if ((' ' + alvo).indexOf(' ' + termos[0]) >= 0) return 1;
return 2;
};
return achados.sort((a, b) => (posicao(a) - posicao(b)) || porNome(a, b));
}
function pacientesQueCombinam(trecho) {
return pacientesBusca(trecho).map(p => p.nome);
}
/* ===== Lista de sugestões de pacientes (única para todas as barras): vem só do cadastro, nunca do navegador ===== */
let pacSug = { input: null, achados: [], ativo: 0, modo: '' };
function pacSugCaixa(input) {
return input && input.parentElement ? input.parentElement.querySelector('.pac-lista') : null;
}
function pacSugMostrar(input, modo) {
const caixa = pacSugCaixa(input);
if (!caixa) return;
pacSug = { input, achados: pacientesBusca(input.value), ativo: 0, modo: modo || '' };
caixa.innerHTML = pacSug.achados.length
? pacSug.achados.map((p, i) => `<div class="pac-item${i === 0 ? ' ativo' : ''}" onmousedown="event.preventDefault(); pacSugEscolher(${i})">${escaparHTML(p.nome)}${(p.tel || p.cpf) ? `<small>${escaparHTML([p.tel, p.cpf].filter(Boolean).join(' · '))}</small>` : ''}</div>`).join('')
: '<div class="pac-vazio">Nenhum paciente encontrado.</div>';
caixa.classList.add('aberta');
caixa.scrollTop = 0;
}
// Fecha as listas cujo campo não está mais em foco
function pacSugFechar() {
document.querySelectorAll('.pac-lista.aberta').forEach(c => {
const inp = c.parentElement ? c.parentElement.querySelector('input:not([type="hidden"])') : null;
if (!inp || inp !== document.activeElement) c.classList.remove('aberta');
});
}
function pacSugEscolher(i) {
const input = pacSug.input, p = pacSug.achados[i];
if (!input || !p) return;
input.value = p.nome;
const caixa = pacSugCaixa(input);
if (caixa) caixa.classList.remove('aberta');
if (pacSug.modo === 'busca') renderizarTabela();
if (pacSug.modo === 'agenda' && input.closest('#agForm') && typeof agNovoAtualizar === 'function') agNovoAtualizar();
}
function pacSugTecla(e) {
const caixa = pacSugCaixa(e.target);
if (!caixa || !caixa.classList.contains('aberta') || pacSug.input !== e.target) return;
if (e.key === 'Escape') { e.preventDefault(); caixa.classList.remove('aberta'); return; }
const itens = caixa.querySelectorAll('.pac-item');
if (!itens.length) return;
if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
e.preventDefault();
pacSug.ativo = (pacSug.ativo + (e.key === 'ArrowDown' ? 1 : -1) + itens.length) % itens.length;
itens.forEach((el, i) => el.classList.toggle('ativo', i === pacSug.ativo));
itens[pacSug.ativo].scrollIntoView({ block: 'nearest' });
} else if (e.key === 'Enter') {
e.preventDefault();
pacSugEscolher(pacSug.ativo);
}
}
/* Nomes antigos mantidos para os campos que já os chamam */
function pacBuscaMostrar(input) { pacSugMostrar(input, 'agenda'); }
function pacBuscaFechar() { pacSugFechar(); }
function pacBuscaTecla(e) { pacSugTecla(e); }
/* Busca principal: sugere pacientes nas abas que têm o campo Paciente (Boletos mantém o comportamento próprio) */
function buscaPacMostrar(input) {
const temPaciente = (ABAS[abaAtual] || []).indexOf('Paciente') >= 0;
if (!temPaciente || abaAtual === 'Boletos') { const c = pacSugCaixa(input); if (c) c.classList.remove('aberta'); return; }
pacSugMostrar(input, 'busca');
}
function buscaPacFechar() { pacSugFechar(); }
function buscaPacTecla(e) { pacSugTecla(e); }
