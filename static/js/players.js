document.addEventListener('DOMContentLoaded', function() {
    // 初始化变量
    let currentPage = 1;
    let totalPages = 1;
    let playersData = [];
    let teams = [];
    let sortField = '评分';
    let sortOrder = 'desc';
    let viewMode = 'table'; // 添加视图模式变量，默认为表格视图

    // 初始化加载数据
    loadPlayers();
    loadTeams();
    
    // 搜索框事件
    document.getElementById('player-search').addEventListener('input', function() {
        currentPage = 1;
        loadPlayers();
    });
    
    // 球队筛选事件
    document.getElementById('team-filter').addEventListener('change', function() {
        currentPage = 1;
        loadPlayers();
    });
    
    // 位置筛选事件
    document.getElementById('position-filter').addEventListener('change', function() {
        currentPage = 1;
        loadPlayers();
    });
    
    // 排序事件
    document.getElementById('sort-by').addEventListener('change', function() {
        sortField = this.value;
        currentPage = 1;
        loadPlayers();
    });
    
    // 视图切换事件
    document.getElementById('view-switcher').addEventListener('click', function() {
        viewMode = viewMode === 'table' ? 'card' : 'table';
        
        // 更新视图按钮的图标和文本
        const icon = this.querySelector('i');
        const text = this.querySelector('span');
        
        if (viewMode === 'card') {
            icon.className = 'fas fa-list';
            text.textContent = '表格视图';
            document.getElementById('player-table-container').style.display = 'none';
            document.getElementById('player-cards-container').style.display = 'block';
        } else {
            icon.className = 'fas fa-th-large';
            text.textContent = '卡片视图';
            document.getElementById('player-table-container').style.display = 'block';
            document.getElementById('player-cards-container').style.display = 'none';
        }
        
        // 重新加载数据以更新视图
        updatePlayersView(playersData);
    });
    
    // 表头排序事件
    document.querySelectorAll('#player-table th').forEach(header => {
        header.addEventListener('click', function() {
            const headerText = this.textContent.trim();
            const fieldMap = {
                '球员': '球员姓名',
                '球队': '球队名称',
                '位置': '位置',
                '年龄': '年龄',
                '出场': '出场次数',
                '进球': '进球数',
                '助攻': '助攻数',
                '传球成功率': '传球成功率',
                '创造机会': '创造机会数',
                '黄牌': '黄牌数',
                '红牌': '红牌数',
                '评分': '评分'
            };
            
            if (fieldMap[headerText]) {
                if (sortField === fieldMap[headerText]) {
                    sortOrder = sortOrder === 'desc' ? 'asc' : 'desc';
                } else {
                    sortField = fieldMap[headerText];
                    sortOrder = 'desc';
                }
                currentPage = 1;
                loadPlayers();
            }
        });
    });
    
    // 加载球员数据
    function loadPlayers() {
        const searchTerm = document.getElementById('player-search').value;
        const teamId = document.getElementById('team-filter').value;
        const position = document.getElementById('position-filter').value;
        
        // 显示加载状态
        document.getElementById('player-list').innerHTML = '<tr><td colspan="12" style="text-align: center; padding: 20px;">加载中...</td></tr>';
        document.getElementById('player-cards').innerHTML = '<div class="loading-cards">加载中...</div>';
        
        // 构建请求参数
        const params = new URLSearchParams({
            page: currentPage,
            per_page: 10,
            sort_by: sortField,
            sort_order: sortOrder
        });
        
        if (searchTerm) params.append('search', searchTerm);
        if (teamId) params.append('team_id', teamId);
        if (position) params.append('position', position);
        
        // 发送API请求
        fetch(`/api/players?${params.toString()}`)
            .then(response => response.json())
            .then(data => {
                if (data.code === 0) {
                    playersData = data.data;
                    totalPages = data.pages;
                    
                    // 更新当前视图
                    updatePlayersView(playersData);
                    
                    // 更新分页
                    updatePagination(currentPage, totalPages);
                }
            })
            .catch(error => console.error('获取球员数据失败:', error));
    }
    
    // 更新当前视图（表格或卡片）
    function updatePlayersView(players) {
        if (viewMode === 'table') {
            updatePlayersTable(players);
        } else {
            updatePlayersCards(players);
        }
    }
    
    // 更新表格内容
    function updatePlayersTable(players) {
        const tableBody = document.getElementById('player-list');
        
        if (players.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="12" style="text-align: center; padding: 20px;">没有找到球员数据</td></tr>';
            return;
        }
        
        const rows = players.map(player => {
            return `
                <tr>
                    <td>
                        <div class="player-name">
                            <div class="player-avatar">
                                ${player.球员照片URL ? 
                                    `<img src="${player.球员照片URL}" alt="${player.球员姓名}">` : 
                                    `<div class="player-initial">${player.球员姓名[0] || '⚽'}</div>`
                                }
                            </div>
                            <div class="player-name-text">${player.球员姓名}</div>
                        </div>
                    </td>
                    <td>${player.球队名称 || '-'}</td>
                    <td>${player.位置 || '-'}</td>
                    <td>${player.年龄 || '-'}</td>
                    <td>${player.出场次数 || '0'}</td>
                    <td>${player.进球数 || '0'}</td>
                    <td>${player.助攻数 || '0'}</td>
                    <td>${player.传球成功率 || '0'}%</td>
                    <td>${player.创造机会数 || '0'}</td>
                    <td>${player.黄牌数 || '0'}</td>
                    <td>${player.红牌数 || '0'}</td>
                    <td><strong>${player.评分 ? player.评分.toFixed(1) : '-'}</strong></td>
                </tr>
            `;
        }).join('');
        
        tableBody.innerHTML = rows;
    }
    
    // 更新卡片视图内容
    function updatePlayersCards(players) {
        const cardsContainer = document.getElementById('player-cards');
        
        if (players.length === 0) {
            cardsContainer.innerHTML = '<div class="no-data">没有找到球员数据</div>';
            return;
        }
        
        const cards = players.map(player => {
            return `
                <div class="player-card">
                    <div class="player-card-header">
                        <div class="player-card-avatar">
                            ${player.球员照片URL ? 
                                `<img src="${player.球员照片URL}" alt="${player.球员姓名}">` : 
                                `<div class="player-card-initial">${player.球员姓名[0] || '⚽'}</div>`
                            }
                        </div>
                        <div class="player-card-info">
                            <h3 class="player-card-name">${player.球员姓名}</h3>
                            <p class="player-card-team">${player.球队名称 || '-'}</p>
                            <div class="player-card-position">${player.位置 || '-'}</div>
                        </div>
                        <div class="player-card-rating">
                            <span>${player.评分 ? player.评分.toFixed(1) : '-'}</span>
                        </div>
                    </div>
                    <div class="player-card-stats">
                        <div class="stat">
                            <span class="stat-value">${player.出场次数 || '0'}</span>
                            <span class="stat-label">出场</span>
                        </div>
                        <div class="stat">
                            <span class="stat-value">${player.进球数 || '0'}</span>
                            <span class="stat-label">进球</span>
                        </div>
                        <div class="stat">
                            <span class="stat-value">${player.助攻数 || '0'}</span>
                            <span class="stat-label">助攻</span>
                        </div>
                        <div class="stat">
                            <span class="stat-value">${player.传球成功率 || '0'}%</span>
                            <span class="stat-label">传球成功率</span>
                        </div>
                    </div>
                    <div class="player-card-footer">
                        <div class="footer-stat">
                            <span class="stat-label">创造机会</span>
                            <span class="stat-value">${player.创造机会数 || '0'}</span>
                        </div>
                        <div class="footer-stat">
                            <span class="stat-label">黄牌/红牌</span>
                            <span class="stat-value">${player.黄牌数 || '0'}/${player.红牌数 || '0'}</span>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
        
        cardsContainer.innerHTML = cards;
    }
    
    // 更新分页
    function updatePagination(currentPage, totalPages) {
        const pagination = document.getElementById('pagination');
        let paginationHTML = '';
        
        // 上一页按钮
        paginationHTML += `<a href="#" onclick="return changePage(${currentPage - 1})" ${currentPage === 1 ? 'style="visibility: hidden;"' : ''}>上一页</a>`;
        
        // 页码按钮
        const startPage = Math.max(1, currentPage - 2);
        const endPage = Math.min(totalPages, startPage + 4);
        
        for (let i = startPage; i <= endPage; i++) {
            paginationHTML += `<a href="#" onclick="return changePage(${i})" class="${i === currentPage ? 'active' : ''}">${i}</a>`;
        }
        
        // 下一页按钮
        paginationHTML += `<a href="#" onclick="return changePage(${currentPage + 1})" ${currentPage === totalPages ? 'style="visibility: hidden;"' : ''}>下一页</a>`;
        
        pagination.innerHTML = paginationHTML;
    }
    
    // 加载球队数据
    function loadTeams() {
        fetch('/api/teams')
            .then(response => response.json())
            .then(data => {
                if (data.code === 0) {
                    teams = data.data;
                    
                    // 更新球队筛选下拉框
                    const teamFilter = document.getElementById('team-filter');
                    const teamOptions = teams.map(team => 
                        `<option value="${team.球队ID}">${team.球队名称}</option>`
                    ).join('');
                    
                    teamFilter.innerHTML = '<option value="">所有球队</option>' + teamOptions;
                }
            })
            .catch(error => console.error('获取球队数据失败:', error));
    }
    
    // 暴露changePage函数到全局作用域
    window.changePage = function(page) {
        if (page < 1 || page > totalPages) return false;
        currentPage = page;
        loadPlayers();
        // 滚动到页面顶部
        window.scrollTo(0, 0);
        return false; // 防止默认的链接行为
    };
}); 