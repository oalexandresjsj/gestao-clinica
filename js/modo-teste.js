/* ===== MODO DE TESTE LOCAL =====
   Liga sozinho apenas em localhost / 127.0.0.1 / [::1] / *.localhost ou arquivo aberto direto (file://).
   No endereço publicado nada aqui é ativado: o cliente Supabase é criado exatamente como antes.
   Em modo de teste, toda requisição ao Supabase passa por gcTesteFetch, que deixa sair só leituras e
   autenticação; escritas (INSERT, UPDATE, DELETE, UPSERT, RPC, Edge Functions, Storage) nunca saem do navegador. */
(function () {
  var h = String(location.hostname || '').toLowerCase();
  var teste = location.protocol === 'file:' || h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '::1' || /\.localhost$/.test(h);
  window.gcModoTeste = teste;
  if (!teste) return;

  var MSG = 'MODO DE TESTE: alteração bloqueada — nada foi salvo no banco.';
  var fetchOriginal = window.fetch.bind(window);

  function ehSupabase(u) { return /^https:\/\/[a-z0-9-]+\.supabase\.co\//i.test(u); }
  function lerCabecalho(hd, nome) {
    if (!hd) return '';
    try { if (typeof hd.get === 'function') return hd.get(nome) || ''; } catch (e) {}
    for (var k in hd) { if (Object.prototype.hasOwnProperty.call(hd, k) && k.toLowerCase() === nome) return String(hd[k] || ''); }
    return '';
  }
  /* devolve null se pode passar; senão, o nome da operação bloqueada */
  function avaliar(url, metodo, prefer) {
    var p = url.replace(/^https:\/\/[^/]+/i, ''), cam = p.split('?')[0], q = p.indexOf('?') >= 0 ? p.slice(p.indexOf('?')) : '';
    var leitura = metodo === 'GET' || metodo === 'HEAD';
    if (cam.indexOf('/rest/v1/') === 0) {
      if (leitura) return null;   /* GET em /rpc roda em transação somente leitura no PostgREST */
      var tb = cam.slice(9);
      if (tb.indexOf('rpc/') === 0) return 'RPC ' + tb.slice(4);
      if (metodo === 'POST') return (/resolution=/i.test(prefer) ? 'UPSERT' : 'INSERT') + ' em ' + tb;
      if (metodo === 'PATCH' || metodo === 'PUT') return 'UPDATE em ' + tb;
      if (metodo === 'DELETE') return 'DELETE em ' + tb;
      return metodo + ' em ' + tb;
    }
    if (cam.indexOf('/auth/v1/') === 0) {
      if (metodo === 'GET' && cam === '/auth/v1/user') return null;
      if (metodo === 'POST' && cam === '/auth/v1/token' && /grant_type=(password|refresh_token)(&|$)/.test(q)) return null;
      if (metodo === 'POST' && cam === '/auth/v1/logout') return null;
      return 'AUTH ' + metodo + ' ' + cam.slice(9);
    }
    if (cam.indexOf('/functions/v1/') === 0) return 'FUNÇÃO ' + cam.slice(14);
    if (cam.indexOf('/storage/v1/') === 0) return leitura ? null : 'STORAGE ' + metodo + ' ' + cam.slice(12);
    return leitura ? null : metodo + ' ' + cam;
  }

  var tRecarga = null;
  function avisar(op) {
    console.warn('[MODO DE TESTE] Bloqueado: ' + op + ' — nada foi enviado ao Supabase.');
    window.gcTesteBloqueios = (window.gcTesteBloqueios || []).concat([{ quando: new Date().toISOString(), op: op }]);
    if (/^RPC registrar_acesso$/.test(op)) return;   /* registro automático de entrada: só no console */
    var d = document.getElementById('gcTesteUlt');
    if (d) { d.textContent = 'Bloqueado agora: ' + op + ' — NÃO foi salvo.'; d.style.display = 'block'; clearTimeout(d._t); d._t = setTimeout(function () { d.style.display = 'none'; }, 8000); }
    /* recarrega os dados reais para desfazer o que a tela mostrou antes da resposta */
    if (op.indexOf('FUNÇÃO') === 0 || op.indexOf('AUTH') === 0) return;
    clearTimeout(tRecarga);
    tRecarga = setTimeout(function () { try { if (typeof carregarDados === 'function') carregarDados(); } catch (e) {} }, 1200);
  }
  function respostaBloqueio(op) {
    var corpo = JSON.stringify({ code: 'MODO_TESTE', message: MSG + ' (' + op + ')', msg: MSG, error: 'modo_teste', error_description: MSG, details: op, hint: 'Rodando em localhost.' });
    return new Response(corpo, { status: 403, statusText: 'Modo de teste', headers: { 'Content-Type': 'application/json' } });
  }
  function gcTesteFetch(input, init) {
    var op;
    try {
      var url = typeof input === 'string' ? input : (input && input.url) || String(input);
      if (!ehSupabase(url)) return fetchOriginal(input, init);
      var metodo = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
      var prefer = lerCabecalho(init && init.headers, 'prefer') || lerCabecalho(input && input.headers, 'prefer');
      op = avaliar(url, metodo, prefer);
      if (!op) return fetchOriginal(input, init);
    } catch (e) { op = 'requisição não reconhecida'; }   /* na dúvida, bloqueia */
    avisar(op);
    return Promise.resolve(respostaBloqueio(op));
  }
  window.gcTesteFetch = gcTesteFetch;
  window.fetch = gcTesteFetch;   /* segunda barreira: qualquer fetch direto ao Supabase também passa pela regra */

  function faixa() {
    if (document.getElementById('gcTesteFaixa')) return;
    var f = document.createElement('div');
    f.id = 'gcTesteFaixa';
    f.setAttribute('role', 'status');
    f.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483647;pointer-events:none;background:#B91C1C;color:#fff;font:700 12px/1.2 system-ui,Arial,sans-serif;letter-spacing:.04em;text-align:center;padding:5px 8px;box-shadow:0 1px 4px rgba(0,0,0,.35)';
    f.innerHTML = 'MODO DE TESTE — ALTERAÇÕES BLOQUEADAS<div id="gcTesteUlt" style="display:none;font-weight:600;letter-spacing:0;margin-top:3px;background:#7F1D1D;border-radius:4px;padding:3px 6px"></div>';
    document.body.appendChild(f);
    var b = document.createElement('div');
    b.style.cssText = 'position:fixed;inset:0;z-index:2147483646;pointer-events:none;box-shadow:inset 0 0 0 3px #B91C1C';
    document.body.appendChild(b);
    if (document.title.indexOf('[TESTE]') !== 0) document.title = '[TESTE] ' + document.title;
  }
  if (document.body) faixa(); else document.addEventListener('DOMContentLoaded', faixa);
})();
