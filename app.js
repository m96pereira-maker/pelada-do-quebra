/**
 * Pelada do Quebra - Sistema de Gestão de Futebol
 * Arquivo principal da aplicação
 * Versão 2.0
 */

// ========================================
// CONFIGURAÇÕES E CONSTANTES
// ========================================

const STORAGE_KEY = 'pelada_quebra_data';
const BACKUP_VERSION = '2.0';

const POSICOES = ['Goleiro', 'Zagueiro', 'Cabeça de Área', 'Lateral', 'Meia', 'Atacante'];

// Hierarquia tática para ordenação: Goleiro, Zagueiro, Lateral, Cabeça de Área, Meia, Atacante
const POSICAO_ORDEM = {
    'Goleiro': 1,
    'Zagueiro': 2,
    'Lateral': 3,
    'Cabeça de Área': 4,
    'Meia': 5,
    'Atacante': 6
};

const POSICAO_ICONS = {
    'Goleiro': 'fa-hands',
    'Zagueiro': 'fa-shield-alt',
    'Cabeça de Área': 'fa-shield-halved',
    'Lateral': 'fa-person-running',
    'Meia': 'fa-running',
    'Atacante': 'fa-crosshairs'
};
const POSICAO_COLORS = {
    'Goleiro': 'info',
    'Zagueiro': 'success',
    'Cabeça de Área': 'primary',
    'Lateral': 'warning',
    'Meia': 'secondary',
    'Atacante': 'danger'
};

// Critérios de pontuação padrão (personalizáveis) - Regras Oficiais Pelada do Quebra
const DEFAULT_SCORING = {
    vitoria: 3,
    empate: 1,
    derrota: 0,
    // Gols e assistências não pontuam na classificação geral (apenas estatística)
    gol: 0,
    assistencia: 0,
    // Cartões (apenas Azul e Vermelho)
    cartao_azul: -5,        // Cartão Azul: -5 pontos
    cartao_vermelho: -10,   // Cartão Vermelho: -10 pontos
    // Participação
    presenca: 1,            // +1 ponto por presença (fixo, não perdido por atraso)
    atraso: 0,              // Tratamento especial: perde pts de vit/empate do jogo, mantém +1 presença
    convidado: 1,           // +1 ponto por convidado levado
    // Clean sheets não pontuam nas novas regras
    clean_sheet_goleiro: 0,
    clean_sheet_linha: 0
};

// Configurações padrão dos times
const DEFAULT_TEAM_CONFIG = {
    timeANome: 'Time A',
    timeBNome: 'Time B',
    googleDriveLink: 'https://drive.google.com/drive/folders/1roWt9Kd9-8DJdcAnd_NJ6K7jKa_9eLPO?usp=drive_link'
};

// ========================================
// ESTADO GLOBAL DA APLICAÇÃO
// ========================================

let appState = {
    jogadores: [],
    partidas: [],
    partidasSxC: [], // Partidas Solteiro x Casado (não pontuam no ranking)
    scoring: { ...DEFAULT_SCORING },
    teamConfig: { ...DEFAULT_TEAM_CONFIG },
    currentTab: 'dashboard',
    editingJogadorId: null,
    editingPartidaId: null,
    editingPartidaSxCId: null,
    selectedPlayers: [],
    timeA: [],
    timeB: [],
    naoEscalados: [],
    sumulaGols: [],
    sumulaCartoes: [],
    sumulaAtrasos: [],
    sumulaConvidados: [],
    timeAStats: [],
    timeBStats: [],
    timeAGuests: [],
    timeBGuests: [],
    // Para modal de seleção de jogadores
    selectionTeam: 'A',
    selectedPlayersForModal: [],
    // Para Solteiro x Casado
    timeSolteirosStats: [],
    timeCasadosStats: [],
    timeSolteirosGuests: [],
    timeCasadosGuests: [],
    // Para controle de alterações não salvas
    hasUnsavedChanges: false,
    lastManualSave: null
};

// ========================================
// INICIALIZAÇÃO
// ========================================

document.addEventListener('DOMContentLoaded', () => {
    // Check if we have data in localStorage to show welcome screen or go directly to app
    const hasData = localStorage.getItem(STORAGE_KEY);
    if (hasData) {
        // Try to load and check if there's actual data
        try {
            const data = JSON.parse(hasData);
            if (data.jogadores && data.jogadores.length > 0) {
                // Has data - load and show main app
                loadData();
                initEventListeners();
                renderCurrentTab();
                updateDashboard();
                hideWelcomeScreen();
                showToast('Bem-vindo à Pelada do Quebra!', 'success');
                return;
            }
        } catch (e) {
            // Invalid data, show welcome screen
        }
    }

    // No data - show welcome screen
    initEventListeners();
    showWelcomeScreen();
});

// ========================================
// PERSISTÊNCIA DE DADOS (localStorage)
// ========================================

function loadData() {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
            const data = JSON.parse(stored);
            // Ensure existing players have ativo field defaulting to true
            appState.jogadores = (data.jogadores || []).map(j => ({ ...j, ativo: j.ativo !== false }));
            appState.partidas = data.partidas || [];
            appState.partidasSxC = data.partidasSxC || [];
            appState.scoring = { ...DEFAULT_SCORING, ...(data.scoring || {}) };
            appState.teamConfig = { ...DEFAULT_TEAM_CONFIG, ...(data.teamConfig || {}) };
            appState.lastBackup = data.lastBackup || null;
            updateLastBackupDisplay();
            updateTeamConfigInputs();
        }
        // Initialize unsaved changes flag (loaded data is considered saved)
        appState.hasUnsavedChanges = false;
        // Initialize save button state after loading
        updateSaveButtonState();
    } catch (e) {
        console.error('Erro ao carregar dados:', e);
        showToast('Erro ao carregar dados salvos', 'error');
    }
}

function saveData() {
    try {
        const data = {
            version: BACKUP_VERSION,
            jogadores: appState.jogadores,
            partidas: appState.partidas,
            partidasSxC: appState.partidasSxC,
            scoring: appState.scoring,
            teamConfig: appState.teamConfig,
            lastBackup: new Date().toISOString()
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        updateLastBackupDisplay();
        // Note: We don't clear hasUnsavedChanges here - that only happens on manual save
    } catch (e) {
        console.error('Erro ao salvar dados:', e);
        showToast('Erro ao salvar dados', 'error');
    }
}

function markUnsavedChanges() {
    appState.hasUnsavedChanges = true;
    updateSaveButtonState();
}

function updateSaveButtonState() {
    const btn = document.getElementById('btnSaveSidebar');
    if (btn) {
        if (appState.hasUnsavedChanges) {
            btn.classList.add('has-changes');
        } else {
            btn.classList.remove('has-changes');
        }
    }
}

function clearUnsavedChanges() {
    appState.hasUnsavedChanges = false;
    appState.lastManualSave = new Date().toISOString();
    updateSaveButtonState();
}

function updateTeamConfigInputs() {
    const inputA = document.getElementById('configTimeANome');
    const inputB = document.getElementById('configTimeBNome');
    const inputDrive = document.getElementById('configGoogleDriveLink');
    if (inputA) inputA.value = appState.teamConfig.timeANome || 'Time A';
    if (inputB) inputB.value = appState.teamConfig.timeBNome || 'Time B';
    if (inputDrive) inputDrive.value = appState.teamConfig.googleDriveLink || '';
}

function exportData() {
    const data = {
        version: BACKUP_VERSION,
        exportDate: new Date().toISOString(),
        jogadores: appState.jogadores,
        partidas: appState.partidas,
        partidasSxC: appState.partidasSxC,
        scoring: appState.scoring,
        teamConfig: appState.teamConfig
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pelada-quebra-backup-${formatDateForFile(new Date())}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast('Backup exportado com sucesso!', 'success');
}

function importData(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);

            // Validação básica
            if (!data.jogadores || !data.partidas) {
                throw new Error('Arquivo de backup inválido');
            }

            // Confirmação antes de sobrescrever
            if (appState.jogadores.length > 0 || appState.partidas.length > 0) {
                showConfirm(
                    'Importar Backup',
                    'Isso substituirá todos os dados atuais. Deseja continuar?',
                    () => {
                        applyImportedData(data);
                    }
                );
            } else {
                applyImportedData(data);
            }
        } catch (err) {
            console.error('Erro ao importar:', err);
            showToast('Erro ao importar backup: ' + err.message, 'error');
        }
    };
    reader.readAsText(file);
}

function applyImportedData(data) {
    // Ensure existing players have ativo field defaulting to true
    appState.jogadores = (data.jogadores || []).map(j => ({ ...j, ativo: j.ativo !== false }));
    appState.partidas = data.partidas || [];
    appState.partidasSxC = data.partidasSxC || [];
    appState.scoring = { ...DEFAULT_SCORING, ...(data.scoring || {}) };
    appState.teamConfig = { ...DEFAULT_TEAM_CONFIG, ...(data.teamConfig || {}) };
    markUnsavedChanges();
    saveData();
    renderCurrentTab();
    updateDashboard();
    updateTeamConfigInputs();
    showToast('Backup importado com sucesso!', 'success');
}

function clearAllData() {
    showConfirm(
        'Limpar Todos os Dados',
        '⚠️ ATENÇÃO: Esta ação apagará TODOS os jogadores, partidas, partidas SxC e configurações permanentemente. Não é possível desfazer. Tem certeza absoluta?',
        () => {
            showConfirm(
                'Confirmação Final',
                'Última chance: todos os dados serão perdidos para sempre. Confirmar?',
                () => {
                    localStorage.removeItem(STORAGE_KEY);
                    appState.jogadores = [];
                    appState.partidas = [];
                    appState.partidasSxC = [];
                    appState.scoring = { ...DEFAULT_SCORING };
                    markUnsavedChanges();
                    renderCurrentTab();
                    updateDashboard();
                    showToast('Todos os dados foram apagados', 'warning');
                }
            );
        }
    );
}

function updateLastBackupDisplay() {
    const el = document.getElementById('lastBackup');
    if (el) {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored) {
                const data = JSON.parse(stored);
                if (data.lastBackup) {
                    el.textContent = formatDateTime(new Date(data.lastBackup));
                    return;
                }
            }
        } catch (e) {}
        el.textContent = 'Nunca';
    }
}

function saveTeamConfig() {
    const timeANome = document.getElementById('configTimeANome')?.value.trim() || 'Time A';
    const timeBNome = document.getElementById('configTimeBNome')?.value.trim() || 'Time B';
    const googleDriveLink = document.getElementById('configGoogleDriveLink')?.value.trim() || '';

    appState.teamConfig.timeANome = timeANome;
    appState.teamConfig.timeBNome = timeBNome;
    appState.teamConfig.googleDriveLink = googleDriveLink;

    markUnsavedChanges();
    saveData();
    showToast('Configurações salvas com sucesso!', 'success');

    // Atualizar a interface se estiver na aba de partidas
    if (appState.currentTab === 'partidas') {
        renderPartidas();
    }
    // Atualizar modal de partida se estiver aberto
    if (document.getElementById('modalPartida')?.classList.contains('active')) {
        renderTeamStats();
    }
}

// ========================================
// EVENT LISTENERS
// ========================================

function initEventListeners() {
    // Welcome Screen Events
    document.getElementById('seasonFileInput')?.addEventListener('change', handleSeasonFileSelect);
    document.getElementById('fileUploadArea')?.addEventListener('click', (e) => {
        // Don't trigger if clicking on buttons inside preview
        if (!e.target.closest('#btnLoadSeason') && !e.target.closest('#btnChangeFile')) {
            document.getElementById('seasonFileInput')?.click();
        }
    });
    document.getElementById('fileUploadArea')?.addEventListener('dragover', handleDragOver);
    document.getElementById('fileUploadArea')?.addEventListener('dragleave', handleDragLeave);
    document.getElementById('fileUploadArea')?.addEventListener('drop', handleFileDrop);
    document.getElementById('btnLoadSeason')?.addEventListener('click', loadSelectedSeason);
    document.getElementById('btnChangeFile')?.addEventListener('click', clearFileSelection);
    document.getElementById('btnCreateNewSeason')?.addEventListener('click', openNovaTemporadaModal);

    // Nova Temporada Modal
    document.getElementById('closeModalNovaTemporada')?.addEventListener('click', closeNovaTemporadaModal);
    document.getElementById('cancelNovaTemporada')?.addEventListener('click', closeNovaTemporadaModal);
    document.getElementById('formNovaTemporada')?.addEventListener('submit', createNovaTemporada);
    document.getElementById('modalNovaTemporada')?.querySelector('.modal-overlay')?.addEventListener('click', closeNovaTemporadaModal);

    // Exit Confirmation Modal
    document.getElementById('btnSaveAndExit')?.addEventListener('click', saveAndExit);
    document.getElementById('btnExitWithoutSave')?.addEventListener('click', exitWithoutSave);
    document.getElementById('btnCancelExit')?.addEventListener('click', closeExitConfirmModal);
    document.getElementById('modalSairConfirm')?.querySelector('.modal-overlay')?.addEventListener('click', closeExitConfirmModal);

    // Sidebar Save/Exit Buttons
    document.getElementById('btnSaveSidebar')?.addEventListener('click', handleSidebarSave);
    document.getElementById('btnExitSidebar')?.addEventListener('click', handleSidebarExit);

    // Navegação por abas
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Mobile menu toggle
    document.getElementById('mobileMenuToggle')?.addEventListener('click', toggleMobileMenu);

    // Fechar menu ao clicar fora (mobile)
    document.addEventListener('click', (e) => {
        const sidebar = document.getElementById('sidebar');
        const toggle = document.getElementById('mobileMenuToggle');
        if (window.innerWidth <= 768 && sidebar.classList.contains('open') &&
            !sidebar.contains(e.target) && !toggle.contains(e.target)) {
            sidebar.classList.remove('open');
        }
    });

    // Botões do Dashboard
    document.getElementById('btnNovaPartida')?.addEventListener('click', () => switchTab('partidas', true));
    document.getElementById('btnAgendarPartida')?.addEventListener('click', () => switchTab('partidas', true));
    document.getElementById('btnPrimeiraPartida')?.addEventListener('click', () => openPartidaModal());

    // Sub-tabs Jogadores / Convidados
    document.querySelectorAll('.match-tab-btn[data-jogador-tab]').forEach(btn => {
        btn.addEventListener('click', () => switchJogadorTab(btn.dataset.jogadorTab));
    });

    // Jogadores
    document.getElementById('btnNovoJogador')?.addEventListener('click', () => openJogadorModal());
    document.getElementById('btnPrimeiroJogador')?.addEventListener('click', () => openJogadorModal());
    document.getElementById('btnExportarJogadoresPNG')?.addEventListener('click', exportJogadoresPNG);
    document.getElementById('searchJogadores')?.addEventListener('input', debounce(renderJogadores, 300));
    document.getElementById('filterPosicao')?.addEventListener('change', renderJogadores);
    document.getElementById('filterStatus')?.addEventListener('change', renderJogadores);

    // Partidas
    document.getElementById('btnCriarPartida')?.addEventListener('click', () => openPartidaModal());

    // Solteiro x Casado
    document.getElementById('btnCriarPartidaSxC')?.addEventListener('click', () => openPartidaSxCModal());
    document.getElementById('btnPrimeiraPartidaSxC')?.addEventListener('click', () => openPartidaSxCModal());
    document.getElementById('btnExportarSolteiroCasadoPNG')?.addEventListener('click', exportSolteiroCasadoPNG);

    // Classificação
    document.getElementById('btnAtualizarClassificacao')?.addEventListener('click', () => {
        renderClassificacao();
        showToast('Classificação atualizada', 'success');
    });
    document.getElementById('btnExportarClassificacaoPNG')?.addEventListener('click', exportClassificacaoPNG);

    // Artilharia
    document.getElementById('btnExportarArtilhariaPNG')?.addEventListener('click', exportArtilhariaPNG);

    // Premiação
    document.getElementById('btnExportarPremiacaoPNG')?.addEventListener('click', exportPremiacaoPNG);

    // Partidas
    document.getElementById('btnExportarPartidasPDF')?.addEventListener('click', exportPartidasPDF);

    // Configurações
    document.getElementById('btnExportar')?.addEventListener('click', exportData);
    document.getElementById('btnImportar')?.addEventListener('change', (e) => {
        if (e.target.files[0]) {
            importData(e.target.files[0]);
            e.target.value = '';
        }
    });
    document.getElementById('btnLimparDados')?.addEventListener('click', clearAllData);
    document.getElementById('btnSalvarNomesTimes')?.addEventListener('click', saveTeamConfig);
    document.getElementById('btnSalvarGoogleDriveLink')?.addEventListener('click', saveTeamConfig);

    // Modal Jogador
    document.getElementById('closeModalJogador')?.addEventListener('click', closeJogadorModal);
    document.getElementById('cancelJogador')?.addEventListener('click', closeJogadorModal);
    document.getElementById('formJogador')?.addEventListener('submit', saveJogador);
    document.getElementById('modalJogador')?.querySelector('.modal-overlay')?.addEventListener('click', closeJogadorModal);

    // Modal Partida
    document.getElementById('closeModalPartida')?.addEventListener('click', closePartidaModal);
    document.getElementById('cancelPartida')?.addEventListener('click', closePartidaModal);
    document.getElementById('formPartida')?.addEventListener('submit', savePartida);
    document.getElementById('modalPartida')?.querySelector('.modal-overlay')?.addEventListener('click', closePartidaModal);

    // Modal Partida Solteiro x Casado
    document.getElementById('closeModalPartidaSxC')?.addEventListener('click', closePartidaSxCModal);
    document.getElementById('cancelPartidaSxC')?.addEventListener('click', closePartidaSxCModal);
    document.getElementById('formPartidaSxC')?.addEventListener('submit', savePartidaSxC);
    document.getElementById('modalPartidaSxC')?.querySelector('.modal-overlay')?.addEventListener('click', closePartidaSxCModal);

    // Modal Mesclar Convidados
    document.getElementById('modalMesclarConvidados')?.querySelector('.modal-overlay')?.addEventListener('click', closeModalMesclarConvidados);

    // Botões de adicionar jogador aos times (nova interface - abre modal de seleção)
    document.getElementById('btnAddPlayerTimeA')?.addEventListener('click', () => openSelecaoJogadoresModal('A'));
    document.getElementById('btnAddPlayerTimeB')?.addEventListener('click', () => openSelecaoJogadoresModal('B'));

    // Botões de adicionar convidado avulso aos times
    document.getElementById('btnAddGuestTimeA')?.addEventListener('click', () => addGuestToTeam('A'));
    document.getElementById('btnAddGuestTimeB')?.addEventListener('click', () => addGuestToTeam('B'));

    // Botões de adicionar jogador aos times Solteiro x Casado
    document.getElementById('btnAddPlayerSolteiros')?.addEventListener('click', () => openSelecaoJogadoresModalSxC('Solteiros'));
    document.getElementById('btnAddPlayerCasados')?.addEventListener('click', () => openSelecaoJogadoresModalSxC('Casados'));

    // Botões de adicionar convidado avulso aos times Solteiro x Casado
    document.getElementById('btnAddGuestSolteiros')?.addEventListener('click', () => addGuestToTeamSxC('Solteiros'));
    document.getElementById('btnAddGuestCasados')?.addEventListener('click', () => addGuestToTeamSxC('Casados'));

    // Modal Seleção Jogadores
    document.getElementById('closeModalSelecao')?.addEventListener('click', closeSelecaoJogadoresModal);
    document.getElementById('cancelSelecao')?.addEventListener('click', closeSelecaoJogadoresModal);
    document.getElementById('modalSelecaoJogadores')?.querySelector('.modal-overlay')?.addEventListener('click', closeSelecaoJogadoresModal);
    document.getElementById('confirmSelecao')?.addEventListener('click', () => {
        // Determine which confirm function to call based on selection team
        if (appState.selectionTeam === 'Solteiros' || appState.selectionTeam === 'Casados') {
            confirmSelecaoJogadoresSxC();
        } else {
            confirmSelecaoJogadores();
        }
    });
    document.getElementById('searchSelecaoJogadores')?.addEventListener('input', debounce(() => {
        if (appState.selectionTeam === 'Solteiros' || appState.selectionTeam === 'Casados') {
            renderSelecaoJogadoresSxC();
        } else {
            renderSelecaoJogadores();
        }
    }, 300));

    // Modal Pós-Salvamento
    document.getElementById('closeModalPostSave')?.addEventListener('click', closePostSaveModal);
    document.getElementById('btnClosePostSave')?.addEventListener('click', closePostSaveModal);
    document.getElementById('modalPostSave')?.querySelector('.modal-overlay')?.addEventListener('click', closePostSaveModal);
    document.getElementById('btnOpenGoogleDrive')?.addEventListener('click', openGoogleDriveLink);

    // Modal Confirm
    document.getElementById('confirmCancel')?.addEventListener('click', closeConfirmModal);
    document.getElementById('confirmOk')?.addEventListener('click', () => {
        if (window.confirmCallback) {
            window.confirmCallback();
            window.confirmCallback = null;
        }
        closeConfirmModal();
    });
    document.getElementById('modalConfirm')?.querySelector('.modal-overlay')?.addEventListener('click', closeConfirmModal);

    // Teclas de atalho
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeJogadorModal();
            closePartidaModal();
            closeConfirmModal();
            closeSelecaoJogadoresModal();
            closeNovaTemporadaModal();
            closeExitConfirmModal();
            closePostSaveModal();
            closeModalMesclarConvidados();
        }
    });
}

// ========================================
// WELCOME SCREEN FUNCTIONS
// ========================================

function showWelcomeScreen() {
    document.getElementById('welcomeOverlay')?.classList.remove('hidden');
    document.getElementById('sidebar')?.classList.add('hidden');
    document.getElementById('mainContent')?.classList.add('hidden');
}

function hideWelcomeScreen() {
    document.getElementById('welcomeOverlay')?.classList.add('hidden');
    document.getElementById('sidebar')?.classList.remove('hidden');
    document.getElementById('mainContent')?.classList.remove('hidden');
    // Initialize save button state
    updateSaveButtonState();
}

function handleSeasonFileSelect(e) {
    const file = e.target.files[0];
    if (file) {
        previewSeasonFile(file);
    }
}

function handleDragOver(e) {
    e.preventDefault();
    e.stopPropagation();
    document.getElementById('uploadPlaceholder')?.classList.add('drag-over');
}

function handleDragLeave(e) {
    e.preventDefault();
    e.stopPropagation();
    document.getElementById('uploadPlaceholder')?.classList.remove('drag-over');
}

function handleFileDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    document.getElementById('uploadPlaceholder')?.classList.remove('drag-over');

    const file = e.dataTransfer.files[0];
    if (file && file.type === 'application/json') {
        document.getElementById('seasonFileInput').files = e.dataTransfer.files;
        previewSeasonFile(file);
    } else {
        showToast('Por favor, selecione um arquivo .json válido', 'error');
    }
}

function previewSeasonFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);

            // Validate file structure
            if (!data.jogadores || !data.partidas) {
                throw new Error('Arquivo de backup inválido');
            }

            // Show preview
            document.getElementById('uploadPlaceholder').style.display = 'none';
            document.getElementById('filePreview').style.display = 'block';

            document.getElementById('previewFileName').textContent = file.name;
            document.getElementById('previewSeason').textContent = `Temporada: ${data.jogadores.length > 0 ? 'Com dados' : 'Vazia'}`;
            document.getElementById('previewYear').textContent = `Jogadores: ${data.jogadores.length} | Partidas: ${data.partidas.length}`;

            // Store file data for loading
            window.selectedSeasonFile = data;

        } catch (err) {
            console.error('Erro ao ler arquivo:', err);
            showToast('Erro ao ler arquivo: ' + err.message, 'error');
            clearFileSelection();
        }
    };
    reader.readAsText(file);
}

function clearFileSelection() {
    document.getElementById('seasonFileInput').value = '';
    document.getElementById('uploadPlaceholder').style.display = 'flex';
    document.getElementById('filePreview').style.display = 'none';
    window.selectedSeasonFile = null;
    document.getElementById('uploadPlaceholder').classList.remove('drag-over');
}

function loadSelectedSeason() {
    if (!window.selectedSeasonFile) {
        showToast('Nenhum arquivo selecionado', 'warning');
        return;
    }

    // Confirm if there's existing data
    if (appState.jogadores.length > 0 || appState.partidas.length > 0) {
        showConfirm(
            'Carregar Temporada',
            'Isso substituirá todos os dados atuais. Deseja continuar?',
            () => applyLoadedSeason(window.selectedSeasonFile)
        );
    } else {
        applyLoadedSeason(window.selectedSeasonFile);
    }
}

function applyLoadedSeason(data) {
    // Ensure existing players have ativo field defaulting to true
    appState.jogadores = (data.jogadores || []).map(j => ({ ...j, ativo: j.ativo !== false }));
    appState.partidas = data.partidas || [];
    appState.partidasSxC = data.partidasSxC || [];
    appState.scoring = { ...DEFAULT_SCORING, ...(data.scoring || {}) };
    appState.teamConfig = { ...DEFAULT_TEAM_CONFIG, ...(data.teamConfig || {}) };

    markUnsavedChanges();
    saveData();
    clearFileSelection();
    hideWelcomeScreen();
    renderCurrentTab();
    updateDashboard();
    updateTeamConfigInputs();
    showToast('Temporada carregada com sucesso!', 'success');
}

function openNovaTemporadaModal() {
    const modal = document.getElementById('modalNovaTemporada');
    const form = document.getElementById('formNovaTemporada');
    form.reset();

    // Set default year to current year
    document.getElementById('novaTemporadaAno').value = new Date().getFullYear();
    document.getElementById('novaTemporadaNome').focus();

    modal.classList.add('active');
}

function closeNovaTemporadaModal() {
    document.getElementById('modalNovaTemporada')?.classList.remove('active');
}

function createNovaTemporada(e) {
    e.preventDefault();

    const nome = document.getElementById('novaTemporadaNome').value.trim();
    const ano = parseInt(document.getElementById('novaTemporadaAno').value);

    if (!nome || !ano) {
        showToast('Preencha todos os campos', 'error');
        return;
    }

    // Initialize with empty data but with the season name
    appState.jogadores = [];
    appState.partidas = [];
    appState.partidasSxC = [];
    appState.scoring = { ...DEFAULT_SCORING };
    appState.teamConfig = { ...DEFAULT_TEAM_CONFIG };

    markUnsavedChanges();
    saveData();
    closeNovaTemporadaModal();
    hideWelcomeScreen();
    renderCurrentTab();
    updateDashboard();
    updateTeamConfigInputs();
    showToast(`Temporada "${nome}" criada com sucesso!`, 'success');
}

// ========================================
// SIDEBAR SAVE/EXIT FUNCTIONS
// ========================================

function handleSidebarSave() {
    saveData();
    clearUnsavedChanges();
    // Trigger download of JSON backup
    exportData();
    // Show post-save modal
    showPostSaveModal(false);
}

function handleSidebarExit() {
    // Check if there are unsaved changes
    const hasChanges = appState.jogadores.length > 0 || appState.partidas.length > 0 || appState.partidasSxC.length > 0;

    if (hasChanges) {
        openExitConfirmModal();
    } else {
        exitWithoutSave();
    }
}

function openExitConfirmModal() {
    document.getElementById('modalSairConfirm')?.classList.add('active');
}

function closeExitConfirmModal() {
    document.getElementById('modalSairConfirm')?.classList.remove('active');
}

function saveAndExit() {
    saveData();
    exportData();
    closeExitConfirmModal();
    // Show post-save modal with exit flag
    showPostSaveModal(true);
}

function exitWithoutSave() {
    closeExitConfirmModal();
    performExit();
}

function performExit() {
    // Reset app state
    appState.jogadores = [];
    appState.partidas = [];
    appState.partidasSxC = [];
    appState.scoring = { ...DEFAULT_SCORING };
    appState.teamConfig = { ...DEFAULT_TEAM_CONFIG };
    appState.editingJogadorId = null;
    appState.editingPartidaId = null;
    appState.editingPartidaSxCId = null;
    appState.hasUnsavedChanges = false;

    // Show welcome screen
    showWelcomeScreen();
    clearFileSelection();

    // Reset current tab to dashboard
    appState.currentTab = 'dashboard';
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === 'dashboard');
    });
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.toggle('active', content.id === 'tab-dashboard');
    });

    // Update save button state
    updateSaveButtonState();

    showToast('Você saiu do sistema. Dados salvos no localStorage.', 'info');
}

// ========================================
// POST-SAVE MODAL FUNCTIONS
// ========================================

function showPostSaveModal(isExit = false) {
    const modal = document.getElementById('modalPostSave');
    const driveSection = document.getElementById('postSaveDriveSection');
    const driveBtn = document.getElementById('btnOpenGoogleDrive');
    const driveHint = document.getElementById('postSaveDriveHint');
    const closeBtn = document.getElementById('btnClosePostSave');

    // Store exit flag on the modal for later use
    modal.dataset.isExit = isExit;

    // Check if Google Drive link is configured
    const driveLink = appState.teamConfig.googleDriveLink;

    if (driveLink && driveLink.trim() !== '') {
        driveBtn.style.display = 'inline-flex';
        driveHint.style.display = 'none';
        // Update button click handler to use current link
        driveBtn.onclick = () => window.open(driveLink, '_blank');
    } else {
        driveBtn.style.display = 'none';
        driveHint.style.display = 'block';
    }

    // Update close button text based on context
    if (isExit) {
        closeBtn.innerHTML = '<i class="fas fa-sign-out-alt"></i> Fechar e Sair';
    } else {
        closeBtn.innerHTML = '<i class="fas fa-check"></i> Fechar / Concluir';
    }

    modal.classList.add('active');
}

function closePostSaveModal() {
    const modal = document.getElementById('modalPostSave');
    const isExit = modal.dataset.isExit === 'true';
    modal.classList.remove('active');

    if (isExit) {
        performExit();
    }
}

function openGoogleDriveLink() {
    const driveLink = appState.teamConfig.googleDriveLink;
    if (driveLink && driveLink.trim() !== '') {
        window.open(driveLink, '_blank');
    } else {
        showToast('Configure o link do Google Drive nas Configurações primeiro', 'warning');
    }
}

// ========================================
// NAVEGAÇÃO E ABAS
// ========================================

function switchTab(tabName, forceNew = false) {
    // Atualizar botões da sidebar
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabName);
    });

    // Atualizar conteúdo
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.toggle('active', content.id === `tab-${tabName}`);
    });

    appState.currentTab = tabName;
    renderCurrentTab();

    // Fechar menu mobile
    document.getElementById('sidebar')?.classList.remove('open');
}

// Sub-tabs dentro da aba Jogadores
function switchJogadorTab(tabName) {
    document.querySelectorAll('.match-tab-btn[data-jogador-tab]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.jogadorTab === tabName);
    });
    document.querySelectorAll('.jogador-tab-content').forEach(content => {
        content.classList.toggle('active', content.id === `jogadorTab${tabName.charAt(0).toUpperCase() + tabName.slice(1)}`);
    });

    // Renderizar conteúdo específico da sub-aba
    if (tabName === 'convidados') {
        renderConvidados();
    } else {
        renderJogadores();
    }
}

function toggleMobileMenu() {
    document.getElementById('sidebar')?.classList.toggle('open');
}

function renderCurrentTab() {
    switch (appState.currentTab) {
        case 'dashboard':
            updateDashboard();
            break;
        case 'jogadores':
            renderJogadores();
            break;
        case 'partidas':
            renderPartidas();
            break;
        case 'solteiroxcasado':
            renderPartidasSxC();
            break;
        case 'classificacao':
            renderClassificacao();
            renderScoringCriteria();
            break;
        case 'artilharia':
            renderArtilharia();
            break;
        case 'premiacao':
            renderPremiacao();
            break;
        case 'configuracoes':
            updateTeamConfigInputs();
            break;
    }
}

function switchSumulaTab(tab) {
    document.querySelectorAll('.sumula-tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.sumula === tab);
    });
    document.querySelectorAll('.sumula-content').forEach(content => {
        content.classList.toggle('active', content.id === `sumula${tab.charAt(0).toUpperCase() + tab.slice(1)}`);
    });
}

// ========================================
// DASHBOARD
// ========================================

function updateDashboard() {
    // Total de jogadores (apenas ativos)
    document.getElementById('statTotalJogadores').textContent = appState.jogadores.filter(j => j.ativo !== false).length;

    // Artilheiro
    const artilheiro = getArtilheiro();
    document.getElementById('statArtilheiro').textContent = artilheiro ? `${artilheiro.nome} (${artilheiro.gols} gols)` : '--';

    // Líder da classificação
    const classificacao = calculateClassificacao();
    const lider = classificacao.length > 0 ? classificacao[0] : null;
    document.getElementById('statLider').textContent = lider && lider.jogador ? `${lider.jogador.nome} (${lider.pontos} pts)` : '--';

    // Total de partidas
    document.getElementById('statTotalPartidas').textContent = appState.partidas.filter(p => p.status === 'finalizada').length;

    // Última partida
    renderUltimaPartida();

    // Top 5 Artilharia
    renderTop5Artilharia();

    // Top 5 Classificação
    renderTop5Classificacao();
}

function renderUltimaPartida() {
    const container = document.getElementById('ultimaPartida');
    if (!container) return;

    const ultima = appState.partidas
        .filter(p => p.status === 'finalizada')
        .sort((a, b) => new Date(b.data) - new Date(a.data))[0];

    if (!ultima) {
        container.innerHTML = `
            <div class="empty-state" style="padding: var(--spacing-xl);">
                <i class="fas fa-futbol"></i>
                <p>Nenhuma partida realizada</p>
                <button class="btn btn-primary" onclick="switchTab('partidas', true)">Criar Partida</button>
            </div>
        `;
        return;
    }

    const timeANome = ultima.timeANome || appState.teamConfig.timeANome || 'Time A';
    const timeBNome = ultima.timeBNome || appState.teamConfig.timeBNome || 'Time B';
    const placarA = ultima.placar?.timeA || 0;
    const placarB = ultima.placar?.timeB || 0;
    const dataPartida = formatDate(ultima.data);

    // Determinar vencedor
    let resultado = '';
    let resultadoClass = '';
    if (placarA > placarB) {
        resultado = `${timeANome} venceu`;
        resultadoClass = 'success';
    } else if (placarB > placarA) {
        resultado = `${timeBNome} venceu`;
        resultadoClass = 'danger';
    } else {
        resultado = 'Empate';
        resultadoClass = 'warning';
    }

    // Determinar classes de vencedor/perdedor
    let cardWinnerClass = '';
    let timeAClass = '';
    let timeBClass = '';

    if (placarA > placarB) {
        cardWinnerClass = 'winner-a';
        timeAClass = 'winner';
        timeBClass = 'loser';
    } else if (placarB > placarA) {
        cardWinnerClass = 'winner-b';
        timeAClass = 'loser';
        timeBClass = 'winner';
    } else {
        cardWinnerClass = 'draw';
    }

    container.innerHTML = `
        <div class="ultima-partida-card ${cardWinnerClass}">
            <div class="ultima-partida-header">
                <span class="ultima-partida-date">${dataPartida}</span>
                <span class="ultima-partida-status ${resultadoClass}">${resultado}</span>
            </div>
            <div class="ultima-partida-placar">
                <div class="ultima-partida-time ${timeAClass}">
                    <span class="ultima-partida-time-name">${escapeHtml(timeANome)}</span>
                    <span class="ultima-partida-time-score">${placarA}</span>
                </div>
                <span class="ultima-partida-vs">×</span>
                <div class="ultima-partida-time ${timeBClass}">
                    <span class="ultima-partida-time-name">${escapeHtml(timeBNome)}</span>
                    <span class="ultima-partida-time-score">${placarB}</span>
                </div>
            </div>
            <button class="btn btn-secondary btn-sm" onclick="openPartidaModal('${ultima.id}')" style="margin-top: var(--spacing-md); width: 100%;">
                <i class="fas fa-eye"></i> Ver Detalhes
            </button>
        </div>
    `;
}

function renderTop5Artilharia() {
    const container = document.getElementById('top5Artilharia');
    if (!container) return;

    const artilharia = getArtilharia().slice(0, 5);

    if (artilharia.length === 0 || artilharia[0].gols === 0) {
        container.innerHTML = `
            <div class="empty-state" style="padding: var(--spacing-lg);">
                <i class="fas fa-crosshairs"></i>
                <p>Nenhum gol marcado ainda</p>
            </div>
        `;
        return;
    }

    container.innerHTML = `
        <div class="table-scroll">
            <table class="top5-table">
                <thead>
                    <tr>
                        <th style="width: 50px;">Pos</th>
                        <th>Jogador</th>
                        <th style="width: 80px;">Posição</th>
                        <th style="width: 60px;">Jogos</th>
                        <th style="width: 80px;">Gols</th>
                    </tr>
                </thead>
                <tbody>
                    ${artilharia.map((a, i) => {
                        const j = a.jogador;
                        const avatar = j.foto
                            ? `<img src="${j.foto}" alt="${j.nome}" style="width: 28px; height: 28px; border-radius: 50%; object-fit: cover;">`
                            : `<div style="width: 28px; height: 28px; border-radius: 50%; background: linear-gradient(135deg, #FFD700, #E6C200); display: inline-flex; align-items: center; justify-content: center; font-weight: bold; color: #121212; font-size: 12px;">${j.nome.charAt(0)}</div>`;
                        const posClass = (j.posicao || '').toLowerCase();
                        const posIcon = POSICAO_ICONS[j.posicao] || 'fa-user';
                        const isTop = i === 0;

                        return `
                            <tr class="${isTop ? 'champion' : ''}">
                                <td class="pos ${isTop}">${isTop ? '👑 ' : ''}${i + 1}</td>
                                <td>
                                    <div style="display: flex; align-items: center; gap: 8px;">
                                        ${avatar}
                                        <span>${escapeHtml(j.nome)}</span>
                                    </div>
                                </td>
                                <td>
                                    <span class="player-position ${posClass}" style="font-size: 0.7rem; padding: 2px 6px;">
                                        <i class="fas ${posIcon}" style="font-size: 0.65rem;"></i> ${j.posicao || '-'}
                                    </span>
                                </td>
                                <td style="text-align: center;">${a.jogos}</td>
                                <td style="text-align: center; font-weight: 700; color: var(--color-success);">${a.gols}</td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function renderTop5Classificacao() {
    const container = document.getElementById('top5Classificacao');
    if (!container) return;

    const classificacao = calculateClassificacao().slice(0, 5);

    if (classificacao.length === 0) {
        container.innerHTML = `
            <div class="empty-state" style="padding: var(--spacing-lg);">
                <i class="fas fa-trophy"></i>
                <p>Nenhum dado na classificação</p>
            </div>
        `;
        return;
    }

    container.innerHTML = `
        <div class="table-scroll">
            <table class="top5-table">
                <thead>
                    <tr>
                        <th style="width: 50px;">Pos</th>
                        <th>Jogador</th>
                        <th style="width: 80px;">Posição</th>
                        <th style="width: 60px;">Pts</th>
                        <th style="width: 80px;">Aprov%</th>
                    </tr>
                </thead>
                <tbody>
                    ${classificacao.map((s, i) => {
                        const j = s.jogador;
                        const avatar = j.foto
                            ? `<img src="${j.foto}" alt="${j.nome}" style="width: 28px; height: 28px; border-radius: 50%; object-fit: cover;">`
                            : `<div style="width: 28px; height: 28px; border-radius: 50%; background: linear-gradient(135deg, #FFD700, #E6C200); display: inline-flex; align-items: center; justify-content: center; font-weight: bold; color: #121212; font-size: 12px;">${j.nome.charAt(0)}</div>`;
                        const posColors = {
                            'Goleiro': '#3498DB', 'Zagueiro': '#2ECC71', 'Cabeça de Área': '#3498DB', 'Lateral': '#FFD700', 'Meia': '#F39C12', 'Atacante': '#E74C3C'
                        };
                        const posColor = posColors[j.posicao] || '#808080';
                        const posIcon = POSICAO_ICONS[j.posicao] || 'fa-user';
                        const isChamp = i === 0;
                        const aproveitamentoColor = s.aproveitamento >= 50 ? '#2ECC71' : (s.aproveitamento >= 30 ? '#F39C12' : '#E74C3C');

                        return `
                            <tr class="${isChamp ? 'champion' : ''}">
                                <td class="pos ${isChamp}">${isChamp ? '👑 ' : ''}${i + 1}</td>
                                <td>
                                    <div style="display: flex; align-items: center; gap: 8px;">
                                        ${avatar}
                                        <span>${escapeHtml(j.nome)}</span>
                                    </div>
                                </td>
                                <td>
                                    <span style="font-size: 0.7rem; padding: 2px 6px; border-radius: 10px; background: ${posColor}20; color: ${posColor}; text-transform: uppercase; font-weight: 600;">
                                        <i class="fas ${posIcon}" style="font-size: 0.65rem;"></i> ${j.posicao}
                                    </span>
                                </td>
                                <td style="text-align: center; font-weight: 700; color: var(--color-primary);">${s.pontos}</td>
                                <td style="text-align: center; color: ${aproveitamentoColor}; font-weight: 600;">${s.aproveitamento.toFixed(1)}%</td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function getProximaPartida() {
    const agora = new Date();
    const futuras = appState.partidas
        .filter(p => new Date(p.data) >= agora && p.status !== 'cancelada')
        .sort((a, b) => new Date(a.data) - new Date(b.data));
    return futuras[0] || null;
}

function getArtilheiro() {
    const gols = {};
    appState.partidas
        .filter(p => p.status === 'finalizada' && p.sumula?.gols)
        .forEach(p => {
            p.sumula.gols.forEach(g => {
                // Contar apenas gols normais (não gols contra)
                if (g.tipo === 'normal') {
                    if (!gols[g.jogadorId]) gols[g.jogadorId] = { count: 0, jogador: g.jogador };
                    gols[g.jogadorId].count++;
                    gols[g.jogadorId].jogador = g.jogador;
                }
            });
        });

    let max = 0, artilheiro = null;
    Object.entries(gols).forEach(([id, data]) => {
        // Verificar se o jogador ainda está ativo
        const jogadorAtivo = appState.jogadores.find(j => j.id === id && j.ativo !== false);
        if (jogadorAtivo && data.count > max) {
            max = data.count;
            artilheiro = { ...data.jogador, gols: data.count };
        }
    });
    return artilheiro;
}

function renderProximasPartidas() {
    const container = document.getElementById('proximasPartidas');
    const agora = new Date();
    const futuras = appState.partidas
        .filter(p => new Date(p.data) >= agora && p.status !== 'cancelada')
        .sort((a, b) => new Date(a.data) - new Date(b.data))
        .slice(0, 5);

    if (futuras.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-calendar-times"></i>
                <p>Nenhuma partida agendada</p>
                <button class="btn btn-secondary" onclick="switchTab('partidas', true)">Agendar Partida</button>
            </div>
        `;
        return;
    }

    container.innerHTML = futuras.map(p => createMatchCard(p, true)).join('');
}

function renderPartidasRecentes() {
    const container = document.getElementById('partidasRecentes');
    const recentes = appState.partidas
        .filter(p => p.status === 'finalizada')
        .sort((a, b) => new Date(b.data) - new Date(a.data))
        .slice(0, 5);

    if (recentes.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-futbol"></i>
                <p>Nenhuma partida realizada</p>
            </div>
        `;
        return;
    }

    container.innerHTML = recentes.map(p => createMatchCard(p, false)).join('');
}

function createMatchCard(partida, isFuture) {
    const statusClass = partida.status;
    const statusLabel = {
        'agendada': 'Agendada',
        'finalizada': 'Finalizada',
        'cancelada': 'Cancelada'
    }[partida.status] || partida.status;

    const placarA = partida.placar?.timeA || 0;
    const placarB = partida.placar?.timeB || 0;

    // Usar nomes dos times da configuração ou da partida (compatibilidade)
    const timeANome = partida.timeANome || appState.teamConfig.timeANome || 'Time A';
    const timeBNome = partida.timeBNome || appState.teamConfig.timeBNome || 'Time B';

    return `
        <div class="match-card ${statusClass}">
            <div class="match-date">
                <div class="date">${formatDate(partida.data)}</div>
            </div>
            <div class="match-info">
                <span class="match-status ${statusClass}">${statusLabel}</span>
                <div class="match-teams">
                    <div class="match-team">
                        <span class="match-team-name">${escapeHtml(timeANome)}</span>
                    </div>
                    <div class="match-score">
                        <span class="match-team-score">${placarA}</span>
                        <span class="match-vs">×</span>
                        <span class="match-team-score">${placarB}</span>
                    </div>
                    <div class="match-team">
                        <span class="match-team-name">${escapeHtml(timeBNome)}</span>
                    </div>
                </div>
            </div>
            <div class="match-actions">
                <button class="btn btn-icon btn-secondary" onclick="openPartidaModal('${partida.id}')" title="Ver Detalhes">
                    <i class="fas fa-eye"></i>
                </button>
                <button class="btn btn-icon btn-danger" onclick="deletePartida('${partida.id}')" title="Excluir Partida">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
    `;
}

// ========================================
// JOGADORES
// ========================================

function renderJogadores() {
    const container = document.getElementById('playersGrid');
    const search = document.getElementById('searchJogadores')?.value.toLowerCase() || '';
    const posicao = document.getElementById('filterPosicao')?.value || '';
    const status = document.getElementById('filterStatus')?.value || '';

    let filtered = appState.jogadores;

    if (search) {
        filtered = filtered.filter(j =>
            j.nome.toLowerCase().includes(search) ||
            j.nome.toLowerCase().includes(search)
        );
    }

    if (posicao) {
        filtered = filtered.filter(j => j.posicao === posicao);
    }

    if (status === 'ativo') {
        filtered = filtered.filter(j => j.ativo !== false);
    } else if (status === 'inativo') {
        filtered = filtered.filter(j => j.ativo === false);
    }

    if (filtered.length === 0) {
        let msg = '';
        if (appState.jogadores.length === 0) {
            msg = 'Nenhum jogador cadastrado';
        } else if (status === 'ativo') {
            msg = 'Nenhum jogador ativo';
        } else if (status === 'inativo') {
            msg = 'Nenhum jogador inativo';
        } else {
            msg = 'Nenhum jogador encontrado';
        }
        container.innerHTML = `
            <div class="empty-state" style="grid-column: 1 / -1;">
                <i class="fas fa-users"></i>
                <p>${msg}</p>
                <button class="btn btn-primary" onclick="openJogadorModal()">${appState.jogadores.length === 0 ? 'Cadastrar Primeiro Jogador' : 'Limpar Filtros'}</button>
            </div>
        `;
        return;
    }

    container.innerHTML = filtered.map(j => createPlayerCard(j)).join('');
}

// ========================================
// CONVIDADOS - Seção de Convidados e Promoção
// ========================================

function getConvidadosUnicos() {
    // Mapa para agregar convidados: nomeNormalizado -> { nomeOriginal, partidas: Set, golsTotal }
    const convidadosMap = new Map();

    // Função auxiliar para normalizar nome (ignorar maiúsculas/minúsculas e espaços extras nas pontas)
    const normalizeNome = (nome) => nome.trim().toLowerCase();

    // Processar partidas regulares
    appState.partidas
        .filter(p => p.status === 'finalizada')
        .forEach(p => {
            const partidaId = p.id;

            // Convidados do Time A
            (p.timeAGuests || []).forEach(g => {
                if (!g.nome) return;
                const norm = normalizeNome(g.nome);
                if (!convidadosMap.has(norm)) {
                    convidadosMap.set(norm, { nomeOriginal: g.nome.trim(), partidas: new Set(), golsTotal: 0 });
                }
                const entry = convidadosMap.get(norm);
                entry.partidas.add(partidaId);
                entry.golsTotal += (g.gols || 0);
            });

            // Convidados do Time B
            (p.timeBGuests || []).forEach(g => {
                if (!g.nome) return;
                const norm = normalizeNome(g.nome);
                if (!convidadosMap.has(norm)) {
                    convidadosMap.set(norm, { nomeOriginal: g.nome.trim(), partidas: new Set(), golsTotal: 0 });
                }
                const entry = convidadosMap.get(norm);
                entry.partidas.add(partidaId);
                entry.golsTotal += (g.gols || 0);
            });
        });

    // Processar partidas Solteiro x Casado
    appState.partidasSxC
        .filter(p => p.status === 'finalizada')
        .forEach(p => {
            const partidaId = p.id;

            // Convidados dos Solteiros
            (p.timeSolteirosGuests || []).forEach(g => {
                if (!g.nome) return;
                const norm = normalizeNome(g.nome);
                if (!convidadosMap.has(norm)) {
                    convidadosMap.set(norm, { nomeOriginal: g.nome.trim(), partidas: new Set(), golsTotal: 0 });
                }
                const entry = convidadosMap.get(norm);
                entry.partidas.add(partidaId);
                entry.golsTotal += (g.gols || 0);
            });

            // Convidados dos Casados
            (p.timeCasadosGuests || []).forEach(g => {
                if (!g.nome) return;
                const norm = normalizeNome(g.nome);
                if (!convidadosMap.has(norm)) {
                    convidadosMap.set(norm, { nomeOriginal: g.nome.trim(), partidas: new Set(), golsTotal: 0 });
                }
                const entry = convidadosMap.get(norm);
                entry.partidas.add(partidaId);
                entry.golsTotal += (g.gols || 0);
            });
        });

    // Converter para array e ordenar: mais partidas primeiro, depois mais gols, depois nome
    return Array.from(convidadosMap.entries())
        .map(([norm, data]) => ({
            nomeNormalizado: norm,
            nomeOriginal: data.nomeOriginal,
            numPartidas: data.partidas.size,
            golsTotal: data.golsTotal
        }))
        .sort((a, b) => {
            if (b.numPartidas !== a.numPartidas) return b.numPartidas - a.numPartidas;
            if (b.golsTotal !== a.golsTotal) return b.golsTotal - a.golsTotal;
            return a.nomeOriginal.localeCompare(b.nomeOriginal);
        });
}

function renderConvidados() {
    const container = document.getElementById('convidadosGrid');
    const convidados = getConvidadosUnicos();

    if (convidados.length === 0) {
        container.innerHTML = `
            <div class="convidado-empty empty-state" style="grid-column: 1 / -1;">
                <i class="fas fa-user-plus"></i>
                <p>Nenhum convidado registrado nas partidas</p>
                <small style="color: var(--color-text-muted);">Convidados aparecem aqui automaticamente quando participam de partidas finalizadas</small>
            </div>
        `;
        return;
    }

    container.innerHTML = convidados.map(c => createConvidadoCard(c)).join('');
}

function createConvidadoCard(convidado) {
    const initial = convidado.nomeOriginal.charAt(0).toUpperCase();
    const hasJogadorComMesmoNome = appState.jogadores.some(j =>
        j.nome.trim().toLowerCase() === convidado.nomeNormalizado
    );

    return `
        <div class="convidado-card" data-nome="${escapeHtml(convidado.nomeOriginal)}">
            <div class="convidado-checkbox-wrapper">
                <input type="checkbox" class="convidado-checkbox" value="${escapeHtml(convidado.nomeOriginal)}" onchange="toggleConvidadoSelecao(this)">
            </div>
            <div class="convidado-info">
                <div class="convidado-avatar">${initial}</div>
                <div class="convidado-details">
                    <div class="convidado-name">${escapeHtml(convidado.nomeOriginal)}${hasJogadorComMesmoNome ? ' <span style="color: var(--color-success); font-size: 0.75rem; font-weight: 600;">✓ Já é jogador</span>' : ''}</div>
                    <div class="convidado-meta">
                        <span class="convidado-stat"><i class="fas fa-futbol"></i> ${convidado.numPartidas} partida${convidado.numPartidas !== 1 ? 's' : ''}</span>
                        <span class="convidado-stat"><i class="fas fa-bullseye"></i> ${convidado.golsTotal} gol${convidado.golsTotal !== 1 ? 's' : ''}</span>
                    </div>
                </div>
            </div>
            <div class="convidado-actions">
                <button class="btn btn-promover ${hasJogadorComMesmoNome ? 'disabled' : ''}"
                        onclick="promoverConvidado('${escapeHtml(convidado.nomeOriginal)}')"
                        ${hasJogadorComMesmoNome ? 'disabled title="Já existe jogador com este nome"' : 'title="Promover a jogador oficial"'} >
                    <i class="fas fa-user-check"></i> Promover a Jogador
                </button>
            </div>
        </div>
    `;
}

// Estado de seleção de convidados para mesclagem
window.convidadosSelecionados = [];

function toggleConvidadoSelecao(checkbox) {
    const nome = checkbox.value;
    const card = checkbox.closest('.convidado-card');

    if (checkbox.checked) {
        if (!window.convidadosSelecionados.includes(nome)) {
            window.convidadosSelecionados.push(nome);
        }
        card.classList.add('selected');
    } else {
        window.convidadosSelecionados = window.convidadosSelecionados.filter(n => n !== nome);
        card.classList.remove('selected');
    }

    atualizarToolbarMesclar();
}

function atualizarToolbarMesclar() {
    const toolbar = document.getElementById('convidadosToolbar');
    const info = document.getElementById('convidadosSelecaoInfo');
    const btnMesclar = document.getElementById('btnMesclarConvidados');

    if (window.convidadosSelecionados.length > 0) {
        toolbar.style.display = 'flex';
        info.textContent = `${window.convidadosSelecionados.length} selecionado${window.convidadosSelecionados.length !== 1 ? 's' : ''}`;
        btnMesclar.disabled = window.convidadosSelecionados.length < 2;
    } else {
        toolbar.style.display = 'none';
    }
}

function cancelarSelecaoConvidados() {
    window.convidadosSelecionados = [];
    document.querySelectorAll('.convidado-checkbox').forEach(cb => {
        cb.checked = false;
        cb.closest('.convidado-card').classList.remove('selected');
    });
    atualizarToolbarMesclar();
}

function abrirModalMesclarConvidados() {
    if (window.convidadosSelecionados.length < 2) {
        showToast('Selecione pelo menos 2 convidados para mesclar', 'warning');
        return;
    }

    const modal = document.getElementById('modalMesclarConvidados');
    const infoDiv = document.getElementById('mesclarInfo');
    const inputNome = document.getElementById('mesclarNovoNome');
    const previewDiv = document.getElementById('mesclarPreview');

    // Mostrar informações dos selecionados
    infoDiv.innerHTML = `
        <p><strong>Convidados selecionados (${window.convidadosSelecionados.length}):</strong></p>
        <ul style="margin: var(--spacing-sm) 0; padding-left: var(--spacing-lg);">
            ${window.convidadosSelecionados.map(n => `<li>${escapeHtml(n)}</li>`).join('')}
        </ul>
    `;

    // Sugerir o primeiro nome como padrão
    inputNome.value = window.convidadosSelecionados[0];
    inputNome.focus();

    previewDiv.style.display = 'none';
    modal.classList.add('active');
}

function closeModalMesclarConvidados() {
    document.getElementById('modalMesclarConvidados')?.classList.remove('active');
    document.getElementById('mesclarNovoNome').value = '';
}

function confirmarMesclarConvidados() {
    const novoNome = document.getElementById('mesclarNovoNome').value.trim();

    if (!novoNome) {
        showToast('Digite um nome unificado', 'error');
        return;
    }

    // Validação: verificar se já existe jogador oficial com esse nome
    const nomeNormalizado = novoNome.toLowerCase();
    const jogadorExistente = appState.jogadores.find(j =>
        j.nome.trim().toLowerCase() === nomeNormalizado
    );

    if (jogadorExistente) {
        showToast(`Já existe um jogador oficial cadastrado com o nome "${jogadorExistente.nome}"`, 'error');
        return;
    }

    // Verificar se o novo nome é igual a algum dos selecionados (sem mudanças)
    const jaExisteNosSelecionados = window.convidadosSelecionados.some(n =>
        n.trim().toLowerCase() === nomeNormalizado
    );

    if (jaExisteNosSelecionados && window.convidadosSelecionados.length === 1) {
        showToast('O nome unificado deve ser diferente dos selecionados', 'warning');
        return;
    }

    // Realizar a mesclagem
    const resultado = mesclarConvidados(window.convidadosSelecionados, novoNome);

    if (resultado.sucesso) {
        showToast(`Mesclagem concluída! ${resultado.substituicoes} ocorrência(s) atualizada(s) para "${novoNome}".`, 'success');
        closeModalMesclarConvidados();
        cancelarSelecaoConvidados();
        renderConvidados();
        // Atualizar outras telas que podem mostrar dados de convidados
        if (appState.currentTab === 'partidas') renderPartidas();
        if (appState.currentTab === 'solteiroxcasado') renderPartidasSxC();
    } else {
        showToast('Erro ao mesclar convidados', 'error');
    }
}

function mesclarConvidados(nomesAntigos, novoNome) {
    const nomeNormalizadoNovo = novoNome.trim();
    const nomesNormalizadosAntigos = nomesAntigos.map(n => n.trim().toLowerCase());
    let substituicoes = 0;

    // Função auxiliar para verificar se um nome corresponde a algum dos selecionados
    const isMatch = (nome) => {
        if (!nome) return false;
        return nomesNormalizadosAntigos.includes(nome.trim().toLowerCase());
    };

    // 1. Partidas regulares - timeAGuests e timeBGuests
    appState.partidas.forEach(p => {
        // timeAGuests
        (p.timeAGuests || []).forEach(g => {
            if (isMatch(g.nome)) {
                g.nome = nomeNormalizadoNovo;
                substituicoes++;
            }
        });
        // timeBGuests
        (p.timeBGuests || []).forEach(g => {
            if (isMatch(g.nome)) {
                g.nome = nomeNormalizadoNovo;
                substituicoes++;
            }
        });
        // Também atualizar na súmula se houver referências
        if (p.sumula?.convidados) {
            p.sumula.convidados.forEach(c => {
                if (isMatch(c.nome)) {
                    c.nome = nomeNormalizadoNovo;
                }
            });
        }
    });

    // 2. Partidas Solteiro x Casado - timeSolteirosGuests e timeCasadosGuests
    appState.partidasSxC.forEach(p => {
        (p.timeSolteirosGuests || []).forEach(g => {
            if (isMatch(g.nome)) {
                g.nome = nomeNormalizadoNovo;
                substituicoes++;
            }
        });
        (p.timeCasadosGuests || []).forEach(g => {
            if (isMatch(g.nome)) {
                g.nome = nomeNormalizadoNovo;
                substituicoes++;
            }
        });
    });

    // Salvar alterações
    if (substituicoes > 0) {
        markUnsavedChanges();
        saveData();
    }

    return { sucesso: true, substituicoes };
}

function promoverConvidado(nomeConvidado) {
    // Verificar se já existe jogador com esse nome (case-insensitive, trimmed)
    const nomeNormalizado = nomeConvidado.trim().toLowerCase();
    const existing = appState.jogadores.find(j => j.nome.trim().toLowerCase() === nomeNormalizado);

    if (existing) {
        showToast('Já existe um jogador cadastrado com este nome', 'error');
        return;
    }

    // Abrir modal de jogador preenchido com o nome do convidado
    openJogadorModal();

    // Preencher o nome após o modal abrir
    setTimeout(() => {
        document.getElementById('jogadorNome').value = nomeConvidado.trim();
        document.getElementById('jogadorNome').focus();
        // Guardar o nome do convidado para uso posterior na promoção
        window.promotingGuestName = nomeConvidado.trim();
    }, 100);
}

// Função para substituir convidado por jogador oficial em todo o histórico
function substituirConvidadoPorJogador(nomeConvidado, novoJogadorId) {
    const nomeNormalizado = nomeConvidado.trim().toLowerCase();
    let substituicoes = 0;

    // Função auxiliar para verificar se um nome de convidado corresponde
    const isMatch = (nome) => nome && nome.trim().toLowerCase() === nomeNormalizado;

    // 1. Partidas regulares - timeAGuests e timeBGuests
    appState.partidas.forEach(p => {
        // timeAGuests
        (p.timeAGuests || []).forEach(g => {
            if (isMatch(g.nome)) {
                g.nome = nomeConvidado.trim(); // Manter nome original para referência
                g.jogadorId = novoJogadorId;
                g.promovido = true;
                substituicoes++;
            }
        });
        // timeBGuests
        (p.timeBGuests || []).forEach(g => {
            if (isMatch(g.nome)) {
                g.nome = nomeConvidado.trim();
                g.jogadorId = novoJogadorId;
                g.promovido = true;
                substituicoes++;
            }
        });
        // Também atualizar na súmula se houver referências
        if (p.sumula?.convidados) {
            p.sumula.convidados.forEach(c => {
                if (isMatch(c.nome)) {
                    c.jogadorId = novoJogadorId;
                    c.promovido = true;
                }
            });
        }
    });

    // 2. Partidas Solteiro x Casado - timeSolteirosGuests e timeCasadosGuests
    appState.partidasSxC.forEach(p => {
        (p.timeSolteirosGuests || []).forEach(g => {
            if (isMatch(g.nome)) {
                g.nome = nomeConvidado.trim();
                g.jogadorId = novoJogadorId;
                g.promovido = true;
                substituicoes++;
            }
        });
        (p.timeCasadosGuests || []).forEach(g => {
            if (isMatch(g.nome)) {
                g.nome = nomeConvidado.trim();
                g.jogadorId = novoJogadorId;
                g.promovido = true;
                substituicoes++;
            }
        });
    });

    return substituicoes;
}

function createPlayerCard(jogador) {
    const avatar = jogador.foto
        ? `<img src="${jogador.foto}" alt="${jogador.nome}">`
        : jogador.nome.charAt(0).toUpperCase();

    const posClass = jogador.posicao.toLowerCase();
    const posIcon = POSICAO_ICONS[jogador.posicao] || 'fa-user';
    const isAtivo = jogador.ativo !== false; // default true se não definido
    const statusClass = isAtivo ? 'ativo' : 'inativo';
    const statusIcon = isAtivo ? 'fa-toggle-on' : 'fa-toggle-off';
    const statusTitle = isAtivo ? 'Desativar jogador' : 'Ativar jogador';
    const statusBadge = isAtivo ? 'Ativo' : 'Inativo';

    return `
        <div class="player-card" data-id="${jogador.id}" data-ativo="${isAtivo}">
            <div class="player-card-main">
                <div class="player-avatar">${avatar}</div>
                <div class="player-info">
                    <div class="player-name">${escapeHtml(jogador.nome)}</div>
                    <div class="player-meta">
                        <span class="player-position ${posClass}">
                            <i class="fas ${posIcon}"></i> ${jogador.posicao}
                        </span>
                        <span class="player-status-badge ${statusClass}">${statusBadge}</span>
                    </div>
                </div>
            </div>
            <div class="player-actions">
                <button class="btn-icon status-toggle ${statusClass}" onclick="toggleJogadorStatus('${jogador.id}')" title="${statusTitle}">
                    <i class="fas ${statusIcon}"></i>
                </button>
                <button class="btn-icon" onclick="openJogadorModal('${jogador.id}')" title="Editar">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="btn-icon danger" onclick="deleteJogador('${jogador.id}')" title="Excluir">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
    `;
}

function openJogadorModal(id = null) {
    const modal = document.getElementById('modalJogador');
    const title = document.getElementById('modalJogadorTitle');
    const form = document.getElementById('formJogador');

    form.reset();
    document.getElementById('jogadorId').value = '';
    appState.editingJogadorId = null;

    if (id) {
        const jogador = appState.jogadores.find(j => j.id === id);
        if (jogador) {
            title.innerHTML = '<i class="fas fa-edit"></i> Editar Jogador';
            document.getElementById('jogadorId').value = jogador.id;
            document.getElementById('jogadorNome').value = jogador.nome;
            document.getElementById('jogadorPosicao').value = jogador.posicao;
            appState.editingJogadorId = jogador.id;
        }
    } else {
        title.innerHTML = '<i class="fas fa-user-plus"></i> Novo Jogador';
    }

    modal.classList.add('active');
    document.getElementById('jogadorNome').focus();
}

function closeJogadorModal() {
    document.getElementById('modalJogador')?.classList.remove('active');
    appState.editingJogadorId = null;
}

function saveJogador(e) {
    e.preventDefault();

    const nome = document.getElementById('jogadorNome').value.trim();
    const posicao = document.getElementById('jogadorPosicao').value;
    const fotoFile = document.getElementById('jogadorFoto').files[0];

    if (!nome || !posicao) {
        showToast('Preencha todos os campos obrigatórios', 'error');
        return;
    }

    // Verificar nome único (case-insensitive e ignorando espaços nas pontas)
    const nomeNormalizado = nome.toLowerCase();
    const existing = appState.jogadores.find(j =>
        j.nome.trim().toLowerCase() === nomeNormalizado && j.id !== appState.editingJogadorId
    );
    if (existing) {
        showToast('Este nome já está em uso', 'error');
        return;
    }

    const processSave = (fotoBase64) => {
        const isEditing = !!appState.editingJogadorId;
        const jogadorId = appState.editingJogadorId || generateId();

        const jogadorData = {
            id: jogadorId,
            nome,
            posicao,
            foto: fotoBase64 || null,
            ativo: isEditing
                ? (appState.jogadores.find(j => j.id === appState.editingJogadorId)?.ativo ?? true)
                : true, // default true para novos jogadores
            createdAt: isEditing
                ? appState.jogadores.find(j => j.id === appState.editingJogadorId)?.createdAt
                : new Date().toISOString()
        };

        // Verificar se estamos promovendo um convidado
        const promotingGuest = window.promotingGuestName;

        if (isEditing) {
            const idx = appState.jogadores.findIndex(j => j.id === appState.editingJogadorId);
            if (idx >= 0) appState.jogadores[idx] = jogadorData;
            showToast('Jogador atualizado com sucesso!', 'success');
        } else {
            appState.jogadores.push(jogadorData);
            showToast('Jogador cadastrado com sucesso!', 'success');

            // Se estava promovendo um convidado, substituir no histórico
            if (promotingGuest) {
                const substituicoes = substituirConvidadoPorJogador(promotingGuest, jogadorId);
                if (substituicoes > 0) {
                    showToast(`${substituicoes} ocorrência(s) do convidado "${promotingGuest}" foram vinculadas ao novo jogador!`, 'success');
                }
            }
        }

        // Limpar estado de promoção
        delete window.promotingGuestName;

        markUnsavedChanges();
        saveData();
        closeJogadorModal();
        renderJogadores();
        renderConvidados(); // Atualizar lista de convidados
        updateDashboard();
        renderClassificacao();
        renderPremiacao();
    };

    if (fotoFile) {
        const reader = new FileReader();
        reader.onload = (e) => processSave(e.target.result);
        reader.readAsDataURL(fotoFile);
    } else {
        processSave(null);
    }
}

function deleteJogador(id) {
    const jogador = appState.jogadores.find(j => j.id === id);
    if (!jogador) return;

    // Verificar se jogador tem partidas
    const temPartidas = appState.partidas.some(p =>
        (p.timeA?.some(j => j.id === id)) ||
        (p.timeB?.some(j => j.id === id)) ||
        (p.sumula?.gols?.some(g => g.jogadorId === id)) ||
        (p.sumula?.cartoes?.some(c => c.jogadorId === id)) ||
        (p.sumula?.atrasos?.some(a => a.jogadorId === id)) ||
        (p.sumula?.convidados?.some(c => c.jogadorId === id))
    );

    showConfirm(
        'Excluir Jogador',
        temPartidas
            ? `O jogador "${jogador.nome}" tem histórico de partidas. Se excluído, seus dados serão removidos de todas as súmulas. Tem certeza?`
            : `Excluir o jogador "${jogador.nome}"?`,
        () => {
            appState.jogadores = appState.jogadores.filter(j => j.id !== id);
            markUnsavedChanges();
            saveData();
            renderJogadores();
            updateDashboard();
            renderClassificacao();
            renderPremiacao();
            renderPartidas();
            showToast('Jogador excluído', 'warning');
        }
    );
}

function toggleJogadorStatus(id) {
    const jogador = appState.jogadores.find(j => j.id === id);
    if (!jogador) return;

    const novoStatus = !jogador.ativo; // default true se undefined
    jogador.ativo = novoStatus;

    markUnsavedChanges();
    saveData();
    renderJogadores();
    updateDashboard();
    renderClassificacao();
    renderPremiacao();
    renderPartidas();

    const statusText = novoStatus ? 'ativado' : 'desativado';
    showToast(`Jogador ${jogador.nome} ${statusText} com sucesso!`, 'success');
}

// ========================================
// PARTIDAS
// ========================================

function renderPartidas() {
    const container = document.getElementById('matchesContainer');

    let filtered = [...appState.partidas];
    filtered.sort((a, b) => new Date(b.data) - new Date(a.data));

    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-calendar-alt"></i>
                <p>Nenhuma partida cadastrada</p>
                <button class="btn btn-primary" onclick="openPartidaModal()">Criar Primeira Partida</button>
            </div>
        `;
        return;
    }

    const agora = new Date();
    container.innerHTML = filtered.map(p => createMatchCard(p, new Date(p.data) >= agora)).join('');
}

function openPartidaModal(id = null) {
    const modal = document.getElementById('modalPartida');
    const title = document.getElementById('modalPartidaTitle');
    const form = document.getElementById('formPartida');

    // Reset estado
    form.reset();
    document.getElementById('partidaId').value = '';
    appState.editingPartidaId = null;
    appState.timeAStats = [];
    appState.timeBStats = [];
    appState.timeAGuests = [];
    appState.timeBGuests = [];

    if (id) {
        const partida = appState.partidas.find(p => p.id === id);
        if (partida) {
            title.innerHTML = partida.status === 'finalizada'
                ? '<i class="fas fa-eye"></i> Detalhes da Partida'
                : '<i class="fas fa-edit"></i> Editar Partida';
            document.getElementById('partidaId').value = partida.id;
            // Para input type="date", precisamos apenas da data
            const dataStr = partida.data.split('T')[0];
            document.getElementById('partidaData').value = dataStr;
            appState.editingPartidaId = partida.id;

            // Restaurar estatísticas dos times
            appState.timeAStats = (partida.timeAStats || []).map(s => ({ ...s }));
            appState.timeBStats = (partida.timeBStats || []).map(s => ({ ...s }));
            appState.timeAGuests = (partida.timeAGuests || []).map(g => ({ ...g }));
            appState.timeBGuests = (partida.timeBGuests || []).map(g => ({ ...g }));
        }
    } else {
        title.innerHTML = '<i class="fas fa-plus"></i> Nova Partida';
        const today = new Date();
        today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
        document.getElementById('partidaData').value = today.toISOString().slice(0, 10);
    }

    renderTeamStats();
    renderGuestSection('A');
    renderGuestSection('B');
    modal.classList.add('active');
}

function closePartidaModal() {
    document.getElementById('modalPartida')?.classList.remove('active');
    appState.editingPartidaId = null;
    appState.timeAStats = [];
    appState.timeBStats = [];
    appState.timeAGuests = [];
    appState.timeBGuests = [];
}

// ========================================
// MODAL DE SELEÇÃO DE JOGADORES
// ========================================

function openSelecaoJogadoresModal(team) {
    appState.selectionTeam = team;
    appState.selectedPlayersForModal = [];

    const modal = document.getElementById('modalSelecaoJogadores');
    const teamName = team === 'A' ? appState.teamConfig.timeANome : appState.teamConfig.timeBNome;
    document.getElementById('selectionTeamName').textContent = teamName;
    document.getElementById('searchSelecaoJogadores').value = '';

    renderSelecaoJogadores();
    updateSelecaoConfirmButton();
    modal.classList.add('active');
}

function closeSelecaoJogadoresModal() {
    document.getElementById('modalSelecaoJogadores')?.classList.remove('active');
    appState.selectionTeam = 'A';
    appState.selectedPlayersForModal = [];
}

function renderSelecaoJogadores() {
    const container = document.getElementById('playersSelectionList');
    const search = document.getElementById('searchSelecaoJogadores')?.value.toLowerCase() || '';
    const team = appState.selectionTeam;

    // Obter IDs dos jogadores já escalados (em ambos os times)
    const escaladosIds = new Set([
        ...appState.timeAStats.map(s => s.jogadorId),
        ...appState.timeBStats.map(s => s.jogadorId)
    ]);

    // Filtrar apenas jogadores ATIVOS
    let filtered = appState.jogadores.filter(j => j.ativo !== false);

    if (search) {
        filtered = filtered.filter(j =>
            j.nome.toLowerCase().includes(search)
        );
    }

    // Ordenar por hierarquia de posição, depois alfabético
    filtered.sort((a, b) => {
        const ordemA = POSICAO_ORDEM[a.posicao] || 99;
        const ordemB = POSICAO_ORDEM[b.posicao] || 99;
        if (ordemA !== ordemB) return ordemA - ordemB;
        return a.nome.localeCompare(b.nome);
    });

    if (filtered.length === 0) {
        const totalAtivos = appState.jogadores.filter(j => j.ativo !== false).length;
        container.innerHTML = `
            <div class="empty-state" style="grid-column: 1 / -1; padding: var(--spacing-xl);">
                <i class="fas fa-users"></i>
                <p>${appState.jogadores.length === 0 ? 'Nenhum jogador cadastrado' : totalAtivos === 0 ? 'Nenhum jogador ativo' : 'Nenhum jogador encontrado'}</p>
            </div>
        `;
        return;
    }

    container.innerHTML = filtered.map(j => {
        const isEscalado = escaladosIds.has(j.id);
        const isSelected = appState.selectedPlayersForModal.includes(j.id);
        const posClass = j.posicao.toLowerCase();
        const posIcon = POSICAO_ICONS[j.posicao] || 'fa-user';
        const avatar = j.foto
            ? `<img src="${j.foto}" alt="${j.nome}">`
            : j.nome.charAt(0).toUpperCase();

        return `
            <label class="player-checkbox ${isEscalado ? 'disabled' : ''} ${isSelected ? 'selected' : ''}"
                   data-id="${j.id}"
                   ${isEscalado ? 'title="Jogador já escalado nesta partida"' : ''}>
                <input type="checkbox"
                       value="${j.id}"
                       ${isEscalado ? 'disabled' : ''}
                       ${isSelected ? 'checked' : ''}
                       onchange="toggleSelecaoJogador('${j.id}', this.checked)">
                <div class="player-checkbox-info">
                    <div class="player-checkbox-avatar">${avatar}</div>
                    <div>
                        <span class="player-checkbox-name">${escapeHtml(j.nome)}</span>
                        <span class="player-checkbox-pos ${posClass}">
                            <i class="fas ${posIcon}"></i> ${j.posicao}
                        </span>
                    </div>
                </div>
                ${isEscalado ? '<span class="player-checkbox-badge" style="font-size: 0.65rem; color: var(--color-text-muted); padding: 2px 6px; background: var(--color-bg-elevated); border-radius: var(--radius-sm);">Já escalado</span>' : ''}
            </label>
        `;
    }).join('');
}

function toggleSelecaoJogador(jogadorId, checked) {
    if (checked) {
        if (!appState.selectedPlayersForModal.includes(jogadorId)) {
            appState.selectedPlayersForModal.push(jogadorId);
        }
    } else {
        appState.selectedPlayersForModal = appState.selectedPlayersForModal.filter(id => id !== jogadorId);
    }
    updateSelecaoConfirmButton();
}

function updateSelecaoConfirmButton() {
    const btn = document.getElementById('confirmSelecao');
    const count = document.getElementById('selectionCount');
    const numSelected = appState.selectedPlayersForModal.length;

    if (count) count.textContent = numSelected;
    if (btn) {
        btn.disabled = numSelected === 0;
        btn.innerHTML = numSelected > 0
            ? `<i class="fas fa-plus"></i> Adicionar Selecionados (${numSelected})`
            : `<i class="fas fa-plus"></i> Adicionar Selecionados (0)`;
    }
}

function confirmSelecaoJogadores() {
    if (appState.selectedPlayersForModal.length === 0) {
        showToast('Nenhum jogador selecionado', 'warning');
        return;
    }

    const team = appState.selectionTeam;
    const stats = team === 'A' ? appState.timeAStats : appState.timeBStats;

    appState.selectedPlayersForModal.forEach(jogadorId => {
        const jogador = appState.jogadores.find(j => j.id === jogadorId);
        if (jogador) {
            stats.push({
                jogadorId: jogador.id,
                gols: 0,
                golsContra: 0,
                cartao: '',
                atraso: 0,
                convidado: 0
            });
        }
    });

    const nomes = appState.selectedPlayersForModal.map(id => {
        const j = appState.jogadores.find(x => x.id === id);
        return j ? j.nome : '';
    }).join(', ');

    showToast(`${nomes} adicionado(s) ao ${team === 'A' ? appState.teamConfig.timeANome : appState.teamConfig.timeBNome}`, 'success');

    renderTeamStats();
    updatePlacarDisplay();
    closeSelecaoJogadoresModal();
}

// ========================================
// NOVA INTERFACE DE PARTIDA - Team Stats
// ========================================

function renderTeamStats() {
    renderTimeStats('A');
    renderTimeStats('B');

    // Atualizar headers dos times com nomes configurados
    updateTeamHeaders();
}

function updateTeamHeaders() {
    const headerA = document.querySelector('#timeAStats').previousElementSibling;
    const headerB = document.querySelector('#timeBStats').previousElementSibling;

    if (headerA && headerA.querySelector('h5')) {
        headerA.querySelector('h5').textContent = appState.teamConfig.timeANome || 'Time A';
    }
    if (headerB && headerB.querySelector('h5')) {
        headerB.querySelector('h5').textContent = appState.teamConfig.timeBNome || 'Time B';
    }
}

function renderTimeStats(team) {
    const container = document.getElementById(`time${team}Stats`);
    const stats = team === 'A' ? appState.timeAStats : appState.timeBStats;

    if (!container) return;

    if (stats.length === 0) {
        container.innerHTML = `
            <div class="team-stats-empty">
                <i class="fas fa-user-plus"></i>
                <p>Nenhum jogador escalado</p>
            </div>
        `;
        return;
    }

    container.innerHTML = stats.map((stat, index) => createPlayerStatRow(stat, index, team)).join('');
}

function renderGuestSection(team) {
    const container = document.getElementById(`time${team}GuestList`);
    const guests = team === 'A' ? appState.timeAGuests : appState.timeBGuests;

    if (!container) return;

    if (guests.length === 0) {
        container.innerHTML = '';
        return;
    }

    container.innerHTML = guests.map((guest, index) => `
        <div class="guest-row" data-index="${index}" data-team="${team}">
            <input type="text" class="guest-name" placeholder="Nome do convidado" value="${escapeHtml(guest.nome || '')}" onchange="updateGuest('${team}', ${index}, 'nome', this.value)">
            <input type="number" class="guest-goals" min="0" max="99" value="${guest.gols || 0}" onchange="updateGuest('${team}', ${index}, 'gols', this.value)" title="Gols do convidado">
            <button type="button" class="btn btn-icon btn-danger guest-remove" onclick="removeGuestFromTeam('${team}', ${index})" title="Remover convidado">
                <i class="fas fa-trash"></i>
            </button>
        </div>
    `).join('');
}

function addGuestToTeam(team) {
    const guests = team === 'A' ? appState.timeAGuests : appState.timeBGuests;
    guests.push({ nome: '', gols: 0 });
    renderGuestSection(team);
    updatePlacarDisplay();
    // Focar no último input adicionado
    const inputs = document.querySelectorAll(`#time${team}GuestList .guest-name`);
    if (inputs.length > 0) {
        inputs[inputs.length - 1].focus();
    }
}

function removeGuestFromTeam(team, index) {
    const guests = team === 'A' ? appState.timeAGuests : appState.timeBGuests;
    guests.splice(index, 1);
    renderGuestSection(team);
    updatePlacarDisplay();
}

function updateGuest(team, index, field, value) {
    const guests = team === 'A' ? appState.timeAGuests : appState.timeBGuests;
    if (guests[index]) {
        if (field === 'gols') {
            guests[index][field] = parseInt(value) || 0;
        } else {
            guests[index][field] = value;
        }
    }
    updatePlacarDisplay();
}

function createPlayerStatRow(stat, index, team) {
    const jogador = appState.jogadores.find(j => j.id === stat.jogadorId);
    if (!jogador) return '';

    const avatar = jogador.foto
        ? `<img src="${jogador.foto}" alt="${jogador.nome}">`
        : jogador.nome.charAt(0).toUpperCase();

    const posClass = jogador.posicao.toLowerCase();
    const atrasoChecked = stat.atraso ? 'checked' : '';
    const convidadoChecked = stat.convidado ? 'checked' : '';

    return `
        <div class="player-stat-row" data-index="${index}" data-team="${team}">
            <div class="player-stat-main">
                <div class="player-stat-avatar">${avatar}</div>
                <div>
                    <div class="player-stat-name">${escapeHtml(jogador.nome)}</div>
                    <span class="player-stat-pos ${posClass}">${jogador.posicao}</span>
                </div>
            </div>
            <div class="player-stat-fields">
                <div class="stat-field stat-field-goals">
                    <label>Gols</label>
                    <input type="number" class="stat-gols" min="0" max="99" value="${stat.gols || 0}" onchange="updatePlayerStat('${team}', ${index}, 'gols', this.value)">
                </div>
                <div class="stat-field stat-field-own-goals">
                    <label>Gols Contra</label>
                    <input type="number" class="stat-gols-contra" min="0" max="99" value="${stat.golsContra || 0}" onchange="updatePlayerStat('${team}', ${index}, 'golsContra', this.value)">
                </div>
                <div class="stat-field stat-field-cards">
                    <label>Cartão</label>
                    <select class="stat-cartao" onchange="updatePlayerStat('${team}', ${index}, 'cartao', this.value)">
                        <option value="">Nenhum</option>
                        <option value="azul" ${stat.cartao === 'azul' ? 'selected' : ''}>Azul</option>
                        <option value="vermelho" ${stat.cartao === 'vermelho' ? 'selected' : ''}>Vermelho</option>
                    </select>
                </div>
                <div class="stat-field stat-field-delay stat-field-checkbox">
                    <input type="checkbox" class="stat-atraso" ${atrasoChecked} onchange="updatePlayerStat('${team}', ${index}, 'atraso', this.checked)">
                    <label>Atrasado</label>
                </div>
                <div class="stat-field stat-field-guest stat-field-checkbox">
                    <input type="checkbox" class="stat-convidado" ${convidadoChecked} onchange="updatePlayerStat('${team}', ${index}, 'convidado', this.checked)">
                    <label>Convidado</label>
                </div>
            </div>
            <button type="button" class="player-stat-remove" onclick="removePlayerFromTeam('${team}', ${index})" title="Remover jogador">
                <i class="fas fa-trash"></i>
            </button>
        </div>
    `;
}

function updatePlayerStat(team, index, field, value) {
    const stats = team === 'A' ? appState.timeAStats : appState.timeBStats;
    if (stats[index]) {
        if (field === 'gols' || field === 'golsContra' || field === 'atraso') {
            stats[index][field] = field === 'atraso' ? (value ? 1 : 0) : (parseInt(value) || 0);
        } else if (field === 'convidado') {
            stats[index][field] = value ? 1 : 0;
        } else {
            stats[index][field] = value;
        }
    }
    updatePlacarDisplay();
}

function updatePlacarDisplay() {
    // Nova lógica: gol contra soma ao time ADVERSÁRIO
    // Time A: gols normais do Time A + gols contra do Time B + gols de convidados do Time A
    const golsNormaisA = appState.timeAStats.reduce((sum, s) => sum + (s.gols || 0), 0);
    const golsContraB = appState.timeBStats.reduce((sum, s) => sum + (s.golsContra || 0), 0);
    const golsConvidadosA = appState.timeAGuests.reduce((sum, g) => sum + (g.gols || 0), 0);
    const placarA = golsNormaisA + golsContraB + golsConvidadosA;

    // Time B: gols normais do Time B + gols contra do Time A + gols de convidados do Time B
    const golsNormaisB = appState.timeBStats.reduce((sum, s) => sum + (s.gols || 0), 0);
    const golsContraA = appState.timeAStats.reduce((sum, s) => sum + (s.golsContra || 0), 0);
    const golsConvidadosB = appState.timeBGuests.reduce((sum, g) => sum + (g.gols || 0), 0);
    const placarB = golsNormaisB + golsContraA + golsConvidadosB;

    document.getElementById('placarTimeA').value = placarA;
    document.getElementById('placarTimeB').value = placarB;
}

function addPlayerToTeam(team) {
    // Agora abre o modal de seleção de jogadores
    openSelecaoJogadoresModal(team);
}

function removePlayerFromTeam(team, index) {
    const stats = team === 'A' ? appState.timeAStats : appState.timeBStats;
    const removed = stats.splice(index, 1)[0];
    const jogador = appState.jogadores.find(j => j.id === removed?.jogadorId);
    renderTeamStats();
    updatePlacarDisplay();
    if (jogador) showToast(`${jogador.nome} removido do Time ${team}`, 'info');
}

// ========================================
// SALVAR PARTIDA (Nova Versão)
// ========================================

function savePartida(e) {
    e.preventDefault();

    const data = document.getElementById('partidaData').value;

    if (!data) {
        showToast('Data da partida é obrigatória', 'error');
        return;
    }

    if (appState.timeAStats.length === 0 && appState.timeBStats.length === 0) {
        showToast('Escale pelo menos um jogador em algum time', 'warning');
        return;
    }

    // Converter stats para formato de súmula
    const { gols, cartoes, atrasos, convidados } = convertStatsToSumula();

    // Calcular placar considerando regra do gol contra:
    // - Gols normais contam para o time do jogador
    // - Gols contra (golsContra) contam para o time ADVERSÁRIO
    // - Gols de convidados contam para o time onde foram adicionados
    let placarA = 0;
    let placarB = 0;

    // Time A: gols normais do Time A + gols contra do Time B + gols de convidados do Time A
    const golsNormaisA = appState.timeAStats.reduce((sum, s) => sum + (s.gols || 0), 0);
    const golsContraB = appState.timeBStats.reduce((sum, s) => sum + (s.golsContra || 0), 0); // Gol contra do Time B = gol para Time A
    const golsConvidadosA = appState.timeAGuests.reduce((sum, g) => sum + (g.gols || 0), 0);
    placarA = golsNormaisA + golsContraB + golsConvidadosA;

    // Time B: gols normais do Time B + gols contra do Time A + gols de convidados do Time B
    const golsNormaisB = appState.timeBStats.reduce((sum, s) => sum + (s.gols || 0), 0);
    const golsContraA = appState.timeAStats.reduce((sum, s) => sum + (s.golsContra || 0), 0); // Gol contra do Time A = gol para Time B
    const golsConvidadosB = appState.timeBGuests.reduce((sum, g) => sum + (g.gols || 0), 0);
    placarB = golsNormaisB + golsContraA + golsConvidadosB;

    // Preparar dados dos times para salvamento
    const timeA = appState.timeAStats.map(s => {
        const j = appState.jogadores.find(x => x.id === s.jogadorId);
        return j ? { id: j.id, nome: j.nome, posicao: j.posicao } : null;
    }).filter(Boolean);

    const timeB = appState.timeBStats.map(s => {
        const j = appState.jogadores.find(x => x.id === s.jogadorId);
        return j ? { id: j.id, nome: j.nome, posicao: j.posicao } : null;
    }).filter(Boolean);

    // Stats completas para recálculo posterior
    const timeAStats = appState.timeAStats.map(s => ({ ...s }));
    const timeBStats = appState.timeBStats.map(s => ({ ...s }));
    const timeAGuests = appState.timeAGuests.map(g => ({ ...g }));
    const timeBGuests = appState.timeBGuests.map(g => ({ ...g }));

    const partidaData = {
        id: appState.editingPartidaId || generateId(),
        data,
        local: '', // Local removido
        status: 'finalizada', // Partidas criadas pós-jogo já são finalizadas
        timeA,
        timeB,
        timeANome: appState.teamConfig.timeANome || 'Time A',
        timeBNome: appState.teamConfig.timeBNome || 'Time B',
        timeAStats,
        timeBStats,
        timeAGuests,
        timeBGuests,
        placar: { timeA: placarA, timeB: placarB },
        sumula: {
            gols,
            cartoes,
            atrasos,
            convidados
        },
        updatedAt: new Date().toISOString()
    };

    if (appState.editingPartidaId) {
        const idx = appState.partidas.findIndex(p => p.id === appState.editingPartidaId);
        if (idx >= 0) {
            partidaData.createdAt = appState.partidas[idx].createdAt;
            appState.partidas[idx] = partidaData;
            showToast('Partida atualizada!', 'success');
        }
    } else {
        partidaData.createdAt = new Date().toISOString();
        appState.partidas.push(partidaData);
        showToast('Partida registrada!', 'success');
    }

    markUnsavedChanges();
    saveData();
    closePartidaModal();
    renderPartidas();
    updateDashboard();
    renderClassificacao();
    renderPremiacao();
}

function convertStatsToSumula() {
    const gols = [];
    const cartoes = [];
    const atrasos = [];
    const convidados = [];

    // Time A
    appState.timeAStats.forEach(s => {
        const jogador = appState.jogadores.find(j => j.id === s.jogadorId);
        if (!jogador) return;

        // Gols (apenas gols normais, golsContra não conta como gol do jogador)
        for (let i = 0; i < (s.gols || 0); i++) {
            gols.push({ jogadorId: s.jogadorId, jogador: { id: jogador.id, nome: jogador.nome }, tipo: 'normal' });
        }

        // Cartão
        if (s.cartao) {
            cartoes.push({ jogadorId: s.jogadorId, jogador: { id: jogador.id, nome: jogador.nome }, tipo: s.cartao });
        }

        // Atraso (agora é checkbox boolean: 1 = atrasado)
        if (s.atraso === 1) {
            atrasos.push({ jogadorId: s.jogadorId, jogador: { id: jogador.id, nome: jogador.nome }, minutos: 1 });
        }

        // Convidado (agora é checkbox boolean: 1 = trouxe convidado)
        if (s.convidado === 1) {
            convidados.push({ jogadorId: s.jogadorId, jogador: { id: jogador.id, nome: jogador.nome }, nome: 'Convidado' });
        }
    });

    // Time B
    appState.timeBStats.forEach(s => {
        const jogador = appState.jogadores.find(j => j.id === s.jogadorId);
        if (!jogador) return;

        // Gols
        for (let i = 0; i < (s.gols || 0); i++) {
            gols.push({ jogadorId: s.jogadorId, jogador: { id: jogador.id, nome: jogador.nome }, tipo: 'normal' });
        }

        // Cartão
        if (s.cartao) {
            cartoes.push({ jogadorId: s.jogadorId, jogador: { id: jogador.id, nome: jogador.nome }, tipo: s.cartao });
        }

        // Atraso
        if (s.atraso === 1) {
            atrasos.push({ jogadorId: s.jogadorId, jogador: { id: jogador.id, nome: jogador.nome }, minutos: 1 });
        }

        // Convidado
        if (s.convidado === 1) {
            convidados.push({ jogadorId: s.jogadorId, jogador: { id: jogador.id, nome: jogador.nome }, nome: 'Convidado' });
        }
    });

    return { gols, cartoes, atrasos, convidados };
}

// Funções antigas mantidas para compatibilidade com dados legados
function collectGols() { return []; }
function collectCartoes() { return []; }
function collectAtrasos() { return []; }
function collectConvidados() { return []; }

function deletePartida(id) {
    const partida = appState.partidas.find(p => p.id === id);
    if (!partida) return;

    showConfirm(
        'Excluir Partida',
        `Excluir a partida de ${formatDate(partida.data)}?`,
        () => {
            appState.partidas = appState.partidas.filter(p => p.id !== id);
            markUnsavedChanges();
            saveData();
            renderPartidas();
            updateDashboard();
            renderClassificacao();
            renderPremiacao();
            showToast('Partida excluída', 'warning');
        }
    );
}

// ========================================
// SOLTEIRO X CASADO - Partidas Amistosas
// ========================================

function renderPartidasSxC() {
    const container = document.getElementById('matchesContainerSxC');

    let filtered = [...appState.partidasSxC];
    filtered.sort((a, b) => new Date(b.data) - new Date(a.data));

    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-users-cog"></i>
                <p>Nenhuma partida Solteiro x Casado cadastrada</p>
                <button class="btn btn-primary" onclick="openPartidaSxCModal()">Criar Primeira Partida SxC</button>
            </div>
        `;
        return;
    }

    const agora = new Date();
    container.innerHTML = filtered.map(p => createMatchCardSxC(p, new Date(p.data) >= agora)).join('');
}

function createMatchCardSxC(partida, isFuture) {
    const statusClass = partida.status;
    const statusLabel = {
        'agendada': 'Agendada',
        'finalizada': 'Finalizada',
        'cancelada': 'Cancelada'
    }[partida.status] || partida.status;

    const placarSolteiros = partida.placar?.solteiros || 0;
    const placarCasados = partida.placar?.casados || 0;

    const melhorDoJogo = partida.melhorDoJogo ? ` ⭐ ${partida.melhorDoJogo}` : '';

    return `
        <div class="match-card ${statusClass}" style="border-left: 4px solid var(--color-primary);">
            <div class="match-date">
                <div class="date">${formatDate(partida.data)}</div>
            </div>
            <div class="match-info">
                <span class="match-status ${statusClass}">${statusLabel}</span>
                <div class="match-teams">
                    <div class="match-team">
                        <span class="match-team-name"><i class="fas fa-user-secret"></i> Solteiros</span>
                    </div>
                    <div class="match-score">
                        <span class="match-team-score">${placarSolteiros}</span>
                        <span class="match-vs">×</span>
                        <span class="match-team-score">${placarCasados}</span>
                    </div>
                    <div class="match-team">
                        <span class="match-team-name"><i class="fas fa-ring"></i> Casados</span>
                    </div>
                </div>
                ${melhorDoJogo ? `<div class="match-melhor-jogo" style="margin-top: 8px; font-size: 0.85rem; color: var(--color-primary);"><i class="fas fa-star"></i> Melhor do Jogo: ${escapeHtml(partida.melhorDoJogo)}</div>` : ''}
            </div>
            <div class="match-actions">
                <button class="btn btn-icon btn-secondary" onclick="openPartidaSxCModal('${partida.id}')" title="Ver Detalhes">
                    <i class="fas fa-eye"></i>
                </button>
                <button class="btn btn-icon btn-danger" onclick="deletePartidaSxC('${partida.id}')" title="Excluir Partida">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
    `;
}

function openPartidaSxCModal(id = null) {
    const modal = document.getElementById('modalPartidaSxC');
    const title = document.getElementById('modalPartidaSxCTitle');
    const form = document.getElementById('formPartidaSxC');

    // Reset estado
    form.reset();
    document.getElementById('partidaSxCId').value = '';
    appState.editingPartidaSxCId = null;
    appState.timeSolteirosStats = [];
    appState.timeCasadosStats = [];
    appState.timeSolteirosGuests = [];
    appState.timeCasadosGuests = [];

    if (id) {
        const partida = appState.partidasSxC.find(p => p.id === id);
        if (partida) {
            title.innerHTML = partida.status === 'finalizada'
                ? '<i class="fas fa-eye"></i> Detalhes da Partida SxC'
                : '<i class="fas fa-edit"></i> Editar Partida SxC';
            document.getElementById('partidaSxCId').value = partida.id;
            const dataStr = partida.data.split('T')[0];
            document.getElementById('partidaSxCData').value = dataStr;
            appState.editingPartidaSxCId = partida.id;

            // Restaurar estatísticas dos times
            appState.timeSolteirosStats = (partida.timeSolteirosStats || []).map(s => ({ ...s }));
            appState.timeCasadosStats = (partida.timeCasadosStats || []).map(s => ({ ...s }));
            appState.timeSolteirosGuests = (partida.timeSolteirosGuests || []).map(g => ({ ...g }));
            appState.timeCasadosGuests = (partida.timeCasadosGuests || []).map(g => ({ ...g }));

            // Restaurar melhor do jogo
            if (partida.melhorDoJogo) {
                document.getElementById('partidaSxCMelhorDoJogo').value = partida.melhorDoJogo;
            }
        }
    } else {
        title.innerHTML = '<i class="fas fa-plus"></i> Nova Partida Solteiro x Casado';
        const today = new Date();
        today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
        document.getElementById('partidaSxCData').value = today.toISOString().slice(0, 10);
    }

    renderTimeStatsSxC('Solteiros');
    renderTimeStatsSxC('Casados');
    renderGuestSectionSxC('Solteiros');
    renderGuestSectionSxC('Casados');
    updatePlacarDisplaySxC();
    modal.classList.add('active');
}

function closePartidaSxCModal() {
    document.getElementById('modalPartidaSxC')?.classList.remove('active');
    appState.editingPartidaSxCId = null;
    appState.timeSolteirosStats = [];
    appState.timeCasadosStats = [];
    appState.timeSolteirosGuests = [];
    appState.timeCasadosGuests = [];
}

function renderTimeStatsSxC(team) {
    const container = document.getElementById(`time${team}Stats`);
    const stats = team === 'Solteiros' ? appState.timeSolteirosStats : appState.timeCasadosStats;

    if (!container) return;

    if (stats.length === 0) {
        container.innerHTML = `
            <div class="team-stats-empty">
                <i class="fas fa-user-plus"></i>
                <p>Nenhum jogador escalado</p>
            </div>
        `;
        return;
    }

    container.innerHTML = stats.map((stat, index) => createPlayerStatRowSxC(stat, index, team)).join('');
}

function renderGuestSectionSxC(team) {
    const container = document.getElementById(`time${team}GuestList`);
    const guests = team === 'Solteiros' ? appState.timeSolteirosGuests : appState.timeCasadosGuests;

    if (!container) return;

    if (guests.length === 0) {
        container.innerHTML = '';
        return;
    }

    container.innerHTML = guests.map((guest, index) => `
        <div class="guest-row" data-index="${index}" data-team="${team}">
            <input type="text" class="guest-name" placeholder="Nome do convidado" value="${escapeHtml(guest.nome || '')}" onchange="updateGuestSxC('${team}', ${index}, 'nome', this.value)">
            <input type="number" class="guest-goals" min="0" max="99" value="${guest.gols || 0}" onchange="updateGuestSxC('${team}', ${index}, 'gols', this.value)" title="Gols do convidado">
            <button type="button" class="btn btn-icon btn-danger guest-remove" onclick="removeGuestFromTeamSxC('${team}', ${index})" title="Remover convidado">
                <i class="fas fa-trash"></i>
            </button>
        </div>
    `).join('');
}

function addGuestToTeamSxC(team) {
    const guests = team === 'Solteiros' ? appState.timeSolteirosGuests : appState.timeCasadosGuests;
    guests.push({ nome: '', gols: 0 });
    renderGuestSectionSxC(team);
    updatePlacarDisplaySxC();
    const inputs = document.querySelectorAll(`#time${team}GuestList .guest-name`);
    if (inputs.length > 0) {
        inputs[inputs.length - 1].focus();
    }
}

function removeGuestFromTeamSxC(team, index) {
    const guests = team === 'Solteiros' ? appState.timeSolteirosGuests : appState.timeCasadosGuests;
    guests.splice(index, 1);
    renderGuestSectionSxC(team);
    updatePlacarDisplaySxC();
}

function updateGuestSxC(team, index, field, value) {
    const guests = team === 'Solteiros' ? appState.timeSolteirosGuests : appState.timeCasadosGuests;
    if (guests[index]) {
        if (field === 'gols') {
            guests[index][field] = parseInt(value) || 0;
        } else {
            guests[index][field] = value;
        }
    }
    updatePlacarDisplaySxC();
}

function createPlayerStatRowSxC(stat, index, team) {
    const jogador = appState.jogadores.find(j => j.id === stat.jogadorId);
    if (!jogador) return '';

    const avatar = jogador.foto
        ? `<img src="${jogador.foto}" alt="${jogador.nome}">`
        : jogador.nome.charAt(0).toUpperCase();

    const posClass = jogador.posicao.toLowerCase();
    const posIcon = POSICAO_ICONS[jogador.posicao] || 'fa-user';
    const atrasoChecked = stat.atraso ? 'checked' : '';
    const convidadoChecked = stat.convidado ? 'checked' : '';

    return `
        <div class="player-stat-row" data-index="${index}" data-team="${team}">
            <div class="player-stat-main">
                <div class="player-stat-avatar">${avatar}</div>
                <div>
                    <div class="player-stat-name">${escapeHtml(jogador.nome)}</div>
                    <span class="player-stat-pos ${posClass}"><i class="fas ${posIcon}"></i> ${jogador.posicao}</span>
                </div>
            </div>
            <div class="player-stat-fields">
                <div class="stat-field stat-field-goals">
                    <label>Gols</label>
                    <input type="number" class="stat-gols" min="0" max="99" value="${stat.gols || 0}" onchange="updatePlayerStatSxC('${team}', ${index}, 'gols', this.value)">
                </div>
                <div class="stat-field stat-field-own-goals">
                    <label>Gols Contra</label>
                    <input type="number" class="stat-gols-contra" min="0" max="99" value="${stat.golsContra || 0}" onchange="updatePlayerStatSxC('${team}', ${index}, 'golsContra', this.value)">
                </div>
                <div class="stat-field stat-field-cards">
                    <label>Cartão</label>
                    <select class="stat-cartao" onchange="updatePlayerStatSxC('${team}', ${index}, 'cartao', this.value)">
                        <option value="">Nenhum</option>
                        <option value="azul" ${stat.cartao === 'azul' ? 'selected' : ''}>Azul</option>
                        <option value="vermelho" ${stat.cartao === 'vermelho' ? 'selected' : ''}>Vermelho</option>
                    </select>
                </div>
                <div class="stat-field stat-field-delay stat-field-checkbox">
                    <input type="checkbox" class="stat-atraso" ${atrasoChecked} onchange="updatePlayerStatSxC('${team}', ${index}, 'atraso', this.checked)">
                    <label>Atrasado</label>
                </div>
                <div class="stat-field stat-field-guest stat-field-checkbox">
                    <input type="checkbox" class="stat-convidado" ${convidadoChecked} onchange="updatePlayerStatSxC('${team}', ${index}, 'convidado', this.checked)">
                    <label>Convidado</label>
                </div>
            </div>
            <button type="button" class="player-stat-remove" onclick="removePlayerFromTeamSxC('${team}', ${index})" title="Remover jogador">
                <i class="fas fa-trash"></i>
            </button>
        </div>
    `;
}

function updatePlayerStatSxC(team, index, field, value) {
    const stats = team === 'Solteiros' ? appState.timeSolteirosStats : appState.timeCasadosStats;
    if (stats[index]) {
        if (field === 'gols' || field === 'golsContra' || field === 'atraso') {
            stats[index][field] = field === 'atraso' ? (value ? 1 : 0) : (parseInt(value) || 0);
        } else if (field === 'convidado') {
            stats[index][field] = value ? 1 : 0;
        } else {
            stats[index][field] = value;
        }
    }
    updatePlacarDisplaySxC();
}

function updatePlacarDisplaySxC() {
    // Solteiros: gols normais + gols contra dos Casados + gols de convidados dos Solteiros
    const golsNormaisSolteiros = appState.timeSolteirosStats.reduce((sum, s) => sum + (s.gols || 0), 0);
    const golsContraCasados = appState.timeCasadosStats.reduce((sum, s) => sum + (s.golsContra || 0), 0);
    const golsConvidadosSolteiros = appState.timeSolteirosGuests.reduce((sum, g) => sum + (g.gols || 0), 0);
    const placarSolteiros = golsNormaisSolteiros + golsContraCasados + golsConvidadosSolteiros;

    // Casados: gols normais + gols contra dos Solteiros + gols de convidados dos Casados
    const golsNormaisCasados = appState.timeCasadosStats.reduce((sum, s) => sum + (s.gols || 0), 0);
    const golsContraSolteiros = appState.timeSolteirosStats.reduce((sum, s) => sum + (s.golsContra || 0), 0);
    const golsConvidadosCasados = appState.timeCasadosGuests.reduce((sum, g) => sum + (g.gols || 0), 0);
    const placarCasados = golsNormaisCasados + golsContraSolteiros + golsConvidadosCasados;

    document.getElementById('placarSolteiros').value = placarSolteiros;
    document.getElementById('placarCasados').value = placarCasados;
}

function removePlayerFromTeamSxC(team, index) {
    const stats = team === 'Solteiros' ? appState.timeSolteirosStats : appState.timeCasadosStats;
    const removed = stats.splice(index, 1)[0];
    const jogador = appState.jogadores.find(j => j.id === removed?.jogadorId);
    renderTimeStatsSxC(team);
    updatePlacarDisplaySxC();
    if (jogador) showToast(`${jogador.nome} removido dos ${team}`, 'info');
}

function savePartidaSxC(e) {
    e.preventDefault();

    const data = document.getElementById('partidaSxCData').value;
    const melhorDoJogo = document.getElementById('partidaSxCMelhorDoJogo').value.trim();

    if (!data) {
        showToast('Data da partida é obrigatória', 'error');
        return;
    }

    if (appState.timeSolteirosStats.length === 0 && appState.timeCasadosStats.length === 0) {
        showToast('Escale pelo menos um jogador em algum time', 'warning');
        return;
    }

    // Calcular placar
    const golsNormaisSolteiros = appState.timeSolteirosStats.reduce((sum, s) => sum + (s.gols || 0), 0);
    const golsContraCasados = appState.timeCasadosStats.reduce((sum, s) => sum + (s.golsContra || 0), 0);
    const golsConvidadosSolteiros = appState.timeSolteirosGuests.reduce((sum, g) => sum + (g.gols || 0), 0);
    const placarSolteiros = golsNormaisSolteiros + golsContraCasados + golsConvidadosSolteiros;

    const golsNormaisCasados = appState.timeCasadosStats.reduce((sum, s) => sum + (s.gols || 0), 0);
    const golsContraSolteiros = appState.timeSolteirosStats.reduce((sum, s) => sum + (s.golsContra || 0), 0);
    const golsConvidadosCasados = appState.timeCasadosGuests.reduce((sum, g) => sum + (g.gols || 0), 0);
    const placarCasados = golsNormaisCasados + golsContraSolteiros + golsConvidadosCasados;

    // Preparar dados dos times para salvamento
    const timeSolteiros = appState.timeSolteirosStats.map(s => {
        const j = appState.jogadores.find(x => x.id === s.jogadorId);
        return j ? { id: j.id, nome: j.nome, posicao: j.posicao } : null;
    }).filter(Boolean);

    const timeCasados = appState.timeCasadosStats.map(s => {
        const j = appState.jogadores.find(x => x.id === s.jogadorId);
        return j ? { id: j.id, nome: j.nome, posicao: j.posicao } : null;
    }).filter(Boolean);

    const timeSolteirosStats = appState.timeSolteirosStats.map(s => ({ ...s }));
    const timeCasadosStats = appState.timeCasadosStats.map(s => ({ ...s }));
    const timeSolteirosGuests = appState.timeSolteirosGuests.map(g => ({ ...g }));
    const timeCasadosGuests = appState.timeCasadosGuests.map(g => ({ ...g }));

    const partidaData = {
        id: appState.editingPartidaSxCId || generateId(),
        data,
        status: 'finalizada',
        timeSolteiros,
        timeCasados,
        timeSolteirosStats,
        timeCasadosStats,
        timeSolteirosGuests,
        timeCasadosGuests,
        placar: { solteiros: placarSolteiros, casados: placarCasados },
        melhorDoJogo: melhorDoJogo || null,
        updatedAt: new Date().toISOString()
    };

    if (appState.editingPartidaSxCId) {
        const idx = appState.partidasSxC.findIndex(p => p.id === appState.editingPartidaSxCId);
        if (idx >= 0) {
            partidaData.createdAt = appState.partidasSxC[idx].createdAt;
            appState.partidasSxC[idx] = partidaData;
            showToast('Partida SxC atualizada!', 'success');
        }
    } else {
        partidaData.createdAt = new Date().toISOString();
        appState.partidasSxC.push(partidaData);
        showToast('Partida Solteiro x Casado registrada!', 'success');
    }

    markUnsavedChanges();
    saveData();
    closePartidaSxCModal();
    renderPartidasSxC();
    updateDashboard();
    renderPremiacao(); // Atualizar premiação para incluir "Melhor do Solteiro x Casado"
}

function deletePartidaSxC(id) {
    const partida = appState.partidasSxC.find(p => p.id === id);
    if (!partida) return;

    showConfirm(
        'Excluir Partida SxC',
        `Excluir a partida Solteiro x Casado de ${formatDate(partida.data)}?`,
        () => {
            appState.partidasSxC = appState.partidasSxC.filter(p => p.id !== id);
            markUnsavedChanges();
            saveData();
            renderPartidasSxC();
            updateDashboard();
            renderPremiacao();
            showToast('Partida SxC excluída', 'warning');
        }
    );
}

// Modal de seleção de jogadores para SxC
function openSelecaoJogadoresModalSxC(team) {
    appState.selectionTeam = team;
    appState.selectedPlayersForModal = [];

    const modal = document.getElementById('modalSelecaoJogadores');
    document.getElementById('selectionTeamName').textContent = team;
    document.getElementById('searchSelecaoJogadores').value = '';

    renderSelecaoJogadoresSxC();
    updateSelecaoConfirmButton();
    modal.classList.add('active');
}

function renderSelecaoJogadoresSxC() {
    const container = document.getElementById('playersSelectionList');
    const search = document.getElementById('searchSelecaoJogadores')?.value.toLowerCase() || '';
    const team = appState.selectionTeam;

    // Obter IDs dos jogadores já escalados (em ambos os times SxC)
    const escaladosIds = new Set([
        ...appState.timeSolteirosStats.map(s => s.jogadorId),
        ...appState.timeCasadosStats.map(s => s.jogadorId)
    ]);

    // Filtrar apenas jogadores ATIVOS
    let filtered = appState.jogadores.filter(j => j.ativo !== false);

    if (search) {
        filtered = filtered.filter(j =>
            j.nome.toLowerCase().includes(search)
        );
    }

    // Ordenar por hierarquia de posição, depois alfabético
    filtered.sort((a, b) => {
        const ordemA = POSICAO_ORDEM[a.posicao] || 99;
        const ordemB = POSICAO_ORDEM[b.posicao] || 99;
        if (ordemA !== ordemB) return ordemA - ordemB;
        return a.nome.localeCompare(b.nome);
    });

    if (filtered.length === 0) {
        const totalAtivos = appState.jogadores.filter(j => j.ativo !== false).length;
        container.innerHTML = `
            <div class="empty-state" style="grid-column: 1 / -1; padding: var(--spacing-xl);">
                <i class="fas fa-users"></i>
                <p>${appState.jogadores.length === 0 ? 'Nenhum jogador cadastrado' : totalAtivos === 0 ? 'Nenhum jogador ativo' : 'Nenhum jogador encontrado'}</p>
            </div>
        `;
        return;
    }

    container.innerHTML = filtered.map(j => {
        const isEscalado = escaladosIds.has(j.id);
        const isSelected = appState.selectedPlayersForModal.includes(j.id);
        const posClass = j.posicao.toLowerCase();
        const posIcon = POSICAO_ICONS[j.posicao] || 'fa-user';
        const avatar = j.foto
            ? `<img src="${j.foto}" alt="${j.nome}">`
            : j.nome.charAt(0).toUpperCase();

        return `
            <label class="player-checkbox ${isEscalado ? 'disabled' : ''} ${isSelected ? 'selected' : ''}"
                   data-id="${j.id}"
                   ${isEscalado ? 'title="Jogador já escalado nesta partida"' : ''}>
                <input type="checkbox"
                       value="${j.id}"
                       ${isEscalado ? 'disabled' : ''}
                       ${isSelected ? 'checked' : ''}
                       onchange="toggleSelecaoJogador('${j.id}', this.checked)">
                <div class="player-checkbox-info">
                    <div class="player-checkbox-avatar">${avatar}</div>
                    <div>
                        <span class="player-checkbox-name">${escapeHtml(j.nome)}</span>
                        <span class="player-checkbox-pos ${posClass}">
                            <i class="fas ${posIcon}"></i> ${j.posicao}
                        </span>
                    </div>
                </div>
                ${isEscalado ? '<span class="player-checkbox-badge" style="font-size: 0.65rem; color: var(--color-text-muted); padding: 2px 6px; background: var(--color-bg-elevated); border-radius: var(--radius-sm);">Já escalado</span>' : ''}
            </label>
        `;
    }).join('');
}

// Confirmar seleção para SxC (reutiliza a mesma lógica, mas adiciona ao time correto)
function confirmSelecaoJogadoresSxC() {
    if (appState.selectedPlayersForModal.length === 0) {
        showToast('Nenhum jogador selecionado', 'warning');
        return;
    }

    const team = appState.selectionTeam;
    const stats = team === 'Solteiros' ? appState.timeSolteirosStats : appState.timeCasadosStats;

    appState.selectedPlayersForModal.forEach(jogadorId => {
        const jogador = appState.jogadores.find(j => j.id === jogadorId);
        if (jogador) {
            stats.push({
                jogadorId: jogador.id,
                gols: 0,
                golsContra: 0,
                cartao: '',
                atraso: 0,
                convidado: 0
            });
        }
    });

    const nomes = appState.selectedPlayersForModal.map(id => {
        const j = appState.jogadores.find(x => x.id === id);
        return j ? j.nome : '';
    }).join(', ');

    showToast(`${nomes} adicionado(s) aos ${team}`, 'success');

    renderTimeStatsSxC(team);
    updatePlacarDisplaySxC();
    closeSelecaoJogadoresModal();
}

// ========================================
// CLASSIFICAÇÃO - Regras Oficiais Pelada do Quebra
// ========================================

function calculateClassificacao() {
    const stats = {};

    // Inicializar stats apenas para jogadores ATIVOS
    appState.jogadores.filter(j => j.ativo !== false).forEach(j => {
        stats[j.id] = {
            jogador: j,
            PJ: 0, V: 0, E: 0, D: 0,
            GP: 0, GC: 0, SG: 0,
            CA: 0, CAzul: 0, CV: 0,  // CA = Amarelo (estatística), CAzul = Azul (penaliza), CV = Vermelho
            Pres: 0, Atr: 0, Conv: 0,
            Gols: 0, Assists: 0,
            // Para cálculo de atraso: guardar pts de jogo por partida
            ptsJogoPorPartida: [],  // { partidaId, ptsJogo, atrasou }
            pontos: 0,
            pontosAtraso: 0,  // Total de pontos perdidos por atraso (negativo)
            aproveitamento: 0
        };
    });

    // Processar partidas finalizadas
    appState.partidas
        .filter(p => p.status === 'finalizada')
        .forEach(p => {
            const timeA = p.timeA || [];
            const timeB = p.timeB || [];
            const placarA = p.placar?.timeA || 0;
            const placarB = p.placar?.timeB || 0;
            const sumula = p.sumula || {};

            // Determinar resultado para cada time
            const resultadoA = placarA > placarB ? 'V' : (placarA === placarB ? 'E' : 'D');
            const resultadoB = placarB > placarA ? 'V' : (placarA === placarB ? 'E' : 'D');
            const ptsJogoA = resultadoA === 'V' ? 3 : (resultadoA === 'E' ? 1 : 0);
            const ptsJogoB = resultadoB === 'V' ? 3 : (resultadoB === 'E' ? 1 : 0);

            // Sets de IDs atrasados para lookup rápido
            const atrasadosIds = new Set((sumula.atrasos || []).map(a => a.jogadorId));
            const convidadosPorJogador = {};
            (sumula.convidados || []).forEach(c => {
                convidadosPorJogador[c.jogadorId] = (convidadosPorJogador[c.jogadorId] || 0) + 1;
            });

            // Cartões
            const cartoesPorJogador = {};
            (sumula.cartoes || []).forEach(c => {
                if (!cartoesPorJogador[c.jogadorId]) cartoesPorJogador[c.jogadorId] = { amarelo: 0, azul: 0, vermelho: 0 };
                if (c.tipo === 'amarelo') cartoesPorJogador[c.jogadorId].amarelo++;
                else if (c.tipo === 'azul') cartoesPorJogador[c.jogadorId].azul++;
                else if (c.tipo === 'vermelho') cartoesPorJogador[c.jogadorId].vermelho++;
            });

            // Gols
            ;(sumula.gols || []).forEach(g => {
                if (stats[g.jogadorId]) {
                    stats[g.jogadorId].Gols++;
                    stats[g.jogadorId].GP++;
                }
            });

            // Processar Time A
            timeA.forEach(j => {
                if (!stats[j.id]) return;
                const s = stats[j.id];
                s.PJ++;
                if (resultadoA === 'V') s.V++;
                else if (resultadoA === 'E') s.E++;
                else s.D++;
                s.GC += placarB;
                s.Pres++;  // Presença fixa

                // Atraso: registra pts de jogo desta partida e se atrasou
                const atrasou = atrasadosIds.has(j.id);
                if (atrasou) s.Atr++;
                s.ptsJogoPorPartida.push({ partidaId: p.id, ptsJogo: ptsJogoA, atrasou });

                // Convidados
                if (convidadosPorJogador[j.id]) {
                    s.Conv += convidadosPorJogador[j.id];
                }

                // Cartões (apenas Azul e Vermelho)
                if (cartoesPorJogador[j.id]) {
                    s.CAzul += cartoesPorJogador[j.id].azul || 0;
                    s.CV += cartoesPorJogador[j.id].vermelho || 0;
                }
            });

            // Processar Time B
            timeB.forEach(j => {
                if (!stats[j.id]) return;
                const s = stats[j.id];
                s.PJ++;
                if (resultadoB === 'V') s.V++;
                else if (resultadoB === 'E') s.E++;
                else s.D++;
                s.GC += placarA;
                s.Pres++;  // Presença fixa

                // Atraso
                const atrasou = atrasadosIds.has(j.id);
                if (atrasou) s.Atr++;
                s.ptsJogoPorPartida.push({ partidaId: p.id, ptsJogo: ptsJogoB, atrasou });

                // Convidados
                if (convidadosPorJogador[j.id]) {
                    s.Conv += convidadosPorJogador[j.id];
                }

                // Cartões (apenas Azul e Vermelho)
                if (cartoesPorJogador[j.id]) {
                    s.CAzul += cartoesPorJogador[j.id].azul || 0;
                    s.CV += cartoesPorJogador[j.id].vermelho || 0;
                }
            });
        });

    // Calcular pontos finais para cada jogador
    Object.values(stats).forEach(s => {
        s.SG = s.GP - s.GC;

        const sc = appState.scoring;

        // 1. Pontos por vitórias/empates/derrotas (usando valores configuráveis)
        let pts = s.V * (sc.vitoria || 3) + s.E * (sc.empate || 1) + s.D * (sc.derrota || 0);

        // 2. Presença: +1 por partida jogada (fixo, não perdido por atraso)
        pts += s.Pres * (sc.presenca || 1);

        // 3. Convidados: +1 por convidado
        pts += s.Conv * (sc.convidado || 1);

        // 4. Cartão Azul
        pts += s.CAzul * (sc.cartao_azul || -5);

        // 5. Cartão Vermelho
        pts += s.CV * (sc.cartao_vermelho || -10);

        // 7. Atraso: perde pontos de jogo (vitória/empate) das partidas onde atrasou, mas mantém +1 presença
        let pontosPerdidosAtraso = 0;
        s.ptsJogoPorPartida.forEach(pj => {
            if (pj.atrasou && pj.ptsJogo > 0) {
                pontosPerdidosAtraso += pj.ptsJogo;  // Perde os 3 ou 1 pontos do jogo
            }
        });
        s.pontosAtraso = -pontosPerdidosAtraso;  // Negativo para exibição
        pts -= pontosPerdidosAtraso;

        s.pontos = pts;

        // Aproveitamento % = (Pontos obtidos / Pontos possíveis) * 100
        // Pontos possíveis = PJ * 3 (vitória) + PJ * 1 (presença) = PJ * 4
        // Mas como a regra oficial não define explicitamente, usamos:
        // Aproveitamento = (V*3 + E*1) / (PJ*3) * 100 = % de pontos de jogo conquistados
        // Ou pode ser: pontos totais / (PJ * 4) * 100 (considerando presença max)
        // Vou usar a definição padrão de futebol: pontos de jogo / (PJ * 3) * 100
        const pontosJogoMax = s.PJ * 3;
        const pontosJogoObtidos = s.V * 3 + s.E * 1;
        s.aproveitamento = pontosJogoMax > 0 ? ((pontosJogoObtidos / pontosJogoMax) * 100) : 0;

        // Total de cartões penalizáveis (azul + vermelho) para desempate
        s.totalCartoesPenalidade = s.CAzul + s.CV;
    });

    // Ordenação conforme critérios oficiais de desempate:
    // Jogadores com PJ > 0: 1. Pontos (maior), 2. Vitórias, 3. Empates, 4. Derrotas (menor),
    // 5. Nº de Jogos (maior), 6. Aproveitamento %, 7. Menos Cartões, 8. Convidados, 9. Nome
    // Jogadores com PJ = 0: ordenados alfabeticamente, aparecem no final
    return Object.values(stats)
        .sort((a, b) => {
            const aHasGames = a.PJ > 0;
            const bHasGames = b.PJ > 0;

            // Jogadores sem jogos vão para o final
            if (aHasGames !== bHasGames) {
                return aHasGames ? -1 : 1;
            }

            // Se ambos não têm jogos, ordenar alfabeticamente
            if (!aHasGames && !bHasGames) {
                return a.jogador.nome.localeCompare(b.jogador.nome);
            }

            // Ambos têm jogos - aplicar critérios de desempate
            // 1. Pontos
            if (b.pontos !== a.pontos) return b.pontos - a.pontos;
            // 2. Vitórias
            if (b.V !== a.V) return b.V - a.V;
            // 3. Empates
            if (b.E !== a.E) return b.E - a.E;
            // 4. Derrotas (menor)
            if (a.D !== b.D) return a.D - b.D;
            // 5. Nº de Jogos (maior)
            if (b.PJ !== a.PJ) return b.PJ - a.PJ;
            // 6. Aproveitamento % (maior)
            if (b.aproveitamento !== a.aproveitamento) return b.aproveitamento - a.aproveitamento;
            // 7. Menos Cartões penalizáveis (azul + vermelho)
            if (a.totalCartoesPenalidade !== b.totalCartoesPenalidade) return a.totalCartoesPenalidade - b.totalCartoesPenalidade;
            // 8. Convidados (maior)
            if (b.Conv !== a.Conv) return b.Conv - a.Conv;
            // 9. Nome (alfabético)
            return a.jogador.nome.localeCompare(b.jogador.nome);
        });
}

// Função mantida para compatibilidade (não usada no novo cálculo)
function calculatePontos(s) {
    const sc = appState.scoring;
    let pts = 0;
    pts += s.V * sc.vitoria;
    pts += s.E * sc.empate;
    pts += s.D * sc.derrota;
    pts += s.Pres * sc.presenca;
    pts += s.Conv * sc.convidado;
    pts += s.CAzul * sc.cartao_azul;
    pts += s.CV * sc.cartao_vermelho;
    // Atraso calculado separadamente
    return pts;
}

function renderClassificacao() {
    const tbody = document.getElementById('rankingBody');
    const classificacao = calculateClassificacao();

    if (classificacao.length === 0) {
        tbody.innerHTML = '<tr class="empty-row"><td colspan="13">Nenhum dado para exibir. Cadastre jogadores e finalize partidas.</td></tr>';
        return;
    }

    tbody.innerHTML = classificacao.map((s, i) => {
        const j = s.jogador;
        const avatar = j.foto
            ? `<img src="${j.foto}" alt="${j.nome}">`
            : j.nome.charAt(0).toUpperCase();
        const posClass = j.posicao.toLowerCase();
        const isChamp = i === 0 ? 'champion' : '';

        // Cores para pontos de atraso (negativo = vermelho)
        const atrasoColor = s.pontosAtraso < 0 ? 'var(--color-danger)' : 'var(--color-success)';
        const aproveitamentoColor = s.aproveitamento >= 50 ? 'var(--color-success)' : (s.aproveitamento >= 30 ? 'var(--color-warning)' : 'var(--color-danger)');

        return `
            <tr class="${isChamp}">
                <td class="pos ${isChamp}">${i + 1}</td>
                <td class="player-name-col">
                    <div class="player-avatar-mini">${avatar}</div>
                    <div class="player-info-col">
                        <span class="player-main-name">${escapeHtml(j.nome)}</span>
                    </div>
                </td>
                <td class="pts" style="font-size: 1.1rem; font-weight: 700;">${s.pontos}</td>
                <td style="color: var(--color-success)">${s.V}</td>
                <td style="color: var(--color-warning)">${s.E}</td>
                <td style="color: var(--color-danger)">${s.D}</td>
                <td>${s.PJ}</td>
                <td style="color: var(--color-success)">${s.Gols}</td>
                <td style="color: ${aproveitamentoColor}">${s.aproveitamento.toFixed(1)}%</td>
                <td style="color: var(--color-info)">${s.Pres}</td>
                <td style="color: var(--color-info)">${s.CAzul}</td>
                <td style="color: var(--color-danger)">${s.CV}</td>
                <td style="color: ${atrasoColor}">${s.pontosAtraso}</td>
                <td style="color: var(--color-primary)">${s.Conv}</td>
            </tr>
        `;
    }).join('');
}

function renderScoringCriteria() {
    const container = document.getElementById('criteriaGrid');
    const criteria = [
        { key: 'vitoria', label: 'Vitória', desc: 'Pontos por vitória (padrão: 3)', fixed: true },
        { key: 'empate', label: 'Empate', desc: 'Pontos por empate (padrão: 1)', fixed: true },
        { key: 'derrota', label: 'Derrota', desc: 'Pontos por derrota (padrão: 0)', fixed: true },
        { key: 'cartao_azul', label: 'Cartão Azul', desc: 'Penalização por cartão azul (padrão: -5)' },
        { key: 'cartao_vermelho', label: 'Cartão Vermelho', desc: 'Penalização por cartão vermelho (padrão: -10)' },
        { key: 'presenca', label: 'Presença', desc: 'Pontos por presença no jogo (padrão: +1, fixo)' },
        { key: 'convidado', label: 'Convidado', desc: 'Pontos por convidado levado (padrão: +1)' },
        { key: 'clean_sheet_goleiro', label: 'Clean Sheet (GK)', desc: 'Pontos por jogo sem levar gol - Goleiro (padrão: 0)' },
        { key: 'clean_sheet_linha', label: 'Clean Sheet (Linha)', desc: 'Pontos por jogo sem levar gol - Linha (padrão: 0)' }
    ];

    container.innerHTML = criteria.map(c => `
        <div class="criterion-item">
            <span class="criterion-label">${c.label}${c.fixed ? ' <span style="color:var(--color-text-muted);font-size:0.65rem;">(fixo)</span>' : ''}</span>
            <div class="criterion-value">
                <input type="number" step="1" value="${appState.scoring[c.key]}" data-key="${c.key}" onchange="updateScoring(this)" ${c.fixed ? 'disabled title="Valor fixo pela regra oficial"' : ''}>
                <span class="criterion-desc">${c.desc}</span>
            </div>
        </div>
    `).join('');

    // Nota explicativa
    const nota = document.createElement('div');
    nota.style.cssText = 'margin-top: var(--spacing-lg); padding: var(--spacing-md); background: var(--color-info-bg); border: 1px solid var(--color-info); border-radius: var(--radius-md); font-size: 0.8rem; color: var(--color-info);';
    nota.innerHTML = `
        <strong><i class="fas fa-info-circle"></i> Regras de Pontuação Oficiais:</strong>
        <ul style="margin: var(--spacing-sm) 0 0 var(--spacing-lg); line-height: 1.8;">
            <li><strong>Vitória:</strong> 3 pts | <strong>Empate:</strong> 1 pt | <strong>Derrota:</strong> 0 pts</li>
            <li><strong>Presença:</strong> +1 pt por jogo (fixo, não perdido por atraso)</li>
            <li><strong>Convidado:</strong> +1 pt por convidado levado</li>
            <li><strong>Cartão Azul:</strong> -5 pts | <strong>Cartão Vermelho:</strong> -10 pts</li>
            <li><strong>Atraso:</strong> Perde pontos de jogo (vitória/empate) da partida, mantém +1 presença</li>
        </ul>
        <p style="margin-top: var(--spacing-sm); font-size: 0.75rem;"><strong>Critérios de Desempate:</strong> 1) Pontos → 2) Vitórias → 3) Empates → 4) Derrotas (menor) → 5) Nº Jogos → 6) Aproveitamento% → 7) Menos cartões (Azul+Vermelho) → 8) Convidados</p>
    `;
    container.appendChild(nota);
}

window.updateScoring = function(input) {
    const key = input.dataset.key;
    // Garantir valor inteiro
    const value = parseInt(input.value) || 0;
    input.value = value; // Força o input a mostrar o valor inteiro
    appState.scoring[key] = value;
    markUnsavedChanges();
    saveData();
    renderClassificacao();
    renderPremiacao();
    showToast('Critério atualizado', 'success');
};

// ========================================
// PREMIAÇÃO
// ========================================

function renderPremiacao() {
    const classificacao = calculateClassificacao();
    const artilheiro = getArtilheiro();

    // Campeão Geral
    renderAward('awardCampeao', classificacao[0], 'pontos', 'pts');

    // Artilheiro
    renderAward('awardArtilheiro', artilheiro, 'gols', 'gols');

    // Por posição - Melhor de cada posição (baseado na classificação geral)
    POSICOES.forEach(pos => {
        const melhor = classificacao.find(s => s.jogador.posicao === pos);
        // Gerar ID do elemento: remover espaços e acentos para "Cabeça de Área"
        const elementId = pos === 'Cabeça de Área' ? 'awardCabecaDeArea' : `award${pos.charAt(0).toUpperCase() + pos.slice(1)}`;
        if (melhor) {
            renderAward(elementId, melhor, 'pontos', 'pts');
        } else {
            // Nenhum jogador elegível nessa posição
            renderAwardEmpty(elementId);
        }
    });

    // Fair Play (menos cartões - amarelo + azul + vermelho)
    const comJogos = classificacao.filter(s => s.PJ > 0);
    if (comJogos.length > 0) {
        const fairPlay = comJogos.reduce((best, curr) => {
            // Fair Play = menos cartões somados (Amarelo + Azul + Vermelho)
            // Nota: CA armazena amarelos, CAzul armazena azuis, CV armazena vermelhos
            const bestCards = (best.CA || 0) + (best.CAzul || 0) + (best.CV || 0);
            const currCards = (curr.CA || 0) + (curr.CAzul || 0) + (curr.CV || 0);

            if (currCards !== bestCards) {
                return currCards < bestCards ? curr : best;
            }
            // Desempate: menos cartões vermelhos, depois menos azuis, depois menos amarelos
            if (curr.CV !== best.CV) return curr.CV < best.CV ? curr : best;
            if (curr.CAzul !== best.CAzul) return curr.CAzul < best.CAzul ? curr : best;
            if (curr.CA !== best.CA) return curr.CA < best.CA ? curr : best;
            // Desempate final: mais pontos na classificação
            return curr.pontos > best.pontos ? curr : best;
        }, comJogos[0]);

        const totalAmarelo = fairPlay.CA || 0;
        const totalAzul = fairPlay.CAzul || 0;
        const totalVermelho = fairPlay.CV || 0;
        const totalCards = totalAmarelo + totalAzul + totalVermelho;

        renderAward('awardFairPlay', fairPlay, 'cartões', 'total',
            `${totalCards} cartões (🟨 ${totalAmarelo} | 🟦 ${totalAzul} | 🟥 ${totalVermelho})`);
    } else {
        renderAwardEmpty('awardFairPlay');
    }

    // Mais Presenças
    if (comJogos.length > 0) {
        const maisPresencas = comJogos.reduce((best, curr) => curr.Pres > best.Pres ? curr : best, comJogos[0]);
        renderAward('awardPresencas', maisPresencas, 'presenças', 'Pres', `${maisPresencas.Pres}/${maisPresencas.PJ}`);
    } else {
        renderAwardEmpty('awardPresencas');
    }

    // Melhor do Solteiro x Casado (baseado em gols nas partidas SxC)
    let melhorSxC = null;
    if (appState.partidasSxC.length > 0) {
        const golsSxC = {};
        appState.partidasSxC
            .filter(p => p.status === 'finalizada' && p.sumula?.gols)
            .forEach(p => {
                p.sumula.gols.forEach(g => {
                    if (g.tipo === 'normal') {
                        if (!golsSxC[g.jogadorId]) golsSxC[g.jogadorId] = { count: 0, jogador: g.jogador };
                        golsSxC[g.jogadorId].count++;
                        golsSxC[g.jogadorId].jogador = g.jogador;
                    }
                });
            });

        let max = 0;
        Object.entries(golsSxC).forEach(([id, data]) => {
            if (data.count > max) {
                max = data.count;
                melhorSxC = { ...data.jogador, gols: data.count };
            }
        });
    }

    if (melhorSxC) {
        renderAward('awardMelhorSxC', melhorSxC, 'gols', 'gols');
    } else {
        renderAwardEmpty('awardMelhorSxC');
    }
}

function renderAwardEmpty(elementId) {
    const container = document.getElementById(elementId);
    if (!container) return;
    container.innerHTML = `<div class="winner-placeholder">Nenhum jogador elegível</div>`;
}

function renderAward(elementId, stats, label, unit, extra = null) {
    const container = document.getElementById(elementId);
    if (!container) return;

    if (!stats) {
        container.innerHTML = `<div class="winner-placeholder">Aguardando dados...</div>`;
        return;
    }

    // O stats pode ser:
    // - objeto completo da classificação (tem stats.jogador, stats.pontos, etc.)
    // - objeto do artilheiro (já é flat: stats.nome, stats.gols, stats.id)
    const j = stats.jogador || stats; // artilheiro já é o jogador
    const avatar = j.foto
        ? `<img src="${j.foto}" alt="${j.nome}">`
        : j.nome.charAt(0).toUpperCase();

    let value = '';
    if (unit === 'pts') value = `${stats.pontos} pts`;
    else if (unit === 'gols') value = `${stats.gols || stats.Gols || 0} gols`;
    else if (unit === 'total') value = extra; // Fair Play total
    else if (unit === 'Pres') value = extra; // Mais Presenças
    else if (unit === 'CA/CV') value = extra; // Legacy Fair Play
    else value = stats[unit] || 0;

    container.innerHTML = `
        <div class="winner-avatar">${avatar}</div>
        <div class="winner-name">${escapeHtml(j.nome)}</div>
        <div class="winner-stats">${value}</div>
    `;
}

// ========================================
// ARTILHARIA
// ========================================

function getArtilharia() {
    // Primeiro, coletar estatísticas de gols dos jogadores que marcaram
    const artilhariaMap = {};

    appState.partidas
        .filter(p => p.status === 'finalizada' && p.sumula?.gols)
        .forEach(p => {
            p.sumula.gols.forEach(g => {
                // Contar apenas gols normais (não gols contra)
                if (g.tipo === 'normal') {
                    if (!artilhariaMap[g.jogadorId]) {
                        artilhariaMap[g.jogadorId] = {
                            jogador: g.jogador,
                            gols: 0,
                            jogos: new Set()
                        };
                    }
                    artilhariaMap[g.jogadorId].gols++;
                    artilhariaMap[g.jogadorId].jogos.add(p.id);
                }
            });
        });

    // Criar array final apenas com jogadores ATIVOS
    const resultado = appState.jogadores
        .filter(j => j.ativo !== false)
        .map(jogador => {
            const data = artilhariaMap[jogador.id];
            if (data) {
                return {
                    jogador,
                    gols: data.gols,
                    jogos: data.jogos.size
                };
            } else {
                // Jogador sem gols
                return {
                    jogador,
                    gols: 0,
                    jogos: 0
                };
            }
        });

    // Ordenar: gols decrescente → jogos crescente → nome alfabético
    return resultado.sort((a, b) => {
        if (b.gols !== a.gols) return b.gols - a.gols;
        if (a.jogos !== b.jogos) return a.jogos - b.jogos;
        return a.jogador.nome.localeCompare(b.jogador.nome);
    });
}

function renderArtilharia() {
    const tbody = document.getElementById('artilhariaBody');
    const artilharia = getArtilharia();

    if (appState.jogadores.length === 0) {
        tbody.innerHTML = '<tr class="empty-row"><td colspan="5">Nenhum jogador cadastrado. Cadastre jogadores para ver a artilharia.</td></tr>';
        return;
    }

    tbody.innerHTML = artilharia.map((a, i) => {
        const j = a.jogador;
        const avatar = j.foto
            ? `<img src="${j.foto}" alt="${j.nome}">`
            : j.nome.charAt(0).toUpperCase();
        const posClass = (j.posicao || '').toLowerCase();
        const posIcon = POSICAO_ICONS[j.posicao] || 'fa-user';
        const isTop = i === 0 ? 'champion' : '';
        const golsColor = a.gols > 0 ? 'var(--color-success)' : 'var(--color-text-muted)';

        return `
            <tr class="${isTop}">
                <td class="pos ${isTop}">${i + 1}</td>
                <td class="player-name-col">
                    <div class="player-avatar-mini">${avatar}</div>
                    <div class="player-info-col">
                        <span class="player-main-name">${escapeHtml(j.nome)}</span>
                    </div>
                </td>
                <td>
                    <span class="player-position ${posClass}">
                        <i class="fas ${posIcon}"></i> ${j.posicao || '-'}
                    </span>
                </td>
                <td>${a.jogos}</td>
                <td style="color: ${golsColor}; font-weight: 700; font-size: 1.1rem;">${a.gols}</td>
            </tr>
        `;
    }).join('');
}

// ========================================
// UTILITÁRIOS DE EXPORTAÇÃO
// ========================================

// Cache do logo em base64 para evitar problemas de CORS
let logoBase64Cache = null;

async function getLogoBase64() {
    if (logoBase64Cache) return logoBase64Cache;

    try {
        const response = await fetch('logo-quebra.png');
        const blob = await response.blob();
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => {
                logoBase64Cache = reader.result;
                resolve(reader.result);
            };
            reader.readAsDataURL(blob);
        });
    } catch (e) {
        console.warn('Não foi possível carregar logo como base64, usando fallback SVG');
        // Fallback: SVG embutido com as cores do Pelada do Quebra
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="80" height="80">
            <defs>
                <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" style="stop-color:#FFD700;stop-opacity:1" />
                    <stop offset="100%" style="stop-color:#E6C200;stop-opacity:1" />
                </linearGradient>
            </defs>
            <rect width="100" height="100" rx="16" fill="url(#grad)"/>
            <text x="50" y="68" font-family="Arial, sans-serif" font-size="42" font-weight="bold" fill="#121212" text-anchor="middle">PQ</text>
        </svg>`;
        logoBase64Cache = 'data:image/svg+xml;base64,' + btoa(svg);
        return logoBase64Cache;
    }
}

// Configuração segura do html2canvas para evitar "Tainted canvas"
function getHtml2CanvasOptions(bgColor = '#ffffff') {
    return {
        scale: 2,
        useCORS: true,
        allowTaint: false,
        logging: false,
        backgroundColor: bgColor,
        // Ignorar elementos que podem causar taint
        ignoreElements: (element) => {
            // Ignorar se for uma imagem externa que não seja data URL
            if (element.tagName === 'IMG') {
                const src = element.src || '';
                return !src.startsWith('data:') && !src.startsWith('blob:');
            }
            return false;
        }
    };
}

// ========================================
// EXPORTAÇÃO - PDF (Partidas) - Súmula Resumida Limpa
// ========================================

async function exportPartidasPDF() {
    const partidas = [...appState.partidas]
        .filter(p => p.status === 'finalizada')
        .sort((a, b) => new Date(a.data) - new Date(b.data));

    if (partidas.length === 0) {
        showToast('Nenhuma partida finalizada para exportar', 'warning');
        return;
    }

    // Criar elemento HTML para conversão
    const container = document.createElement('div');
    container.style.cssText = `
        position: fixed;
        top: -9999px;
        left: -9999px;
        background: #ffffff;
        color: #121212;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        padding: 40px;
        width: 800px;
        max-width: 100%;
    `;

    const logoBase64 = await getLogoBase64();
    const timeANomeDefault = appState.teamConfig.timeANome || 'Time A';
    const timeBNomeDefault = appState.teamConfig.timeBNome || 'Time B';

    // Helper para obter evento do jogador na partida
    const getEventosJogador = (sumula, jogadorId) => {
        const eventos = [];

        // Gols
        const gols = (sumula.gols || []).filter(g => g.jogadorId === jogadorId && g.tipo === 'normal');
        if (gols.length > 0) {
            eventos.push({ tipo: 'gol', qtd: gols.length });
        }

        // Gols contra
        const golsContra = (sumula.gols || []).filter(g => g.jogadorId === jogadorId && g.tipo === 'contra');
        if (golsContra.length > 0) {
            eventos.push({ tipo: 'gol_contra', qtd: golsContra.length });
        }

        // Cartões
        const cartoes = (sumula.cartoes || []).filter(c => c.jogadorId === jogadorId);
        cartoes.forEach(c => {
            if (c.tipo === 'amarelo') eventos.push({ tipo: 'cartao_amarelo' });
            else if (c.tipo === 'azul') eventos.push({ tipo: 'cartao_azul' });
            else if (c.tipo === 'vermelho') eventos.push({ tipo: 'cartao_vermelho' });
        });

        // Atrasos
        const atrasos = (sumula.atrasos || []).filter(a => a.jogadorId === jogadorId);
        if (atrasos.length > 0) {
            eventos.push({ tipo: 'atraso', qtd: atrasos.length });
        }

        // Convidados
        const convidados = (sumula.convidados || []).filter(c => c.jogadorId === jogadorId);
        if (convidados.length > 0) {
            eventos.push({ tipo: 'convidado', qtd: convidados.length });
        }

        return eventos;
    };

    // Helper para renderizar badges de eventos
    const renderEventos = (eventos) => {
        if (eventos.length === 0) return '<span style="color: #999;">—</span>';

        return eventos.map(e => {
            switch(e.tipo) {
                case 'gol':
                    return `<span style="display: inline-flex; align-items: center; gap: 4px; background: #2ecc71; color: white; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: 600;">⚽ ${e.qtd}</span>`;
                case 'gol_contra':
                    return `<span style="display: inline-flex; align-items: center; gap: 4px; background: #e74c3c; color: white; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: 600;">⚽ GC${e.qtd > 1 ? '×' + e.qtd : ''}</span>`;
                case 'cartao_amarelo':
                    return `<span style="display: inline-flex; align-items: center; gap: 4px; background: #f39c12; color: white; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: 600;">🟨 Amarelo</span>`;
                case 'cartao_azul':
                    return `<span style="display: inline-flex; align-items: center; gap: 4px; background: #3498db; color: white; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: 600;">🟦 Azul</span>`;
                case 'cartao_vermelho':
                    return `<span style="display: inline-flex; align-items: center; gap: 4px; background: #e74c3c; color: white; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: 600;">🟥 Vermelho</span>`;
                case 'atraso':
                    return `<span style="display: inline-flex; align-items: center; gap: 4px; background: #5298db; color: white; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: 600;">⏰ Atraso${e.qtd > 1 ? '×' + e.qtd : ''}</span>`;
                case 'convidado':
                    return `<span style="display: inline-flex; align-items: center; gap: 4px; background: #ffd700; color: #121212; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: 600;">👥 Convidado${e.qtd > 1 ? '×' + e.qtd : ''}</span>`;
                default:
                    return '';
            }
        }).join(' ');
    };

    let html = `
        <div style="text-align: center; margin-bottom: 30px; border-bottom: 3px solid #FFD700; padding-bottom: 20px;">
            <img src="${logoBase64}" alt="Pelada do Quebra" style="width: 80px; height: 80px; border-radius: 12px; object-fit: cover; border: 3px solid #FFD700; margin-bottom: 15px;">
            <h1 style="color: #FFD700; font-size: 28px; margin: 0; font-weight: 700; text-transform: uppercase; letter-spacing: 2px;">Pelada do Quebra</h1>
            <p style="color: #666; margin: 8px 0 0; font-size: 14px;">Súmula Resumida de Partidas</p>
            <p style="color: #999; margin: 4px 0 0; font-size: 11px;">Gerado em ${formatDateTime(new Date())}</p>
        </div>
    `;

    partidas.forEach((p, idx) => {
        const sumula = p.sumula || {};
        const timeANome = p.timeANome || timeANomeDefault;
        const timeBNome = p.timeBNome || timeBNomeDefault;
        const placarA = p.placar?.timeA || 0;
        const placarB = p.placar?.timeB || 0;
        const dataPartida = formatDate(p.data);

        // Determinar cor do resultado
        let resultColor = '#FFD700'; // Empate
        if (placarA > placarB) resultColor = '#2ecc71'; // Time A venceu
        else if (placarB > placarA) resultColor = '#e74c3c'; // Time B venceu

        // Time A jogadores
        const timeAJogadores = (p.timeA || []).map(j => {
            const eventos = getEventosJogador(sumula, j.id);
            return { nome: j.nome, posicao: j.posicao, eventos };
        });

        // Time A convidados
        const timeAConvidados = (p.timeAGuests || []).map(g => {
            const eventos = [];
            if (g.gols > 0) eventos.push({ tipo: 'gol', qtd: g.gols });
            return { nome: g.nome || 'Convidado', posicao: 'Convidado', eventos };
        });

        // Time B jogadores
        const timeBJogadores = (p.timeB || []).map(j => {
            const eventos = getEventosJogador(sumula, j.id);
            return { nome: j.nome, posicao: j.posicao, eventos };
        });

        // Time B convidados
        const timeBConvidados = (p.timeBGuests || []).map(g => {
            const eventos = [];
            if (g.gols > 0) eventos.push({ tipo: 'gol', qtd: g.gols });
            return { nome: g.nome || 'Convidado', posicao: 'Convidado', eventos };
        });

        const allTimeA = [...timeAJogadores, ...timeAConvidados];
        const allTimeB = [...timeBJogadores, ...timeBConvidados];
        const maxRows = Math.max(allTimeA.length, allTimeB.length);

        html += `
            <div style="margin-bottom: 30px; page-break-inside: avoid; border: 1px solid #e0e0e0; border-radius: 12px; overflow: hidden; background: #fafafa;">
                <!-- Cabeçalho da Partida -->
                <div style="background: linear-gradient(90deg, #121212 0%, #1e1e1e 100%); color: white; padding: 16px 20px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
                        <div style="display: flex; align-items: center; gap: 12px;">
                            <span style="font-size: 14px; color: #FFD700; font-weight: 600;">${dataPartida}</span>
                            <span style="background: ${resultColor}; color: white; padding: 4px 12px; border-radius: 20px; font-size: 11px; font-weight: 700; text-transform: uppercase;">Finalizada</span>
                        </div>
                        <div style="font-size: 28px; font-weight: 800; color: #FFD700; letter-spacing: 2px;">
                            ${timeANome} <span style="color: ${resultColor};">${placarA} × ${placarB}</span> ${timeBNome}
                        </div>
                    </div>
                </div>

                <!-- Corpo: Duas Colunas -->
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0;">
                    <!-- Time A -->
                    <div style="background: white; padding: 16px; border-right: 1px solid #e0e0e0;">
                        <h3 style="margin: 0 0 12px 0; font-size: 14px; font-weight: 700; color: #121212; text-transform: uppercase; letter-spacing: 1px; border-bottom: 2px solid #FFD700; padding-bottom: 8px;">${timeANome}</h3>
                        <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
                            <thead>
                                <tr style="background: #f5f5f5;">
                                    <th style="padding: 8px; text-align: left; font-weight: 600; color: #666; font-size: 10px; text-transform: uppercase;">Jogador</th>
                                    <th style="padding: 8px; text-align: left; font-weight: 600; color: #666; font-size: 10px; text-transform: uppercase;">Posição</th>
                                    <th style="padding: 8px; text-align: left; font-weight: 600; color: #666; font-size: 10px; text-transform: uppercase;">Eventos</th>
                                </tr>
                            </thead>
                            <tbody>
        `;

        if (allTimeA.length === 0) {
            html += `
                <tr>
                    <td colspan="3" style="padding: 16px; text-align: center; color: #999; font-size: 12px;">Nenhum jogador escalado</td>
                </tr>
            `;
        } else {
            allTimeA.forEach((j, jIdx) => {
                const posColors = {
                    'Goleiro': '#3498db',
                    'Zagueiro': '#2ecc71',
                    'Cabeça de Área': '#3498db',
                    'Lateral': '#ffd700',
                    'Meia': '#f39c12',
                    'Atacante': '#e74c3c',
                    'Convidado': '#999'
                };
                const posColor = posColors[j.posicao] || '#999';

                html += `
                    <tr style="border-bottom: 1px solid #f0f0f0;">
                        <td style="padding: 8px; font-weight: 500; color: #121212;">${escapeHtml(j.nome)}</td>
                        <td style="padding: 8px;">
                            <span style="background: ${posColor}20; color: ${posColor}; padding: 2px 8px; border-radius: 10px; font-size: 9px; font-weight: 600; text-transform: uppercase;">${j.posicao}</span>
                        </td>
                        <td style="padding: 8px;">${renderEventos(j.eventos)}</td>
                    </tr>
                `;
            });
        }

        html += `
                            </tbody>
                        </table>
                    </div>

                    <!-- Time B -->
                    <div style="background: white; padding: 16px;">
                        <h3 style="margin: 0 0 12px 0; font-size: 14px; font-weight: 700; color: #121212; text-transform: uppercase; letter-spacing: 1px; border-bottom: 2px solid #FFD700; padding-bottom: 8px;">${timeBNome}</h3>
                        <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
                            <thead>
                                <tr style="background: #f5f5f5;">
                                    <th style="padding: 8px; text-align: left; font-weight: 600; color: #666; font-size: 10px; text-transform: uppercase;">Jogador</th>
                                    <th style="padding: 8px; text-align: left; font-weight: 600; color: #666; font-size: 10px; text-transform: uppercase;">Posição</th>
                                    <th style="padding: 8px; text-align: left; font-weight: 600; color: #666; font-size: 10px; text-transform: uppercase;">Eventos</th>
                                </tr>
                            </thead>
                            <tbody>
        `;

        if (allTimeB.length === 0) {
            html += `
                <tr>
                    <td colspan="3" style="padding: 16px; text-align: center; color: #999; font-size: 12px;">Nenhum jogador escalado</td>
                </tr>
            `;
        } else {
            allTimeB.forEach((j, jIdx) => {
                const posColors = {
                    'Goleiro': '#3498db',
                    'Zagueiro': '#2ecc71',
                    'Cabeça de Área': '#3498db',
                    'Lateral': '#ffd700',
                    'Meia': '#f39c12',
                    'Atacante': '#e74c3c',
                    'Convidado': '#999'
                };
                const posColor = posColors[j.posicao] || '#999';

                html += `
                    <tr style="border-bottom: 1px solid #f0f0f0;">
                        <td style="padding: 8px; font-weight: 500; color: #121212;">${escapeHtml(j.nome)}</td>
                        <td style="padding: 8px;">
                            <span style="background: ${posColor}20; color: ${posColor}; padding: 2px 8px; border-radius: 10px; font-size: 9px; font-weight: 600; text-transform: uppercase;">${j.posicao}</span>
                        </td>
                        <td style="padding: 8px;">${renderEventos(j.eventos)}</td>
                    </tr>
                `;
            });
        }

        html += `
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
    });

    // Rodapé
    html += `
        <div style="text-align: center; margin-top: 30px; padding: 20px; background: #f5f5f5; border-radius: 8px; border: 1px solid #e0e0e0;">
            <p style="margin: 0; color: #666; font-size: 11px;">
                Total de partidas: ${partidas.length} |
                Total de gols: ${partidas.reduce((sum, p) => sum + (p.placar?.timeA || 0) + (p.placar?.timeB || 0), 0)} |
                Pelada do Quebra - Sistema de Gestão
            </p>
        </div>
    `;

    container.innerHTML = html;
    document.body.appendChild(container);

    try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a4'
        });

        // Usar html2canvas diretamente com configurações seguras, depois adicionar ao jsPDF
        const canvas = await html2canvas(container, getHtml2CanvasOptions('#ffffff'));

        const imgData = canvas.toDataURL('image/jpeg', 0.98);
        const imgWidth = 190; // mm (A4 width - margins)
        const pageHeight = 277; // mm (A4 height - margins)
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        let heightLeft = imgHeight;
        let position = 10; // mm

        doc.addImage(imgData, 'JPEG', 10, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;

        while (heightLeft > 0) {
            position = heightLeft - imgHeight + 10;
            doc.addPage();
            doc.addImage(imgData, 'JPEG', 10, position, imgWidth, imgHeight);
            heightLeft -= pageHeight;
        }

        doc.save(`pelada-quebra-partidas-${formatDateForFile(new Date())}.pdf`);
        showToast('PDF exportado com sucesso!', 'success');
    } catch (error) {
        console.error('Erro ao exportar PDF:', error);
        showToast('Erro ao exportar PDF: ' + error.message, 'error');
    } finally {
        document.body.removeChild(container);
    }
}

// ========================================
// EXPORTAÇÃO - PNG (Classificação e Artilharia)
// ========================================

async function exportClassificacaoPNG() {
    const classificacao = calculateClassificacao();

    if (classificacao.length === 0) {
        showToast('Nenhum dado na classificação para exportar', 'warning');
        return;
    }

    // Criar elemento temporário para renderização (SEM logo circular, apenas título)
    const container = document.createElement('div');
    container.style.cssText = `
        position: fixed;
        top: -9999px;
        left: -9999px;
        background: #121212;
        padding: 40px;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        color: #FFFFFF;
        width: 900px;
        border-radius: 16px;
        border: 2px solid #FFD700;
    `;

    const timeANome = appState.teamConfig.timeANome || 'Time A';
    const timeBNome = appState.teamConfig.timeBNome || 'Time B';

    // Montar string de regras de pontuação
    const sc = appState.scoring;
    const scoringRules = `
        <strong>Regras de Pontuação:</strong><br>
        Vitória: ${sc.vitoria} pts | Empate: ${sc.empate} pt | Derrota: ${sc.derrota} pts<br>
        Presença: +${sc.presenca} pt/jogo (fixo) | Convidado: +${sc.convidado} pt/convidado<br>
        Cartão Azul: ${sc.cartao_azul} pts | Cartão Vermelho: ${sc.cartao_vermelho} pts<br>
        Atraso: perde pts de jogo (vitória/empate), mantém +1 presença
    `;

    container.innerHTML = `
        <div style="text-align: center; margin-bottom: 30px; border-bottom: 2px solid #333; padding-bottom: 20px;">
            <h1 style="color: #FFD700; font-size: 32px; margin: 0; font-weight: 700; text-transform: uppercase; letter-spacing: 2px;">Pelada do Quebra</h1>
            <p style="color: #B0B0B0; margin: 8px 0 0; font-size: 16px;">Classificação Geral</p>
            <p style="color: #808080; margin: 4px 0 0; font-size: 12px;">Gerado em ${formatDateTime(new Date())}</p>
        </div>

        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
            <thead>
                <tr style="background: #1E1E1E; border-bottom: 2px solid #FFD700;">
                    <th style="padding: 12px 8px; text-align: center; color: #FFD700; font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">Pos</th>
                    <th style="padding: 12px 8px; text-align: left; color: #FFD700; font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">Jogador</th>
                    <th style="padding: 12px 8px; text-align: center; color: #FFD700; font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">Pts</th>
                    <th style="padding: 12px 8px; text-align: center; color: #FFD700; font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">V</th>
                    <th style="padding: 12px 8px; text-align: center; color: #FFD700; font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">E</th>
                    <th style="padding: 12px 8px; text-align: center; color: #FFD700; font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">D</th>
                    <th style="padding: 12px 8px; text-align: center; color: #FFD700; font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">Jogos</th>
                    <th style="padding: 12px 8px; text-align: center; color: #FFD700; font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">Gols</th>
                    <th style="padding: 12px 8px; text-align: center; color: #FFD700; font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">Aprov%</th>
                    <th style="padding: 12px 8px; text-align: center; color: #FFD700; font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">Part.</th>
                    <th style="padding: 12px 8px; text-align: center; color: #FFD700; font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">C.Azul</th>
                    <th style="padding: 12px 8px; text-align: center; color: #FFD700; font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">C.Verm</th>
                    <th style="padding: 12px 8px; text-align: center; color: #FFD700; font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">Atraso</th>
                    <th style="padding: 12px 8px; text-align: center; color: #FFD700; font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">Conv.</th>
                </tr>
            </thead>
            <tbody>
                ${classificacao.map((s, i) => {
                    const j = s.jogador;
                    const avatar = j.foto
                        ? `<img src="${j.foto}" alt="${j.nome}" style="width: 32px; height: 32px; border-radius: 50%; object-fit: cover;">`
                        : `<div style="width: 32px; height: 32px; border-radius: 50%; background: linear-gradient(135deg, #FFD700, #E6C200); display: inline-flex; align-items: center; justify-content: center; font-weight: bold; color: #121212; font-size: 14px;">${j.nome.charAt(0)}</div>`;

                    const posColors = {
                        'Goleiro': '#3498DB',
                        'Zagueiro': '#2ECC71',
                        'Cabeça de Área': '#3498DB',
                        'Lateral': '#FFD700',
                        'Meia': '#F39C12',
                        'Atacante': '#E74C3C'
                    };
                    const posColor = posColors[j.posicao] || '#808080';

                    const aproveitamentoColor = s.aproveitamento >= 50 ? '#2ECC71' : (s.aproveitamento >= 30 ? '#F39C12' : '#E74C3C');
                    const atrasoColor = s.pontosAtraso < 0 ? '#E74C3C' : '#2ECC71';
                    const isChamp = i === 0;
                    const rowBg = isChamp ? 'background: rgba(255, 215, 0, 0.1);' : (i % 2 === 0 ? 'background: #1E1E1E;' : 'background: #252525;');

                    return `
                        <tr style="${rowBg} border-bottom: 1px solid #333;">
                            <td style="padding: 10px 8px; text-align: center; font-weight: 700; color: ${isChamp ? '#FFD700' : '#FFD700'}; font-size: 14px;">${isChamp ? '👑 ' : ''}${i + 1}</td>
                            <td style="padding: 10px 8px; display: flex; align-items: center; gap: 10px;">
                                ${avatar}
                                <div>
                                    <div style="font-weight: 600; font-size: 14px;">${escapeHtml(j.nome)}</div>
                                    <span style="font-size: 10px; padding: 2px 8px; border-radius: 12px; background: ${posColor}20; color: ${posColor}; text-transform: uppercase; font-weight: 600;">${j.posicao}</span>
                                </div>
                            </td>
                            <td style="padding: 10px 8px; text-align: center; font-weight: 700; color: #FFD700; font-size: 16px;">${s.pontos}</td>
                            <td style="padding: 10px 8px; text-align: center; color: #2ECC71; font-weight: 600;">${s.V}</td>
                            <td style="padding: 10px 8px; text-align: center; color: #F39C12; font-weight: 600;">${s.E}</td>
                            <td style="padding: 10px 8px; text-align: center; color: #E74C3C; font-weight: 600;">${s.D}</td>
                            <td style="padding: 10px 8px; text-align: center; font-weight: 600;">${s.PJ}</td>
                            <td style="padding: 10px 8px; text-align: center; color: #2ECC71; font-weight: 700;">${s.Gols}</td>
                            <td style="padding: 10px 8px; text-align: center; color: ${aproveitamentoColor}; font-weight: 600;">${s.aproveitamento.toFixed(1)}%</td>
                            <td style="padding: 10px 8px; text-align: center; color: #3498DB; font-weight: 600;">${s.Pres}</td>
                            <td style="padding: 10px 8px; text-align: center; color: #3498DB; font-weight: 600;">${s.CAzul}</td>
                            <td style="padding: 10px 8px; text-align: center; color: #E74C3C; font-weight: 600;">${s.CV}</td>
                            <td style="padding: 10px 8px; text-align: center; color: ${atrasoColor}; font-weight: 600;">${s.pontosAtraso}</td>
                            <td style="padding: 10px 8px; text-align: center; color: #FFD700; font-weight: 600;">${s.Conv}</td>
                        </tr>
                    `;
                }).join('')}
            </tbody>
        </table>

        <div style="margin-top: 30px; padding: 20px; background: #1E1E1E; border-radius: 12px; border: 1px solid #333;">
            <p style="color: #B0B0B0; margin: 0 0 10px 0; font-size: 12px; text-align: center;">
                Critérios de Desempate: Pontos → Vitórias → Empates → Derrotas → Jogos → Aprov% → Menos Cartões (Azul+Vermelho) → Convidados
            </p>
            <div style="color: #B0B0B0; font-size: 11px; line-height: 1.8; text-align: left;">
                ${scoringRules}
            </div>
        </div>
    `;

    document.body.appendChild(container);

    try {
        const canvas = await html2canvas(container, getHtml2CanvasOptions('#121212'));

        const imgData = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = imgData;
        link.download = `pelada-quebra-classificacao-${formatDateForFile(new Date())}.png`;
        link.click();

        showToast('Imagem da classificação exportada!', 'success');
    } catch (error) {
        console.error('Erro ao exportar PNG:', error);
        showToast('Erro ao exportar imagem: ' + error.message, 'error');
    } finally {
        document.body.removeChild(container);
    }
}

async function exportSolteiroCasadoPNG() {
    const partidas = [...appState.partidasSxC]
        .filter(p => p.status === 'finalizada')
        .sort((a, b) => new Date(a.data) - new Date(b.data));

    if (partidas.length === 0) {
        showToast('Nenhuma partida SxC finalizada para exportar', 'warning');
        return;
    }

    const logoBase64 = await getLogoBase64();

    // Criar elemento temporário para renderização
    const container = document.createElement('div');
    container.style.cssText = `
        position: fixed;
        top: -9999px;
        left: -9999px;
        background: #121212;
        padding: 40px;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        color: #FFFFFF;
        width: 900px;
        border-radius: 16px;
        border: 2px solid #FFD700;
    `;

    container.innerHTML = `
        <div style="text-align: center; margin-bottom: 30px; border-bottom: 2px solid #333; padding-bottom: 20px;">
            <img src="${logoBase64}" alt="Pelada do Quebra" style="width: 80px; height: 80px; border-radius: 12px; object-fit: cover; border: 3px solid #FFD700; margin-bottom: 15px;">
            <h1 style="color: #FFD700; font-size: 32px; margin: 0; font-weight: 700; text-transform: uppercase; letter-spacing: 2px;">Pelada do Quebra</h1>
            <p style="color: #B0B0B0; margin: 8px 0 0; font-size: 16px;">Solteiro x Casado</p>
            <p style="color: #808080; margin: 4px 0 0; font-size: 12px;">Gerado em ${formatDateTime(new Date())}</p>
        </div>

        ${partidas.map(p => {
            const timeSolteiros = p.timeSolteiros || [];
            const timeCasados = p.timeCasados || [];
            const timeSolteirosStats = p.timeSolteirosStats || [];
            const timeCasadosStats = p.timeCasadosStats || [];
            const timeSolteirosGuests = p.timeSolteirosGuests || [];
            const timeCasadosGuests = p.timeCasadosGuests || [];
            const placarSolteiros = p.placar?.solteiros || 0;
            const placarCasados = p.placar?.casados || 0;
            const melhorDoJogo = p.melhorDoJogo ? ` ⭐ Melhor do Jogo: ${p.melhorDoJogo}` : '';

            // Combinar jogadores + convidados
            const allSolteiros = timeSolteirosStats.map(s => {
                const j = appState.jogadores.find(x => x.id === s.jogadorId);
                return j ? { nome: j.nome, posicao: j.posicao, gols: s.gols, golsContra: s.golsContra, cartao: s.cartao, atraso: s.atraso, convidado: s.convidado } : null;
            }).filter(Boolean);
            allSolteiros.push(...timeSolteirosGuests.map(g => ({ nome: g.nome || 'Convidado', posicao: 'Convidado', gols: g.gols, golsContra: 0, cartao: '', atraso: 0, convidado: 0 })));

            const allCasados = timeCasadosStats.map(s => {
                const j = appState.jogadores.find(x => x.id === s.jogadorId);
                return j ? { nome: j.nome, posicao: j.posicao, gols: s.gols, golsContra: s.golsContra, cartao: s.cartao, atraso: s.atraso, convidado: s.convidado } : null;
            }).filter(Boolean);
            allCasados.push(...timeCasadosGuests.map(g => ({ nome: g.nome || 'Convidado', posicao: 'Convidado', gols: g.gols, golsContra: 0, cartao: '', atraso: 0, convidado: 0 })));

            const maxRows = Math.max(allSolteiros.length, allCasados.length);

            return `
                <div style="margin-bottom: 30px; page-break-inside: avoid; border: 1px solid #333; border-radius: 12px; overflow: hidden; background: #1E1E1E;">
                    <div style="background: linear-gradient(90deg, #121212 0%, #1e1e1e 100%); color: white; padding: 16px 20px; border-bottom: 2px solid #FFD700;">
                        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
                            <div style="display: flex; align-items: center; gap: 12px;">
                                <span style="font-size: 14px; color: #FFD700; font-weight: 600;">${formatDate(p.data)}</span>
                                <span style="background: #FFD700; color: #121212; padding: 4px 12px; border-radius: 20px; font-size: 11px; font-weight: 700; text-transform: uppercase;">Finalizada</span>
                            </div>
                            <div style="font-size: 28px; font-weight: 800; color: #FFD700; letter-spacing: 2px;">
                                <i class="fas fa-user-secret" style="color: #3498DB;"></i> Solteiros <span style="color: ${placarSolteiros > placarCasados ? '#2ecc71' : (placarCasados > placarSolteiros ? '#e74c3c' : '#FFD700')};">${placarSolteiros} × ${placarCasados}</span> Casados <i class="fas fa-ring" style="color: #E74C3C;"></i>
                            </div>
                        </div>
                        ${melhorDoJogo ? `<div style="margin-top: 8px; font-size: 14px; color: #FFD700;">${melhorDoJogo}</div>` : ''}
                    </div>

                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0;">
                        <!-- Solteiros -->
                        <div style="background: #252525; padding: 16px; border-right: 1px solid #333;">
                            <h3 style="margin: 0 0 12px 0; font-size: 14px; font-weight: 700; color: #FFD700; text-transform: uppercase; letter-spacing: 1px; border-bottom: 2px solid #3498DB; padding-bottom: 8px;"><i class="fas fa-user-secret"></i> Solteiros</h3>
                            <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
                                <thead>
                                    <tr style="background: #1E1E1E;">
                                        <th style="padding: 8px; text-align: left; font-weight: 600; color: #666; font-size: 10px; text-transform: uppercase;">Jogador</th>
                                        <th style="padding: 8px; text-align: left; font-weight: 600; color: #666; font-size: 10px; text-transform: uppercase;">Posição</th>
                                        <th style="padding: 8px; text-align: center; font-weight: 600; color: #666; font-size: 10px; text-transform: uppercase;">Gols</th>
                                        <th style="padding: 8px; text-align: center; font-weight: 600; color: #666; font-size: 10px; text-transform: uppercase;">GC</th>
                                        <th style="padding: 8px; text-align: center; font-weight: 600; color: #666; font-size: 10px; text-transform: uppercase;">Cartão</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${allSolteiros.length === 0 ? `
                                        <tr><td colspan="5" style="padding: 16px; text-align: center; color: #666; font-size: 12px;">Nenhum jogador escalado</td></tr>
                                    ` : allSolteiros.map(j => {
                                        const posColors = {
                                            'Goleiro': '#3498DB', 'Zagueiro': '#2ECC71', 'Cabeça de Área': '#3498DB', 'Lateral': '#FFD700', 'Meia': '#F39C12', 'Atacante': '#E74C3C', 'Convidado': '#808080'
                                        };
                                        const posColor = posColors[j.posicao] || '#808080';
                                        let cartaoHtml = '—';
                                        if (j.cartao === 'azul') cartaoHtml = '<span style="color: #3498DB; font-weight: 600;">🟦 Azul</span>';
                                        else if (j.cartao === 'vermelho') cartaoHtml = '<span style="color: #E74C3C; font-weight: 600;">🟥 Vermelho</span>';
                                        return `
                                            <tr style="border-bottom: 1px solid #333;">
                                                <td style="padding: 8px; font-weight: 500; color: #FFFFFF;">${escapeHtml(j.nome)}</td>
                                                <td style="padding: 8px;"><span style="background: ${posColor}20; color: ${posColor}; padding: 2px 8px; border-radius: 10px; font-size: 9px; font-weight: 600; text-transform: uppercase;">${j.posicao}</span></td>
                                                <td style="padding: 8px; text-align: center; color: #2ECC71; font-weight: 700;">${j.gols || 0}</td>
                                                <td style="padding: 8px; text-align: center; color: #E74C3C; font-weight: 700;">${j.golsContra || 0}</td>
                                                <td style="padding: 8px; text-align: center;">${cartaoHtml}</td>
                                            </tr>
                                        `;
                                    }).join('')}
                                </tbody>
                            </table>
                        </div>

                        <!-- Casados -->
                        <div style="background: #252525; padding: 16px;">
                            <h3 style="margin: 0 0 12px 0; font-size: 14px; font-weight: 700; color: #FFD700; text-transform: uppercase; letter-spacing: 1px; border-bottom: 2px solid #E74C3C; padding-bottom: 8px;"><i class="fas fa-ring"></i> Casados</h3>
                            <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
                                <thead>
                                    <tr style="background: #1E1E1E;">
                                        <th style="padding: 8px; text-align: left; font-weight: 600; color: #666; font-size: 10px; text-transform: uppercase;">Jogador</th>
                                        <th style="padding: 8px; text-align: left; font-weight: 600; color: #666; font-size: 10px; text-transform: uppercase;">Posição</th>
                                        <th style="padding: 8px; text-align: center; font-weight: 600; color: #666; font-size: 10px; text-transform: uppercase;">Gols</th>
                                        <th style="padding: 8px; text-align: center; font-weight: 600; color: #666; font-size: 10px; text-transform: uppercase;">GC</th>
                                        <th style="padding: 8px; text-align: center; font-weight: 600; color: #666; font-size: 10px; text-transform: uppercase;">Cartão</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${allCasados.length === 0 ? `
                                        <tr><td colspan="5" style="padding: 16px; text-align: center; color: #666; font-size: 12px;">Nenhum jogador escalado</td></tr>
                                    ` : allCasados.map(j => {
                                        const posColors = {
                                            'Goleiro': '#3498DB', 'Zagueiro': '#2ECC71', 'Cabeça de Área': '#3498DB', 'Lateral': '#FFD700', 'Meia': '#F39C12', 'Atacante': '#E74C3C', 'Convidado': '#808080'
                                        };
                                        const posColor = posColors[j.posicao] || '#808080';
                                        let cartaoHtml = '—';
                                        if (j.cartao === 'azul') cartaoHtml = '<span style="color: #3498DB; font-weight: 600;">🟦 Azul</span>';
                                        else if (j.cartao === 'vermelho') cartaoHtml = '<span style="color: #E74C3C; font-weight: 600;">🟥 Vermelho</span>';
                                        return `
                                            <tr style="border-bottom: 1px solid #333;">
                                                <td style="padding: 8px; font-weight: 500; color: #FFFFFF;">${escapeHtml(j.nome)}</td>
                                                <td style="padding: 8px;"><span style="background: ${posColor}20; color: ${posColor}; padding: 2px 8px; border-radius: 10px; font-size: 9px; font-weight: 600; text-transform: uppercase;">${j.posicao}</span></td>
                                                <td style="padding: 8px; text-align: center; color: #2ECC71; font-weight: 700;">${j.gols || 0}</td>
                                                <td style="padding: 8px; text-align: center; color: #E74C3C; font-weight: 700;">${j.golsContra || 0}</td>
                                                <td style="padding: 8px; text-align: center;">${cartaoHtml}</td>
                                            </tr>
                                        `;
                                    }).join('')}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            `;
        }).join('')}

        <div style="margin-top: 30px; padding: 20px; background: #1E1E1E; border-radius: 12px; border: 1px solid #333; text-align: center;">
            <p style="color: #B0B0B0; margin: 0; font-size: 12px;">
                Partidas amistosas - Não pontuam no ranking oficial | Total: ${partidas.length} partidas
            </p>
        </div>
    `;

    document.body.appendChild(container);

    try {
        const canvas = await html2canvas(container, getHtml2CanvasOptions('#121212'));

        const imgData = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = imgData;
        link.download = `pelada-quebra-solteiro-casado-${formatDateForFile(new Date())}.png`;
        link.click();

        showToast('Imagem Solteiro x Casado exportada!', 'success');
    } catch (error) {
        console.error('Erro ao exportar PNG:', error);
        showToast('Erro ao exportar imagem: ' + error.message, 'error');
    } finally {
        document.body.removeChild(container);
    }
}

async function exportPremiacaoPNG() {
    const classificacao = calculateClassificacao();
    const artilheiro = getArtilheiro();

    if (classificacao.length === 0 && !artilheiro) {
        showToast('Nenhum dado para exportar na premiação', 'warning');
        return;
    }

    const logoBase64 = await getLogoBase64();

    // Calcular prêmios
    const campeao = classificacao[0] || null;

    // Fair Play
    const comJogos = classificacao.filter(s => s.PJ > 0);
    let fairPlay = null;
    if (comJogos.length > 0) {
        fairPlay = comJogos.reduce((best, curr) => {
            const bestCards = (best.CA || 0) + (best.CAzul || 0) + (best.CV || 0);
            const currCards = (curr.CA || 0) + (curr.CAzul || 0) + (curr.CV || 0);
            if (currCards !== bestCards) return currCards < bestCards ? curr : best;
            if (curr.CV !== best.CV) return curr.CV < best.CV ? curr : best;
            if (curr.CAzul !== best.CAzul) return curr.CAzul < best.CAzul ? curr : best;
            if (curr.CA !== best.CA) return curr.CA < best.CA ? curr : best;
            return curr.pontos > best.pontos ? curr : best;
        }, comJogos[0]);
    }

    // Mais Presenças
    let maisPresencas = null;
    if (comJogos.length > 0) {
        maisPresencas = comJogos.reduce((best, curr) => curr.Pres > best.Pres ? curr : best, comJogos[0]);
    }

    // Melhor por posição
    const melhorPorPosicao = {};
    POSICOES.forEach(pos => {
        const melhor = classificacao.find(s => s.jogador.posicao === pos);
        if (melhor) melhorPorPosicao[pos] = melhor;
    });

    // Melhor do Solteiro x Casado (baseado em gols nas partidas SxC)
    let melhorSxC = null;
    if (appState.partidasSxC.length > 0) {
        const golsSxC = {};
        appState.partidasSxC
            .filter(p => p.status === 'finalizada' && p.sumula?.gols)
            .forEach(p => {
                p.sumula.gols.forEach(g => {
                    if (g.tipo === 'normal') {
                        if (!golsSxC[g.jogadorId]) golsSxC[g.jogadorId] = { count: 0, jogador: g.jogador };
                        golsSxC[g.jogadorId].count++;
                        golsSxC[g.jogadorId].jogador = g.jogador;
                    }
                });
            });

        let max = 0;
        Object.entries(golsSxC).forEach(([id, data]) => {
            if (data.count > max) {
                max = data.count;
                melhorSxC = { ...data.jogador, gols: data.count };
            }
        });
    }

    // Criar elemento temporário para renderização
    const container = document.createElement('div');
    container.style.cssText = `
        position: fixed;
        top: -9999px;
        left: -9999px;
        background: #121212;
        padding: 40px;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        color: #FFFFFF;
        width: 1000px;
        border-radius: 16px;
        border: 2px solid #FFD700;
    `;

    const posColors = {
        'Goleiro': '#3498DB', 'Zagueiro': '#2ECC71', 'Cabeça de Área': '#3498DB', 'Lateral': '#FFD700', 'Meia': '#F39C12', 'Atacante': '#E74C3C'
    };

    const posIcons = {
        'Goleiro': 'fa-hands', 'Zagueiro': 'fa-shield-alt', 'Cabeça de Área': 'fa-shield-halved', 'Lateral': 'fa-person-running', 'Meia': 'fa-running', 'Atacante': 'fa-crosshairs'
    };

    function renderAwardCard(title, icon, winner, value, extraClass = '') {
        if (!winner) {
            return `
                <div class="award-card ${extraClass}" style="background: #1E1E1E; border: 2px dashed #333; border-radius: 16px; padding: 24px; text-align: center; min-width: 200px; flex: 1;">
                    <div style="font-size: 36px; color: #666; margin-bottom: 12px;">${icon}</div>
                    <div style="color: #FFD700; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; font-size: 14px; margin-bottom: 8px;">${title}</div>
                    <div style="color: #666; font-size: 16px;">Nenhum jogador elegível</div>
                </div>
            `;
        }

        const j = winner.jogador || winner;
        const avatar = j.foto
            ? `<img src="${j.foto}" alt="${j.nome}" style="width: 80px; height: 80px; border-radius: 50%; object-fit: cover; border: 3px solid #FFD700;">`
            : `<div style="width: 80px; height: 80px; border-radius: 50%; background: linear-gradient(135deg, #FFD700, #E6C200); display: inline-flex; align-items: center; justify-content: center; font-weight: bold; color: #121212; font-size: 32px;">${j.nome.charAt(0)}</div>`;

        const posColor = posColors[j.posicao] || '#808080';
        const posIcon = posIcons[j.posicao] || 'fa-user';

        return `
            <div class="award-card ${extraClass}" style="background: linear-gradient(145deg, #1E1E1E, #252525); border: 2px solid #FFD700; border-radius: 16px; padding: 24px; text-align: center; min-width: 200px; flex: 1; position: relative; overflow: hidden;">
                <div style="position: absolute; top: -20px; right: -20px; font-size: 80px; color: #FFD700; opacity: 0.1;">${icon}</div>
                <div style="color: #FFD700; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; font-size: 14px; margin-bottom: 16px; position: relative; z-index: 1;">${title}</div>
                <div style="position: relative; z-index: 1;">
                    ${avatar}
                    <div style="font-weight: 700; font-size: 20px; margin: 16px 0 8px; color: #FFFFFF;">${escapeHtml(j.nome)}</div>
                    <span style="font-size: 11px; padding: 4px 12px; border-radius: 20px; background: ${posColor}20; color: ${posColor}; text-transform: uppercase; font-weight: 600; display: inline-flex; align-items: center; gap: 6px;">
                        <i class="fas ${posIcon}"></i> ${j.posicao}
                    </span>
                    <div style="margin-top: 12px; font-size: 18px; font-weight: 700; color: #FFD700;">${value}</div>
                </div>
            </div>
        `;
    }

    const totalAmareloFP = fairPlay?.CA || 0;
    const totalAzulFP = fairPlay?.CAzul || 0;
    const totalVermelhoFP = fairPlay?.CV || 0;
    const totalCardsFP = totalAmareloFP + totalAzulFP + totalVermelhoFP;

    container.innerHTML = `
        <div style="text-align: center; margin-bottom: 30px; border-bottom: 2px solid #333; padding-bottom: 20px;">
            <img src="${logoBase64}" alt="Pelada do Quebra" style="width: 80px; height: 80px; border-radius: 12px; object-fit: cover; border: 3px solid #FFD700; margin-bottom: 15px;">
            <h1 style="color: #FFD700; font-size: 32px; margin: 0; font-weight: 700; text-transform: uppercase; letter-spacing: 2px;">Pelada do Quebra</h1>
            <p style="color: #B0B0B0; margin: 8px 0 0; font-size: 16px;">Premiação / Destaques</p>
            <p style="color: #808080; margin: 4px 0 0; font-size: 12px;">Gerado em ${formatDateTime(new Date())}</p>
        </div>

        <!-- Linha 1: Campeão, Artilheiro, Fair Play, Mais Presenças, Melhor SxC -->
        <div style="display: grid; grid-template-columns: repeat(5, 1fr); gap: 16px; margin-bottom: 24px;">
            ${renderAwardCard('Campeão', '👑', campeao, campeao ? `${campeao.pontos} pts` : '—', 'champion')}
            ${renderAwardCard('Artilheiro', '⚽', artilheiro, artilheiro ? `${artilheiro.gols} gols` : '—', 'top-scorer')}
            ${renderAwardCard('Fair Play', '🤝', fairPlay, fairPlay ? `${totalCardsFP} cartões` : '—', 'fair-play')}
            ${renderAwardCard('Mais Presenças', '📅', maisPresencas, maisPresencas ? `${maisPresencas.Pres}/${maisPresencas.PJ}` : '—', 'most-presences')}
            ${renderAwardCard('Melhor SxC', '⭐', melhorSxC, melhorSxC ? `${melhorSxC.gols} gols` : '—', 'best-sxc')}
        </div>

        <!-- Linha 2: Melhor por Posição -->
        <div style="border-top: 1px solid #333; padding-top: 24px;">
            <h2 style="color: #FFD700; font-size: 20px; margin: 0 0 16px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px;">Melhor por Posição</h2>
            <div style="display: grid; grid-template-columns: repeat(5, 1fr); gap: 16px;">
                ${POSICOES.map(pos => {
                    const melhor = melhorPorPosicao[pos];
                    return renderAwardCard(pos, posIcons[pos] ? `<i class="fas ${posIcons[pos]}" style="font-size: 36px;"></i>` : '❓', melhor, melhor ? `${melhor.pontos} pts` : '—');
                }).join('')}
            </div>
        </div>

        <div style="margin-top: 30px; padding: 20px; background: #1E1E1E; border-radius: 12px; border: 1px solid #333; text-align: center;">
            <p style="color: #B0B0B0; margin: 0; font-size: 12px;">
                Critérios: Campeão (pontos) → Artilheiro (gols) → Fair Play (menos cartões) → Presenças → Melhor SxC (gols em amistosos) → Por posição (pontos na classificação)
            </p>
        </div>
    `;

    document.body.appendChild(container);

    try {
        const canvas = await html2canvas(container, getHtml2CanvasOptions('#121212'));

        const imgData = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = imgData;
        link.download = `pelada-quebra-premiacao-${formatDateForFile(new Date())}.png`;
        link.click();

        showToast('Imagem da premiação exportada!', 'success');
    } catch (error) {
        console.error('Erro ao exportar PNG:', error);
        showToast('Erro ao exportar imagem: ' + error.message, 'error');
    } finally {
        document.body.removeChild(container);
    }
}

async function exportArtilhariaPNG() {
    const artilharia = getArtilharia();

    if (appState.jogadores.length === 0) {
        showToast('Nenhum jogador cadastrado para exportar', 'warning');
        return;
    }

    // Criar elemento temporário para renderização (SEM logo circular, apenas título)
    const container = document.createElement('div');
    container.style.cssText = `
        position: fixed;
        top: -9999px;
        left: -9999px;
        background: #121212;
        padding: 40px;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        color: #FFFFFF;
        width: 700px;
        border-radius: 16px;
        border: 2px solid #FFD700;
    `;

    container.innerHTML = `
        <div style="text-align: center; margin-bottom: 30px; border-bottom: 2px solid #333; padding-bottom: 20px;">
            <h1 style="color: #FFD700; font-size: 32px; margin: 0; font-weight: 700; text-transform: uppercase; letter-spacing: 2px;">Pelada do Quebra</h1>
            <p style="color: #B0B0B0; margin: 8px 0 0; font-size: 16px;">Artilharia</p>
            <p style="color: #808080; margin: 4px 0 0; font-size: 12px;">Gerado em ${formatDateTime(new Date())}</p>
        </div>

        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
            <thead>
                <tr style="background: #1E1E1E; border-bottom: 2px solid #FFD700;">
                    <th style="padding: 14px 12px; text-align: center; color: #FFD700; font-weight: 600; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Posição</th>
                    <th style="padding: 14px 12px; text-align: left; color: #FFD700; font-weight: 600; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Jogador</th>
                    <th style="padding: 14px 12px; text-align: center; color: #FFD700; font-weight: 600; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Posição em Campo</th>
                    <th style="padding: 14px 12px; text-align: center; color: #FFD700; font-weight: 600; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Jogos</th>
                    <th style="padding: 14px 12px; text-align: center; color: #FFD700; font-weight: 600; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Total Gols</th>
                </tr>
            </thead>
            <tbody>
                ${artilharia.map((a, i) => {
                    const j = a.jogador;
                    const avatar = j.foto
                        ? `<img src="${j.foto}" alt="${j.nome}" style="width: 40px; height: 40px; border-radius: 50%; object-fit: cover;">`
                        : `<div style="width: 40px; height: 40px; border-radius: 50%; background: linear-gradient(135deg, #FFD700, #E6C200); display: inline-flex; align-items: center; justify-content: center; font-weight: bold; color: #121212; font-size: 18px;">${j.nome.charAt(0)}</div>`;

                    const posColors = {
                        'Goleiro': '#3498DB',
                        'Zagueiro': '#2ECC71',
                        'Cabeça de Área': '#3498DB',
                        'Lateral': '#FFD700',
                        'Meia': '#F39C12',
                        'Atacante': '#E74C3C'
                    };
                    const posColor = posColors[j.posicao] || '#808080';

                    const posIcons = {
                        'Goleiro': 'fa-hands',
                        'Zagueiro': 'fa-shield-alt',
                        'Cabeça de Área': 'fa-shield-halved',
                        'Lateral': 'fa-person-running',
                        'Meia': 'fa-running',
                        'Atacante': 'fa-crosshairs'
                    };
                    const posIcon = posIcons[j.posicao] || 'fa-user';

                    const isTop = i === 0;
                    const rowBg = isTop ? 'background: rgba(255, 215, 0, 0.15);' : (i % 2 === 0 ? 'background: #1E1E1E;' : 'background: #252525;');

                    return `
                        <tr style="${rowBg} border-bottom: 1px solid #333;">
                            <td style="padding: 14px 12px; text-align: center; font-weight: 700; color: ${isTop ? '#FFD700' : '#FFD700'}; font-size: 18px;">${isTop ? '👑 ' : ''}${i + 1}</td>
                            <td style="padding: 14px 12px; display: flex; align-items: center; gap: 14px;">
                                ${avatar}
                                <span style="font-weight: 600; font-size: 16px;">${escapeHtml(j.nome)}</span>
                            </td>
                            <td style="padding: 14px 12px; text-align: center;">
                                <span style="font-size: 12px; padding: 4px 12px; border-radius: 20px; background: ${posColor}20; color: ${posColor}; text-transform: uppercase; font-weight: 600; display: inline-flex; align-items: center; gap: 6px;">
                                    <i class="fas ${posIcon}"></i> ${j.posicao}
                                </span>
                            </td>
                            <td style="padding: 14px 12px; text-align: center; font-weight: 600; font-size: 16px;">${a.jogos}</td>
                            <td style="padding: 14px 12px; text-align: center; color: #2ECC71; font-weight: 700; font-size: 22px;">${a.gols}</td>
                        </tr>
                    `;
                }).join('')}
            </tbody>
        </table>

        <div style="margin-top: 30px; padding: 20px; background: #1E1E1E; border-radius: 12px; border: 1px solid #333; text-align: center;">
            <p style="color: #B0B0B0; margin: 0; font-size: 12px;">
                Ordenação: Gols (decrescente) → Jogos (crescente) → Nome (alfabético) | Apenas gols normais (não gols contra)
            </p>
        </div>
    `;

    document.body.appendChild(container);

    try {
        const canvas = await html2canvas(container, getHtml2CanvasOptions('#121212'));

        const imgData = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = imgData;
        link.download = `pelada-quebra-artilharia-${formatDateForFile(new Date())}.png`;
        link.click();

        showToast('Imagem da artilharia exportada!', 'success');
    } catch (error) {
        console.error('Erro ao exportar PNG:', error);
        showToast('Erro ao exportar imagem: ' + error.message, 'error');
    } finally {
        document.body.removeChild(container);
    }
}

// ========================================
// EXPORTAÇÃO - Imagem (Lista de Jogadores)
// ========================================

async function exportJogadoresPNG() {
    // Filtrar apenas jogadores ativos
    const jogadoresAtivos = appState.jogadores.filter(j => j.ativo !== false);

    if (jogadoresAtivos.length === 0) {
        showToast('Nenhum jogador ativo para exportar', 'warning');
        return;
    }

    // Agrupar por posição (ordem tática)
    const posicoesOrdenadas = ['Goleiro', 'Zagueiro', 'Lateral', 'Cabeça de Área', 'Meia', 'Atacante'];
    const jogadoresPorPosicao = {};

    posicoesOrdenadas.forEach(pos => {
        const jogadoresDaPosicao = jogadoresAtivos.filter(j => j.posicao === pos).sort((a, b) => a.nome.localeCompare(b.nome));
        if (jogadoresDaPosicao.length > 0) {
            jogadoresPorPosicao[pos] = jogadoresDaPosicao;
        }
    });

    // Se houver posições não previstas, adiciona no final
    const posicoesExistentes = new Set(posicoesOrdenadas);
    jogadoresAtivos.forEach(j => {
        if (!posicoesExistentes.has(j.posicao)) {
            if (!jogadoresPorPosicao[j.posicao]) jogadoresPorPosicao[j.posicao] = [];
            jogadoresPorPosicao[j.posicao].push(j);
        }
    });

    // Ordenar posições extras alfabeticamente
    Object.keys(jogadoresPorPosicao).forEach(pos => {
        if (!posicoesExistentes.has(pos)) {
            jogadoresPorPosicao[pos].sort((a, b) => a.nome.localeCompare(b.nome));
        }
    });

    // Criar elemento temporário para renderização
    const container = document.createElement('div');
    container.style.cssText = `
        position: fixed;
        top: -9999px;
        left: -9999px;
        background: #121212;
        padding: 40px;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        color: #FFFFFF;
        width: 700px;
        border-radius: 16px;
        border: 2px solid #FFD700;
    `;

    // Helper para cor da posição
    const posColors = {
        'Goleiro': '#3498DB',
        'Zagueiro': '#2ECC71',
        'Cabeça de Área': '#3498DB',
        'Lateral': '#FFD700',
        'Meia': '#F39C12',
        'Atacante': '#E74C3C'
    };
    const posIcons = {
        'Goleiro': 'fa-hands',
        'Zagueiro': 'fa-shield-alt',
        'Cabeça de Área': 'fa-shield-halved',
        'Lateral': 'fa-person-running',
        'Meia': 'fa-running',
        'Atacante': 'fa-crosshairs'
    };

    // Montar HTML das tabelas por posição
    let posicoesHtml = '';
    Object.entries(jogadoresPorPosicao).forEach(([posicao, jogadores]) => {
        const posColor = posColors[posicao] || '#808080';
        const posIcon = posIcons[posicao] || 'fa-user';

        const rowsHtml = jogadores.map((j, idx) => {
            const avatar = j.foto
                ? `<img src="${j.foto}" alt="${j.nome}" style="width: 36px; height: 36px; border-radius: 50%; object-fit: cover;">`
                : `<div style="width: 36px; height: 36px; border-radius: 50%; background: linear-gradient(135deg, #FFD700, #E6C200); display: inline-flex; align-items: center; justify-content: center; font-weight: bold; color: #121212; font-size: 16px;">${j.nome.charAt(0)}</div>`;

            const rowBg = idx % 2 === 0 ? 'background: #1E1E1E;' : 'background: #252525;';

            return `
                <tr style="${rowBg} border-bottom: 1px solid #333;">
                    <td style="padding: 12px 16px; text-align: center; font-weight: 600; color: #B0B0B0; font-size: 14px;">${idx + 1}</td>
                    <td style="padding: 12px 16px; display: flex; align-items: center; gap: 12px;">
                        ${avatar}
                        <span style="font-weight: 500; font-size: 15px;">${escapeHtml(j.nome)}</span>
                    </td>
                </tr>
            `;
        }).join('');

        posicoesHtml += `
            <div style="margin-bottom: 24px;">
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 2px solid ${posColor};">
                    <i class="fas ${posIcon}" style="font-size: 20px; color: ${posColor};"></i>
                    <h3 style="margin: 0; font-size: 18px; font-weight: 700; color: ${posColor}; text-transform: uppercase; letter-spacing: 1px;">${posicao}</h3>
                    <span style="background: ${posColor}20; color: ${posColor}; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 600;">${jogadores.length}</span>
                </div>
                <table style="width: 100%; border-collapse: collapse; font-size: 14px; border-radius: 8px; overflow: hidden; border: 1px solid #333;">
                    <thead>
                        <tr style="background: #1E1E1E; border-bottom: 2px solid #333;">
                            <th style="padding: 12px 16px; text-align: center; color: #808080; font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">#</th>
                            <th style="padding: 12px 16px; text-align: left; color: #808080; font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">Jogador</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHtml}
                    </tbody>
                </table>
            </div>
        `;
    });

    container.innerHTML = `
        <div style="text-align: center; margin-bottom: 30px; border-bottom: 2px solid #333; padding-bottom: 20px;">
            <h1 style="color: #FFD700; font-size: 32px; margin: 0; font-weight: 700; text-transform: uppercase; letter-spacing: 2px;">Pelada do Quebra</h1>
            <p style="color: #B0B0B0; margin: 8px 0 0; font-size: 16px;">Lista de Jogadores</p>
            <p style="color: #808080; margin: 4px 0 0; font-size: 12px;">Gerado em ${formatDateTime(new Date())} | ${jogadoresAtivos.length} jogadores ativos</p>
        </div>

        ${posicoesHtml}

        <div style="margin-top: 30px; padding: 20px; background: #1E1E1E; border-radius: 12px; border: 1px solid #333; text-align: center;">
            <p style="color: #B0B0B0; margin: 0; font-size: 12px;">
                Apenas jogadores com status "Ativo" | Organizados por posição tática
            </p>
        </div>
    `;

    document.body.appendChild(container);

    try {
        const canvas = await html2canvas(container, getHtml2CanvasOptions('#121212'));

        const imgData = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = imgData;
        link.download = `pelada-quebra-jogadores-${formatDateForFile(new Date())}.png`;
        link.click();

        showToast('Imagem da lista de jogadores exportada!', 'success');
    } catch (error) {
        console.error('Erro ao exportar PNG:', error);
        showToast('Erro ao exportar imagem: ' + error.message, 'error');
    } finally {
        document.body.removeChild(container);
    }
}

// ========================================
// UTILITÁRIOS
// ========================================

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

function formatDate(dateStr) {
    // Fix timezone bug: parse YYYY-MM-DD as local date (not UTC)
    // dateStr comes as "YYYY-MM-DD" from input type="date"
    if (!dateStr) return '';
    const parts = dateStr.split('T')[0].split('-');
    if (parts.length !== 3) return dateStr;
    const [year, month, day] = parts.map(Number);
    // Validate
    if (isNaN(year) || isNaN(month) || isNaN(day)) return dateStr;
    // Return DD/MM/YYYY
    return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}

function formatTime(dateStr) {
    // Kept for compatibility but no longer used in UI
    const date = new Date(dateStr);
    return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function formatDateTime(date) {
    return date.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatDateForInput(date) {
    const d = new Date(date);
    // Para input type="date", retornar apenas YYYY-MM-DD
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function formatDateForFile(date) {
    return date.toISOString().slice(0, 19).replace(/[:-]/g, '');
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function debounce(fn, delay) {
    let timeoutId;
    return (...args) => {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => fn.apply(this, args), delay);
    };
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const icons = {
        success: 'fa-check-circle',
        error: 'fa-exclamation-circle',
        warning: 'fa-exclamation-triangle',
        info: 'fa-info-circle'
    };

    toast.innerHTML = `
        <div class="toast-icon"><i class="fas ${icons[type]}"></i></div>
        <span class="toast-message">${escapeHtml(message)}</span>
        <button class="toast-close" onclick="this.parentElement.remove()"><i class="fas fa-times"></i></button>
    `;

    container.appendChild(toast);

    setTimeout(() => {
        toast.style.animation = 'slideInRight 0.3s ease reverse';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

function showConfirm(title, message, onConfirm) {
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmMessage').innerHTML = message.replace(/\n/g, '<br>');
    window.confirmCallback = onConfirm;
    document.getElementById('modalConfirm').classList.add('active');
}

function closeConfirmModal() {
    document.getElementById('modalConfirm').classList.remove('active');
    window.confirmCallback = null;
}