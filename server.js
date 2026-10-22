'use strict'

const path = require('node:path')
const express = require('express')

const itensRouter = require('./src/routes/itens')
const listasRouter = require('./src/routes/listas')
const relatorioRouter = require('./src/routes/relatorio')
const { registrarLog } = require('./src/logger')

const app = express()
const PORT = process.env.PORT || 4000

app.set('trust proxy', true)

app.use(express.json())
app.use(express.urlencoded({ extended: true }))

// Logger para registrar alterações (POST, PUT, DELETE) com o IP do cliente
app.use((req, res, next) => {
  if (['POST', 'PUT', 'DELETE'].includes(req.method)) {
    const ip = req.headers['x-forwarded-for']?.split(',')[0].trim() || req.ip || req.socket?.remoteAddress || 'IP Desconhecido';
    registrarLog(`[HTTP ${req.method}] [IP: ${ip}] ${req.originalUrl}`);
  }
  next();
})

app.use('/api', itensRouter)
app.use('/api', listasRouter)
app.use(relatorioRouter)

app.use('/uploads', express.static(path.join(__dirname, 'uploads')))
app.use(express.static(path.join(__dirname, 'public')))

app.listen(PORT, () => {
  console.log(`Servidor do almoxarifado rodando em http://localhost:${PORT}`)
})
