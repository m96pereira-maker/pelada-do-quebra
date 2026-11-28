# Pelada do Quebra - Sistema de Gestão de Futebol Amador

Sistema completo para gestão de partidas, jogadores e estatísticas de futebol amador ("pelada"), desenvolvido para rodar 100% no navegador com persistência local via `localStorage` e suporte a backup em nuvem via Google Drive.

---

## 📋 Funcionalidades Principais

### 🏆 **Dashboard**
- Visão geral com estatísticas: total de jogadores, artilheiro, líder da classificação, total de partidas
- Última partida realizada com placar e detalhes
- Top 5 Artilharia e Top 5 Classificação

### 👥 **Gestão de Jogadores**
- Cadastro completo: nome, posição, foto/avatar
- 6 posições: **Goleiro**, **Zagueiro**, **Cabeça de Área**, **Lateral**, **Meia**, **Atacante**
- Busca e filtro por posição
- Edição e exclusão com verificação de histórico

### ⚽ **Partidas Oficiais (Pontuam no Ranking)**
- Criação de partidas com data
- Escalação por time (Time A / Time B) via modal de seleção
- Estatísticas por jogador: gols, gols contra, cartões (azul/vermelho), atraso, convidado
- Convidados avulsos (não pontuam na classificação)
- Cálculo automático de placar com regra de gol contra (soma para o time adversário)
- Súmula completa exportável em PDF

### 🤝 **Solteiro x Casado (Amistosos - Não Pontuam)**
- Partidas separadas do ranking oficial
- Mesma interface de escalação e estatísticas
- Campo "Melhor do Jogo"
- Exportação em PNG

### 📊 **Classificação Geral (Regras Oficiais Pelada do Quebra)**
Critérios de pontuação personalizáveis:
- **Vitória**: 3 pts | **Empate**: 1 pt | **Derrota**: 0 pts
- **Presença**: +1 pt por partida (fixo, não perdido por atraso)
- **Convidado**: +1 pt por convidado trazido
- **Cartão Azul**: -5 pts | **Cartão Vermelho**: -10 pts
- **Atraso**: perde pontos de jogo (vitória/empate) da partida, mantém +1 presença
- Clean sheets: não pontuam (configurável)

**Desempate**: Pontos → Vitórias → Empates → Menos Derrotas → Nº Jogos → Aproveitamento % → Menos Cartões → Convidados

### 🥅 **Artilharia**
- Ranking de goleadores com jogos disputados
- Filtro por posição
- Ordenação: gols ↓ → jogos ↑ → nome

### 🏅 **Premiação (Destaques da Temporada)**
- Campeão Geral
- Artilheiro
- Melhor por posição: Goleiro, Zagueiro, Cabeça de Área, Lateral, Meia, Atacante
- Fair Play (menos cartões)
- Mais Presenças
- Melhor do Solteiro x Casado

### ⚙️ **Configurações**
- Nomes personalizados para Time A e Time B
- **Link da Pasta do Google Drive** (persistido no JSON da temporada)
- Critérios de pontuação totalmente personalizáveis
- Exportar/Importar backup completo (JSON)
- Limpar todos os dados

---

## ☁️ **Integração com Google Drive**

O sistema possui integração completa para facilitar o backup na nuvem:

### Na Tela Inicial (Welcome Screen)
- Botão **"Baixar Arquivo no Google Drive"** com link direto para a pasta compartilhada
- Texto orientativo: *"Baixe o arquivo .json mais recente no Drive e selecione-o abaixo para carregar"*
- Link padrão: `https://drive.google.com/drive/folders/1roWt9Kd9-8DJdcAnd_NJ6K7jKa_9eLPO?usp=drive_link`

### Nas Configurações
- Campo **"Link da Pasta do Google Drive"** - editável e salvo automaticamente
- Valor padrão pré-preenchido com o link oficial da pelada
- Persistido no `localStorage` e no arquivo `.json` da temporada

### Modal Pós-Salvamento
Ao clicar em **Salvar Alterações** (barra lateral) ou **Salvar e Sair**:
1. Arquivo `.json` é baixado para a pasta de downloads
2. Modal de sucesso exibe:
   - Confirmação do salvamento
   - Botão **"Abrir Pasta no Google Drive"** (abre o link configurado em nova aba)
   - Aviso amigável se nenhum link estiver configurado
   - Botão **"Fechar / Concluir"** (ou "Fechar e Sair" no fluxo de saída)

### Sincronização Automática
- **Arquivo JSON novo**: carrega o `driveLink` salvo
- **Arquivo JSON antigo (sem o campo)**: preenche automaticamente com o link padrão
- **Nova temporada**: inicializa com o link padrão
- **Botão do modal pós-salvamento**: sempre usa o link atual das configurações

---

## 💾 **Persistência de Dados**

- **localStorage**: Dados salvos automaticamente a cada alteração
- **Backup JSON**: Exportação completa (jogadores, partidas, SxC, scoring, teamConfig)
- **Importação**: Restauração total com validação e confirmação
- **Versionamento**: `BACKUP_VERSION = '2.0'`

---

## 🎨 **Interface**

- Design moderno com tema escuro (dark mode)
- Responsivo: desktop e mobile (menu hambúrguer)
- Ícones Font Awesome 6
- Cores por posição (Goleiro=azul, Zagueiro=verde, Cabeça de Área=azul, Lateral=amarelo, Meia=laranja, Atacante=vermelho)
- Toasts para feedback de ações
- Modais acessíveis (tecla ESC, overlay click)

---

## 📦 **Exportação**

| Funcionalidade | Formato | Detalhes |
|---|---|---|
| Partidas (Súmula) | PDF | Layout limpo, duas colunas (Time A/Time B), eventos por jogador |
| Classificação | PNG | Tabela completa com cores por posição |
| Artilharia | PNG | Ranking com avatar, posição, jogos e gols |
| Premiação | PNG | Cards de todos os prêmios da temporada |
| Solteiro x Casado | PNG | Tabela comparativa dos times |

---

## 🚀 **Como Executar**

```bash
# Clone o repositório
git clone https://github.com/seu-usuario/pelada-quebra-controle.git
cd pelada-quebra-controle

# Abra index.html no navegador
# Ou use um servidor local:
npx serve .
# ou
python -m http.server 8000
```

> **Nota**: Por usar `localStorage` e `FileReader`, recomenda-se rodar via servidor local (http://localhost) em vez de `file://` para evitar restrições de CORS em algumas funcionalidades.

---

## 📁 **Estrutura do Projeto**

```
pelada-quebra-controle/
├── index.html      # Interface completa (HTML + CSS inline)
├── app.js          # Lógica da aplicação (ES6 modules pattern)
├── style.css       # Estilos adicionais
├── logo-quebra.png # Logo do sistema
└── README.md       # Este arquivo
```

---

## 🔧 **Tecnologias**

- **Vanilla JavaScript (ES6+)** - Sem frameworks, zero dependências de build
- **localStorage API** - Persistência local
- **File API / Blob** - Import/Export de JSON
- **html2canvas + jsPDF** - Exportação PDF/PNG (CDN)
- **Font Awesome 6** - Ícones (CDN)
- **CSS Custom Properties** - Tema e variáveis de design

---

## 📝 **Licença**

Projeto privado para uso da **Pelada do Quebra**. Código-fonte não licenciado para redistribuição.

---

## 👨‍💻 **Desenvolvimento**

Desenvolvido com ❤️ para organizar a pelada semanal com justiça, transparência e diversão.

**Versão**: 2.0  
**Última atualização**: Novembro 2026