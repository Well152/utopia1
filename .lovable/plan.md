# Corrigir fotos e melhorar cadastro de bosses

## Objetivo
- Impedir que fotos de perfil desapareçam na página de Invocação, inclusive links externos e imagens importadas.
- Tornar a edição de horários no Admin mais visual, rápida e segura.
- Permitir que administradores cadastrem, editem, ocultem e excluam novos bosses.

## Alterações
1. **Fotos na Invocação**
   - Tornar o carregamento dos perfis reativo, atualizando nomes e fotos sem recarregar a página.
   - Melhorar o componente de foto para tentar o link direto e o proxy com fallback confiável, sem manter uma imagem como quebrada quando a URL mudar.
   - Validar fotos do Imgur, Discord e imagens importadas.

2. **Editor profissional de horários**
   - Substituir o campo de horários separados por vírgula por uma lista de horários individuais.
   - Adicionar controles para incluir/remover horário, ordenar automaticamente e editar em formato 24 horas.
   - Manter seleção por região, busca, ajuste em massa de ±30/60 minutos, ocultar e restaurar.
   - Destacar alterações ainda não salvas e exibir informações do boss de forma mais organizada.

3. **Cadastro de novos bosses**
   - Criar uma tabela protegida para bosses personalizados, com nome, mundo, camada, nível, local, horários padrão e horários por região.
   - Somente administradores poderão criar, editar, ocultar e excluir; jogadores autenticados poderão visualizar.
   - Integrar bosses personalizados ao painel, próximos spawns e editor administrativo junto aos bosses já existentes.
   - Adicionar formulário “Novo boss” no Admin com validação e confirmação antes de excluir.

4. **Validação**
   - Conferir o fluxo no desktop e celular: foto na lista de invocações, criação de boss, edição regional e exibição no painel.
   - Verificar permissões administrativas e erros de compilação.

## Detalhes técnicos
- A lista efetiva de bosses será a união dos bosses originais com os cadastrados no banco, preservando as chaves usadas nas marcações e reações.
- A nova tabela terá permissões explícitas, segurança por usuário e atualização em tempo real.
- Bosses originais continuarão restauráveis; bosses criados pelo Admin poderão ser excluídos.
