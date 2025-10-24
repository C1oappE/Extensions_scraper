// Background service worker for unified scraper

console.log('🚀 电商商品采集器后台服务已启动');

// 监听扩展安装事件
chrome.runtime.onInstalled.addListener((details) => {
    console.log('扩展已安装/更新:', details.reason);
    
    if (details.reason === 'install') {
        // 首次安装时的初始化
        chrome.storage.sync.set({
            username: '',
            selectedCategoryId: '',
            selectedCategoryName: ''
        });
        
        console.log('✅ 初始化完成');
    }
});

// 监听来自content scripts的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    console.log('📨 收到消息:', request.action);
    
    // 保存到数据库
    if (request.action === 'saveToDatabase') {
        handleSaveToDatabase(request.data)
            .then(result => sendResponse({ success: true, data: result }))
            .catch(error => sendResponse({ success: false, error: error.message }));
        return true; // 保持消息通道开放
    }
    
    // 测试连接
    if (request.action === 'testConnection') {
        testServerConnection()
            .then(result => sendResponse(result))
            .catch(error => sendResponse({ success: false, error: error.message }));
        return true;
    }
    
    // 获取平台ID
    if (request.action === 'getPlatformId') {
        getPlatformId(request.platformName)
            .then(platformId => sendResponse({ success: true, platformId }))
            .catch(error => sendResponse({ success: false, error: error.message }));
        return true;
    }
    
    // 获取用户ID
    if (request.action === 'getUserId') {
        getUserId(request.username)
            .then(userId => sendResponse({ success: true, userId }))
            .catch(error => sendResponse({ success: false, error: error.message }));
        return true;
    }
    
    // 通过Token获取用户ID
    if (request.action === 'getUserIdByToken') {
        getUserIdByToken(request.token)
            .then(userId => sendResponse({ success: true, userId }))
            .catch(error => sendResponse({ success: false, error: error.message }));
        return true;
    }
});

// 保存到数据库
async function handleSaveToDatabase(data) {
    try {
        console.log('💾 开始保存数据到数据库...');
        
        const apiUrl = 'https://data.softwared.top/prod/api/v1/browser-plugins';
        
        console.log('📤 发送请求到:', apiUrl);
        console.log('📦 数据:', data);
        
        const response = await fetch(apiUrl, {
            method: 'POST',
            mode: 'cors',
            cache: 'no-cache',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data)
        });
        
        console.log('📡 响应状态:', response.status);
        
        if (!response.ok) {
            const errorText = await response.text();
            console.error('❌ 保存失败:', errorText);
            throw new Error(`HTTP ${response.status}: ${errorText}`);
        }
        
        const result = await response.json();
        console.log('✅ 保存成功:', result);
        
        // 显示成功通知
        chrome.notifications.create({
            type: 'basic',
            iconUrl: 'icons/icon128.png',
            title: '保存成功',
            message: '商品数据已成功保存到数据库'
        });
        
        return result;
        
    } catch (error) {
        console.error('❌ 保存到数据库失败:', error);
        
        // 显示错误通知
        chrome.notifications.create({
            type: 'basic',
            iconUrl: 'icons/icon128.png',
            title: '保存失败',
            message: error.message
        });
        
        throw error;
    }
}

// 测试服务器连接
async function testServerConnection() {
    try {
        console.log('🔍 测试服务器连接...');
        
        const response = await fetch('https://data.softwared.top/prod/api/v1/platform', {
            method: 'GET',
            mode: 'cors',
            cache: 'no-cache'
        });
        
        if (response.ok) {
            const data = await response.json();
            console.log('✅ 服务器连接成功:', data);
            return { success: true, data };
        } else {
            console.log('❌ 服务器连接失败:', response.status);
            return { success: false, error: `HTTP ${response.status}` };
        }
    } catch (error) {
        console.error('❌ 服务器连接异常:', error);
        return { success: false, error: error.message };
    }
}

// 获取平台ID
async function getPlatformId(platformName) {
    try {
        console.log('🔍 查询平台ID:', platformName);
        
        // 平台名称映射
        const platformMap = {
            'aliexpress': 'Aliexpress',
            'amazon': 'Amazon',
            'temu': 'Temu',
            'tiktok': 'TikTok',
            'walmart': 'Walmart',
            'shopify': 'Shopify'
        };
        
        const apiPlatformName = platformMap[platformName.toLowerCase()] || platformName;
        
        const response = await fetch('https://data.softwared.top/prod/api/v1/platform', {
            method: 'GET',
            mode: 'cors',
            cache: 'no-cache'
        });
        
        if (response.ok) {
            const data = await response.json();
            if (data.code === 200 && data.data) {
                const platform = data.data.find(p => 
                    p.platform_name === apiPlatformName && p.status === 1
                );
                
                if (platform) {
                    console.log(`✅ 找到平台ID: ${platform.id} (${platform.platform_name})`);
                    return platform.id;
                }
            }
        }
        
        // 如果API查询失败，返回默认值
        const defaultIds = {
            'aliexpress': 7,
            'amazon': 3,
            'temu': 5,
            'tiktok': 8,
            'walmart': 6,
            'shopify': 1
        };
        
        const defaultId = defaultIds[platformName.toLowerCase()] || 1;
        console.log(`⚠️ 使用默认平台ID: ${defaultId}`);
        return defaultId;
        
    } catch (error) {
        console.error('❌ 获取平台ID失败:', error);
        return 1; // 默认返回1
    }
}

// 获取用户ID
async function getUserId(username) {
    try {
        console.log('🔍 查询用户ID:', username);
        
        if (!username) {
            console.warn('⚠️ 用户名为空');
            return 0;
        }
        
        const response = await fetch(`https://data.softwared.top/prod/api/v1/user/name/${encodeURIComponent(username)}`, {
            method: 'GET',
            mode: 'cors',
            cache: 'no-cache'
        });
        
        if (response.ok) {
            const data = await response.json();
            if (data.code === 200 && data.data && data.data.id) {
                console.log(`✅ 找到用户ID: ${data.data.id} (${username})`);
                return data.data.id;
            }
        }
        
        console.warn(`⚠️ 未找到用户"${username}"，返回默认ID: 0`);
        return 0;
        
    } catch (error) {
        console.error('❌ 获取用户ID失败:', error);
        return 0;
    }
}

// 通过Token获取用户ID
async function getUserIdByToken(token) {
    try {
        console.log('🔍 通过Token查询用户ID...');
        console.log('Token:', token);
        
        if (!token) {
            console.warn('⚠️ Token为空');
            throw new Error('Token未设置');
        }
        
        const url = `https://data.softwared.top/prod/api/v1/token_userid?token=${token}`;
        console.log('请求URL:', url);
        
        const response = await fetch(url, {
            method: 'GET',
            mode: 'cors',
            cache: 'no-cache',
            headers: {
                'Accept': 'application/json'
            }
        });
        
        console.log('API响应状态:', response.status);
        
        if (response.ok) {
            const data = await response.json();
            console.log('API响应数据:', data);
            
            if (data.code === 200 && data.data && data.data.id) {
                const userId = data.data.id;
                console.log('✅ 通过Token成功获取用户ID:', userId);
                return userId;
            } else {
                console.warn('⚠️ Token无效或已过期:', data.message);
                throw new Error(data.message || 'Token验证失败');
            }
        } else {
            const errorText = await response.text();
            console.error('❌ API请求失败:', response.status, errorText);
            throw new Error(`Token验证失败: HTTP ${response.status}`);
        }
        
    } catch (error) {
        console.error('❌ 查询用户ID失败:', error);
        throw error;
    }
}

// 监听标签页更新
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.status === 'complete' && tab.url) {
        console.log('🔄 标签页已更新:', tab.url);
    }
});

console.log('✅ 后台服务初始化完成');

