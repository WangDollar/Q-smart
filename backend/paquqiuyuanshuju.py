import requests
from bs4 import BeautifulSoup
import pandas as pd
import time
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.common.exceptions import NoSuchElementException, TimeoutException

# 初始化Selenium WebDriver，使用Edge浏览器
driver = webdriver.Edge()
driver.get("https://tzuqiu.cc/stats.do")

# 显式等待页面加载，最长等待10秒
wait = WebDriverWait(driver, 10)

# 点击"全部联赛"按钮
try:
    all_leagues_button = wait.until(EC.element_to_be_clickable(
        (By.XPATH, '/html/body/div[3]/div[2]/div[1]/div/div[3]/div/div/div[1]/div/div[1]/div/div/div/dl/dd[2]/a')))
    all_leagues_button.click()
    # 等待数据加载
    time.sleep(3)
except Exception as e:
    print("无法找到全部联赛按钮:", e)
    driver.quit()
    exit()

# 准备存储数据的列表
players_data = []

# 定义爬取页数的函数
def scrape_page(current_page):
    # 获取页面HTML
    html = driver.page_source
    soup = BeautifulSoup(html, 'html.parser')

    # 找到球员数据表格
    table = soup.find('table', {'id': 'playerStatSummary'})
    if not table:
        print("未找到球员数据表格")
        return False

    # 找到所有行
    rows = table.find('tbody').find_all('tr')
    if not rows:
        print("未找到球员数据行")
        return False

    # 遍历每一行
    for row in rows:
        player_data = {}

        # 球员姓名和链接
        player_cell = row.find('td', class_='text-left')
        if player_cell:
            a_tag = player_cell.find('a')
            if a_tag:
                player_data['球员姓名'] = a_tag.get('title', '').strip()
                player_data['球员链接'] = "https://tzuqiu.cc" + a_tag.get('href', '').strip()
                # 从链接中提取球员ID
                player_id = a_tag.get('href', '').split('/')[-2]
                player_data['球员ID'] = player_id

            # 球员照片URL
            div_logo = player_cell.find('div', class_='logo-md')
            if div_logo and 'background-image' in div_logo.get('style', ''):
                player_data['球员照片URL'] = div_logo['style'].split('url(')[1].split(')')[0].strip()

            # 球队信息
            span_team = player_cell.find('span', class_='sm_logo-name')
            if span_team:
                team_a = span_team.find('a')
                if team_a:
                    player_data['球队名称'] = team_a.text.replace(',', '').strip()
                    player_data['球队链接'] = "https://tzuqiu.cc" + team_a.get('href', '').strip()
                    # 从链接中提取球队ID
                    team_id = team_a.get('href', '').split('/')[-2]
                    player_data['球队ID'] = team_id

                # 年龄和位置
                spans = span_team.find_all('span')
                for span in spans:
                    text = span.text.strip()
                    if text.endswith(','):
                        player_data['年龄'] = text.replace(',', '').strip()
                    else:
                        player_data['位置'] = text.strip()

        # 其他数据
        cells = row.find_all('td')
        if len(cells) >= 11:
            player_data['出场次数'] = cells[2].get_text(strip=True)
            player_data['出场分钟数'] = cells[3].get_text(strip=True)
            player_data['进球数'] = cells[4].get_text(strip=True)
            player_data['助攻数'] = cells[5].get_text(strip=True)

            # 黄牌和红牌
            cards = cells[6].get_text(strip=True)
            yel_card = cells[6].find('span', class_='yel-card')
            red_card = cells[6].find('span', class_='red-card')
            player_data['黄牌数'] = yel_card.get_text(strip=True) if yel_card else '0'
            player_data['红牌数'] = red_card.get_text(strip=True) if red_card else '0'

            player_data['传球成功率'] = cells[7].get_text(strip=True)
            player_data['创造机会数'] = cells[8].get_text(strip=True)
            player_data['争顶成功数'] = cells[9].get_text(strip=True)
            player_data['全场最佳次数'] = cells[10].get_text(strip=True)
            player_data['评分'] = cells[11].get_text(strip=True)

        # 添加页码
        player_data['页码'] = current_page

        # 添加到数据列表
        players_data.append(player_data)

    return True

# 爬取所有页面
current_page = 1
while True:
    print(f"正在爬取第 {current_page} 页...")

    if not scrape_page(current_page):
        print(f"第 {current_page} 页爬取失败")
        break

    # 尝试点击下一页
    try:
        next_button = wait.until(EC.element_to_be_clickable((By.ID, 'playerStatSummary_next')))
        if 'disabled' in next_button.get_attribute('class'):
            print("已到达最后一页")
            break

        next_button.click()
        # 等待页面加载完成
        wait.until(EC.staleness_of(next_button))  # 等待当前按钮失效，表示页面已刷新
        current_page += 1

    except TimeoutException:
        print("下一页按钮未找到或不可点击，可能已到达最后一页")
        break
    except Exception as e:
        print(f"翻页时出错: {e}")
        break

# 关闭浏览器
driver.quit()

# 将数据保存为CSV文件
if players_data:
    df = pd.DataFrame(players_data)

    # 确保所有需要的列都存在
    columns = ['球员ID', '球员姓名', '球员链接', '球员照片URL', '球队ID', '球队名称', '球队链接',
               '年龄', '位置', '出场次数', '出场分钟数', '进球数', '助攻数',
               '黄牌数', '红牌数', '传球成功率', '创造机会数', '争顶成功数',
               '全场最佳次数', '评分', '页码']

    # 添加缺失的列
    for col in columns:
        if col not in df.columns:
            df[col] = ''

    # 按指定顺序排列列
    df = df[columns]

    # 保存为CSV
    df.to_csv('球员数据.csv', index=False, encoding='utf_8_sig')
    print(f"数据已保存，共 {len(df)} 条记录")
else:
    print("没有爬取到任何数据")