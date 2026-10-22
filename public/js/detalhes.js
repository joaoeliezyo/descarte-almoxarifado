(() => {
  const detalhesConteudo = document.getElementById('detalhes-conteudo');
  const btnEditar = document.getElementById('btn-editar');
  const mensagem = document.getElementById('mensagem');
  
  const lightbox = document.getElementById('lightbox');
  const lightboxImagem = document.getElementById('lightbox-imagem');
  const lightboxLegenda = document.getElementById('lightbox-legenda');
  const lightboxFechar = document.getElementById('lightbox-fechar');
  const btnAnt = document.getElementById('lightbox-nav-ant');
  const btnProx = document.getElementById('lightbox-nav-prox');

  const itemId = new URLSearchParams(window.location.search).get('id');

  let fotosItem = [];
  let indiceFotoAtual = -1;

  function escapeHtml(texto) {
    const div = document.createElement('div');
    div.textContent = texto ?? '';
    return div.innerHTML;
  }

  function mostrarMensagem(texto, tipo) {
    mensagem.textContent = texto;
    mensagem.className = `mensagem mensagem-${tipo}`;
    mensagem.classList.remove('oculto');
  }

  function obterClasseBadge(estado) {
    const est = (estado || '').toLowerCase().trim();
    if (est === 'novo' || est === 'bom') {
      return 'badge-sucesso';
    }
    if (est === 'regular') {
      return 'badge-alerta';
    }
    if (est === 'ruim' || est === 'inservível' || est === 'inservivel') {
      return 'badge-perigo';
    }
    return 'badge-info';
  }

  async function carregarDetalhes() {
    if (!itemId) {
      mostrarMensagem('ID do item não informado.', 'erro');
      detalhesConteudo.innerHTML = '';
      btnEditar.classList.add('oculto');
      return;
    }

    try {
      const resposta = await fetch(`/api/itens/${encodeURIComponent(itemId)}`);
      if (!resposta.ok) {
        const erro = await resposta.json().catch(() => ({}));
        throw new Error(erro.erro || 'Erro ao carregar detalhes do item.');
      }
      
      const item = await resposta.json();
      btnEditar.href = `/cadastro.html?id=${encodeURIComponent(item.id)}`;

      // Separa fotos (imagens) de outros anexos (documentos, planilhas, PDFs, etc.)
      fotosItem = [];
      const outrosAnexos = [];
      
      if (item.anexos && item.anexos.length > 0) {
        item.anexos.forEach((anexo) => {
          if ((anexo.tipo_mime || '').startsWith('image/')) {
            fotosItem.push(anexo);
          } else {
            outrosAnexos.push(anexo);
          }
        });
      }

      // Renderiza as fotos
      let fotosHtml = '';
      if (fotosItem.length > 0) {
        fotosHtml = `
          <div class="galeria-grid">
            ${fotosItem
              .map(
                (foto, index) => `
              <div class="galeria-item" data-indice="${index}">
                <img src="/uploads/${encodeURIComponent(item.id)}/${encodeURIComponent(foto.nome_arquivo)}" alt="${escapeHtml(foto.nome_original)}">
              </div>`
              )
              .join('')}
          </div>`;
      } else {
        fotosHtml = '<p class="anexos-vazio">Nenhuma foto cadastrada.</p>';
      }

      // Renderiza os outros anexos
      let anexosHtml = '';
      if (outrosAnexos.length > 0) {
        anexosHtml = `
          <div class="lista-arquivos">
            ${outrosAnexos
              .map(
                (anexo) => `
              <a href="/uploads/${encodeURIComponent(item.id)}/${encodeURIComponent(anexo.nome_arquivo)}" target="_blank" class="arquivo-item">
                <span class="arquivo-icone">📎</span>
                <div class="arquivo-info">
                  <span class="arquivo-nome">${escapeHtml(anexo.nome_original)}</span>
                  <span class="arquivo-tamanho">${escapeHtml(anexo.tipo_mime)}</span>
                </div>
              </a>`
              )
              .join('')}
          </div>`;
      } else {
        anexosHtml = '<p class="anexos-vazio">Nenhum documento ou arquivo anexado.</p>';
      }

      detalhesConteudo.innerHTML = `
        <!-- Coluna da Esquerda: Dados do Item -->
        <div class="cartao">
          <div class="detalhes-header-linha">
            <span class="detalhes-id">Registro #${escapeHtml(item.id)}</span>
            <span class="badge ${obterClasseBadge(item.estado_conservacao)}">${escapeHtml(item.estado_conservacao)}</span>
          </div>
          
          <h2 class="detalhes-titulo">${escapeHtml(item.descricao)}</h2>
          
          <div class="detalhes-info-grid">
            <div class="detalhes-campo">
              <div class="detalhes-rotulo">Categoria</div>
              <div class="detalhes-valor">${escapeHtml(item.categoria)}</div>
            </div>
            
            <div class="detalhes-campo">
              <div class="detalhes-rotulo">Patrimônio</div>
              <div class="detalhes-valor">${escapeHtml(item.patrimonio || '-')}</div>
            </div>
            
            <div class="detalhes-campo">
              <div class="detalhes-rotulo">Quantidade</div>
              <div class="detalhes-valor detalhes-valor-destaque">${item.quantidade}</div>
            </div>
            
            <div class="detalhes-campo">
              <div class="detalhes-rotulo">Localização</div>
              <div class="detalhes-valor">${escapeHtml(item.localizacao)}</div>
            </div>
            
            <div class="detalhes-campo campo-full">
              <div class="detalhes-rotulo">Data de Cadastro</div>
              <div class="detalhes-valor">${escapeHtml(item.criado_em)}</div>
            </div>

            <div class="detalhes-campo campo-full">
              <div class="detalhes-rotulo">Observações</div>
              <div class="detalhes-valor" style="white-space: pre-wrap;">${escapeHtml(item.observacoes || '-')}</div>
            </div>
          </div>
        </div>

        <!-- Coluna da Direita: Fotos e Anexos -->
        <div class="cartao">
          <h3 class="secao-titulo">Fotos</h3>
          ${fotosHtml}
          
          <h3 class="secao-titulo" style="margin-top: 24px;">Outros Anexos</h3>
          ${anexosHtml}
        </div>
      `;

      // Adiciona eventos na galeria para abrir o Lightbox
      const itensGaleria = detalhesConteudo.querySelectorAll('.galeria-item');
      itensGaleria.forEach((elemento) => {
        elemento.addEventListener('click', () => {
          const indice = parseInt(elemento.getAttribute('data-indice'), 10);
          abrirLightbox(indice);
        });
      });

    } catch (erro) {
      mostrarMensagem(erro.message, 'erro');
      detalhesConteudo.innerHTML = '';
      btnEditar.classList.add('oculto');
    }
  }

  function abrirLightbox(indice) {
    indiceFotoAtual = indice;
    atualizarLightbox();
    lightbox.classList.remove('oculto');
  }

  function atualizarLightbox() {
    if (indiceFotoAtual < 0 || indiceFotoAtual >= fotosItem.length) return;
    
    const foto = fotosItem[indiceFotoAtual];
    const src = `/uploads/${encodeURIComponent(itemId)}/${encodeURIComponent(foto.nome_arquivo)}`;
    const legenda = foto.nome_original;

    lightboxImagem.src = src;
    lightboxLegenda.textContent = legenda;

    // Se houver apenas uma foto, oculta os botões de navegação
    if (fotosItem.length <= 1) {
      btnAnt.classList.add('oculto');
      btnProx.classList.add('oculto');
    } else {
      btnAnt.classList.remove('oculto');
      btnProx.classList.remove('oculto');
    }
  }

  function fecharLightbox() {
    lightbox.classList.add('oculto');
    lightboxImagem.src = '';
    lightboxLegenda.textContent = '';
    indiceFotoAtual = -1;
  }

  function irParaFotoAnterior() {
    if (fotosItem.length <= 1) return;
    indiceFotoAtual = (indiceFotoAtual - 1 + fotosItem.length) % fotosItem.length;
    atualizarLightbox();
  }

  function irParaProximaFoto() {
    if (fotosItem.length <= 1) return;
    indiceFotoAtual = (indiceFotoAtual + 1) % fotosItem.length;
    atualizarLightbox();
  }

  lightboxFechar.addEventListener('click', fecharLightbox);
  
  btnAnt.addEventListener('click', (e) => {
    e.stopPropagation();
    irParaFotoAnterior();
  });

  btnProx.addEventListener('click', (e) => {
    e.stopPropagation();
    irParaProximaFoto();
  });

  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox || e.target === lightboxFechar) {
      fecharLightbox();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (lightbox.classList.contains('oculto')) return;

    if (e.key === 'Escape') {
      fecharLightbox();
    } else if (e.key === 'ArrowLeft') {
      irParaFotoAnterior();
    } else if (e.key === 'ArrowRight') {
      irParaProximaFoto();
    }
  });

  carregarDetalhes();
})();
