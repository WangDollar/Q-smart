import scrapy
from bs4 import BeautifulSoup
from ..items import FootballPlayerItem
import re
import datetime


class PlayersSpider(scrapy.Spider):
    name = "players"
    allowed_domains = ["tzuqiu.cc"]
    start_urls = ["https://tzuqiu.cc/stats.do"]

    def parse(self, response):
        """初始请求，点击"所有联赛"按钮"""
        # 假设点击"所有联赛"后访问的URL
        all_leagues_url = "https://tzuqiu.cc/stats.do?param=all"  # 这里需要根据实际情况修改URL
        yield scrapy.Request(
            url=all_leagues_url,
            callback=self.parse_league_page,
            dont_filter=True  # 允许重复请求
        )

    def parse_league_page(self, response):
        """解析包含全部联赛的页面，开始爬取球员数据"""
        # 首先爬取第一页数据
        yield scrapy.Request(
            url=response.url,
            callback=self.parse_player_page,
            meta={"page": 1}
        )

    def parse_player_page(self, response):
        """解析球员数据页面"""
        page = response.meta.get("page", 1)
        soup = BeautifulSoup(response.text, 'html.parser')

        # 找到球员数据表格
        table = soup.find('table', {'id': 'playerStatSummary'})
        if not table:
            self.logger.warning("未找到球员数据表格")
            return

        # 找到所有行
        rows = table.find('tbody').find_all('tr')
        if not rows:
            self.logger.warning("未找到球员数据行")
            return

        new_players_count = 0
        # 遍历每一行
        for row in rows:
            item = FootballPlayerItem()

            # 解析球员姓名和链接
            player_cell = row.find('td', class_='text-left')
            if player_cell:
                # 优先从a标签获取姓名（带链接的球员）
                a_tag = player_cell.find('a', href=True)
                if a_tag:
                    item['球员姓名'] = a_tag.get('title', '').strip() or a_tag.text.strip()
                    item['球员链接'] = "https://tzuqiu.cc" + a_tag.get('href', '').strip()
                    # 从链接中提取球员ID
                    try:
                        player_id = a_tag.get('href', '').split('/')[-2]
                        item['球员ID'] = int(player_id) if player_id.isdigit() else 0
                    except:
                        item['球员ID'] = 0
                else:
                    # 处理特殊结构
                    limittext_div = player_cell.find('div', class_='limittext', itemprop='itemListElement')
                    if limittext_div:
                        item['球员姓名'] = limittext_div.get_text(strip=True) or "未知球员"
                        item['球员ID'] = 0
                    else:
                        # 处理没有链接的球员
                        name_elements = player_cell.find_all(text=True, recursive=False)
                        if name_elements:
                            player_name = ''.join(name_elements).strip()
                            if '(' in player_name:
                                item['球员姓名'] = player_name.split('(')[0].strip()
                            else:
                                item['球员姓名'] = player_name
                            item['球员ID'] = 0
                        else:
                            item['球员姓名'] = player_cell.get_text(strip=True) or "未知球员"
                            item['球员ID'] = 0

                # 球员照片URL
                div_logo = player_cell.find('div', class_='logo-md')
                if div_logo and 'background-image' in div_logo.get('style', ''):
                    item['球员照片URL'] = div_logo['style'].split('url(')[1].split(')')[0].strip()

                # 球队信息
                span_team = player_cell.find('span', class_='sm_logo-name')
                if span_team:
                    team_a = span_team.find('a')
                    if team_a:
                        item['球队名称'] = team_a.text.replace(',', '').strip()
                        item['球队链接'] = "https://tzuqiu.cc" + team_a.get('href', '').strip()
                        # 提取球队ID
                        try:
                            team_id = team_a.get('href', '').split('/')[-2]
                            item['球队ID'] = int(team_id) if team_id.isdigit() else 0
                        except:
                            item['球队ID'] = 0

                    # 年龄和位置
                    spans = span_team.find_all('span')
                    for span in spans:
                        text = span.text.strip()
                        if text.endswith(','):
                            try:
                                item['年龄'] = int(text.replace(',', '').strip())
                            except:
                                item['年龄'] = 0
                        else:
                            item['位置'] = text.strip()

            # 解析其他数据
            cells = row.find_all('td')
            if len(cells) >= 12:
                # 出场次数
                appearance_text = cells[2].get_text(strip=True)
                if appearance_text:
                    main_appearances = appearance_text.split('(')[0].strip()
                    try:
                        item['出场次数'] = int(main_appearances) if main_appearances else 0
                    except:
                        item['出场次数'] = 0
                else:
                    item['出场次数'] = 0

                # 出场分钟数
                try:
                    item['出场分钟数'] = int(cells[3].get_text(strip=True)) if cells[3].get_text(strip=True) else 0
                except:
                    item['出场分钟数'] = 0

                # 进球数
                try:
                    item['进球数'] = int(cells[4].get_text(strip=True)) if cells[4].get_text(strip=True) else 0
                except:
                    item['进球数'] = 0

                # 助攻数
                try:
                    item['助攻数'] = int(cells[5].get_text(strip=True)) if cells[5].get_text(strip=True) else 0
                except:
                    item['助攻数'] = 0

                # 黄牌和红牌
                yel_card = cells[6].find('span', class_='yel-card')
                red_card = cells[6].find('span', class_='red-card')
                try:
                    item['黄牌数'] = int(yel_card.get_text(strip=True)) if yel_card else 0
                except:
                    item['黄牌数'] = 0
                try:
                    item['红牌数'] = int(red_card.get_text(strip=True)) if red_card else 0
                except:
                    item['红牌数'] = 0

                item['传球成功率'] = cells[7].get_text(strip=True)

                # 创造机会数
                try:
                    item['创造机会数'] = int(cells[8].get_text(strip=True)) if cells[8].get_text(strip=True) else 0
                except:
                    item['创造机会数'] = 0

                item['争顶成功数'] = cells[9].get_text(strip=True)

                # 全场最佳次数
                try:
                    item['全场最佳次数'] = int(cells[10].get_text(strip=True)) if cells[10].get_text(strip=True) else 0
                except:
                    item['全场最佳次数'] = 0

                # 评分
                try:
                    item['评分'] = float(cells[11].get_text(strip=True)) if cells[11].get_text(strip=True) else 0.0
                except:
                    item['评分'] = 0.0

            # 设置页码和爬取时间
            item['页码'] = page
            item['爬取时间'] = datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')

            # 数据有效性验证
            if not item.get('球员姓名') or item['球员姓名'] == "未知球员":
                self.logger.warning(f"球员姓名为空或异常，ID: {item.get('球员ID', '未知')}")

            yield item
            new_players_count += 1

        self.logger.info(f"第 {page} 页: 新增 {new_players_count} 名球员数据")

        # 处理分页，使用XPath选择器
        next_link = response.xpath('//*[@id="playerStatSummary_next"]/@href').get()
        next_disabled = response.xpath('contains(@class, "disabled")', element=response.xpath('//*[@id="playerStatSummary_next"]')).get()
        if next_link and not next_disabled:
            next_page = page + 1
            next_url = "https://tzuqiu.cc" + next_link
            yield scrapy.Request(
                url=next_url,
                callback=self.parse_player_page,
                meta={"page": next_page},
                dont_filter=True if next_page % 5 == 0 else False
            )
        else:
            self.logger.info("已到达最后一页")