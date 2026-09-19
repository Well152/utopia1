# Melhorar e personalizar a tela de login

## Objetivo
- Deixar a entrada mais profissional, seguindo a referência enviada.
- Permitir que o administrador edite os principais elementos dessa tela.
- Manter a sessão salva e mostrar a foto do perfil após entrar.

## Alterações
1. **Novo visual do login**
   - Refinar cabeçalho, formulário, abas, campos, botões e estados de carregamento.
   - Manter boa leitura no celular e no computador.
   - Usar as cores, fontes, logo e imagem configuradas no site.

2. **Personalização no Admin**
   - Adicionar edição do nome do site, frase curta, título e subtítulo do login.
   - Permitir trocar/remover logo e imagem de fundo.
   - Adicionar uma prévia fiel da tela de login antes de salvar.
   - Manter o controle para exibir ou esconder o botão do Google.

3. **Sessão e foto da conta**
   - Manter o login salvo no navegador até a pessoa sair.
   - Atualizar a foto e o nome no topo imediatamente após salvar o perfil.
   - Quando a conta Google fornecer foto, usá-la como foto inicial do perfil.

4. **Entrada social**
   - Manter Google como opção social, pois Discord não é suportado pelo sistema de login atual.
   - Não adicionar um botão de Discord que não funcionaria.

5. **Validação**
   - Conferir a tela de login e a personalização administrativa no desktop e celular.
   - Testar entrada, permanência da sessão e atualização da foto no topo.

## Detalhes técnicos
- Ampliar as configurações já existentes, sem criar um segundo sistema de aparência.
- Reutilizar o cadastro de perfil atual e os controles de acesso administrativos.
- Corrigir o comportamento de cadastro para respeitar confirmação por e-mail quando necessária.
