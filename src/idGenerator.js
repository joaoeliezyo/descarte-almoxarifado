'use strict';

const db = require('./db');

const ultimoIdStmt = db.prepare(
  "SELECT id FROM itens WHERE id LIKE ? ORDER BY id DESC LIMIT 1"
);

function pad(numero, tamanho = 2) {
  return String(numero).padStart(tamanho, '0');
}

// Formata a data/hora local (não UTC) como "AAAA-MM-DD HH:MM:SS",
// para casar com a data usada no prefixo do ID gerado por gerarProximoId.
function formatarDataHora(data) {
  return (
    `${data.getFullYear()}-${pad(data.getMonth() + 1)}-${pad(data.getDate())} ` +
    `${pad(data.getHours())}:${pad(data.getMinutes())}:${pad(data.getSeconds())}`
  );
}

// Gera o próximo ID no formato AAMMDD-NNNN, com NNNN reiniciando em 0001
// a cada novo dia (baseado na data local).
function gerarProximoId(data) {
  const prefixo = `${pad(data.getFullYear() % 100)}${pad(data.getMonth() + 1)}${pad(data.getDate())}`;

  const ultimo = ultimoIdStmt.get(`${prefixo}-%`);

  let proximo = 1;
  if (ultimo) {
    proximo = parseInt(ultimo.id.slice(-4), 10) + 1;
  }

  if (proximo > 9999) {
    throw new Error('Limite diário de 9999 itens cadastrados foi atingido.');
  }

  return `${prefixo}-${pad(proximo, 4)}`;
}

module.exports = { formatarDataHora, gerarProximoId };
