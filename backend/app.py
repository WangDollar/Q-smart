from flask import Flask, jsonify, request, render_template
from flask_cors import CORS
from ai_backend import FootballAI
import math
import random
from db import get_db, close_db
import pymysql
from datetime import datetime, date, timedelta
import os
from openai import OpenAI
from recommendations import PlayerRecommender

app = Flask(__name__,
            static_folder='../static',
            template_folder='../templates')
CORS(app)

# 初始化AI助手
football_ai = FootballAI()

# 辅助函数：转换不可序列化的数据类型
def convert_to_serializable(obj):
    """转换数据库查询结果中的不可序列化类型"""
    if isinstance(obj, (datetime, date)):
        return obj.isoformat()
    elif isinstance(obj, timedelta):
        # 将 timedelta 转换为字符串格式 "HH:MM:SS"
        total_seconds = int(obj.total_seconds())
        hours = total_seconds // 3600
        minutes = (total_seconds % 3600) // 60
        seconds = total_seconds % 60
        return f"{hours:02d}:{minutes:02d}:{seconds:02d}"
    elif isinstance(obj, dict):
        return {key: convert_to_serializable(value) for key, value in obj.items()}
    elif isinstance(obj, list):
        return [convert_to_serializable(item) for item in obj]
    else:
        return obj

# 在应用关闭时关闭数据库连接
@app.teardown_appcontext
def teardown_db(exception):
    close_db(exception)


# 首页路由
@app.route('/')
def index():
    return render_template('index.html')


# 球员详情页面
@app.route('/players')
def players():
    return render_template('players.html')


# 球队分析页面
@app.route('/teams')
def teams():
    return render_template('teams.html')


# 数据排行页面
@app.route('/rankings')
def rankings():
    return render_template('rankings.html')


# 位置分析页面
@app.route('/positions')
def positions():
    return render_template('positions.html')


# 球员对比页面
@app.route('/compare')
def compare():
    return render_template('compare.html')

# AI足智页面
@app.route('/ai_analysis')
def ai_analysis():
    return render_template('ai_analysis.html')


# 足球最佳阵容推荐页面
@app.route('/best_xi')
def best_xi():
    return render_template('best_xi.html')


# 组队分析页面
@app.route('/team_analysis')
def team_analysis():
    return render_template('team_analysis.html')


# 智能推荐页面
@app.route('/recommendations')
def recommendations():
    return render_template('recommendations.html')


# Kimi AI Client
kimi_client = OpenAI(
    api_key=os.environ.get("MOONSHOT_API_KEY", "sk-IibbzQUkZj1kuhaRVL9iESFkrvMn64pNzOLyfjCi6U4x2dQL"),
    base_url="https://api.moonshot.cn/v1",
)

@app.route('/api/analyze_team', methods=['POST'])
def analyze_team():
    try:
        data = request.get_json()
        player_ids = data.get('player_ids', [])
        formation = data.get('formation', '4-4-2')

        if not player_ids or len(player_ids) != 11:
            return jsonify({"success": False, "error": "请选择11名球员"}), 400

        db = get_db()
        if not db:
            return jsonify({"success": False, "error": "数据库连接失败"}), 500
        
        cursor = db.cursor(pymysql.cursors.DictCursor)
        
        # 将ID列表转换为可用于SQL查询的元组
        ids_tuple = tuple(player_ids)
        
        # 构建查询
        query = f"SELECT * FROM football_players WHERE `球员ID` IN ({','.join(['%s']*len(ids_tuple))})"
        cursor.execute(query, ids_tuple)
        players = cursor.fetchall()

        if len(players) != 11:
             return jsonify({"success": False, "error": "未能查询到所有球员信息"}), 404

        # 构建提示
        prompt_details = f"分析一个{formation}阵型的足球队，评估其战术风格、优势和潜在弱点。以下是球员名单和关键数据：\n\n"
        for player in players:
            player_info = f"- **{player['球员姓名']}** (位置: {player['位置']}, 球队: {player['球队名称']}):\n"
            player_info += f"  - 评分: {player.get('评分', 'N/A')}, 进球: {player.get('进球数', 'N/A')}, 助攻: {player.get('助攻数', 'N/A')}\n"
            player_info += f"  - 传球成功率: {player.get('传球成功率', 'N/A')}%, 创造机会: {player.get('创造机会数', 'N/A')}\n\n"
            prompt_details += player_info
        
        prompt_details += "请基于以上数据，提供一份专业的分析报告，包括：\n1. 球队整体战术打法（例如：控球、防守反击、高位压迫等）。\n2. 进攻和防守两端的优势。\n3. 可能存在的弱点或需要改进的地方。\n4. 关键球员及其在战术中的作用。"

        completion = kimi_client.chat.completions.create(
            model="moonshot-v1-8k",
            messages=[
                {"role": "system", "content": "你是 Kimi，一个专业的足球战术分析师。你会根据用户提供的球员数据和阵型，给出一份全面、专业、客观的战术分析报告。"},
                {"role": "user", "content": prompt_details}
            ],
            temperature=0.3,
        )

        analysis_content = completion.choices[0].message.content

        return jsonify({"success": True, "analysis": analysis_content})

    except Exception as e:
        import traceback
        print(f"Error in analyze_team: {e}")
        print(traceback.format_exc())
        return jsonify({"success": False, "error": str(e)}), 500


# AI问答路由
@app.route('/api/ai/chat', methods=['POST'])
def ai_chat():
    try:
        data = request.get_json()
        user_message = data.get('message', '')

        if not user_message:
            return jsonify({"success": False, "error": "缺少消息参数"}), 400

        # 获取数据库连接
        db_conn = get_db()
        if not db_conn:
            return jsonify({"success": False, "error": "数据库连接失败"}), 500

        # 获取AI响应
        ai_response = football_ai.get_ai_response(user_message, db_conn)

        return jsonify(ai_response)

    except Exception as e:
        print(f"AI聊天处理错误: {e}")
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/ai/example-prompts', methods=['GET'])
def get_example_prompts():
    try:
        db_conn = get_db()
        if not db_conn:
            return jsonify({"success": False, "error": "数据库连接失败"}), 500
        
        prompts = football_ai.get_example_prompts(db_conn)
        return jsonify({"success": True, "prompts": prompts})
    except Exception as e:
        print(f"获取示例问题错误: {e}")
        return jsonify({"success": False, "error": str(e)}), 500

# 获取推荐数据的API
@app.route('/api/recommendations/similar', methods=['GET'])
def get_similar_players():
    player_id = request.args.get('player_id', type=int)
    if not player_id:
        return jsonify({"success": False, "error": "必须提供球员ID"}), 400

    try:
        db = get_db()
        if not db:
            return jsonify({"success": False, "error": "数据库连接失败"}), 500
        
        recommender = PlayerRecommender(db)
        result, error = recommender.find_similar_players(player_id)

        if error:
            return jsonify({"success": False, "error": error}), 404

        return jsonify({
            "success": True,
            "data": convert_to_serializable(result)
        })

    except Exception as e:
        import traceback
        print(f"Error in get_similar_players: {e}")
        print(traceback.format_exc())
        return jsonify({"success": False, "error": "获取相似球员时发生错误"}), 500

@app.route('/api/recommendations/wonderkids', methods=['GET'])
def get_wonderkids():
    try:
        db = get_db()
        if not db:
            return jsonify({"success": False, "error": "数据库连接失败"}), 500
        recommender = PlayerRecommender(db)
        players = recommender.get_wonderkids()
        return jsonify({"success": True, "data": convert_to_serializable(players)})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/recommendations/veterans', methods=['GET'])
def get_veteran_gems():
    try:
        db = get_db()
        if not db:
            return jsonify({"success": False, "error": "数据库连接失败"}), 500
        recommender = PlayerRecommender(db)
        players = recommender.get_veteran_gems()
        return jsonify({"success": True, "data": convert_to_serializable(players)})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

# 获取球员数据的API
@app.route('/api/players', methods=['GET'])
def get_players():
    try:
        db = get_db()
        if not db:
            return jsonify({"error": "数据库连接失败"}), 500
        
        cursor = db.cursor(pymysql.cursors.DictCursor)

        # 获取查询参数
        page = request.args.get('page', default=1, type=int)
        limit = request.args.get('limit', default=1000, type=int)
        search = request.args.get('search', default='', type=str)
        team_id = request.args.get('team_id', default=None, type=int)
        position = request.args.get('position', default=None, type=str)
        sort_by_cn = request.args.get('sort_by', default='评分', type=str)
        sort_order = request.args.get('sort_order', default='desc', type=str)

        # 中文参数到数据库字段的映射
        field_mapping = {
            '评分': '评分',
            '球员姓名': '球员姓名',
            '球队ID': '球队ID',
            '位置': '位置',
            '进球数': '进球数',
            '助攻数': '助攻数',
            '出场次数': '出场次数',
            '传球成功率': '传球成功率',
            '创造机会数': '创造机会数'
        }
        sort_by = field_mapping.get(sort_by_cn, '评分')

        # 位置分类
        position_category_mapping = {
            '前锋': ['前锋', '左边锋', '右边锋', '影子前锋', '中锋'],
            '中场': ['中场', '左中场', '右中场', '后腰', '前腰'],
            '后卫': ['后卫', '左后卫', '右后卫', '中后卫'],
            '门将': ['门将']
        }

        # 构建查询
        base_query = "FROM football_players"
        where_clauses = []
        params = []

        if search:
            where_clauses.append("`球员姓名` LIKE %s")
            params.append(f"%{search}%")

        if team_id is not None:
            where_clauses.append("`球队ID` = %s")
            params.append(team_id)

        if position:
            if position in position_category_mapping:
                positions = position_category_mapping[position]
                placeholders = ', '.join(['%s'] * len(positions))
                where_clauses.append(f"`位置` IN ({placeholders})")
                params.extend(positions)
            else:
                where_clauses.append("`位置` = %s")
                params.append(position)

        if where_clauses:
            base_query += " WHERE " + " AND ".join(where_clauses)
        
        # 获取总记录数
        count_query = "SELECT COUNT(*) as total " + base_query
        cursor.execute(count_query, tuple(params))
        total = cursor.fetchone()['total']

        # 获取数据列表
        query = "SELECT * " + base_query
        query += f" ORDER BY `{sort_by}` {'DESC' if sort_order == 'desc' else 'ASC'}"
        
        offset = (page - 1) * limit
        query += f" LIMIT %s OFFSET %s"
        params.extend([limit, offset])

        cursor.execute(query, tuple(params))
        players = cursor.fetchall()

        return jsonify({
            "code": 0,
            "message": "success",
            "data": convert_to_serializable(players),
            "total": total,
            "page": page,
            "limit": limit,
            "pages": (total + limit - 1) // limit
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# 获取球队数据的API
@app.route('/api/teams', methods=['GET'])
def get_teams():
    try:
        db = get_db()
        if not db:
            return jsonify({"error": "数据库连接失败"}), 500
        
        cursor = db.cursor(pymysql.cursors.DictCursor)

        query = """
            SELECT
                `球队ID`,
                `球队名称`,
                `球队链接`,
                COUNT(*) AS player_count,
                AVG(`评分`) AS avg_rating,
                SUM(`进球数`) AS total_goals,
                SUM(`助攻数`) AS total_assists
            FROM
                football_players
            GROUP BY
                `球队ID`, `球队名称`, `球队链接`
            ORDER BY
                avg_rating DESC;
        """
        cursor.execute(query)
        teams = cursor.fetchall()

        # 为了与前端期望的数据结构保持一致，可能需要重命名字段
        formatted_teams = []
        for team in teams:
            formatted_teams.append({
                "球队ID": team['球队ID'],
                "球队名称": team['球队名称'],
                "球队链接": team['球队链接'],
                "球员数量": team['player_count'],
                "平均评分": team['avg_rating'],
                "总进球数": team['total_goals'],
                "总助攻数": team['total_assists']
            })

        return jsonify({
            "code": 0,
            "message": "success",
            "data": convert_to_serializable(formatted_teams)
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# 获取指定位置详细数据的API
@app.route('/api/positions', methods=['GET'])
def get_positions():
    try:
        db = get_db()
        if not db:
            return jsonify({"error": "数据库连接失败"}), 500
        
        cursor = db.cursor(pymysql.cursors.DictCursor)
        position = request.args.get('position')

        # 如果没有指定位置，返回所有位置的基本统计
        if not position:
            query = """
                SELECT
                    `位置`,
                    COUNT(*) AS '球员数量',
                    ROUND(AVG(`年龄`), 1) AS '平均年龄',
                    ROUND(AVG(`评分`), 1) AS '平均评分',
                    ROUND(AVG(`进球数`), 1) AS '平均进球',
                    ROUND(AVG(`助攻数`), 1) AS '平均助攻',
                    ROUND(AVG(`传球成功率`), 1) AS '平均传球成功率'
                FROM football_players
                GROUP BY `位置`
                ORDER BY `平均评分` DESC;
            """
            cursor.execute(query)
            positions = cursor.fetchall()

            return jsonify({
                "code": 0,
                "message": "success",
                "data": convert_to_serializable(positions)
            })

        # 情况2：返回指定位置的详细数据

        # 1. 获取该位置的统计信息
        stats_query = """
            SELECT
                COUNT(*) as player_count,
                ROUND(AVG(`年龄`), 1) as avg_age,
                ROUND(AVG(`评分`), 1) as avg_rating,
                ROUND(AVG(`进球数`), 1) as avg_goals,
                ROUND(AVG(`助攻数`), 1) as avg_assists,
                ROUND(AVG(`传球成功率`), 1) as avg_pass_rate,
                ROUND(AVG(`出场次数`), 1) as avg_appearances
            FROM football_players
            WHERE `位置` = %s;
        """
        cursor.execute(stats_query, (position,))
        stats = cursor.fetchone()

        # 2. 获取该位置的最佳球员（按评分排序）
        best_players_query = """
            SELECT * FROM football_players
            WHERE `位置` = %s
            ORDER BY `评分` DESC
            LIMIT 5;
        """
        cursor.execute(best_players_query, (position,))
        best_players = cursor.fetchall()

        # 3. 获取各位置之间的比较数据
        comparison_query = """
            SELECT
                `位置`,
                ROUND(AVG(`进球数`), 1) as avg_goals,
                ROUND(AVG(`助攻数`), 1) as avg_assists,
                ROUND(AVG(`传球成功率`), 1) as avg_pass_rate,
                ROUND(AVG(`评分`), 1) as avg_rating
            FROM football_players
            GROUP BY `位置`;
        """
        cursor.execute(comparison_query)
        comparison_data = cursor.fetchall()
        
        comparison = {item['位置']: item for item in comparison_data}

        # 4. 获取该位置球员的年龄分布
        age_dist_query = """
            SELECT
                CASE
                    WHEN `年龄` < 20 THEN '20岁以下'
                    WHEN `年龄` BETWEEN 20 AND 23 THEN '20-23岁'
                    WHEN `年龄` BETWEEN 24 AND 27 THEN '24-27岁'
                    WHEN `年龄` BETWEEN 28 AND 31 THEN '28-31岁'
                    WHEN `年龄` >= 32 THEN '32岁以上'
                    ELSE 'unknown'
                END AS age_group,
                COUNT(*) as count
            FROM football_players
            WHERE `位置` = %s AND `年龄` IS NOT NULL
            GROUP BY age_group
            ORDER BY age_group;
        """
        cursor.execute(age_dist_query, (position,))
        age_distribution = cursor.fetchall()

        # 构建返回数据
        result = {
            "stats": stats,
            "best_players": best_players,
            "comparison": comparison,
            "age_distribution": age_distribution
        }

        return jsonify({
            "code": 0,
            "message": "success",
            "data": convert_to_serializable(result)
        })
    except Exception as e:
        import traceback
        print(f"获取位置数据错误: {str(e)}")
        print(traceback.format_exc())
        return jsonify({"error": str(e)}), 500


# 获取排行榜数据的API
@app.route('/api/rankings', methods=['GET'])
def get_rankings():
    try:
        db = get_db()
        if not db:
            return jsonify({"error": "数据库连接失败"}), 500
        
        cursor = db.cursor(pymysql.cursors.DictCursor)
        category = request.args.get('category', default='goals', type=str)
        limit = request.args.get('limit', default=20, type=int)

        # 映射分类到数据库字段
        category_mapping = {
            'goals': '进球数',
            'assists': '助攻数',
            'ratings': '评分',
            'appearances': '出场次数',
            'pass': '传球成功率',
            'chances': '创造机会数'
        }

        if category not in category_mapping:
            return jsonify({"error": "无效的排行分类"}), 400

        field = category_mapping[category]

        query = f"""
            SELECT `球员ID`, `球员姓名`, `球队名称`, `位置`, `{field}`
            FROM football_players
            ORDER BY `{field}` DESC
            LIMIT %s;
        """
        
        cursor.execute(query, (limit,))
        rankings = cursor.fetchall()

        return jsonify({
            "code": 0,
            "message": "success",
            "data": convert_to_serializable(rankings),
            "category": category
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# 获取首页统计数据的API
@app.route('/api/dashboard', methods=['GET'])
def get_dashboard():
    try:
        db = get_db()
        if not db:
            return jsonify({"error": "数据库连接失败"}), 500
        
        cursor = db.cursor(pymysql.cursors.DictCursor)

        # 总球员数
        cursor.execute("SELECT COUNT(*) as total FROM football_players")
        total_players = cursor.fetchone()['total']

        # 总球队数
        cursor.execute("SELECT COUNT(DISTINCT `球队ID`) as total FROM football_players")
        total_teams = cursor.fetchone()['total']

        # 总进球数
        cursor.execute("SELECT SUM(`进球数`) as total FROM football_players")
        total_goals = cursor.fetchone()['total']

        # 总助攻数
        cursor.execute("SELECT SUM(`助攻数`) as total FROM football_players")
        total_assists = cursor.fetchone()['total']

        # 评分最高的球员
        top_player_names = ['约克雷斯', '奥利塞', '基米希', '萨拉赫', '拉菲尼亚']
        placeholders = ','.join(['%s'] * len(top_player_names))
        query = f"""
            SELECT `球员ID`, `球员姓名`, `球队名称`, `位置`, `评分`, `球员照片URL` 
            FROM football_players 
            WHERE `球员姓名` IN ({placeholders})
            ORDER BY FIELD(`球员姓名`, {placeholders})
        """
        params = top_player_names * 2
        cursor.execute(query, params)
        top_players = cursor.fetchall()

        # 进球榜前5
        cursor.execute("SELECT `球员ID`, `球员姓名`, `球队名称`, `进球数` FROM football_players ORDER BY `进球数` DESC LIMIT 5")
        top_scorers = cursor.fetchall()

        # 助攻榜前5
        cursor.execute("SELECT `球员ID`, `球员姓名`, `球队名称`, `助攻数` FROM football_players ORDER BY `助攻数` DESC LIMIT 5")
        top_assisters = cursor.fetchall()

        # 位置分布
        cursor.execute("""
            SELECT `位置`, COUNT(*) as count 
            FROM football_players 
            GROUP BY `位置` 
            ORDER BY count DESC
        """)
        position_distribution = cursor.fetchall()

        return jsonify({
            "code": 0,
            "message": "success",
            "data": convert_to_serializable({
                "total_players": total_players,
                "total_teams": total_teams,
                "total_goals": total_goals,
                "total_assists": total_assists,
                "top_players": top_players,
                "top_scorers": top_scorers,
                "top_assisters": top_assisters,
                "position_distribution": position_distribution
            })
        })
    except Exception as e:
        import traceback
        print(f"Error in get_dashboard: {e}")
        print(traceback.format_exc())
        return jsonify({"error": str(e)}), 500


# 获取单个球队详情的API
@app.route('/api/teams/<int:team_id>', methods=['GET'])
def get_team_detail(team_id):
    try:
        db = get_db()
        if not db:
            return jsonify({"error": "数据库连接失败"}), 500
        
        cursor = db.cursor(pymysql.cursors.DictCursor)

        # 获取球队基本信息
        team_query = """
            SELECT
                `球队ID`,
                `球队名称`,
                `球队链接`,
                COUNT(*) AS '球员数量',
                ROUND(AVG(`评分`), 1) AS '平均评分',
                ROUND(AVG(`年龄`), 1) AS '平均年龄',
                SUM(`进球数`) AS '总进球数',
                SUM(`助攻数`) AS '总助攻数',
                ROUND(AVG(`传球成功率`), 1) AS '平均传球成功率',
                SUM(`创造机会数`) AS '总创造机会数'
            FROM football_players
            WHERE `球队ID` = %s
            GROUP BY `球队ID`, `球队名称`, `球队链接`;
        """
        cursor.execute(team_query, (team_id,))
        team_data = cursor.fetchone()

        if not team_data:
            return jsonify({
                "code": 0, "message": "no data", "data": {"球队ID": team_id, "球队名称": "未知球队"}
            })

        # 获取球队中的球员列表
        players_query = "SELECT * FROM football_players WHERE `球队ID` = %s"
        cursor.execute(players_query, (team_id,))
        players = cursor.fetchall()

        # 获取位置分布
        positions_query = """
            SELECT `位置` as name, COUNT(*) as value
            FROM football_players
            WHERE `球队ID` = %s
            GROUP BY `位置`;
        """
        cursor.execute(positions_query, (team_id,))
        positions = cursor.fetchall()

        # 获取表现最好的球员
        top_performers_query = """
            SELECT `球员姓名`, `进球数`, `助攻数`, `评分`, `出场次数`
            FROM football_players
            WHERE `球队ID` = %s
            ORDER BY `评分` DESC
            LIMIT 5;
        """
        cursor.execute(top_performers_query, (team_id,))
        top_performers = cursor.fetchall()

        # 获取球员年龄分布
        age_dist_query = """
            SELECT
                CASE
                    WHEN `年龄` < 20 THEN '20岁以下'
                    WHEN `年龄` BETWEEN 20 AND 23 THEN '20-23岁'
                    WHEN `年龄` BETWEEN 24 AND 27 THEN '24-27岁'
                    WHEN `年龄` BETWEEN 28 AND 31 THEN '28-31岁'
                    WHEN `年龄` >= 32 THEN '32岁以上'
                    ELSE 'unknown'
                END AS age_group,
                COUNT(*) as count
            FROM football_players
            WHERE `球队ID` = %s AND `年龄` IS NOT NULL
            GROUP BY age_group
            ORDER BY age_group;
        """
        cursor.execute(age_dist_query, (team_id,))
        age_distribution = cursor.fetchall()

        # 组合所有数据
        result = {**team_data, 
                  "players": players, 
                  "positions": positions, 
                  "top_performers": top_performers, 
                  "age_distribution": age_distribution}

        return jsonify({
            "code": 0,
            "message": "success",
            "data": convert_to_serializable(result)
        })
    except Exception as e:
        import traceback
        print(f"获取球队详情错误: {str(e)}")
        print(traceback.format_exc())
        return jsonify({"code": -1, "error": str(e), "message": "获取球队详情失败"}), 500

# 获取单个位置详细分析（含平均年龄、对比等）
@app.route('/api/positions/<string:position>', methods=['GET'])
def get_single_position(position):
    try:
        db = get_db()
        if not db:
            return jsonify({"error": "数据库连接失败"}), 500
        cursor = db.cursor(pymysql.cursors.DictCursor)

        # 1. 该位置整体统计
        stats_query = """
            SELECT
                COUNT(*) as player_count,
                ROUND(AVG(age), 1) as avg_age,
                ROUND(AVG(rating), 1) as avg_rating,
                ROUND(AVG(goals), 1) as avg_goals,
                ROUND(AVG(assists), 1) as avg_assists
            FROM football_players
            WHERE position = %s;
        """
        cursor.execute(stats_query, (position,))
        stats = cursor.fetchone()

        # 2. 该位置 Top5 球员（按评分）
        top_players_query = """
            SELECT player_name, team_name, rating
            FROM football_players
            WHERE position = %s
            ORDER BY rating DESC
            LIMIT 5;
        """
        cursor.execute(top_players_query, (position,))
        top_players = cursor.fetchall()

        # 3. 与其他位置对比
        compare_query = """
            SELECT
                position as '位置',
                ROUND(AVG(age), 1) as avg_age,
                ROUND(AVG(rating), 1) as avg_rating
            FROM football_players
            GROUP BY position;
        """
        cursor.execute(compare_query)
        compare_data = cursor.fetchall()
        compare_dict = {item['位置']: item for item in compare_data}

        return jsonify({
            "code": 0,
            "message": "success",
            "data": convert_to_serializable({
                "stats": stats,
                "top_players": top_players,
                "compare": compare_dict
            })
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# 查询指定球员数据（按姓名）
@app.route('/api/players/<string:player_name>', methods=['GET'])
def get_single_player(player_name):
    try:
        db = get_db()
        if not db:
            return jsonify({"error": "数据库连接失败"}), 500
        cursor = db.cursor(pymysql.cursors.DictCursor)

        query = "SELECT * FROM football_players WHERE `球员姓名` = %s"
        cursor.execute(query, (player_name,))
        player = cursor.fetchone()
        
        if not player:
            return jsonify({"code": 1, "message": "未找到该球员数据"}), 404

        return jsonify({
            "code": 0,
            "message": "success",
            "data": convert_to_serializable(player)
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# 随机选 2 名球员对比数据
@app.route('/api/players/compare/random', methods=['GET'])
def random_compare_players():
    try:
        db = get_db()
        if not db:
            return jsonify({"error": "数据库连接失败"}), 500
        cursor = db.cursor(pymysql.cursors.DictCursor)

        query = "SELECT * FROM football_players ORDER BY RAND() LIMIT 2"
        cursor.execute(query)
        players = cursor.fetchall()

        return jsonify({
            "code": 0,
            "message": "success",
            "data": convert_to_serializable({
                "player1": players[0] if len(players) > 0 else {},
                "player2": players[1] if len(players) > 1 else {}
            })
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# 获取最佳阵容数据
@app.route('/api/best_xi', methods=['GET'])
def get_best_xi():
    try:
        db = get_db()
        if not db:
            return jsonify({"error": "数据库连接失败"}), 500
        cursor = db.cursor(pymysql.cursors.DictCursor)

        # 定义每个位置需要选择的球员数量
        # 4-4-2
        formation_442 = {
            'GK': 1, 'LB': 1, 'CB': 2, 'RB': 1,
            'LM': 1, 'CM': 2, 'RM': 1,
            'ST': 2
        }
        # 5-4-1
        formation_541 = {
            'GK': 1, 'LWB': 1, 'CB': 3, 'RWB': 1,
            'LM': 1, 'CM': 2, 'RM': 1,
            'ST': 1
        }

        def get_players_for_formation(formation):
            best_xi = {}
            selected_player_ids = set()
            
            position_map = {
                'GK': (["门将"], "GK"),
                'LB': (["后卫", "左后卫"], "DEF"), 
                'CB': (["后卫", "中后卫"], "DEF"), 
                'RB': (["后卫", "右后卫"], "DEF"),
                'LWB': (["左后卫", "右后卫", "后卫"], "DEF"),
                'RWB': (["右后卫", "左后卫", "后卫"], "DEF"),
                'LM': (["中场", "左中场", "前腰", "后腰"], "MID"), 
                'CM': (["中场", "前腰", "后腰"], "MID"), 
                'RM': (["中场", "右中场", "前腰", "后腰"], "MID"),
                'ST': (["前锋", "左边锋", "右边锋", "影子前锋", "中锋"], "FWD")
            }

            score_formulas = {
                "GK": "`评分`",
                "DEF": "`评分` * 0.5 + `争顶成功数` * 0.3 + `出场次数` * 0.2",
                "MID": "`助攻数` * 0.3 + `创造机会数` * 0.3 + `传球成功率` * 0.2 + `评分` * 0.2",
                "FWD": "`进球数` * 0.5 + `评分` * 0.2 + `助攻数` * 0.2 + `全场最佳次数` * 0.1"
            }

            for role, count in formation.items():
                positions_to_query, pos_type = position_map.get(role, ([], "GK"))
                weighted_score_sql = score_formulas.get(pos_type, "`评分`")
                
                query = f"""
                    SELECT *, 
                           ({weighted_score_sql}) as weighted_score
                    FROM football_players
                    WHERE `位置` IN %s AND `球员ID` NOT IN %s
                    ORDER BY weighted_score DESC
                    LIMIT %s
                """
                
                ids_tuple = tuple(selected_player_ids) if selected_player_ids else (0,)

                cursor.execute(query, (positions_to_query, ids_tuple, count))
                players = cursor.fetchall()
                
                for p in players:
                    p['pos_type'] = pos_type
                    selected_player_ids.add(p['球员ID'])
                best_xi[role] = players
            return best_xi

        best_442 = get_players_for_formation(formation_442)
        best_541 = get_players_for_formation(formation_541)

        def add_advantages(formation_players):
            for role, players in formation_players.items():
                for p in players:
                    pos_type = p.get('pos_type')
                    if pos_type == 'FWD':
                        p['advantage'] = f"{p['进球数']}进球, {p['助攻数']}助攻"
                        p['core_stats'] = { "进球数": p['进球数'], "助攻数": p['助攻数'], "全场最佳": p['全场最佳次数'] }
                    elif pos_type == 'MID':
                        p['advantage'] = f"{p['助攻数']}助攻, {p['创造机会数']}次机会"
                        p['core_stats'] = { "助攻数": p['助攻数'], "创造机会": p['创造机会数'], "传球成功率": p['传球成功率'] }
                    elif pos_type == 'DEF':
                        p['advantage'] = f"评分{p['评分']}, {p['争顶成功数']}次争顶成功"
                        p['core_stats'] = { "评分": p['评分'], "争顶成功": p['争顶成功数'], "出场次数": p['出场次数'] }
                    else: # GK
                        p['advantage'] = f"评分 {p['评分']}, 出场{p['出场次数']}次"
                        p['core_stats'] = { "评分": p['评分'], "出场次数": p['出场次数'], "黄牌数": p['黄牌数'] }
            return formation_players

        return jsonify({
            "code": 0,
            "message": "success",
            "data": {
                "4-4-2": convert_to_serializable(add_advantages(best_442)),
                "5-4-1": convert_to_serializable(add_advantages(best_541))
            }
        })

    except Exception as e:
        import traceback
        print(f"Error in get_best_xi: {e}")
        print(traceback.format_exc())
        return jsonify({"error": str(e)}), 500


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=3001, debug=True, threaded=False, processes=1)