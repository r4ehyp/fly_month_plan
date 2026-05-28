#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
月周计划管理系统 - 后端主程序
集成 fly_user_center 用户认证服务
"""

import os
import json
import yaml
import uuid
from datetime import datetime, timedelta
from functools import wraps
from flask import Flask, request, jsonify, send_from_directory, session
import requests

app = Flask(__name__)

# 加载配置
with open('config.yml', 'r', encoding='utf-8') as f:
    config = yaml.safe_load(f)

app.secret_key = str(uuid.uuid4())

# 全局数据存储
class DataStore:
    def __init__(self, data_dir):
        self.data_dir = data_dir
        self.users_data = {}  # {user_id: {months: {}, weeks: {}}}
        self.ensure_data_dir()
        self.load_all_data()
    
    def ensure_data_dir(self):
        if not os.path.exists(self.data_dir):
            os.makedirs(self.data_dir)
    
    def get_user_file(self, user_id):
        return os.path.join(self.data_dir, f"{user_id}.json")
    
    def load_user_data(self, user_id):
        file_path = self.get_user_file(user_id)
        if os.path.exists(file_path):
            try:
                with open(file_path, 'r', encoding='utf-8') as f:
                    return json.load(f)
            except:
                pass
        return {"months": {}, "weeks": {}}
    
    def save_user_data(self, user_id):
        file_path = self.get_user_file(user_id)
        with open(file_path, 'w', encoding='utf-8') as f:
            json.dump(self.users_data[user_id], f, ensure_ascii=False, indent=2)
    
    def load_all_data(self):
        for filename in os.listdir(self.data_dir):
            if filename.endswith('.json'):
                user_id = filename[:-5]
                self.users_data[user_id] = self.load_user_data(user_id)
    
    def get_user_data(self, user_id):
        if user_id not in self.users_data:
            self.users_data[user_id] = self.load_user_data(user_id)
        return self.users_data[user_id]
    
    def save_data(self, user_id):
        if config['data']['auto_save']:
            self.save_user_data(user_id)

# 初始化数据存储
data_store = DataStore(config['data']['directory'])

# 验证token的装饰器
def verify_token(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        token = None
        
        # 从请求头获取token
        if 'Authorization' in request.headers:
            auth_header = request.headers['Authorization']
            try:
                token = auth_header.split(' ')[1]  # Bearer <token>
            except IndexError:
                return jsonify({'code': 401, 'message': '无效的认证头格式'}), 401
        
        # 从请求体获取token
        if not token and request.is_json:
            token = request.json.get('token')
        
        if not token:
            return jsonify({'code': 401, 'message': '缺少认证令牌'}), 401
        
        # 验证token
        try:
            verify_url = f"{config['fly_user_center']['domain']}{config['fly_user_center']['api_base']}/verify_token"
            response = requests.post(verify_url, json={'token': token}, timeout=5)
            
            if response.status_code != 200:
                return jsonify({'code': 401, 'message': '令牌验证失败'}), 401
            
            result = response.json()
            if result.get('code') != 200:
                return jsonify({'code': 401, 'message': result.get('message', '令牌无效')}), 401
            
            # 将用户信息存储在请求上下文中
            request.current_user = result['data']
            request.user_token = token
            
        except requests.RequestException:
            return jsonify({'code': 503, 'message': '用户中心服务不可用'}), 503
        
        return f(*args, **kwargs)
    
    return decorated_function

# 路由定义
@app.route('/')
def index():
    return send_from_directory('.', 'index.html')

@app.route('/fly_month_plan')
def fly_month_plan():
    return send_from_directory('.', 'plan.html')

# 静态资源路由
@app.route('/fly_month_plan/static/<path:filename>')
def static_files(filename):
    return send_from_directory('.', filename)

# API路由 - 月计划管理
@app.route('/fly_month_plan/api/months', methods=['GET'])
@verify_token
def get_months():
    user_id = request.current_user['user_id']
    user_data = data_store.get_user_data(user_id)
    
    # 获取指定月份或所有月份
    month_id = request.args.get('month_id')
    if month_id:
        month = user_data['months'].get(month_id)
        if month:
            return jsonify({'code': 200, 'data': month})
        return jsonify({'code': 404, 'message': '月份不存在'}), 404
    
    return jsonify({'code': 200, 'data': user_data['months']})

@app.route('/fly_month_plan/api/months', methods=['POST'])
@verify_token
def create_month():
    user_id = request.current_user['user_id']
    data = request.json
    
    month_id = data.get('month_id') or datetime.now().strftime('%Y-%m')
    description = data.get('description', '')
    completion_record = data.get('completion_record', '')
    
    user_data = data_store.get_user_data(user_id)
    user_data['months'][month_id] = {
        'id': month_id,
        'description': description,
        'completion_record': completion_record,
        'created_at': datetime.now().isoformat(),
        'updated_at': datetime.now().isoformat()
    }
    
    data_store.save_data(user_id)
    return jsonify({'code': 200, 'message': '月计划创建成功', 'data': user_data['months'][month_id]})

@app.route('/fly_month_plan/api/months/<month_id>', methods=['PUT'])
@verify_token
def update_month(month_id):
    user_id = request.current_user['user_id']
    data = request.json
    
    user_data = data_store.get_user_data(user_id)
    if month_id not in user_data['months']:
        return jsonify({'code': 404, 'message': '月份不存在'}), 404
    
    month = user_data['months'][month_id]
    if 'description' in data:
        month['description'] = data['description']
    if 'completion_record' in data:
        month['completion_record'] = data['completion_record']
    month['updated_at'] = datetime.now().isoformat()
    
    data_store.save_data(user_id)
    return jsonify({'code': 200, 'message': '月计划更新成功', 'data': month})

@app.route('/fly_month_plan/api/months/<month_id>', methods=['DELETE'])
@verify_token
def delete_month(month_id):
    user_id = request.current_user['user_id']
    user_data = data_store.get_user_data(user_id)
    
    if month_id in user_data['months']:
        del user_data['months'][month_id]
        data_store.save_data(user_id)
        return jsonify({'code': 200, 'message': '月计划删除成功'})
    
    return jsonify({'code': 404, 'message': '月份不存在'}), 404

# API路由 - 周计划管理
@app.route('/fly_month_plan/api/weeks', methods=['GET'])
@verify_token
def get_weeks():
    user_id = request.current_user['user_id']
    user_data = data_store.get_user_data(user_id)
    
    month_id = request.args.get('month_id')
    if month_id:
        # 获取指定月份的所有周计划
        weeks = {k: v for k, v in user_data['weeks'].items() if v.get('month_id') == month_id}
        return jsonify({'code': 200, 'data': weeks})
    
    week_id = request.args.get('week_id')
    if week_id:
        week = user_data['weeks'].get(week_id)
        if week:
            return jsonify({'code': 200, 'data': week})
        return jsonify({'code': 404, 'message': '周计划不存在'}), 404
    
    return jsonify({'code': 200, 'data': user_data['weeks']})

@app.route('/fly_month_plan/api/weeks', methods=['POST'])
@verify_token
def create_week():
    user_id = request.current_user['user_id']
    data = request.json
    
    week_id = data.get('week_id') or str(uuid.uuid4())
    month_id = data.get('month_id', datetime.now().strftime('%Y-%m'))
    description = data.get('description', '')
    checklist = data.get('checklist', [])
    completed = data.get('completed', False)
    
    user_data = data_store.get_user_data(user_id)
    user_data['weeks'][week_id] = {
        'id': week_id,
        'month_id': month_id,
        'description': description,
        'checklist': checklist,
        'completed': completed,
        'created_at': datetime.now().isoformat(),
        'updated_at': datetime.now().isoformat()
    }
    
    data_store.save_data(user_id)
    return jsonify({'code': 200, 'message': '周计划创建成功', 'data': user_data['weeks'][week_id]})

@app.route('/fly_month_plan/api/weeks/<week_id>', methods=['PUT'])
@verify_token
def update_week(week_id):
    user_id = request.current_user['user_id']
    data = request.json
    
    user_data = data_store.get_user_data(user_id)
    if week_id not in user_data['weeks']:
        return jsonify({'code': 404, 'message': '周计划不存在'}), 404
    
    week = user_data['weeks'][week_id]
    if 'description' in data:
        week['description'] = data['description']
    if 'checklist' in data:
        week['checklist'] = data['checklist']
    if 'completed' in data:
        week['completed'] = data['completed']
    week['updated_at'] = datetime.now().isoformat()
    
    data_store.save_data(user_id)
    return jsonify({'code': 200, 'message': '周计划更新成功', 'data': week})

@app.route('/fly_month_plan/api/weeks/<week_id>', methods=['DELETE'])
@verify_token
def delete_week(week_id):
    user_id = request.current_user['user_id']
    user_data = data_store.get_user_data(user_id)
    
    if week_id in user_data['weeks']:
        del user_data['weeks'][week_id]
        data_store.save_data(user_id)
        return jsonify({'code': 200, 'message': '周计划删除成功'})
    
    return jsonify({'code': 404, 'message': '周计划不存在'}), 404

# 获取当前用户信息
@app.route('/fly_month_plan/api/user/info', methods=['GET'])
@verify_token
def get_user_info():
    return jsonify({'code': 200, 'data': request.current_user})

if __name__ == '__main__':
    app.run(
        host=config['server']['host'],
        port=config['server']['port'],
        debug=config['server']['debug']
    )