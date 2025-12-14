document.addEventListener('DOMContentLoaded', function() {
    // 当前选中的排行榜类别
    let currentCategory = 'goals';
    // 图表实例
    let rankingChart = null;
    
    // 加载排行榜数据
    loadRankingData(currentCategory);
    
    // 排行榜选项卡切换事件
    document.querySelectorAll('.ranking-tab').forEach(tab => {
        tab.addEventListener('click', function() {
            // 更新选中状态
            document.querySelectorAll('.ranking-tab').forEach(t => t.classList.remove('active'));
            this.classList.add('active');
            
            // 加载对应的排行榜数据
            currentCategory = this.dataset.category;
            loadRankingData(currentCategory);
        });
    });
    
    // 加载排行榜数据
    function loadRankingData(category) {
        // 显示加载状态
        const rankingList = document.getElementById('ranking-list');
        rankingList.innerHTML = '<div class="loading">正在加载数据...</div>';
        
        // 绘制加载中的图表
        if (rankingChart) {
            rankingChart.showLoading({
                text: '数据加载中...',
                color: '#2c5cbe',
                textColor: '#2c5cbe',
                maskColor: 'rgba(255, 255, 255, 0.8)'
            });
        }
        
        fetch(`/api/rankings?category=${category}&limit=20`)
            .then(response => {
                if (!response.ok) {
                    throw new Error('网络请求失败');
                }
                return response.json();
            })
            .then(data => {
                if (data.code === 0) {
                    const rankings = data.data;
                    updateRankingList(rankings, category);
                    drawRankingChart(rankings, category);
                    
                    // 添加数据趋势分析
                    if (rankings.length > 0) {
                        analyzeDataTrend(rankings, category);
                    }
                } else {
                    throw new Error(data.message || '获取数据失败');
                }
            })
            .catch(error => {
                console.error('获取排行榜数据失败:', error);
                rankingList.innerHTML = `<div class="error-message">数据加载失败: ${error.message}</div>`;
                
                if (rankingChart) {
                    rankingChart.hideLoading();
                    rankingChart.clear();
                    rankingChart.setOption({
                        title: {
                            text: '数据加载失败',
                            left: 'center',
                            top: 'center',
                            textStyle: {
                                color: '#999',
                                fontSize: 20
                            }
                        }
                    });
                }
            });
    }
    
    // 更新排行榜列表
    function updateRankingList(rankings, category) {
        const rankingList = document.getElementById('ranking-list');
        
        if (rankings.length === 0) {
            rankingList.innerHTML = '<div class="ranking-item">没有找到排行榜数据</div>';
            return;
        }
        
        // 获取字段名称映射
        const fieldMap = {
            'goals': '进球数',
            'assists': '助攻数',
            'chances': '创造机会数'
        };
        
        const field = fieldMap[category] || category;
        
        // 构建排行榜列表HTML
        const rankingItems = rankings.map((player, index) => {
            // 添加特殊样式给前三名
            const rankClass = index < 3 ? `top-${index + 1}` : '';
            
            return `
                <div class="ranking-item ${rankClass}">
                    <div class="ranking-rank">${index + 1}</div>
                    <div class="ranking-player">
                        <div class="ranking-player-avatar">${player.球员姓名[0] || '⚽'}</div>
                        <div class="ranking-player-info">
                            <div class="ranking-player-name">${player.球员姓名}</div>
                            <div class="ranking-player-team">${player.球队名称}</div>
                            <div class="ranking-player-position">${player.位置 || '未知'}</div>
                        </div>
                    </div>
                    <div class="ranking-value">${player[field]}</div>
                </div>
            `;
        }).join('');
        
        rankingList.innerHTML = rankingItems;
    }
    
    // 绘制排行榜图表
    function drawRankingChart(rankings, category) {
        if (!rankingChart) {
            rankingChart = echarts.init(document.getElementById('ranking-chart'));
        } else {
            rankingChart.hideLoading();
            rankingChart.clear();
        }
        
        // 获取字段名称映射
        const fieldMap = {
            'goals': '进球数',
            'assists': '助攻数',
            'chances': '创造机会数'
        };
        
        const titleMap = {
            'goals': '进球榜',
            'assists': '助攻榜',
            'chances': '创造机会榜'
        };
        
        const field = fieldMap[category] || category;
        const title = titleMap[category] || '排行榜';
        
        // 获取前10名的数据
        const top10 = rankings.slice(0, 10);
        
        // 反转数组以使得排名从下到上
        const reversedData = [...top10].reverse();
        
        const option = {
            title: {
                text: title,
                left: 'center'
            },
            tooltip: {
                trigger: 'axis',
                axisPointer: {
                    type: 'shadow'
                },
                formatter: function(params) {
                    const data = params[0];
                    return `${reversedData[data.dataIndex].球员姓名}<br/>
                            ${reversedData[data.dataIndex].球队名称}<br/>
                            ${field}: ${data.value}`;
                }
            },
            grid: {
                left: '3%',
                right: '4%',
                bottom: '3%',
                containLabel: true
            },
            xAxis: {
                type: 'value',
                name: field
            },
            yAxis: {
                type: 'category',
                data: reversedData.map(player => player.球员姓名),
                axisLabel: {
                    interval: 0,
                    rotate: 0,
                    formatter: function(value) {
                        // 处理名字过长的情况
                        if (value.length > 10) {
                            return value.substring(0, 10) + '...';
                        }
                        return value;
                    }
                }
            },
            series: [
                {
                    name: field,
                    type: 'bar',
                    data: reversedData.map(player => player[field]),
                    itemStyle: {
                        color: function(params) {
                            // 为前三名使用不同的颜色
                            const colorList = ['#d8ffff', '#c7fffe', '#b7fffd', '#a6f9fc', '#96f0fb', '#86e7fa', '#72ccf9', '#5eb0f8', '#4a94f7', '#3478f6'];
                            return colorList[params.dataIndex % colorList.length];
                        }
                    },
                    label: {
                        show: true,
                        position: 'right',
                        formatter: '{c}'
                    }
                }
            ]
        };
        
        rankingChart.setOption(option);
        
        // 窗口大小变化时重绘图表
        window.addEventListener('resize', function() {
            rankingChart.resize();
        });
    }
    
    // 数据趋势分析
    function analyzeDataTrend(rankings, category) {
        const analysisContainer = document.getElementById('data-trend-analysis');
        if (!analysisContainer) return;
        
        const fieldMap = {
            'goals': '进球数',
            'assists': '助攻数',
            'chances': '创造机会数'
        };
        
        const field = fieldMap[category] || category;
        
        // 计算一些基本统计量
        const values = rankings.map(player => player[field]);
        const max = Math.max(...values);
        const min = Math.min(...values);
        const sum = values.reduce((a, b) => a + b, 0);
        const avg = sum / values.length;
        
        // 计算中位数
        const sortedValues = [...values].sort((a, b) => a - b);
        const median = values.length % 2 === 0 
            ? (sortedValues[values.length / 2 - 1] + sortedValues[values.length / 2]) / 2
            : sortedValues[Math.floor(values.length / 2)];
        
        // 生成分析文本
        let analysisHtml = `
            <h3>数据趋势分析</h3>
            <div class="stats-card">
                <div class="stat-item">
                    <div class="stat-value">${max}</div>
                    <div class="stat-label">最高值</div>
                </div>
                <div class="stat-item">
                    <div class="stat-value">${min}</div>
                    <div class="stat-label">最低值</div>
                </div>
                <div class="stat-item">
                    <div class="stat-value">${Math.round(avg)}</div>
                    <div class="stat-label">平均值</div>
                </div>
                <div class="stat-item">
                    <div class="stat-value">${median}</div>
                    <div class="stat-label">中位数</div>
                </div>
            </div>
            <div class="trend-insight">
                <p>数据分析洞察：</p>
                <ul>
        `;
        
        // 添加一些基于数据的洞察
        if (max > avg * 1.5) {
            analysisHtml += `<li>排名第一的球员 <strong>${rankings[0].球员姓名}</strong> 表现突出，${field}远高于平均水平。</li>`;
        }
        
        if (values[0] - values[1] > (max - min) * 0.3) {
            analysisHtml += `<li>排名第一和第二的球员之间存在明显差距，领先优势显著。</li>`;
        }
        
        analysisHtml += `
                    <li>排行榜前20名球员的${field}平均值为 ${Math.round(avg)}。</li>
                </ul>
            </div>
        `;
        
        analysisContainer.innerHTML = analysisHtml;
    }
}); 