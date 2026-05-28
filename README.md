# 月周计划管理系统

一个基于Python Flask开发的月计划和周计划管理系统，集成fly_user_center用户认证服务，提供简洁高效的目标管理功能。

## 功能特点

- **月计划管理**: 制定月度目标，记录完成情况
- **周计划管理**: 细化每周任务，使用清单管理
- **用户认证**: 集成fly_user_center，安全可靠
- **数据持久化**: 用户数据独立存储，实时同步到磁盘
- **响应式设计**: 支持桌面和移动设备

## 技术栈

- **后端**: Python Flask
- **前端**: HTML5 + JavaScript + CoreUI
- **认证**: fly_user_center集成
- **数据存储**: JSON文件存储
- **配置**: YAML配置文件

## 项目结构

```
fly_month_plan/
├── app.py                 # Flask主应用
├── config.yml            # 配置文件
├── requirements.txt      # Python依赖
├── simple_api.txt        # API接口文档
├── index.html           # 项目说明页面
├── plan.html            # 计划管理主页面
├── plan.js              # 前端交互逻辑
└── data/                # 用户数据存储目录
    └── {user_id}.json   # 用户数据文件
```

## 快速开始

### 1. 安装依赖

```bash
pip install -r requirements.txt
```

### 2. 配置服务

编辑 `config.yml` 文件：

```yaml
fly_user_center:
  domain: "http://localhost:5001"  # 修改为您的fly_user_center地址
```

### 3. 启动服务

```bash
python app.py
```

服务将在 `http://localhost:5000` 启动

### 4. 访问应用

- 项目首页: http://localhost:5000/
- 计划管理: http://localhost:5000/fly_month_plan

## 使用说明

### 用户登录

1. 访问首页 http://localhost:5000/
2. 点击"登录系统"按钮
3. 使用fly_user_center账户登录
4. 登录成功后点击"进入系统"

### 月计划管理

1. 在计划管理页面，上方区域可以编辑月计划描述
2. 右侧可以记录月计划的完成情况
3. 使用月份切换按钮查看不同月份的计划

### 周计划管理

1. 点击"添加周计划"按钮创建新的周计划
2. 填写周计划描述和任务清单
3. 可以为每个任务设置完成状态
4. 可以标记整个周计划为已完成

## API接口

详细的API接口文档请查看 `simple_api.txt` 文件。

## 数据存储

- 用户数据存储在 `data/` 目录下
- 每个用户有独立的JSON文件
- 数据格式：
  ```json
  {
    "months": {
      "2024-01": {
        "description": "本月计划描述",
        "completion_record": "完成情况记录"
      }
    },
    "weeks": {
      "week_id": {
        "month_id": "2024-01",
        "description": "周计划描述",
        "checklist": [{"text": "任务1", "completed": false}],
        "completed": false
      }
    }
  }
  ```

## 配置说明

### 服务器配置

```yaml
server:
  host: 127.0.0.1      # 监听地址
  port: 5000          # 监听端口
  debug: true         # 调试模式
```

### 用户中心配置

```yaml
fly_user_center:
  domain: "http://localhost:5001"  # fly_user_center服务地址
  api_base: "/fly_user_center/api/third_party"  # API基础路径
```

### 数据存储配置

```yaml
data:
  directory: "data"   # 数据存储目录
  auto_save: true    # 自动保存到磁盘
```

## 开发说明

### 运行环境

- Python 3.7+
- Flask 2.3.3
- 需要运行fly_user_center服务

### 开发模式

```bash
python app.py
```

服务将以调试模式运行，支持热重载

## 注意事项

1. 确保fly_user_center服务正常运行
2. 检查config.yml中的配置是否正确
3. 首次运行会自动创建data目录
4. 用户数据按用户ID分文件存储，互不干扰

## 技术支持

如遇到问题，请检查：
- fly_user_center服务是否正常运行
- 配置文件中的地址和端口是否正确
- 网络连接是否正常
- 浏览器控制台是否有错误信息