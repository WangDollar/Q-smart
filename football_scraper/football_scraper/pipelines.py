import pymongo
from pymongo.errors import ConnectionFailure, OperationFailure
from .items import FootballPlayerItem

class MongoDBPipeline:
    def __init__(self, mongo_uri, mongo_db, mongo_collection, sharding_enabled):
        self.mongo_uri = mongo_uri
        self.mongo_db = mongo_db
        self.mongo_collection = mongo_collection
        self.sharding_enabled = sharding_enabled
        self.client = None
        self.db = None

    @classmethod
    def from_crawler(cls, crawler):
        """从Scrapy配置中获取MongoDB连接参数"""
        return cls(
            mongo_uri=crawler.settings.get('MONGO_URI'),
            mongo_db=crawler.settings.get('MONGO_DB', 'zuqiu'),
            mongo_collection=crawler.settings.get('MONGO_COLLECTION', 'football_players'),
            sharding_enabled=crawler.settings.get('SHARDING_ENABLED', False)
        )

    def open_spider(self, spider):
        """爬虫启动时建立数据库连接"""
        try:
            self.client = pymongo.MongoClient(self.mongo_uri)
            self.client.admin.command('ping')  # 测试连接
            spider.logger.info("MongoDB连接成功")

            self.db = self.client[self.mongo_db]

            if self.sharding_enabled:
                # 为每个字母创建唯一索引
                for letter in 'ABCDEFGHIJKLMNOPQRSTUVWXYZ':
                    collection_name = f'{self.mongo_collection}_{letter}'
                    collection = self.db[collection_name]
                    collection.create_index("球员ID", unique=True)
            else:
                collection = self.db[self.mongo_collection]
                collection.create_index("球员ID", unique=True)
        except ConnectionFailure as e:
            spider.logger.error(f"MongoDB连接失败: {e}")
        except OperationFailure as e:
            spider.logger.error(f"MongoDB认证失败: {e}")
        except Exception as e:
            spider.logger.error(f"连接MongoDB时发生未知错误: {e}")

    def close_spider(self, spider):
        """爬虫关闭时关闭数据库连接"""
        if self.client:
            self.client.close()
            spider.logger.info("MongoDB连接已关闭")

    def process_item(self, item, spider):
        """处理每个Item，插入或更新到MongoDB"""
        if not isinstance(item, FootballPlayerItem):
            return item

        try:
            if self.sharding_enabled:
                first_letter = item['球员姓名'][0].upper() if item['球员姓名'] else 'OTHER'
                if not first_letter.isalpha():
                    first_letter = 'OTHER'
                collection_name = f'{self.mongo_collection}_{first_letter}'
                collection = self.db[collection_name]
            else:
                collection = self.db[self.mongo_collection]

            # 使用upsert进行更新或插入
            result = collection.update_one(
                {"球员ID": item["球员ID"]},
                {"$set": dict(item)},
                upsert=True
            )

            if result.upserted_id:
                spider.logger.info(f"新增球员: {item['球员姓名']} (ID: {item['球员ID']})")
            else:
                if result.modified_count > 0:
                    spider.logger.info(f"更新球员: {item['球员姓名']} (ID: {item['球员ID']})")
        except Exception as e:
            spider.logger.error(f"保存球员数据时出错: {e}，数据: {item}")

        return item