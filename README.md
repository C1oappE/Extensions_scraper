# 电商商品采集器

一个支持多平台的统一商品信息采集浏览器扩展，能够自动识别电商平台并提取商品信息。

## 📋 功能特性

- **多平台支持**：集成6大主流电商平台
  - 🛍️ AliExpress (速卖通)
  - 📦 Amazon (亚马逊)
  - 🎯 Temu
  - 🎵 TikTok Shop
  - 🏪 Walmart (沃尔玛)
  - 🛒 Shopify (独立站)

- **智能识别**：自动识别当前访问的电商平台
- **统一界面**：所有平台使用同一个操作界面
- **一键采集**：自动提取商品信息并保存到数据库
- **数据完整**：提取商品标题、价格、图片、变体、描述等完整信息

## 🚀 安装方法

### 开发模式安装

1. 打开Chrome浏览器
2. 访问 `chrome://extensions/`
3. 开启右上角的"开发者模式"
4. 点击"加载已解压的扩展程序"
5. 选择 `unified_scraper` 文件夹
6. 完成安装

## 📖 使用说明

### 基本使用流程

1. **访问商品页面**
   - 打开任意支持的电商平台的商品详情页

2. **打开插件**
   - 点击浏览器工具栏中的插件图标
   - 插件会自动识别当前平台并显示对应图标

3. **配置信息**
   - 输入用户名（首次使用）
   - 选择商品类型
   - 这些设置会自动保存

4. **提取数据**
   - 点击"提取并保存商品信息"按钮
   - 等待提取完成
   - 数据会自动保存到配置的数据库

5. **查看数据（可选）**
   - 点击"查看JSON数据"按钮
   - 可以预览和复制JSON格式的数据

### 设置选项

访问扩展的选项页面可以进行以下设置：

- **默认用户名**：设置采集数据的默认用户
- **默认商品类型**：设置默认的商品分类
- **测试连接**：测试与数据库服务器的连接

## 🗂️ 项目结构

```
unified_scraper/
├── manifest.json          # 扩展配置文件
├── background.js          # 后台服务脚本
├── popup.html             # 弹出窗口界面
├── popup.js               # 弹出窗口逻辑
├── options.html           # 选项页面界面
├── options.js             # 选项页面逻辑
├── platforms/             # 各平台采集脚本
│   ├── aliexpress.js     # AliExpress采集器
│   ├── amazon.js         # Amazon采集器
│   ├── temu.js           # Temu采集器
│   ├── tiktok.js         # TikTok Shop采集器
│   └── walmart.js        # Walmart采集器
└── icons/                 # 图标资源
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

## 🔧 技术实现

### 平台识别机制

插件通过URL模式匹配自动识别当前访问的电商平台：

```javascript
- AliExpress: aliexpress.com/*
- Amazon:     amazon.com/*/dp/*
- Temu:       temu.com/*
- TikTok:     tiktok.com/shop/*
- Walmart:    walmart.com/ip/*
```

### 数据提取流程

1. **Content Script注入**
   - 根据URL匹配，自动注入对应平台的content script
   - 每个平台有独立的数据提取逻辑

2. **信息提取**
   - 商品标题
   - 商品价格
   - 商品图片（最多6张）
   - 商品变体（颜色、尺寸、样式等）
   - 商品描述
   - 供应商信息
   - 分类标签

3. **数据保存**
   - 通过background script发送到API服务器
   - 使用统一的数据格式
   - 支持跨域请求

## 🌐 API接口

### 服务器地址
```
https://data.softwared.top
```

### 主要端点

- **保存商品数据**
  ```
  POST /prod/api/v1/browser-plugins
  ```

- **获取平台列表**
  ```
  GET /prod/api/v1/platform
  ```

- **获取分类列表**
  ```
  GET /prod/api/v1/category
  ```

- **查询用户信息**
  ```
  GET /prod/api/v1/user?username={username}
  ```

## 📊 数据格式

提取的商品数据使用以下格式：

```json
{
  "title": "商品标题",
  "handle": "商品slug",
  "body_html": "商品描述HTML",
  "vendor": "供应商",
  "domain": "平台域名",
  "platform": 1,
  "cid": 1,
  "price": 99.99,
  "user_id": 1,
  "task_id": 0,
  "type": 4,
  "images": [
    {
      "id": 123456789,
      "position": 1,
      "src": "https://..."
    }
  ],
  "options": [
    {
      "name": "COLOR",
      "position": 1,
      "values": ["Red", "Blue"]
    }
  ],
  "variants": [
    {
      "title": "Red / Small",
      "option1": "Red",
      "option2": "Small",
      "price": "99.99",
      "position": 1
    }
  ],
  "tags": ["tag1", "tag2"],
  "category": ["category1"]
}
```

## 🛠️ 开发指南

### 添加新平台支持

1. 在 `platforms/` 目录下创建新的content script
2. 在 `manifest.json` 中添加content script配置
3. 在 `popup.js` 中的 `PLATFORMS` 对象添加平台配置
4. 实现平台特定的数据提取逻辑

### 调试技巧

- 打开开发者工具查看Console日志
- 使用 `chrome://extensions/` 查看扩展状态
- 检查background script的service worker日志
- 使用"查看JSON数据"功能验证提取的数据

## 📝 版本历史

### v1.0.0 (2025-10-17)
- ✨ 首次发布
- 支持5大电商平台
- 统一的操作界面
- 自动平台识别
- 完整的商品信息提取

## 🤝 贡献指南

欢迎提交Issue和Pull Request！

## 📄 许可证

本项目仅供学习和研究使用。

## ⚠️ 免责声明

- 本工具仅用于学习和研究目的
- 使用本工具时请遵守各电商平台的服务条款
- 请勿用于商业目的或大规模数据采集
- 使用者需自行承担使用本工具的风险

## 📧 联系方式

如有问题或建议，请通过以下方式联系：

- 提交GitHub Issue
- 发送邮件至项目维护者

---

**Happy Scraping! 🎉**

