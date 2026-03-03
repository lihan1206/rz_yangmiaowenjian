# Yamiao (秧苗)

秧苗（Yamiao）是一个集文件版本控制、权限管理、协同编辑于一体的轻量级文件管理系统。

## 🛠 技术栈
- **Frontend**: React + TypeScript + Tailwind CSS + Lucide Icons
- **Backend**: FastAPI (Python) + SQLAlchemy (Async)
- **Database**: PostgreSQL 15
- **Storage**: MinIO (Object Storage)
- **Deployment**: Docker + Docker Compose

## 🚀 启动指南 (How to Run)
1. 确保已安装并启动 Docker Desktop。
2. 在项目根目录执行：
   ```bash
   docker compose up --build
   ```
3. 容器启动完成后，首次运行需要填充演示数据（管理员账号）：
   ```bash
   docker compose exec backend python seed.py
   ```

## 🔗 服务地址 (Services)
- **前端界面**: [http://localhost:3207](http://localhost:3207)
- **后端 API (\u63a5\u53e3\u6587\u6863)**: [http://localhost:8207/docs](http://localhost:8207/docs)
- **MinIO \u63a7\u5236\u53f0**: [http://localhost:9001](http://localhost:9001) (minioadmin / minioadminpassword)

## 🧪 测试账号
- **用户名**: `admin`
- **密码**: `123456`

---

## 🎨 项目亮点
- **100% 容器化**: 前后端及数据库一键拉起，环境无感。
- **现代化 UI**: 采用玻璃拟态 (Glassmorphism) 设计，响应式布局，平滑动画。
- **版本控制**: 物理文件存储于 MinIO，数据库记录多版本快照，支持追溯。
- **规范交付**: 严格遵守项目代码规范，文案全中文适配。
