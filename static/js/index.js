document.addEventListener('DOMContentLoaded', function() {
    // 获取首页数据
    fetch('/api/dashboard')
        .then(response => response.json())
        .then(data => {
            if (data.code === 0) {
                const dashboardData = data.data;
                
                // 更新统计卡片
                document.getElementById('total-players').textContent = dashboardData.total_players;
                document.getElementById('total-teams').textContent = dashboardData.total_teams;
                document.getElementById('total-goals').textContent = dashboardData.total_goals;
                document.getElementById('total-assists').textContent = dashboardData.total_assists;
                
                // 更新评分最高球员
                const topPlayers = dashboardData.top_players;
                const topPlayersContainer = document.getElementById('top-players');
                if (topPlayers && topPlayers.length > 0) {
                    const playerImageMap = {
                        '约克雷斯': 'static/images/1.jpg',
                        '奥利塞': 'static/images/2.jpg',
                        '基米希': 'static/images/3.jpg',
                        '萨拉赫': 'static/images/4.jpg',
                        '拉菲尼亚': 'static/images/5.jpg'
                    };

                    let topPlayersHTML = topPlayers.map((player, index) => {
                        const imageUrl = playerImageMap[player.球员姓名] || player.球员照片URL || 'static/images/recommendations-hero.jpg';
                        return `
                        <div class="player-box">
                            <img src="${imageUrl}" alt="${player.球员姓名}">
                            <div class="player-box-overlay"></div>
                            <div class="rank">#${index + 1}</div>
                            <div class="player-box-content">
                                <div class="name">${player.球员姓名}</div>
                                <div class="details">
                                    <p>球队: ${player.球队名称}</p>
                                    <p>位置: ${player.位置}</p>
                                    <p>评分: ${player.评分.toFixed(1)}</p>
                                </div>
                            </div>
                        </div>
                        `
                    }).join('');
                    topPlayersContainer.innerHTML = topPlayersHTML;
                } else {
                    topPlayersContainer.innerHTML = '<p>暂无球员数据</p>';
                }
                
                // 更新进球榜
                const topScorersHTML = dashboardData.top_scorers.map((player, index) => `
                    <div class="top-list-item">
                        <span class="top-list-rank">${index + 1}</span>
                        <span class="top-list-name">${player.球员姓名}</span>
                        <span class="top-list-team">${player.球队名称}</span>
                        <span class="top-list-value">${player.进球数}</span>
                    </div>
                `).join('');
                document.getElementById('top-scorers').innerHTML = topScorersHTML;
                
                // 更新助攻榜
                const topAssistersHTML = dashboardData.top_assisters.map((player, index) => `
                    <div class="top-list-item">
                        <span class="top-list-rank">${index + 1}</span>
                        <span class="top-list-name">${player.球员姓名}</span>
                        <span class="top-list-team">${player.球队名称}</span>
                        <span class="top-list-value">${player.助攻数}</span>
                    </div>
                `).join('');
                document.getElementById('top-assisters').innerHTML = topAssistersHTML;
                
                // 绘制位置分布图
                const positionData = dashboardData.position_distribution;
                if (positionData && positionData.length > 0) {
                    drawPositionChart(positionData);
                }
            }
        })
        .catch(error => console.error('获取首页数据失败:', error));
    
    // 绘制位置分布图
    function drawPositionChart(positionData) {
        const chart = echarts.init(document.getElementById('position-chart'));
        
        const option = {
            tooltip: {
                trigger: 'item',
                formatter: '{a} <br/>{b}: {c} ({d}%)'
            },
            legend: {
                orient: 'vertical',
                right: 10,
                top: 'center',
                data: positionData.map(item => item.位置)
            },
            series: [
                {
                    name: '球员位置',
                    type: 'pie',
                    radius: ['30%', '60%'],
                    center: ['40%', '50%'],
                    avoidLabelOverlap: true,
                    itemStyle: {
                        borderRadius: 10,
                        borderColor: '#fff',
                        borderWidth: 2
                    },
                    label: {
                        show: true,
                        position: 'outside',
                        formatter: '{b}: {c}人 ({d}%)',
                        fontSize: 14
                    },
                    emphasis: {
                        label: {
                            show: true,
                            fontSize: 16,
                            fontWeight: 'bold'
                        }
                    },
                    labelLine: {
                        show: true,
                        length: 15,
                        length2: 10
                    },
                    data: positionData.map(item => ({
                        name: item.位置,
                        value: item.count
                    }))
                }
            ],
            color: ['#2c5cbe', '#3478f6', '#4a94f7', '#5eb0f8', '#72ccf9', '#86e7fa']
        };
        
        chart.setOption(option);
        
        // 窗口大小变化时重绘图表
        window.addEventListener('resize', function() {
            chart.resize();
        });
    }
}); 