function desenharCalendario() {
if (!calendarioAberto) return;
const { calendario, hidden } = calendarioAberto;
const ano = Number(calendario.dataset.ano);
const mes = Number(calendario.dataset.mes);
const nomeMes = new Date(ano, mes, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
const primeiroDia = new Date(ano, mes, 1).getDay();
const totalDias = new Date(ano, mes + 1, 0).getDate();
const totalAnterior = new Date(ano, mes, 0).getDate();
const hoje = dataHojeISO();
const selecionada = hidden.value;
let dias = '';
for (let i = 0; i < 42; i++) {
let dia, data, classe = '';
if (i < primeiroDia) {
dia = totalAnterior - primeiroDia + i + 1;
data = new Date(ano, mes - 1, dia, 12);
classe = 'other';
} else if (i >= primeiroDia + totalDias) {
dia = i - primeiroDia - totalDias + 1;
data = new Date(ano, mes + 1, dia, 12);
classe = 'other';
} else {
dia = i - primeiroDia + 1;
data = new Date(ano, mes, dia, 12);
}
const iso = formatarDataLocalISO(data);
if (iso === hoje) classe += ' today';
if (iso === selecionada) classe += ' selected';
dias += `<button type="button" class="calendar-day ${classe}" onclick="selecionarData(event, '${iso}')">${dia}</button>`;
}
calendario.innerHTML = `
<div class="calendar-head">
<button type="button" class="calendar-nav" onclick="mudarMes(event, -1)">‹</button>
<span class="calendar-month">${escaparHTML(nomeMes)}</span>
<button type="button" class="calendar-nav" onclick="mudarMes(event, 1)">›</button>
</div>
<div class="calendar-weekdays">${['D','S','T','Q','Q','S','S'].map(d => `<span>${d}</span>`).join('')}</div>
<div class="calendar-days">${dias}</div>
<div class="calendar-footer">
<button type="button" onclick="selecionarData(event, '')">Limpar</button>
<button type="button" onclick="selecionarData(event, '${hoje}')">Hoje</button>
</div>
`;
}
function mudarMes(event, diferenca) {
if (event) event.stopPropagation();
if (!calendarioAberto) return;
const novaData = new Date(
Number(calendarioAberto.calendario.dataset.ano),
Number(calendarioAberto.calendario.dataset.mes) + diferenca,
1
);
calendarioAberto.calendario.dataset.ano = novaData.getFullYear();
calendarioAberto.calendario.dataset.mes = novaData.getMonth();
desenharCalendario();
}
function selecionarData(event, iso) {
if (event) event.stopPropagation();
if (!calendarioAberto) return;
const { hidden, inputTexto } = calendarioAberto;
hidden.value = iso;
if (inputTexto) inputTexto.value = iso ? formatarData(iso) : '';
if (hidden.name === 'Data da cirurgia') recalcularPosOperatorio();
fecharCalendarios();
}
function recalcularPosOperatorio() {
if (abaAtual !== 'Pós-operatório') return;
const formulario = document.getElementById('recordForm');
const dataCirurgia = formulario.elements.namedItem('Data da cirurgia')?.value;
if (!dataCirurgia) {
atualizarCampoAutomatico('Data do 1º contato', '');
atualizarCampoAutomatico('Data do 2º contato', '');
return;
}
const primeiro = ajustarParaDiaUtil(adicionarDiasISO(dataCirurgia, 1));
const segundo = ajustarParaDiaUtil(adicionarDiasISO(primeiro, 5));
atualizarCampoAutomatico('Data do 1º contato', primeiro);
atualizarCampoAutomatico('Data do 2º contato', segundo);
}
function adicionarDiasISO(iso, quantidade) {
const [ano, mes, dia] = iso.split('-').map(Number);
const data = new Date(ano, mes - 1, dia, 12);
data.setDate(data.getDate() + quantidade);
return formatarDataLocalISO(data);
}
function ajustarParaDiaUtil(iso) {
const [ano, mes, dia] = iso.split('-').map(Number);
const data = new Date(ano, mes - 1, dia, 12);
const diaSemana = data.getDay();
if (diaSemana === 6) data.setDate(data.getDate() + 2);
else if (diaSemana === 0) data.setDate(data.getDate() + 1);
return formatarDataLocalISO(data);
}
function atualizarCampoAutomatico(nome, valor) {
const campo = document.getElementById('recordForm').elements.namedItem(nome);
if (!campo) return;
campo.value = valor;
const inputTexto = campo.closest('.date-control')?.querySelector('.date-input-text');
if (inputTexto) inputTexto.value = valor ? formatarData(valor) : '';
}
function gerarProximaTarefaRotina(registro, hoje) {
const freq = registro['Frequência'];
const passos = { 'Diária': 1, 'Semanal': 7, 'Quinzenal': 15 };
if (!passos[freq] && freq !== 'Mensal') return null;
const avancar = (iso) => freq === 'Mensal' ? somarUmMesISO(iso) : adicionarDiasISO(iso, passos[freq]);
let prox = avancar(converterParaISO(registro['Prazo']) || hoje);
while (prox <= hoje) prox = avancar(prox);
if (freq === 'Diária') prox = ajustarParaDiaUtil(prox);
return {
'Tarefa': registro['Tarefa'],
'Frequência': freq,
'Dia programado': registro['Dia programado'] || '',
'Prazo': prox,
'Status': 'Pendente',
'Observações': registro['Observações'] || ''
};
}
function formatarDataLocalISO(data) {
return [
data.getFullYear(),
String(data.getMonth() + 1).padStart(2, '0'),
String(data.getDate()).padStart(2, '0')
].join('-');
}
function dataHojeISO() {
return formatarDataLocalISO(new Date());
}
function converterParaISO(valor) {
if (!valor) return '';
if (valor instanceof Date && !isNaN(valor)) return formatarDataLocalISO(valor);
const texto = String(valor);
if (/^\d{4}-\d{2}-\d{2}/.test(texto)) return texto.slice(0, 10);
const br = texto.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
if (br) return `${br[3]}-${br[2]}-${br[1]}`;
const data = new Date(texto);
return !isNaN(data) ? formatarDataLocalISO(data) : '';
}
function formatarData(valor) {
const iso = converterParaISO(valor);
if (!iso) return String(valor || '');
const [ano, mes, dia] = iso.split('-');
return `${dia}/${mes}/${ano}`;
}
function dataPassou(valor) {
const iso = converterParaISO(valor);
return iso !== '' && iso < dataHojeISO();
}
function igual(valor, comparacao) {
return String(valor || '').trim().toLowerCase() === comparacao.toLowerCase();
}
const CORES_NOTA = ['#FFFFFF', '#FAAFA8', '#F39F76', '#FFF8B8', '#E2F6D3', '#B4DDD3', '#D4E4ED', '#AECCDC', '#D3BFDB', '#F6E2DD', '#E9E3D4', '#EFEFF1'];
const NOMES_COR = ['Padrão', 'Coral', 'Pêssego', 'Areia', 'Hortelã', 'Sálvia', 'Neblina', 'Nuvem', 'Lavanda', 'Argila', 'Giz', 'Grafite'];
let notaPaletaAberta = null;
const ICONE_NOTA = {
mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
ok: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m8 12.500 2.700 2.700L16 9.500"/></svg>',
desfazer: '<svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
cor: '<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 0 18c1.500 0 2-1 1.500-2-.6-1.200.2-2.500 1.700-2.500H17a4 4 0 0 0 4-4C21 6.500 17 3 12 3z"/><circle cx="7.500" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7" r="1"/></svg>',
editar: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9a2.800 2.800 0 0 0-4-4L4 16z"/></svg>',
lixo: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
relogio: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>'
};
let notasFiltro = 'pendentes';
function semAcento(s) {
return s.replace(/[áàâãä]/g, 'a').replace(/[éèêë]/g, 'e').replace(/[íìîï]/g, 'i').replace(/[óòôõö]/g, 'o').replace(/[úùûü]/g, 'u').replace(/ç/g, 'c');
}
