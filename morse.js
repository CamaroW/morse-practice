// 摩斯电码字典
const morseCode = {
    // 字母
    'A': '.-',    'B': '-...',  'C': '-.-.',  'D': '-..',   'E': '.',
    'F': '..-.',  'G': '--.',   'H': '....',  'I': '..',    'J': '.---',
    'K': '-.-',   'L': '.-..',  'M': '--',    'N': '-.',    'O': '---',
    'P': '.--.',  'Q': '--.-',  'R': '.-.',   'S': '...',   'T': '-',
    'U': '..-',   'V': '...-',  'W': '.--',   'X': '-..-',  'Y': '-.--',
    'Z': '--..',
    
    // 数字
    '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-',
    '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
    
    // 常用标点符号
    '.': '.-.-.-',  ',': '--..--',  '?': '..--..',  "'": '.----.',
    '!': '-.-.--',  '/': '-..-.',   '(': '-.--.',   ')': '-.--.-',
    '&': '.-...',   ':': '---...',  ';': '-.-.-.',  '=': '-...-',
    '+': '.-.-.',   '-': '-....-',  '_': '..--.-',  '"': '.-..-.',
    '$': '...-..-', '@': '.--.-.',  ' ': '/'
};

// 反向映射：摩斯转字母
const morseToChar = {};
for (let char in morseCode) {
    morseToChar[morseCode[char]] = char;
}

// 将文本转换为摩斯电码
function textToMorse(text) {
    const words = text.split(' ');
    return words.map(word => 
        word.toUpperCase()
            .split('')
            .map(char => morseCode[char] || '')
            .filter(code => code !== '')
            .join(' ')
    ).filter(w => w).join(' / ');
}

// 将摩斯电码转换为文本
function morseToText(morse) {
    return morse
        .split(' ')
        .map(code => morseToChar[code] || '')
        .join('');
}

// 格式化显示摩斯电码（添加字符间隔）
function formatMorse(morse) {
    return morse;
}

// 获取所有字母（无标点）
function getLettersOnly(text) {
    return text.replace(/[^a-zA-Z0-9\s]/g, '');
}

// 验证摩斯电码格式
function isValidMorse(morse) {
    // 只允许 . - / 和空格
    return /^[.\-\/\s]*$/.test(morse);
}

// 获取摩斯电码字典分类
function getMorseDictionary() {
    const dict = {
        letters: {},
        numbers: {},
        punctuation: {}
    };
    
    for (let char in morseCode) {
        if (/[A-Z]/.test(char)) {
            dict.letters[char] = morseCode[char];
        } else if (/[0-9]/.test(char)) {
            dict.numbers[char] = morseCode[char];
        } else {
            dict.punctuation[char] = morseCode[char];
        }
    }
    
    return dict;
}

// 比较用户输入和正确答案（实时检测）
function compareInput(userInput, correctAnswer) {
    const result = [];
    
    // 永远以正确答案的长度为准，显示正确答案的字符
    for (let i = 0; i < correctAnswer.length; i++) {
        if (i >= userInput.length) {
            // 用户还没输入到这里
            result.push({ char: correctAnswer[i], status: 'pending' });
        } else if (userInput[i] === correctAnswer[i]) {
            // 用户输入正确
            result.push({ char: correctAnswer[i], status: 'correct' });
        } else {
            // 用户输入错误，但显示正确答案
            result.push({ char: correctAnswer[i], status: 'error' });
        }
    }
    
    // 如果用户输入超过了正确答案长度，额外的部分标记为错误
    if (userInput.length > correctAnswer.length) {
        for (let i = correctAnswer.length; i < userInput.length; i++) {
            result.push({ char: userInput[i], status: 'error' });
        }
    }
    
    return result;
}

// 计算准确率
function calculateAccuracy(userInput, correctAnswer) {
    if (!userInput || !correctAnswer) return 0;
    
    let correct = 0;
    const minLen = Math.min(userInput.length, correctAnswer.length);
    
    for (let i = 0; i < minLen; i++) {
        if (userInput[i] === correctAnswer[i]) {
            correct++;
        }
    }
    
    return Math.round((correct / correctAnswer.length) * 100);
}
