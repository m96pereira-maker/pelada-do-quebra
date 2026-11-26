// ========================================
// PELADA DO QUEBRA - RENDERER.JS
// Lógica do Frontend - Regras Atualizadas v2.0
// ========================================

// Estado global
let currentData = null;
let editingPlayerId = null;
let editingMatchId = null;
let editingGoalId = null;
let editingCardId = null;
let editingLateId = null;
let editingGuestId = null;
let currentMatchPlayers = { teamA: [], teamB: [] };

// Inicialização
document.addEventListener('DOMContentLoaded', async () => {
  await loadInitialData();
  setupEventListeners();
  updateDashboard();
  renderPlayersTable();
  renderMatchesTable();
  renderRanking();
  renderAwards();
  loadSettings();
});

// ========================================
// CARREGAMENTO DE DADOS
// ========================================
async function loadInitialData() {
  try {
    currentData = await window.api.getData();
    document.getElementById('dataPath').textContent = await getDataPath();
  } catch (error) {
    console.error('Erro ao carregar dados:', error);
    currentData = getDefaultData();
  }
}

function getDefaultData() {
  return {
    players: [],
    matches: [],
    settings: {
      teamName: "Pelada do Quebra",
      points: {
        win: 3,
        draw: 1,
        loss: 0,
        participation: 1,
        guest: 1,
        blueCard: -5,
        redCard: -10
      }
    }
  };
}

async function getDataPath() {
  return 'AppData/Roaming/Pelada do Quebra/pelada-data.json';
}

window.api.onDataUpdated(() => {
  loadInitialData().then(() => {
    updateDashboard();
    renderPlayersTable();
    renderMatchesTable();
    renderRanking();
    renderAwards();
  });
});

// ========================================
// EVENT LISTENERS
// ========================================
function setupEventListeners() {
  // Sidebar Navigation
  document.querySelectorAll('.nav-btn[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Menu Toggle (Mobile)
  document.getElementById('menuToggle').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
  });

  // Top Bar Actions
  document.getElementById('exportBtn').addEventListener('click', exportData);
  document.getElementById('importBtn').addEventListener('click', () => {
    document.getElementById('importFile').click();
  });
  document.getElementById('importFile').addEventListener('change', importData);

  // Dashboard Actions
  document.getElementById('newMatchFromDashboard').addEventListener('click', () => {
    switchTab('matches');
    setTimeout(() => openMatchModal(), 100);
  });
  document.getElementById('firstMatchBtn').addEventListener('click', () => {
    switchTab('matches');
    setTimeout(() => openMatchModal(), 100);
  });

  // Players
  document.getElementById('addPlayerBtn').addEventListener('click', () => openPlayerModal());
  document.getElementById('playerForm').addEventListener('submit', savePlayer);
  document.getElementById('closePlayerModal').addEventListener('click', closePlayerModal);
  document.getElementById('cancelPlayerBtn').addEventListener('click', closePlayerModal);

  // Matches
  document.getElementById('newMatchBtn').addEventListener('click', openMatchModal);
  document.getElementById('matchForm').addEventListener('submit', saveMatch);
  document.getElementById('closeMatchModal').addEventListener('click', closeMatchModal);
  document.getElementById('cancelMatchBtn').addEventListener('click', closeMatchModal);
  document.getElementById('cancelMatchBtnBottom').addEventListener('click', closeMatchModal);
  document.getElementById('matchDateFilter').addEventListener('change', filterMatches);
  document.getElementById('clearMatchFilter').addEventListener('click', () => {
    document.getElementById('matchDateFilter').value = '';
    filterMatches();
  });

  // Team name inputs - update score display on change
  document.getElementById('teamAName').addEventListener('input', updateScoreDisplay);
  document.getElementById('teamBName').addEventListener('input', updateScoreDisplay);

  // Goal Modal
  document.getElementById('goalForm').addEventListener('submit', saveGoal);
  document.getElementById('closeGoalModal').addEventListener('click', closeGoalModal);
  document.getElementById('cancelGoalBtn').addEventListener('click', closeGoalModal);

  // Card Modal
  document.getElementById('cardForm').addEventListener('submit', saveCard);
  document.getElementById('closeCardModal').addEventListener('click', closeCardModal);
  document.getElementById('cancelCardBtn').addEventListener('click', closeCardModal);

  // Late Modal
  document.getElementById('lateForm').addEventListener('submit', saveLate);
  document.getElementById('closeLateModal').addEventListener('click', closeLateModal);
  document.getElementById('cancelLateBtn').addEventListener('click', closeLateModal);

  // Guest Modal
  document.getElementById('guestForm').addEventListener('submit', saveGuest);
  document.getElementById('closeGuestModal').addEventListener('click', closeGuestModal);
  document.getElementById('cancelGuestBtn').addEventListener('click', closeGuestModal);

  // Settings
  document.getElementById('saveSettingsBtn').addEventListener('click', saveSettings);
  document.getElementById('backupBtn').addEventListener('click', exportData);
  document.getElementById('clearDataBtn').addEventListener('click', confirmClearData);

  // Close modals on overlay click
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        overlay.classList.remove('active');
      }
    });
  });

  // ESC key to close modals
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-overlay.active').forEach(m => m.classList.remove('active'));
    }
  });
}

// ========================================
// NAVEGAÇÃO DE ABAS
// ========================================
function switchTab(tabName) {
  document.querySelectorAll('.nav-btn[data-tab]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });

  document.querySelectorAll('.tab-content').forEach(tab => {
    tab.classList.toggle('active', tab.id === `${tabName}Tab`);
  });

  const titles = {
    dashboard: 'Dashboard',
    players: 'Jogadores',
    matches: 'Partidas',
    ranking: 'Classificação',
    awards: 'Premiação',
    settings: 'Configurações'
  };
  document.getElementById('pageTitle').textContent = titles[tabName] || 'Dashboard';

  document.getElementById('sidebar').classList.remove('open');
}

// ========================================
// DASHBOARD
// ========================================
function updateDashboard() {
  if (!currentData) return;

  const players = currentData.players || [];
  const matches = currentData.matches || [];

  document.getElementById('statPlayers').textContent = players.length;
  document.getElementById('statMatches').textContent = matches.length;

  let totalGoals = 0;
  let totalCards = 0;
  matches.forEach(match => {
    totalGoals += (match.goals || []).length;
    totalCards += (match.cards || []).filter(c => c.type === 'blue' || c.type === 'red').length;
  });
  document.getElementById('statGoals').textContent = totalGoals;
  document.getElementById('statCards').textContent = totalCards;

  renderRecentMatches();
  renderTopScorers();
}

function renderRecentMatches() {
  const container = document.getElementById('recentMatchesList');
  const matches = [...(currentData.matches || [])].reverse().slice(0, 5);

  if (matches.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M21 12V7H5"/>
          <path d="M21 7l-5 5"/>
          <path d="M21 17l-5-5"/>
          <path d="M3 7v10"/>
          <path d="M3 17l5-5"/>
          <path d="M3 7l5 5"/>
        </svg>
        <p>Nenhuma partida registrada</p>
        <button class="btn btn-primary" id="firstMatchBtn">Criar Primeira Partida</button>
      </div>
    `;
    document.getElementById('firstMatchBtn').addEventListener('click', () => {
      switchTab('matches');
      setTimeout(() => openMatchModal(), 100);
    });
    return;
  }

  container.innerHTML = matches.map(match => {
    const date = new Date(match.date).toLocaleDateString('pt-BR');
    const teamAPlayers = getPlayerNames(match.teamA || []);
    const teamBPlayers = getPlayerNames(match.teamB || []);
    const goalsA = (match.goals || []).filter(g => g.team === 'A').length;
    const goalsB = (match.goals || []).filter(g => g.team === 'B').length;

    return `
      <div class="recent-match">
        <div class="recent-match-header">
          <span class="recent-match-date">${date}</span>
          <span class="recent-match-score">${goalsA} x ${goalsB}</span>
        </div>
        <div class="recent-match-teams">
          <div class="recent-team">
            <span class="team-label">Time A</span>
            <span class="team-players">${teamAPlayers.join(', ') || '—'}</span>
          </div>
          <div class="recent-team">
            <span class="team-label">Time B</span>
            <span class="team-players">${teamBPlayers.join(', ') || '—'}</span>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function renderTopScorers() {
  const container = document.getElementById('topScorersList');
  const players = currentData.players || [];
  const matches = currentData.matches || [];

  const playerGoals = {};
  matches.forEach(match => {
    (match.goals || []).forEach(goal => {
      playerGoals[goal.playerId] = (playerGoals[goal.playerId] || 0) + 1;
    });
  });

  const topScorers = players
    .map(p => ({ ...p, goals: playerGoals[p.id] || 0 }))
    .filter(p => p.goals > 0)
    .sort((a, b) => b.goals - a.goals)
    .slice(0, 5);

  if (topScorers.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <circle cx="12" cy="12" r="10"/>
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
        </svg>
        <p>Nenhum gol registrado</p>
      </div>
    `;
    return;
  }

  container.innerHTML = topScorers.map((player, index) => `
    <div class="top-scorer-item">
      <span class="scorer-rank ${index === 0 ? 'gold' : index === 1 ? 'silver' : index === 2 ? 'bronze' : ''}">${index + 1}</span>
      <span class="scorer-name">${player.nickname || player.name}</span>
      <span class="scorer-goals">${player.goals} gol${player.goals !== 1 ? 's' : ''}</span>
    </div>
  `).join('');
}

// ========================================
// PLAYERS
// ========================================
function renderPlayersTable() {
  const tbody = document.querySelector('#playersTable tbody');
  const players = currentData.players || [];
  const matches = currentData.matches || [];

  const playerStats = {};
  matches.forEach(match => {
    const allPlayers = [...(match.teamA || []), ...(match.teamB || [])];
    allPlayers.forEach(pId => {
      if (!playerStats[pId]) playerStats[pId] = { matches: 0, goals: 0 };
      playerStats[pId].matches++;
    });
    (match.goals || []).forEach(goal => {
      if (!playerStats[goal.playerId]) playerStats[goal.playerId] = { matches: 0, goals: 0 };
      playerStats[goal.playerId].goals++;
    });
  });

  if (players.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="text-center" style="padding: 40px;">
          <div class="empty-state" style="padding: 20px;">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
              <circle cx="9" cy="7" r="4"/>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
            </svg>
            <p>Nenhum jogador cadastrado</p>
            <button class="btn btn-primary" onclick="openPlayerModal()">Adicionar Primeiro Jogador</button>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = players.map(player => {
    const stats = playerStats[player.id] || { matches: 0, goals: 0 };
    const positionClass = player.position?.toLowerCase() || '';
    return `
      <tr>
        <td>${escapeHtml(player.name)}</td>
        <td><strong>${escapeHtml(player.nickname)}</strong></td>
        <td><span class="position-badge ${positionClass}">${getPositionIcon(player.position)} ${escapeHtml(player.position)}</span></td>
        <td>${stats.matches}</td>
        <td>${stats.goals}</td>
        <td>
          <div class="action-btns">
            <button class="action-btn" onclick="openPlayerModal('${player.id}')" title="Editar">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
            </button>
            <button class="action-btn delete" onclick="confirmDeletePlayer('${player.id}')" title="Excluir">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
              </svg>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function openPlayerModal(playerId = null) {
  editingPlayerId = playerId;
  const modal = document.getElementById('playerModal');
  const form = document.getElementById('playerForm');
  const title = document.getElementById('playerModalTitle');

  form.reset();
  document.getElementById('playerId').value = '';

  if (playerId) {
    const player = currentData.players.find(p => p.id === playerId);
    if (player) {
      title.textContent = 'Editar Jogador';
      document.getElementById('playerId').value = player.id;
      document.getElementById('playerName').value = player.name;
      document.getElementById('playerNickname').value = player.nickname;
      document.getElementById('playerPosition').value = player.position;
    }
  } else {
    title.textContent = 'Novo Jogador';
  }

  modal.classList.add('active');
  document.getElementById('playerName').focus();
}

function closePlayerModal() {
  document.getElementById('playerModal').classList.remove('active');
  editingPlayerId = null;
}

async function savePlayer(e) {
  e.preventDefault();
  const playerData = {
    name: document.getElementById('playerName').value.trim(),
    nickname: document.getElementById('playerNickname').value.trim(),
    position: document.getElementById('playerPosition').value
  };

  if (!playerData.name || !playerData.nickname || !playerData.position) {
    alert('Preencha todos os campos obrigatórios');
    return;
  }

  try {
    if (editingPlayerId) {
      await window.api.updatePlayer({ id: editingPlayerId, ...playerData });
    } else {
      await window.api.addPlayer(playerData);
    }
    closePlayerModal();
    renderPlayersTable();
    updateDashboard();
    renderRanking();
    renderAwards();
  } catch (error) {
    console.error('Erro ao salvar jogador:', error);
    alert('Erro ao salvar jogador');
  }
}

function confirmDeletePlayer(playerId) {
  const player = currentData.players.find(p => p.id === playerId);
  if (!player) return;

  showConfirmModal(
    `Excluir "${player.nickname}"?`,
    `Esta ação removerá o jogador e todos os seus registros das partidas.`,
    async () => {
      await window.api.deletePlayer(playerId);
      renderPlayersTable();
      updateDashboard();
      renderMatchesTable();
      renderRanking();
      renderAwards();
    }
  );
}

// ========================================
// MATCHES - NOVA SÚMULA UNIFICADA
// ========================================
function renderMatchesTable() {
  const tbody = document.querySelector('#matchesTable tbody');
  const matches = [...(currentData.matches || [])].reverse();
  const filterDate = document.getElementById('matchDateFilter').value;

  const filteredMatches = filterDate
    ? matches.filter(m => m.date === filterDate)
    : matches;

  if (filteredMatches.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" class="text-center" style="padding: 40px;">
          <div class="empty-state" style="padding: 20px;">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <path d="M21 12V7H5"/>
              <path d="M21 7l-5 5"/>
              <path d="M21 17l-5-5"/>
              <path d="M3 7v10"/>
              <path d="M3 17l5-5"/>
              <path d="M3 7l5 5"/>
            </svg>
            <p>${filterDate ? 'Nenhuma partida nesta data' : 'Nenhuma partida registrada'}</p>
            <button class="btn btn-primary" onclick="openMatchModal()">Criar Partida</button>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filteredMatches.map(match => {
    const date = new Date(match.date).toLocaleDateString('pt-BR');
    const teamAPlayers = getPlayerNames(match.teamA || []);
    const teamBPlayers = getPlayerNames(match.teamB || []);
    const goalsA = (match.goals || []).filter(g => g.team === 'A').length;
    const goalsB = (match.goals || []).filter(g => g.team === 'B').length;
    const blueCards = (match.cards || []).filter(c => c.type === 'blue').length;
    const redCards = (match.cards || []).filter(c => c.type === 'red').length;
    const latesCount = (match.lates || []).length;
    const guestsCount = (match.guests || []).length;

    const teamAName = match.teamAName || 'Time A';
    const teamBName = match.teamBName || 'Time B';

    return `
      <tr>
        <td>${date}</td>
        <td class="match-teams" title="${teamAPlayers.join(', ')}"><strong>${escapeHtml(teamAName)}:</strong> ${teamAPlayers.slice(0, 3).join(', ')}${teamAPlayers.length > 3 ? ` +${teamAPlayers.length - 3}` : ''}</td>
        <td class="match-score">${goalsA} x ${goalsB}</td>
        <td class="match-teams" title="${teamBPlayers.join(', ')}"><strong>${escapeHtml(teamBName)}:</strong> ${teamBPlayers.slice(0, 3).join(', ')}${teamBPlayers.length > 3 ? ` +${teamBPlayers.length - 3}` : ''}</td>
        <td class="match-stats">⚽ ${(match.goals || []).length}</td>
        <td class="match-stats">🟦 ${blueCards} | 🟥 ${redCards}</td>
        <td class="match-stats">⏰ ${latesCount}</td>
        <td class="match-stats">👥 ${guestsCount}</td>
        <td>
          <div class="action-btns">
            <button class="action-btn" onclick="openMatchModal('${match.id}')" title="Editar">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
            </button>
            <button class="action-btn delete" onclick="confirmDeleteMatch('${match.id}')" title="Excluir">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
              </svg>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function filterMatches() {
  renderMatchesTable();
}

function openMatchModal(matchId = null) {
  editingMatchId = matchId;
  // currentMatchPlayers agora guarda objetos completos com todos os dados inline
  currentMatchPlayers = {
    teamA: [],
    teamB: []
  };

  const modal = document.getElementById('matchModal');
  const form = document.getElementById('matchForm');
  const title = document.getElementById('matchModalTitle');

  form.reset();
  document.getElementById('matchId').value = '';

  populateTeamSelects();

  if (!matchId) {
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('matchDate').value = today;
    document.getElementById('teamAName').value = 'Time A';
    document.getElementById('teamBName').value = 'Time B';
    title.textContent = 'Nova Partida';
    // Resetar listas
    renderTeamSheet('A');
    renderTeamSheet('B');
    updateScoreDisplay();
  } else {
    const match = currentData.matches.find(m => m.id === matchId);
    if (match) {
      title.textContent = 'Editar Partida';
      document.getElementById('matchId').value = match.id;
      document.getElementById('matchDate').value = match.date;
      document.getElementById('teamAName').value = match.teamAName || 'Time A';
      document.getElementById('teamBName').value = match.teamBName || 'Time B';

      // Reconstruir currentMatchPlayers com dados completos do match
      currentMatchPlayers.teamA = (match.teamA || []).map(playerId => {
        const player = currentData.players.find(p => p.id === playerId);
        const goals = (match.goals || []).filter(g => g.playerId === playerId && g.team === 'A').length;
        const blueCard = (match.cards || []).some(c => c.playerId === playerId && c.type === 'blue');
        const redCard = (match.cards || []).some(c => c.playerId === playerId && c.type === 'red');
        const late = (match.lates || []).some(l => l.playerId === playerId);
        const guest = (match.guests || []).find(g => g.playerId === playerId);
        return {
          id: playerId,
          goals: goals,
          blueCard: blueCard,
          redCard: redCard,
          late: late,
          guest: guest ? { name: guest.name, team: guest.team } : null
        };
      });

      currentMatchPlayers.teamB = (match.teamB || []).map(playerId => {
        const player = currentData.players.find(p => p.id === playerId);
        const goals = (match.goals || []).filter(g => g.playerId === playerId && g.team === 'B').length;
        const blueCard = (match.cards || []).some(c => c.playerId === playerId && c.type === 'blue');
        const redCard = (match.cards || []).some(c => c.playerId === playerId && c.type === 'red');
        const late = (match.lates || []).some(l => l.playerId === playerId);
        const guest = (match.guests || []).find(g => g.playerId === playerId);
        return {
          id: playerId,
          goals: goals,
          blueCard: blueCard,
          redCard: redCard,
          late: late,
          guest: guest ? { name: guest.name, team: guest.team } : null
        };
      });

      renderTeamSheet('A');
      renderTeamSheet('B');
      updateScoreDisplay();
    }
  }

  modal.classList.add('active');
  document.getElementById('matchDate').focus();
}

function closeMatchModal() {
  document.getElementById('matchModal').classList.remove('active');
  editingMatchId = null;
  currentMatchPlayers = { teamA: [], teamB: [] };
}

function populateTeamSelects() {
  // Get all available players (not already in either team)
  const allPlayers = currentData.players || [];
  const teamAIds = new Set(currentMatchPlayers.teamA.map(p => p.id));
  const teamBIds = new Set(currentMatchPlayers.teamB.map(p => p.id));
  const usedIds = new Set([...teamAIds, ...teamBIds]);

  const availablePlayers = allPlayers.filter(p => !usedIds.has(p.id));
  const options = availablePlayers.map(p => `<option value="${p.id}">${escapeHtml(p.nickname || p.name)} (${p.position})</option>`).join('');

  document.getElementById('teamASelect').innerHTML = '<option value="">+ Adicionar jogador ao Time A</option>' + options;
  document.getElementById('teamBSelect').innerHTML = '<option value="">+ Adicionar jogador ao Time B</option>' + options;

  document.getElementById('teamASelect').onchange = (e) => {
    if (e.target.value) {
      addPlayerToTeamSheet('A', e.target.value);
      // Repopulate selects to remove the added player from options
      populateTeamSelects();
    }
    e.target.value = '';
  };
  document.getElementById('teamBSelect').onchange = (e) => {
    if (e.target.value) {
      addPlayerToTeamSheet('B', e.target.value);
      // Repopulate selects to remove the added player from options
      populateTeamSelects();
    }
    e.target.value = '';
  };
}

function addPlayerToTeamSheet(team, playerId) {
  const otherTeam = team === 'A' ? 'B' : 'A';
  // Remover do outro time se estiver lá
  currentMatchPlayers[otherTeam] = currentMatchPlayers[otherTeam].filter(p => p.id !== playerId);

  // Verificar se já está no time
  if (!currentMatchPlayers[team].some(p => p.id === playerId)) {
    currentMatchPlayers[team].push({
      id: playerId,
      goals: 0,
      blueCard: false,
      redCard: false,
      late: false,
      guest: null
    });
  }
  renderTeamSheet(team);
  updateScoreDisplay();
}

function removePlayerFromTeamSheet(team, playerId) {
  currentMatchPlayers[team] = currentMatchPlayers[team].filter(p => p.id !== playerId);
  renderTeamSheet(team);
  updateScoreDisplay();
  // Repopulate selects so the removed player becomes available again
  populateTeamSelects();
}

function renderTeamSheet(team) {
  const container = document.getElementById(`team${team}PlayersList`);
  const players = currentMatchPlayers[`team${team}`] || [];
  const teamName = document.getElementById(`team${team}Name`).value || `Time ${team}`;

  if (players.length === 0) {
    container.innerHTML = `
      <div class="team-empty-state">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
          <circle cx="9" cy="7" r="4"/>
          <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
          <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
        </svg>
        <p>Nenhum jogador escalado</p>
        <small>Use o seletor acima para adicionar</small>
      </div>
    `;
    updateTeamStats(team, 0, 0);
    return;
  }

  container.innerHTML = players.map((pData, index) => {
    const player = currentData.players.find(p => p.id === pData.id);
    if (!player) return '';

    const pointsConfig = currentData.settings?.points || getDefaultData().settings.points;
    const matchPoints = calculatePlayerMatchPoints(pData, team === 'A' ? 'B' : 'A', pointsConfig);

    return `
      <div class="player-sheet-row" data-player-id="${player.id}" data-team="${team}">
        <div class="player-info">
          <span class="player-position-badge ${player.position?.toLowerCase() || ''}">${getPositionIcon(player.position)}</span>
          <span class="player-name">${escapeHtml(player.nickname || player.name)}</span>
          <span class="player-fullname">${escapeHtml(player.name)}</span>
        </div>

        <div class="player-controls">
          <!-- GOLS -->
          <div class="control-group goals-control">
            <label class="control-label">Gols</label>
            <div class="number-input">
              <button type="button" class="num-btn minus" onclick="changeGoals('${team}', '${player.id}', -1)" title="Remover gol">−</button>
              <input type="number" class="num-field" value="${pData.goals}" min="0" max="20"
                     onchange="setGoals('${team}', '${player.id}', this.value)"
                     oninput="updateScoreDisplay()">
              <button type="button" class="num-btn plus" onclick="changeGoals('${team}', '${player.id}', 1)" title="Adicionar gol">+</button>
            </div>
          </div>

          <!-- CARTÃO AZUL -->
          <div class="control-group card-control">
            <label class="checkbox-wrapper blue-card" title="Cartão Azul (-5 pts)">
              <input type="checkbox" ${pData.blueCard ? 'checked' : ''}
                     onchange="toggleBlueCard('${team}', '${player.id}', this.checked)">
              <span class="checkmark"></span>
              <span class="card-label">AZ</span>
            </label>
          </div>

          <!-- CARTÃO VERMELHO -->
          <div class="control-group card-control">
            <label class="checkbox-wrapper red-card" title="Cartão Vermelho (-10 pts)">
              <input type="checkbox" ${pData.redCard ? 'checked' : ''}
                     onchange="toggleRedCard('${team}', '${player.id}', this.checked)">
              <span class="checkmark"></span>
              <span class="card-label">VER</span>
            </label>
          </div>

          <!-- ATRASO -->
          <div class="control-group card-control">
            <label class="checkbox-wrapper late-card" title="Atraso (perde pontos do jogo, mantém +1 participação)">
              <input type="checkbox" ${pData.late ? 'checked' : ''}
                     onchange="toggleLate('${team}', '${player.id}', this.checked)">
              <span class="checkmark"></span>
              <span class="card-label">AT</span>
            </label>
          </div>

          <!-- CONVIDADO -->
          <div class="control-group guest-control">
            <label class="checkbox-wrapper guest-card" title="Convidado (+1 pt)">
              <input type="checkbox" ${pData.guest ? 'checked' : ''}
                     onchange="toggleGuest('${team}', '${player.id}', this.checked)">
              <span class="checkmark"></span>
              <span class="card-label">+1 Conv</span>
            </label>
            ${pData.guest ? `
              <input type="text" class="guest-name-field" value="${escapeHtml(pData.guest.name)}"
                     placeholder="Nome do convidado"
                     onchange="updateGuestName('${team}', '${player.id}', this.value)">
            ` : ''}
          </div>

          <!-- PONTOS DA PARTIDA -->
          <div class="control-group points-preview">
            <span class="points-value ${matchPoints < 0 ? 'negative' : ''}" title="Pontos desta partida">${matchPoints >= 0 ? '+' : ''}${matchPoints}</span>
            <span class="points-label">pts</span>
          </div>

          <!-- REMOVER -->
          <div class="control-group remove-control">
            <button type="button" class="btn-remove-player" onclick="removePlayerFromTeamSheet('${team}', '${player.id}')" title="Remover da escalação">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  // Atualizar stats do time
  const totalGoals = players.reduce((sum, p) => sum + p.goals, 0);
  updateTeamStats(team, totalGoals, players.length);
}

function updateTeamStats(team, goals, count) {
  document.getElementById(`team${team}GoalsTotal`).textContent = goals;
  document.getElementById(`team${team}Count`).textContent = count;
}

function updateScoreDisplay() {
  const goalsA = currentMatchPlayers.teamA.reduce((sum, p) => sum + p.goals, 0);
  const goalsB = currentMatchPlayers.teamB.reduce((sum, p) => sum + p.goals, 0);

  document.getElementById('scoreA').textContent = goalsA;
  document.getElementById('scoreB').textContent = goalsB;

  // Re-renderizar para atualizar preview de pontos
  renderTeamSheet('A');
  renderTeamSheet('B');
}

function calculatePlayerMatchPoints(pData, opponentTeam, pointsConfig) {
  // Determinar resultado do jogo para este jogador
  const teamGoals = pData.goals; // Não podemos saber os gols do time só com o jogador individual
  // Na verdade, precisamos somar todos os gols do time
  const isTeamA = opponentTeam === 'B';
  const myTeam = isTeamA ? 'A' : 'B';

  // Para preview, usamos os gols atuais dos times
  const goalsA = currentMatchPlayers.teamA.reduce((sum, p) => sum + p.goals, 0);
  const goalsB = currentMatchPlayers.teamB.reduce((sum, p) => sum + p.goals, 0);

  const myTeamGoals = isTeamA ? goalsA : goalsB;
  const opponentGoals = isTeamA ? goalsB : goalsA;

  let points = 0;

  // Ponto de participação (sempre ganha, mesmo com atraso)
  points += pointsConfig.participation;

  // Pontos do resultado do jogo
  if (myTeamGoals > opponentGoals) {
    points += pointsConfig.win;
  } else if (myTeamGoals === opponentGoals) {
    points += pointsConfig.draw;
  } else {
    points += pointsConfig.loss;
  }

  // Se atrasou, perde os pontos do resultado (vitória/empate), mas mantém participação
  if (pData.late) {
    if (myTeamGoals > opponentGoals) {
      points -= pointsConfig.win;
    } else if (myTeamGoals === opponentGoals) {
      points -= pointsConfig.draw;
    }
    // Se perdeu, não perde nada extra (já é 0)
  }

  // Gols não dão pontos diretamente no novo sistema (só vitória/empate/participação)

  // Cartões
  if (pData.blueCard) points += pointsConfig.blueCard;
  if (pData.redCard) points += pointsConfig.redCard;

  // Convidado
  if (pData.guest) points += pointsConfig.guest;

  return points;
}

// Handlers inline para controles rápidos
function changeGoals(team, playerId, delta) {
  const player = currentMatchPlayers[`team${team}`].find(p => p.id === playerId);
  if (player) {
    player.goals = Math.max(0, player.goals + delta);
    renderTeamSheet(team);
    updateScoreDisplay();
  }
}

function setGoals(team, playerId, value) {
  const player = currentMatchPlayers[`team${team}`].find(p => p.id === playerId);
  if (player) {
    player.goals = Math.max(0, parseInt(value) || 0);
    renderTeamSheet(team);
    updateScoreDisplay();
  }
}

function toggleBlueCard(team, playerId, checked) {
  const player = currentMatchPlayers[`team${team}`].find(p => p.id === playerId);
  if (player) {
    player.blueCard = checked;
    renderTeamSheet(team);
  }
}

function toggleRedCard(team, playerId, checked) {
  const player = currentMatchPlayers[`team${team}`].find(p => p.id === playerId);
  if (player) {
    player.redCard = checked;
    renderTeamSheet(team);
  }
}

function toggleLate(team, playerId, checked) {
  const player = currentMatchPlayers[`team${team}`].find(p => p.id === playerId);
  if (player) {
    player.late = checked;
    renderTeamSheet(team);
  }
}

function toggleGuest(team, playerId, checked) {
  const player = currentMatchPlayers[`team${team}`].find(p => p.id === playerId);
  if (player) {
    if (checked) {
      player.guest = { name: '', team: team };
    } else {
      player.guest = null;
    }
    renderTeamSheet(team);
  }
}

function updateGuestName(team, playerId, name) {
  const player = currentMatchPlayers[`team${team}`].find(p => p.id === playerId);
  if (player && player.guest) {
    player.guest.name = name;
  }
}

async function saveMatch(e) {
  e.preventDefault();

  const date = document.getElementById('matchDate').value;
  if (!date) {
    alert('Selecione a data da partida');
    return;
  }

  if (currentMatchPlayers.teamA.length === 0 && currentMatchPlayers.teamB.length === 0) {
    alert('Adicione pelo menos um jogador a algum time');
    return;
  }

  // Converter currentMatchPlayers para formato de salvamento
  const teamA = currentMatchPlayers.teamA.map(p => p.id);
  const teamB = currentMatchPlayers.teamB.map(p => p.id);

  const goals = [];
  const cards = [];
  const lates = [];
  const guests = [];

  // Time A
  currentMatchPlayers.teamA.forEach(p => {
    // Gols
    for (let i = 0; i < p.goals; i++) {
      goals.push({ playerId: p.id, team: 'A', minute: null, assistId: null });
    }
    // Cartões
    if (p.blueCard) cards.push({ playerId: p.id, type: 'blue', minute: null });
    if (p.redCard) cards.push({ playerId: p.id, type: 'red', minute: null });
    // Atraso
    if (p.late) lates.push({ playerId: p.id });
    // Convidado
    if (p.guest && p.guest.name.trim()) {
      guests.push({ playerId: p.id, name: p.guest.name.trim(), team: 'A' });
    }
  });

  // Time B
  currentMatchPlayers.teamB.forEach(p => {
    for (let i = 0; i < p.goals; i++) {
      goals.push({ playerId: p.id, team: 'B', minute: null, assistId: null });
    }
    if (p.blueCard) cards.push({ playerId: p.id, type: 'blue', minute: null });
    if (p.redCard) cards.push({ playerId: p.id, type: 'red', minute: null });
    if (p.late) lates.push({ playerId: p.id });
    if (p.guest && p.guest.name.trim()) {
      guests.push({ playerId: p.id, name: p.guest.name.trim(), team: 'B' });
    }
  });

  const matchData = {
    date,
    teamA,
    teamB,
    teamAName: document.getElementById('teamAName').value.trim() || 'Time A',
    teamBName: document.getElementById('teamBName').value.trim() || 'Time B',
    goals,
    cards,
    lates,
    guests
  };

  try {
    if (editingMatchId) {
      await window.api.updateMatch({ id: editingMatchId, ...matchData });
    } else {
      await window.api.addMatch(matchData);
    }
    closeMatchModal();
    renderMatchesTable();
    updateDashboard();
    renderRanking();
    renderAwards();
  } catch (error) {
    console.error('Erro ao salvar partida:', error);
    alert('Erro ao salvar partida');
  }
}

function confirmDeleteMatch(matchId) {
  showConfirmModal(
    'Excluir Partida?',
    'Esta ação removerá a partida e todos os seus registros (gols, cartões, atrasos, convidados).',
    async () => {
      await window.api.deleteMatch(matchId);
      renderMatchesTable();
      updateDashboard();
      renderRanking();
      renderAwards();
    }
  );
}

// ========================================
// GOAL MODAL (mantido para compatibilidade, mas não usado na nova UI)
// ========================================
function openGoalModal(goalData = null, matchId = null, goalIndex = null) {
  editingGoalId = goalIndex;
  editingMatchId = matchId || editingMatchId;

  const modal = document.getElementById('goalModal');
  const form = document.getElementById('goalForm');
  const title = document.getElementById('goalModalTitle');

  form.reset();
  document.getElementById('goalId').value = '';
  document.getElementById('goalMatchId').value = editingMatchId;

  populateGoalSelects();

  if (goalData) {
    title.textContent = 'Editar Gol';
    document.getElementById('goalId').value = goalIndex;
    document.getElementById('goalPlayer').value = goalData.playerId;
    document.getElementById('goalTeam').value = goalData.team;
    document.getElementById('goalMinute').value = goalData.minute || '';
    document.getElementById('goalAssist').value = goalData.assistId || '';
  } else {
    title.textContent = 'Registrar Gol';
  }

  modal.classList.add('active');
}

function closeGoalModal() {
  document.getElementById('goalModal').classList.remove('active');
  editingGoalId = null;
}

function populateGoalSelects() {
  const allPlayers = [...currentMatchPlayers.teamA, ...currentMatchPlayers.teamB];
  const options = allPlayers.map(id => {
    const player = currentData.players.find(p => p.id === id);
    return player ? `<option value="${player.id}">${escapeHtml(player.nickname || player.name)}</option>` : '';
  }).join('');

  document.getElementById('goalPlayer').innerHTML = '<option value="">Selecione o jogador</option>' + options;
  document.getElementById('goalAssist').innerHTML = '<option value="">Sem assistência</option>' + options;
}

async function saveGoal(e) {
  e.preventDefault();

  const match = currentData.matches.find(m => m.id === editingMatchId);
  if (!match) return;

  const goalData = {
    playerId: document.getElementById('goalPlayer').value,
    team: document.getElementById('goalTeam').value,
    minute: parseInt(document.getElementById('goalMinute').value) || null,
    assistId: document.getElementById('goalAssist').value || null
  };

  if (!goalData.playerId || !goalData.team) {
    alert('Preencha os campos obrigatórios');
    return;
  }

  const goals = [...(match.goals || [])];
  if (editingGoalId !== null) {
    goals[editingGoalId] = goalData;
  } else {
    goals.push(goalData);
  }

  await window.api.updateMatch({ id: editingMatchId, goals });
  closeGoalModal();
  openMatchModal(editingMatchId);
  renderMatchesTable();
  updateDashboard();
  renderRanking();
  renderAwards();
}

function editGoal(matchId, goalIndex) {
  const match = currentData.matches.find(m => m.id === matchId);
  if (match && match.goals[goalIndex]) {
    openGoalModal(match.goals[goalIndex], matchId, goalIndex);
  }
}

function deleteGoal(matchId, goalIndex) {
  showConfirmModal(
    'Excluir Gol?',
    'Esta ação não pode ser desfeita.',
    async () => {
      const match = currentData.matches.find(m => m.id === matchId);
      if (match) {
        const goals = [...(match.goals || [])];
        goals.splice(goalIndex, 1);
        await window.api.updateMatch({ id: matchId, goals });
        openMatchModal(matchId);
        renderMatchesTable();
        updateDashboard();
        renderRanking();
        renderAwards();
      }
    }
  );
}

// ========================================
// CARD MODAL
// ========================================
function openCardModal(cardData = null, matchId = null, cardIndex = null) {
  editingCardId = cardIndex;
  editingMatchId = matchId || editingMatchId;

  const modal = document.getElementById('cardModal');
  const form = document.getElementById('cardForm');
  const title = document.getElementById('cardModalTitle');

  form.reset();
  document.getElementById('cardId').value = '';
  document.getElementById('cardMatchId').value = editingMatchId;

  populateCardSelects();

  if (cardData) {
    title.textContent = 'Editar Cartão';
    document.getElementById('cardId').value = cardIndex;
    document.getElementById('cardPlayer').value = cardData.playerId;
    document.getElementById('cardType').value = cardData.type;
    document.getElementById('cardMinute').value = cardData.minute || '';
  } else {
    title.textContent = 'Registrar Cartão';
  }

  modal.classList.add('active');
}

function closeCardModal() {
  document.getElementById('cardModal').classList.remove('active');
  editingCardId = null;
}

function populateCardSelects() {
  const allPlayers = [...currentMatchPlayers.teamA, ...currentMatchPlayers.teamB];
  const options = allPlayers.map(id => {
    const player = currentData.players.find(p => p.id === id);
    return player ? `<option value="${player.id}">${escapeHtml(player.nickname || player.name)}</option>` : '';
  }).join('');

  document.getElementById('cardPlayer').innerHTML = '<option value="">Selecione o jogador</option>' + options;
}

async function saveCard(e) {
  e.preventDefault();

  const match = currentData.matches.find(m => m.id === editingMatchId);
  if (!match) return;

  const cardData = {
    playerId: document.getElementById('cardPlayer').value,
    type: document.getElementById('cardType').value,
    minute: parseInt(document.getElementById('cardMinute').value) || null
  };

  if (!cardData.playerId || !cardData.type) {
    alert('Preencha os campos obrigatórios');
    return;
  }

  const cards = [...(match.cards || [])];
  if (editingCardId !== null) {
    cards[editingCardId] = cardData;
  } else {
    cards.push(cardData);
  }

  await window.api.updateMatch({ id: editingMatchId, cards });
  closeCardModal();
  openMatchModal(editingMatchId);
  renderMatchesTable();
  updateDashboard();
  renderRanking();
  renderAwards();
}

function editCard(matchId, cardIndex) {
  const match = currentData.matches.find(m => m.id === matchId);
  if (match && match.cards[cardIndex]) {
    openCardModal(match.cards[cardIndex], matchId, cardIndex);
  }
}

function deleteCard(matchId, cardIndex) {
  showConfirmModal(
    'Excluir Cartão?',
    'Esta ação não pode ser desfeita.',
    async () => {
      const match = currentData.matches.find(m => m.id === matchId);
      if (match) {
        const cards = [...(match.cards || [])];
        cards.splice(cardIndex, 1);
        await window.api.updateMatch({ id: matchId, cards });
        openMatchModal(matchId);
        renderMatchesTable();
        updateDashboard();
        renderRanking();
        renderAwards();
      }
    }
  );
}

// ========================================
// LATE MODAL (Atraso)
// ========================================
function openLateModal(lateData = null, matchId = null, lateIndex = null) {
  editingLateId = lateIndex;
  editingMatchId = matchId || editingMatchId;

  const modal = document.getElementById('lateModal');
  const form = document.getElementById('lateForm');
  const title = document.getElementById('lateModalTitle');

  form.reset();
  document.getElementById('lateId').value = '';
  document.getElementById('lateMatchId').value = editingMatchId;

  populateLateSelects();

  if (lateData) {
    title.textContent = 'Editar Atraso';
    document.getElementById('lateId').value = lateIndex;
    document.getElementById('latePlayer').value = lateData.playerId;
    document.getElementById('lateConfirmed').checked = true;
  } else {
    title.textContent = 'Marcar Atraso';
  }

  modal.classList.add('active');
}

function closeLateModal() {
  document.getElementById('lateModal').classList.remove('active');
  editingLateId = null;
}

function populateLateSelects() {
  const allPlayers = [...currentMatchPlayers.teamA, ...currentMatchPlayers.teamB];
  const options = allPlayers.map(id => {
    const player = currentData.players.find(p => p.id === id);
    return player ? `<option value="${player.id}">${escapeHtml(player.nickname || player.name)}</option>` : '';
  }).join('');

  document.getElementById('latePlayer').innerHTML = '<option value="">Selecione o jogador</option>' + options;
}

async function saveLate(e) {
  e.preventDefault();

  const match = currentData.matches.find(m => m.id === editingMatchId);
  if (!match) return;

  const playerId = document.getElementById('latePlayer').value;
  const confirmed = document.getElementById('lateConfirmed').checked;

  if (!playerId || !confirmed) {
    alert('Selecione o jogador e confirme o atraso');
    return;
  }

  const lateData = { playerId };

  const lates = [...(match.lates || [])];
  if (editingLateId !== null) {
    lates[editingLateId] = lateData;
  } else {
    // Verificar se já existe atraso para este jogador nesta partida
    if (!lates.some(l => l.playerId === playerId)) {
      lates.push(lateData);
    }
  }

  await window.api.updateMatch({ id: editingMatchId, lates });
  closeLateModal();
  openMatchModal(editingMatchId);
  renderMatchesTable();
  updateDashboard();
  renderRanking();
  renderAwards();
}

function editLate(matchId, lateIndex) {
  const match = currentData.matches.find(m => m.id === matchId);
  if (match && match.lates[lateIndex]) {
    openLateModal(match.lates[lateIndex], matchId, lateIndex);
  }
}

function deleteLate(matchId, lateIndex) {
  showConfirmModal(
    'Excluir Atraso?',
    'Esta ação não pode ser desfeita.',
    async () => {
      const match = currentData.matches.find(m => m.id === matchId);
      if (match) {
        const lates = [...(match.lates || [])];
        lates.splice(lateIndex, 1);
        await window.api.updateMatch({ id: matchId, lates });
        openMatchModal(matchId);
        renderMatchesTable();
        updateDashboard();
        renderRanking();
        renderAwards();
      }
    }
  );
}

// ========================================
// GUEST MODAL (Convidado)
// ========================================
function openGuestModal(guestData = null, matchId = null, guestIndex = null) {
  editingGuestId = guestIndex;
  editingMatchId = matchId || editingMatchId;

  const modal = document.getElementById('guestModal');
  const form = document.getElementById('guestForm');
  const title = document.getElementById('guestModalTitle');

  form.reset();
  document.getElementById('guestId').value = '';
  document.getElementById('guestMatchId').value = editingMatchId;

  populateGuestSelects();

  if (guestData) {
    title.textContent = 'Editar Convidado';
    document.getElementById('guestId').value = guestIndex;
    document.getElementById('guestPlayer').value = guestData.playerId;
    document.getElementById('guestName').value = guestData.name;
    document.getElementById('guestTeam').value = guestData.team;
  } else {
    title.textContent = 'Registrar Convidado';
  }

  modal.classList.add('active');
}

function closeGuestModal() {
  document.getElementById('guestModal').classList.remove('active');
  editingGuestId = null;
}

function populateGuestSelects() {
  const allPlayers = [...currentMatchPlayers.teamA, ...currentMatchPlayers.teamB];
  const options = allPlayers.map(id => {
    const player = currentData.players.find(p => p.id === id);
    return player ? `<option value="${player.id}">${escapeHtml(player.nickname || player.name)}</option>` : '';
  }).join('');

  document.getElementById('guestPlayer').innerHTML = '<option value="">Selecione o jogador</option>' + options;
}

async function saveGuest(e) {
  e.preventDefault();

  const match = currentData.matches.find(m => m.id === editingMatchId);
  if (!match) return;

  const guestData = {
    playerId: document.getElementById('guestPlayer').value,
    name: document.getElementById('guestName').value.trim(),
    team: document.getElementById('guestTeam').value
  };

  if (!guestData.playerId || !guestData.name || !guestData.team) {
    alert('Preencha todos os campos obrigatórios');
    return;
  }

  const guests = [...(match.guests || [])];
  if (editingGuestId !== null) {
    guests[editingGuestId] = guestData;
  } else {
    guests.push(guestData);
  }

  await window.api.updateMatch({ id: editingMatchId, guests });
  closeGuestModal();
  openMatchModal(editingMatchId);
  renderMatchesTable();
  updateDashboard();
  renderRanking();
  renderAwards();
}

function deleteGuest(matchId, guestIndex) {
  showConfirmModal(
    'Excluir Convidado?',
    'Esta ação não pode ser desfeita.',
    async () => {
      const match = currentData.matches.find(m => m.id === matchId);
      if (match) {
        const guests = [...(match.guests || [])];
        guests.splice(guestIndex, 1);
        await window.api.updateMatch({ id: matchId, guests });
        openMatchModal(matchId);
        renderMatchesTable();
        updateDashboard();
        renderRanking();
        renderAwards();
      }
    }
  );
}

// ========================================
// RANKING - LÓGICA COMPLETA ATUALIZADA
// ========================================
function renderRanking() {
  const tbody = document.querySelector('#rankingTable tbody');
  const players = currentData.players || [];
  const matches = currentData.matches || [];
  const pointsConfig = currentData.settings?.points || getDefaultData().settings.points;

  if (players.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="18" class="text-center" style="padding: 40px;">
          <div class="empty-state" style="padding: 20px;">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <line x1="18" y1="20" x2="18" y2="10"/>
              <line x1="12" y1="20" x2="12" y2="4"/>
              <line x1="6" y1="20" x2="6" y2="14"/>
            </svg>
            <p>Nenhum jogador para classificar</p>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  // Calculate stats for each player
  const ranking = players.map(player => {
    const stats = calculatePlayerStats(player.id, matches, pointsConfig);
    return { ...player, ...stats };
  });

  // Sort by hierarchical tiebreaker criteria
  ranking.sort((a, b) => {
    // 1. Pontos (maior)
    if (b.points !== a.points) return b.points - a.points;
    // 2. Vitórias (maior)
    if (b.wins !== a.wins) return b.wins - a.wins;
    // 3. Empates (maior)
    if (b.draws !== a.draws) return b.draws - a.draws;
    // 4. Derrotas (menor)
    if (a.losses !== b.losses) return a.losses - b.losses;
    // 5. Nº de Jogos (maior)
    if (b.matches !== a.matches) return b.matches - a.matches;
    // 6. Aproveitamento % (maior)
    if (b.aproveitamento !== a.aproveitamento) return b.aproveitamento - a.aproveitamento;
    // 7. Menos Cartões (Azul + Vermelho) (menor)
    const aCards = a.blueCards + a.redCards;
    const bCards = b.blueCards + b.redCards;
    if (aCards !== bCards) return aCards - bCards;
    // 8. Convidados (maior)
    return b.guests - a.guests;
  });

  tbody.innerHTML = ranking.map((player, index) => {
    const positionClass = player.position?.toLowerCase() || '';
    const rankClass = index === 0 ? 'gold' : index === 1 ? 'silver' : index === 2 ? 'bronze' : '';
    const atrasoDisplay = player.latePenalty !== 0 ? player.latePenalty : '—';

    return `
      <tr>
        <td><span class="rank-pos ${rankClass}">${index + 1}</span></td>
        <td class="player-name-cell">
          <strong>${escapeHtml(player.nickname)}</strong>
          <span class="position-badge ${positionClass}">${getPositionIcon(player.position)} ${escapeHtml(player.position)}</span>
        </td>
        <td class="points-cell"><strong>${player.points}</strong></td>
        <td>${player.matches}</td>
        <td>${player.wins}</td>
        <td>${player.draws}</td>
        <td>${player.losses}</td>
        <td>${player.goalsFor}</td>
        <td>${player.goalsAgainst}</td>
        <td>${player.goalsFor - player.goalsAgainst >= 0 ? '+' : ''}${player.goalsFor - player.goalsAgainst}</td>
        <td>${player.goals}</td>
        <td>${player.assists}</td>
        <td>${player.aproveitamento.toFixed(1)}%</td>
        <td>${player.attendance}</td>
        <td>${player.blueCards}</td>
        <td>${player.redCards}</td>
        <td class="late-penalty">${atrasoDisplay}</td>
        <td>${player.guests}</td>
      </tr>
    `;
  }).join('');
}

/**
 * Calcula estatísticas completas do jogador conforme novas regras:
 * - Vitória: 3 pts | Empate: 1 pt | Derrota: 0 pts
 * - Participação (presença): +1 pt fixo (não perdido por atraso)
 * - Convidado trazido: +1 pt
 * - Cartão Azul: -5 pts | Cartão Vermelho: -10 pts | Amarelo: 0 pts
 * - Atraso: Perde pontos do jogo (vitória/empate), mantém +1 participação
 *   O valor perdido é mostrado como negativo na coluna ATRASO
 */
function calculatePlayerStats(playerId, matches, pointsConfig) {
  let stats = {
    matches: 0, wins: 0, draws: 0, losses: 0,
    goalsFor: 0, goalsAgainst: 0, goals: 0, assists: 0,
    yellowCards: 0, blueCards: 0, redCards: 0,
    attendance: 0, lates: 0, guests: 0,
    points: 0,
    latePenalty: 0,  // Total de pontos perdidos por atraso (negativo)
    aproveitamento: 0
  };

  matches.forEach(match => {
    const teamA = match.teamA || [];
    const teamB = match.teamB || [];
    const allPlayers = [...teamA, ...teamB];

    if (!allPlayers.includes(playerId)) return;

    stats.matches++;
    stats.attendance++;

    const isTeamA = teamA.includes(playerId);
    const playerTeam = isTeamA ? 'A' : 'B';
    const opponentTeam = isTeamA ? 'B' : 'A';

    const goalsA = (match.goals || []).filter(g => g.team === 'A').length;
    const goalsB = (match.goals || []).filter(g => g.team === 'B').length;

    const teamGoals = isTeamA ? goalsA : goalsB;
    const opponentGoals = isTeamA ? goalsB : goalsA;

    stats.goalsFor += teamGoals;
    stats.goalsAgainst += opponentGoals;

    // Determinar resultado do jogo para este jogador
    let matchPoints = 0;
    let matchResult = 'loss'; // 'win', 'draw', 'loss'

    if (teamGoals > opponentGoals) {
      stats.wins++;
      matchPoints = pointsConfig.win;
      matchResult = 'win';
    } else if (teamGoals === opponentGoals) {
      stats.draws++;
      matchPoints = pointsConfig.draw;
      matchResult = 'draw';
    } else {
      stats.losses++;
      matchPoints = pointsConfig.loss;
      matchResult = 'loss';
    }

    // Ponto de participação (fixo, não perdido por atraso)
    stats.points += pointsConfig.participation;

    // Gols do jogador
    const playerGoals = (match.goals || []).filter(g => g.playerId === playerId);
    stats.goals += playerGoals.length;

    // Assistências
    const playerAssists = (match.goals || []).filter(g => g.assistId === playerId);
    stats.assists += playerAssists.length;

    // Cartões
    const playerCards = (match.cards || []).filter(c => c.playerId === playerId);
    const yellows = playerCards.filter(c => c.type === 'yellow').length;
    const blues = playerCards.filter(c => c.type === 'blue').length;
    const reds = playerCards.filter(c => c.type === 'red').length;

    stats.yellowCards += yellows;
    stats.blueCards += blues;
    stats.redCards += reds;

    // Pontuação dos cartões (amarelo não pontua)
    stats.points += blues * pointsConfig.blueCard;
    stats.points += reds * pointsConfig.redCard;

    // Atrasos
    const playerLates = (match.lates || []).filter(l => l.playerId === playerId);
    const lateCount = playerLates.length;
    stats.lates += lateCount;

    // Convidados trazidos pelo jogador
    const playerGuests = (match.guests || []).filter(g => g.playerId === playerId);
    stats.guests += playerGuests.length;
    stats.points += playerGuests.length * pointsConfig.guest;

    // REGRA DE ATRASO: Se atrasou, perde os pontos do jogo (vitória/empate)
    // mas mantém o ponto de participação (+1)
    if (lateCount > 0) {
      // O jogador perde os pontos que ganhou com o resultado do jogo
      // Se ganhou: perde 3 pts | Se empatou: perde 1 pt | Se perdeu: perde 0 pt
      const lostPoints = matchPoints;
      stats.points -= lostPoints;
      stats.latePenalty -= lostPoints; // Acumula para exibição (negativo)
    }

    // Adicionar pontos do resultado do jogo (se não atrasou, já conta; se atrasou, zera acima)
    // Na verdade, a lógica é: sempre soma os pontos do resultado, mas se atrasou subtrai
    // Isso é equivalente a: se não atrasou, ganha os pontos; se atrasou, não ganha
    // Mas como já somamos participation acima, precisamos adicionar os pontos do resultado
    // apenas se NÃO atrasou. Se atrasou, o resultado é zero.

    // Recalculando de forma mais clara:
    // Pontos base = participação (1) + resultado (se não atrasou)
    // Se atrasou: participação (1) + 0
    // Se não atrasou: participação (1) + resultado

    // A implementação acima já fez: +participação + resultado - (se atrasou: resultado)
    // Isso resulta em: se atrasou = participação; se não = participação + resultado
    // Correto!
  });

  // Calcular aproveitamento % = (pontos ganhos / pontos possíveis) * 100
  // Pontos possíveis = jogos * (vitória_max + participação) = jogos * (3 + 1) = jogos * 4
  // Mas como há empates e derrotas, usamos: pontos ganhos / (jogos * 4) * 100
  if (stats.matches > 0) {
    const maxPossiblePoints = stats.matches * (pointsConfig.win + pointsConfig.participation);
    stats.aproveitamento = (stats.points / maxPossiblePoints) * 100;
  }

  return stats;
}

// ========================================
// AWARDS
// ========================================
function renderAwards() {
  const players = currentData.players || [];
  const matches = currentData.matches || [];
  const pointsConfig = currentData.settings?.points || getDefaultData().settings.points;

  if (players.length === 0 || matches.length === 0) {
    clearAwards();
    return;
  }

  const rankedPlayers = players.map(player => {
    const stats = calculatePlayerStats(player.id, matches, pointsConfig);
    return { ...player, ...stats };
  }).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.goals !== a.goals) return b.goals - a.goals;
    return 0;
  });

  // Campeão
  const champion = rankedPlayers[0];
  if (champion) {
    document.getElementById('championName').textContent = champion.nickname;
    document.getElementById('championStats').textContent = `${champion.points} pts | ${champion.wins}V ${champion.draws}E ${champion.losses}D | ${champion.goals} gols`;
  }

  // Artilheiro
  const topScorer = players.map(p => {
    const goals = matches.flatMap(m => m.goals || []).filter(g => g.playerId === p.id).length;
    return { ...p, totalGoals: goals };
  }).filter(p => p.totalGoals > 0).sort((a, b) => b.totalGoals - a.totalGoals)[0];

  if (topScorer) {
    document.getElementById('topScorerName').textContent = topScorer.nickname;
    document.getElementById('topScorerStats').textContent = `${topScorer.totalGoals} gol${topScorer.totalGoals !== 1 ? 's' : ''}`;
  }

  // Melhor por posição
  const positions = ['Goleiro', 'Zagueiro', 'Meia', 'Atacante'];
  const positionMap = {
    'Goleiro': { nameEl: 'bestGKName', statsEl: 'bestGKStats' },
    'Zagueiro': { nameEl: 'bestDefName', statsEl: 'bestDefStats' },
    'Meia': { nameEl: 'bestMidName', statsEl: 'bestMidStats' },
    'Atacante': { nameEl: 'bestFwdName', statsEl: 'bestFwdStats' }
  };

  positions.forEach(pos => {
    const best = rankedPlayers.filter(p => p.position === pos)[0];
    const els = positionMap[pos];
    if (best && els) {
      document.getElementById(els.nameEl).textContent = best.nickname;
      document.getElementById(els.statsEl).textContent = `${best.points} pts | ${best.goals} gols | ${best.assists} assist`;
    } else if (els) {
      document.getElementById(els.nameEl).textContent = '—';
      document.getElementById(els.statsEl).textContent = '—';
    }
  });
}

function clearAwards() {
  document.getElementById('championName').textContent = '—';
  document.getElementById('championStats').textContent = '—';
  document.getElementById('topScorerName').textContent = '—';
  document.getElementById('topScorerStats').textContent = '—';
  ['bestGK', 'bestDef', 'bestMid', 'bestFwd'].forEach(id => {
    document.getElementById(`${id}Name`).textContent = '—';
    document.getElementById(`${id}Stats`).textContent = '—';
  });
}

// ========================================
// SETTINGS
// ========================================
function loadSettings() {
  const settings = currentData.settings || getDefaultData().settings;
  document.getElementById('settingTeamName').value = settings.teamName || 'Pelada do Quebra';

  const points = settings.points || getDefaultData().settings.points;
  document.getElementById('pointsWin').value = points.win;
  document.getElementById('pointsDraw').value = points.draw;
  document.getElementById('pointsLoss').value = points.loss;
  document.getElementById('pointsParticipation').value = points.participation;
  document.getElementById('pointsGuest').value = points.guest;
  document.getElementById('pointsBlueCard').value = points.blueCard;
  document.getElementById('pointsRedCard').value = points.redCard;
}

async function saveSettings() {
  const settings = {
    teamName: document.getElementById('settingTeamName').value.trim() || 'Pelada do Quebra',
    points: {
      win: parseInt(document.getElementById('pointsWin').value) || 3,
      draw: parseInt(document.getElementById('pointsDraw').value) || 1,
      loss: parseInt(document.getElementById('pointsLoss').value) || 0,
      participation: parseInt(document.getElementById('pointsParticipation').value) || 1,
      guest: parseInt(document.getElementById('pointsGuest').value) || 1,
      blueCard: parseInt(document.getElementById('pointsBlueCard').value) || -5,
      redCard: parseInt(document.getElementById('pointsRedCard').value) || -10
    }
  };

  try {
    await window.api.updateSettings(settings);
    loadSettings();
    renderRanking();
    renderAwards();
    alert('Configurações salvas com sucesso!');
  } catch (error) {
    console.error('Erro ao salvar configurações:', error);
    alert('Erro ao salvar configurações');
  }
}

// ========================================
// DATA EXPORT/IMPORT
// ========================================
function exportData() {
  const dataStr = JSON.stringify(currentData, null, 2);
  const blob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `pelada-quebra-backup-${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importData(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async (event) => {
    try {
      const data = JSON.parse(event.target.result);
      await window.api.saveData(data);
      currentData = data;
      loadSettings();
      updateDashboard();
      renderPlayersTable();
      renderMatchesTable();
      renderRanking();
      renderAwards();
      alert('Dados importados com sucesso!');
    } catch (error) {
      console.error('Erro ao importar:', error);
      alert('Arquivo inválido');
    }
    e.target.value = '';
  };
  reader.readAsText(file);
}

function confirmClearData() {
  showConfirmModal(
    'Limpar Todos os Dados?',
    '⚠️ ATENÇÃO: Esta ação excluirá TODOS os jogadores, partidas, configurações e histórico. Não pode ser desfeita!',
    async () => {
      await window.api.saveData(getDefaultData());
      currentData = getDefaultData();
      loadSettings();
      updateDashboard();
      renderPlayersTable();
      renderMatchesTable();
      renderRanking();
      renderAwards();
      alert('Todos os dados foram limpos');
    }
  );
}

// ========================================
// CONFIRM MODAL
// ========================================
function showConfirmModal(title, message, onConfirm) {
  const modal = document.getElementById('confirmModal');
  document.getElementById('confirmMessage').innerHTML = `<strong>${title}</strong><p style="margin-top: 12px; color: var(--text-secondary);">${message}</p>`;

  const confirmBtn = document.getElementById('confirmActionBtn');
  const cancelBtn = document.getElementById('cancelConfirmBtn');
  const closeBtn = document.getElementById('closeConfirmModal');

  const cleanup = () => {
    modal.classList.remove('active');
    confirmBtn.removeEventListener('click', handleConfirm);
    cancelBtn.removeEventListener('click', handleCancel);
    closeBtn.removeEventListener('click', handleCancel);
  };

  const handleConfirm = async () => {
    cleanup();
    await onConfirm();
  };

  const handleCancel = () => cleanup();

  confirmBtn.addEventListener('click', handleConfirm);
  cancelBtn.addEventListener('click', handleCancel);
  closeBtn.addEventListener('click', handleCancel);

  modal.classList.add('active');
}

// ========================================
// UTILITIES
// ========================================
function getPlayerNames(playerIds) {
  return playerIds.map(id => {
    const player = currentData.players.find(p => p.id === id);
    return player ? player.nickname || player.name : 'Desconhecido';
  });
}

function getPositionIcon(position) {
  const icons = {
    'Goleiro': '🥅',
    'Zagueiro': '🛡️',
    'Meia': '🎯',
    'Atacante': '🚀'
  };
  return icons[position] || '';
}

function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Make functions globally available for onclick handlers
window.openPlayerModal = openPlayerModal;
window.openMatchModal = openMatchModal;
window.confirmDeletePlayer = confirmDeletePlayer;
window.confirmDeleteMatch = confirmDeleteMatch;
window.removePlayerFromTeamSheet = removePlayerFromTeamSheet;
window.changeGoals = changeGoals;
window.setGoals = setGoals;
window.toggleBlueCard = toggleBlueCard;
window.toggleRedCard = toggleRedCard;
window.toggleLate = toggleLate;
window.toggleGuest = toggleGuest;
window.updateGuestName = updateGuestName;
window.editGoal = editGoal;
window.deleteGoal = deleteGoal;
window.editCard = editCard;
window.deleteCard = deleteCard;
window.editLate = editLate;
window.deleteLate = deleteLate;
window.deleteGuest = deleteGuest;