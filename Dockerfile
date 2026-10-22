# Usar a imagem oficial do Node.js (versão 22 baseada em Alpine Linux)
FROM node:22-alpine

# Definir o diretório de trabalho dentro do container
WORKDIR /app

# Definir variáveis de ambiente padrão
ENV NODE_ENV=production \
    PORT=4000

# Copiar apenas os arquivos de dependência primeiro
COPY package*.json ./

# Instalar dependências de produção e limpar cache do npm
RUN npm install --omit=dev && npm cache clean --force

# Copiar o código-fonte (pastas data/ e uploads/ são ignoradas pelo .dockerignore)
COPY . .

# Criar os diretórios para montagem dos volumes
RUN mkdir -p data uploads

# Expor a porta configurada
EXPOSE 4000

# Comando para iniciar o servidor Node.js
CMD ["npm", "start"]
