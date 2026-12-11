const ABAS = {
'Pacientes': [
'ID', 'Paciente', 'Telefone', 'Data de nascimento', 'Observações'
],
'Agenda': [
'ID', 'Data do atendimento', 'Horário', 'Paciente', 'Telefone',
'Procedimento', 'Status', 'Observações', 'Duração'
],
'Boletos': [
'ID', 'Paciente', 'Valor', 'Vencimento', 'Status',
'Último contato', 'Promessa de pagamento', 'Próxima cobrança',
'Data do pagamento', 'Observações', 'Retorno do paciente'
],
'Pós-operatório': [
'ID', 'Paciente', 'Procedimento', 'Data da cirurgia',
'Data do 1º contato', 'Status do 1º contato',
'Data do 2º contato', 'Status do 2º contato',
'Retorno agendado?'
],
'Laboratório': [
'ID', 'Paciente', 'Material/Serviço', 'Laboratório',
'Data de envio', 'Previsão de entrega', 'Data de recebimento',
'Status', 'Observações'
],
'Orçamentos': [
'ID', 'Paciente', 'Telefone', 'Data da avaliação', 'Queixa principal', 'Contatos feitos',
'Próximo contato', 'Aguardar até', 'Valor do orçamento', 'Tratamento', 'Status',
'Objeção do paciente', 'Último contato', 'Resultado', 'Observações'
],
'Indicações': [
'ID', 'Paciente', 'Status', 'Data do contato',
'Indicado', 'Telefone do indicado', 'Compareceu?',
'Fechou?', 'Valor do tratamento', 'Comissão (1%)',
'Observações'
],
'Rotina': [
'ID', 'Tarefa', 'Frequência', 'Dia programado',
'Data de execução', 'Prazo', 'Status', 'Observações'
],
'Notas': ['ID', 'Nota', 'Data', 'Horário', 'Status', 'Cor', 'Agendamento', 'Aviso', 'Agenda ID', 'Pós-op ID']
};
const CAMPOS_DATA = new Set([
'Data de nascimento', 'Data',
'Vencimento', 'Último contato', 'Promessa de pagamento',
'Próxima cobrança', 'Data do pagamento',
'Data da cirurgia', 'Data do 1º contato', 'Data do 2º contato',
'Data de envio', 'Previsão de entrega', 'Data de recebimento',
'Data da avaliação', 'Próximo contato', 'Aguardar até',
'Data do contato',
'Data de execução', 'Prazo',
'Data do atendimento'
]);
const CAMPOS_AUTO = new Set(['ID', 'Data do 1º contato', 'Data do 2º contato', 'Comissão (1%)', 'Próximo contato']);
const CAMPOS_OBRIGATORIOS = new Set(['Paciente', 'Data da cirurgia', 'Tarefa']);
const CAMPOS_PACIENTE = new Set(['Paciente']);
const COLUNAS_LISTA = {
'Orçamentos': ['Paciente', 'Queixa principal', 'Última conversa', 'Próximo contato'],
'Agenda': ['Data do atendimento', 'Horário', 'Paciente', 'Procedimento', 'Status']
};
const CAMPOS_MAIUSCULO = new Set([
'Paciente', 'Indicado',
'Material/Serviço', 'Laboratório'
]);
const INTERVALOS_LEAD = [1, 3, 5, 10, 15, 30, 45, 60];
const TOTAL_CONTATOS_LEAD = INTERVALOS_LEAD.length;
const RESULTADOS_ENCERRADOS = ['Fechou', 'Não fechou', 'Sem interesse'];
const STATUS_POR_ABA = {
'Boletos': ['Pendente', 'Atrasado', 'Pago', 'Cancelado'],
'Agenda': ['Pendente', 'Avisado', 'Confirmado', 'Compareceu', 'Faltou', 'Desmarcou', 'Cancelado'],
'Laboratório': ['A enviar', 'Em andamento', 'Recebido', 'Cancelado'],
'Orçamentos': ['Em andamento', 'Concluído', 'Cancelado'],
'Indicações': ['Pendente', 'Já falei', 'Indicou', 'Não tem interesse'],
'Rotina': ['Pendente', 'Concluído', 'Cancelado']
};
const OPCOES = {
'Duração': ['1 hora', '1h30', '2 horas', '3 horas'],
'Retorno do paciente': ['Aguardando', 'Respondeu'],
'Material/Serviço': [
'COROA UNITÁRIA',
'PROVISÓRIO',
'PROTOCOLO SUP',
'PROTOCOLO INF',
'PT INF',
'PT SUP',
'PPR (COM GRAMPO)',
'PPR (SEM GRAMPO)',
'PLACA MIORRELAXANTE',
'PRÓTESE (NÃO ESPECIFICADA)'
],
'Laboratório': [
'ARTS DO SORRISO',
'LAB CARLOS HENRIQUE',
'LAB CORTELLI',
'LAB GERSON FERRAZ',
'LAB DENNYS LEÃO'
],
'Status': ['Pendente', 'Já falei', 'Indicou', 'Não tem interesse', 'Em andamento', 'Concluído', 'Pago', 'Atrasado', 'Recebido', 'Cancelado'],
'Status do 1º contato': ['Pendente', 'Realizado', 'Não respondeu', 'Precisa de atenção'],
'Status do 2º contato': ['Pendente', 'Realizado', 'Não respondeu', 'Precisa de atenção'],
'Retorno agendado?': ['Não', 'Sim'],
'Frequência': ['Diária', 'Semanal', 'Quinzenal', 'Mensal', 'Conforme necessidade'],
'Contatos feitos': ['0', '1', '2', '3', '4', '5', '6', '7', '8'],
'Resultado': ['Em aberto', 'Fechou', 'Não fechou', 'Sem interesse'],
'Compareceu?': ['Não', 'Agendado', 'Sim'],
'Fechou?': ['Não', 'Em negociação', 'Sim'],
'Dia programado': ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo']
};
const PROCEDIMENTOS_GRUPO = {
'Implantodontia': [
'Exodontia', 'Enxerto ósseo', 'Cirurgia de instalação de implante',
'Reabertura de implante', 'Instalação de cicatrizador',
'Instalação de mini-pilar', 'Moldagem ou escaneamento',
'Prova de provisório', 'Prova de prótese',
'Instalação de coroa ou prótese definitiva'
],
'Ortodontia': [
'Instalação de aparelho ortodôntico', 'Manutenção ortodôntica',
'Remoção de aparelho ortodôntico', 'Instalação de contenção'
],
'Outros': ['Outro procedimento']
};
const DESCRICOES = {
dashboard: 'Tudo o que precisa ser feito hoje: ligações, cobranças, notas e retornos',
'Pacientes': 'Cadastro permanente e telefones de contato',
'Boletos': 'Controle de cobranças atrasadas e vencimentos do mês',
'Agenda': 'Atendimentos agendados: confirmação com os pacientes (importe o PDF do sistema de agenda)',
'Pós-operatório': 'Acompanhamento dos pacientes após procedimentos',
'Laboratório': 'Controle de materiais enviados e recebidos',
'Orçamentos': 'Leads novos e pacientes com novo tratamento que ainda não fecharam. Registre cada conversa (✍) e, se a pessoa pedir, a data para falar de novo',
'Indicações': 'Base de pacientes cadastrados para indicações e comissão de 1%',
'Rotina': 'Tarefas avulsas e recorrentes da clínica',
'Notas': 'Recados rápidos: fale no microfone ou digite — o que tem data aparece na Rotina (Hoje) no dia'
};
let dados = {};
let abaAtual = 'Agenda';
let registroEditando = null;
let calendarioAberto = null;
document.addEventListener('DOMContentLoaded', () => {
document.getElementById('todayDate').textContent = new Date().toLocaleDateString('pt-BR', {
weekday: 'long', day: '2-digit', month: 'long', year: 'numeric'
});
if (lerPreferencia('menuRecolhido') === 'true') {
document.getElementById('sidebar').classList.add('collapsed');
}
abrirPagina('Agenda');
carregarDados();
document.addEventListener('click', (e) => {
if (!e.target.closest('.date-control')) fecharCalendarios();
});
});
function obterOpcoesCampo(campo, aba = abaAtual) {
if (campo === 'Status' && STATUS_POR_ABA[aba]) {
return STATUS_POR_ABA[aba];
}
return OPCOES[campo] || null;
}
