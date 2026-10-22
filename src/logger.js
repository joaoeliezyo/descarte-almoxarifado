'use strict';

const fs = require('node:fs');
const path = require('node:path');

const LOG_DIR = path.join(__dirname, '..', 'data');
const LOG_FILE = path.join(LOG_DIR, 'auditoria.log');

function registrarLog(mensagem) {
  const dataHora = new Date().toLocaleString('pt-BR');
  const linha = `[${dataHora}] ${mensagem}\n`;

  // Imprime no terminal (para o Docker logs)
  console.log(linha.trim());

  // Salva no arquivo físico data/auditoria.log
  try {
    if (!fs.existsSync(LOG_DIR)) {
      fs.mkdirSync(LOG_DIR, { recursive: true });
    }
    fs.appendFileSync(LOG_FILE, linha, 'utf8');
  } catch (err) {
    console.error('Erro ao escrever no arquivo de auditoria:', err.message);
  }
}

module.exports = { registrarLog };
