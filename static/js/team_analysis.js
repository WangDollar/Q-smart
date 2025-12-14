document.addEventListener('DOMContentLoaded', function () {
    // DOM Elements
    const formationButtons = document.querySelectorAll('.formation-btn');
    const pitch = document.querySelector('.pitch');
    const analyzeButton = document.getElementById('analyze-button');
    const resetButton = document.getElementById('reset-button');
    const analysisResult = document.getElementById('analysis-result');
    const loadingIndicator = document.getElementById('loading-indicator');
    const formationDescription = document.getElementById('formation-description');

    // Modal Elements
    const modal = document.getElementById('player-select-modal');
    const closeModalButton = document.querySelector('.close-button');
    const playerListContainer = document.getElementById('player-list-container');
    const searchInput = document.getElementById('player-search-input');
    const positionFilter = document.getElementById('player-position-filter');
    const modalPositionTitle = document.getElementById('modal-position-title');
    
    // Pagination Elements
    const prevPageBtn = document.getElementById('prev-page');
    const nextPageBtn = document.getElementById('next-page');
    const pageInfo = document.getElementById('page-info');

    // State
    let currentFormation = null;
    let selectedPlayers = {}; // key: slotId, value: player object
    let currentSlot = null; // The slot being filled
    let pagination = {
        currentPage: 1,
        totalPages: 1,
        limit: 12
    };

    // Formation data
    const formations = {
        '4-4-2': {
            positions: [
                { id: 'GK', name: '门将', top: '50%', left: '8%' },
                { id: 'LB', name: '左后卫', top: '85%', left: '25%' },
                { id: 'LCB', name: '中后卫', top: '65%', left: '25%' },
                { id: 'RCB', name: '中后卫', top: '35%', left: '25%' },
                { id: 'RB', name: '右后卫', top: '15%', left: '25%' },
                { id: 'LM', name: '左中场', top: '80%', left: '50%' },
                { id: 'LCM', name: '中场', top: '60%', left: '50%' },
                { id: 'RCM', name: '中场', top: '40%', left: '50%' },
                { id: 'RM', name: '右中场', top: '20%', left: '50%' },
                { id: 'LS', name: '前锋', top: '60%', left: '75%' },
                { id: 'RS', name: '前锋', top: '40%', left: '75%' },
            ],
            description: '<h3>4-4-2 阵型</h3><p>经典的4-4-2阵型，攻守平衡。四名后卫提供稳固防守，四名中场控制中路和边路，双前锋组合提供强大的进攻火力。这个阵型对球员的战术纪律性要求很高。</p>'
        },
        '5-4-1': {
            positions: [
                { id: 'GK', name: '门将', top: '50%', left: '8%' },
                { id: 'LWB', name: '左翼卫', top: '90%', left: '30%' },
                { id: 'LCB', name: '中后卫', top: '70%', left: '25%' },
                { id: 'CB', name: '中后卫', top: '50%', left: '25%' },
                { id: 'RCB', name: '中后卫', top: '30%', left: '25%' },
                { id: 'RWB', name: '右翼卫', top: '10%', left: '30%' },
                { id: 'LM', name: '左中场', top: '75%', left: '55%' },
                { id: 'LCM', name: '中场', top: '60%', left: '55%' },
                { id: 'RCM', name: '中场', top: '40%', left: '55%' },
                { id: 'RM', name: '右中场', top: '25%', left: '55%' },
                { id: 'ST', name: '前锋', top: '50%', left: '80%' },
            ],
            description: '<h3>5-4-1 阵型</h3><p>这是一个以防守为核心的阵型。五名后卫（包括两名翼卫）构筑了坚固的后防线。中场四人负责拦截和组织，单前锋则作为反击的支点。翼卫的插上进攻是此阵型的关键。</p>'
        },
        '4-3-3': {
            positions: [
                { id: 'GK', name: '门将', top: '50%', left: '8%' },
                { id: 'LB', name: '左后卫', top: '85%', left: '25%' },
                { id: 'LCB', name: '中后卫', top: '65%', left: '25%' },
                { id: 'RCB', name: '中后卫', top: '35%', left: '25%' },
                { id: 'RB', name: '右后卫', top: '15%', left: '25%' },
                { id: 'LCM', name: '中场', top: '70%', left: '50%' },
                { id: 'CM', name: '中场', top: '50%', left: '50%' },
                { id: 'RCM', name: '中场', top: '30%', left: '50%' },
                { id: 'LW', name: '左边锋', top: '80%', left: '75%' },
                { id: 'ST', name: '前锋', top: '50%', left: '75%' },
                { id: 'RW', name: '右边锋', top: '20%', left: '75%' },
            ],
            description: '<h3>4-3-3 阵型</h3><p>极具攻击性的现代足球阵型。三名前锋在前场施压，能够创造大量进攻机会。三名中场需要有强大的控球和覆盖能力，以连接攻防。这个阵型对边后卫的助攻能力也有较高要求。</p>'
        }
    };

    // --- Event Listeners ---

    formationButtons.forEach(button => {
        button.addEventListener('click', () => selectFormation(button.dataset.formation));
    });

    analyzeButton.addEventListener('click', handleAnalyze);
    resetButton.addEventListener('click', resetAll);

    // Modal listeners
    closeModalButton.addEventListener('click', () => modal.style.display = 'none');
    window.addEventListener('click', (event) => {
        if (event.target === modal) {
            modal.style.display = 'none';
        }
    });
    
    // Search and filter listeners
    searchInput.addEventListener('input', () => {
        pagination.currentPage = 1;
        fetchPlayers();
    });
    positionFilter.addEventListener('change', () => {
        pagination.currentPage = 1;
        fetchPlayers();
    });

    // Pagination listeners
    prevPageBtn.addEventListener('click', () => {
        if (pagination.currentPage > 1) {
            pagination.currentPage--;
            fetchPlayers();
        }
    });
    nextPageBtn.addEventListener('click', () => {
        if (pagination.currentPage < pagination.totalPages) {
            pagination.currentPage++;
            fetchPlayers();
        }
    });

    // --- Functions ---

    function selectFormation(formation) {
        currentFormation = formation;
        formationButtons.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.formation === formation);
        });
        renderFormationDescription(formation);
        resetSelection();
        renderPitch();
    }

    function renderPitch() {
        pitch.innerHTML = '<div class="pitch-background"></div>'; // Clear previous slots but keep background
        if (!currentFormation) return;

        const slots = formations[currentFormation].positions;
        slots.forEach(slotInfo => {
            const slot = document.createElement('div');
            slot.className = 'player-slot';
            slot.style.top = slotInfo.top;
            slot.style.left = slotInfo.left;
            slot.dataset.slotId = slotInfo.id;
            slot.dataset.position = slotInfo.name;
            
            slot.innerHTML = `
                <div class="player-image"></div>
                <div class="position-name">${slotInfo.name}</div>
                <div class="player-name">未选择</div>
            `;
            slot.addEventListener('click', () => openPlayerModal(slot));
            pitch.appendChild(slot);
        });
    }

    function openPlayerModal(slot) {
        currentSlot = slot;
        modalPositionTitle.textContent = slot.dataset.position;
        // Pre-select filter based on slot position
        const position = slot.dataset.position;
        if (['前锋', '左边锋', '右边锋'].includes(position)) {
            positionFilter.value = '前锋';
        } else if (['中场', '左中场', '右中场'].includes(position)) {
            positionFilter.value = '中场';
        } else if (['左后卫', '右后卫', '中后卫', '左翼卫', '右翼卫'].includes(position)) {
            positionFilter.value = '后卫';
        } else if (position === '门将') {
            positionFilter.value = '门将';
        } else {
            positionFilter.value = '';
        }

        pagination.currentPage = 1;
        searchInput.value = '';
        fetchPlayers();
        modal.style.display = 'block';
    }

    async function fetchPlayers() {
        const searchTerm = searchInput.value;
        const position = positionFilter.value;
        const url = `/api/players?limit=${pagination.limit}&page=${pagination.currentPage}&search=${searchTerm}&position=${position}`;
        
        try {
            const response = await fetch(url);
            const data = await response.json();
            renderPlayerList(data.data);
            updatePagination(data.page, data.pages);
        } catch (error) {
            console.error('Error fetching players:', error);
            playerListContainer.innerHTML = '<p>加载球员失败，请稍后重试。</p>';
        }
    }

    function renderPlayerList(players) {
        playerListContainer.innerHTML = '';
        if (players.length === 0) {
            playerListContainer.innerHTML = '<p>未找到符合条件的球员。</p>';
            return;
        }

        const selectedPlayerIds = new Set(Object.values(selectedPlayers).map(p => p['球员ID']));
        const currentPlayerInSlotId = selectedPlayers[currentSlot.dataset.slotId] ? selectedPlayers[currentSlot.dataset.slotId]['球员ID'] : null;

        players.forEach(player => {
            const card = document.createElement('div');
            card.className = 'player-card';

            // Disable card if player is selected in another slot
            if (selectedPlayerIds.has(player['球员ID']) && player['球员ID'] !== currentPlayerInSlotId) {
                card.classList.add('disabled');
            }
            
            const hasImage = player['球员照片URL'] && player['球员照片URL'].trim() !== '';
            const playerImage = hasImage
                ? `<img src="${player['球员照片URL']}" alt="${player['球员姓名']}" class="card-image">`
                : `<div class="card-image-placeholder">?</div>`;

            card.innerHTML = `
                ${playerImage}
                <div class="card-details">
                    <h4>${player['球员姓名']}</h4>
                    <p>球队: ${player['球队名称']}</p>
                    <p>位置: ${player['位置']} | 评分: ${player['评分']}</p>
                </div>
            `;

            // Only add click listener if the card is not disabled
            if (!card.classList.contains('disabled')) {
                card.addEventListener('click', () => selectPlayer(player));
            }
            playerListContainer.appendChild(card);
        });
    }
    
    function updatePagination(currentPage, totalPages) {
        pagination.currentPage = currentPage;
        pagination.totalPages = totalPages;

        pageInfo.textContent = `第 ${currentPage} / ${totalPages} 页`;
        prevPageBtn.disabled = currentPage <= 1;
        nextPageBtn.disabled = currentPage >= totalPages;
    }

    function selectPlayer(player) {
        const slotId = currentSlot.dataset.slotId;
        selectedPlayers[slotId] = player;
        
        // Update slot UI
        currentSlot.classList.add('filled');
        currentSlot.querySelector('.player-name').textContent = player['球员姓名'];
        const playerImageDiv = currentSlot.querySelector('.player-image');
        if (player['球员照片URL'] && player['球员照片URL'].trim() !== '') {
            playerImageDiv.style.backgroundImage = `url(${player['球员照片URL']})`;
        } else {
            playerImageDiv.style.backgroundImage = 'none';
        }
        
        modal.style.display = 'none';
        checkAllPlayersSelected();
    }

    function checkAllPlayersSelected() {
        const totalSlots = formations[currentFormation]?.positions.length || 0;
        const selectedCount = Object.keys(selectedPlayers).length;
        if (totalSlots > 0 && selectedCount === totalSlots) {
            analyzeButton.disabled = false;
        } else {
            analyzeButton.disabled = true;
        }
    }

    async function handleAnalyze() {
        if (!currentFormation || Object.keys(selectedPlayers).length !== 11) {
            alert('请先选择一个阵型并为每个位置选择一名球员。');
            return;
        }
        
        loadingIndicator.style.display = 'block';
        analysisResult.innerHTML = '';
        analyzeButton.disabled = true;
        resetButton.disabled = true;

        const playerIds = Object.values(selectedPlayers).map(p => p['球员ID']);
        
        try {
            const response = await fetch('/api/analyze_team', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    player_ids: playerIds,
                    formation: currentFormation
                }),
            });
            const data = await response.json();

            if (data.success) {
                // Format the analysis with markdown-like syntax
                analysisResult.innerHTML = formatAnalysis(data.analysis);
            } else {
                analysisResult.innerHTML = `<p class="placeholder" style="color:red;">分析失败: ${data.error}</p>`;
            }

        } catch (error) {
            console.error('Error analyzing team:', error);
            analysisResult.innerHTML = `<p class="placeholder" style="color:red;">请求失败，请检查网络或联系管理员。</p>`;
        } finally {
            loadingIndicator.style.display = 'none';
            analyzeButton.disabled = false;
            resetButton.disabled = false;
        }
    }

    function formatAnalysis(text) {
        // Use marked.js to parse markdown
        return marked.parse(text);
    }

    function renderFormationDescription(formation) {
        if (formations[formation] && formations[formation].description) {
            formationDescription.innerHTML = formations[formation].description;
        } else {
            formationDescription.innerHTML = '<p class="placeholder">请选择一个阵型来查看介绍。</p>';
        }
    }

    function resetSelection() {
        selectedPlayers = {};
        analyzeButton.disabled = true;
        analysisResult.innerHTML = '<p class="placeholder">请先选择阵型和球员，然后点击生成分析报告。</p>';
        if (currentFormation) {
            renderPitch();
        }
    }

    function resetAll() {
        currentFormation = null;
        formationButtons.forEach(btn => btn.classList.remove('active'));
        pitch.innerHTML = '<div class="pitch-background"></div><p style="text-align:center; position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); color:white;">请先选择一个阵型</p>';
        renderFormationDescription(null);
        resetSelection();
    }

    // Initial state
    resetAll();
});
