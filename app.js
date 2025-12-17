// 应用状态
let appState = {
    currentMode: null,  // 'letterToMorse' 或 'morseToLetter'
    difficulty: 'lettersOnly',
    checkMode: 'highlight',
    dotKeys: '.gfdsa',
    dashKeys: '-hjkl;',
    slashKeys: '/',  // 斜杠键映射
    showFullTitle: false,  // 是否显示完整标题
    dailyContent: '',
    newsUrl: '',
    newsTimestamp: '',
    correctAnswer: '',
    userAnswer: '',
    completedModes: [],
    currentNewsIndex: 0,
    availableNews: []
};

// 练习历史存储（使用localStorage）
const PracticeHistory = {
    // 保存练习记录
    save(record) {
        const history = this.getAll();
        history.push({
            ...record,
            id: Date.now(),
            date: new Date().toISOString()
        });
        // 只保留最近100条记录
        if (history.length > 100) {
            history.shift();
        }
        localStorage.setItem('morseHistory', JSON.stringify(history));
    },
    
    // 获取所有记录
    getAll() {
        const data = localStorage.getItem('morseHistory');
        return data ? JSON.parse(data) : [];
    },
    
    // 获取今日记录
    getToday() {
        const today = new Date().toDateString();
        return this.getAll().filter(record => 
            new Date(record.date).toDateString() === today
        );
    },
    
    // 获取统计信息
    getStats() {
        const all = this.getAll();
        const total = all.length;
        const avgAccuracy = total > 0 
            ? all.reduce((sum, r) => sum + r.accuracy, 0) / total 
            : 0;
        return { total, avgAccuracy: Math.round(avgAccuracy) };
    }
};

// 练习进度追踪（按新闻标题存储）
const ProgressTracker = {
    // 保存进度
    saveProgress(newsTitle, mode, difficulty, checkMode, accuracy) {
        const progress = this.getAll();
        
        // 找到或创建该新闻的记录
        let newsRecord = progress.find(r => r.newsTitle === newsTitle);
        if (!newsRecord) {
            newsRecord = {
                newsTitle,
                records: {}
            };
            progress.push(newsRecord);
        }
        
        // 构建键：mode_difficulty_checkMode
        // mode: letterToMorse / morseToLetter
        // difficulty: lettersOnly / all
        // checkMode: highlight / realtime / submit
        const key = `${mode}_${difficulty}_${checkMode}`;
        
        // 只保存最高分
        if (!newsRecord.records[key] || newsRecord.records[key] < accuracy) {
            newsRecord.records[key] = accuracy;
        }
        
        localStorage.setItem('morseProgress', JSON.stringify(progress));
    },
    
    // 获取所有进度
    getAll() {
        const data = localStorage.getItem('morseProgress');
        return data ? JSON.parse(data) : [];
    },
    
    // 获取特定新闻的进度
    getByNews(newsTitle) {
        const progress = this.getAll();
        const newsRecord = progress.find(r => r.newsTitle === newsTitle);
        return newsRecord ? newsRecord.records : {};
    },
    
    // 检查是否完成（字母→摩斯有1个100% 且 摩斯→字母有1个100%）
    isCompleted(newsTitle) {
        const records = this.getByNews(newsTitle);
        
        // 检查字母→摩斯（左半部分）：列1和2
        let letterToMorseComplete = false;
        for (let difficulty of ['lettersOnly', 'all']) {
            for (let checkMode of ['highlight', 'realtime', 'submit']) {
                const key = `letterToMorse_${difficulty}_${checkMode}`;
                if (records[key] === 100) {
                    letterToMorseComplete = true;
                    break;
                }
            }
            if (letterToMorseComplete) break;
        }
        
        // 检查摩斯→字母（右半部分）：列3和4
        let morseToLetterComplete = false;
        for (let difficulty of ['lettersOnly', 'all']) {
            for (let checkMode of ['highlight', 'realtime', 'submit']) {
                const key = `morseToLetter_${difficulty}_${checkMode}`;
                if (records[key] === 100) {
                    morseToLetterComplete = true;
                    break;
                }
            }
            if (morseToLetterComplete) break;
        }
        
        return {
            letterToMorse: letterToMorseComplete,
            morseToLetter: morseToLetterComplete,
            both: letterToMorseComplete && morseToLetterComplete
        };
    }
};

// 初始化应用
document.addEventListener('DOMContentLoaded', function() {
    displayDate();
    loadDailyContent();
    loadPracticeStats();
    updateMainMenuNews(); // 更新主菜单的题目显示
});

// 显示当前日期
function displayDate() {
    const today = new Date();
    const dateStr = today.toLocaleDateString('zh-CN', { 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric',
        weekday: 'long'
    });
    document.getElementById('dateDisplay').textContent = dateStr;
}

// 获取每日内容（从新闻API）
async function loadDailyContent(forceNew = false) {
    try {
        // 方案1: 使用 NewsAPI（需要API密钥，免费版每天100次请求）
        // 注册地址: https://newsapi.org/
        const useNewsAPI = false; // 设置为true并填入API密钥后启用
        const newsAPIKey = 'YOUR_API_KEY_HERE'; // 在这里填入你的API密钥
        
        if (useNewsAPI && newsAPIKey !== 'YOUR_API_KEY_HERE') {
            try {
                const response = await fetch(
                    `https://newsapi.org/v2/top-headlines?sources=bbc-news&apiKey=${newsAPIKey}`
                );
                const data = await response.json();
                
                if (data.articles && data.articles.length > 0) {
                    appState.availableNews = data.articles.map(article => ({
                        title: article.title,
                        url: article.url,
                        timestamp: article.publishedAt
                    }));
                    selectNewsItem(forceNew);
                    console.log('✅ 成功从NewsAPI获取BBC新闻');
                    return;
                }
            } catch (apiError) {
                console.log('⚠️ NewsAPI暂时不可用:', apiError.message);
            }
        }
        
        // 方案2: 使用 RSS 转 JSON 服务（无需API密钥，推荐！）
        const useRSSFeed = true; // 推荐使用
        
        if (useRSSFeed) {
            try {
                // 使用 rss2json.com 服务将BBC RSS转为JSON
                const rssUrl = 'https://feeds.bbci.co.uk/news/world/rss.xml';
                const response = await fetch(
                    `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rssUrl)}`
                );
                const data = await response.json();
                
                if (data.status === 'ok' && data.items && data.items.length > 0) {
                    appState.availableNews = data.items.map(item => ({
                        title: item.title.replace(/<[^>]*>/g, ''),
                        url: item.link,
                        timestamp: item.pubDate
                    }));
                    selectNewsItem(forceNew);
                    console.log('✅ 成功从BBC RSS获取内容');
                    return;
                }
            } catch (rssError) {
                console.log('⚠️ RSS服务暂时不可用:', rssError.message);
            }
        }
        
        // 方案3: 备用内容池（当API不可用时）
        throw new Error('API不可用，使用备用内容');
        
    } catch (error) {
        console.log('⚠️ API获取失败，使用备用内容:', error.message);
        
        // 备用内容池 - 精选的真实新闻风格句子
        const dailyHeadlines = [
            "Scientists discover new method to combat climate change",
            "Technology breakthrough enables faster internet speeds",
            "Global leaders meet to discuss economic cooperation",
            "Medical research reveals promising treatment for disease",
            "Space exploration reaches new milestone with successful mission",
            "Renewable energy adoption accelerates across major cities",
            "Educational reform initiatives show positive results",
            "International sports championship draws record audience",
            "Cultural festival celebrates diversity and tradition",
            "Environmental conservation efforts yield encouraging outcomes",
            "Innovation in transportation promises cleaner commutes",
            "Archaeological findings shed light on ancient civilization",
            "Breakthrough in artificial intelligence transforms industry",
            "Wildlife protection program expands to new regions",
            "Community initiative brings neighbors together for common good",
            "Economic recovery shows signs of steady progress worldwide",
            "New study reveals benefits of sustainable agriculture practices",
            "International cooperation strengthens global security framework",
            "Advances in medicine offer hope for chronic disease patients",
            "Digital transformation reshapes traditional business models"
        ];
        
        appState.availableNews = dailyHeadlines.map(title => ({
            title,
            url: '',
            timestamp: ''
        }));
        selectNewsItem(forceNew);
    }
}

// 选择新闻条目
function selectNewsItem(forceNew = false) {
    if (!appState.availableNews || appState.availableNews.length === 0) return;
    
    let index;
    if (forceNew) {
        // 强制选择新的（下一题）
        appState.currentNewsIndex = (appState.currentNewsIndex + 1) % appState.availableNews.length;
        index = appState.currentNewsIndex;
    } else {
        // 基于日期选择
        const today = new Date();
        const dayOfYear = Math.floor((today - new Date(today.getFullYear(), 0, 0)) / 1000 / 60 / 60 / 24);
        index = dayOfYear % appState.availableNews.length;
        appState.currentNewsIndex = index;
    }
    
    const newsItem = appState.availableNews[index];
    appState.dailyContent = newsItem.title;
    appState.newsUrl = newsItem.url;
    appState.newsTimestamp = newsItem.timestamp;
    
    // 更新主菜单显示
    updateMainMenuNews();
    updateNavigationButtons();
}

// 开始练习
function startPractice(mode) {
    appState.currentMode = mode;
    
    // 显示设置面板
    document.getElementById('mainMenu').classList.add('hidden');
    document.getElementById('settingsPanel').classList.remove('hidden');
    
    // 根据模式显示/隐藏键盘映射设置
    if (mode === 'letterToMorse') {
        document.getElementById('keyMappingGroup').style.display = 'block';
    } else {
        document.getElementById('keyMappingGroup').style.display = 'none';
    }
}

// 确认设置并开始练习
function confirmSettings() {
    // 保存设置
    appState.difficulty = document.getElementById('difficultySelect').value;
    appState.checkMode = document.getElementById('checkModeSelect').value;
    appState.dotKeys = document.getElementById('dotKeys').value.toLowerCase();
    appState.dashKeys = document.getElementById('dashKeys').value.toLowerCase();
    appState.slashKeys = document.getElementById('slashKeys').value.toLowerCase();
    
    // 准备内容
    let content = appState.dailyContent;
    if (appState.difficulty === 'lettersOnly') {
        content = getLettersOnly(content);
    }
    
    // 根据模式设置正确答案
    if (appState.currentMode === 'letterToMorse') {
        appState.correctAnswer = textToMorse(content);
        document.getElementById('sourceText').innerHTML = content;
        document.getElementById('inputLabel').textContent = '输入摩斯电码：';
    } else {
        appState.correctAnswer = content.toUpperCase();
        const morseContent = textToMorse(content);
        document.getElementById('sourceText').textContent = morseContent;
        document.getElementById('inputLabel').textContent = '输入对应字母：';
    }
    
    // 添加新闻链接和时间戳
    displayNewsInfo();
    
    // 显示练习区域
    document.getElementById('settingsPanel').classList.add('hidden');
    document.getElementById('practiceArea').classList.remove('hidden');
    
    // 初始化输入区域
    const inputArea = document.getElementById('userInput');
    inputArea.value = '';
    inputArea.focus();
    
    // 清空实时反馈区域（防止上次的答案残留）
    const feedbackArea = document.getElementById('realtimeFeedback');
    feedbackArea.innerHTML = '';
    feedbackArea.style.display = 'none';
    
    // 设置键盘事件监听
    setupInputListener();
    
    // 如果是"实时显示答案"模式，立即显示初始答案
    if (appState.checkMode === 'realtime') {
        showRealtimeFeedback();
    }
    
    // 更新进度
    updateProgress();
}

// 设置输入监听器
function setupInputListener() {
    const inputArea = document.getElementById('userInput');
    
    // 清除之前的事件监听器
    const newInputArea = inputArea.cloneNode(true);
    inputArea.parentNode.replaceChild(newInputArea, inputArea);
    const input = document.getElementById('userInput');
    
    if (appState.currentMode === 'letterToMorse') {
        // 字母转摩斯：监听键盘事件，使用自定义映射
        input.addEventListener('keydown', handleMorseInput);
        input.readOnly = false;
    } else {
        // 摩斯转字母：正常输入，不使用映射
        input.addEventListener('input', handleTextInput);
        input.readOnly = false;
    }
}

// 处理摩斯电码输入（字母转摩斯模式）
function handleMorseInput(e) {
    const key = e.key.toLowerCase();
    const inputArea = document.getElementById('userInput');
    
    // 检查是否是点、划或斜杠的映射键
    if (appState.dotKeys.includes(key)) {
        e.preventDefault();
        insertTextAtCursor(inputArea, '.');
        appState.userAnswer = inputArea.value;
        if (appState.checkMode === 'realtime' || appState.checkMode === 'highlight') {
            showRealtimeFeedback();
        }
    } else if (appState.dashKeys.includes(key)) {
        e.preventDefault();
        insertTextAtCursor(inputArea, '-');
        appState.userAnswer = inputArea.value;
        if (appState.checkMode === 'realtime' || appState.checkMode === 'highlight') {
            showRealtimeFeedback();
        }
    } else if (appState.slashKeys.includes(key)) {
        e.preventDefault();
        insertTextAtCursor(inputArea, '/');
        appState.userAnswer = inputArea.value;
        if (appState.checkMode === 'realtime' || appState.checkMode === 'highlight') {
            showRealtimeFeedback();
        }
    } else if (key === 'enter') {
        e.preventDefault();
        submitAnswer();
        return;
    } else if (key === ' ') {
        // 允许空格正常输入
        setTimeout(() => {
            appState.userAnswer = inputArea.value;
            if (appState.checkMode === 'realtime' || appState.checkMode === 'highlight') {
                showRealtimeFeedback();
            }
        }, 0);
    } else if (key === 'backspace' || key === 'delete' || key.startsWith('arrow')) {
        // 允许删除和方向键正常工作
        setTimeout(() => {
            appState.userAnswer = inputArea.value;
            if (appState.checkMode === 'realtime' || appState.checkMode === 'highlight') {
                showRealtimeFeedback();
            }
        }, 0);
    } else {
        // 其他键不处理
        e.preventDefault();
    }
}

// 在光标位置插入文本
function insertTextAtCursor(textarea, text) {
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const value = textarea.value;
    
    textarea.value = value.substring(0, start) + text + value.substring(end);
    textarea.selectionStart = textarea.selectionEnd = start + text.length;
    textarea.focus();
}

// 处理文本输入（摩斯转字母模式）
function handleTextInput(e) {
    const inputArea = document.getElementById('userInput');
    appState.userAnswer = inputArea.value.toUpperCase();
    
    // 同步更新textarea的值为大写
    if (inputArea.value !== appState.userAnswer) {
        const cursorPos = inputArea.selectionStart;
        inputArea.value = appState.userAnswer;
        inputArea.setSelectionRange(cursorPos, cursorPos);
    }
    
    // 实时检测
    if (appState.checkMode === 'realtime' || appState.checkMode === 'highlight') {
        showRealtimeFeedback();
    }
}

// 显示实时反馈
function showRealtimeFeedback() {
    if (appState.checkMode === 'highlight') {
        // 高亮模式：在原文上标色
        showHighlightFeedback();
    } else if (appState.checkMode === 'realtime') {
        // 显示答案模式：在下方显示完整对比
        showAnswerFeedback();
    }
    
    updateProgress();
}

// 高亮反馈模式（在原文上标色）
function showHighlightFeedback() {
    const sourceTextArea = document.getElementById('sourceText');
    const feedbackArea = document.getElementById('realtimeFeedback');
    
    // 根据模式决定如何比较
    if (appState.currentMode === 'letterToMorse') {
        // 字母转摩斯：比较摩斯码，在原文（字母）上标色
        highlightLettersForMorse();
    } else {
        // 摩斯转字母：比较字母，在原文（摩斯码）上标色
        highlightMorseForLetters();
    }
    
    feedbackArea.style.display = 'none';
}

// 字母转摩斯时：在原文字母上标色
function highlightLettersForMorse() {
    const sourceTextArea = document.getElementById('sourceText');
    const originalText = appState.currentMode === 'letterToMorse' 
        ? (appState.difficulty === 'lettersOnly' 
            ? getLettersOnly(appState.dailyContent) 
            : appState.dailyContent)
        : appState.correctAnswer;
    
    // 将用户输入的摩斯码按空格分割
    const userMorseCodes = appState.userAnswer.trim().split(' ').filter(code => code);
    const correctMorseCodes = appState.correctAnswer.split(' ').filter(code => code);
    
    let html = '';
    for (let i = 0; i < originalText.length; i++) {
        const char = originalText[i];
        const charMorse = morseCode[char.toUpperCase()];
        
        if (!charMorse) {
            // 不在摩斯码表中的字符（如空格）
            html += char;
            continue;
        }
        
        // 找到这是第几个有效字符
        let charIndex = 0;
        for (let j = 0; j < i; j++) {
            if (morseCode[originalText[j].toUpperCase()]) {
                charIndex++;
            }
        }
        
        // 判断用户输入的对应摩斯码是否正确
        let className = '';
        if (charIndex < userMorseCodes.length) {
            if (userMorseCodes[charIndex] === correctMorseCodes[charIndex]) {
                className = 'highlight-correct';
            } else {
                className = 'highlight-error';
            }
        }
        
        html += `<span class="${className}">${escapeHtml(char)}</span>`;
    }
    
    sourceTextArea.innerHTML = html;
}

// 摩斯转字母时：在原文摩斯码上标色
function highlightMorseForLetters() {
    const sourceTextArea = document.getElementById('sourceText');
    const morseCodes = appState.correctAnswer.split(' ').filter(code => code);
    const userLetters = appState.userAnswer.split('');
    const correctLetters = appState.correctAnswer.split('');
    
    // 显示摩斯码，根据用户输入的字母标色
    const morseContent = textToMorse(
        appState.difficulty === 'lettersOnly' 
            ? getLettersOnly(appState.dailyContent) 
            : appState.dailyContent
    );
    const morseArray = morseContent.split(' ');
    
    let html = '';
    for (let i = 0; i < morseArray.length; i++) {
        let className = '';
        if (i < userLetters.length) {
            // 比较用户输入的字母和正确字母
            if (userLetters[i] === correctLetters[i]) {
                className = 'highlight-correct';
            } else if (userLetters[i] !== '') {
                className = 'highlight-error';
            }
        }
        
        html += `<span class="${className}">${escapeHtml(morseArray[i])}</span>`;
        if (i < morseArray.length - 1) {
            html += ' ';
        }
    }
    
    sourceTextArea.innerHTML = html;
}

// 显示答案反馈模式（显示完整对比）
function showAnswerFeedback() {
    const sourceTextArea = document.getElementById('sourceText');
    const feedbackArea = document.getElementById('realtimeFeedback');
    
    // 恢复原文显示（不标色）
    if (appState.currentMode === 'letterToMorse') {
        const originalText = appState.difficulty === 'lettersOnly' 
            ? getLettersOnly(appState.dailyContent) 
            : appState.dailyContent;
        sourceTextArea.textContent = originalText;
    } else {
        sourceTextArea.textContent = textToMorse(
            appState.difficulty === 'lettersOnly' 
                ? getLettersOnly(appState.dailyContent) 
                : appState.dailyContent
        );
    }
    
    const comparison = compareInput(appState.userAnswer, appState.correctAnswer);
    
    let html = '<div class="feedback-chars">';
    comparison.forEach(item => {
        const className = item.status === 'correct' ? 'correct' : 
                         item.status === 'error' ? 'error' : 'pending';
        const displayChar = item.char === ' ' ? '&nbsp;' : escapeHtml(item.char);
        html += `<span class="${className}">${displayChar}</span>`;
    });
    html += '</div>';
    
    feedbackArea.innerHTML = html;
    feedbackArea.style.display = 'block';
}

// 更新进度显示
function updateProgress() {
    const accuracy = calculateAccuracy(appState.userAnswer, appState.correctAnswer);
    const progress = Math.min(appState.userAnswer.length, appState.correctAnswer.length);
    const total = appState.correctAnswer.length;
    
    document.getElementById('progressText').textContent = `${progress}/${total}`;
    document.getElementById('accuracyText').textContent = `${accuracy}%`;
}

// 提交答案
function submitAnswer() {
    const accuracy = calculateAccuracy(appState.userAnswer, appState.correctAnswer);
    const comparison = compareInput(appState.userAnswer, appState.correctAnswer);
    
    // 保存练习记录到localStorage
    PracticeHistory.save({
        mode: appState.currentMode,
        difficulty: appState.difficulty,
        content: appState.dailyContent,
        newsUrl: appState.newsUrl,
        userAnswer: appState.userAnswer,
        correctAnswer: appState.correctAnswer,
        accuracy: accuracy
    });
    
    // 保存进度追踪
    ProgressTracker.saveProgress(
        appState.dailyContent,
        appState.currentMode,
        appState.difficulty,
        appState.checkMode,
        accuracy
    );
    
    // 标记当前模式已完成
    if (!appState.completedModes.includes(appState.currentMode)) {
        appState.completedModes.push(appState.currentMode);
    }
    
    // 显示结果
    showResult(accuracy, comparison);
    
    // 立即更新进度按钮（即使在结果页面也更新，这样返回主菜单时就是最新的）
    updateProgressButton();
}

// 显示结果
function showResult(accuracy, comparison) {
    document.getElementById('practiceArea').classList.add('hidden');
    document.getElementById('resultPanel').classList.remove('hidden');
    
    let resultHTML = `
        <div class="result-summary">
            <h3>正确率: ${accuracy}%</h3>
            <p class="result-message">${accuracy === 100 ? '🎉 完美！全部正确！' : 
               accuracy >= 80 ? '👍 很好！继续加油！' : 
               accuracy >= 60 ? '💪 不错！还有进步空间！' : 
               '📚 多练习，你会进步的！'}</p>
        </div>
        
        <div class="result-details">
            <h4>详细对比：</h4>
            <div class="comparison-box">
                <div class="comparison-row">
                    <span class="label">正确答案：</span>
                    <span class="answer">${escapeHtml(appState.correctAnswer)}</span>
                </div>
                <div class="comparison-row">
                    <span class="label">你的答案：</span>
                    <span class="answer feedback-chars">
                        ${comparison.map(item => {
                            const className = item.status === 'correct' ? 'correct' : 
                                            item.status === 'error' ? 'error' : 'pending';
                            const displayChar = item.char === ' ' ? '&nbsp;' : escapeHtml(item.char);
                            return `<span class="${className}">${displayChar}</span>`;
                        }).join('')}
                    </span>
                </div>
            </div>
        </div>
    `;
    
    document.getElementById('resultContent').innerHTML = resultHTML;
}

// 加载下一题
async function loadNextQuestion() {
    // 检查是否已经是最后一题
    if (appState.currentNewsIndex >= appState.availableNews.length - 1) {
        return; // 最后一题，不执行
    }
    
    appState.currentNewsIndex = appState.currentNewsIndex + 1;
    const newsItem = appState.availableNews[appState.currentNewsIndex];
    appState.dailyContent = newsItem.title;
    appState.newsUrl = newsItem.url;
    appState.newsTimestamp = newsItem.timestamp;
    appState.completedModes = []; // 重置完成状态
    
    updateMainMenuNews(); // 更新主菜单显示
    updateNavigationButtons(); // 更新导航按钮状态
}

// 加载上一题
async function loadPreviousQuestion() {
    if (appState.currentNewsIndex <= 0) return;
    
    appState.currentNewsIndex = appState.currentNewsIndex - 1;
    const newsItem = appState.availableNews[appState.currentNewsIndex];
    appState.dailyContent = newsItem.title;
    appState.newsUrl = newsItem.url;
    appState.newsTimestamp = newsItem.timestamp;
    appState.completedModes = [];
    
    updateMainMenuNews();
    updateNavigationButtons();
}

// 更新导航按钮状态
function updateNavigationButtons() {
    const btnPrev = document.getElementById('btnPrevQuestion');
    const btnNext = document.querySelector('.btn-next-question');
    
    // 上一题按钮
    if (btnPrev) {
        if (appState.currentNewsIndex <= 0) {
            btnPrev.disabled = true;
            btnPrev.style.opacity = '0.5';
            btnPrev.style.cursor = 'not-allowed';
        } else {
            btnPrev.disabled = false;
            btnPrev.style.opacity = '1';
            btnPrev.style.cursor = 'pointer';
        }
    }
    
    // 下一题按钮
    if (btnNext) {
        if (appState.currentNewsIndex >= appState.availableNews.length - 1) {
            btnNext.disabled = true;
            btnNext.style.opacity = '0.5';
            btnNext.style.cursor = 'not-allowed';
        } else {
            btnNext.disabled = false;
            btnNext.style.opacity = '1';
            btnNext.style.cursor = 'pointer';
        }
    }
}

// 清空输入
function clearInput() {
    const inputArea = document.getElementById('userInput');
    inputArea.value = '';
    appState.userAnswer = '';
    
    // 恢复原文显示
    const sourceTextArea = document.getElementById('sourceText');
    if (appState.currentMode === 'letterToMorse') {
        const originalText = appState.difficulty === 'lettersOnly' 
            ? getLettersOnly(appState.dailyContent) 
            : appState.dailyContent;
        sourceTextArea.textContent = originalText;
    } else {
        sourceTextArea.textContent = textToMorse(
            appState.difficulty === 'lettersOnly' 
                ? getLettersOnly(appState.dailyContent) 
                : appState.dailyContent
        );
    }
    
    document.getElementById('realtimeFeedback').style.display = 'none';
    updateProgress();
    inputArea.focus();
}

// 返回主菜单
function backToMenu() {
    // 隐藏所有面板
    document.getElementById('settingsPanel').classList.add('hidden');
    document.getElementById('practiceArea').classList.add('hidden');
    document.getElementById('resultPanel').classList.add('hidden');
    
    // 显示主菜单
    document.getElementById('mainMenu').classList.remove('hidden');
    
    // 重置状态
    appState.userAnswer = '';
    const inputArea = document.getElementById('userInput');
    if (inputArea) {
        inputArea.value = '';
    }
    
    // 刷新统计信息
    loadPracticeStats();
}

// 返回设置面板
function backToSettings() {
    // 隐藏练习区域
    document.getElementById('practiceArea').classList.add('hidden');
    
    // 显示设置面板
    document.getElementById('settingsPanel').classList.remove('hidden');
    
    // 重置用户输入
    appState.userAnswer = '';
    const inputArea = document.getElementById('userInput');
    if (inputArea) {
        inputArea.value = '';
    }
}

// 显示新闻信息（链接和时间戳）
function displayNewsInfo() {
    const sourceTextArea = document.getElementById('sourceText');
    let infoHTML = '';
    
    // 添加新闻链接
    if (appState.newsUrl) {
        infoHTML += `<div class="news-info">
            <a href="${appState.newsUrl}" target="_blank" class="news-link" title="点击查看原文">
                🔗 查看新闻原文
            </a>`;
        
        // 添加时间戳
        if (appState.newsTimestamp) {
            const date = new Date(appState.newsTimestamp);
            const timeStr = date.toLocaleString('zh-CN', { 
                month: 'short', 
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
            infoHTML += `<span class="news-time">📅 ${timeStr}</span>`;
        }
        
        infoHTML += '</div>';
    }
    
    // 在sourceText容器后插入信息
    const container = sourceTextArea.parentElement;
    let infoDiv = container.querySelector('.news-info-container');
    if (!infoDiv) {
        infoDiv = document.createElement('div');
        infoDiv.className = 'news-info-container';
        container.insertBefore(infoDiv, sourceTextArea.nextSibling);
    }
    infoDiv.innerHTML = infoHTML;
}

// 加载练习统计
function loadPracticeStats() {
    const stats = PracticeHistory.getStats();
    const todayCount = PracticeHistory.getToday().length;
    
    // 在主菜单显示统计信息
    let statsDiv = document.getElementById('practiceStats');
    if (!statsDiv) {
        statsDiv = document.createElement('div');
        statsDiv.id = 'practiceStats';
        statsDiv.className = 'practice-stats';
        const mainMenu = document.getElementById('mainMenu');
        mainMenu.appendChild(statsDiv);
    }
    
    statsDiv.innerHTML = `
        <div class="stats-card">
            <h3>📊 练习统计</h3>
            <div class="stats-grid">
                <div class="stat-item">
                    <span class="stat-label">今日练习</span>
                    <span class="stat-value">${todayCount}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">总练习数</span>
                    <span class="stat-value">${stats.total}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">平均正确率</span>
                    <span class="stat-value">${stats.avgAccuracy}%</span>
                </div>
            </div>
            ${stats.total > 0 ? '<button class="btn-view-history" onclick="viewHistory()">查看历史记录</button>' : ''}
        </div>
    `;
}

// 查看历史记录
function viewHistory() {
    const history = PracticeHistory.getAll().reverse().slice(0, 20); // 最近20条
    
    let html = `
        <div class="history-header">
            <h2>📚 练习历史</h2>
            <p class="history-subtitle">最近20条记录</p>
        </div>
        <div class="history-list">
    `;
    
    history.forEach((record, index) => {
        const date = new Date(record.date);
        const dateStr = date.toLocaleString('zh-CN', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
        const modeText = record.mode === 'letterToMorse' ? '字母→摩斯' : '摩斯→字母';
        const difficultyText = record.difficulty === 'lettersOnly' ? '仅字母' : '全部';
        
        html += `
            <div class="history-item ${record.accuracy === 100 ? 'perfect' : ''}">
                <div class="history-header-row">
                    <span class="history-date">${dateStr}</span>
                    <span class="history-accuracy ${record.accuracy >= 80 ? 'good' : record.accuracy >= 60 ? 'ok' : 'poor'}">
                        ${record.accuracy}%
                    </span>
                </div>
                <div class="history-meta">
                    <span class="history-mode">${modeText}</span>
                    <span class="history-difficulty">${difficultyText}</span>
                </div>
                <div class="history-content">${escapeHtml(record.content)}</div>
                ${record.newsUrl ? `<a href="${record.newsUrl}" target="_blank" class="history-link">🔗 原文</a>` : ''}
            </div>
        `;
    });
    
    html += '</div>';
    
    // 创建模态框显示历史
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-content history-modal">
            <span class="close" onclick="this.parentElement.parentElement.remove()">&times;</span>
            ${html}
        </div>
    `;
    document.body.appendChild(modal);
    
    // 点击外部关闭
    modal.onclick = function(e) {
        if (e.target === modal) {
            modal.remove();
        }
    };
}

// 显示摩斯电码对照表
function showDictionary() {
    const dict = getMorseDictionary();
    const modal = document.getElementById('dictionaryModal');
    const content = document.getElementById('dictionaryContent');
    
    let html = '';
    
    // 字母
    html += '<div class="dict-section"><h3>字母 (A-Z)</h3><div class="dict-grid">';
    for (let char in dict.letters) {
        html += `<div class="dict-item"><span class="char">${char}</span><span class="morse">${dict.letters[char]}</span></div>`;
    }
    html += '</div></div>';
    
    // 数字
    html += '<div class="dict-section"><h3>数字 (0-9)</h3><div class="dict-grid">';
    for (let char in dict.numbers) {
        html += `<div class="dict-item"><span class="char">${char}</span><span class="morse">${dict.numbers[char]}</span></div>`;
    }
    html += '</div></div>';
    
    // 标点符号
    html += '<div class="dict-section"><h3>常用标点符号</h3><div class="dict-grid">';
    for (let char in dict.punctuation) {
        const displayChar = char === ' ' ? '(空格)' : char;
        html += `<div class="dict-item"><span class="char">${displayChar}</span><span class="morse">${dict.punctuation[char]}</span></div>`;
    }
    html += '</div></div>';
    
    content.innerHTML = html;
    modal.classList.remove('hidden');
}

// 关闭对照表
function closeDictionary() {
    document.getElementById('dictionaryModal').classList.add('hidden');
}

// 点击模态框外部关闭
window.onclick = function(event) {
    const modal = document.getElementById('dictionaryModal');
    if (event.target === modal) {
        closeDictionary();
    }
}

// HTML转义
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// 切换显示全文
function toggleFullTitle() {
    const checkbox = document.getElementById('toggleFullTitle');
    appState.showFullTitle = checkbox.checked;
    updateMainMenuNews();
}

// 更新主菜单的新闻显示
function updateMainMenuNews() {
    const titleEl = document.getElementById('newsTitle');
    const timestampEl = document.getElementById('newsTimestampDisplay');
    const linkEl = document.getElementById('newsLink');
    
    if (titleEl && appState.dailyContent) {
        const newsNumber = appState.currentNewsIndex + 1;
        let displayTitle = appState.dailyContent;
        
        // 如果不显示全文，只显示第一个单词
        if (!appState.showFullTitle) {
            const firstWord = appState.dailyContent.split(' ')[0];
            displayTitle = firstWord + '...';
        }
        
        titleEl.textContent = `#${newsNumber} ${displayTitle}`;
    }
    
    if (timestampEl && appState.newsTimestamp) {
        const date = new Date(appState.newsTimestamp);
        const timeStr = date.toLocaleString('zh-CN', { 
            month: 'short', 
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
        timestampEl.textContent = `📅 ${timeStr}`;
    } else if (timestampEl) {
        timestampEl.textContent = '';
    }
    
    if (linkEl && appState.newsUrl) {
        linkEl.href = appState.newsUrl;
        linkEl.style.display = 'inline-block';
    } else if (linkEl) {
        linkEl.style.display = 'none';
    }
    
    // 更新进度追踪按钮状态
    updateProgressButton();
}

// 更新进度追踪按钮的颜色状态
function updateProgressButton() {
    const completion = ProgressTracker.isCompleted(appState.dailyContent);
    const leftIcon = document.getElementById('progressIconLeft');
    const rightIcon = document.getElementById('progressIconRight');
    
    if (leftIcon) {
        // 强制重新渲染
        leftIcon.style.display = 'none';
        leftIcon.offsetHeight; // 触发重排
        leftIcon.style.display = '';
        
        if (completion.letterToMorse) {
            leftIcon.style.color = '#28a745'; // 绿色
            leftIcon.textContent = '✅';
        } else {
            leftIcon.style.color = '#999';
            leftIcon.textContent = '📊';
        }
    }
    
    if (rightIcon) {
        // 强制重新渲染
        rightIcon.style.display = 'none';
        rightIcon.offsetHeight; // 触发重排
        rightIcon.style.display = '';
        
        if (completion.morseToLetter) {
            rightIcon.style.color = '#28a745'; // 绿色
            rightIcon.textContent = '✅';
        } else {
            rightIcon.style.color = '#999';
            rightIcon.textContent = '📊';
        }
    }
}

// 显示进度追踪器
function showProgressTracker() {
    const records = ProgressTracker.getByNews(appState.dailyContent);
    
    // 构建表格HTML
    let html = `
        <div class="progress-tracker-header">
            <h2>📊 练习进度追踪</h2>
            <p class="tracker-subtitle">当前题目：${escapeHtml(appState.dailyContent)}</p>
        </div>
        
        <div class="progress-table-container">
            <table class="progress-table">
                <thead>
                    <tr>
                        <th></th>
                        <th colspan="2" class="header-letter-to-morse">字母→摩斯</th>
                        <th colspan="2" class="header-morse-to-letter">摩斯→字母</th>
                    </tr>
                    <tr>
                        <th></th>
                        <th>仅字母</th>
                        <th>所有文本</th>
                        <th>仅字母</th>
                        <th>所有文本</th>
                    </tr>
                </thead>
                <tbody>
    `;
    
    const checkModes = [
        { key: 'highlight', label: '实时高亮' },
        { key: 'realtime', label: '实时显示' },
        { key: 'submit', label: '统一报告' }
    ];
    
    for (let modeInfo of checkModes) {
        html += '<tr>';
        html += `<td class="row-label">${modeInfo.label}</td>`;
        
        // 字母→摩斯 - 仅字母
        const ltm_letters = records[`letterToMorse_lettersOnly_${modeInfo.key}`] || '-';
        html += `<td class="${ltm_letters === 100 ? 'cell-perfect' : ''}">${ltm_letters === '-' ? '-' : ltm_letters + '%'}</td>`;
        
        // 字母→摩斯 - 所有文本
        const ltm_all = records[`letterToMorse_all_${modeInfo.key}`] || '-';
        html += `<td class="${ltm_all === 100 ? 'cell-perfect' : ''}">${ltm_all === '-' ? '-' : ltm_all + '%'}</td>`;
        
        // 摩斯→字母 - 仅字母
        const mtl_letters = records[`morseToLetter_lettersOnly_${modeInfo.key}`] || '-';
        html += `<td class="${mtl_letters === 100 ? 'cell-perfect' : ''}">${mtl_letters === '-' ? '-' : mtl_letters + '%'}</td>`;
        
        // 摩斯→字母 - 所有文本
        const mtl_all = records[`morseToLetter_all_${modeInfo.key}`] || '-';
        html += `<td class="${mtl_all === 100 ? 'cell-perfect' : ''}">${mtl_all === '-' ? '-' : mtl_all + '%'}</td>`;
        
        html += '</tr>';
    }
    
    html += `
                </tbody>
            </table>
        </div>
        
        <div class="tracker-legend">
            <p><strong>完成条件：</strong>字母→摩斯（前2列）至少1个100% <strong>且</strong> 摩斯→字母（后2列）至少1个100%</p>
        </div>
    `;
    
    // 创建模态框
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-content progress-tracker-modal">
            <span class="close" onclick="this.parentElement.parentElement.remove()">&times;</span>
            ${html}
        </div>
    `;
    document.body.appendChild(modal);
    
    // 点击外部关闭
    modal.onclick = function(e) {
        if (e.target === modal) {
            modal.remove();
        }
    };
}
