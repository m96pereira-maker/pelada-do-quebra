const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow = null;

// Caminho do arquivo de dados - PORTÁTIL: na mesma pasta do executável
function getDataFilePath() {
  // Em desenvolvimento: pasta do projeto
  // Em produção (portable): pasta onde está o .exe
  const isDev = !app.isPackaged;
  const basePath = isDev ? __dirname : path.dirname(process.execPath);
  return path.join(basePath, 'pelada-data.json');
}

// Pasta para imagens dos jogadores
function getImagesDir() {
  const isDev = !app.isPackaged;
  const basePath = isDev ? __dirname : path.dirname(process.execPath);
  return path.join(basePath, 'images');
}

// Estrutura padrão dos dados com novas regras de pontuação
const DEFAULT_DATA = {
  players: [],
  matches: [],
  settings: {
    teamName: "Pelada do Quebra",
    points: {
      win: 3,
      draw: 1,
      loss: 0,
      participation: 1,      // Ponto fixo por presença (não perdido por atraso)
      guest: 1,              // Ponto por convidado trazido
      blueCard: -5,          // Cartão Azul
      redCard: -10,          // Cartão Vermelho
      // Amarelo não pontua
    }
  }
};

// Carregar dados do arquivo JSON
function loadData() {
  try {
    const dataFile = getDataFilePath();
    if (fs.existsSync(dataFile)) {
      const rawData = fs.readFileSync(dataFile, 'utf-8');
      const parsed = JSON.parse(rawData);
      // Merge com estrutura padrão para garantir compatibilidade
      return { ...DEFAULT_DATA, ...parsed, settings: { ...DEFAULT_DATA.settings, ...parsed.settings } };
    }
  } catch (error) {
    console.error('Erro ao carregar dados:', error);
  }
  return DEFAULT_DATA;
}

// Salvar dados no arquivo JSON
function saveData(data) {
  try {
    const dataFile = getDataFilePath();
    const dir = path.dirname(dataFile);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(dataFile, JSON.stringify(data, null, 2), 'utf-8');
    return { success: true };
  } catch (error) {
    console.error('Erro ao salvar dados:', error);
    return { success: false, error: error.message };
  }
}

// Criar janela principal
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    title: "Pelada do Quebra - Controle",
    icon: path.join(__dirname, 'assets', 'logo-quebra.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    show: false
  });

  mainWindow.loadFile('index.html');

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.focus();
  });

  // Menu personalizado
  const { Menu } = require('electron');
  const template = [
    {
      label: 'Arquivo',
      submenu: [
        {
          label: 'Exportar Dados',
          click: async () => {
            const result = await dialog.showSaveDialog(mainWindow, {
              title: 'Exportar Dados',
              defaultPath: 'pelada-backup.json',
              filters: [{ name: 'JSON', extensions: ['json'] }]
            });
            if (!result.canceled && result.filePath) {
              const data = loadData();
              fs.writeFileSync(result.filePath, JSON.stringify(data, null, 2));
            }
          }
        },
        {
          label: 'Importar Dados',
          click: async () => {
            const result = await dialog.showOpenDialog(mainWindow, {
              title: 'Importar Dados',
              filters: [{ name: 'JSON', extensions: ['json'] }],
              properties: ['openFile']
            });
            if (!result.canceled && result.filePaths.length > 0) {
              try {
                const rawData = fs.readFileSync(result.filePaths[0], 'utf-8');
                const parsed = JSON.parse(rawData);
                saveData(parsed);
                mainWindow.webContents.send('data-updated');
              } catch (error) {
                dialog.showErrorBox('Erro', 'Arquivo inválido');
              }
            }
          }
        },
        { type: 'separator' },
        { role: 'quit', label: 'Sair' }
      ]
    },
    {
      label: 'Exibir',
      submenu: [
        { role: 'reload', label: 'Recarregar' },
        { role: 'forceReload', label: 'Forçar Recarregamento' },
        { role: 'toggleDevTools', label: 'Ferramentas de Desenvolvedor' },
        { type: 'separator' },
        { role: 'resetZoom', label: 'Zoom Padrão' },
        { role: 'zoomIn', label: 'Aumentar Zoom' },
        { role: 'zoomOut', label: 'Diminuir Zoom' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Tela Cheia' }
      ]
    },
    {
      label: 'Ajuda',
      submenu: [
        {
          label: 'Sobre',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'Sobre Pelada do Quebra',
              message: 'Pelada do Quebra - Controle v2.0.0',
              detail: 'Gerenciador de peladas entre amigos\nDesenvolvido com Electron\nNovas regras: Cartão Azul, Atraso, Convidados'
            });
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);

  return mainWindow;
}

// IPC Handlers
ipcMain.handle('get-data', () => loadData());
ipcMain.handle('save-data', (event, data) => saveData(data));

// Players
ipcMain.handle('add-player', (event, player) => {
  const data = loadData();
  const newPlayer = {
    id: Date.now().toString(),
    ...player,
    createdAt: new Date().toISOString()
  };
  data.players.push(newPlayer);
  saveData(data);
  mainWindow?.webContents.send('data-updated');
  return newPlayer;
});

ipcMain.handle('update-player', (event, player) => {
  const data = loadData();
  const index = data.players.findIndex(p => p.id === player.id);
  if (index !== -1) {
    data.players[index] = { ...data.players[index], ...player, updatedAt: new Date().toISOString() };
    saveData(data);
    mainWindow?.webContents.send('data-updated');
    return data.players[index];
  }
  return null;
});

ipcMain.handle('delete-player', (event, playerId) => {
  const data = loadData();
  data.players = data.players.filter(p => p.id !== playerId);
  // Remover jogador das partidas também
  data.matches.forEach(match => {
    match.teamA = match.teamA.filter(id => id !== playerId);
    match.teamB = match.teamB.filter(id => id !== playerId);
    match.goals = match.goals.filter(g => g.playerId !== playerId);
    match.cards = match.cards.filter(c => c.playerId !== playerId);
    match.lates = match.lates.filter(l => l.playerId !== playerId);
    match.guests = match.guests.filter(g => g.playerId !== playerId);
  });
  saveData(data);
  mainWindow?.webContents.send('data-updated');
  return { success: true };
});

// Matches
ipcMain.handle('add-match', (event, match) => {
  const data = loadData();
  const newMatch = {
    id: Date.now().toString(),
    ...match,
    teamA: match.teamA || [],
    teamB: match.teamB || [],
    goals: match.goals || [],
    cards: match.cards || [],
    lates: match.lates || [],
    guests: match.guests || [],
    createdAt: new Date().toISOString()
  };
  data.matches.push(newMatch);
  saveData(data);
  mainWindow?.webContents.send('data-updated');
  return newMatch;
});

ipcMain.handle('update-match', (event, match) => {
  const data = loadData();
  const index = data.matches.findIndex(m => m.id === match.id);
  if (index !== -1) {
    data.matches[index] = { ...data.matches[index], ...match, updatedAt: new Date().toISOString() };
    saveData(data);
    mainWindow?.webContents.send('data-updated');
    return data.matches[index];
  }
  return null;
});

ipcMain.handle('delete-match', (event, matchId) => {
  const data = loadData();
  data.matches = data.matches.filter(m => m.id !== matchId);
  saveData(data);
  mainWindow?.webContents.send('data-updated');
  return { success: true };
});

// Settings
ipcMain.handle('update-settings', (event, settings) => {
  const data = loadData();
  data.settings = { ...data.settings, ...settings };
  saveData(data);
  mainWindow?.webContents.send('data-updated');
  return data.settings;
});

// Images directory
ipcMain.handle('get-images-dir', () => {
  const imagesDir = getImagesDir();
  if (!fs.existsSync(imagesDir)) {
    fs.mkdirSync(imagesDir, { recursive: true });
  }
  return imagesDir;
});

// App lifecycle
app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Prevenir múltiplas instâncias
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const mainWindow = BrowserWindow.getAllWindows()[0];
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}