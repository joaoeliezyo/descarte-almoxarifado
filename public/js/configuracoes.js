(() => {
  const mensagem = document.getElementById('mensagem');

  const SECOES = [
    { caminho: 'categorias', lista: document.getElementById('lista-categorias') },
    { caminho: 'estados-conservacao', lista: document.getElementById('lista-estados-conservacao') },
  ];

  function escapeHtml(texto) {
    const div = document.createElement('div');
    div.textContent = texto ?? '';
    return div.innerHTML;
  }

  function mostrarMensagem(texto, tipo) {
    mensagem.textContent = texto;
    mensagem.className = `mensagem mensagem-${tipo}`;
    mensagem.classList.remove('oculto');
    mensagem.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function carregarLista(secao) {
    const resposta = await fetch(`/api/${secao.caminho}/detalhes`);
    const itens = await resposta.json();
    renderizarLista(secao, itens);
  }

  function renderizarLista(secao, itens) {
    secao.lista.innerHTML = '';

    if (itens.length === 0) {
      secao.lista.innerHTML = '<li class="lista-config-vazio">Nenhum valor cadastrado.</li>';
      return;
    }

    itens.forEach((item) => {
      const li = document.createElement('li');
      li.className = 'lista-config-item';
      li.innerHTML = `
        <span class="lista-config-nome">${escapeHtml(item.nome)}</span>
        <span class="lista-config-contagem">${item.totalItens} ${item.totalItens === 1 ? 'item' : 'itens'}</span>
        <div class="lista-config-acoes">
          <button type="button" class="btn btn-sm" data-acao="editar">Editar</button>
          <button type="button" class="btn btn-sm btn-perigo" data-acao="excluir">Excluir</button>
        </div>
      `;

      li.querySelector('[data-acao="editar"]').addEventListener('click', () => iniciarEdicao(secao, li, item));
      li.querySelector('[data-acao="excluir"]').addEventListener('click', () => excluirValor(secao, item));

      secao.lista.appendChild(li);
    });
  }

  function iniciarEdicao(secao, li, item) {
    li.innerHTML = `
      <input type="text" class="lista-config-input" value="${escapeHtml(item.nome)}">
      <div class="lista-config-acoes">
        <button type="button" class="btn btn-sm btn-primario" data-acao="salvar">Salvar</button>
        <button type="button" class="btn btn-sm" data-acao="cancelar">Cancelar</button>
      </div>
    `;

    const input = li.querySelector('input');
    input.focus();
    input.select();

    li.querySelector('[data-acao="cancelar"]').addEventListener('click', () => carregarLista(secao));

    li.querySelector('[data-acao="salvar"]').addEventListener('click', async () => {
      const novoNome = input.value.trim();
      if (!novoNome) return;

      try {
        const resposta = await fetch(`/api/${secao.caminho}/${item.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nome: novoNome }),
        });
        const resultado = await resposta.json();
        if (!resposta.ok) {
          throw new Error(resultado.erro || 'Erro ao renomear.');
        }
        await carregarLista(secao);
      } catch (erro) {
        mostrarMensagem(erro.message, 'erro');
        await carregarLista(secao);
      }
    });
  }

  async function excluirValor(secao, item) {
    if (!confirm(`Excluir "${item.nome}"?`)) return;

    try {
      const resposta = await fetch(`/api/${secao.caminho}/${item.id}`, { method: 'DELETE' });
      if (!resposta.ok && resposta.status !== 204) {
        const resultado = await resposta.json().catch(() => ({}));
        throw new Error(resultado.erro || 'Erro ao excluir.');
      }
      await carregarLista(secao);
    } catch (erro) {
      mostrarMensagem(erro.message, 'erro');
    }
  }

  document.querySelectorAll('.form-adicionar').forEach((form) => {
    form.addEventListener('submit', async (evento) => {
      evento.preventDefault();

      const caminho = form.dataset.caminho;
      const secao = SECOES.find((s) => s.caminho === caminho);
      const input = form.querySelector('input');
      const nome = input.value.trim();
      if (!nome) return;

      try {
        const resposta = await fetch(`/api/${caminho}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nome }),
        });
        const resultado = await resposta.json();
        if (!resposta.ok) {
          throw new Error(resultado.erro || 'Erro ao adicionar.');
        }
        input.value = '';
        await carregarLista(secao);
      } catch (erro) {
        mostrarMensagem(erro.message, 'erro');
      }
    });
  });

  SECOES.forEach(carregarLista);
})();
