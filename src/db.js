'use strict';

const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'almoxarifado.db');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const db = new DatabaseSync(DB_PATH);

// Função usada em ORDER BY para ordenar corretamente palavras acentuadas
// (ex.: "Álcool" antes de "Detergente"), o que COLLATE NOCASE não resolve.
db.function('sem_acento', { deterministic: true }, (valor) => {
  if (valor === null) return null;
  return String(valor)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
});

// Migração: o id dos itens passou de INTEGER (autoincrement) para TEXT
// (formato AAMMDD-NNNN). Como as tabelas ainda estão vazias na primeira
// versão do sistema, basta recriá-las com o novo schema.
const colunaId = db.prepare("PRAGMA table_info('itens')").all().find((c) => c.name === 'id');
if (colunaId && colunaId.type.toUpperCase() === 'INTEGER') {
  const totalItens = db.prepare('SELECT COUNT(*) AS total FROM itens').get().total;
  if (totalItens === 0) {
    db.exec('DROP TABLE IF EXISTS anexos; DROP TABLE IF EXISTS itens;');
  } else {
    throw new Error(
      'Migração de schema necessária: itens.id ainda é INTEGER e a tabela não está vazia.'
    );
  }
}

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS itens (
    id TEXT PRIMARY KEY,
    categoria TEXT NOT NULL,
    descricao TEXT NOT NULL,
    patrimonio TEXT,
    quantidade INTEGER NOT NULL,
    estado_conservacao TEXT NOT NULL,
    localizacao TEXT NOT NULL,
    observacoes TEXT,
    criado_em TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS categorias (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT UNIQUE NOT NULL
  );

  CREATE TABLE IF NOT EXISTS estados_conservacao (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT UNIQUE NOT NULL
  );

  CREATE TABLE IF NOT EXISTS anexos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id TEXT NOT NULL REFERENCES itens(id) ON DELETE CASCADE,
    nome_arquivo TEXT NOT NULL,
    nome_original TEXT,
    tipo_mime TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_itens_categoria_descricao ON itens (categoria, descricao);
  CREATE INDEX IF NOT EXISTS idx_anexos_item_id ON anexos (item_id);
`);

// Migração: adiciona a coluna observacoes em bancos criados antes dela existir.
const temObservacoes = db
  .prepare("PRAGMA table_info('itens')")
  .all()
  .some((c) => c.name === 'observacoes');
if (!temObservacoes) {
  db.exec('ALTER TABLE itens ADD COLUMN observacoes TEXT');
}

const CATEGORIAS_PADRAO = [
  'Material de Escritório',
  'Material de Limpeza',
  'Equipamento de Informática',
  'Mobiliário',
  'Equipamento Eletrônico',
  'Ferramentas',
  'Material de Consumo',
];

const ESTADOS_PADRAO = ['Novo', 'Bom', 'Regular', 'Ruim', 'Inservível'];

function seedLookup(table, valores) {
  const insert = db.prepare(`INSERT OR IGNORE INTO ${table} (nome) VALUES (?)`);
  for (const valor of valores) {
    insert.run(valor);
  }
}

seedLookup('categorias', CATEGORIAS_PADRAO);
seedLookup('estados_conservacao', ESTADOS_PADRAO);

module.exports = db;
