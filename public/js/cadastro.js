(() => {
  const form = document.getElementById('form-cadastro');
  const mensagem = document.getElementById('mensagem');
  const tituloPagina = document.getElementById('titulo-pagina');
  const idItem = document.getElementById('id-item');
  const btnCancelar = document.getElementById('btn-cancelar');

  const categoriaSelect = document.getElementById('categoria');
  const categoriaOutro = document.getElementById('categoria-outro');
  const estadoSelect = document.getElementById('estado-conservacao');
  const estadoOutro = document.getElementById('estado-conservacao-outro');

  const descricaoInput = document.getElementById('descricao');
  const patrimonioInput = document.getElementById('patrimonio');
  const quantidadeInput = document.getElementById('quantidade');
  const localizacaoSelect = document.getElementById('localizacao');
  const localizacaoOutro = document.getElementById('localizacao-outro');
  const observacoesInput = document.getElementById('observacoes');

  const btnCamera = document.getElementById('btn-camera');
  const btnArquivo = document.getElementById('btn-arquivo');
  const inputCamera = document.getElementById('input-camera');
  const inputArquivo = document.getElementById('input-arquivo');
  const previewLista = document.getElementById('preview-lista');
  const btnEnviar = document.getElementById('btn-enviar');

  const itemId = new URLSearchParams(window.location.search).get('id');

  let arquivos = [];
  let anexosExistentes = [];
  let anexosParaRemover = [];

  async function carregarOpcoes(url, select) {
    try {
      const resposta = await fetch(url);
      const nomes = await resposta.json();
      const opcaoOutro = select.querySelector('option[value="__outro__"]');
      nomes.forEach((nome) => {
        const opcao = document.createElement('option');
        opcao.value = nome;
        opcao.textContent = nome;
        select.insertBefore(opcao, opcaoOutro);
      });
    } catch (erro) {
      console.error('Falha ao carregar opções', erro);
    }
  }

  function configurarOutro(select, campoOutro) {
    select.addEventListener('change', () => {
      const ehOutro = select.value === '__outro__';
      campoOutro.classList.toggle('oculto', !ehOutro);
      campoOutro.required = ehOutro;
      if (ehOutro) campoOutro.focus();
    });
  }

  configurarOutro(categoriaSelect, categoriaOutro);
  configurarOutro(estadoSelect, estadoOutro);
  configurarOutro(localizacaoSelect, localizacaoOutro);

  // Seleciona o valor no <select>; se não existir entre as opções (ex.: foi
  // renomeado/removido depois do cadastro), usa "Outro" com o valor original.
  function selecionarValor(select, campoOutro, valor) {
    const opcaoExistente = Array.from(select.options).find((opcao) => opcao.value === valor);
    if (opcaoExistente) {
      select.value = valor;
      return;
    }
    select.value = '__outro__';
    campoOutro.classList.remove('oculto');
    campoOutro.required = true;
    campoOutro.value = valor;
  }

  localizacaoOutro.addEventListener('input', () => {
    const inicio = localizacaoOutro.selectionStart;
    const fim = localizacaoOutro.selectionEnd;
    localizacaoOutro.value = localizacaoOutro.value.toUpperCase();
    localizacaoOutro.setSelectionRange(inicio, fim);
  });

  btnCamera.addEventListener('click', () => inputCamera.click());
  btnArquivo.addEventListener('click', () => inputArquivo.click());

  inputCamera.addEventListener('change', () => {
    adicionarArquivos(inputCamera.files);
    inputCamera.value = '';
  });

  inputArquivo.addEventListener('change', () => {
    adicionarArquivos(inputArquivo.files);
    inputArquivo.value = '';
  });

  function adicionarArquivos(fileList) {
    Array.from(fileList).forEach((arquivo) => arquivos.push(arquivo));
    renderizarPreview();
  }

  function renderizarPreview() {
    previewLista.innerHTML = '';

    anexosExistentes.forEach((anexo) => {
      const item = document.createElement('div');
      item.className = 'preview-item';

      if ((anexo.tipo_mime || '').startsWith('image/')) {
        const img = document.createElement('img');
        img.src = `/uploads/${encodeURIComponent(itemId)}/${encodeURIComponent(anexo.nome_arquivo)}`;
        item.appendChild(img);
      } else {
        const nome = document.createElement('span');
        nome.className = 'preview-nome';
        nome.textContent = anexo.nome_original || anexo.nome_arquivo;
        item.appendChild(nome);
      }

      const remover = document.createElement('button');
      remover.type = 'button';
      remover.className = 'preview-remover';
      remover.innerHTML = '&times;';
      remover.setAttribute('aria-label', 'Remover anexo');
      remover.addEventListener('click', () => {
        anexosParaRemover.push(anexo.id);
        anexosExistentes = anexosExistentes.filter((a) => a.id !== anexo.id);
        renderizarPreview();
      });
      item.appendChild(remover);

      previewLista.appendChild(item);
    });

    arquivos.forEach((arquivo, indice) => {
      const item = document.createElement('div');
      item.className = 'preview-item';

      if (arquivo.type.startsWith('image/')) {
        const img = document.createElement('img');
        img.src = URL.createObjectURL(arquivo);
        item.appendChild(img);
      } else {
        const nome = document.createElement('span');
        nome.className = 'preview-nome';
        nome.textContent = arquivo.name;
        item.appendChild(nome);
      }

      const remover = document.createElement('button');
      remover.type = 'button';
      remover.className = 'preview-remover';
      remover.innerHTML = '&times;';
      remover.setAttribute('aria-label', 'Remover anexo');
      remover.addEventListener('click', () => {
        arquivos.splice(indice, 1);
        renderizarPreview();
      });
      item.appendChild(remover);

      previewLista.appendChild(item);
    });
  }

  function mostrarMensagem(texto, tipo) {
    mensagem.textContent = texto;
    mensagem.className = `mensagem mensagem-${tipo}`;
    mensagem.classList.remove('oculto');
    mensagem.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function valorFinal(select, campoOutro) {
    if (select.value === '__outro__') {
      return campoOutro.value.trim();
    }
    return select.value;
  }

  async function configurarModoEdicao() {
    tituloPagina.textContent = 'Editar Item';
    btnEnviar.textContent = 'Salvar Alterações';
    btnCancelar.classList.remove('oculto');

    try {
      const resposta = await fetch(`/api/itens/${encodeURIComponent(itemId)}`);
      const item = await resposta.json();

      if (!resposta.ok) {
        throw new Error(item.erro || 'Item não encontrado.');
      }

      idItem.textContent = `ID do item: ${item.id}`;
      idItem.classList.remove('oculto');

      descricaoInput.value = item.descricao;
      patrimonioInput.value = item.patrimonio || '';
      quantidadeInput.value = item.quantidade;
      observacoesInput.value = item.observacoes || '';

      selecionarValor(categoriaSelect, categoriaOutro, item.categoria);
      selecionarValor(estadoSelect, estadoOutro, item.estado_conservacao);
      selecionarValor(localizacaoSelect, localizacaoOutro, item.localizacao);

      anexosExistentes = item.anexos || [];
      renderizarPreview();
    } catch (erro) {
      mostrarMensagem(erro.message, 'erro');
      form.classList.add('oculto');
    }
  }

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();

    const categoria = valorFinal(categoriaSelect, categoriaOutro);
    const estado = valorFinal(estadoSelect, estadoOutro);
    const localizacao = valorFinal(localizacaoSelect, localizacaoOutro);

    if (!categoria || !estado || !localizacao) {
      mostrarMensagem('Preencha a categoria, o estado de conservação e a localização.', 'erro');
      return;
    }

    const dados = new FormData();
    dados.append('categoria', categoria);
    dados.append('descricao', descricaoInput.value.trim());
    dados.append('patrimonio', patrimonioInput.value.trim());
    dados.append('quantidade', quantidadeInput.value);
    dados.append('estado_conservacao', estado);
    dados.append('localizacao', localizacao.trim().toUpperCase());
    dados.append('observacoes', observacoesInput.value.trim());
    arquivos.forEach((arquivo) => dados.append('anexos', arquivo));
    if (itemId) {
      dados.append('anexosRemover', JSON.stringify(anexosParaRemover));
    }

    btnEnviar.disabled = true;
    btnEnviar.textContent = itemId ? 'Salvando...' : 'Enviando...';

    try {
      const url = itemId ? `/api/itens/${encodeURIComponent(itemId)}` : '/api/itens';
      const metodo = itemId ? 'PUT' : 'POST';
      const resposta = await fetch(url, { method: metodo, body: dados });
      const resultado = await resposta.json();

      if (!resposta.ok) {
        throw new Error(resultado.erro || 'Erro ao salvar item.');
      }

      if (itemId) {
        window.location.href = '/index.html';
        return;
      }

      mostrarMensagem(`Item ${resultado.id} cadastrado com sucesso!`, 'sucesso');
      form.reset();
      arquivos = [];
      renderizarPreview();
      categoriaOutro.classList.add('oculto');
      categoriaOutro.required = false;
      estadoOutro.classList.add('oculto');
      estadoOutro.required = false;
      localizacaoOutro.classList.add('oculto');
      localizacaoOutro.required = false;
      quantidadeInput.value = 1;
    } catch (erro) {
      mostrarMensagem(erro.message, 'erro');
    } finally {
      btnEnviar.disabled = false;
      btnEnviar.textContent = itemId ? 'Salvar Alterações' : 'Cadastrar Item';
    }
  });

  async function init() {
    await Promise.all([
      carregarOpcoes('/api/categorias', categoriaSelect),
      carregarOpcoes('/api/estados-conservacao', estadoSelect),
      carregarOpcoes('/api/localizacoes', localizacaoSelect),
    ]);

    if (itemId) {
      await configurarModoEdicao();
    }
  }

  init();
})();
