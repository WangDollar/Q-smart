document.addEventListener('DOMContentLoaded', function() {
    // 初始化变量
    let allPlayers = [];
    let selectedPlayer1 = null;
    let selectedPlayer2 = null;
    
    // 加载所有球员数据
    loadAllPlayers();
    
    // 搜索功能
    document.getElementById('player-search-1').addEventListener('input', function() {
        filterPlayers(this.value, 'player-list-1');
        
        // 清空搜索时显示所有球员
        if (this.value === '') {
            document.querySelectorAll('#player-list-1 .player-item').forEach(item => {
                item.style.display = '';
            });
        }
    });
    
    document.getElementById('player-search-2').addEventListener('input', function() {
        filterPlayers(this.value, 'player-list-2');
        
        // 清空搜索时显示所有球员
        if (this.value === '') {
            document.querySelectorAll('#player-list-2 .player-item').forEach(item => {
                item.style.display = '';
            });
        }
    });
    
    // 加载所有球员数据，添加加载状态显示
    function loadAllPlayers() {
        // 显示加载状态
        document.getElementById('player-list-1').innerHTML = '<div class="loading-indicator">正在加载球员数据...</div>';
        document.getElementById('player-list-2').innerHTML = '<div class="loading-indicator">正在加载球员数据...</div>';
        
        // 添加limit=1000参数，获取更多球员数据
        fetch('/api/players?limit=1000')
            .then(response => {
                if (!response.ok) {
                    throw new Error('网络响应不正常');
                }
                return response.json();
            })
            .then(data => {
                if (data.code === 0) {
                    allPlayers = data.data;
                    renderPlayerLists();
                    // 如果玩家数据加载成功，添加提示引导用户选择
                    document.getElementById('no-selection').innerHTML = `
                        <div class="selection-guide">
                            <i class="fas fa-info-circle"></i>
                            <p>请从左侧列表中选择两名球员进行比较</p>
                            <p class="selection-tip">提示：可以通过搜索框快速查找球员</p>
                        </div>
                    `;
                } else {
                    throw new Error(data.message || '获取球员数据失败');
                }
            })
            .catch(error => {
                console.error('获取球员数据失败:', error);
                // 显示错误信息
                document.getElementById('player-list-1').innerHTML = `<div class="error-message">获取球员数据失败: ${error.message}</div>`;
                document.getElementById('player-list-2').innerHTML = `<div class="error-message">获取球员数据失败: ${error.message}</div>`;
            });
    }
    
    // 渲染球员列表
    function renderPlayerLists() {
        const list1 = document.getElementById('player-list-1');
        const list2 = document.getElementById('player-list-2');
        
        if (allPlayers.length === 0) {
            list1.innerHTML = '<div class="player-item">没有找到球员数据</div>';
            list2.innerHTML = '<div class="player-item">没有找到球员数据</div>';
            return;
        }
        
        // 按评分排序
        const sortedPlayers = [...allPlayers].sort((a, b) => b.评分 - a.评分);
        
        // 生成球员列表HTML
        const playerItems = sortedPlayers.map(player => `
            <div class="player-item" data-player-id="${player.球员ID}">
                <div class="player-item-avatar">${player.球员姓名[0] || '⚽'}</div>
                <div class="player-item-info">
                    <div class="player-item-name">${player.球员姓名}</div>
                    <div class="player-item-team">${player.球队名称} | ${player.位置}</div>
                </div>
                <div class="player-item-rating">${player.评分.toFixed(1)}</div>
            </div>
        `).join('');
        
        list1.innerHTML = playerItems;
        list2.innerHTML = playerItems;
        
        // 添加球员选择事件
        addPlayerSelectionEvents();
    }
    
    // 添加球员选择事件
    function addPlayerSelectionEvents() {
        document.querySelectorAll('#player-list-1 .player-item').forEach(item => {
            item.addEventListener('click', function() {
                const playerId = this.dataset.playerId;
                selectPlayer(playerId, 1);
            });
        });
        
        document.querySelectorAll('#player-list-2 .player-item').forEach(item => {
            item.addEventListener('click', function() {
                const playerId = this.dataset.playerId;
                selectPlayer(playerId, 2);
            });
        });
    }
    
    // 选择球员
    function selectPlayer(playerId, listNumber) {
        const player = allPlayers.find(p => p.球员ID.toString() === playerId.toString());
        
        if (!player) {
            console.error('未找到ID为', playerId, '的球员');
            return;
        }
        
        // 更新UI
        document.querySelectorAll(`#player-list-${listNumber} .player-item`).forEach(item => {
            item.classList.remove('selected');
        });
        
        const selectedItem = document.querySelector(`#player-list-${listNumber} .player-item[data-player-id="${playerId}"]`);
        if (selectedItem) {
            selectedItem.classList.add('selected');
        }
        
        // 更新选中的球员
        if (listNumber === 1) {
            selectedPlayer1 = player;
        } else {
            selectedPlayer2 = player;
        }
        
        // 如果两个球员都已选择，则显示比较结果
        if (selectedPlayer1 && selectedPlayer2) {
            comparePlayersAndUpdateUI();
        }
    }
    
    // 过滤球员
    function filterPlayers(searchText, listId) {
        const list = document.getElementById(listId);
        const items = list.querySelectorAll('.player-item');
        
        searchText = searchText.toLowerCase().trim();
        
        // 如果搜索为空，显示所有项
        if (!searchText) {
            items.forEach(item => {
                item.style.display = '';
            });
            return;
        }
        
        // 匹配计数
        let matchCount = 0;
        
        items.forEach(item => {
            const playerName = item.querySelector('.player-item-name').textContent.toLowerCase();
            const teamInfo = item.querySelector('.player-item-team').textContent.toLowerCase();
            
            if (playerName.includes(searchText) || teamInfo.includes(searchText)) {
                item.style.display = '';
                matchCount++;
            } else {
                item.style.display = 'none';
            }
        });
        
        // 如果没有匹配项，显示提示信息
        if (matchCount === 0) {
            // 先移除可能存在的提示
            const existingNotice = list.querySelector('.no-results-notice');
            if (existingNotice) {
                list.removeChild(existingNotice);
            }
            
            // 添加新提示
            const notice = document.createElement('div');
            notice.className = 'no-results-notice';
            notice.textContent = `没有找到匹配 "${searchText}" 的球员`;
            list.appendChild(notice);
        } else {
            // 移除可能存在的提示
            const existingNotice = list.querySelector('.no-results-notice');
            if (existingNotice) {
                list.removeChild(existingNotice);
            }
        }
    }
    
    // 比较球员并更新UI
    function comparePlayersAndUpdateUI() {
        document.getElementById('no-selection').style.display = 'none';
        document.getElementById('comparison-results').style.display = 'block';
        
        // 更新球员卡片
        updatePlayerCards();
        
        // 更新数据表格
        updateStatsComparison();
        
        // 绘制雷达图
        drawRadarChart();
        
        // 绘制柱状图比较
        drawBarChart();
    }
    
    // 更新球员卡片
    function updatePlayerCards() {
        document.getElementById('player1-card').innerHTML = `
            <div class="player-card-avatar">${selectedPlayer1.球员姓名[0] || '⚽'}</div>
            <div class="player-card-info">
                <h3>${selectedPlayer1.球员姓名}</h3>
                <p>${selectedPlayer1.球队名称} | ${selectedPlayer1.位置} | ${selectedPlayer1.年龄 ? selectedPlayer1.年龄 + '岁' : '年龄未知'}</p>
            </div>
        `;
        
        document.getElementById('player2-card').innerHTML = `
            <div class="player-card-avatar">${selectedPlayer2.球员姓名[0] || '⚽'}</div>
            <div class="player-card-info">
                <h3>${selectedPlayer2.球员姓名}</h3>
                <p>${selectedPlayer2.球队名称} | ${selectedPlayer2.位置} | ${selectedPlayer2.年龄 ? selectedPlayer2.年龄 + '岁' : '年龄未知'}</p>
            </div>
        `;
        
        // 添加重置比较按钮
        if (!document.getElementById('reset-comparison')) {
            addResetButton();
        }
    }
    
    // 更新统计数据比较
    function updateStatsComparison() {
        const stats = [
            { name: '评分', field: '评分', max: 10 },
            { name: '进球', field: '进球数', max: Math.max(selectedPlayer1.进球数, selectedPlayer2.进球数) * 1.2 || 1 },
            { name: '助攻', field: '助攻数', max: Math.max(selectedPlayer1.助攻数, selectedPlayer2.助攻数) * 1.2 || 1 },
            { name: '出场', field: '出场次数', max: Math.max(selectedPlayer1.出场次数, selectedPlayer2.出场次数) * 1.2 || 1 },
            { name: '出场分钟', field: '出场分钟数', max: Math.max(selectedPlayer1.出场分钟数, selectedPlayer2.出场分钟数) * 1.2 || 1 },
            { name: '传球成功率', field: '传球成功率', max: 100 },
            { name: '创造机会', field: '创造机会数', max: Math.max(selectedPlayer1.创造机会数, selectedPlayer2.创造机会数) * 1.2 || 1 },
            { name: '争顶成功', field: '争顶成功数', max: Math.max(selectedPlayer1.争顶成功数, selectedPlayer2.争顶成功数) * 1.2 || 1 },
            { name: '全场最佳', field: '全场最佳次数', max: Math.max(selectedPlayer1.全场最佳次数, selectedPlayer2.全场最佳次数) * 1.2 || 1 },
            { name: '黄牌', field: '黄牌数', max: Math.max(selectedPlayer1.黄牌数, selectedPlayer2.黄牌数) * 1.2 || 1 },
            { name: '红牌', field: '红牌数', max: Math.max(selectedPlayer1.红牌数, selectedPlayer2.红牌数) * 1.2 || 1 }
        ];
        
        const statsContainer = document.getElementById('stats-comparison');
        const statsHTML = stats.map(stat => {
            const value1 = selectedPlayer1[stat.field] || 0;
            const value2 = selectedPlayer2[stat.field] || 0;
            const percent1 = (value1 / stat.max) * 100;
            const percent2 = (value2 / stat.max) * 100;
            
            return `
                <div class="stat-item">
                    <div class="stat-name">${stat.name}</div>
                    <div class="stat-comparison">
                        <div class="stat-value stat-value-1">${typeof value1 === 'number' && stat.field === '评分' ? value1.toFixed(1) : value1}</div>
                        <div class="stat-value stat-value-2">${typeof value2 === 'number' && stat.field === '评分' ? value2.toFixed(1) : value2}</div>
                    </div>
                    <div class="stat-bar">
                        <div class="stat-bar-1" style="width: ${percent1}%"></div>
                        <div class="stat-bar-2" style="width: ${percent2}%"></div>
                    </div>
                </div>
            `;
        }).join('');
        
        statsContainer.innerHTML = statsHTML;
    }
    
    // 绘制雷达图
    function drawRadarChart() {
        const chart = echarts.init(document.getElementById('radar-chart'));
        
        // 确保所有数据字段都有值，避免出错
        const indicators = [
            { name: '进球', max: Math.max(selectedPlayer1.进球数 || 0, selectedPlayer2.进球数 || 0, 1) },
            { name: '助攻', max: Math.max(selectedPlayer1.助攻数 || 0, selectedPlayer2.助攻数 || 0, 1) },
            { name: '传球', max: 100 }, // 传球成功率最大值是100%
            { name: '创造机会', max: Math.max(selectedPlayer1.创造机会数 || 0, selectedPlayer2.创造机会数 || 0, 1) },
            { name: '争顶成功', max: Math.max(selectedPlayer1.争顶成功数 || 0, selectedPlayer2.争顶成功数 || 0, 1) },
            { name: '评分', max: 10 } // 评分一般最高10分
        ];
        
        const option = {
            title: {
                text: '球员能力雷达图对比',
                left: 'center'
            },
            legend: {
                data: [selectedPlayer1.球员姓名, selectedPlayer2.球员姓名],
                bottom: 0
            },
            radar: {
                indicator: indicators
            },
            series: [
                {
                    type: 'radar',
                    data: [
                        {
                            value: [
                                selectedPlayer1.进球数 || 0,
                                selectedPlayer1.助攻数 || 0,
                                selectedPlayer1.传球成功率 || 0,
                                selectedPlayer1.创造机会数 || 0,
                                selectedPlayer1.争顶成功数 || 0,
                                selectedPlayer1.评分 || 0
                            ],
                            name: selectedPlayer1.球员姓名,
                            areaStyle: {
                                opacity: 0.3
                            },
                            lineStyle: {
                                width: 2
                            }
                        },
                        {
                            value: [
                                selectedPlayer2.进球数 || 0,
                                selectedPlayer2.助攻数 || 0,
                                selectedPlayer2.传球成功率 || 0,
                                selectedPlayer2.创造机会数 || 0,
                                selectedPlayer2.争顶成功数 || 0,
                                selectedPlayer2.评分 || 0
                            ],
                            name: selectedPlayer2.球员姓名,
                            areaStyle: {
                                opacity: 0.3
                            },
                            lineStyle: {
                                width: 2
                            }
                        }
                    ]
                }
            ]
        };
        
        chart.setOption(option);
        
        // 窗口大小变化时重绘图表
        window.addEventListener('resize', function() {
            chart.resize();
        });
    }
    
    // 绘制柱状图
    function drawBarChart() {
        const chart = echarts.init(document.getElementById('bar-chart'));
        
        const categories = ['进球', '助攻', '出场', '全场最佳', '创造机会', '评分'];
        const player1Data = [
            selectedPlayer1.进球数 || 0,
            selectedPlayer1.助攻数 || 0,
            selectedPlayer1.出场次数 || 0,
            selectedPlayer1.全场最佳次数 || 0,
            selectedPlayer1.创造机会数 || 0,
            selectedPlayer1.评分 || 0
        ];
        const player2Data = [
            selectedPlayer2.进球数 || 0,
            selectedPlayer2.助攻数 || 0,
            selectedPlayer2.出场次数 || 0,
            selectedPlayer2.全场最佳次数 || 0,
            selectedPlayer2.创造机会数 || 0,
            selectedPlayer2.评分 || 0
        ];
        
        const option = {
            title: {
                text: '球员数据直观对比',
                left: 'center'
            },
            tooltip: {
                trigger: 'axis',
                axisPointer: {
                    type: 'shadow'
                },
                formatter: function(params) {
                    const player1 = params[0];
                    const player2 = params[1];
                    return `${player1.name}: ${player1.value}<br/>${player2.name}: ${player2.value}`;
                }
            },
            legend: {
                data: [selectedPlayer1.球员姓名, selectedPlayer2.球员姓名],
                bottom: 0
            },
            xAxis: {
                type: 'category',
                data: categories,
                axisLabel: {
                    interval: 0,
                    rotate: 30 // 旋转标签，避免重叠
                }
            },
            yAxis: {
                type: 'value',
                name: '数值'
            },
            series: [
                {
                    name: selectedPlayer1.球员姓名,
                    type: 'bar',
                    data: player1Data,
                    itemStyle: {
                        color: '#2c5cbe'
                    },
                    label: {
                        show: true,
                        position: 'top',
                        formatter: function(params) {
                            // 如果是评分，保留一位小数
                            if (categories[params.dataIndex] === '评分') {
                                return params.value.toFixed(1);
                            }
                            return params.value;
                        }
                    }
                },
                {
                    name: selectedPlayer2.球员姓名,
                    type: 'bar',
                    data: player2Data,
                    itemStyle: {
                        color: '#5eb0f8'
                    },
                    label: {
                        show: true,
                        position: 'top',
                        formatter: function(params) {
                            // 如果是评分，保留一位小数
                            if (categories[params.dataIndex] === '评分') {
                                return params.value.toFixed(1);
                            }
                            return params.value;
                        }
                    }
                }
            ]
        };
        
        chart.setOption(option);
        
        // 窗口大小变化时重绘图表
        window.addEventListener('resize', function() {
            chart.resize();
        });
    }

    // 添加重置比较功能
    function addResetButton() {
        const resetButton = document.createElement('button');
        resetButton.id = 'reset-comparison';
        resetButton.className = 'reset-button';
        resetButton.innerHTML = '<i class="fas fa-undo"></i> 重置比较';
        resetButton.addEventListener('click', resetComparison);
        
        document.querySelector('.comparison-header').appendChild(resetButton);
    }

    function resetComparison() {
        // 清除选中状态
        document.querySelectorAll('.player-item').forEach(item => {
            item.classList.remove('selected');
        });
        
        // 重置搜索框
        document.getElementById('player-search-1').value = '';
        document.getElementById('player-search-2').value = '';
        
        // 显示所有球员
        document.querySelectorAll('.player-item').forEach(item => {
            item.style.display = '';
        });
        
        // 隐藏比较结果，显示选择提示
        document.getElementById('comparison-results').style.display = 'none';
        document.getElementById('no-selection').style.display = 'block';
        
        // 重置选中的球员
        selectedPlayer1 = null;
        selectedPlayer2 = null;
    }
}); 