'use strict';
/* O conteúdo vem cifrado em dados.bin; a chave está no link (depois do #) e nunca vai para o servidor. */
const $ = s => document.querySelector(s), app = $('#app'), nav = $('#abas');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const guarda = { le(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, poe(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const SETA = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6l5 5 5-5"/></svg>';
const VISTO = '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 7.5l3 3 6-7"/></svg>';
let C = null, D = null, aba = 'hoje', aberto = null;

/* o dia vira às 4h; ?hoje=aaaa-mm-dd simula a data */
function agora() { const s = new URLSearchParams(location.search).get('hoje'); return s ? new Date(s + 'T12:00:00') : new Date(Date.now() - 4 * 3600e3); }
function chaveDia(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function carregaDia() {
  const hoje = chaveDia(agora()); if (D && D.dia === hoje) return false;
  try { D = JSON.parse(guarda.le('cardapio-dia')); } catch (e) { D = null; }
  if (!D || D.dia !== hoje) D = { dia: hoje, agua: 0, feito: {}, troca: {} };
  return true;
}
function salva() { guarda.poe('cardapio-dia', JSON.stringify(D)); }
const mil = n => n.toLocaleString('pt-BR');

function escolhida(m, g) {
  const id = D.troca[m.id + '.' + g.id] || (g.porDia && g.porDia[agora().getDay()]) || g.padrao;
  return g.opcoes.find(o => o.id === id) || g.opcoes[0];
}
const linhas = ls => ls && ls.length ? '<ul class="itens">' + ls.map(l => '<li><span>' + esc(l.n) + '</span><span>' + esc(l.q) + '</span></li>').join('') + '</ul>' : '';
const nomeia = t => t ? '<h3 class="grupo-nome">' + esc(t) + '</h3>' : '';
const bloco = (nome, ls) => ls && ls.length ? '<div class="grupo">' + (nome ? '<div class="grupo-topo">' + nomeia(nome) + '</div>' : '') + linhas(ls) + '</div>' : '';
/* 2 opções ficam à vista; 3 ou mais abrem no lugar, e a opção escolhida mostra o próprio peso */
function grupo(m, g) {
  const k = m.id + '.' + g.id, at = escolhida(m, g), nome = g.nome || at.nome;
  if (g.opcoes.length === 2) return '<div class="grupo"><div class="grupo-topo">' + nomeia(nome) + '<div class="par" role="radiogroup" aria-label="' + esc(nome) + '">' +
    g.opcoes.map(o => '<button class="par-op" role="radio" aria-checked="' + (o === at) + '" data-op="' + k + '|' + o.id + '">' + esc(o.curto) + '</button>').join('') + '</div></div>' + linhas(at.linhas) + '</div>';
  const ab = aberto === k;
  return '<div class="grupo"><button class="trocar" data-abre="' + k + '" aria-expanded="' + ab + '"><span class="grupo-nome">' + esc(nome) + '</span><span class="acao">' + (ab ? 'Fechar' : 'Trocar') + SETA + '</span></button>' +
    (ab ? '<div class="menu" role="radiogroup" aria-label="' + esc(nome) + '">' + g.opcoes.map(o => {
      const prato = !g.nome, q = prato ? '' : o.linhas.map(l => esc(l.q)).join(' + ');
      return '<button class="op" role="radio" aria-checked="' + (o === at) + '" data-op="' + k + '|' + o.id + '"><span class="ponto"></span><span class="nm">' + esc(o.nome) +
        (prato ? '<small>' + esc(o.linhas.map((l, i) => i ? l.n[0].toLowerCase() + l.n.slice(1) : l.n).join(', ')) + '</small>' : '') + '</span>' + (q ? '<span class="qt">' + q + '</span>' : '') + '</button>';
    }).join('') + '</div>' : linhas(at.linhas)) + '</div>';
}
function momento(m) {
  const gs = m.grupos || [], some = new Set(gs.flatMap(g => escolhida(m, g).esconde || []));
  let h = '<section class="card"><h2>' + esc(m.nome) + '</h2>' + (m.inicio ? '<p class="gole">' + esc(m.inicio) + '</p>' : '') +
    bloco(m.antesNome, m.antes) + gs.filter(g => !some.has(g.id)).map(g => grupo(m, g)).join('') + bloco(m.fixosNome, m.fixos);
  if (m.agua) h += '<p class="gole">' + esc(m.agua) + '</p>';
  if (m.tomar) h += '<div class="tomar">' + m.tomar.map(t => '<button class="pil" data-feito="' + t.id + '" aria-pressed="' + !!D.feito[t.id] + '"><span class="bola">' + VISTO + '</span><span><b>' + esc(t.n) + '</b><small>' + esc(t.q) + '</small></span></button>').join('') + '</div>';
  if (m.obs) h += '<p class="gole">' + esc(m.obs) + '</p>';
  return h + '</section>';
}
function hoje() {
  const a = C.agua, d = agora(), txt = d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const f = (C.fases || []).find(x => D.dia >= x.de && D.dia <= x.ate);
  return '<header><h1>' + esc(C.titulo) + '</h1><p class="data">' + txt[0].toUpperCase() + txt.slice(1) + '</p></header>' +
    '<section class="card"><div class="agua-topo"><h2>Água</h2><span class="agua-num"><b>' + mil(D.agua) + '</b> de ' + mil(a.min) + ' a ' + mil(a.max) + ' ml</span></div>' +
    '<div class="barra"><i style="width:' + Math.min(100, D.agua / a.min * 100) + '%"></i></div>' +
    '<div class="agua-bot"><button class="btn vaz" data-agua="-1" aria-label="Tirar ' + a.passo + ' ml"' + (D.agua ? '' : ' disabled') + '>−</button><button class="btn" data-agua="1">+ ' + a.passo + ' ml</button></div>' +
    '<p class="agua-txt">' + esc(a.texto) + '</p></section>' +
    '<p class="nota">' + esc(C.nota) + '</p>' + (f ? '<section class="card"><h2>' + esc(f.nome) + '</h2>' + linhas(f.linhas) + '</section>' : '') + C.momentos.map(momento).join('');
}
function consulta(p) {
  const uma = p.secoes.length === 1; // aba de um assunto só: o título da tela é o do assunto
  return '<header><h1>' + esc(uma ? p.secoes[0].titulo : p.nome) + '</h1></header>' + p.secoes.map(s => s.alerta
    ? '<section class="card alerta"><h2>' + esc(s.titulo) + '</h2><p>' + esc(s.texto) + '</p></section>'
    : '<section class="sec">' + (uma ? '' : '<h2>' + esc(s.titulo) + '</h2>') + '<div class="card"><ul class="def">' + s.itens.map(x => '<li><h3>' + esc(x[0]) + '</h3><p>' + esc(x[1]) + '</p></li>').join('') + '</ul></div></section>').join('');
}
/* o voltar do celular sai da aba de consulta para Hoje, antes de sair do app */
function vaiPara(a) {
  if (a === aba) { scrollTo({ top: 0 }); return; }
  if (a === 'hoje') { history.back(); return; }
  if (aba === 'hoje') history.pushState({ aba: a }, ''); else history.replaceState({ aba: a }, '');
  mostra(a);
}
function mostra(a) { aba = a; aberto = null; carregaDia(); desenha(); scrollTo(0, 0); }
addEventListener('popstate', e => { if (C) mostra((e.state && e.state.aba) || 'hoje'); });
function desenha() {
  const p = C.abas.find(x => x.id === aba);
  app.innerHTML = p ? consulta(p) : hoje();
  nav.hidden = false;
  nav.innerHTML = [{ id: 'hoje', nome: 'Hoje' }].concat(C.abas).map(x => '<button data-aba="' + x.id + '"' + (x.id === aba ? ' aria-current="page"' : '') + '>' + esc(x.nome) + '</button>').join('');
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !C) return;
  const d = b.dataset; let foco = null;
  if (carregaDia() && !d.aba) { desenha(); return; } // virou o dia com a tela aberta: mostra o dia novo antes de marcar
  if (d.aba) { vaiPara(d.aba); return; }
  if (d.agua) { D.agua = Math.max(0, D.agua + d.agua * C.agua.passo); foco = '[data-agua="' + d.agua + '"]'; }
  else if (d.feito) { D.feito[d.feito] = !D.feito[d.feito]; foco = '[data-feito="' + d.feito + '"]'; }
  else if (d.abre) { aberto = aberto === d.abre ? null : d.abre; foco = '[data-abre="' + d.abre + '"]'; }
  else if (d.op) { const [k, o] = d.op.split('|'); D.troca[k] = o; aberto = null; foco = $('[data-abre="' + k + '"]') ? '[data-abre="' + k + '"]' : '[data-op="' + d.op + '"]'; }
  else return;
  salva(); desenha(); const el = foco && $(foco); if (el) el.focus({ preventScroll: true });
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && C && carregaDia()) desenha(); });

/* abertura */
const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
function achaChave(t) { const m = String(t || '').trim().match(/(?:^|#)([A-Za-z0-9_-]{22})$/); return m ? m[1] : null; }
async function abre(k) {
  const r = await fetch('dados.bin'); if (!r.ok) throw new Error('rede');
  const b = new Uint8Array(await r.arrayBuffer());
  const ch = await crypto.subtle.importKey('raw', b64(k), 'AES-GCM', false, ['decrypt']);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, ch, b.slice(12))));
}
function entrada(msg) {
  nav.hidden = true;
  app.innerHTML = '<header><h1>Cardápio</h1></header><form class="card entrada"><label for="k">Cole aqui o link que você recebeu. É só na primeira vez.</label><input id="k" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="btn">Abrir</button>' + (msg ? '<p class="erro" role="alert">' + msg + '</p>' : '') + '</form>';
  $('form').onsubmit = e => { e.preventDefault(); const k = achaChave($('#k').value); k ? tenta(k) : entrada('Esse link está incompleto. Copie de novo a mensagem inteira.'); };
}
async function tenta(k) {
  try { C = await abre(k); } catch (e) { return entrada(e.message === 'rede' || e instanceof TypeError ? 'Sem internet. Tente de novo daqui a pouco.' : 'Esse link não abre o cardápio. Peça o link de novo.'); }
  guarda.poe('cardapio-chave', k);
  if (achaChave(location.hash) !== k) history.replaceState(history.state, '', location.pathname + location.search + '#' + k); // o ícone da tela de início guarda o endereço inteiro
  aba = (history.state && history.state.aba) || 'hoje'; carregaDia(); desenha();
}
const k0 = achaChave(location.hash) || achaChave(guarda.le('cardapio-chave'));
k0 ? tenta(k0) : entrada('');
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
