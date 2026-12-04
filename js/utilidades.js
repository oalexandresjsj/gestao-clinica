function escaparHTML(valor) {
return String(valor ?? '')
.replace(/&/g, '&amp;')
.replace(/</g, '&lt;')
.replace(/>/g, '&gt;')
.replace(/"/g, '&quot;')
.replace(/'/g, '&#039;');
}
function escaparAtributo(valor) {
return escaparHTML(valor).replace(/`/g, '&#096;');
}
function mostrarToast(mensagem, opcoes) {
const toast = document.getElementById('toast');
const tipo = opcoes && opcoes.tipo;
toast.className = 'toast' + (tipo ? ' ' + tipo : '');
if (tipo) {
toast.innerHTML = '<span class="t-ico">' + (tipo === 'ok' ? '✓' : '!') + '</span><span class="t-txt">' + escaparHTML(String(mensagem)) + '</span>';
} else {
toast.textContent = mensagem;
}
toast.classList.add('show');
clearTimeout(window.toastTimer);
window.toastTimer = setTimeout(() => toast.classList.remove('show'), (opcoes && opcoes.ms) || 3200);
}
