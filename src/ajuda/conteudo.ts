// Texto único da Central de Ajuda, do Atlas, do "Mostrar na tela" e do manual em PDF.
// Passo: t = título, d = explicação, cena = de onde sai a foto (scripts/ajuda/cenas.mjs),
// m = o que marcar na foto (ver alvo.ts), cheia = foto da tela inteira.
// As fotos saem de `npm run ajuda`, que acusa tudo o que sumiu ou mudou de nome.

export interface Passo { t: string; d: string; cena?: string; m?: string[]; cheia?: boolean }
export interface Guia { id: string; cat: string; rota: string; t: string; s: string; passos: Passo[]; dicas?: string[]; admin?: boolean }
export interface Ponto { t: string; d: string; alvo: string; guia?: string }
export interface TelaAtlas { id: string; rota: string; grupo: string; t: string; d: string; cena: string; recebe?: string[]; admin?: boolean; pts: Ponto[] }

export const CATEGORIAS: { id: string; t: string; d: string; icone: string; admin?: boolean }[] = [
  { id: 'inicio', t: 'Comece por aqui', d: 'Entrar, conhecer a tela e a ordem certa de preencher', icone: 'Rocket' },
  { id: 'base', t: 'Base financeira e DNA', d: 'Despesas, faturamento, impostos e o DNA da empresa', icone: 'DollarSign' },
  { id: 'cadastros', t: 'Cadastros e fichas técnicas', d: 'Insumos, produtos, receitas e o custo de cada prato', icone: 'BookOpen' },
  { id: 'precos', t: 'Preços e lucro', d: 'Preço de venda, lucro atual, iFood e combos', icone: 'Calculator' },
  { id: 'vendas', t: 'Vendas, ofertas e caixa', d: 'Lançar vendas, montar ofertas e fechar o dia', icone: 'ShoppingCart' },
  { id: 'analise', t: 'Análises do negócio', d: 'DRE, metas, mini-DRE e diagnóstico', icone: 'BarChart3' },
  { id: 'gestao', t: 'Gestão financeira', d: 'Contas a pagar, avisos no WhatsApp e controle de vendas', icone: 'CalendarClock' },
  { id: 'admin', t: 'Administração', d: 'Escolher a conta do cliente, cuidar da equipe e dos cadastros', icone: 'ShieldCheck', admin: true },
];

/** Ordem recomendada para quem está começando do zero. */
export const JORNADA: { t: string; d: string; guia: string }[] = [
  { t: 'Faturamento e despesas', d: 'Quanto entra e quanto custa manter a casa aberta.', guia: 'despesas-fixas' },
  { t: 'DNA da empresa', d: 'O percentual que todo preço precisa cobrir.', guia: 'dna' },
  { t: 'Insumos', d: 'Tudo o que você compra, com preço e perda.', guia: 'insumo-novo' },
  { t: 'Itens do cardápio', d: 'O nome de cada produto que você vende.', guia: 'itens-cardapio' },
  { t: 'Fichas técnicas', d: 'O que vai em cada produto: é daqui que sai o custo (CMV).', guia: 'ficha-produto' },
  { t: 'Preço de venda', d: 'O preço certo, com a margem que você quer.', guia: 'pv' },
  { t: 'Lucro atual', d: 'Quanto você ganha hoje e onde está perdendo.', guia: 'lucro-atual' },
];

const G = (id: string, cat: string, rota: string, t: string, s: string, passos: Passo[], dicas?: string[]): Guia =>
  ({ id, cat, rota, t, s, passos, dicas, ...(cat === 'admin' ? { admin: true } : {}) });

export const GUIAS: Guia[] = [
  // ─── COMECE POR AQUI ───
  G('entrar', 'inicio', '/login', 'Entrar no sistema', 'Acessar com o seu e-mail e senha.', [
    { t: 'Abra o endereço do sistema', d: 'Acesse precificacao.mafraads.com.br no computador ou no celular e deixe a aba Entrar selecionada.', cena: 'login', m: ['botao:Entrar'] },
    { t: 'Preencha e-mail e senha', d: 'Use o e-mail cadastrado. O ícone de olho mostra a senha para você conferir.', cena: 'login', m: ['campo:Email', 'campo:Senha'] },
    { t: 'Clique em Entrar', d: 'Você cai direto no Dashboard do seu restaurante.', cena: 'login', m: ['css:form button[type=submit]'] },
  ], ['O endereço antigo do Lovable não funciona mais. Salve o endereço novo nos favoritos.']),
  G('criar-conta', 'inicio', '/login', 'Criar a sua conta', 'Cadastro novo, que precisa ser aprovado antes do primeiro acesso.', [
    { t: 'Abra a aba Cadastrar', d: 'Na tela de entrada, clique em Cadastrar.', cena: 'cadastro', m: ['css:[role=tab][data-state=active]'] },
    { t: 'Preencha os dados', d: 'Nome do restaurante, e-mail e uma senha de pelo menos 6 caracteres, repetida na confirmação.', cena: 'cadastro', m: ['campo:Nome do restaurante', 'campo:Email', 'campo:Confirmar senha'] },
    { t: 'Aguarde a aprovação', d: 'Depois de enviar, o acesso só abre quando o administrador aprovar. Enquanto isso, aparece o aviso “Cadastro pendente”.', cena: 'pendente', cheia: true },
  ]),
  G('conhecer', 'inicio', '/', 'Conhecer a tela do sistema', 'Onde fica cada coisa: menu, cabeçalho e ajuda.', [
    { t: 'Menu lateral', d: 'Todas as telas ficam aqui. “Módulos” reúne precificação, vendas e análises; “Gestão Financeira” tem Contas a Pagar e Controle de Vendas.', cena: 'dashboard', m: ['css:[data-sidebar=content]'], cheia: true },
    { t: 'Recolher o menu', d: 'Este botão esconde ou mostra o menu, para sobrar mais espaço para as tabelas. O atalho é Ctrl+B (ou Cmd+B no Mac).', cena: 'dashboard', m: ['css:[data-sidebar=trigger]'] },
    { t: 'Ajuda e saída', d: 'O botão Ajuda abre os guias da tela em que você está. Sair encerra o seu acesso.', cena: 'dashboard', m: ['topo:Ajuda', 'topo:Sair'] },
  ], ['No celular, o menu abre pelo mesmo botão no canto superior esquerdo.']),
  G('usar-ajuda', 'inicio', '/', 'Usar a ajuda em qualquer tela', 'Os guias certos, sem sair de onde você está.', [
    { t: 'Clique em Ajuda', d: 'O botão fica no topo de todas as telas.', cena: 'insumos', m: ['topo:Ajuda'] },
    { t: 'Escolha o guia da tela', d: 'O painel mostra só os guias da tela aberta. “Ler com imagens” abre o passo a passo completo.', cena: 'ajuda-painel', m: ['css:[data-ajuda=painel]'], cheia: true },
    { t: 'Mostrar na tela', d: 'O sistema ilumina o botão ou o campo de cada passo na própria tela, um de cada vez.', cena: 'ajuda-holofote', m: ['css:[data-ajuda=balao]'], cheia: true },
  ]),
  G('salvamento', 'inicio', '/', 'Como o sistema salva e sincroniza', 'O que é salvo sozinho e o que fazer com mais de um aparelho.', [
    { t: 'Os dados salvam sozinhos', d: 'Cerca de 1,5 segundo depois de cada alteração, tudo vai para a nuvem. Só as janelas com botão Salvar precisam do clique.', cena: 'pv', cheia: true },
    { t: 'Janelas lembram o que você digitou', d: 'Se você fechar a página no meio de um cadastro, ele volta preenchido neste navegador. Use Descartar para limpar.', cena: 'insumo-novo', m: ['botao:Descartar'] },
    { t: 'Duas pessoas ao mesmo tempo', d: 'Ao voltar para a aba (e a cada minuto), o sistema busca o que mudou em outro acesso. Se os dois mexeram, ele junta as alterações e avisa.', cena: 'dashboard', cheia: true },
  ], ['Se algo parecer desatualizado, recarregue a página (F5 ou Cmd+R).']),
  G('exportar', 'inicio', '/insumos', 'Exportar para Excel', 'Baixar a tela como planilha.', [
    { t: 'Clique em Exportar Excel', d: 'O botão fica no canto superior direito das telas. A planilha sai com os dados que estão na tela.', cena: 'insumos', m: ['botao:Exportar Excel'] },
    { t: 'Abra o arquivo', d: 'Ele vai para a pasta de downloads, com uma aba para cada tabela da tela. Sem dados, o sistema avisa que não há o que exportar.' },
  ]),

  // ─── BASE FINANCEIRA ───
  G('dashboard', 'base', '/', 'Ler o Dashboard', 'A visão geral do negócio em uma tela.', [
    { t: 'Os quatro números principais', d: 'Faturamento médio, custo fixo médio, DNA da empresa e total de produtos com ficha técnica.', cena: 'dashboard', m: ['card:Faturamento Médio', 'card:Custo Fixo Médio', 'card:DNA da Empresa', 'card:Total de Produtos'] },
    { t: 'Saúde do custo fixo', d: 'Até 33% do faturamento é considerado saudável. O que passa disso aparece como Composição de Margem: é a fatia que sai do seu lucro.', cena: 'dashboard', m: ['card:Custo Fixo & Composição de Margem'] },
    { t: 'Os gráficos', d: 'À esquerda, do que o DNA é feito. À direita, o custo (CMV) de cada produto.', cena: 'dashboard', m: ['card:DNA da Empresa#2', 'card:CMV por Produto'] },
  ], ['O “Custo Fixo Médio” em reais soma só as despesas lançadas. Os custos invisíveis entram no percentual e no DNA.']),
  G('despesas-fixas', 'base', '/financeiro', 'Lançar as despesas fixas', 'Aluguel, energia, pró-labore: o que você paga todo mês.', [
    { t: 'Abra Financeiro → Despesas Fixas', d: 'É a primeira aba. Os cartões mostram a média em reais e o percentual sobre o faturamento.', cena: 'fin-despesas', m: ['botao:Despesas Fixas', 'card:Média Custo Fixo Total (R$)', 'card:Média Custo Fixo (%)'] },
    { t: 'Clique em Adicionar', d: 'Abre a janela Nova Despesa Fixa.', cena: 'fin-despesas', m: ['botao:Adicionar'] },
    { t: 'Informe mês, descrição e valor', d: 'Uma despesa por vez. Se ela se repete, lance em cada mês.', cena: 'fin-despesa-nova', m: ['campo:Mês', 'campo:Descrição', 'campo:Valor (R$)'] },
    { t: 'Salve', d: 'A despesa entra na lista e no Resumo Mensal, que calcula o percentual de cada mês.', cena: 'fin-despesa-nova', m: ['botao:Salvar'] },
  ], ['Todo mês com faturamento precisa ter as suas despesas. Um mês sem despesas derruba a média e deixa o DNA baixo demais.', 'Para corrigir um lançamento, exclua na lixeira e lance de novo.']),
  G('custos-invisiveis', 'base', '/financeiro', 'Cadastrar os custos invisíveis', 'Encargos, férias, depreciação: custos que não viram boleto, mas existem.', [
    { t: 'Abra a aba Custos Invisíveis', d: 'Os cartões mostram quanto cada tipo custa por mês, e o total.', cena: 'fin-invisiveis', m: ['botao:Custos Invisíveis', 'card:Total Invisíveis'] },
    { t: 'Abra o assunto que quer preencher', d: 'IPTU, salários, vale-transporte, depreciação, brindes, veículos e alimentação. Clique no nome para abrir.', cena: 'fin-invisiveis', m: ['botao:IPTU', 'botao:Salário e Provisionamentos', 'botao:Depreciação de Maquinário'] },
    { t: 'Funcionários: informe só o salário', d: 'O sistema calcula FGTS, 13º, férias, aviso prévio e multa, e mostra o custo total de cada pessoa.', cena: 'fin-salarios', m: ['botao:Adicionar Funcionário', 'campo:Salário Base (R$)'] },
  ], ['Não lance o mesmo custo nas duas abas. Se o salário está aqui, ele não deve estar também nas Despesas Fixas.']),
  G('faturamento', 'base', '/financeiro', 'Informar o faturamento', 'Quanto o restaurante vendeu em cada mês.', [
    { t: 'Abra a aba Faturamento', d: 'O cartão mostra a média dos meses preenchidos.', cena: 'fin-faturamento', m: ['botao:Faturamento', 'card:Média Faturamento Mensal (R$)'] },
    { t: 'Digite o valor de cada mês', d: 'Deixe em branco os meses que ainda não aconteceram: eles não entram na média.', cena: 'fin-faturamento', m: ['linha:Agosto'] },
  ], ['Use o faturamento real. Com um valor estimado para cima, o custo fixo parece menor e o preço sugerido sai baixo demais.', 'Os meses não têm ano: ao virar o ano, atualize os valores.']),
  G('impostos', 'base', '/financeiro', 'Configurar os impostos', 'O percentual de imposto que entra no DNA.', [
    { t: 'Abra a aba Impostos', d: 'Escolha o regime: MEI ou Simples Nacional.', cena: 'fin-impostos', m: ['botao:Impostos', 'campo:Regime Tributário'] },
    { t: 'Escolha o anexo', d: 'O Anexo I (comércio) é o que tem a tabela pronta. Os demais aparecem como “em breve” e não calculam.', cena: 'fin-impostos', m: ['campo:Anexo do Simples Nacional'] },
    { t: 'Modo Simulação', d: 'Ligado, o sistema estima a receita de 12 meses pelo faturamento médio. Desligado, você digita o valor exato (RBT12), que o contador informa.', cena: 'fin-impostos', m: ['campo:Modo Simulação'] },
  ], ['No MEI o percentual é 0%: o DAS é um valor fixo e deve ser lançado nas Despesas Fixas.']),
  G('dna', 'base', '/financeiro', 'Entender e completar o DNA da empresa', 'O percentual que todo produto precisa cobrir antes de dar lucro.', [
    { t: 'Abra a aba DNA da Empresa', d: 'Custo fixo, média do cartão e impostos são calculados sozinhos, a partir das outras abas.', cena: 'fin-dna', m: ['texto:Custo Fixo (%) — automático', 'texto:Média Cartão (%) — automático', 'texto:Impostos (%) — automático'] },
    { t: 'Informe as taxas', d: 'Taxa de débito, de crédito e voucher (vale-refeição). A média do cartão é débito mais crédito, dividido por dois.', cena: 'fin-dna', m: ['campo:Taxa Máquina de Cartão Débito (%)', 'campo:Taxa Máquina de Cartão Crédito (%)', 'campo:Voucher (%)'] },
    { t: 'Franquia', d: 'Ligue só se você paga royalties. O percentual entra na soma.', cena: 'fin-dna', m: ['campo:A empresa é uma franquia?'] },
    { t: 'Confira o resultado', d: 'DNA = custo fixo + cartão + impostos + voucher (+ franquia). Ele é usado em todas as telas de preço.', cena: 'fin-dna', m: ['texto:DNA da Empresa (%)'] },
  ], ['Quando o DNA muda, todos os preços sugeridos mudam junto.', 'Se DNA + lucro desejado chegar a 100%, o preço aparece como “Inválido”: nenhum preço fecha essa conta.']),

  // ─── CADASTROS ───
  G('insumo-novo', 'cadastros', '/insumos', 'Cadastrar um insumo', 'Ingredientes, embalagens e tudo o que entra no produto.', [
    { t: 'Clique em Novo Insumo', d: 'Antes, use a busca para ver se ele já existe: nomes repetidos não são aceitos.', cena: 'insumos', m: ['botao:Novo Insumo', 'campo:Buscar insumo...'] },
    { t: 'Nome, quantidade e unidade', d: 'Informe o que vem na compra: um pacote de 1 kg é 1000 em gramas; uma caixa com 30 ovos é 30 em unidades.', cena: 'insumo-novo', m: ['campo:Nome do Insumo', 'campo:Peso/Qtd', 'campo:Unidade de Medida'] },
    { t: 'Preço e perda', d: 'O preço é o da compra inteira. A perda é o que vai para o lixo: casca, aparas, quebra.', cena: 'insumo-novo', m: ['campo:Preço (R$)', 'campo:Perda (%)'] },
    { t: 'Salve e confira o custo', d: 'O sistema desconta a perda e mostra o custo por grama, ml ou unidade. É esse valor que vai para as fichas.', cena: 'insumos', m: ['coluna:Peso/Qtd Real', 'coluna:Preço por Unidade de Medida'] },
  ], ['Fornecedor aumentou? Atualize o preço no lápis. Todas as fichas e preços sugeridos se recalculam na hora.', 'Cuidado ao excluir: a ficha que usava o insumo passa a ignorar o custo dele.']),
  G('insumo-editar', 'cadastros', '/insumos', 'Atualizar preço ou excluir insumo', 'Manter o custo dos produtos em dia.', [
    { t: 'Ache o insumo', d: 'Digite parte do nome na busca.', cena: 'insumos', m: ['campo:Buscar insumo...'] },
    { t: 'Lápis para editar, lixeira para excluir', d: 'Os botões ficam no fim da linha. A exclusão é imediata, sem confirmação.', cena: 'insumos', m: ['css:main tbody tr:nth-child(1) td:last-child'] },
  ]),
  G('itens-cardapio', 'cadastros', '/itens-cardapio', 'Cadastrar os itens do cardápio', 'A lista de nomes dos produtos que você vende.', [
    { t: 'Clique em Adicionar Item', d: 'Aqui entra só o nome. O que vai dentro é definido na Ficha Técnica Produto.', cena: 'itens', m: ['botao:Adicionar Item'] },
    { t: 'Digite o nome e adicione', d: 'Nomes repetidos não são aceitos. A lista fica em ordem alfabética.', cena: 'item-novo', m: ['campo:Nome do Produto', 'botao:Adicionar'] },
    { t: 'Editar ou excluir', d: 'Lápis e lixeira no fim da linha. A exclusão pede confirmação.', cena: 'itens', m: ['css:main tbody tr:nth-child(1) td:last-child'] },
  ], ['Se já existe ficha técnica, trocar o nome aqui não muda o nome na ficha.']),
  G('itens-manipulados', 'cadastros', '/itens-manipulados', 'Cadastrar itens manipulados', 'Preparos da casa: molhos, massas, maionese.', [
    { t: 'Clique em Adicionar Receita', d: 'Cadastre o nome do preparo que entra em vários produtos.', cena: 'manipulados', m: ['botao:Adicionar Receita'] },
    { t: 'Depois, monte a ficha', d: 'A composição e o custo ficam na tela Ficha Técnica Manipulação.', cena: 'manipulados', m: ['menu:Ficha Técnica Manipulação'], cheia: true },
  ]),
  G('ficha-manipulacao', 'cadastros', '/ficha-manipulacao', 'Montar a ficha de um preparo', 'Quanto custa cada grama do molho ou da massa.', [
    { t: 'Clique em Nova Ficha', d: 'Cada cartão é um preparo, com o custo total e o custo por unidade de medida.', cena: 'fm', m: ['botao:Nova Ficha', 'css:main .rounded-lg:has(table)'] },
    { t: 'Escolha a receita e o rendimento', d: 'Quantidade Produzida é quanto a receita rende no total (500 g de maionese, por exemplo).', cena: 'fm-nova', m: ['campo:Nome da Receita', 'campo:Quantidade Produzida', 'campo:Medida'] },
    { t: 'Adicione os insumos', d: 'Escolha o insumo, informe a quantidade na unidade mostrada e clique em +.', cena: 'fm-nova', m: ['campo:Insumo', 'campo:Quantidade'] },
    { t: 'Salve a ficha', d: 'O preparo passa a aparecer como ingrediente nas fichas de produto.', cena: 'fm-nova', m: ['botao:Salvar Ficha'] },
  ]),
  G('ficha-produto', 'cadastros', '/ficha-produto', 'Montar a ficha técnica do produto', 'De onde sai o custo (CMV) de cada item do cardápio.', [
    { t: 'Clique em Nova Ficha', d: 'A lista mostra as fichas prontas, com o custo de cada produto.', cena: 'fp', m: ['botao:Nova Ficha', 'css:main .rounded-lg:has(table)'] },
    { t: 'Escolha o item do cardápio', d: 'Só aparecem itens que ainda não têm ficha.', cena: 'fp-nova', m: ['campo:Item do Cardápio'] },
    { t: 'Adicione ingredientes e embalagem', d: 'Insumos e receitas manipuladas na mesma lista. Escolha, informe a quantidade e clique em +. Não esqueça caixa, sacola e sachês.', cena: 'fp-nova', m: ['campo:Insumo / Receita', 'campo:Quantidade'] },
    { t: 'Confira o custo e salve', d: 'O custo do produto muda a cada ingrediente. Clique em Salvar Ficha.', cena: 'fp-editar', m: ['texto:Custo do Produto (R$):', 'botao:Salvar Ficha'] },
  ], ['O campo Quantidade Produzida desta tela ainda não divide o custo: monte a ficha sempre para 1 unidade.']),
  G('ficha-quantidade', 'cadastros', '/ficha-produto', 'Mudar a quantidade de um ingrediente', 'Ajustar a receita sem refazer a ficha.', [
    { t: 'Clique no lápis da ficha', d: 'Abre a janela Editar Ficha Técnica.', cena: 'fp', m: ['css:main .rounded-lg:has(table) button:has(svg.lucide-pencil)'] },
    { t: 'Digite a nova quantidade', d: 'O preço da linha e o custo do produto mudam enquanto você digita. Não é possível salvar com quantidade zerada.', cena: 'fp-editar', m: ['css:[role=dialog] input[aria-label=Quantidade]'] },
    { t: 'Salve a ficha', d: 'O preço sugerido e o lucro desse produto se atualizam nas outras telas.', cena: 'fp-editar', m: ['botao:Salvar Ficha'] },
  ]),
  G('ficha-duplicar', 'cadastros', '/ficha-produto', 'Duplicar uma ficha', 'Aproveitar uma ficha para um produto parecido.', [
    { t: 'Clique em Duplicar ficha', d: 'É o primeiro botão do cartão. Todos os ingredientes são copiados.', cena: 'fp', m: ['botao:Duplicar ficha'] },
    { t: 'Escolha o novo item e ajuste', d: 'Selecione outro item do cardápio, mude o que for diferente e salve.', cena: 'fp-duplicar', m: ['campo:Item do Cardápio', 'botao:Salvar Ficha'] },
  ]),

  // ─── PREÇOS ───
  G('pv', 'precos', '/precificacao', 'Calcular o preço de venda (PV)', 'O preço que paga tudo e deixa a margem que você quer.', [
    { t: 'Adicione uma linha', d: 'Cada linha é um produto. Um produto já usado some da lista das outras linhas.', cena: 'pv', m: ['botao:Adicionar Linha'] },
    { t: 'Escolha o produto e o lucro', d: 'Em Lucro Est. (%) digite a margem desejada. O PV aparece na hora: CMV ÷ (1 − DNA − lucro).', cena: 'pv', m: ['coluna:Produto', 'coluna:Lucro Est. (%)', 'coluna:PV (R$)'] },
    { t: 'Acompanhe as médias', d: 'Os cartões mostram o DNA em uso e a média das margens que você definiu.', cena: 'pv', m: ['card:DNA da Empresa', 'card:Média Lucro Estimado'] },
  ], ['“Inválido” quer dizer que DNA + lucro passou de 100%. Diminua o lucro ou reveja as despesas.', 'Só aparecem produtos com ficha técnica (custo maior que zero).']),
  G('pv-ifood', 'precos', '/precificacao', 'Calcular o preço no iFood', 'Repassar a taxa, a entrega e o cupom.', [
    { t: 'Informe taxa, entrega e cupom', d: 'iFood (%) é a comissão do seu plano; Entrega é o frete que você banca; Cupom é o desconto que você oferece.', cena: 'pv', m: ['coluna:iFood (%)', 'coluna:Entrega (R$)', 'coluna:Cupom (R$)'] },
    { t: 'Use o PV iFood', d: 'A conta é (PV + entrega) ÷ (1 − taxa) + cupom. Depois dos descontos, sobra o seu PV.', cena: 'pv', m: ['coluna:PV iFood (R$)'] },
  ]),
  G('pv-fantasma', 'precos', '/precificacao', 'Cardápio fantasma', 'Um segundo preço, com outra margem, para outra marca ou canal.', [
    { t: 'Digite o lucro fantasma', d: 'É uma margem própria, independente da principal.', cena: 'pv', m: ['coluna:Lucro Fant. (%)'] },
    { t: 'Veja os preços', d: 'PV Fant. é o preço no canal próprio; PV iFood Fant. soma taxa, entrega e o cupom fantasma.', cena: 'pv', m: ['coluna:PV Fant. (R$)', 'coluna:PV iFood Fant. (R$)', 'coluna:Cupom Fant. (R$)'] },
  ]),
  G('lucro-atual', 'precos', '/lucro-atual', 'Ver o lucro atual de cada produto', 'Quanto sobra com o preço que você cobra hoje.', [
    { t: 'Adicione o produto', d: 'Clique em Adicionar Linha e escolha o produto. Quem já foi lançado sai da lista, para não repetir.', cena: 'lucro', m: ['botao:Adicionar Linha', 'coluna:Produto'] },
    { t: 'Digite o preço praticado', d: 'Use o preço que está no cardápio hoje. Se você banca a entrega, informe o valor em Entrega.', cena: 'lucro', m: ['coluna:Valor de Venda Atual (R$)', 'coluna:Entrega (R$)'] },
    { t: 'Leia o resultado', d: 'Lucro = venda − DNA − entrega − CMV. Verde é lucro; vermelho é prejuízo a cada unidade vendida.', cena: 'lucro', m: ['coluna:Lucro Atual (R$)', 'coluna:Lucro/Prejuízo (%)'] },
  ], ['Vender mais um produto com prejuízo aumenta o prejuízo. Comece por esses.']),
  G('lucro-ifood', 'precos', '/lucro-atual', 'Preço no iFood a partir do preço atual', 'Quanto cobrar no iFood para receber o mesmo que no balcão.', [
    { t: 'Informe a Taxa iFood (%)', d: 'O percentual total que o iFood cobra de você.', cena: 'lucro', m: ['coluna:Taxa iFood (%)'] },
    { t: 'Use o Valor de Venda iFood', d: 'A conta é valor de venda ÷ (1 − taxa). R$ 24,90 com 23% viram R$ 32,34: descontada a taxa, sobram os R$ 24,90.', cena: 'lucro', m: ['coluna:Valor de Venda iFood (R$)'] },
  ], ['A taxa não reduz o lucro desta tela, porque ela é repassada no preço do iFood.']),
  G('ordenar', 'precos', '/lucro-atual', 'Ordenar produtos de A a Z', 'Organizar a lista sem mudar o que foi salvo.', [
    { t: 'Clique na seta ao lado de Produto', d: '1º clique: A a Z. 2º: Z a A. 3º: volta à ordem em que os produtos foram lançados. Vale no Lucro Atual e no Preço de Venda.', cena: 'lucro', m: ['botao:Produto'] },
  ]),
  G('comparativo', 'precos', '/comparativo-precos', 'Comparar PV × preço atual', 'Onde você está cobrando menos (ou mais) do que deveria.', [
    { t: 'Veja o resumo', d: 'Quantos produtos estão abaixo do sugerido, a diferença média e quanto dá para recuperar por unidade.', cena: 'comp', m: ['card:Abaixo do sugerido', 'card:Diferença média', 'card:Lucro a recuperar'] },
    { t: 'Compare no gráfico', d: 'As duas barras de cada produto são o preço atual e o sugerido.', cena: 'comp', m: ['card:Preço atual × preço sugerido'] },
    { t: 'Analise a tabela', d: 'Diferença, lucro nos dois preços e a situação. Até 2% para cima ou para baixo conta como “no preço”.', cena: 'comp', m: ['coluna:Diferença', 'coluna:Lucro no PV', 'coluna:Situação'] },
    { t: 'Produtos de fora', d: 'No fim da tela aparece quem tem preço só em uma das telas. Para comparar, preencha nas duas.', cena: 'comp', m: ['card:Produtos que ficaram de fora'] },
  ]),
  G('marketplace', 'precos', '/calculadora-marketplace', 'Calcular o preço no iFood, Keeta e 99Food', 'O preço que mantém o valor do balcão depois das taxas e do delivery.', [
    { t: 'Escolha a plataforma e informe o produto', d: 'Cada aba tem as próprias taxas. Digite o preço do balcão: é o valor que você quer que sobre depois das taxas e dos custos do delivery.', cena: 'marketplace', m: ['botao:iFood', 'campo:Preço do balcão/salão'] },
    { t: 'Preencha as taxas do seu contrato', d: 'iFood e 99Food já vêm com as taxas públicas de referência (com a fonte na tela); a Keeta não publica taxas e precisa ser preenchida. Confira no seu contrato e ajuste. Entrega própria e parceira guardam taxas separadas.', cena: 'marketplace', m: ['campo:Comissão da plataforma (%)', 'botao:Entrega própria'] },
    { t: 'Inclua frete grátis e campanha, se fizer', d: 'Ligue as chaves e preencha os valores na coluna da direita. O custo do pedido é rateado pelo valor do produto em relação ao ticket médio, ou pelo número de unidades.', cena: 'marketplace', m: ['texto:Incluir custo de entrega grátis', 'campo:Ticket médio dos produtos por pedido'] },
    { t: 'Leia o resultado', d: 'Preço mínimo, preço comercial (,50 ou ,90, nunca abaixo do mínimo) e o saldo depois de cada dedução. O saldo não desconta o custo do produto, por isso não é lucro.', cena: 'marketplace', m: ['css:[data-resultado-marketplace]'] },
    { t: 'Compare as plataformas', d: 'A aba Comparar mostra as três, nas duas modalidades, com as configurações de cada uma.', cena: 'marketplace-comparar', m: ['botao:Comparar'] },
  ], ['O simulador do benefício mostra quanto um desconto custa por pedido. Ele só muda o preço quando você clica em “Usar participação da loja na precificação”.', 'Modo avançado: para taxas que incidem depois do desconto e campanhas em percentual com teto.']),
  G('combos', 'precos', '/combos', 'Montar um combo', 'Juntar produtos e achar o preço do conjunto.', [
    { t: 'Clique em Novo Combo', d: 'Dê um nome e informe o lucro desejado, a taxa do iFood, a entrega e o cupom.', cena: 'combos', m: ['botao:Novo Combo', 'campo:Nome do Combo', 'campo:Lucro Estimado (%)'] },
    { t: 'Adicione os produtos', d: 'Escolha cada produto e a quantidade. O custo do combo é a soma dos CMVs.', cena: 'combos', m: ['botao:Adicionar Produto', 'coluna:Quantidade'] },
    { t: 'Compare com os avulsos', d: 'A linha de totais mostra quanto o cliente pagaria separado, no PV e no preço atual. O combo precisa ficar abaixo para valer a pena.', cena: 'combos', m: ['coluna:Preço de Venda PV (R$)', 'coluna:Preço Atual (R$)', 'texto:Avulsos no Preço Atual:'] },
    { t: 'Monte o “de … por …”', d: 'Informe o desconto: o sistema mostra o preço do combo pelo preço atual e pelo PV, com a economia do cliente e o seu lucro. Em vermelho é prejuízo.', cena: 'combos', m: ['campo:Desconto do combo (%)', 'texto:Pelo preço atual', 'texto:Pelo PV'] },
    { t: 'Escolha o preço final', d: 'Clique em Usar este preço ou digite outro, como 59,90. O “de” é a soma dos avulsos no preço atual.', cena: 'combos', m: ['botao:Usar este preço', 'campo:Preço escolhido (R$)'] },
    { t: 'Ou use o preço pela margem', d: 'Um preço para o cardápio próprio e outro para o iFood, pelo lucro que você informou.', cena: 'combos', m: ['texto:Custo do Combo | Preço de Venda (R$)', 'texto:Custo do Combo | PV iFood (R$)'] },
  ], ['Com a mesma margem dos produtos, o combo sai quase pelo mesmo preço da soma. Para dar desconto, use um lucro menor no combo.']),

  // ─── VENDAS ───
  G('vendas-lancar', 'vendas', '/vendas', 'Lançar as vendas do dia', 'Registrar o que saiu, por produto e canal.', [
    { t: 'Data, produto, canal e quantidade', d: 'O canal define o preço: salão e delivery próprio usam o PV; iFood e fantasma usam os preços próprios, quando existem.', cena: 'vendas', m: ['campo:Data', 'campo:Produto', 'campo:Canal', 'campo:Quantidade'] },
    { t: 'Clique em Lançar', d: 'O sistema calcula faturamento, CMV, custos variáveis e lucro da venda.', cena: 'vendas', m: ['botao:Lançar'] },
    { t: 'Confira a lista do dia', d: 'Cada linha é um lançamento. A lixeira apaga, se errou.', cena: 'vendas', m: ['coluna:Fat. Bruto', 'coluna:Lucro Total'] },
  ], ['O preço usado é o salvo na tela Preço de Venda. Se sair zerado, abra o Preço de Venda, mexa no lucro do produto e lance de novo.']),
  G('vendas-resumos', 'vendas', '/vendas', 'Ver os resumos de vendas', 'O dia e o mês, com ranking de produtos.', [
    { t: 'Resumo Diário', d: 'Faturamento, CMV, lucro, itens vendidos, ticket médio e os destaques do dia.', cena: 'vendas-dia', m: ['botao:Resumo Diário', 'card:Faturamento Bruto', 'card:Lucro Total'] },
    { t: 'Resumo Mensal', d: 'Escolha o mês para ver os totais e a margem média.', cena: 'vendas-mes', m: ['botao:Resumo Mensal', 'card:Margem Média'] },
    { t: 'Ranking por produto', d: 'A participação de cada produto no faturamento e no lucro.', cena: 'vendas-mes', m: ['card:Ranking por Produto'] },
  ], ['Ticket Médio aqui é o faturamento dividido pelo número de lançamentos, não de clientes.']),
  G('ofertas-quadrantes', 'vendas', '/ofertas', 'Preencher os quadrantes de ofertas', 'Classificar os produtos para criar boas ofertas.', [
    { t: 'Escolha o período', d: 'Ele define a coluna Qtd, que soma o que foi lançado em Vendas do Dia.', cena: 'of-quadrantes', m: ['css:main [role=combobox]'] },
    { t: 'Adicione produtos em cada quadro', d: 'Mais vendidos, menos vendidos, mais lucrativos e menos lucrativos. Escolha o produto e clique em +.', cena: 'of-quadrantes', m: ['card:Mais Vendidos', 'card:Menos Vendidos', 'card:Mais Lucrativos', 'card:Menos Lucrativos'] },
    { t: 'Leia os cruzamentos', d: 'Coringa: vende bem e dá lucro. Perigoso: vende bem e dá pouco. Potencial: dá lucro e vende pouco. Fraco: nem um nem outro.', cena: 'of-quadrantes', m: ['texto:Produtos Repetidos entre Quadrantes'] },
  ], ['O PV e o lucro desta tela usam a margem definida em Preço de Venda.']),
  G('ofertas-calcular', 'vendas', '/ofertas', 'Calcular uma oferta', 'Quatro tipos de oferta, cada um com um objetivo.', [
    { t: 'Abra a aba Calculadora', d: 'Escolha o tipo: Normal, Subida de Lucro, Escala de Vendas ou Agressiva.', cena: 'of-normal', m: ['botao:Calculadora', 'botao:Oferta Normal', 'botao:Subida de Lucro', 'botao:Escala de Vendas', 'botao:Oferta Agressiva'] },
    { t: 'Oferta Normal', d: 'Dois produtos coringa. O preço nunca fica pior do que vender o mais lucrativo sozinho.', cena: 'of-normal', m: ['campo:Coringa 1', 'campo:Coringa 2'] },
    { t: 'Subida de Lucro', d: 'Um produto de pouco lucro com um coringa, que puxa a margem para cima.', cena: 'of-subida', m: ['texto:Oferta Subida de Lucro'] },
    { t: 'Escala de Vendas', d: 'O campeão de vendas com um coringa, com lucro a partir de 10%, para ganhar volume.', cena: 'of-escala', m: ['texto:Oferta Escala de Vendas — Campeão + Coringa'] },
    { t: 'Oferta Agressiva', d: 'Produto novo, sempre 2 unidades: “paga um e, por mais R$ 4,99, leva outro”.', cena: 'of-agressiva', m: ['campo:Nome do produto novo', 'campo:CMV Unitário (R$)', 'campo:Lucro Alvo % (mínimo 10%)'] },
    { t: 'Salve a oferta', d: 'Ela vai para a aba Histórico.', cena: 'of-normal', m: ['botao:Salvar Oferta'] },
  ], ['Deixe Lucro Alvo em branco para usar o mínimo que o sistema sugere.']),
  G('ofertas-historico', 'vendas', '/ofertas', 'Sugestões e histórico de ofertas', 'Ideias prontas e o controle do que está no ar.', [
    { t: 'Sugestões', d: 'Com os quadrantes preenchidos, o sistema monta ofertas sozinho. Gostou, clique em Salvar Sugestão.', cena: 'of-sugestoes', m: ['botao:Sugestões', 'botao:Salvar Sugestão'] },
    { t: 'Histórico', d: 'Marque cada oferta como ativa, em teste ou arquivada, e filtre por situação.', cena: 'of-historico', m: ['botao:Histórico', 'botao:Teste', 'botao:Arquivar'] },
  ]),
  G('fechamento', 'vendas', '/fechamento', 'Fechar o caixa do dia', 'Quanto entrou, quanto saiu e quanto sobrou.', [
    { t: 'Clique em Novo Dia', d: 'Abre a janela Novo Fechamento Diário.', cena: 'fechamento', m: ['botao:Novo Dia'] },
    { t: 'Informe as entradas e as taxas', d: 'Dinheiro/Pix, débito, crédito e iFood, com o percentual de cada taxa.', cena: 'fech-novo', m: ['campo:Data', 'campo:Dinheiro/PIX (R$)', 'campo:Taxa Débito (%)', 'campo:iFood (R$)'] },
    { t: 'Informe as saídas', d: 'Diária e entregas do motoboy e as compras do dia.', cena: 'fech-novo', m: ['campo:Motoboy Diária (R$)', 'campo:Compras CMV+Emb. (R$)'] },
    { t: 'Confira o saldo', d: 'Saldo = entradas − taxas − motoboy − compras. Role a tabela para o lado para ver todas as colunas; o consolidado por mês fica à direita.', cena: 'fechamento', m: ['coluna:Entrada', 'coluna:Saída', 'coluna:Saldo'] },
  ], ['O fechamento é independente: não alimenta o DRE nem o Controle de Vendas.']),

  // ─── ANÁLISES ───
  G('dre-preencher', 'analise', '/dre', 'Preencher o DRE anual', 'O resultado do restaurante, mês a mês.', [
    { t: 'Digite nas células brancas', d: 'As linhas com campo são suas: faturamento, impostos, custos e despesas. As demais o sistema calcula.', cena: 'dre', m: ['linha:Faturamento Bruto', 'linha:Ingredientes / Matérias-primas'] },
    { t: 'Ou importe de Vendas', d: 'O botão abaixo do mês puxa o que foi lançado em Vendas do Dia: faturamento, ingredientes, impostos e taxa de maquininha. Ele substitui o que estava nessas linhas.', cena: 'dre', m: ['botao:Importar de Vendas'] },
    { t: 'Veja totais e percentuais', d: 'As duas últimas colunas somam o ano e mostram o peso sobre o faturamento.', cena: 'dre', m: ['coluna:Total Ano', 'coluna:% Fat'] },
  ], ['A importação usa as vendas do ano atual; sem vendas no mês, nada muda.']),
  G('dre-ler', 'analise', '/dre', 'Ler a situação pelo DRE', 'O sistema compara você com as faixas saudáveis.', [
    { t: 'Vá até Leitura da Situação Atual', d: 'Impostos, CMV, despesas e resultado, cada um com a faixa de referência do setor.', cena: 'dre', m: ['card:Leitura da Situação Atual'] },
    { t: 'Entenda os sinais', d: '✅ dentro da faixa, ⚠️ vale conferir, 🚨 está corroendo a margem. Referências: impostos 6–10%, CMV 50–57%, despesas 20–30%, resultado 20–27%.', cena: 'dre', m: ['card:Leitura da Situação Atual'] },
  ], ['Aqui o CMV inclui salários da produção e pró-labore; por isso a faixa é maior que a do CMV das fichas.', 'A linha “Ponto de Equilíbrio” do DRE soma CMV e despesas do mês.']),
  G('painel-metas', 'analise', '/painel-metas', 'Acompanhar o painel de metas', 'Sete indicadores com a meta de cada um.', [
    { t: 'Leia os cartões', d: 'Cada um mostra o valor do ano e se está dentro da meta.', cena: 'metas', m: ['card:CMV % do Faturamento', 'card:Margem EBITDA', 'card:Custo Fixo %'] },
    { t: 'Detalhe por mês', d: 'A tabela mostra a evolução de cada indicador.', cena: 'metas', m: ['card:Detalhamento Mensal'] },
  ], ['Metas: CMV até 55%, EBITDA a partir de 20%, margem líquida 10%, infraestrutura até 6%, comercial até 5% e custo fixo até 33%.', 'Os números vêm do DRE. Sem DRE preenchido, o painel fica vazio.']),
  G('mini-dre', 'analise', '/mini-dre', 'Fazer o mini-DRE de um produto', 'A conta completa de um único produto.', [
    { t: 'Escolha produto, preço e quantidade', d: 'O preço é digitado: teste valores diferentes e veja o resultado mudar.', cena: 'minidre', m: ['campo:Produto', 'campo:Preço de Venda (R$)', 'campo:Quantidade de vendas/mês'] },
    { t: 'Leia a análise', d: 'Do preço de venda até o lucro por unidade e no mês.', cena: 'minidre', m: ['card:Análise de Rentabilidade'] },
    { t: 'Markup de bebida', d: 'Informe o preço de compra e veja os preços com 2, 3 e 4 vezes o custo.', cena: 'minidre', m: ['campo:Preço de Compra da Bebida (R$)'] },
  ], ['O mini-DRE usa percentuais médios fixos (funcionário 10%, pró-labore 7%, aluguel 3%…), e não o seu DNA. Use para estimar; para definir preço, use a tela Preço de Venda.', 'Nada aqui fica salvo.']),
  G('diagnostico', 'analise', '/diagnostico', 'Responder o diagnóstico', 'Dez perguntas sobre a saúde financeira.', [
    { t: 'Responda com suas palavras', d: 'O sistema lê a resposta e mostra o diagnóstico e a ação recomendada.', cena: 'diag', m: ['coluna:Resposta', 'coluna:Diagnóstico', 'coluna:Ação Recomendada'] },
    { t: 'Veja o resultado geral', d: 'Até 2 alertas: saudável. De 3 a 5: atenção. Acima disso: risco alto.', cena: 'diag', m: ['texto:Interpretação geral'] },
  ], ['Nas perguntas de CMV e marketing, responda com o número (ex.: 53).']),

  // ─── GESTÃO FINANCEIRA ───
  G('conta-nova', 'gestao', '/contas-pagar', 'Lançar uma conta a pagar', 'Boletos e contas de fornecedores, com vencimento.', [
    { t: 'Clique em Nova conta', d: 'Os cartões do topo mostram o que falta pagar, o que venceu e o que vence nos próximos 7 dias.', cena: 'contas', m: ['botao:Nova conta', 'texto:Vencidas (não pagas)'] },
    { t: 'Preencha fornecedor, valor e vencimento', d: 'São os campos obrigatórios. A categoria organiza os gráficos.', cena: 'conta-nova', m: ['campo:Fornecedor *', 'campo:Valor (R$) *', 'campo:Vencimento *', 'campo:Categoria'] },
    { t: 'Cole o código de barras', d: 'Na hora de pagar, um clique copia a linha digitável.', cena: 'conta-nova', m: ['campo:Código de barras / linha digitável'] },
    { t: 'Conta que se repete', d: 'Informe por quantos meses repetir e o sistema cria todas de uma vez.', cena: 'conta-nova', m: ['campo:Repetir todo mês (quantidade de meses)'] },
  ]),
  G('conta-pagar', 'gestao', '/contas-pagar', 'Pagar, editar e duplicar contas', 'O dia a dia da lista de contas.', [
    { t: 'Marque como paga', d: 'O botão de visto registra o pagamento com a data de hoje. Clicou errado, use Desfazer pagamento.', cena: 'contas', m: ['botao:Marcar como paga', 'botao:Desfazer pagamento'] },
    { t: 'Copie o código, edite ou duplique', d: 'Duplicar abre a mesma conta com vencimento um mês à frente.', cena: 'contas', m: ['botao:Copiar código de barras', 'botao:Editar', 'botao:Duplicar'] },
    { t: 'Filtre a lista', d: 'Por fornecedor, situação ou categoria. As setas do topo trocam o mês.', cena: 'contas', m: ['campo:Buscar fornecedor…', 'css:main [role=combobox]'] },
  ]),
  G('avisos-whatsapp', 'gestao', '/contas-pagar', 'Receber avisos de vencimento', 'Lembrete no WhatsApp, todo dia às 8h.', [
    { t: 'Informe o número', d: 'Com DDD. É quem vai receber os lembretes.', cena: 'contas', m: ['campo:Número para receber os avisos'] },
    { t: 'Escolha quando avisar', d: 'Dias de antecedência, no dia e depois de vencida. Cada conta recebe no máximo um aviso de cada tipo.', cena: 'contas', m: ['campo:Enviar avisos', 'campo:Avisar também no dia do vencimento', 'campo:Avisar contas vencidas não pagas'] },
    { t: 'Salve e teste', d: 'Enviar teste manda uma mensagem na hora. Os últimos envios aparecem logo abaixo.', cena: 'contas', m: ['botao:Enviar teste', 'texto:Últimos envios'] },
  ]),
  G('conectar-whatsapp', 'gestao', '/contas-pagar', 'Conectar o WhatsApp do restaurante', 'Os avisos saem do seu próprio número.', [
    { t: 'Clique em Conectar WhatsApp', d: 'Sem conexão, os avisos saem pelo número da Mafra Ads.', cena: 'contas-sem-wa', m: ['botao:Conectar'] },
    { t: 'Leia o QR Code', d: 'No celular: Mais opções (ou Configurações) → Aparelhos conectados → Conectar um aparelho. O código se renova sozinho.', cena: 'contas-qr', m: ['css:[role=dialog]'], cheia: true },
  ], ['Não use o mesmo número para enviar e receber: a mensagem cai na conversa “Você” e o celular não toca.']),
  G('controle-ver', 'gestao', '/controle-vendas', 'Acompanhar o mês no Controle de Vendas', 'Entradas, saídas e lucro do mês.', [
    { t: 'Escolha o mês', d: 'As setas trocam o mês de toda a tela.', cena: 'controle', m: ['texto:Novembro/2026'] },
    { t: 'Leia os cartões', d: 'Vendas, saídas, lucro e margem, com a variação sobre o mês anterior.', cena: 'controle', m: ['texto:Vendas do mês', 'texto:Saídas do mês', 'texto:Lucro do mês', 'texto:Margem sobre vendas'] },
    { t: 'Veja os gráficos', d: 'O ano inteiro de um lado; do outro, custos × vendas do mês, com o percentual no centro.', cena: 'controle', m: ['card:2026: entradas × saídas', 'card:Custos × Vendas'] },
    { t: 'Compare por categoria', d: 'Quanto cada categoria pesa nas vendas e se subiu ou desceu. No fim, o lucro ou prejuízo.', cena: 'controle', m: ['card:Comparativo mensal'] },
  ]),
  G('controle-lancar', 'gestao', '/controle-vendas', 'Lançar entrada ou saída', 'Registrar vendas e gastos.', [
    { t: 'Nova entrada ou Nova saída', d: 'Entrada para o que entrou; saída para o que foi gasto.', cena: 'controle', m: ['botao:Nova entrada', 'botao:Nova saída'] },
    { t: 'Preencha e salve', d: 'Data, valor, categoria e descrição. O sistema sugere descrições que você já usou.', cena: 'controle-novo', m: ['campo:Data *', 'campo:Valor (R$) *', 'campo:Categoria', 'campo:Descrição'] },
    { t: 'Editar, duplicar ou excluir', d: 'Nos botões da linha. Duplicar repete o lançamento no mês seguinte.', cena: 'controle', m: ['botao:Editar', 'botao:Duplicar', 'botao:Excluir'] },
  ]),
  G('controle-selos', 'gestao', '/controle-vendas', 'Lançamentos automáticos (Saipos, Cardápio Web e Contas a Pagar)', 'O que significa cada selo e o que dá para mudar.', [
    { t: 'Selo Saipos ou Cardápio Web', d: 'Veio do sistema de vendas. Uma entrada por dia; nas saídas dá para trocar só a categoria, no lápis. O resto se corrige no sistema de origem.', cena: 'controle', m: ['texto:Saipos#2', 'botao:Trocar categoria'] },
    { t: 'Selo Contas a Pagar', d: 'É a conta lançada no Contas a Pagar, na data do vencimento. Para mudar, edite a conta.', cena: 'controle', m: ['botao:editar no Contas a Pagar'] },
    { t: 'Última atualização', d: 'A faixa do topo mostra quando as vendas foram buscadas e avisa se algo falhou.', cena: 'controle', m: ['texto:Vendas importadas automaticamente da'] },
  ], ['Esses recursos só aparecem nas contas em que foram ativados pela Mafra Ads.', 'O mesmo gasto na Saipos e no Contas a Pagar conta uma vez só: vale a conta, quando valor e data são próximos.', 'O Cardápio Web só informa vendas e a taxa do entregador. Os demais gastos continuam sendo lançados no Contas a Pagar ou em Nova saída.']),

  // ─── ADMIN ───
  G('contas-escolher', 'admin', '/contas', 'Escolher a conta do cliente', 'A primeira tela de quem é da Mafra Ads.', [
    { t: 'Clique na conta', d: 'Depois de entrar, aparecem todos os clientes. Digite parte do nome para achar mais rápido e clique no cartão.', cena: 'contas-clientes', m: ['css:main input[aria-label="Buscar cliente"]', 'botao:Entrar em Cantina Modelo'] },
    { t: 'Confira a faixa amarela', d: 'Ela mostra o nome da conta aberta. Tudo o que você mudar fica salvo nessa conta.', cena: 'ver-cliente', m: ['css:[data-conta-aberta]'], cheia: true },
    { t: 'Troque de conta', d: 'Clique em Trocar de conta para voltar à lista. Recarregar a página mantém a conta; uma aba nova pede para escolher de novo.', cena: 'ver-cliente', m: ['css:[data-conta-aberta] button'], cheia: true },
  ], ['Dá para trabalhar em dois clientes ao mesmo tempo, um em cada aba.']),
  G('minha-senha', 'admin', '/contas', 'Trocar a sua senha', 'Faça isso no primeiro acesso.', [
    { t: 'Abra Minha senha', d: 'O botão fica na tela de contas.', cena: 'contas-clientes', m: ['botao:Minha senha'] },
    { t: 'Digite a senha nova duas vezes', d: 'Mínimo de 8 caracteres. Vale a partir do próximo acesso.', cena: 'minha-senha', m: ['campo:Nova senha', 'campo:Repita a nova senha', 'botao:Salvar senha'] },
  ]),
  G('equipe-cadastrar', 'admin', '/equipe', 'Cadastrar um funcionário', 'Dar acesso de administrador a alguém da equipe.', [
    { t: 'Clique em Novo funcionário', d: 'A tela Equipe só aparece para o administrador principal.', cena: 'equipe', m: ['topo:Equipe', 'botao:Novo funcionário'] },
    { t: 'Preencha nome, e-mail e senha', d: 'A senha já vem sugerida; Gerar cria outra. O acesso é de administrador: vê e edita as contas de todos os clientes.', cena: 'equipe-novo', m: ['campo:Nome', 'campo:E-mail', 'campo:Senha', 'botao:Cadastrar'] },
    { t: 'Copie o acesso e envie', d: 'A senha não aparece de novo. Se perder, defina outra.', cena: 'equipe-acesso', m: ['botao:Copiar acesso'] },
  ]),
  G('equipe-gerir', 'admin', '/equipe', 'Trocar senha, desativar ou excluir um funcionário', 'Os botões de cada pessoa.', [
    { t: 'Nome e senha', d: 'O lápis corrige o nome. A chave define uma senha nova.', cena: 'equipe', m: ['botao:Editar nome', 'botao:Definir nova senha'] },
    { t: 'Desativar ou excluir', d: 'Desativar corta o acesso na hora e dá para voltar atrás. Excluir apaga o acesso de vez. Os dados dos clientes não mudam.', cena: 'equipe', m: ['botao:Desativar acesso', 'botao:Excluir funcionário'] },
  ]),
  G('admin-aprovar', 'admin', '/admin', 'Aprovar um cadastro', 'Liberar o acesso de quem se cadastrou sozinho.', [
    { t: 'Abra o painel Admin', d: 'O botão Admin fica no topo. Pendentes aparecem primeiro na lista.', cena: 'admin', m: ['topo:Admin', 'css:main .grid p'] },
    { t: 'Clique em Aprovar', d: 'O cliente já pode entrar com a senha que escolheu.', cena: 'admin', m: ['botao:Aprovar'] },
  ]),
  G('admin-criar', 'admin', '/admin', 'Criar um cliente', 'Criar a conta e entregar o acesso pronto.', [
    { t: 'Clique em Novo Cliente', d: 'Informe o restaurante, o e-mail e uma senha inicial de pelo menos 6 caracteres.', cena: 'admin-novo', m: ['botao:Novo Cliente', 'campo:Nome do restaurante', 'campo:Email', 'campo:Senha inicial'] },
    { t: 'Crie e confira a situação', d: 'Se o cliente aparecer como Pendente na lista, clique em Aprovar.', cena: 'admin-novo', m: ['botao:Criar Cliente'] },
  ]),
  G('admin-ver', 'admin', '/admin', 'Entrar na conta pelo painel Admin', 'O mesmo que escolher a conta em Contas.', [
    { t: 'Clique no olho', d: 'Você passa a ver e editar os dados dele. Tudo o que mudar fica salvo na conta do cliente.', cena: 'admin', m: ['botao:Entrar na conta deste cliente'] },
    { t: 'Saia da conta', d: 'Na faixa amarela, clique em Trocar de conta.', cena: 'ver-cliente', m: ['css:[data-conta-aberta] button'], cheia: true },
  ]),
  G('admin-gerir', 'admin', '/admin', 'Renomear, desativar e copiar dados', 'Os outros botões de cada cliente.', [
    { t: 'Editar nome e desativar', d: 'O lápis troca o nome do restaurante. A chave desativa ou reativa o acesso, sem apagar nada.', cena: 'admin', m: ['botao:Editar nome', 'botao:Desativar'] },
    { t: 'Copiar os dados do Admin', d: 'Copia tudo da Conta modelo para o cliente. Útil para começar com um modelo pronto. Só o administrador principal vê este botão.', cena: 'admin', m: ['botao:Copiar meus dados (Admin) para este cliente'] },
    { t: 'Atenção à confirmação', d: 'A cópia substitui todos os dados atuais do cliente e não tem volta.', cena: 'admin-copiar', m: ['botao:Sim, substituir dados do cliente'] },
  ]),
];

const P = (t: string, alvo: string, d: string, guia?: string): Ponto => ({ t, d, alvo, guia });
export const GRUPOS_ATLAS = ['Visão geral', 'Base financeira', 'Cadastros', 'Preços e lucro', 'Vendas e ofertas', 'Análises', 'Gestão financeira', 'Acesso e administração'];

/** O mapa do sistema: cada tela, o que ela recebe das outras e o que tem nela. */
export const ATLAS: TelaAtlas[] = [
  { id: 'dashboard', rota: '/', grupo: 'Visão geral', t: 'Dashboard', d: 'Resumo do negócio: faturamento, custo fixo, DNA e custo dos produtos.', cena: 'dashboard', recebe: ['financeiro', 'ficha-produto'], pts: [P('Menu', 'css:[data-sidebar=content]', 'Todas as telas do sistema.', 'conhecer'), P('Indicadores', 'card:Faturamento Médio', 'Médias do negócio.', 'dashboard'), P('Saúde do custo fixo', 'card:Custo Fixo & Composição de Margem', 'Alerta quando passa de 33%.', 'dashboard'), P('Composição do DNA', 'card:DNA da Empresa#2', 'Do que o DNA é feito.', 'dna'), P('CMV por produto', 'card:CMV por Produto', 'Custo de cada produto.', 'ficha-produto')] },
  { id: 'financeiro', rota: '/financeiro', grupo: 'Base financeira', t: 'Financeiro', d: 'Despesas, custos invisíveis, faturamento, impostos e o DNA. É a base de todos os preços.', cena: 'fin-despesas', pts: [P('Despesas Fixas', 'botao:Despesas Fixas', 'O que se paga todo mês.', 'despesas-fixas'), P('Custos Invisíveis', 'botao:Custos Invisíveis', 'Encargos, depreciação e outros.', 'custos-invisiveis'), P('Faturamento', 'botao:Faturamento', 'Vendas de cada mês.', 'faturamento'), P('Impostos', 'botao:Impostos', 'Regime e alíquota.', 'impostos'), P('DNA da Empresa', 'botao:DNA da Empresa', 'Taxas e o resultado.', 'dna'), P('Adicionar', 'botao:Adicionar', 'Nova despesa fixa.', 'despesas-fixas'), P('Resumo Mensal', 'card:Resumo Mensal', 'Custo fixo de cada mês.', 'despesas-fixas')] },
  { id: 'insumos', rota: '/insumos', grupo: 'Cadastros', t: 'Insumos', d: 'Ingredientes e embalagens, com preço, perda e custo por unidade.', cena: 'insumos', pts: [P('Novo Insumo', 'botao:Novo Insumo', 'Cadastrar.', 'insumo-novo'), P('Busca', 'campo:Buscar insumo...', 'Achar pelo nome.', 'insumo-editar'), P('Perda (%)', 'coluna:Perda (%)', 'O que se perde no preparo.', 'insumo-novo'), P('Custo por unidade', 'coluna:Preço por Unidade de Medida', 'Vai para as fichas.', 'insumo-novo')] },
  { id: 'itens-cardapio', rota: '/itens-cardapio', grupo: 'Cadastros', t: 'Itens do Cardápio', d: 'Os nomes dos produtos vendidos.', cena: 'itens', pts: [P('Adicionar Item', 'botao:Adicionar Item', 'Novo produto.', 'itens-cardapio'), P('Busca', 'campo:Pesquisar produto...', 'Achar pelo nome.', 'itens-cardapio')] },
  { id: 'itens-manipulados', rota: '/itens-manipulados', grupo: 'Cadastros', t: 'Itens Manipulados', d: 'Os nomes dos preparos da casa.', cena: 'manipulados', pts: [P('Adicionar Receita', 'botao:Adicionar Receita', 'Novo preparo.', 'itens-manipulados')] },
  { id: 'ficha-manipulacao', rota: '/ficha-manipulacao', grupo: 'Cadastros', t: 'Ficha Técnica Manipulação', d: 'A composição e o custo dos preparos.', cena: 'fm', recebe: ['insumos', 'itens-manipulados'], pts: [P('Nova Ficha', 'botao:Nova Ficha', 'Montar um preparo.', 'ficha-manipulacao'), P('Ficha pronta', 'css:main .rounded-lg:has(table)', 'Custo total e por unidade.', 'ficha-manipulacao')] },
  { id: 'ficha-produto', rota: '/ficha-produto', grupo: 'Cadastros', t: 'Ficha Técnica Produto', d: 'O que vai em cada produto e o custo dele (CMV).', cena: 'fp', recebe: ['insumos', 'itens-cardapio', 'ficha-manipulacao'], pts: [P('Nova Ficha', 'botao:Nova Ficha', 'Montar um produto.', 'ficha-produto'), P('Duplicar', 'botao:Duplicar ficha', 'Copiar para outro item.', 'ficha-duplicar'), P('Editar', 'css:main button:has(svg.lucide-pencil)', 'Mudar ingredientes.', 'ficha-quantidade')] },
  { id: 'pv', rota: '/precificacao', grupo: 'Preços e lucro', t: 'Preço de Venda (PV)', d: 'O preço sugerido no cardápio, no iFood e no cardápio fantasma.', cena: 'pv', recebe: ['financeiro', 'ficha-produto'], pts: [P('Adicionar Linha', 'botao:Adicionar Linha', 'Novo produto.', 'pv'), P('Ordenar', 'botao:Produto', 'A a Z.', 'ordenar'), P('Lucro estimado', 'coluna:Lucro Est. (%)', 'A margem desejada.', 'pv'), P('PV', 'coluna:PV (R$)', 'O preço sugerido.', 'pv'), P('PV iFood', 'coluna:PV iFood (R$)', 'Com taxa e cupom.', 'pv-ifood'), P('Fantasma', 'coluna:PV Fant. (R$)', 'Segundo cardápio.', 'pv-fantasma')] },
  { id: 'lucro', rota: '/lucro-atual', grupo: 'Preços e lucro', t: 'Lucro Atual', d: 'O lucro de cada produto com o preço de hoje.', cena: 'lucro', recebe: ['financeiro', 'ficha-produto'], pts: [P('Adicionar Linha', 'botao:Adicionar Linha', 'Novo produto.', 'lucro-atual'), P('Preço atual', 'coluna:Valor de Venda Atual (R$)', 'O do cardápio.', 'lucro-atual'), P('Taxa iFood', 'coluna:Taxa iFood (%)', 'Comissão.', 'lucro-ifood'), P('Valor no iFood', 'coluna:Valor de Venda iFood (R$)', 'Com a taxa repassada.', 'lucro-ifood'), P('Lucro', 'coluna:Lucro Atual (R$)', 'Por unidade.', 'lucro-atual')] },
  { id: 'comparativo', rota: '/comparativo-precos', grupo: 'Preços e lucro', t: 'PV × Preço Atual', d: 'O preço sugerido contra o praticado.', cena: 'comp', recebe: ['pv', 'lucro'], pts: [P('Resumo', 'card:Abaixo do sugerido', 'Quem está barato demais.', 'comparativo'), P('Gráfico', 'card:Preço atual × preço sugerido', 'Lado a lado.', 'comparativo'), P('Situação', 'coluna:Situação', 'Abaixo, no preço ou acima.', 'comparativo')] },
  { id: 'marketplace', rota: '/calculadora-marketplace', grupo: 'Preços e lucro', t: 'Calculadora Marketplaces', d: 'Preço no iFood, Keeta e 99Food a partir do balcão.', cena: 'marketplace', pts: [P('Plataforma', 'botao:iFood', 'Taxas de cada uma.', 'marketplace'), P('Balcão', 'campo:Preço do balcão/salão', 'Valor a preservar.', 'marketplace'), P('Resultado', 'css:[data-resultado-marketplace]', 'Preço e deduções.', 'marketplace'), P('Entrega grátis', 'campo:Ticket médio dos produtos por pedido', 'Rateio do frete.', 'marketplace'), P('Comparar', 'botao:Comparar', 'As três lado a lado.', 'marketplace')] },
  { id: 'combos', rota: '/combos', grupo: 'Preços e lucro', t: 'Combos', d: 'Preço de conjuntos de produtos.', cena: 'combos', recebe: ['ficha-produto', 'pv', 'lucro', 'financeiro'], pts: [P('Novo Combo', 'botao:Novo Combo', 'Criar.', 'combos'), P('Produtos', 'botao:Adicionar Produto', 'Montar.', 'combos'), P('Avulsos', 'texto:Avulsos no Preço Atual:', 'Quanto custariam separados.', 'combos'), P('De / por', 'campo:Desconto do combo (%)', 'Preço promocional do combo.', 'combos')] },
  { id: 'vendas', rota: '/vendas', grupo: 'Vendas e ofertas', t: 'Vendas do Dia', d: 'Lançamento de vendas, com custo e lucro.', cena: 'vendas', recebe: ['ficha-produto', 'pv'], pts: [P('Lançar', 'botao:Lançar', 'Registrar a venda.', 'vendas-lancar'), P('Resumo Diário', 'botao:Resumo Diário', 'O dia.', 'vendas-resumos'), P('Resumo Mensal', 'botao:Resumo Mensal', 'O mês e o ranking.', 'vendas-resumos')] },
  { id: 'ofertas', rota: '/ofertas', grupo: 'Vendas e ofertas', t: 'Página de Ofertas', d: 'Quadrantes, calculadora, sugestões e histórico.', cena: 'of-quadrantes', recebe: ['vendas', 'pv'], pts: [P('Quadrantes', 'botao:Quadrantes', 'Classificar produtos.', 'ofertas-quadrantes'), P('Calculadora', 'botao:Calculadora', 'Quatro tipos de oferta.', 'ofertas-calcular'), P('Sugestões', 'botao:Sugestões', 'Ofertas prontas.', 'ofertas-historico'), P('Histórico', 'botao:Histórico', 'Ofertas salvas.', 'ofertas-historico')] },
  { id: 'fechamento', rota: '/fechamento', grupo: 'Vendas e ofertas', t: 'Fechamento', d: 'O caixa de cada dia.', cena: 'fechamento', pts: [P('Novo Dia', 'botao:Novo Dia', 'Fechar o dia.', 'fechamento'), P('Saldo', 'coluna:Saldo', 'O que sobrou.', 'fechamento'), P('Consolidado', 'card:Consolidado Mensal', 'Total do mês.', 'fechamento')] },
  { id: 'dre', rota: '/dre', grupo: 'Análises', t: 'DRE Anual', d: 'Resultado do ano, mês a mês, com leitura automática.', cena: 'dre', recebe: ['vendas', 'financeiro'], pts: [P('Importar de Vendas', 'botao:Importar de Vendas', 'Puxa o mês.', 'dre-preencher'), P('Faturamento', 'linha:Faturamento Bruto', 'Digite aqui.', 'dre-preencher'), P('Leitura', 'card:Leitura da Situação Atual', 'Compara com as faixas.', 'dre-ler')] },
  { id: 'metas', rota: '/painel-metas', grupo: 'Análises', t: 'Painel de Metas', d: 'Indicadores contra as metas.', cena: 'metas', recebe: ['dre', 'financeiro'], pts: [P('Indicadores', 'card:CMV % do Faturamento', 'Valor e situação.', 'painel-metas'), P('Por mês', 'card:Detalhamento Mensal', 'Evolução.', 'painel-metas')] },
  { id: 'minidre', rota: '/mini-dre', grupo: 'Análises', t: 'Mini-DRE Produto', d: 'Simulação completa de um produto.', cena: 'minidre', recebe: ['ficha-produto'], pts: [P('Configuração', 'campo:Produto', 'Produto, preço e quantidade.', 'mini-dre'), P('Resultado', 'card:Análise de Rentabilidade', 'Até o lucro.', 'mini-dre')] },
  { id: 'diagnostico', rota: '/diagnostico', grupo: 'Análises', t: 'Diagnóstico', d: 'Dez perguntas sobre a saúde financeira.', cena: 'diag', pts: [P('Resposta', 'coluna:Resposta', 'Escreva aqui.', 'diagnostico'), P('Resultado', 'texto:Interpretação geral', 'Nota geral.', 'diagnostico')] },
  { id: 'contas', rota: '/contas-pagar', grupo: 'Gestão financeira', t: 'Contas a Pagar', d: 'Boletos, vencimentos e avisos por WhatsApp.', cena: 'contas', pts: [P('Nova conta', 'botao:Nova conta', 'Lançar boleto.', 'conta-nova'), P('Marcar como paga', 'botao:Marcar como paga', 'Dar baixa.', 'conta-pagar'), P('Aviso por WhatsApp', 'card:Aviso por WhatsApp', 'Lembretes.', 'avisos-whatsapp'), P('WhatsApp do restaurante', 'texto:WhatsApp do restaurante', 'Conexão.', 'conectar-whatsapp')] },
  { id: 'controle', rota: '/controle-vendas', grupo: 'Gestão financeira', t: 'Controle de Vendas', d: 'Entradas e saídas do mês, com lucro ou prejuízo.', cena: 'controle', recebe: ['contas'], pts: [P('Nova entrada', 'botao:Nova entrada', 'Registrar venda.', 'controle-lancar'), P('Nova saída', 'botao:Nova saída', 'Registrar gasto.', 'controle-lancar'), P('Custos × Vendas', 'card:Custos × Vendas', 'O mês em um gráfico.', 'controle-ver'), P('Comparativo', 'card:Comparativo mensal', 'Por categoria.', 'controle-ver'), P('Automáticos', 'texto:Vendas importadas automaticamente da', 'Saipos e contas.', 'controle-selos')] },
  { id: 'login', rota: '/login', grupo: 'Acesso e administração', t: 'Entrada', d: 'Login e cadastro.', cena: 'login', pts: [P('Entrar', 'css:form button[type=submit]', 'Acessar.', 'entrar'), P('Cadastrar', 'botao:Cadastrar', 'Conta nova.', 'criar-conta')] },
  { id: 'contas-clientes', rota: '/contas', grupo: 'Acesso e administração', t: 'Contas dos clientes', d: 'Escolha de qual cliente abrir.', cena: 'contas-clientes', admin: true, pts: [P('Buscar', 'css:main input[aria-label="Buscar cliente"]', 'Achar pelo nome.', 'contas-escolher'), P('Cliente', 'botao:Entrar em Cantina Modelo', 'Abrir a conta.', 'contas-escolher'), P('Minha senha', 'botao:Minha senha', 'Trocar a sua senha.', 'minha-senha'), P('Conta modelo', 'botao:Abrir conta modelo', 'Só do administrador principal.')] },
  { id: 'equipe', rota: '/equipe', grupo: 'Acesso e administração', t: 'Equipe', d: 'Funcionários com acesso de administrador.', cena: 'equipe', admin: true, pts: [P('Novo funcionário', 'botao:Novo funcionário', 'Dar acesso.', 'equipe-cadastrar'), P('Nova senha', 'botao:Definir nova senha', 'Trocar a senha.', 'equipe-gerir'), P('Desativar', 'botao:Desativar acesso', 'Cortar o acesso.', 'equipe-gerir'), P('Excluir', 'botao:Excluir funcionário', 'Apagar o acesso.', 'equipe-gerir')] },
  { id: 'admin', rota: '/admin', grupo: 'Acesso e administração', t: 'Painel Admin', d: 'Contas dos clientes.', cena: 'admin', admin: true, pts: [P('Novo Cliente', 'botao:Novo Cliente', 'Criar conta.', 'admin-criar'), P('Aprovar', 'botao:Aprovar', 'Liberar acesso.', 'admin-aprovar'), P('Entrar na conta', 'botao:Entrar na conta deste cliente', 'Abrir os dados dele.', 'admin-ver'), P('Copiar dados', 'botao:Copiar meus dados (Admin) para este cliente', 'Modelo pronto.', 'admin-gerir')] },
];

/** Rotas que existem no App.tsx e não entram no Atlas, com o motivo. */
export const ROTAS_FORA: Record<string, string> = { '/fichas-tecnicas': 'tela antiga, fora do menu', '/ajuda/*': 'a própria Central de Ajuda', '*': 'página não encontrada' };

export const AUTOMACOES: [string, string][] = [
  ['Salvar', 'Cada alteração vai para a nuvem cerca de 1,5 segundo depois.'],
  ['Juntar alterações', 'Se duas pessoas editam a mesma conta, o sistema junta o que cada uma mudou e avisa.'],
  ['Recalcular', 'Mudou o preço de um insumo, as fichas, os preços sugeridos e os lucros se atualizam.'],
  ['Avisar vencimentos', 'A partir das 8h, uma mensagem por dia no WhatsApp com as contas perto de vencer, do dia e vencidas.'],
  ['Espelhar contas', 'Onde foi ativado, cada conta a pagar vira saída no Controle de Vendas na hora.'],
  ['Buscar vendas (Cardápio Web)', 'Onde foi ativado, de 30 em 30 minutos (6h à meia-noite), com revisão diária dos últimos 7 dias. Traz também a taxa dos entregadores.'],
  ['Buscar vendas (Saipos)', 'Onde foi ativado, de 2 em 2 horas (6h às 23h), com revisão diária dos últimos 8 dias.'],
  ['Atualizar esta ajuda', 'A cada publicação do sistema, as imagens são refeitas e o que mudou aparece em Novidades.'],
];

export const DICIONARIO: [string, string][] = [
  ['CMV', 'Custo da Mercadoria Vendida: quanto custam os ingredientes e a embalagem de um produto. No DRE, inclui também salários da produção e pró-labore.'],
  ['Composição de Margem', 'A parte do custo fixo que passa de 33% e consome o seu lucro.'],
  ['Cardápio fantasma', 'Uma segunda marca ou cardápio, com preços próprios, feito na mesma cozinha.'],
  ['Cupom', 'Desconto em reais que você oferece no iFood, somado ao preço para não sair do lucro.'],
  ['Custo fixo', 'O que se paga mesmo sem vender: aluguel, energia, salários.'],
  ['Custo invisível', 'Custo real que não chega como boleto: férias, 13º, depreciação.'],
  ['DNA da empresa', 'Percentual do preço que cobre custo fixo, cartão, impostos, voucher e franquia, antes do lucro.'],
  ['DRE', 'Demonstrativo de Resultado: do faturamento até o lucro.'],
  ['EBITDA', 'O caixa gerado pela operação. No sistema: receita líquida menos CMV e despesas operacionais.'],
  ['Ficha técnica', 'A receita do produto, com a quantidade e o custo de cada ingrediente.'],
  ['Insumo', 'Tudo o que você compra para produzir: ingrediente ou embalagem.'],
  ['Item manipulado', 'Preparo feito na casa e usado em vários produtos, como molho ou massa.'],
  ['Markup', 'Quantas vezes o preço é maior que o custo.'],
  ['Perda', 'A parte do insumo que não vira produto: casca, osso, apara.'],
  ['Preço atual', 'O preço que você cobra hoje, informado no Lucro Atual.'],
  ['Produto coringa', 'Vende bem e dá bom lucro: a base das melhores ofertas.'],
  ['PV', 'Preço de Venda sugerido: CMV ÷ (1 − DNA − lucro).'],
  ['RBT12', 'Receita bruta dos últimos 12 meses, usada para achar a faixa do Simples Nacional.'],
  ['Voucher', 'Taxa de vale-refeição e vale-alimentação.'],
];

export const PROBLEMAS: { q: string; r: string; guia?: string; admin?: boolean }[] = [
  { q: 'O preço sugerido está alto demais', r: 'Quase sempre é o DNA. Confira se o faturamento está certo, se as despesas não estão repetidas (em Despesas Fixas e em Custos Invisíveis) e se algum insumo está com a unidade errada.', guia: 'dna' },
  { q: 'O DNA está baixo demais', r: 'Verifique se todo mês com faturamento também tem despesas. Um mês sem despesas entra como quase 0% e puxa a média para baixo.', guia: 'despesas-fixas' },
  { q: 'Aparece “Inválido” no preço', r: 'DNA + lucro chegou a 100% ou mais. Reduza o lucro desejado ou reveja os custos.', guia: 'pv' },
  { q: 'O produto não aparece na lista', r: 'Ele precisa de ficha técnica com custo maior que zero. Se já foi lançado em outra linha, também some, para não repetir.', guia: 'ficha-produto' },
  { q: 'O custo do produto está errado', r: 'Abra a ficha e confira as quantidades; depois veja no cadastro do insumo se a quantidade comprada e o preço são da embalagem inteira.', guia: 'ficha-quantidade' },
  { q: 'A coluna Qtd das ofertas está zerada', r: 'Ela soma o que está em Vendas do Dia no período escolhido. Lance as vendas ou mude o período.', guia: 'vendas-lancar' },
  { q: 'A venda saiu com valor zero', r: 'O produto não tem preço salvo. Abra Preço de Venda, ajuste o lucro dele e lance a venda de novo.', guia: 'vendas-lancar' },
  { q: 'Não chegou o aviso do WhatsApp', r: 'Confira se “Enviar avisos” está ligado, o número com DDD e os Últimos envios. Use Enviar teste. Se o WhatsApp do restaurante desconectou, leia o QR Code de novo.', guia: 'avisos-whatsapp' },
  { q: 'Não consigo entrar', r: 'Confira o endereço (precificacao.mafraads.com.br), o e-mail e a senha. Cadastro novo precisa de aprovação. Esqueceu a senha? Peça uma nova ao administrador.', guia: 'entrar' },
  { q: 'O que mudei em outro aparelho não apareceu', r: 'Espere até um minuto com a aba aberta ou recarregue a página.', guia: 'salvamento' },
  { q: 'A tela mostrou um erro', r: 'Seus dados continuam salvos. Clique em Recarregar ou vá para outra tela pelo menu. Se repetir, envie um print para a Mafra Ads.', guia: 'salvamento' },
  { q: 'O painel de metas está vazio', r: 'Os números vêm do DRE. Preencha ao menos o faturamento de um mês.', guia: 'dre-preencher' },
  { q: 'O cliente não vê o que eu lancei', r: 'Peça para recarregar a página. Confira também se você estava na conta dele (faixa amarela no topo) e não em outra.', guia: 'contas-escolher', admin: true },
];
