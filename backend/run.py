from app import app

if __name__ == '__main__':
    # 运行足球运动员数据可视化平台
        app.run(host='0.0.0.0', port=3001, debug=True, threaded=False, processes=1)

