import os
import re
import logging
import json
from openai import OpenAI
import pymysql
import decimal

class FootballAI:
    def __init__(self):
        # 初始化日志
        self.logger = logging.getLogger('FootballAI')
        self.logger.setLevel(logging.INFO)

        # 添加控制台处理器, 避免重复添加
        if not self.logger.handlers:
            console_handler = logging.StreamHandler()
            formatter = logging.Formatter('%(asctime)s - %(name)s - %(levelname)s - %(message)s')
            console_handler.setFormatter(formatter)
            self.logger.addHandler(console_handler)

        self.logger.info("开始初始化FootballAI类")

        # 配置Kimi API
        self.logger.info("配置Kimi API环境")
        os.environ["LANG"] = "C.UTF-8"
        os.environ["LC_ALL"] = "C.UTF-8"
        self.KIMI_API_KEY = "sk-xPMZHo9iknTmtn91NMEWdxJBv4e2smQmm6jU3iiB2Wt04ziW"

        # 初始化Kimi客户端
        self.logger.info("初始化Kimi客户端")
        try:
            self.kimi_client = OpenAI(
                api_key=self.KIMI_API_KEY,
                base_url="https://api.moonshot.cn/v1",
            )
            self.logger.info("Kimi客户端初始化成功")
        except Exception as e:
            self.logger.error(f"Kimi客户端初始化失败: {e}")
            self.kimi_client = None

        # 全局变量
        self.db_schema = """
数据库中的 `football_players` 表包含以下列:
_id, 出场次数, 出场分钟数, 传球成功率, 创造机会数, 红牌数, 黄牌数, 进球数, 年龄, 爬取时间, 评分, 球队ID, 球队链接, 球队名称, 球员ID, 球员链接, 球员姓名, 球员照片URL, 全场最佳次数, 位置, 姓氏首字母, 页码, 争顶成功数, 助攻数.
在你的回答中，请使用这些列的中文名。
"""
        self.system_prompt = "你是一个专业的足球数据分析助手。你的任务是基于用户的问题和提供的数据库信息，给出友好、专业、详细的中文回答。请结合数据库信息和你的足球知识进行回答。如果数据库信息为空，请告知用户数据库中没有相关数据，但你仍然可以尝试根据你的知识库来回答。请使用Markdown格式进行回答，以便于前端渲染。例如，使用标题、列表和粗体来组织信息。对于数学公式，请使用 `$$ ... $$` (对于独立行公式) 或 `$...$` (对于行内公式) 作为定界符。"
        self.logger.info("FootballAI初始化完成")

    def _convert_serializable(self, obj):
        """递归转换包含Decimal的对象"""
        if isinstance(obj, list):
            return [self._convert_serializable(i) for i in obj]
        if isinstance(obj, dict):
            return {k: self._convert_serializable(v) for k, v in obj.items()}
        if isinstance(obj, decimal.Decimal):
            return float(obj)
        return obj

    def query_database(self, query, db_conn):
        """使用传入的MySQL数据库连接查询数据，并返回所有匹配的结果"""
        self.logger.info(f"开始处理查询: {query}")

        if not db_conn:
            self.logger.error("数据库未连接，无法查询")
            return {'type': 'error', 'message': "数据库连接失败"}

        self.logger.info("数据库连接正常，开始执行查询逻辑")
        try:
            cursor = db_conn.cursor(pymysql.cursors.DictCursor)
            all_results = {}

            # 1. 匹配球员姓名
            player_name_match = re.search(r'([\u4e00-\u9fa5a-zA-Z\s]+)', query)
            if player_name_match:
                player_name = player_name_match.group().strip()
                if not re.search(r'(球队|位置|平均|总|最高|最多|哪个|谁是)', player_name) and len(player_name) > 1:
                    self.logger.info(f"检测到球员姓名查询: {player_name}")
                    sql = """
                        SELECT `球员姓名`, `球队名称`, `年龄`, `位置`,
                               `出场次数`, `进球数`, `助攻数`, `评分`
                        FROM football_players
                        WHERE `球员姓名` LIKE %s LIMIT 10;
                    """
                    cursor.execute(sql, (f"%{player_name}%",))
                    players = cursor.fetchall()
                    if players:
                        self.logger.info(f"球员姓名查询完成，找到 {len(players)} 条记录")
                        all_results['matched_players'] = players

            # 2. 处理最高/最多值查询
            if "最高" in query or "最多" in query:
                self.logger.info("检测到最高/最多值查询")
                field_mapping = {
                    '评分': '评分', '进球': '进球数', '进球数': '进球数',
                    '助攻': '助攻数', '助攻数': '助攻数', '出场': '出场次数',
                }
                sort_field = None
                for key, value in field_mapping.items():
                    if key in query:
                        sort_field = value
                        break

                if sort_field:
                    allowed_fields = ['评分', '进球数', '助攻数', '出场次数']
                    if sort_field in allowed_fields:
                        sql = f"""
                            SELECT `球员姓名`, `球队名称`, `位置`,
                                   `评分`, `进球数`, `助攻数`, `出场次数`
                            FROM football_players
                            ORDER BY `{sort_field}` DESC LIMIT 5;
                        """
                        cursor.execute(sql)
                        players = cursor.fetchall()
                        if players:
                            self.logger.info(f"{sort_field}最高/最多查询完成，找到 {len(players)} 条记录")
                            all_results[f'top_5_by_{sort_field}'] = players

            # 3. 球队相关查询
            if "球队" in query or "平均进球" in query or "总助攻" in query:
                self.logger.info("检测到球队相关查询")
                sql = """
                    SELECT `球队名称`, COUNT(*) AS "球员数量", AVG(`评分`) AS "平均评分",
                           SUM(`进球数`) AS "总进球数", SUM(`助攻数`) AS "总助攻数"
                    FROM football_players
                    GROUP BY `球队名称` ORDER BY `平均评分` DESC LIMIT 10;
                """
                cursor.execute(sql)
                teams = cursor.fetchall()
                if teams:
                    self.logger.info(f"球队查询完成，找到 {len(teams)} 条记录")
                    all_results['team_stats'] = teams

            # 4. 位置相关查询
            if "位置" in query or "年龄" in query:
                self.logger.info("检测到位置相关查询")
                sql = """
                    SELECT `位置`, COUNT(*) AS "球员数量", ROUND(AVG(`年龄`), 1) AS "平均年龄",
                           ROUND(AVG(`评分`), 1) AS "平均评分", ROUND(AVG(`进球数`), 1) AS "平均进球", ROUND(AVG(`助攻数`), 1) AS "平均助攻"
                    FROM football_players
                    GROUP BY `位置`;
                """
                cursor.execute(sql)
                positions = cursor.fetchall()
                if positions:
                    self.logger.info(f"位置查询完成，找到 {len(positions)} 条记录")
                    all_results['position_stats'] = positions

            if not all_results:
                self.logger.info("未匹配到任何查询类型，返回无数据")
                return {'type': 'none', 'data': '未能从数据库中找到与查询直接相关的数据。'}
            
            self.logger.info(f"数据库查询共找到 {len(all_results)} 类数据")
            return {'type': 'data', 'data': all_results}
        except Exception as e:
            self.logger.error(f"数据库查询错误: {e}")
            return {'type': 'error', 'message': str(e)}

    def get_example_prompts(self, db_conn):
        """生成动态的示例问题"""
        self.logger.info("开始生成示例问题")
        if not db_conn:
            self.logger.error("数据库未连接，无法生成示例问题")
            return []

        prompts = [
            {"icon": "fas fa-trophy", "prompt": "谁是当前评分最高的球员？"},
            {"icon": "fas fa-futbol", "prompt": "哪个球队的平均进球数最多？"},
            {"icon": "fas fa-user-clock", "prompt": "中锋位置的平均年龄是多少？"},
        ]
        
        try:
            cursor = db_conn.cursor(pymysql.cursors.DictCursor)
            # 随机获取一名球员
            cursor.execute("SELECT `球员姓名` FROM football_players ORDER BY RAND() LIMIT 1")
            random_player = cursor.fetchone()
            if random_player:
                player_name = random_player['球员姓名']
                prompts.append({"icon": "fas fa-balance-scale", "prompt": f"分析一下{player_name}的表现"})
            else:
                prompts.append({"icon": "fas fa-balance-scale", "prompt": "比较两名球员的表现"})

            self.logger.info(f"成功生成 {len(prompts)} 条示例问题")
            return prompts
        except Exception as e:
            self.logger.error(f"生成示例问题时出错: {e}")
            # 返回静态备用问题
            return [
                {"icon": "fas fa-trophy", "prompt": "谁是当前评分最高的球员？"},
                {"icon": "fas fa-futbol", "prompt": "哪个球队的平均进球数最多？"},
                {"icon": "fas fa-user-clock", "prompt": "中锋位置的平均年龄是多少？"},
                {"icon": "fas fa-balance-scale", "prompt": "比较两名球员的表现"},
            ]

    def get_ai_response(self, user_query, db_conn):
        """始终调用Kimi API获取回答，并整合数据库信息"""
        self.logger.info(f"开始处理用户查询: {user_query}")

        # 1. 查询数据库
        self.logger.info("开始查询数据库...")
        db_result = self.query_database(user_query, db_conn)
        self.logger.info(f"数据库查询完成，结果: {db_result}")

        # 2. 调用Kimi API
        self.logger.info("准备调用Kimi API...")
        try:
            # 在序列化之前转换Decimal类型
            serializable_db_result = self._convert_serializable(db_result)

            # 构建消息
            messages = [
                {"role": "system", "content": self.system_prompt},
                {"role": "system", "content": self.db_schema}
            ]

            # 构建用户提示词
            user_prompt = f"""用户问题: '{user_query}'

这是从数据库中查询到的相关信息:
```json
{json.dumps(serializable_db_result, ensure_ascii=False, indent=2)}
```

请根据以上信息回答用户的问题。
- 如果数据库信息有关联(type: 'data')，请在回答中整合这些数据。
- 如果数据库信息为空或不相关(type: 'none')，请告诉用户数据库中没有找到直接数据，然后根据你的足球知识库尝试回答。
- 你的回答应该是完整和流畅的段落，而不是数据的罗列。
- 请使用中文回答。
"""
            messages.append({"role": "user", "content": user_prompt})

            self.logger.info("API请求参数已准备好，调用Kimi API...")
            # 调用Kimi API
            response = self.kimi_client.chat.completions.create(
                model="moonshot-v1-8k",
                messages=messages,
                temperature=0.3
            )

            self.logger.info("Kimi API响应成功，解析回答...")
            return {
                'success': True,
                'message': response.choices[0].message.content
            }

        except Exception as e:
            self.logger.error(f"Kimi API错误: {e}", exc_info=True)
            return {
                'success': False,
                'error': "抱歉，AI服务暂时出现问题，请稍后再试。"
            }
