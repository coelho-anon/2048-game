"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { isOffensive, normalize } = require("./nickname-filter.js");

test("bloqueia palavrões comuns em português e inglês", () => {
  for (const value of ["porra", "CARALHO", "bundão", "fdp", "motherfucker", "nigga"]) {
    assert.equal(isOffensive(value), true, value);
  }
});

test("normaliza acentos, leetspeak, letras repetidas e homoglyphs", () => {
  for (const value of ["b0nd40", "b.u.n.d.ã.o", "b_u_n_d_a_o", "fuuuuuck", "pоrra"]) {
    assert.equal(isOffensive(value), true, value);
  }
  assert.equal(normalize("B0ND40"), "bondao");
});

test("bloqueia termos em apelidos compostos sem exigir substring", () => {
  for (const value of ["jogador-porra", "meu fdp", "player b u n d a o"]) {
    assert.equal(isOffensive(value), true, value);
  }
});

test("não bloqueia falsos positivos conhecidos", () => {
  for (const value of [
    "Computador", "Disputa", "Putativo", "Cacetete", "Curso",
    "Deputado", "Pica-pau", "Classic", "Análise FODA", "Neural Grid"
  ]) {
    assert.equal(isOffensive(value), false, value);
  }
});

test("não bloqueia nomes normais nem texto vazio", () => {
  for (const value of ["Coelho", "João Pedro", "Kali2048", "Impact-Player", "", "   "]) {
    assert.equal(isOffensive(value), false, value);
  }
});
