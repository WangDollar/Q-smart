document.addEventListener('DOMContentLoaded', function() {
    // 当前选中的位置
    let currentPosition = '中锋';
    // 图表实例
    let statsChart = null;
    let comparisonChart = null;
    let ageChart = null;
    
    // 加载位置数据
    loadPositionData(currentPosition);
    
    // 位置选项卡切换事件
    document.querySelectorAll('.position-tab').forEach(tab => {
        tab.addEventListener('click', function() {
            // 更新选中状态
            document.querySelectorAll('.position-tab').forEach(t => t.classList.remove('active'));
            this.classList.add('active');
            
            // 加载对应的位置数据
            currentPosition = this.dataset.position;
            loadPositionData(currentPosition);
        });
    });
    
    // 加载位置数据
    function loadPositionData(position) {
        // 显示加载状态
        document.getElementById('position-stats').innerHTML = '<div class="loading">正在加载数据...</div>';
        document.getElementById('best-players').innerHTML = '<div class="loading">正在加载数据...</div>';
        
        // 显示图表加载状态
        if (statsChart) {
            statsChart.showLoading();
        }
        if (comparisonChart) {
            comparisonChart.showLoading();
        }
        if (ageChart) {
            ageChart.showLoading();
        }
        
        fetch(`/api/positions?position=${position}`)
            .then(response => {
                if (!response.ok) {
                    throw new Error('网络请求失败');
                }
                return response.json();
            })
            .then(data => {
                if (data.code === 0) {
                    const positionData = data.data;
                    updatePositionStats(positionData.stats, position);
                    updateBestPlayers(positionData.best_players, position);
                    drawPositionChart(positionData.stats, position);
                    
                    if (positionData.comparison) {
                        drawComparisonChart(positionData.comparison);
                    }
                    
                    if (positionData.age_distribution) {
                        drawAgeDistributionChart(positionData.age_distribution, position);
                    }
                    
                    // 更新球员列表
                    if (document.getElementById('position-player-list')) {
                        updatePlayerList(positionData.best_players, position);
                    }
                } else {
                    throw new Error(data.message || '获取数据失败');
                }
            })
            .catch(error => {
                console.error('获取位置数据失败:', error);
                document.getElementById('position-stats').innerHTML = `<div class="error-message">数据加载失败: ${error.message}</div>`;
                document.getElementById('best-players').innerHTML = `<div class="error-message">数据加载失败: ${error.message}</div>`;
                
                if (statsChart) {
                    statsChart.hideLoading();
                }
                if (comparisonChart) {
                    comparisonChart.hideLoading();
                }
                if (ageChart) {
                    ageChart.hideLoading();
                }
            });
    }
    
    // 更新位置统计数据
    function updatePositionStats(stats, position) {
        if (!stats) {
            document.getElementById('position-stats').innerHTML = `<p>没有找到${position}位置的统计数据</p>`;
            return;
        }
        
        document.getElementById('position-stats').innerHTML = `
            <div class="position-stat-card">
                <div class="position-stat-label">球员数量</div>
                <div class="position-stat-value">${stats.player_count || 0}</div>
            </div>
            <div class="position-stat-card">
                <div class="position-stat-label">平均年龄</div>
                <div class="position-stat-value">${stats.avg_age ? parseFloat(stats.avg_age).toFixed(1) : 0}</div>
            </div>
            <div class="position-stat-card">
                <div class="position-stat-label">平均进球</div>
                <div class="position-stat-value">${stats.avg_goals ? parseFloat(stats.avg_goals).toFixed(1) : 0}</div>
            </div>
            <div class="position-stat-card">
                <div class="position-stat-label">平均助攻</div>
                <div class="position-stat-value">${stats.avg_assists ? parseFloat(stats.avg_assists).toFixed(1) : 0}</div>
            </div>
            <div class="position-stat-card">
                <div class="position-stat-label">平均传球成功率</div>
                <div class="position-stat-value">${stats.avg_pass_rate ? parseFloat(stats.avg_pass_rate).toFixed(1) : 0}%</div>
            </div>
            <div class="position-stat-card">
                <div class="position-stat-label">平均评分</div>
                <div class="position-stat-value">${stats.avg_rating ? parseFloat(stats.avg_rating).toFixed(1) : 0}</div>
            </div>
        `;
    }
    
    // 更新最佳球员
    function updateBestPlayers(bestPlayers, position) {
        const bestPlayersContainer = document.getElementById('best-players');
        
        if (!bestPlayers || bestPlayers.length === 0) {
            bestPlayersContainer.innerHTML = `<p>没有找到${position}位置的球员数据</p>`;
            return;
        }
        
        const bestPlayer = bestPlayers[0];
        
        let bestPlayerHtml = `
            <h3>${position}位置最佳球员</h3>
            <div class="best-player-card">
                <div class="best-player-avatar">
                    <img src="${bestPlayer.球员照片URL || '/static/img/default-player.png'}" alt="${bestPlayer.球员姓名}" onerror="this.src='/static/img/default-player.png'; this.onerror=null;">
                </div>
                <div class="best-player-info">
                    <div class="best-player-name">${bestPlayer.球员姓名}</div>
                    <div class="best-player-team">${bestPlayer.球队名称}</div>
                    <div class="best-player-stats">
                        <div class="best-player-stat">
                            <div class="best-player-stat-label">进球:</div>
                            <div class="best-player-stat-value">${bestPlayer.进球数 || 0}</div>
                        </div>
                        <div class="best-player-stat">
                            <div class="best-player-stat-label">助攻:</div>
                            <div class="best-player-stat-value">${bestPlayer.助攻数 || 0}</div>
                        </div>
                        <div class="best-player-stat">
                            <div class="best-player-stat-label">出场:</div>
                            <div class="best-player-stat-value">${bestPlayer.出场次数 || 0}</div>
                        </div>
                        <div class="best-player-stat">
                            <div class="best-player-stat-label">传球成功率:</div>
                            <div class="best-player-stat-value">${bestPlayer.传球成功率 || 0}%</div>
                        </div>
                    </div>
                </div>
                <div class="best-player-rating">
                    ${bestPlayer.评分 ? bestPlayer.评分.toFixed(1) : 0}
                    <div class="best-player-rating-label">评分</div>
                </div>
            </div>
            
            <h3>其他优秀${position}球员</h3>
            <div class="other-best-players">
        `;
        
        // 添加其他优秀球员
        for (let i = 1; i < bestPlayers.length; i++) {
            const player = bestPlayers[i];
            bestPlayerHtml += `
                <div class="other-player-card">
                    <div class="other-player-rank">${i + 1}</div>
                    <div class="other-player-avatar">
                        <img src="${player.球员照片URL || '/static/img/default-player.png'}" alt="${player.球员姓名}" onerror="this.src='/static/img/default-player.png'; this.onerror=null;">
                    </div>
                    <div class="other-player-info">
                        <div class="other-player-name">${player.球员姓名}</div>
                        <div class="other-player-team">${player.球队名称}</div>
                        <div class="other-player-stats">
                            <div class="other-player-stat">
                                <span>进球: ${player.进球数 || 0}</span>
                                <span>助攻: ${player.助攻数 || 0}</span>
                                <span>评分: ${player.评分 ? parseFloat(player.评分).toFixed(1) : 0}</span>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }
        
        bestPlayerHtml += '</div>';
        bestPlayersContainer.innerHTML = bestPlayerHtml;
    }
    
    // 更新球员列表
    function updatePlayerList(players, position) {
        const playerListContainer = document.getElementById('position-player-list');
        if (!playerListContainer) return;
        
        if (!players || players.length === 0) {
            playerListContainer.innerHTML = `<p>没有找到${position}位置的球员数据</p>`;
            return;
        }
        
        let playerListHtml = `
            <h3>${position}位置球员列表</h3>
            <div class="player-list-header">
                <div class="player-list-name">球员</div>
                <div class="player-list-team">球队</div>
                <div class="player-list-age">年龄</div>
                <div class="player-list-goals">进球</div>
                <div class="player-list-assists">助攻</div>
                <div class="player-list-apps">出场</div>
                <div class="player-list-rating">评分</div>
            </div>
        `;
        
        players.forEach((player, index) => {
            playerListHtml += `
                <div class="player-list-item">
                    <div class="player-list-name">${player.球员姓名}</div>
                    <div class="player-list-team">${player.球队名称}</div>
                    <div class="player-list-age">${player.年龄 || '-'}</div>
                    <div class="player-list-goals">${player.进球数 || 0}</div>
                    <div class="player-list-assists">${player.助攻数 || 0}</div>
                    <div class="player-list-apps">${player.出场次数 || 0}</div>
                    <div class="player-list-rating">${player.评分 ? parseFloat(player.评分).toFixed(1) : 0}</div>
                </div>
            `;
        });
        
        playerListContainer.innerHTML = playerListHtml;
    }
    
    // 绘制位置特征分析图表
    function drawPositionChart(stats, position) {
        if (!stats) return;
        
        const container = document.getElementById('position-stats-chart');
        if (!container) return;
        
        if (!statsChart) {
            statsChart = echarts.init(container);
        } else {
            statsChart.clear();
            statsChart.hideLoading();
        }
        
        const option = {
            title: {
                text: `${position}位置特征分析`,
                left: 'center'
            },
            tooltip: {
                trigger: 'axis',
                axisPointer: {
                    type: 'shadow'
                }
            },
            grid: {
                left: '3%',
                right: '4%',
                bottom: '3%',
                containLabel: true
            },
            xAxis: {
                type: 'category',
                data: ['平均进球', '平均助攻', '平均出场', '平均评分'],
                axisLabel: {
                    interval: 0,
                    rotate: 0
                }
            },
            yAxis: {
                type: 'value'
            },
            series: [
                {
                    name: position,
                    type: 'bar',
                    data: [
                        {value: stats.avg_goals ? parseFloat(stats.avg_goals) : 0, itemStyle: {color: '#3478f6'}},
                        {value: stats.avg_assists ? parseFloat(stats.avg_assists) : 0, itemStyle: {color: '#5eb0f8'}},
                        {value: stats.avg_appearances ? parseFloat(stats.avg_appearances) : 0, itemStyle: {color: '#72ccf9'}},
                        {value: stats.avg_rating ? parseFloat(stats.avg_rating) : 0, itemStyle: {color: '#86e7fa'}}
                    ],
                    label: {
                        show: true,
                        position: 'top',
                        formatter: function(params) {
                            return params.value.toFixed(1);
                        }
                    }
                }
            ]
        };
        
        statsChart.setOption(option);
        
        // 窗口大小变化时重绘图表
        window.addEventListener('resize', function() {
            statsChart.resize();
        });
    }
    
    // 绘制年龄分布图表 - 改为饼图/环形图
    function drawAgeDistributionChart(ageData, position) {
        if (!ageData || ageData.length === 0) return;
        
        const container = document.getElementById('age-distribution-chart');
        if (!container) return;
        
        if (!ageChart) {
            ageChart = echarts.init(container);
        } else {
            ageChart.clear();
            ageChart.hideLoading();
        }
        
        const data = ageData.map(item => ({
            name: item.age_group,
            value: item.count
        }));
        
        const option = {
            title: {
                text: `${position}位置年龄分布`,
                left: 'center'
            },
            tooltip: {
                trigger: 'item',
                formatter: '{a} <br/>{b}: {c}人 ({d}%)'
            },
            legend: {
                orient: 'vertical',
                left: 10,
                top: 'center',
                data: data.map(item => item.name)
            },
            series: [
                {
                    name: '年龄分布',
                    type: 'pie',
                    radius: ['40%', '70%'],
                    avoidLabelOverlap: false,
                    itemStyle: {
                        borderRadius: 10,
                        borderColor: '#fff',
                        borderWidth: 2
                    },
                    label: {
                        show: true,
                        formatter: '{b}: {c}人 ({d}%)'
                    },
                    emphasis: {
                        label: {
                            show: true,
                            fontSize: '18',
                            fontWeight: 'bold'
                        }
                    },
                    labelLine: {
                        show: true
                    },
                    data: data,
                    // 使用不同的颜色
                    color: ['#5470c6', '#91cc75', '#fac858', '#ee6666', '#73c0de', '#3ba272', '#fc8452', '#9a60b4']
                }
            ]
        };
        
        ageChart.setOption(option);
        
        // 窗口大小变化时重绘图表
        window.addEventListener('resize', function() {
            ageChart.resize();
        });
    }
    
    // 绘制位置对比雷达图
    function drawComparisonChart(comparison) {
        if (!comparison) return;
        
        const container = document.getElementById('position-comparison-chart');
        if (!container) return;
        
        if (!comparisonChart) {
            comparisonChart = echarts.init(container);
        } else {
            comparisonChart.clear();
            comparisonChart.hideLoading();
        }
        
        const option = {
            title: {
                text: '各位置能力对比',
                left: 'center'
            },
            tooltip: {
                trigger: 'item'
            },
            legend: {
                bottom: 10,
                data: ['中锋', '右边锋', '左边锋', '前腰', '后腰', '右后卫', '左后卫', '中场', '门将', '影子前锋'],
                textStyle: {
                    color: '#333'
                }
            },
            radar: {
                radius: '60%',
                center: ['50%', '50%'],
                indicator: [
                    { name: '进球', max: Math.max(...Object.values(comparison).map(item => item.avg_goals || 0)) * 1.2 },
                    { name: '助攻', max: Math.max(...Object.values(comparison).map(item => item.avg_assists || 0)) * 1.2 },
                    { name: '传球成功率', max: 100 },
                    { name: '评分', max: 10 }
                ],
                splitArea: {
                    areaStyle: {
                        color: ['rgba(250,250,250,0.1)', 'rgba(200,200,200,0.1)']
                    }
                }
            },
            series: [
                {
                    type: 'radar',
                    data: [
                        {
                            value: [
                                comparison['中锋']?.avg_goals || 0,
                                comparison['中锋']?.avg_assists || 0,
                                comparison['中锋']?.avg_pass_rate || 0,
                                comparison['中锋']?.avg_rating || 0
                            ],
                            name: '中锋',
                            symbolSize: 5,
                            areaStyle: {
                                color: 'rgba(255, 99, 71, 0.3)'
                            },
                            lineStyle: {
                                width: 2
                            }
                        },
                        {
                            value: [
                                comparison['右边锋']?.avg_goals || 0,
                                comparison['右边锋']?.avg_assists || 0,
                                comparison['右边锋']?.avg_pass_rate || 0,
                                comparison['右边锋']?.avg_rating || 0
                            ],
                            name: '右边锋',
                            symbolSize: 5,
                            areaStyle: {
                                color: 'rgba(52, 120, 246, 0.3)'
                            },
                            lineStyle: {
                                width: 2
                            }
                        },
                        {
                            value: [
                                comparison['左边锋']?.avg_goals || 0,
                                comparison['左边锋']?.avg_assists || 0,
                                comparison['左边锋']?.avg_pass_rate || 0,
                                comparison['左边锋']?.avg_rating || 0
                            ],
                            name: '左边锋',
                            symbolSize: 5,
                            areaStyle: {
                                color: 'rgba(46, 204, 113, 0.3)'
                            },
                            lineStyle: {
                                width: 2
                            }
                        },
                        {
                            value: [
                                comparison['前腰']?.avg_goals || 0,
                                comparison['前腰']?.avg_assists || 0,
                                comparison['前腰']?.avg_pass_rate || 0,
                                comparison['前腰']?.avg_rating || 0
                            ],
                            name: '前腰',
                            symbolSize: 5,
                            areaStyle: {
                                color: 'rgba(241, 196, 15, 0.3)'
                            },
                            lineStyle: {
                                width: 2
                            }
                        },
                        {
                            value: [
                                comparison['后腰']?.avg_goals || 0,
                                comparison['后腰']?.avg_assists || 0,
                                comparison['后腰']?.avg_pass_rate || 0,
                                comparison['后腰']?.avg_rating || 0
                            ],
                            name: '后腰',
                            symbolSize: 5,
                            areaStyle: {
                                color: 'rgba(155, 89, 182, 0.3)'
                            },
                            lineStyle: {
                                width: 2
                            }
                        },
                        {
                            value: [
                                comparison['右后卫']?.avg_goals || 0,
                                comparison['右后卫']?.avg_assists || 0,
                                comparison['右后卫']?.avg_pass_rate || 0,
                                comparison['右后卫']?.avg_rating || 0
                            ],
                            name: '右后卫',
                            symbolSize: 5,
                            areaStyle: {
                                color: 'rgba(52, 152, 219, 0.3)'
                            },
                            lineStyle: {
                                width: 2
                            }
                        },
                        {
                            value: [
                                comparison['左后卫']?.avg_goals || 0,
                                comparison['左后卫']?.avg_assists || 0,
                                comparison['左后卫']?.avg_pass_rate || 0,
                                comparison['左后卫']?.avg_rating || 0
                            ],
                            name: '左后卫',
                            symbolSize: 5,
                            areaStyle: {
                                color: 'rgba(46, 204, 113, 0.3)'
                            },
                            lineStyle: {
                                width: 2
                            }
                        },
                        {
                            value: [
                                comparison['中场']?.avg_goals || 0,
                                comparison['中场']?.avg_assists || 0,
                                comparison['中场']?.avg_pass_rate || 0,
                                comparison['中场']?.avg_rating || 0
                            ],
                            name: '中场',
                            symbolSize: 5,
                            areaStyle: {
                                color: 'rgba(26, 188, 156, 0.3)'
                            },
                            lineStyle: {
                                width: 2
                            }
                        },
                        {
                            value: [
                                comparison['门将']?.avg_goals || 0,
                                comparison['门将']?.avg_assists || 0,
                                comparison['门将']?.avg_pass_rate || 0,
                                comparison['门将']?.avg_rating || 0
                            ],
                            name: '门将',
                            symbolSize: 5,
                            areaStyle: {
                                color: 'rgba(241, 196, 15, 0.3)'
                            },
                            lineStyle: {
                                width: 2
                            }
                        },
                        {
                            value: [
                                comparison['影子前锋']?.avg_goals || 0,
                                comparison['影子前锋']?.avg_assists || 0,
                                comparison['影子前锋']?.avg_pass_rate || 0,
                                comparison['影子前锋']?.avg_rating || 0
                            ],
                            name: '影子前锋',
                            symbolSize: 5,
                            areaStyle: {
                                color: 'rgba(231, 76, 60, 0.3)'
                            },
                            lineStyle: {
                                width: 2
                            }
                        }
                    ]
                }
            ]
        };
        
        comparisonChart.setOption(option);
        
        // 窗口大小变化时重绘图表
        window.addEventListener('resize', function() {
            comparisonChart.resize();
        });
    }
}); 