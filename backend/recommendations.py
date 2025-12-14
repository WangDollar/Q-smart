import pymysql

class PlayerRecommender:
    def __init__(self, db_conn):
        self.db_conn = db_conn
        self.cursor = self.db_conn.cursor(pymysql.cursors.DictCursor)

    def _get_position_category(self, position):
        if position in ['前锋', '左边锋', '右边锋', '影子前锋', '中锋']:
            return 'Forward'
        if position in ['中场', '左中场', '右中场', '后腰', '前腰']:
            return 'Midfielder'
        if position in ['后卫', '左后卫', '右后卫', '中后卫', '左边卫', '右边卫']:
            return 'Defender'
        if position in ['门将']:
            return 'Goalkeeper'
        return 'Unknown'

    def find_similar_players(self, player_id, num_recommendations=5):
        # 1. 获取目标球员数据
        self.cursor.execute("SELECT * FROM football_players WHERE `球员ID` = %s", (player_id,))
        target_player = self.cursor.fetchone()

        if not target_player:
            return None, "未找到该球员"

        # 2. 根据位置定义关键属性
        position = target_player.get('位置', '')
        age = target_player.get('年龄')
        
        pos_category = self._get_position_category(position)

        key_stats = {
            'Forward': ['进球数', '评分', '助攻数', '创造机会数'],
            'Midfielder': ['助攻数', '创造机会数', '传球成功率', '评分'],
            'Defender': ['评分', '争顶成功数', '抢断成功数', '拦截成功数'],
            'Goalkeeper': ['评分', '出场次数', '扑救成功率']
        }
        
        stats_to_compare = key_stats.get(pos_category, ['评分'])

        # 3. 筛选候选球员
        # 首先获取所有球员
        self.cursor.execute("SELECT * FROM football_players WHERE `球员ID` != %s", (player_id,))
        all_players = self.cursor.fetchall()
        
        # 优先寻找更年轻的球员
        candidate_players = [
            p for p in all_players
            if p.get('年龄') is not None and age is not None and p.get('年龄') < age
            and self._get_position_category(p.get('位置', '')) == pos_category
        ]

        # 如果没有找到年轻球员（特别是对于年轻球员），则放宽到寻找年龄相近的球员 (e.g. +/- 2 years)
        if not candidate_players and age is not None:
            candidate_players = [
                p for p in all_players
                if p.get('年龄') is not None and abs(p.get('年龄') - age) <= 2
                and self._get_position_category(p.get('位置', '')) == pos_category
            ]

        if not candidate_players:
            return [], "数据库中没有找到合适的替代者。"

        # 4. 计算相似度得分
        
        # 获取用于标准化的最大值
        max_values = {}
        for stat in stats_to_compare:
            # 过滤掉None值
            valid_values = [p[stat] for p in candidate_players if p.get(stat) is not None]
            if valid_values:
                max_values[stat] = max(valid_values)
            else:
                max_values[stat] = 1 # 如果没有有效值，则设为1
            
            if max_values[stat] == 0:
                max_values[stat] = 1  # 避免除以零

        similarities = []
        for player in candidate_players:
            score = 0
            for stat in stats_to_compare:
                target_stat = target_player.get(stat) or 0
                player_stat = player.get(stat) or 0
                
                # 标准化
                norm_target = target_stat / max_values[stat]
                norm_player = player_stat / max_values[stat]
                
                # 计算欧氏距离的平方
                score += (norm_target - norm_player) ** 2
            
            # 得分越低表示距离越近，越相似
            similarities.append((player, score))

        # 5. 按相似度得分排序
        similarities.sort(key=lambda x: x[1])

        # 6. 返回前N个最相似的球员
        recommended_players = [p[0] for p in similarities[:num_recommendations]]
        
        # 获取目标球员信息以供返回
        self.cursor.execute("SELECT `球员姓名`, `位置`, `球队名称` FROM football_players WHERE `球员ID` = %s", (player_id,))
        target_player_info = self.cursor.fetchone()

        return {
            "target_player": target_player_info,
            "recommendations": recommended_players
        }, None

    def get_wonderkids(self, num_recommendations=10):
        # 年龄小于22岁，潜力新星
        query = """
            SELECT * FROM football_players
            WHERE `年龄` IS NOT NULL AND `年龄` < 22
            ORDER BY `评分` DESC
            LIMIT %s
        """
        self.cursor.execute(query, (num_recommendations,))
        return self.cursor.fetchall()

    def get_veteran_gems(self, num_recommendations=10):
        # 年龄大于32岁，老而弥坚
        query = """
            SELECT * FROM football_players
            WHERE `年龄` IS NOT NULL AND `年龄` > 32
            ORDER BY `评分` DESC
            LIMIT %s
        """
        self.cursor.execute(query, (num_recommendations,))
        return self.cursor.fetchall()
