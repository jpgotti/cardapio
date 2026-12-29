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
  if (!D || D.dia !== hoje) D = { dia: hoje, feito: {}, troca: {} };
  return true;
}
function salva() { guarda.poe('cardapio-dia', JSON.stringify(D)); }

function escolhida(m, g) {
  const id = D.troca[m.id + '.' + g.id] || (g.porDia && g.porDia[agora().getDay()]) || g.padrao;
  return g.opcoes.find(o => o.id === id) || g.opcoes[0];
}
const CORACAO = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21C5 15.5 2 12.300 2 8.500A5.300 5.300 0 0 1 12 6a5.300 5.300 0 0 1 10 2.500C22 12.300 19 15.500 12 21z"/></svg>';
const linhas = ls => ls && ls.length ? '<ul class="itens">' + ls.map(l => '<li><span>' + esc(l.n) + '</span><span>' + esc(l.q) + '</span></li>').join('') + '</ul>' : '';
const rotulo = t => t ? '<h3 class="rotulo">' + esc(t) + '</h3>' : '';
const bloco = (nome, ls) => ls && ls.length ? '<div class="grupo">' + rotulo(nome) + linhas(ls) + '</div>' : '';
/* toda escolha é a mesma peça: caixa com o que está escolhido; tocar abre as opções dentro dela.
   Escolha de um alimento só mostra o peso na própria caixa; prato com vários mostra a lista embaixo. */
function grupo(m, g) {
  const k = m.id + '.' + g.id, at = escolhida(m, g), ab = aberto === k, um = at.linhas.length === 1;
  const det = o => g.nome ? o.linhas.map(l => l.q).join(' + ') : o.linhas.map((l, i) => i ? l.n[0].toLowerCase() + l.n.slice(1) : l.n).join(', ');
  return '<div class="grupo">' + rotulo(g.nome) + '<div class="escolha">' +
    '<button class="trocar" data-abre="' + k + '" aria-expanded="' + ab + '"><span class="nm"><b>' + esc(ab ? 'Escolha uma opção' : at.nome) + '</b>' + (um && !ab ? '<span class="peso">' + esc(at.linhas[0].q) + '</span>' : '') + '</span><span class="acao">' + (ab ? 'Fechar' : 'Trocar') + SETA + '</span></button>' +
    (ab ? '<div class="menu" role="radiogroup" aria-label="' + esc(g.nome || m.nome) + '">' + g.opcoes.map(o => '<button class="op" role="radio" aria-checked="' + (o === at) + '" data-op="' + k + '|' + o.id + '"><span class="ponto"></span><span class="nm">' + esc(o.nome) + '<small>' + esc(det(o)) + '</small></span></button>').join('') + '</div>' : '') +
    '</div>' + (ab || um ? '' : linhas(at.linhas)) + '</div>';
}
/* cartão do topo: quanto já passou, quanto falta e as linhas da semana, tudo vindo do conteúdo */
function topo() {
  const t = C.topo; if (!t) return '';
  const dia = x => Date.UTC(...x.split('-').map((n, i) => i === 1 ? n - 1 : +n)) / 864e5, conta = (n, a, b) => n + ' ' + (n === 1 ? a : b);
  const sem = d => [d >= 7 ? conta(Math.floor(d / 7), 'semana', 'semanas') : '', d % 7 ? conta(d % 7, 'dia', 'dias') : ''].filter(Boolean).join(' e ');
  const foi = dia(D.dia) - dia(t.inicio), falta = dia(t.fim) - dia(D.dia), w = t.semanas[Math.floor(foi / 7)]; if (!w) return '';
  const l = [...w, [t.falta, falta > 0 ? sem(falta) : t.chegou], [t.data, new Date(t.fim + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })]];
  return '<section class="card topo"><h2>' + CORACAO + sem(foi) + '</h2><div class="barra"><i style="width:' + Math.min(100, foi / (foi + falta) * 100) + '%"></i></div>' + linhas(l.map(x => ({ n: x[0], q: x[1] }))) + '</section>';
}
function momento(m) {
  const gs = m.grupos || [], some = new Set(gs.flatMap(g => escolhida(m, g).esconde || []));
  let h = '<section class="card"><h2 class="ref">' + esc(m.nome) + preco(comida(m)) + '</h2>' + (m.inicio ? '<p class="gole">' + esc(m.inicio) + '</p>' : '') +
    bloco(m.antesNome, m.antes) + gs.filter(g => !some.has(g.id)).map(g => grupo(m, g)).join('') + bloco(m.fixosNome, m.fixos);
  if (m.agua) h += '<p class="gole">' + esc(m.agua) + '</p>';
  if (m.tomar) h += '<div class="tomar">' + m.tomar.map(t => '<button class="pil" data-feito="' + t.id + '" aria-pressed="' + !!D.feito[t.id] + '"><span class="bola">' + VISTO + '</span><span><b>' + esc(t.n) + '</b><small>' + esc(t.q) + '</small></span></button>').join('') + '</div>';
  if (m.obs) h += '<p class="gole">' + esc(m.obs) + '</p>';
  return h + '</section>';
}
function hoje() {
  const d = agora(), txt = d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const f = (C.fases || []).find(x => D.dia >= x.de && D.dia <= x.ate);
  return '<header><h1>' + esc(C.titulo) + '</h1><p class="data">' + txt[0].toUpperCase() + txt.slice(1) + '</p></header>' +
    topo() + '<p class="nota">' + esc(C.nota) + '</p>' + (f ? '<section class="card"><h2 class="ref">' + esc(f.nome) + preco(f.linhas) + '</h2>' + linhas(f.linhas) + '</section>' : '') + C.momentos.map(momento).join('');
}
/* soma o que está escolhido na tela Hoje; tabela por 100 g: kcal, proteína, carboidrato, gordura, fibra e custo */
const soma = ls => ls.reduce((t, l) => t.map((x, i) => x + C.alimentos[l.a][i] * l.g / 100), [0, 0, 0, 0, 0, 0]);
const cent = ls => Math.round(soma(ls)[5] * 100), reais = c => 'R$ ' + (c / 100).toFixed(2).replace('.', ',');
const preco = ls => ls.length ? '<span>' + reais(cent(ls)) + '</span>' : '';
function comida(m) {
  const gs = (m.grupos || []).map(g => [g, escolhida(m, g)]), some = new Set(gs.flatMap(x => x[1].esconde || []));
  return (m.antes || []).concat(m.fixos || [], ...gs.filter(x => !some.has(x[0].id)).map(x => x[1].linhas));
}
const mil = n => Math.round(n).toLocaleString('pt-BR');
function gasto() { // Mifflin-St Jeor, mulher
  const g = C.gasto, n = g.nascimento.split('-'), h = D.dia.split('-'), idade = h[0] - n[0] - (h[1] + h[2] < n[1] + n[2] ? 1 : 0);
  const basal = 10 * g.peso + 6.25 * g.altura - 5 * idade - 161;
  return { idade, basal, total: basal * g.fator };
}
function macros() {
  const f = (C.fases || []).find(x => D.dia >= x.de && D.dia <= x.ate), g = C.gasto, G = gasto();
  const ref = C.momentos.map(m => [m.nome, comida(m)]).concat(f ? [['Acréscimo', f.linhas]] : []).filter(x => x[1].length).map(x => [x[0], soma(x[1]), cent(x[1])]);
  const t = ref.reduce((a, r) => a.map((x, i) => x + r[1][i]), [0, 0, 0, 0, 0, 0]), e = 4 * t[1] + 4 * t[2] + 9 * t[3] + 2 * t[4], pc = x => Math.round(x / e * 100) + '%';
  const l = (n, q, s) => '<li><span>' + n + (s ? '<small>' + s + '</small>' : '') + '</span><span>' + q + '</span></li>';
  const cartao = (tit, num, sub, ls, fim) => '<section class="card"><h2>' + tit + '</h2><p class="total"><b>' + num + '</b> kcal</p><p class="gole">' + sub + '</p><ul class="itens mac">' + ls + '</ul>' + (fim ? '<p class="gole">' + fim + '</p>' : '') + '</section>';
  return '<header><h1>Macros</h1></header>' +
    cartao('Cardápio de hoje', mil(t[0]), 'Muda conforme as trocas feitas em Hoje.',
      l('Proteína', mil(t[1]) + ' g', pc(4 * t[1]) + ' das calorias, ' + (t[1] / g.peso).toFixed(1).replace('.', ',') + ' g por kg') + l('Carboidrato', mil(t[2]) + ' g', pc(4 * t[2]) + ' das calorias') + l('Gordura', mil(t[3]) + ' g', pc(9 * t[3]) + ' das calorias') + l('Fibra', mil(t[4]) + ' g') + l('Custo', reais(ref.reduce((a, r) => a + r[2], 0)), 'Estimativa, sem os suplementos')) +
    '<section class="card"><h2>Por refeição</h2><ul class="itens mac">' + ref.map(r => l(esc(r[0]), mil(r[1][0]) + ' kcal', mil(r[1][1]) + ' g de proteína, ' + reais(r[2]))).join('') + '</ul></section>' +
    cartao('Gasto por dia', mil(Math.round((G.total + (f ? f.extra : 0)) / 10) * 10), 'Estimativa, com dia ativo.',
      l('Basal', mil(G.basal) + ' kcal', 'O que o corpo gasta em repouso') + l('Atividade', '+ ' + mil(G.total - G.basal) + ' kcal', esc(g.atividade)) + (f ? l(esc(f.extraNome), '+ ' + f.extra + ' kcal') : ''),
      'Conta feita com ' + g.peso + ' kg, ' + (g.altura / 100).toFixed(2).replace('.', ',') + ' m, ' + G.idade + ' anos e fator ' + String(g.fator).replace('.', ',') + '.');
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
  app.innerHTML = aba === 'macros' ? macros() : p ? consulta(p) : hoje();
  nav.hidden = false;
  nav.innerHTML = [{ id: 'hoje', nome: 'Hoje' }].concat(C.abas).map(x => '<button data-aba="' + x.id + '"' + (x.id === aba ? ' aria-current="page"' : '') + '>' + esc(x.nome) + '</button>').join('');
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !C) return;
  const d = b.dataset; let foco = null;
  if (carregaDia() && !d.aba) { desenha(); return; } // virou o dia com a tela aberta: mostra o dia novo antes de marcar
  if (d.aba) { vaiPara(d.aba); return; }
  if (d.feito) { D.feito[d.feito] = !D.feito[d.feito]; foco = '[data-feito="' + d.feito + '"]'; }
  else if (d.abre) { aberto = aberto === d.abre ? null : d.abre; foco = '[data-abre="' + d.abre + '"]'; }
  else if (d.op) { const [k, o] = d.op.split('|'); D.troca[k] = o; aberto = null; foco = '[data-abre="' + k + '"]'; }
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
  try { C = await abre(k); if (C.icone) $('link[rel=apple-touch-icon]').href = C.icone; } catch (e) { return entrada(e.message === 'rede' || e instanceof TypeError ? 'Sem internet. Tente de novo daqui a pouco.' : 'Esse link não abre o cardápio. Peça o link de novo.'); }
  guarda.poe('cardapio-chave', k);
  if (achaChave(location.hash) !== k) history.replaceState(history.state, '', location.pathname + location.search + '#' + k); // o ícone da tela de início guarda o endereço inteiro
  aba = (history.state && history.state.aba) || 'hoje'; carregaDia(); desenha();
}
const k0 = achaChave(location.hash) || achaChave(guarda.le('cardapio-chave'));
k0 ? tenta(k0) : entrada('');
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
