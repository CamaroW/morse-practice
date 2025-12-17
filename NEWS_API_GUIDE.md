# 新闻内容获取指南

本应用支持从真实新闻源获取每日练习内容，目前已集成多种方案。

## 🎯 当前配置状态

### ✅ 方案2：BBC RSS（默认启用，推荐）
- **状态**：已启用，无需配置
- **来源**：BBC World News RSS
- **优点**：
  - 完全免费，无需注册
  - 真实的BBC新闻标题
  - 每天自动更新
  - 无请求限制
- **工作原理**：通过 `rss2json.com` 服务将BBC的RSS源转换为JSON格式

### ⚙️ 方案1：NewsAPI（可选）
- **状态**：默认关闭
- **来源**：NewsAPI.org
- **如何启用**：
  1. 访问 https://newsapi.org/ 免费注册
  2. 获取API密钥（免费版每天100次请求）
  3. 在 `app.js` 第37行，将 `useNewsAPI` 改为 `true`
  4. 在 `app.js` 第38行，替换 `YOUR_API_KEY_HERE` 为你的API密钥

```javascript
const useNewsAPI = true;  // 启用NewsAPI
const newsAPIKey = '你的API密钥';  // 填入真实密钥
```

### 🔄 方案3：备用内容池
- **状态**：自动触发
- **触发条件**：当上述API都不可用时
- **内容**：精选的20+条新闻风格英文句子

## 📊 运行状态监控

打开浏览器控制台（F12），查看日志：

- ✅ `成功从BBC RSS获取内容` - RSS方案成功
- ✅ `成功从NewsAPI获取BBC新闻` - NewsAPI方案成功
- ⚠️ `RSS服务暂时不可用` - RSS方案失败，尝试其他方案
- ⚠️ `API获取失败，使用备用内容` - 使用备用内容池

## 🌐 其他可用的新闻源

你可以修改 `app.js` 中的RSS源URL来使用其他新闻源：

### BBC其他频道
```javascript
// 科技新闻
const rssUrl = 'https://feeds.bbci.co.uk/news/technology/rss.xml';

// 商业新闻
const rssUrl = 'https://feeds.bbci.co.uk/news/business/rss.xml';

// 英国新闻
const rssUrl = 'https://feeds.bbci.co.uk/news/uk/rss.xml';
```

### 其他英文新闻源
```javascript
// CNN
const rssUrl = 'http://rss.cnn.com/rss/edition.rss';

// The Guardian
const rssUrl = 'https://www.theguardian.com/world/rss';

// Reuters
const rssUrl = 'https://www.reutersagency.com/feed/';
```

## 🔧 常见问题

### Q1: 为什么看不到BBC新闻？
**A**: 打开浏览器控制台（F12）查看日志，确认：
- 网络连接正常
- 没有被防火墙/广告拦截器阻止
- rss2json.com 服务可访问

### Q2: 如何确保每天内容不同？
**A**: 应用使用日期作为种子，从当天获取的新闻列表中选择。由于新闻每天更新，内容会自动变化。

### Q3: 可以指定只看某类新闻吗？
**A**: 可以！修改 `app.js` 第62行的 `rssUrl`，选择对应的RSS源即可。

### Q4: 内容中出现奇怪字符怎么办？
**A**: 代码中已包含HTML标签清理功能（第74行）。如果仍有问题，可以增强清理逻辑：

```javascript
appState.dailyContent = data.items[index].title
    .replace(/<[^>]*>/g, '')      // 移除HTML标签
    .replace(/&nbsp;/g, ' ')       // 替换空格实体
    .replace(/&amp;/g, '&')        // 替换&符号
    .replace(/&quot;/g, '"')       // 替换引号
    .trim();                       // 去除首尾空格
```

## 🚀 测试方法

1. 打开 `index.html`
2. 按 `F12` 打开控制台
3. 刷新页面
4. 查看控制台输出的新闻内容
5. 点击"开始练习"查看实际使用的内容

## 💡 推荐配置

**日常使用**：保持默认配置（RSS方案）即可，完全免费且稳定。

**高级用户**：可以同时启用NewsAPI作为备份，确保万无一失。

## 📝 更新日志

- 2025-12-16: 集成BBC RSS源，默认启用
- 2025-12-16: 支持NewsAPI备选方案
- 2025-12-16: 添加多层fallback机制
