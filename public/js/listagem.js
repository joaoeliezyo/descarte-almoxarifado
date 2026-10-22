(() => {
  const corpoTabela = document.getElementById('corpo-tabela');
  const campoBusca = document.getElementById('campo-busca');
  const formBusca = document.getElementById('form-busca');
  const seletorTamanho = document.getElementById('seletor-tamanho');
  const infoPaginacao = document.getElementById('info-paginacao');
  const btnAnterior = document.getElementById('btn-anterior');
  const btnProxima = document.getElementById('btn-proxima');

  const estado = {
    q: '',
    page: 1,
    pageSize: 10,
  };

  let debounceTimer = null;

  function escapeHtml(texto) {
    const div = document.createElement('div');
    div.textContent = texto ?? '';
    return div.innerHTML;
  }

  async function carregar() {
    corpoTabela.innerHTML = '<tr><td colspan="7" class="estado-vazio">Carregando...</td></tr>';

    const params = new URLSearchParams({
      q: estado.q,
      page: estado.page,
      pageSize: estado.pageSize,
    });

    const resposta = await fetch(`/api/itens?${params.toString()}`);
    const dados = await resposta.json();

    if (dados.items.length === 0) {
      corpoTabela.innerHTML = '<tr><td colspan="7" class="estado-vazio">Nenhum item encontrado.</td></tr>';
    } else {
      corpoTabela.innerHTML = dados.items
        .map(
          (item) => `
        <tr class="linha-clicavel" data-id="${escapeHtml(item.id)}">
          <td>${escapeHtml(item.categoria)}</td>
          <td class="celula-descricao">${escapeHtml(item.descricao)}</td>
          <td>${escapeHtml(item.patrimonio || '-')}</td>
          <td>${item.quantidade}</td>
          <td>${escapeHtml(item.estado_conservacao)}</td>
          <td>${escapeHtml(item.localizacao)}</td>
          <td class="celula-acoes">
            <a class="btn btn-sm btn-primario" href="/detalhes.html?id=${encodeURIComponent(item.id)}">Visualizar</a>
            <a class="btn btn-sm" href="/cadastro.html?id=${encodeURIComponent(item.id)}">Editar</a>
            <button type="button" class="btn btn-sm btn-perigo" data-excluir="${escapeHtml(item.id)}">Excluir</button>
          </td>
        </tr>`
        )
        .join('');
    }

    estado.page = dados.page;
    const sufixo = dados.total === 1 ? 'item' : 'itens';
    infoPaginacao.textContent = `Página ${dados.page} de ${dados.totalPages} (${dados.total} ${sufixo})`;
    btnAnterior.disabled = dados.page <= 1;
    btnProxima.disabled = dados.page >= dados.totalPages;
  }

  corpoTabela.addEventListener('click', async (evento) => {
    // Se o clique foi em um link ou botão de ação, tratamos as ações adequadamente
    const elementoAcao = evento.target.closest('.celula-acoes') || evento.target.closest('a') || evento.target.closest('button');
    
    const botaoExcluir = evento.target.closest('[data-excluir]');
    if (botaoExcluir) {
      const id = botaoExcluir.getAttribute('data-excluir');
      if (!confirm(`Excluir o item ${id}? Esta ação não pode ser desfeita.`)) return;

      botaoExcluir.disabled = true;
      try {
        const resposta = await fetch(`/api/itens/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (!resposta.ok && resposta.status !== 204) {
          const resultado = await resposta.json().catch(() => ({}));
          throw new Error(resultado.erro || 'Erro ao excluir item.');
        }
        carregar();
      } catch (erro) {
        alert(erro.message);
        botaoExcluir.disabled = false;
      }
      return;
    }

    // Se o clique foi em qualquer outra ação (Editar/Visualizar), não fazemos o redirecionamento da linha
    if (elementoAcao) {
      return;
    }

    // Caso contrário, se clicou na linha, redireciona para a página de detalhes
    const linha = evento.target.closest('.linha-clicavel');
    if (linha) {
      const id = linha.getAttribute('data-id');
      window.location.href = `/detalhes.html?id=${encodeURIComponent(id)}`;
    }
  });

  formBusca.addEventListener('submit', (evento) => {
    evento.preventDefault();
    estado.q = campoBusca.value.trim();
    estado.page = 1;
    carregar();
  });

  campoBusca.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      estado.q = campoBusca.value.trim();
      estado.page = 1;
      carregar();
    }, 350);
  });

  seletorTamanho.addEventListener('change', () => {
    estado.pageSize = parseInt(seletorTamanho.value, 10);
    estado.page = 1;
    carregar();
  });

  btnAnterior.addEventListener('click', () => {
    if (estado.page > 1) {
      estado.page -= 1;
      carregar();
    }
  });

  btnProxima.addEventListener('click', () => {
    estado.page += 1;
    carregar();
  });

  carregar();
})();
