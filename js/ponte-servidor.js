  /* ===== IA (opcional): entende a frase falada e devolve ordens no formato que o app já executa ===== */
  let gcIaPausaAte = 0;
  const gcDDMM = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
  const gcHHMM = (h) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(h || '')); return m ? m[1].padStart(2, '0') + ':' + m[2] : ''; };
  function gcOrdemDaIA(o) {
    const nome = String((o && o.nome) || '').replace(/[,.;]/g, ' ').replace(/\s+/g, ' ').trim();
    const proc = String((o && o.procedimento) || '').replace(/[,.;]/g, ' ').replace(/\s+/g, ' ').trim();
    const d = gcDDMM(o && o.data), h = gcHHMM(o && o.hora);
    switch (o && o.acao) {
      case 'agendar': {
        if (!nome || !d || !h) return null;
        const dur = Number(o.duracao_min) > 30 ? ' por ' + Math.round(Number(o.duracao_min)) + ' minutos' : '';
        return 'agendar ' + nome + ' ' + d + ' às ' + h + (proc ? ' ' + proc : '') + dur;
      }
      case 'remarcar': return (nome && (d || h)) ? 'remarcar ' + nome + ' para ' + (d ? d + ' ' : '') + (h ? 'às ' + h : '') : null;
      case 'desmarcar': return nome ? 'desmarcar ' + nome + (d ? ' ' + d : '') : null;
      case 'laboratorio': {
        const lim = (x) => String(x || '').replace(/[,.;|]/g, ' ').replace(/\s+/g, ' ').trim();
        const iso = (x) => /^\d{4}-\d{2}-\d{2}$/.test(String(x || '')) ? String(x) : '';
        const mat = lim(o.material);
        if (!nome || !mat) return null;
        return 'LAB|' + JSON.stringify({ nome: nome, material: mat, lab: lim(o.laboratorio), envio: iso(o.data_envio), entrega: iso(o.previsao_entrega) });
      }
      case 'posoperatorio': { const dc = gcDDMM(o.data_cirurgia); return (nome && dc) ? 'pós-operatório ' + nome + ', ' + proc + ', dia ' + dc : null; }
      default: return null;
    }
  }
  async function gcOrdensComIA(texto) {
    const regras = () => gcDividirOrdens(texto);
    const sb = window.gcSb;
    /* sem palavra de agenda/laboratório/pós-operatório, ou lista de compras: não precisa esperar a IA */
    if (!/agend|marc|marq|desmarc|remarc|reagend|encaix|reserv|cancel|lab|p[óo]s|cirurg|oper|confirm|falt|compare/i.test(String(texto || '')) || gcOrdemLista(String(texto || '').trim())) return regras();
    try {
      if (Date.now() < gcIaPausaAte || !sb || !sb.functions || String(texto || '').length > 500) return regras();
      const resp = await Promise.race([
        sb.functions.invoke('sminterpretar-voz-ts', { body: { texto: String(texto).slice(0, 500), hoje: gcHojeISO(0) } }),
        new Promise((_, rej) => setTimeout(() => rej(new Error('tempo')), 7000))
      ]);
      const d = resp && resp.data;
      if (!d || d.ok !== true || !Array.isArray(d.ordens) || !d.ordens.length || d.ordens.length > 6) throw new Error('resposta');
      if (d.uso) console.log('IA tokens:', d.uso.entrada, '+', d.uso.saida);
      const lista = d.ordens.map(gcOrdemDaIA);
      if (lista.some(x => !x)) return regras();   /* nota, faltou dado ou não entendeu: usa o jeito de sempre */
      return lista;
    } catch (e) {
      console.warn("IA indisponível:", e && e.message); gcIaPausaAte = Date.now() + 120000;   /* IA fora do ar: usa as regras por 2 min */
      return regras();
    }
  }

  /* Corretor simples do texto falado: tira "ééé/hum", palavras repetidas e espaços sobrando; ajusta termos que o reconhecimento de voz erra; põe maiúscula no início e ponto final. */
  const GC_TROCAS_VOZ = [
    [/\bpos\s+operat[oó]rio\b/gi, 'pós-operatório'],
    [/\bp[oó]s[\s-]operat[oó]rio\b/gi, 'pós-operatório'],
    [/\bpre\s+operat[oó]rio\b/gi, 'pré-operatório'],
    [/\bor[cç]amento\b/gi, 'orçamento'],
    [/\bendodoncia\b/gi, 'endodontia'],
    [/\bortodoncia\b/gi, 'ortodontia'],
    [/\bperiodoncia\b/gi, 'periodontia'],
    [/\bradiografia\s+panor[aâ]mica\b/gi, 'radiografia panorâmica']
  ];
  function gcCorrigirTexto(texto) {
    let t = String(texto || '').replace(/\s+/g, ' ').trim();
    if (!t) return t;
    t = t.replace(/(^|\s)(?:[eé]{2,}|h?u?m{2,}|hum|ahn|an{2,}|hã|er+)(?=[\s,.;!?]|$)/gi, ' ');
    for (let i = 0; i < 3; i++) t = t.replace(/\b([A-Za-zÀ-ÿ]{2,})(\s+\1)+\b/gi, '$1');
    GC_TROCAS_VOZ.forEach(r => { t = t.replace(r[0], r[1]); });
    t = t.replace(/\s+([,.;:!?])/g, '$1').replace(/\s+/g, ' ').trim();
    if (!t) return t;
    t = t.charAt(0).toUpperCase() + t.slice(1);
    if (!/[.!?…]$/.test(t)) t += '.';
    return t;
  }
  window.gcCorrigirTexto = gcCorrigirTexto;

  async function gcProcessarFala(textoBruto) {
    textoBruto = gcCorrigirTexto(textoBruto);
    const ordens = await gcOrdensComIA(textoBruto);
    if (!ordens.length) return;
    const ok = [], rev = [];
    for (const o of ordens) {
      try {
        const r = await gcExecutarOrdem(o);
        if (r.ok) ok.push(r.ok); else rev.push(r);
      } catch (e) { console.error(e); rev.push({ rev: 'Deu erro ao executar: ' + (e && e.message || e), original: o }); }
    }
    if (ok.length) mostrarToast(ok.join('\n'), { tipo: 'ok', ms: 5500 + 1500 * (ok.length - 1) });
    await new Promise(res => carregarDados(res));
    rev.forEach((r, i) => { r._pos = i + 1; r._total = rev.length; gcFila.push(r); });
    gcProximaRevisao();
  }

  window.gcProcessarFala = gcProcessarFala;
  window.addEventListener('message', (e) => {
    try {
      if (e.origin !== GC_ORIGEM_MIC || !janelaMic || e.source !== janelaMic) return;
      const d = e.data;
      if (!d || d.tipo !== 'ordensMic' || typeof d.texto !== 'string') return;
      gcProcessarFala(d.texto.slice(0, 2000));
    } catch (err) { /* ignora */ }
  });

  let gcAvisouPendente = false;
  async function gcChamar(metodo, args) {
    await window.gcSessao;
    switch (metodo) {
      case 'obterDados': return gcObterDados();
      case 'adicionarRegistro': return gcAdicionarVarios(args[0], [args[1]]);
      case 'adicionarVariosRegistros': return gcAdicionarVarios(args[0], args[1]);
      case 'atualizarRegistro': return gcAtualizar(args[0], args[1], args[2]);
      case 'excluirRegistro': return gcExcluir(args[0], args[1]);
      case 'salvarChecklistItem': return gcChecklist(args[0], args[1], args[2]);
      case 'criarNotaInteligente': return gcCriarNota(args[0], args[1]);
      case 'agendarNotaExistente': return gcAgendarNotaExistente(args[0], args[1]);
      case 'desfazerAgendamentoNota': return gcDesfazerAgendamentoNota(args[0]);
      default:
        if (!gcAvisouPendente) { gcAvisouPendente = true; mostrarToast('Esta função ainda não foi migrada para o novo sistema.'); }
        throw new Error('Função ainda não migrada (' + metodo + ')');
    }
  }
  function chamarServidor(metodo, args, sucesso, falha) {
    gcChamar(metodo, args || []).then(
      (r) => { (sucesso || (() => {}))(r); },
      (e) => { console.error(e); if (falha) falha(e); else mostrarToast('Ocorreu um erro ao comunicar com o banco.'); }
    );
  }

function carregarDados(callbackPosCarga) {
if (!Object.keys(dados).length) {
document.getElementById('cartilhaDia').innerHTML = '<div class="loading">Carregando informações...</div>';
const gradeCarregando = document.getElementById('agendaGrade');
if (gradeCarregando) gradeCarregando.innerHTML = '<div class="loading">Carregando a agenda...</div>';
}
chamarServidor('obterDados', [], (resultado) => {
dados = resultado || {};
checklist = dados['_checklist'] || {};
Object.keys(ABAS).forEach(aba => {
if (!Array.isArray(dados[aba])) dados[aba] = [];
});
atualizarListaPacientes();
atualizarDashboard();
if (document.getElementById('page-module').classList.contains('active')) {
renderizarTabela();
}
carregarEscalaAgenda();
if (!agendaSincronizadaNaSessao && (dados['Agenda'] || []).length) {
agendaSincronizadaNaSessao = true;
sincronizarPacientesDaAgenda(true);
}
if (typeof callbackPosCarga === 'function') callbackPosCarga();
if (window.gcFecharCarregamento) window.gcFecharCarregamento();
}, () => {
if (window.gcFecharCarregamento) window.gcFecharCarregamento();
mostrarToast('Ocorreu um erro ao comunicar com o banco.');
});
}
function obterNomesPacientesCadastrados() {
const nomesUnicos = new Set();
(dados['Pacientes'] || []).forEach(r => {
if (r['Paciente']) nomesUnicos.add(String(r['Paciente']).trim().toUpperCase());
});
return Array.from(nomesUnicos).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}
function atualizarListaPacientes() {
const lista = obterNomesPacientesCadastrados();
document.getElementById('listaPacientes').innerHTML = lista
.map(nome => `<option value="${escaparAtributo(nome)}">`)
.join('');
}
