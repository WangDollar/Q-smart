document.addEventListener('DOMContentLoaded', function () {
    const searchInput = document.getElementById('player-search-input');
    const searchResultsDropdown = document.getElementById('search-results-dropdown');
    const findSimilarBtn = document.getElementById('find-similar-btn');
    const similarPlayersContainer = document.getElementById('similar-players-results-container');
    const similarPlayersList = document.getElementById('similar-players-list');
    const targetPlayerNameSpan = document.getElementById('target-player-name');
    const similarLoader = document.getElementById('similar-players-loader');

    const wonderkidsList = document.getElementById('wonderkids-list');
    const veteransList = document.getElementById('veterans-list');
    const wonderkidsLoader = document.getElementById('wonderkids-loader');
    const veteransLoader = document.getElementById('veterans-loader');

    let selectedPlayerId = null;
    let searchTimeout = null;

    // --- Function to create player card --- //
    function createPlayerCard(player) {
        const card = document.createElement('div');
        card.className = 'player-card';
        card.innerHTML = `
            <img src="${player['球员照片URL'] || '/static/images/default-player.png'}" alt="${player['球员姓名']}" class="player-photo">
            <div class="player-name">${player['球员姓名']}</div>
            <div class="player-info">${player['位置']} | ${player['球队名称']}</div>
            <div class="player-rating">评分: ${player['评分'] ? player['评分'].toFixed(1) : 'N/A'}</div>
        `;
        return card;
    }

    // --- Function to fetch and display list --- //
    async function fetchAndDisplayList(apiUrl, listElement, loaderElement) {
        loaderElement.style.display = 'block';
        listElement.innerHTML = '';
        try {
            const response = await fetch(apiUrl);
            const data = await response.json();
            if (data.success && data.data.length > 0) {
                data.data.forEach(player => {
                    listElement.appendChild(createPlayerCard(player));
                });
            } else {
                listElement.innerHTML = `<p>${data.error || '未能加载球员列表。'}</p>`;
            }
        } catch (error) {
            listElement.innerHTML = `<p>加载时出错，请稍后再试。</p>`;
            console.error('Error fetching list:', error);
        } finally {
            loaderElement.style.display = 'none';
        }
    }

    // --- Search functionality --- //
    searchInput.addEventListener('input', () => {
        const query = searchInput.value.trim();
        clearTimeout(searchTimeout);
        if (query.length < 2) {
            searchResultsDropdown.style.display = 'none';
            return;
        }

        searchTimeout = setTimeout(async () => {
            try {
                const response = await fetch(`/api/players?search=${encodeURIComponent(query)}&limit=10`);
                const result = await response.json();
                searchResultsDropdown.innerHTML = '';
                if (result.code === 0 && result.data.length > 0) {
                    result.data.forEach(player => {
                        const item = document.createElement('div');
                        item.className = 'search-result-item';
                        item.textContent = `${player['球员姓名']}`;
                        item.dataset.playerId = player['球员ID'];
                        
                        const teamInfo = document.createElement('small');
                        teamInfo.textContent = `(${player['球队名称']})`;
                        item.appendChild(teamInfo);

                        item.addEventListener('click', () => {
                            searchInput.value = player['球员姓名'];
                            selectedPlayerId = player['球员ID'];
                            findSimilarBtn.disabled = false;
                            searchResultsDropdown.style.display = 'none';
                        });
                        searchResultsDropdown.appendChild(item);
                    });
                    searchResultsDropdown.style.display = 'block';
                } else {
                    searchResultsDropdown.style.display = 'none';
                }
            } catch (error) {
                console.error('Search error:', error);
                searchResultsDropdown.style.display = 'none';
            }
        }, 300);
    });

    document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-wrapper')) {
            searchResultsDropdown.style.display = 'none';
        }
    });

    // --- Find Similar Players button --- //
    findSimilarBtn.addEventListener('click', async () => {
        if (!selectedPlayerId) return;

        similarPlayersContainer.style.display = 'block';
        similarLoader.style.display = 'block';
        similarPlayersList.innerHTML = '';

        try {
            const response = await fetch(`/api/recommendations/similar?player_id=${selectedPlayerId}`);
            const result = await response.json();

            if (result.success) {
                const { target_player, recommendations } = result.data;
                targetPlayerNameSpan.textContent = target_player['球员姓名'];
                if (recommendations.length > 0) {
                    recommendations.forEach(player => {
                        similarPlayersList.appendChild(createPlayerCard(player));
                    });
                } else {
                    similarPlayersList.innerHTML = `<p>没有找到合适的替代者。</p>`;
                }
            } else {
                similarPlayersList.innerHTML = `<p>${result.error || '获取推荐时发生错误。'}</p>`;
            }
        } catch (error) {
            similarPlayersList.innerHTML = `<p>请求失败，请稍后再试。</p>`;
            console.error('Error fetching similar players:', error);
        } finally {
            similarLoader.style.display = 'none';
        }
    });

    // --- Initial data loading --- //
    fetchAndDisplayList('/api/recommendations/wonderkids', wonderkidsList, wonderkidsLoader);
    fetchAndDisplayList('/api/recommendations/veterans', veteransList, veteransLoader);
});
