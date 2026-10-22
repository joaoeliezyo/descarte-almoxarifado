(() => {
  const form = document.getElementById('form-relatorio');
  const buscaInput = document.getElementById('busca');
  const categoriaSelect = document.getElementById('categoria');
  const estadoSelect = document.getElementById('estado-conservacao');
  const localizacaoInput = document.getElementById('localizacao');
  const formatoSelect = document.getElementById('formato');
  const incluirFotosCheckbox = document.getElementById('incluir-fotos');
  const grupoOpcaoFotos = document.getElementById('grupo-opcao-fotos');
  const btnEmitir = document.getElementById('btn-emitir');

  const NOME_JANELA = 'relatorioAlmoxarifadoJucepi';

  async function carregarOpcoes(url, select) {
    try {
      const resposta = await fetch(url);
      const nomes = await resposta.json();
      nomes.forEach((nome) => {
        const opcao = document.createElement('option');
        opcao.value = nome;
        opcao.textContent = nome;
        select.appendChild(opcao);
      });
    } catch (erro) {
      console.error('Falha ao carregar opções', erro);
    }
  }

  carregarOpcoes('/api/categorias', categoriaSelect);
  carregarOpcoes('/api/estados-conservacao', estadoSelect);

  localizacaoInput.addEventListener('input', () => {
    const inicio = localizacaoInput.selectionStart;
    const fim = localizacaoInput.selectionEnd;
    localizacaoInput.value = localizacaoInput.value.toUpperCase();
    localizacaoInput.setSelectionRange(inicio, fim);
  });

  formatoSelect.addEventListener('change', () => {
    const valor = formatoSelect.value;
    if (valor === 'detalhado') {
      grupoOpcaoFotos.style.display = 'flex';
      btnEmitir.innerHTML = '<span>Emitir Relatório (com fotos)</span>';
    } else if (valor === 'sintetico') {
      grupoOpcaoFotos.style.display = 'none';
      btnEmitir.innerHTML = '<span>Emitir Relatório Resumido</span>';
    } else if (valor === 'csv') {
      grupoOpcaoFotos.style.display = 'none';
      btnEmitir.innerHTML = '<span>Baixar Planilha Excel</span>';
    }
  });

  form.addEventListener('submit', (evento) => {
    evento.preventDefault();

    const params = new URLSearchParams();
    if (buscaInput.value.trim()) params.set('q', buscaInput.value.trim());
    if (categoriaSelect.value) params.set('categoria', categoriaSelect.value);
    if (estadoSelect.value) params.set('estado', estadoSelect.value);
    if (localizacaoInput.value.trim()) params.set('localizacao', localizacaoInput.value.trim());

    const formato = formatoSelect.value;
    params.set('formato', formato);

    if (formato === 'detalhado') {
      params.set('incluir_fotos', incluirFotosCheckbox.checked ? '1' : '0');
      window.open(`/relatorio?${params.toString()}`, NOME_JANELA);
    } else if (formato === 'sintetico') {
      window.open(`/relatorio?${params.toString()}`, NOME_JANELA);
    } else if (formato === 'csv') {
      window.location.href = `/relatorio?${params.toString()}`;
    }
  });
})();
