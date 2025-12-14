document.addEventListener('DOMContentLoaded', function() {
    // 初始化变量
    let teamsData = [];
    let charts = [];
    
    // 加载球队数据
    loadTeams();
    
    // 搜索球队
    document.getElementById('team-search').addEventListener('input', function() {
        filterTeams(this.value);
    });
    
    // 初始化滚动提示
    initScrollHints();
    
    // 加载球队数据
    function loadTeams() {
        // 显示加载状态
        document.getElementById('teams-container').innerHTML = `
            <div class="team-card">
                <div class="team-name">加载中...</div>
                <div class="loading-spinner"></div>
            </div>
        `;
        
        fetch('/api/teams')
            .then(response => response.json())
            .then(data => {
                if (data.code === 0 && data.data && data.data.length > 0) {
                    teamsData = data.data;
                    renderTeams(teamsData);
                    drawTeamsGoalsChart(teamsData);
                    drawBubbleChart(teamsData);
                } else {
                    // 显示无数据提示
                    document.getElementById('teams-container').innerHTML = `
                        <div class="team-card">
                            <div class="team-name">暂无球队数据</div>
                            <p>系统中还没有球队数据或加载失败</p>
                        </div>
                    `;
                    console.error('获取球队数据失败: 返回数据格式不正确', data);
                }
            })
            .catch(error => {
                console.error('获取球队数据失败:', error);
                // 显示错误提示
                document.getElementById('teams-container').innerHTML = `
                    <div class="team-card">
                        <div class="team-name">数据加载失败</div>
                        <p>请刷新页面或稍后再试</p>
                    </div>
                `;
            });
    }
    
    // 过滤球队
    function filterTeams(keyword) {
        if (!keyword) {
            renderTeams(teamsData);
            return;
        }
        
        const filteredTeams = teamsData.filter(team => 
            team.球队名称.toLowerCase().includes(keyword.toLowerCase())
        );
        
        renderTeams(filteredTeams);
    }
    
    // 渲染球队列表
    function renderTeams(teams) {
        const teamsContainer = document.getElementById('teams-container');

        if (teams.length === 0) {
            teamsContainer.innerHTML = '<div class="team-card"><div class="team-name">没有找到匹配的球队</div></div>';
            return;
        }

        // 按评分排序
        const sortedTeams = [...teams].sort((a, b) => b.平均评分 - a.平均评分);

        // 生成球队卡片HTML
        const teamCards = sortedTeams.map(team => `
            <div class="team-card" data-team-id="${team.球队ID}" onclick="showTeamDetails(${team.球队ID})">
                <div class="team-name">${team.球队名称}</div>
                <div class="team-stat">
                    <div class="team-stat-label">球员数量</div>
                    <div class="team-stat-value">${team.球员数量}</div>
                </div>
                <div class="team-stat">
                    <div class="team-stat-label">平均评分</div>
                    <div class="team-stat-value">${team.平均评分.toFixed(1)}</div>
                </div>
                <div class="team-stat">
                    <div class="team-stat-label">总进球数</div>
                    <div class="team-stat-value">${team.总进球数}</div>
                </div>
                <div class="team-stat">
                    <div class="team-stat-label">总助攻数</div>
                    <div class="team-stat-value">${team.总助攻数}</div>
                </div>
                <div class="team-stat-progress">
                    <div class="progress-label">球队实力 (${((team.平均评分/10)*100).toFixed(1)}%)</div>
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${(team.平均评分/10)*100}%"></div>
                    </div>
                </div>
            </div>
        `).join('');

        teamsContainer.innerHTML = teamCards;
    }
    
    // 绘制球队进球助攻对比图
    function drawTeamsGoalsChart(teams) {
        const chartContainer = document.getElementById('teams-goals-chart');
        const chart = echarts.init(chartContainer);
        charts.push(chart);
        
        // 按总进球数排序，取前10支球队
        const topTeams = [...teams]
            .sort((a, b) => b.总进球数 - a.总进球数)
            .slice(0, 10);
        
        const option = {
            title: {
                text: '球队进球与助攻对比',
                left: 'center'
            },
            tooltip: {
                trigger: 'axis',
                axisPointer: {
                    type: 'shadow'
                }
            },
            legend: {
                data: ['总进球数', '总助攻数'],
                top: 30
            },
            grid: {
                left: '3%',
                right: '4%',
                bottom: '3%',
                containLabel: true
            },
            xAxis: {
                type: 'category',
                data: topTeams.map(team => team.球队名称),
                axisLabel: {
                    interval: 0,
                    rotate: 45
                }
            },
            yAxis: {
                type: 'value',
                name: '数量'
            },
            series: [
                {
                    name: '总进球数',
                    type: 'bar',
                    data: topTeams.map(team => team.总进球数),
                    itemStyle: {
                        color: '#3478f6'
                    }
                },
                {
                    name: '总助攻数',
                    type: 'bar',
                    data: topTeams.map(team => team.总助攻数),
                    itemStyle: {
                        color: '#5eb0f8'
                    }
                }
            ]
        };
        
        chart.setOption(option);
        
        // 添加点击事件
        chart.on('click', function(params) {
            const teamId = topTeams[params.dataIndex].球队ID;
            showTeamDetails(teamId);
        });
    }
    
    // 绘制球队球员数与评分关系图(气泡图)
    function drawBubbleChart(teams) {
        const chartContainer = document.getElementById('teams-bubble-chart');
        const chart = echarts.init(chartContainer);
        charts.push(chart);
        
        // 数据预处理：添加分类信息
        const data = teams.map(team => {
            // 计算进球效率 = 总进球数/球员数量
            const goalEfficiency = team.球员数量 > 0 ? team.总进球数 / team.球员数量 : 0;
            // 确定球队规模分类
            let sizeCategory;
            if (team.球员数量 < 20) sizeCategory = '小型球队';
            else if (team.球员数量 < 30) sizeCategory = '中型球队';
            else sizeCategory = '大型球队';
            
            return {
                name: team.球队名称,
                value: [parseFloat(goalEfficiency.toFixed(2)), parseFloat(team.平均评分.toFixed(1)), team.球员数量],
                teamId: team.球队ID,
                totalGoals: team.总进球数,
                goalEfficiency: goalEfficiency.toFixed(2),
                sizeCategory: sizeCategory
            };
        });
        
        // 根据球队规模分类数据系列
        const categories = ['小型球队', '中型球队', '大型球队'];
        const series = categories.map(category => {
            return {
                name: category,
                type: 'scatter',
                data: data.filter(item => item.sizeCategory === category),
                symbolSize: function(data) {
                    return Math.sqrt(data[2]) * 4 + 5;
                },
                emphasis: {
                    focus: 'series',
                    label: {
                        show: true,
                        formatter: function(param) {
                            return param.data.name;
                        },
                        position: 'top'
                    }
                },
                itemStyle: {
                    opacity: 0.8
                }
            };
        });
        
        // 只保留至少有一个数据点的系列
        const validSeries = series.filter(serie => serie.data.length > 0);
        
        const option = {
            title: {
                text: '球队效率、评分与规模关系',
                left: 'center'
            },
            tooltip: {
                formatter: function(params) {
                    const item = params.data;
                    return `<div style="font-weight:bold">${item.name} (${item.sizeCategory})</div>
                            进球效率: ${item.value[0]} 球/球员<br>
                            平均评分: ${item.value[1]}<br>
                            球员数量: ${item.value[2]}<br>
                            总进球数: ${item.totalGoals}`;
                }
            },
            legend: {
                data: validSeries.map(serie => serie.name),
                left: 'right',
                top: 'top',
                orient: 'vertical'
            },
            grid: {
                left: '5%',
                right: '15%',
                top: '15%',
                bottom: '10%'
            },
            xAxis: {
                name: '进球效率 (球/球员)',
                nameLocation: 'middle',
                nameGap: 25,
                splitLine: {
                    lineStyle: {
                        type: 'dashed'
                    }
                }
            },
            yAxis: {
                name: '平均评分',
                nameLocation: 'middle',
                nameGap: 30,
                splitLine: {
                    lineStyle: {
                        type: 'dashed'
                    }
                },
                scale: true
            },
            dataZoom: [
                {
                    type: 'inside',
                    xAxisIndex: 0,
                    filterMode: 'filter'
                },
                {
                    type: 'inside',
                    yAxisIndex: 0,
                    filterMode: 'filter'
                }
            ],
            series: validSeries
        };
        
        chart.setOption(option);
        
        // 添加点击事件
        chart.on('click', function(params) {
            showTeamDetails(params.data.teamId);
        });
        
        // 添加工具栏按钮 - 重置视图
        const resetZoomButton = document.createElement('button');
        resetZoomButton.className = 'chart-control-btn';
        resetZoomButton.innerHTML = '重置视图';
        resetZoomButton.onclick = function() {
            chart.dispatchAction({
                type: 'dataZoom',
                start: 0,
                end: 100
            });
        };
        
        // 添加高效球队筛选按钮
        const filterEfficientButton = document.createElement('button');
        filterEfficientButton.className = 'chart-control-btn';
        filterEfficientButton.innerHTML = '查看高效球队';
        filterEfficientButton.onclick = function() {
            // 计算进球效率中位数
            const efficiencies = data.map(d => parseFloat(d.goalEfficiency)).sort((a, b) => a - b);
            const medianEfficiency = efficiencies[Math.floor(efficiencies.length / 2)];
            const highEfficiencyData = data.filter(d => parseFloat(d.goalEfficiency) > medianEfficiency);
            
            // 生成新的高效球队系列
            const highEffSeries = {
                name: '高效球队',
                type: 'scatter',
                data: highEfficiencyData,
                symbolSize: function(data) {
                    return Math.sqrt(data[2]) * 4 + 5;
                },
                emphasis: {
                    focus: 'series',
                    label: {
                        show: true,
                        formatter: function(param) {
                            return param.data.name;
                        },
                        position: 'top'
                    }
                },
                itemStyle: {
                    color: '#ff7b25'
                }
            };
            
            chart.setOption({
                legend: {
                    data: ['高效球队']
                },
                series: [highEffSeries]
            });
        };
        
        // 添加恢复所有球队按钮
        const resetFilterButton = document.createElement('button');
        resetFilterButton.className = 'chart-control-btn';
        resetFilterButton.innerHTML = '显示所有球队';
        resetFilterButton.style.display = 'none';
        resetFilterButton.onclick = function() {
            chart.setOption({
                legend: {
                    data: validSeries.map(serie => serie.name)
                },
                series: validSeries
            });
            resetFilterButton.style.display = 'none';
        };
        
        // 添加控制按钮到图表容器
        const controlsContainer = document.createElement('div');
        controlsContainer.className = 'chart-controls';
        controlsContainer.appendChild(resetZoomButton);
        controlsContainer.appendChild(filterEfficientButton);
        controlsContainer.appendChild(resetFilterButton);
        
        // 将控制按钮添加到图表容器父元素
        chartContainer.parentNode.appendChild(controlsContainer);
    }
    
    // 颜色渐变函数
    function colorGradient(ratio) {
        if (ratio >= 0.9) return '#ff5252';
        if (ratio >= 0.8) return '#ff7b25';
        if (ratio >= 0.7) return '#ffbf00';
        if (ratio >= 0.6) return '#30b700';
        return '#3478f6';
    }
    
    // 窗口大小变化时重绘所有图表
    window.addEventListener('resize', function() {
        charts.forEach(chart => chart.resize());
    });
});

// 添加滚动提示功能
function initScrollHints() {
    const containers = document.querySelectorAll('.chart-container');
    
    containers.forEach(container => {
        const hint = container.querySelector('.scroll-hint');
        if (!hint) return;
        
        // 检查是否需要滚动
        function checkScroll() {
            if (container.scrollWidth > container.clientWidth) {
                hint.style.display = 'block';
                
                // 3秒后淡出提示
                setTimeout(() => {
                    hint.style.opacity = '0';
                }, 3000);
            } else {
                hint.style.display = 'none';
            }
        }
        
        // 当用户滚动时隐藏提示
        container.addEventListener('scroll', function() {
            hint.style.opacity = '0';
        });
        
        // 窗口调整大小时重新检查
        window.addEventListener('resize', checkScroll);
        
        // 初始检查
        setTimeout(checkScroll, 1000); // 等待图表渲染完成
    });
}

// 显示球队详情
function showTeamDetails(teamId) {
    // 隐藏球队列表和总览图表
    document.getElementById('teams-overview').style.display = 'none';
    document.getElementById('teams-container').style.display = 'none';
    
    // 显示球队详情
    const teamDetails = document.getElementById('team-details');
    teamDetails.style.display = 'block';
    
    // 显示加载状态
    document.getElementById('detail-team-name').textContent = "加载中...";
    document.getElementById('team-players-list').innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 20px;">加载中...</td></tr>';
    
    // 清空之前的图表
    const charts = [];
    
    // 添加错误处理
    fetch(`/api/teams/${teamId}`)
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP error! Status: ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            if (data.code === 0) {
                const teamData = data.data;
                
                // 更新球队名称
                document.getElementById('detail-team-name').textContent = teamData.球队名称 || "未知球队";
                
                // 更新球队基本信息卡片
                document.getElementById('team-info-container').innerHTML = `
                    <div class="info-card">
                        <div class="info-item">
                            <div class="info-label">球员数量</div>
                            <div class="info-value">${teamData.球员数量 || 0}</div>
                        </div>
                        <div class="info-item">
                            <div class="info-label">平均年龄</div>
                            <div class="info-value">${parseFloat(teamData.平均年龄 || 0).toFixed(1)}</div>
                        </div>
                        <div class="info-item">
                            <div class="info-label">平均评分</div>
                            <div class="info-value highlight">${parseFloat(teamData.平均评分 || 0).toFixed(1)}</div>
                        </div>
                        <div class="info-item">
                            <div class="info-label">总进球数</div>
                            <div class="info-value">${teamData.总进球数 || 0}</div>
                        </div>
                        <div class="info-item">
                            <div class="info-label">总助攻数</div>
                            <div class="info-value">${teamData.总助攻数 || 0}</div>
                        </div>
                    </div>
                `;
                
                // 加载球队球员列表
                renderTeamPlayers(teamData.players);
                
                // 绘制位置分布图表
                drawPositionChart(teamData.positions);
                
                // 绘制球队雷达图
                drawTeamRadarChart(teamData);
                
                // 绘制年龄分布图
                drawAgeDistribution(teamData.age_distribution);
                
                // 绘制球员评分散点图
                drawPlayersRatingScatter(teamData.players);
            }
        })
        .catch(error => {
            console.error('获取球队详情失败:', error);
            document.getElementById('detail-team-name').textContent = "加载失败";
            document.getElementById('team-players-list').innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 20px;">数据加载失败，请刷新页面或稍后再试</td></tr>';
            
            // 显示空白图表容器
            document.querySelectorAll('.chart-container').forEach(container => {
                container.innerHTML = '<div class="chart-error">数据加载失败</div>';
            });
            
            // 显示友好的错误信息卡片
            document.getElementById('team-info-container').innerHTML = `
                <div class="info-card" style="text-align: center; color: #ff5252;">
                    <div style="width: 100%;">
                        <i class="fas fa-exclamation-circle" style="font-size: 24px; margin-bottom: 10px;"></i>
                        <div>球队数据加载失败</div>
                        <div style="font-size: 14px; color: #666; margin-top: 8px;">错误信息: ${error.message}</div>
                    </div>
                </div>
            `;
        });
    
    // 绘制位置分布图表
    function drawPositionChart(positions) {
        const chart = echarts.init(document.getElementById('team-position-chart'));
        charts.push(chart);
        
        if (!positions || positions.length === 0) {
            document.getElementById('team-position-chart').innerHTML = '<div class="chart-error">没有位置分布数据</div>';
            return;
        }
        
        // 准备数据
        const posData = positions.map((item, index) => ({
            value: item.value,
            name: item.name
        }));
        
        // 定义位置对应的颜色
        const positionColors = [
            '#5470c6', '#91cc75', '#fac858', '#ee6666', 
            '#73c0de', '#3ba272', '#fc8452', '#9a60b4',
            '#ea7ccc', '#4ec2c4', '#e8c157', '#c15d5b'
        ];
        
        const option = {
            tooltip: {
                trigger: 'item',
                formatter: '{a} <br/>{b}: {c}人 ({d}%)'
            },
            legend: {
                orient: 'horizontal',
                top: 30,
                left: 'center',
                type: 'scroll',
                textStyle: {
                    fontSize: 12
                },
                pageIconSize: 12
            },
            color: positionColors,
            series: [
                {
                    name: '位置分布',
                    type: 'pie',
                    radius: '60%',
                    center: ['50%', '60%'],
                    data: posData,
                    emphasis: {
                        itemStyle: {
                            shadowBlur: 10,
                            shadowOffsetX: 0,
                            shadowColor: 'rgba(0, 0, 0, 0.5)'
                        }
                    },
                    label: {
                        formatter: '{b}: {c}人 ({d}%)'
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
    
    // 绘制球队雷达图
    function drawTeamRadarChart(teamData) {
        const chart = echarts.init(document.getElementById('team-radar-chart'));
        charts.push(chart);
        
        // 确保数值类型
        const radarData = [
            parseFloat(teamData.总进球数 || 0),
            parseFloat(teamData.总助攻数 || 0),
            parseFloat(teamData.平均传球成功率 || 0),
            parseFloat(teamData.平均评分 || 0),
            parseFloat(teamData.总创造机会数 || 0)
        ];
        
        const option = {
            tooltip: {},
            radar: {
                indicator: [
                    { name: '进球', max: 100 },
                    { name: '助攻', max: 100 },
                    { name: '传球成功率', max: 100 },
                    { name: '评分', max: 10 },
                    { name: '创造机会', max: 200 }
                ],
                radius: '65%',
                splitNumber: 5
            },
            series: [{
                name: '球队能力指标',
                type: 'radar',
                data: [
                    {
                        value: radarData,
                        name: teamData.球队名称,
                        areaStyle: {
                            opacity: 0.3
                        },
                        lineStyle: {
                            width: 2
                        }
                    }
                ]
            }]
        };
        
        chart.setOption(option);
        
        // 窗口大小变化时重绘图表
        window.addEventListener('resize', function() {
            chart.resize();
        });
    }
    
    // 绘制年龄分布图
    function drawAgeDistribution(ageData) {
        const chart = echarts.init(document.getElementById('team-age-chart'));
        charts.push(chart);
        
        const option = {
            tooltip: {
                trigger: 'item',
                formatter: '{a} <br/>{b}: {c}人'
            },
            legend: {
                orient: 'horizontal',
                top: 30,
                left: 'center',
                type: 'scroll',
                textStyle: {
                    fontSize: 12
                }
            },
            color: ['#91cc75', '#fac858', '#ee6666', '#73c0de', '#5470c6'],
            series: [
                {
                    name: '年龄分布',
                    type: 'pie',
                    radius: '60%',
                    center: ['50%', '60%'],
                    data: ageData.map(item => ({
                        name: item.age_group,
                        value: item.count
                    })),
                    emphasis: {
                        itemStyle: {
                            shadowBlur: 10,
                            shadowOffsetX: 0,
                            shadowColor: 'rgba(0, 0, 0, 0.5)'
                        }
                    },
                    label: {
                        formatter: '{b}: {c}人 ({d}%)'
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
    
    // 绘制球员评分散点图
    function drawPlayersRatingScatter(players) {
        const chart = echarts.init(document.getElementById('players-rating-scatter'));
        charts.push(chart);
        
        // 检查是否有球员数据
        if (!players || players.length === 0) {
            document.getElementById('players-rating-scatter').innerHTML = '<div class="chart-error">没有足够的球员数据显示图表</div>';
            return;
        }
        
        // 添加日志以便调试
        console.log('球员数据:', players.slice(0, 2));
        
        // 过滤有效的球员数据（必须有评分和出场次数）
        const validPlayers = players.filter(player => 
            player && player.评分 !== undefined && 
            player.出场次数 !== undefined);
        
        if (validPlayers.length < 3) {
            document.getElementById('players-rating-scatter').innerHTML = '<div class="chart-error">有效球员数据不足，无法生成图表</div>';
            return;
        }
        
        // 按位置分组
        const positions = {};
        validPlayers.forEach(player => {
            // 确保位置字段存在
            const position = player.位置 || '未知';
            if (!positions[position]) {
                positions[position] = [];
            }
            
            // 确保所有数据字段都有默认值
            const appearances = parseInt(player.出场次数 || 0);
            const rating = parseFloat(player.评分 || 0);
            const goalsAssists = parseInt(player.进球数 || 0) + parseInt(player.助攻数 || 0);
            
            positions[position].push({
                name: player.球员姓名 || '未知球员',
                value: [appearances, rating, goalsAssists],
                playerId: player.球员ID
            });
        });
        
        // 检查是否有足够的分组数据
        if (Object.keys(positions).length === 0) {
            document.getElementById('players-rating-scatter').innerHTML = '<div class="chart-error">无法按位置分组数据</div>';
            return;
        }
        
        // 生成系列数据
        const series = Object.keys(positions).map(pos => ({
            name: pos,
            type: 'scatter',
            symbolSize: function(data) {
                // 确保气泡大小合理
                const size = Math.sqrt(data[2]) * 3 + 5;
                return Math.min(size, 30); // 限制最大大小
            },
            emphasis: {
                focus: 'series',
                label: {
                    show: true,
                    formatter: function(param) {
                        return param.data.name;
                    },
                    position: 'top'
                }
            },
            data: positions[pos]
        }));
        
        // 只保留有数据的系列
        const validSeries = series.filter(s => s.data && s.data.length > 0);
        
        if (validSeries.length === 0) {
            document.getElementById('players-rating-scatter').innerHTML = '<div class="chart-error">分析后没有足够的数据生成图表</div>';
            return;
        }
        
        const option = {
            tooltip: {
                trigger: 'item',
                formatter: function(params) {
                    return `<div style="font-weight:bold">${params.data.name} (${params.seriesName})</div>
                            出场次数: ${params.data.value[0]}<br>
                            评分: ${params.data.value[1].toFixed(1)}<br>
                            进球+助攻: ${params.data.value[2]}`;
                }
            },
            legend: {
                data: validSeries.map(item => item.name),
                orient: 'horizontal',
                top: 30,
                left: 'center',
                type: 'scroll',
                textStyle: {
                    fontSize: 12
                },
                pageIconSize: 12,
                pageTextStyle: {
                    fontSize: 12
                }
            },
            grid: {
                left: '5%',
                right: '5%',
                top: '70px',
                bottom: '10%'
            },
            xAxis: {
                name: '出场次数',
                nameLocation: 'middle',
                nameGap: 25,
                splitLine: {
                    lineStyle: {
                        type: 'dashed'
                    }
                }
            },
            yAxis: {
                name: '评分',
                nameLocation: 'middle',
                nameGap: 30,
                splitLine: {
                    lineStyle: {
                        type: 'dashed'
                    }
                },
                scale: true
            },
            series: validSeries
        };
        
        chart.setOption(option);
        
        // 窗口大小变化时重绘图表
        window.addEventListener('resize', function() {
            chart.resize();
        });
    }
    
    // 获取位置对应的颜色
    function getPositionColor(position, index) {
        const posColors = {
            'GK': '#91cc75',
            'DF': '#5470c6',
            'MF': '#fac858',
            'FW': '#ee6666',
            'AM': '#fc8452',
            'CB': '#9a60b4',
            'LB': '#73c0de',
            'RB': '#3ba272'
        };
        
        // 如果有直接匹配的位置颜色就使用，否则使用默认颜色列表
        return posColors[position] || ['#5470c6', '#91cc75', '#fac858', '#ee6666', '#73c0de', '#3ba272', '#fc8452', '#9a60b4'][index % 8];
    }
    
    // 渲染球队球员列表
    function renderTeamPlayers(players) {
        const playersTable = document.getElementById('team-players-list');
        
        if (!players || players.length === 0) {
            playersTable.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 20px;">没有找到球员数据</td></tr>';
            return;
        }
        
        // 添加调试日志
        console.log('球员列表数据:', players.slice(0, 2));
        
        try {
            // 按评分排序，确保评分是数字类型
            const sortedPlayers = [...players].sort((a, b) => {
                const ratingA = parseFloat(a.评分 || 0);
                const ratingB = parseFloat(b.评分 || 0);
                return ratingB - ratingA;
            });
            
            // 生成球员列表HTML
            const playerRows = sortedPlayers.map((player, index) => {
                // 设置默认值避免undefined，确保所有值都是安全的字符串或数字
                const name = player.球员姓名 || '未知';
                const position = player.位置 || '-';
                const age = player.年龄 ? String(player.年龄) : '-';
                const appearances = player.出场次数 ? parseInt(player.出场次数) : 0;
                const goals = player.进球数 ? parseInt(player.进球数) : 0;
                const assists = player.助攻数 ? parseInt(player.助攻数) : 0;
                const photoUrl = player.球员照片URL || '';
                
                // 确保评分是有效数字
                let rating = '-';
                if (player.评分) {
                    const ratingNum = parseFloat(player.评分);
                    if (!isNaN(ratingNum)) {
                        rating = ratingNum.toFixed(1);
                    }
                }
                
                // 创建球员头像 - 使用照片URL或fallback到首字母
                let avatarContent;
                if (photoUrl && photoUrl.trim() !== '') {
                    // 使用实际照片
                    avatarContent = `<img src="${photoUrl}" alt="${name}" onerror="this.onerror=null; this.innerHTML='${name[0] || '⚽'}'; this.style.backgroundColor='${getPositionColor(position, 0)}';" class="player-photo">`;
                } else {
                    // 使用首字母
                    const firstLetter = name && name.length > 0 ? name[0] : '⚽';
                    avatarContent = firstLetter;
                }
                
                return `
                    <tr class="${index < 3 ? 'player-row-highlight' : ''}">
                        <td>
                            <div class="player-name">
                                <div class="player-avatar" style="background-color: ${!photoUrl || photoUrl.trim() === '' ? getPositionColor(position, 0) : 'transparent'}">
                                    ${avatarContent}
                                </div>
                                <div class="player-name-text">${name}</div>
                            </div>
                        </td>
                        <td>${position}</td>
                        <td>${age}</td>
                        <td>${appearances}</td>
                        <td>${goals}</td>
                        <td>${assists}</td>
                        <td><div class="rating-badge">${rating}</div></td>
                    </tr>
                `;
            }).join('');
            
            playersTable.innerHTML = playerRows;
        } catch (error) {
            console.error('渲染球员列表错误:', error);
            playersTable.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 20px;">球员数据加载错误: ' + error.message + '</td></tr>';
        }
    }
}

// 隐藏球队详情
function hideTeamDetails() {
    // 显示球队列表和总览图表
    document.getElementById('teams-overview').style.display = 'block';
    document.getElementById('teams-container').style.display = 'grid';
    
    // 隐藏球队详情
    document.getElementById('team-details').style.display = 'none';
} 