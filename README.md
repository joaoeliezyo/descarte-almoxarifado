# Almoxarifado JUCEPI

Sistema web para cadastro, consulta, organização e geração de relatórios de itens de almoxarifado da JUCEPI.

## Funcionalidades

- Cadastro de itens com categoria, descrição, patrimônio, quantidade, estado de conservação, localização e observações;
- Busca e listagem dos itens cadastrados;
- Upload de anexos e imagens para cada item;
- Visualização dos detalhes de cada item;
- Geração de relatório em HTML com anexos;
- Gerenciamento de categorias e estados de conservação.

## Requisitos

- Node.js 22.5.0 ou superior;
- npm.

## Instalação

No diretório do projeto, execute:

```bash
npm install
```

## Execução

Para iniciar o servidor em modo normal:

```bash
npm start
```

Para iniciar com reinicialização automática ao alterar arquivos:

```bash
npm run dev
```

Após isso, abra no navegador:

```text
http://localhost:3000
```

## Estrutura do projeto

```text
.
├── data/                  # Banco SQLite e dados locais
├── public/                # Front-end estático (HTML/CSS/JS)
│   ├── css/
│   ├── js/
│   ├── cadastro.html
│   ├── detalhes.html
│   ├── index.html
│   ├── relatorios.html
│   └── configuracoes.html
├── src/
│   ├── db.js              # Inicialização e schema do banco
│   ├── idGenerator.js    # Geração de IDs para itens
│   └── routes/
│       ├── itens.js       # CRUD de itens e upload de anexos
│       ├── listas.js      # Categorias e estados de conservação
│       └── relatorio.js   # Geração do relatório
├── uploads/               # Arquivos anexados por item
├── package.json
├── server.js
└── README.md
```

## Banco de dados

O sistema utiliza SQLite localmente.

- Arquivo do banco: `data/almoxarifado.db`
- O banco é criado automaticamente na primeira execução, se ainda não existir.
- As tabelas principais são:
  - `itens`
  - `categorias`
  - `estados_conservacao`
  - `anexos`

## Armazenamento de arquivos

Os arquivos anexados são salvos em pastas separadas por item, dentro de:

```text
uploads/<id-do-item>/
```

Exemplo:

```text
uploads/260615-0001/arquivo.jpg
```

As informações dos anexos (nome do arquivo salvo, nome original e tipo MIME) são registradas no banco de dados.

## Regras de upload

- Até 10 arquivos por envio;
- Tamanho máximo de 15 MB por arquivo;
- Tipos permitidos:
  - imagens (JPEG, PNG, GIF, WebP, HEIC, HEIF);
  - PDF;
  - documentos Word e Excel.

## Endpoints principais

### Itens

- `GET /api/itens` — listar itens com busca e paginação;
- `GET /api/itens/:id` — consultar um item e seus anexos;
- `POST /api/itens` — cadastrar um item com anexos;
- `PUT /api/itens/:id` — atualizar um item;
- `DELETE /api/itens/:id` — remover um item e seus anexos.

### Listas de apoio

- `GET /api/categorias`
- `GET /api/estados-conservacao`
- `POST /api/categorias`
- `POST /api/estados-conservacao`
- `PUT /api/categorias/:id`
- `PUT /api/estados-conservacao/:id`
- `DELETE /api/categorias/:id`
- `DELETE /api/estados-conservacao/:id`

### Relatório

- `GET /relatorio` — gera um relatório HTML com filtros opcionais.

## Fluxo de uso

1. Acesse a página inicial;
2. Cadastre um novo item;
3. Anexe arquivos ou imagens, se necessário;
4. Consulte o item na listagem ou na página de detalhes;
5. Gere relatórios a partir da tela de relatórios.

## Observações

- A aplicação é totalmente local e não depende de serviços externos para o banco de dados;
- O diretório `uploads/` deve permanecer acessível para que as imagens e arquivos anexados possam ser exibidos corretamente;
- Caso queira alterar a porta, defina a variável de ambiente `PORT` antes de iniciar o servidor.

Exemplo:

```bash
$env:PORT="4000"
npm start
```
