'use strict';

const express = require('express');
const db = require('../db');

const router = express.Router();

// Listas de apoio com a mesma estrutura (id, nome) e que alimentam uma
// coluna correspondente na tabela itens.
const LISTAS = [
  { caminho: 'categorias', tabela: 'categorias', coluna: 'categoria' },
  { caminho: 'estados-conservacao', tabela: 'estados_conservacao', coluna: 'estado_conservacao' },
];

for (const { caminho, tabela, coluna } of LISTAS) {
  // GET /api/<caminho> - nomes para preencher os <select>
  router.get(`/${caminho}`, (req, res) => {
    const rows = db.prepare(`SELECT nome FROM ${tabela} ORDER BY sem_acento(nome) ASC`).all();
    res.json(rows.map((r) => r.nome));
  });

  // GET /api/<caminho>/detalhes - para a página de configurações
  router.get(`/${caminho}/detalhes`, (req, res) => {
    const rows = db
      .prepare(
        `SELECT c.id, c.nome,
                (SELECT COUNT(*) FROM itens i WHERE i.${coluna} = c.nome) AS totalItens
         FROM ${tabela} c
         ORDER BY sem_acento(c.nome) ASC`
      )
      .all();
    res.json(rows);
  });

  // POST /api/<caminho> { nome }
  router.post(`/${caminho}`, (req, res) => {
    const nome = (req.body.nome || '').toString().trim();
    if (!nome) {
      return res.status(400).json({ erro: 'Informe um nome.' });
    }

    const existente = db.prepare(`SELECT id FROM ${tabela} WHERE nome = ?`).get(nome);
    if (existente) {
      return res.status(409).json({ erro: 'Já existe um valor com esse nome.' });
    }

    const result = db.prepare(`INSERT INTO ${tabela} (nome) VALUES (?)`).run(nome);
    res.status(201).json({ id: Number(result.lastInsertRowid), nome, totalItens: 0 });
  });

  // PUT /api/<caminho>/:id { nome }
  router.put(`/${caminho}/:id`, (req, res) => {
    const id = parseInt(req.params.id, 10);
    const novoNome = (req.body.nome || '').toString().trim();

    if (!novoNome) {
      return res.status(400).json({ erro: 'Informe um nome.' });
    }

    const atual = db.prepare(`SELECT nome FROM ${tabela} WHERE id = ?`).get(id);
    if (!atual) {
      return res.status(404).json({ erro: 'Não encontrado.' });
    }

    const duplicado = db.prepare(`SELECT id FROM ${tabela} WHERE nome = ? AND id != ?`).get(novoNome, id);
    if (duplicado) {
      return res.status(409).json({ erro: 'Já existe um valor com esse nome.' });
    }

    db.prepare(`UPDATE ${tabela} SET nome = ? WHERE id = ?`).run(novoNome, id);
    db.prepare(`UPDATE itens SET ${coluna} = ? WHERE ${coluna} = ?`).run(novoNome, atual.nome);

    res.json({ id, nome: novoNome });
  });

  // DELETE /api/<caminho>/:id
  router.delete(`/${caminho}/:id`, (req, res) => {
    const id = parseInt(req.params.id, 10);

    const atual = db.prepare(`SELECT nome FROM ${tabela} WHERE id = ?`).get(id);
    if (!atual) {
      return res.status(404).json({ erro: 'Não encontrado.' });
    }

    const totalItens = db.prepare(`SELECT COUNT(*) AS total FROM itens WHERE ${coluna} = ?`).get(atual.nome).total;
    if (totalItens > 0) {
      return res.status(409).json({
        erro: `Existem ${totalItens} item(ns) usando "${atual.nome}". Altere-os antes de excluir.`,
      });
    }

    db.prepare(`DELETE FROM ${tabela} WHERE id = ?`).run(id);
    res.status(204).end();
  });
}

module.exports = router;
