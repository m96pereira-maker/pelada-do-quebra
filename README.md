# Pelada do Quebra - Controle

Aplicação desktop nativa para gerenciamento de peladas entre amigos, desenvolvida com **Electron**.

## 📋 Funcionalidades

- **Dashboard**: Visão geral com estatísticas rápidas
- **Jogadores**: Cadastro completo (nome, apelido, posição)
- **Partidas**: Criação, escalação times A vs B, gols, cartões, atrasos, convidados
- **Classificação**: Tabela dinâmica com critérios de pontuação configuráveis
- **Premiação**: Destaques automáticos (Campeão, Artilheiro, Melhor por posição)
- **Dados Locais**: Salvamento automático em JSON na pasta do usuário

## 🚀 Passo a Passo para Gerar o .exe

### 1. Pré-requisitos

- **Node.js** (versão 18 ou superior) - [Baixar aqui](https://nodejs.org/)
- **Git** (opcional) - [Baixar aqui](https://git-scm.com/)
- **VS Code** (recomendado) - [Baixar aqui](https://code.visualstudio.com/)

### 2. Abrir o Projeto no VS Code

```bash
cd "C:\Users\perei\Desktop\Projetos\pelada-quebra-controle"
code .
```

Ou abra o VS Code e use `File > Open Folder` para selecionar a pasta do projeto.

### 3. Abrir o Terminal no VS Code

- Pressione `Ctrl + `` ` (crase) ou
- Menu `Terminal > New Terminal`

### 4. Instalar Dependências

```bash
npm install
```

> Isso instalará o Electron e o electron-builder na pasta `node_modules`.

### 5. (Opcional) Converter Ícone SVG para ICO

O arquivo `assets/icon.ico` já está incluído, mas se quiser regenerar a partir do SVG:

**Opção A - PowerShell (requer ImageMagick):**
```bash
# Instalar ImageMagick se não tiver
winget install ImageMagick.ImageMagick

# Executar script de conversão
powershell -ExecutionPolicy Bypass -File assets\convert-icon.ps1
```

**Opção B - Online:**
1. Acesse https://convertio.co/svg-ico/
2. Faça upload do `assets/icon.svg`
3. Selecione tamanhos: 256, 128, 64, 48, 32, 16
4. Baixe e substitua `assets/icon.ico`

### 6. Testar a Aplicação (Modo Desenvolvimento)

```bash
npm start
```

> A janela do app deve abrir. Teste todas as funcionalidades antes de buildar.

### 7. Gerar o Instalador .exe (Produção)

```bash
npm run build
```

> Isso criará o instalador NSIS na pasta `dist/`. O arquivo final será algo como:
> `dist/Pelada do Quebra Setup 1.0.0.exe`

### 8. Gerar Versão Portable (Sem Instalador)

```bash
npm run build:dir
```

> Isso criará a pasta `dist/win-unpacked/` com o `Pelada do Quebra.exe` pronto para usar direto, sem instalação.

## 📁 Estrutura do Projeto

```
pelada-quebra-controle/
├── package.json          # Configurações do projeto e build
├── main.js               # Processo principal do Electron
├── preload.js            # Bridge seguro (IPC)
├── index.html            # Interface principal
├── style.css             # Estilos (tema amarelo/preto)
├── renderer.js           # Lógica do frontend
├── assets/
│   ├── icon.svg          # Ícone vetorial
│   ├── icon.ico          # Ícone para Windows
│   └── license.txt       # Licença para o instalador
└── data/                 # Pasta para recursos extras (vazia)
```

## 💾 Onde os Dados São Salvos

Os dados ficam em um arquivo JSON na pasta de dados do usuário Windows:

```
%APPDATA%\Pelada do Quebra\pelada-data.json
```

Exemplo: `C:\Users\SeuUsuario\AppData\Roaming\Pelada do Quebra\pelada-data.json`

Você pode fazer backup/importar esse arquivo pela tela de **Configurações** no app.

## ⚙️ Configurações de Pontuação (Personalizáveis)

Na aba **Configurações**, você pode alterar:

| Critério | Padrão |
|----------|--------|
| Vitória | 3 pts |
| Empate | 1 pt |
| Derrota | 0 pts |
| Gol marcado | 1 pt |
| Assistência | 1 pt |
| Presença | 1 pt |
| Cartão amarelo | -1 pt |
| Cartão vermelho | -3 pts |
| Atraso | -1 pt |

## 🎨 Paleta de Cores

- **Primária**: `#FFD700` (Amarelo Vibrante)
- **Fundo**: `#121212` (Preto/Grafite)
- **Cards**: `#1E1E1E`
- **Sucesso**: `#4CAF50` (Verde)
- **Perigo**: `#F44336` (Vermelho)
- **Aviso**: `#FF9800` (Laranja)
- **Info**: `#2196F3` (Azul)

## 🔧 Comandos Úteis

| Comando | Descrição |
|---------|-----------|
| `npm start` | Roda em modo desenvolvimento |
| `npm run build` | Gera instalador .exe (NSIS) |
| `npm run build:dir` | Gera versão portable (pasta) |
| `npm run pack` | Empacota sem criar instalador |

## 🐛 Solução de Problemas

### "npm não é reconhecido"
Instale o Node.js e **reinicie o VS Code/Terminal**.

### Erro de permissão no PowerShell
```bash
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

### Ícone não aparece no .exe
Verifique se `assets/icon.ico` existe e tem múltiplas resoluções (256, 128, 64, 48, 32, 16).

### App não abre após instalar
- Verifique se o Windows Defender não bloqueou
- Tente rodar como administrador
- Verifique se há `pelada-data.json` corrompido em `%APPDATA%\Pelada do Quebra\`

### Dados não salvam
- Verifique permissões de escrita na pasta `%APPDATA%`
- Tente rodar o app como administrador uma vez

## 📦 Distribuição

O arquivo gerado em `dist/Pelada do Quebra Setup 1.0.0.exe` pode ser:
- Copiado para pen drive
- Enviado por e-mail/WhatsApp
- Hospedado no Google Drive/OneDrive
- Compartilhado via rede local

**Não precisa instalar Node.js nos computadores dos amigos** - o .exe é totalmente standalone.

## 📄 Licença

MIT License - Uso livre para peladas entre amigos ⚽

---

**Desenvolvido com ❤️ para a Pelada do Quebra**