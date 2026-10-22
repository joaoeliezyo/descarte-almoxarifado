'use strict';

const path = require('node:path');
const fs = require('node:fs');
const express = require('express');
const sharp = require('sharp');
const db = require('../db');

const router = express.Router();

const UPLOADS_DIR = path.join(__dirname, '..', '..', 'uploads');

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

const anexosStmt = db.prepare(
  'SELECT nome_arquivo, nome_original, tipo_mime FROM anexos WHERE item_id = ? ORDER BY id ASC'
);

/**
 * Comprime e converte uma imagem local para Data URI em Base64 (JPEG, max 400px, 65% qualidade).
 * Isso garante que o arquivo HTML seja 100% autônomo para envio externo sem links quebrados.
 */
async function obterImagemBase64Comprimida(itemId, nomeArquivo) {
  const caminhoArquivo = path.join(UPLOADS_DIR, itemId, nomeArquivo);
  if (!fs.existsSync(caminhoArquivo)) {
    return null;
  }
  try {
    const buffer = await sharp(caminhoArquivo)
      .resize(1000, 1000, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 80, progressive: true })
      .toBuffer();
    return `data:image/jpeg;base64,${buffer.toString('base64')}`;
  } catch (err) {
    console.error('Erro ao comprimir imagem:', caminhoArquivo, err.message);
    try {
      const data = fs.readFileSync(caminhoArquivo);
      return `data:image/jpeg;base64,${data.toString('base64')}`;
    } catch {
      return null;
    }
  }
}

async function renderAnexosAsync(itemId, incluirFotos) {
  const anexos = anexosStmt.all(itemId);
  if (anexos.length === 0) {
    return '<p class="anexos-vazio">Sem anexos.</p>';
  }

  const blocos = await Promise.all(
    anexos.map(async (anexo) => {
      const ehImagem = (anexo.tipo_mime || '').startsWith('image/');
      if (ehImagem && incluirFotos) {
        const base64Data = await obterImagemBase64Comprimida(itemId, anexo.nome_arquivo);
        if (base64Data) {
          return `<div class="anexo-imagem-wrap"><img src="${base64Data}" alt="${escapeHtml(anexo.nome_original)}" class="anexo-imagem"></div>`;
        }
      }
      if (ehImagem && !incluirFotos) {
        return `<span class="anexo-arquivo">${escapeHtml(anexo.nome_original)} (foto omitida)</span>`;
      }
      return `<span class="anexo-arquivo">${escapeHtml(anexo.nome_original)}</span>`;
    })
  );

  return `<div class="anexos-grid">${blocos.join('')}</div>`;
}

function escapeCsvField(valor) {
  const str = String(valor ?? '');
  return `"${str.replace(/"/g, '""')}"`;
}

function gerarCsv(itens) {
  const cabecalhos = [
    'ID',
    'Categoria',
    'Descrição',
    'Patrimônio',
    'Quantidade',
    'Estado de Conservação',
    'Localização',
    'Observações',
    'Qtd Anexos',
    'Criado em',
  ];

  const linhas = [cabecalhos.map(escapeCsvField).join(';')];

  for (const item of itens) {
    const totalAnexos = anexosStmt.all(item.id).length;
    const linha = [
      item.id,
      item.categoria,
      item.descricao,
      item.patrimonio || '',
      item.quantidade,
      item.estado_conservacao,
      item.localizacao,
      item.observacoes || '',
      totalAnexos,
      item.criado_em || '',
    ];
    linhas.push(linha.map(escapeCsvField).join(';'));
  }

  // Adiciona BOM UTF-8 (\uFEFF) para compatibilidade nativa com Excel no Windows
  return '\uFEFF' + linhas.join('\r\n');
}

// GET /relatorio?q=&categoria=&estado=&localizacao=&formato=&incluir_fotos=
router.get('/relatorio', async (req, res, next) => {
  try {
    const q = (req.query.q || '').toString().trim();
    const categoria = (req.query.categoria || '').toString().trim();
    const estado = (req.query.estado || '').toString().trim();
    const localizacao = (req.query.localizacao || '').toString().trim();
    const formato = (req.query.formato || 'detalhado').toString().trim();
    const incluirFotos = req.query.incluir_fotos !== '0';

    const where = [];
    const params = [];

    if (q) {
      const like = `%${q}%`;
      where.push(
        '(categoria LIKE ? OR descricao LIKE ? OR patrimonio LIKE ? OR localizacao LIKE ? OR estado_conservacao LIKE ?)'
      );
      params.push(like, like, like, like, like);
    }
    if (categoria) {
      where.push('categoria = ?');
      params.push(categoria);
    }
    if (estado) {
      where.push('estado_conservacao = ?');
      params.push(estado);
    }
    if (localizacao) {
      where.push('localizacao LIKE ?');
      params.push(`%${localizacao.toUpperCase()}%`);
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const itens = db
      .prepare(
        `SELECT * FROM itens
         ${whereClause}
         ORDER BY sem_acento(categoria) ASC, sem_acento(descricao) ASC`
      )
      .all(...params);

    if (formato === 'csv') {
      const csvContent = gerarCsv(itens);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="relatorio_almoxarifado.csv"');
      return res.send(csvContent);
    }

    const filtros = [];
    if (q) filtros.push(`Busca: "${escapeHtml(q)}"`);
    if (categoria) filtros.push(`Categoria: ${escapeHtml(categoria)}`);
    if (estado) filtros.push(`Estado de Conservação: ${escapeHtml(estado)}`);
    if (localizacao) filtros.push(`Localização: ${escapeHtml(localizacao)}`);

    const geradoEm = new Date().toLocaleString('pt-BR');

    if (formato === 'sintetico') {
      const linhasTabela = itens.length
        ? itens
            .map((item) => {
              return `
              <tr>
                <td><code>${escapeHtml(item.id)}</code></td>
                <td>${escapeHtml(item.categoria)}</td>
                <td>${escapeHtml(item.descricao)}</td>
                <td>${escapeHtml(item.patrimonio || '-')}</td>
                <td><strong>${escapeHtml(item.quantidade)}</strong></td>
                <td>${escapeHtml(item.estado_conservacao)}</td>
                <td>${escapeHtml(item.localizacao)}</td>
                <td>${escapeHtml(item.observacoes || '-')}</td>
              </tr>
            `;
            })
            .join('')
        : '<tr><td colspan="8" class="vazio">Nenhum item encontrado para os filtros informados.</td></tr>';

      return res.send(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Relatório Resumido - Almoxarifado JUCEPI</title>
<link rel="stylesheet" href="/css/style.css">
</head>
<body>
<div class="container relatorio">
  <div class="relatorio-toolbar sem-impressao">
    <button onclick="window.print()" class="btn btn-primario">Imprimir / Salvar como PDF</button>
  </div>
  <h1>Relatório Resumido de Itens</h1>
  <p class="meta">Gerado em ${escapeHtml(geradoEm)}</p>
  ${filtros.length ? `<p class="meta">Filtros aplicados: ${filtros.join(' &middot; ')}</p>` : ''}
  <p class="meta">${itens.length} item(ns) encontrado(s)</p>
  
  <div class="tabela-wrap relatorio-tabela-wrap" style="margin-top: 20px;">
    <table>
      <thead>
        <tr>
          <th>ID</th>
          <th>Categoria</th>
          <th>Descrição</th>
          <th>Patrimônio</th>
          <th>Qtd</th>
          <th>Estado</th>
          <th>Localização</th>
          <th>Observações</th>
        </tr>
      </thead>
      <tbody>
        ${linhasTabela}
      </tbody>
    </table>
  </div>
</div>
</body>
</html>`);
    }

    // Formato Detalhado
    const blocosItens = [];
    if (itens.length === 0) {
      blocosItens.push('<p class="vazio">Nenhum item encontrado para os filtros informados.</p>');
    } else {
      for (const item of itens) {
        const anexosHtml = await renderAnexosAsync(item.id, incluirFotos);
        blocosItens.push(`
          <article class="item-relatorio">
            <div class="item-relatorio-header">
              <h2>${escapeHtml(item.descricao)}</h2>
              <span class="badge badge-info">ID: ${escapeHtml(item.id)}</span>
            </div>
            <dl class="item-dados">
              <dt>Categoria</dt><dd>${escapeHtml(item.categoria)}</dd>
              <dt>Patrimônio</dt><dd>${escapeHtml(item.patrimonio || '-')}</dd>
              <dt>Quantidade</dt><dd><strong>${escapeHtml(item.quantidade)}</strong></dd>
              <dt>Estado de Conservação</dt><dd>${escapeHtml(item.estado_conservacao)}</dd>
              <dt>Localização</dt><dd>${escapeHtml(item.localizacao)}</dd>
              <dt>Observações</dt><dd>${escapeHtml(item.observacoes || '-')}</dd>
            </dl>
            <div class="anexos-secao">
              <strong>Anexos:</strong>
              ${anexosHtml}
            </div>
          </article>
        `);
      }
    }

    res.send(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Relatório de Itens - Almoxarifado JUCEPI</title>
<link rel="stylesheet" href="/css/style.css">
</head>
<body>
<div class="container relatorio">
  <div class="relatorio-toolbar sem-impressao">
    <button onclick="window.print()" class="btn btn-primario">Imprimir / Salvar como PDF</button>
  </div>
  <h1>Relatório de Itens do Almoxarifado</h1>
  <p class="meta">Gerado em ${escapeHtml(geradoEm)}</p>
  ${filtros.length ? `<p class="meta">Filtros aplicados: ${filtros.join(' &middot; ')}</p>` : ''}
  <p class="meta">${itens.length} item(ns) encontrado(s)</p>
  
  <div class="lista-relatorio">
    ${blocosItens.join('')}
  </div>
</div>
</body>
</html>`);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
