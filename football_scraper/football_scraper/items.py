import scrapy


class FootballPlayerItem(scrapy.Item):
    # 球员基本信息
    球员ID = scrapy.Field()  # 球员在系统中的唯一标识，整数类型
    球员姓名 = scrapy.Field()  # 球员的姓名，字符串类型
    球员链接 = scrapy.Field()  # 指向球员详情页的链接，字符串类型
    球员照片URL = scrapy.Field()  # 球员照片的URL地址，字符串类型
    球队名称 = scrapy.Field()  # 球员所属球队的名称，字符串类型
    球队链接 = scrapy.Field()  # 指向球队详情页的链接，字符串类型
    球队ID = scrapy.Field()  # 球队在系统中的唯一标识，整数类型
    年龄 = scrapy.Field()  # 球员年龄，整数类型（若获取到的是如"25岁"，需在爬虫中处理转换为整数）
    位置 = scrapy.Field()  # 球员在场上的位置，如前锋、中场等，字符串类型

    # 比赛数据
    出场次数 = scrapy.Field()  # 球员出场次数，整数类型
    出场分钟数 = scrapy.Field()  # 球员出场累计分钟数，整数类型
    进球数 = scrapy.Field()  # 球员进球数量，整数类型
    助攻数 = scrapy.Field()  # 球员助攻数量，整数类型
    黄牌数 = scrapy.Field()  # 球员吃到黄牌数量，整数类型
    红牌数 = scrapy.Field()  # 球员吃到红牌数量，整数类型
    传球成功率 = scrapy.Field()  # 传球成功次数占总传球次数的百分比，字符串或数值类型（根据实际爬取数据决定）
    创造机会数 = scrapy.Field()  # 球员创造进攻机会的数量，整数类型
    争顶成功数 = scrapy.Field()  # 头球争顶成功的数量，整数类型
    全场最佳次数 = scrapy.Field()  # 获得全场最佳的次数，整数类型
    评分 = scrapy.Field()  # 球员的综合评分，浮点类型

    # 爬取元数据
    页码 = scrapy.Field()  # 爬取时所在的页码，整数类型
    爬取时间 = scrapy.Field()  # 爬取数据的时间，字符串类型（格式如'%Y-%m-%d %H:%M:%S'）