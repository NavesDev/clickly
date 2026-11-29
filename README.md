# Clickly

Auto clicker moderno e de código aberto para Windows, feito em [AutoHotkey v2](https://github.com/AutoHotkey/AutoHotkey).

> Em desenvolvimento.

## Recursos planejados

### Clique
- Vários cliques por perfil, cada um com botão do mouse (esquerdo, meio, direito ou duplo), velocidade e atalho próprios. Eles rodam ao mesmo tempo, por exemplo atacar com o esquerdo e colocar blocos com o direito no Minecraft.
- Modo do atalho: **liga e desliga** ou **só enquanto segura**.
- Velocidade em cliques por segundo (1 a 50), com intervalo em ms.
- Clique em ponto fixo, variação aleatória do intervalo, segurar o botão e parar depois de N cliques.
- Painel com cliques ativos, total de cliques e tempo.

### Perfis
- **Perfil Geral** pronto de fábrica: funciona em qualquer janela, sem precisar configurar nada.
- Perfis opcionais por jogo, vinculados pelo executável (ex.: `javaw.exe`). O perfil do jogo assume quando a janela dele está em foco e o Geral volta ao sair.
- Cada perfil pode ser ativado ou desativado. Um perfil de jogo desativado faz o jogo usar o Geral.
- Pausa automática ao trocar de janela (Alt+Tab).

### Atalhos
- Interruptor geral **Ativado / Desativado** (padrão `Ctrl+Alt+F6`): quando desativado, nenhum atalho funciona e as teclas ficam livres para o jogo.
- Botão de pânico (`Esc`): para todos os cliques.
- Marcar ponto fixo e aumentar ou diminuir a velocidade pelo teclado.
- Todas as teclas podem ser regravadas, com aviso de conflito com teclas comuns de jogos.

### Ajustes
- Tema claro, escuro ou seguindo o Windows, idioma e sons.
- Limite máximo de cliques por segundo (soma de todos os cliques ativos).
- Modo de envio **Compatibilidade** para jogos que ignoram cliques comuns.
- Iniciar com o Windows, iniciar já desativado e minimizar para a bandeja.

## Requisitos
- Windows 10 ou 11
- [AutoHotkey v2](https://www.autohotkey.com/)

## Aviso
Jogos online com anti-cheat podem banir contas que usam cliques automáticos. Confira as regras do jogo antes de usar.

## Licença
[MIT](LICENSE)
