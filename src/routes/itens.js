'use strict';

const express = require('express');
const multer = require('multer');
const fs = require('node:fs');
const path = require('node:path');
const db = require('../db');
const { formatarDataHora, gerarProximoId } = require('../idGenerator');
const { registrarLog } = require('../logger');

const router = express.Router();

const UPLOADS_DIR = path.join(__dirname, '..', '..', 'uploads');
const PAGE_SIZES = [10, 15, 50];

function obterIpClient(req) {
  return req.headers['x-forwarded-for']?.split(',')[0].trim() || req.ip || req.socket?.remoteAddress || 'IP Desconhecido';
}

const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/heic',
  'image/heif',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024, files: 10 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Tipo de arquivo não suportado.'));
    }
  },
});

// GET /api/localizacoes - retorna todas as localizações cadastradas distintas
router.get('/localizacoes', (req, res) => {
  const rows = db.prepare(`SELECT DISTINCT localizacao FROM itens WHERE localizacao IS NOT NULL AND localizacao != '' ORDER BY sem_acento(localizacao) ASC`).all();
  res.json(rows.map((r) => r.localizacao));
});

// GET /api/itens?q=&page=&pageSize=
router.get('/itens', (req, res) => {
  const q = (req.query.q || '').toString().trim();

  let page = parseInt(req.query.page, 10);
  if (!Number.isInteger(page) || page < 1) page = 1;

  let pageSize = parseInt(req.query.pageSize, 10);
  if (!PAGE_SIZES.includes(pageSize)) pageSize = PAGE_SIZES[0];

  const where = [];
  const params = [];
  if (q) {
    const like = `%${q}%`;
    where.push(
      '(categoria LIKE ? OR descricao LIKE ? OR patrimonio LIKE ? OR localizacao LIKE ? OR estado_conservacao LIKE ?)'
    );
    params.push(like, like, like, like, like);
  }
  const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const total = db
    .prepare(`SELECT COUNT(*) AS total FROM itens ${whereClause}`)
    .get(...params).total;

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (page > totalPages) page = totalPages;
  const offset = (page - 1) * pageSize;

  const items = db
    .prepare(
      `SELECT id, categoria, descricao, patrimonio, quantidade, estado_conservacao, localizacao
       FROM itens
       ${whereClause}
       ORDER BY sem_acento(categoria) ASC, sem_acento(descricao) ASC
       LIMIT ? OFFSET ?`
    )
    .all(...params, pageSize, offset);

  res.json({ items, total, page, pageSize, totalPages });
});

// GET /api/itens/:id
router.get('/itens/:id', (req, res) => {
  const item = db.prepare('SELECT * FROM itens WHERE id = ?').get(req.params.id);
  if (!item) {
    return res.status(404).json({ erro: 'Item não encontrado.' });
  }

  const anexos = db
    .prepare(
      'SELECT id, nome_arquivo, nome_original, tipo_mime FROM anexos WHERE item_id = ? ORDER BY id ASC'
    )
    .all(item.id);

  res.json({ ...item, anexos });
});

// Valida os campos do formulário de item, comuns a POST e PUT.
function validarCampos(body) {
  const categoria = (body.categoria || '').toString().trim();
  const descricao = (body.descricao || '').toString().trim();
  const patrimonio = (body.patrimonio || '').toString().trim();
  const quantidade = parseInt(body.quantidade, 10);
  const estadoConservacao = (body.estado_conservacao || '').toString().trim();
  const localizacao = (body.localizacao || '').toString().trim().toUpperCase();
  const observacoes = (body.observacoes || '').toString().trim();

  if (!categoria || !descricao || !estadoConservacao || !localizacao) {
    return { erro: 'Preencha todos os campos obrigatórios.' };
  }
  if (!Number.isInteger(quantidade) || quantidade < 1) {
    return { erro: 'Quantidade deve ser um número inteiro maior que zero.' };
  }

  return { categoria, descricao, patrimonio, quantidade, estadoConservacao, localizacao, observacoes };
}

// Grava novos anexos enviados no diretório uploads/<itemId>/ e registra na tabela anexos.
function salvarNovosAnexos(itemId, files) {
  if (!files || files.length === 0) return;

  const itemDir = path.join(UPLOADS_DIR, itemId);
  fs.mkdirSync(itemDir, { recursive: true });

  const insertAnexo = db.prepare(
    'INSERT INTO anexos (item_id, nome_arquivo, nome_original, tipo_mime) VALUES (?, ?, ?, ?)'
  );

  files.forEach((file, index) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '');
    const safeName = `${Date.now()}-${index}${ext}`;
    fs.writeFileSync(path.join(itemDir, safeName), file.buffer);
    insertAnexo.run(itemId, safeName, file.originalname, file.mimetype);
  });
}

// POST /api/itens
router.post('/itens', upload.array('anexos', 10), (req, res) => {
  const campos = validarCampos(req.body);
  if (campos.erro) {
    return res.status(400).json({ erro: campos.erro });
  }
  const { categoria, descricao, patrimonio, quantidade, estadoConservacao, localizacao, observacoes } = campos;

  db.prepare('INSERT OR IGNORE INTO categorias (nome) VALUES (?)').run(categoria);
  db.prepare('INSERT OR IGNORE INTO estados_conservacao (nome) VALUES (?)').run(estadoConservacao);

  const agora = new Date();
  const itemId = gerarProximoId(agora);

  db.prepare(
    `INSERT INTO itens (id, categoria, descricao, patrimonio, quantidade, estado_conservacao, localizacao, observacoes, criado_em)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    itemId,
    categoria,
    descricao,
    patrimonio || null,
    quantidade,
    estadoConservacao,
    localizacao,
    observacoes || null,
    formatarDataHora(agora)
  );

  salvarNovosAnexos(itemId, req.files);

  const item = db.prepare('SELECT * FROM itens WHERE id = ?').get(itemId);
  registrarLog(`[IP: ${obterIpClient(req)}] ➕ ITEM CADASTRADO: ID ${itemId} | ${categoria} - ${descricao}`);
  res.status(201).json(item);
});

// PUT /api/itens/:id
router.put('/itens/:id', upload.array('anexos', 10), (req, res) => {
  const item = db.prepare('SELECT id FROM itens WHERE id = ?').get(req.params.id);
  if (!item) {
    return res.status(404).json({ erro: 'Item não encontrado.' });
  }

  const campos = validarCampos(req.body);
  if (campos.erro) {
    return res.status(400).json({ erro: campos.erro });
  }
  const { categoria, descricao, patrimonio, quantidade, estadoConservacao, localizacao, observacoes } = campos;

  db.prepare('INSERT OR IGNORE INTO categorias (nome) VALUES (?)').run(categoria);
  db.prepare('INSERT OR IGNORE INTO estados_conservacao (nome) VALUES (?)').run(estadoConservacao);

  db.prepare(
    `UPDATE itens
     SET categoria = ?, descricao = ?, patrimonio = ?, quantidade = ?, estado_conservacao = ?, localizacao = ?, observacoes = ?
     WHERE id = ?`
  ).run(categoria, descricao, patrimonio || null, quantidade, estadoConservacao, localizacao, observacoes || null, item.id);

  let anexosRemover = [];
  try {
    anexosRemover = JSON.parse(req.body.anexosRemover || '[]');
  } catch {
    anexosRemover = [];
  }

  if (Array.isArray(anexosRemover) && anexosRemover.length > 0) {
    const selecionarAnexo = db.prepare('SELECT nome_arquivo FROM anexos WHERE id = ? AND item_id = ?');
    const removerAnexo = db.prepare('DELETE FROM anexos WHERE id = ? AND item_id = ?');

    for (const anexoId of anexosRemover) {
      const anexo = selecionarAnexo.get(anexoId, item.id);
      if (anexo) {
        removerAnexo.run(anexoId, item.id);
        fs.rmSync(path.join(UPLOADS_DIR, item.id, anexo.nome_arquivo), { force: true });
      }
    }
  }

  salvarNovosAnexos(item.id, req.files);

  const atualizado = db.prepare('SELECT * FROM itens WHERE id = ?').get(item.id);
  registrarLog(`[IP: ${obterIpClient(req)}] ✏️ ITEM EDITADO: ID ${item.id} | ${categoria} - ${descricao}`);
  res.json(atualizado);
});

// DELETE /api/itens/:id
router.delete('/itens/:id', (req, res) => {
  const item = db.prepare('SELECT id, categoria, descricao FROM itens WHERE id = ?').get(req.params.id);
  if (!item) {
    return res.status(404).json({ erro: 'Item não encontrado.' });
  }

  db.prepare('DELETE FROM itens WHERE id = ?').run(item.id);
  fs.rmSync(path.join(UPLOADS_DIR, item.id), { recursive: true, force: true });

  registrarLog(`[IP: ${obterIpClient(req)}] 🗑️ ITEM REMOVIDO: ID ${item.id} | ${item.categoria} - ${item.descricao}`);
  res.status(204).end();
});

// Tratamento de erros do multer (tipo/tamanho de arquivo)
router.use((err, req, res, next) => {
  if (err instanceof multer.MulterError || err) {
    return res.status(400).json({ erro: err.message || 'Falha no envio dos arquivos.' });
  }
  next();
});

module.exports = router;
