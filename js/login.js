(function () {
  var SUPABASE_URL = 'https://kazoyedpjzhaicgbviut.supabase.co';
  var SUPABASE_CHAVE_PUBLICA = 'sb_publishable_OfGcpyGLFnqyHjQLBimyaQ_WDyduup4';
  var MINUTOS_SEM_USO = 90;
  var sb = null, falhaCarga = '';
  var opcoesSb = { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } };
  if (window.gcModoTeste === true && typeof window.gcTesteFetch === 'function') opcoesSb.global = { fetch: window.gcTesteFetch };   /* só em localhost */
  try { sb = supabase.createClient(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA, opcoesSb); } catch (e) { falhaCarga = String(e && e.message || e); }
  window.gcSb = sb;
  var $ = function (id) { return document.getElementById(id); };
  var ocioso = null, liberar;
  window.gcSessao = new Promise(function (ok) { liberar = ok; });

  function mostrar(qual) {
    $('gcCarregando').classList.toggle('gc-oculto', qual !== 'carregando');
    $('gcLogin').classList.toggle('gc-carregando', qual === 'carregando');
    $('gcForm').classList.toggle('gc-oculto', qual !== 'login');
    $('gcFormCad').classList.toggle('gc-oculto', qual !== 'cadastro');
    $('gcPend').classList.toggle('gc-oculto', qual !== 'pendente');
    if (qual === 'login') setTimeout(function () { $('gcEmail').focus(); }, 50);
  }
  function erro(t, det) { $('gcErro').textContent = t || ''; $('gcDet').textContent = det || ''; }

  async function sair(motivo) {
    clearTimeout(ocioso);
    try { await sb.auth.signOut(); } catch (e) {}
    try { sessionStorage.setItem('gcMotivo', motivo || ''); } catch (e) {}
    location.reload();
  }
  window.gcSair = sair;

  function reiniciarOcioso() {
    clearTimeout(ocioso);
    ocioso = setTimeout(function () { sair('Você foi desconectado por inatividade. Entre de novo.'); }, MINUTOS_SEM_USO * 60000);
  }

  async function validarEAbrir() {
    var r = await sb.auth.getUser();
    var u = r.data && r.data.user;
    if (!u) { mostrar('login'); return; }
    var p = await sb.from('perfis').select('id,nome,papel,ativo').eq('id', u.id).maybeSingle();
    if (!p.error && p.data && !p.data.ativo) {
      await sb.auth.signOut();
      $('gcPendTx').textContent = 'Seu cadastro foi recebido e está aguardando a liberação do administrador. Tente entrar de novo mais tarde.';
      mostrar('pendente'); return;
    }
    if (p.error || !p.data || !p.data.ativo) {
      await sb.auth.signOut();
      mostrar('login'); erro('Seu acesso não está liberado. Fale com o administrador.');
      return;
    }
    window.gcPerfil = p.data;
    /* a tela da logo continua até a agenda carregar (ponte-servidor.js chama gcFecharCarregamento); 15 s no máximo */
    mostrar('carregando');
    $('gcCarregando').querySelector('p').textContent = 'Carregando a agenda…';
    window.gcFecharCarregamento = function () { $('gcLogin').classList.add('gc-oculto'); $('gcLogin').classList.remove('gc-carregando'); };
    setTimeout(window.gcFecharCarregamento, 15000);
    $('gcSair').classList.remove('gc-oculto');
    ["click", "keydown", "mousemove", "touchstart", "scroll", "wheel", "pointerdown"].forEach(function (ev) { document.addEventListener(ev, reiniciarOcioso, { passive: true, capture: true }); });
    reiniciarOcioso();
    liberar();
  }

  async function entrar() {
    erro('');
    var b = $('gcEntrar'); b.disabled = true; b.textContent = 'Entrando…';
    var r = await sb.auth.signInWithPassword({ email: $('gcEmail').value.trim(), password: $('gcSenha').value });
    b.disabled = false; b.textContent = 'Entrar';
    if (r.error) {
      var m = String(r.error.message || '');
      erro(/rate|many/i.test(m) ? 'Muitas tentativas. Espere alguns minutos.' : (/invalid login/i.test(m) ? 'E-mail ou senha incorretos.' : 'Não foi possível entrar.'), '(detalhe técnico: ' + m + ')');
      return;
    }
    $('gcSenha').value = '';
    mostrar('carregando');
    await validarEAbrir();
  }

  $('gcForm').addEventListener('submit', entrar);
  $('gcIrCad').addEventListener('click', function () { erro(''); $('gcCadErro').textContent = ''; mostrar('cadastro'); setTimeout(function () { $('gcCadNome').focus(); }, 50); });
  $('gcVoltarLogin').addEventListener('click', function () { mostrar('login'); });
  $('gcPendOk').addEventListener('click', function () { mostrar('login'); });
  $('gcFormCad').addEventListener('submit', async function () {
    var er = $('gcCadErro'), b = $('gcCadEnviar'); er.textContent = ''; $('gcCadDet').textContent = '';
    var nome = $('gcCadNome').value.trim(), email = $('gcCadEmail').value.trim(), s1 = $('gcCadSenha').value, s2 = $('gcCadSenha2').value;
    if (!nome) { er.textContent = 'Digite seu nome.'; return; }
    if (s1.length < 12) { er.textContent = 'A senha precisa ter pelo menos 12 caracteres.'; return; }
    if (!/[a-z]/.test(s1) || !/[A-Z]/.test(s1) || !/[0-9]/.test(s1) || !/[^A-Za-z0-9]/.test(s1)) { er.textContent = 'A senha precisa ter letra minúscula, maiúscula, número e símbolo.'; return; }
    if (s1 !== s2) { er.textContent = 'As senhas não são iguais.'; return; }
    b.disabled = true; b.textContent = 'Enviando…';
    var r = {}, det = '';
    try {
      var inv = await sb.functions.invoke('criar-conta', { body: { nome: nome, email: email, senha: s1 } });
      if (inv.error) { det = String(inv.error.message || ''); r.error = { message: det }; }
      else if (!inv.data || !inv.data.ok) { var c = inv.data && inv.data.erro; det = c ? String(c) + (inv.data.detalhe ? ' ' + inv.data.detalhe : '') : 'sem resposta'; r.error = { codigo: c, message: det }; }
    } catch (x) { det = String(x && x.message || x); r.error = { message: det }; }
    b.disabled = false; b.textContent = 'Enviar pedido';
    if (r.error) {
      $('gcCadDet').textContent = '(detalhe técnico: ' + det + ')';
      var cd = r.error.codigo;
      er.textContent = cd === 'existe' ? 'Esse e-mail já tem cadastro. Use "Já tenho conta".' : cd === 'senha' ? 'Senha fraca. Use pelo menos 12 caracteres com maiúscula, minúscula, número e símbolo.' : cd === 'email' ? 'Digite um e-mail válido.' : cd === 'nome' ? 'Digite seu nome.' : 'Não foi possível enviar o pedido. Tente de novo em instantes.';
      return;
    }
    $('gcCadSenha').value = ''; $('gcCadSenha2').value = '';
    $('gcPendTx').textContent = 'Pedido enviado! Agora é só aguardar o administrador liberar seu acesso.';
    mostrar('pendente');
  });
  $('gcSair').addEventListener('click', function () { sair(''); });
  $('gcVer').addEventListener('click', function () {
    var s = $('gcSenha'); var v = s.type === 'password'; s.type = v ? 'text' : 'password'; this.textContent = v ? 'Ocultar senha' : 'Mostrar senha';
  });

  (async function iniciar() {
    var motivo = ''; try { motivo = sessionStorage.getItem('gcMotivo') || ''; sessionStorage.removeItem('gcMotivo'); } catch (e) {}
    if (!sb) { mostrar('login'); erro('Não consegui carregar o sistema de acesso. Confira a internet e recarregue a página.', '(detalhe técnico: ' + falhaCarga + ')'); return; }
    var limite = new Promise(function (_, no) { setTimeout(function () { no(new Error('demorou demais para responder (mais de 15 s)')); }, 15000); });
    try { await Promise.race([validarEAbrir(), limite]); } catch (e) { mostrar('login'); erro('Não foi possível verificar o acesso. Tente entrar de novo.', '(detalhe técnico: ' + String(e && e.message || e) + ')'); }
    if (motivo) erro(motivo);
  })();
})();
