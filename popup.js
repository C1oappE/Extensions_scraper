// 平台配置
const PLATFORMS = {
    aliexpress: {
        name: 'AliExpress',
        icon: '🛍️',
        color: '#ff4747',
        urlPatterns: ['aliexpress.com', 'aliexpress.us'],
        productUrlPattern: /aliexpress\.(com|us)/i
    },
    amazon: {
        name: 'Amazon',
        icon: '📦',
        color: '#FF9900',
        urlPatterns: ['amazon.com'],
        productUrlPattern: /amazon\.com.*\/dp\//i
    },
    temu: {
        name: 'Temu',
        icon: '🎯',
        color: '#ff6b00',
        urlPatterns: ['temu.com'],
        productUrlPattern: /temu\.com/i
    },
    tiktok: {
        name: 'TikTok Shop',
        icon: '🎵',
        color: '#000000',
        urlPatterns: ['tiktok.com'],
        productUrlPattern: /tiktok\.com\/shop/i
    },
    walmart: {
        name: 'Walmart',
        icon: '🏪',
        color: '#0071ce',
        urlPatterns: ['walmart.com'],
        productUrlPattern: /walmart\.com\/ip\//i
    },
    shopify: {
        name: 'Shopify',
        icon: '🛒',
        color: '#96bf48',
        urlPatterns: ['/products/'],
        productUrlPattern: /\/products\/.+/i
    }
};

// 当前平台
let currentPlatform = null;
let currentTab = null;

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', async () => {
    console.log('Popup loaded');
    
    try {
        // 获取当前标签页
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        currentTab = tab;
        
        // 识别平台
        currentPlatform = detectPlatform(tab.url);
        
        if (currentPlatform) {
            console.log('当前平台:', currentPlatform.name);
            showSupportedPlatform();
            await initializePlatform();
        } else {
            console.log('不支持的平台');
            showUnsupportedPlatform();
        }
    } catch (error) {
        console.error('初始化失败:', error);
        showError('初始化失败: ' + error.message);
    }
});

// 识别平台
function detectPlatform(url) {
    // 先检查特定平台（优先级高）
    const specificPlatforms = ['aliexpress', 'amazon', 'temu', 'tiktok', 'walmart'];
    
    for (const key of specificPlatforms) {
        const platform = PLATFORMS[key];
        if (platform.urlPatterns.some(pattern => url.includes(pattern))) {
            // 进一步检查是否是商品页面
            if (platform.productUrlPattern.test(url)) {
                return { key, ...platform };
            }
            // 如果匹配域名但不是商品页面，仍返回平台但标记为非商品页
            return { key, ...platform, isProductPage: false };
        }
    }
    
    // 最后检查Shopify（通用规则，优先级低）
    if (PLATFORMS.shopify.productUrlPattern.test(url)) {
        // 额外检查：确认页面中有Shopify特征
        return { key: 'shopify', ...PLATFORMS.shopify };
    }
    
    return null;
}

// 显示支持的平台界面
function showSupportedPlatform() {
    document.getElementById('supportedPlatform').style.display = 'block';
    document.getElementById('unsupportedPlatform').style.display = 'none';
    
    // 更新平台标识
    const badge = document.getElementById('platformBadge');
    badge.textContent = `${currentPlatform.icon} ${currentPlatform.name}`;
    badge.style.background = currentPlatform.color;
}

// 显示不支持的平台界面
function showUnsupportedPlatform() {
    document.getElementById('supportedPlatform').style.display = 'none';
    document.getElementById('unsupportedPlatform').style.display = 'block';
}

// 初始化平台
async function initializePlatform() {
    // 加载保存的设置
    await loadSettings();
    
    // 检查是否是商品页面
    if (currentPlatform.isProductPage === false) {
        showStatus('请在商品详情页使用本插件', 'warning');
        enableButtons(); // 即使不是商品页也启用按钮
        bindEvents();
        return;
    }
    
    // 测试服务器连接
    testServerConnection();
    
    // 直接启用按钮
    enableButtons();
    
    // 更新平台名称显示
    if (currentPlatform) {
        document.getElementById('platformName').textContent = PLATFORMS[currentPlatform.key].name;
    }
    
    // 更新用户名和类型显示
    updateUserAndCategory();
    
    // 绑定事件
    bindEvents();
    
    // 显示就绪状态
    showStatus('就绪，可以开始操作', 'success');
}

// 加载设置
async function loadSettings() {
    try {
        const result = await chrome.storage.sync.get(['userToken', 'selectedCategoryId', 'selectedCategoryName']);
        
        if (result.userToken) {
            document.getElementById('userTokenInput').value = result.userToken;
        }
        
        if (result.selectedCategoryId) {
            document.getElementById('categorySelect').value = result.selectedCategoryId;
        }
    } catch (error) {
        console.error('加载设置失败:', error);
    }
}

// 保存设置
async function saveSettings() {
    try {
        const userToken = document.getElementById('userTokenInput').value;
        const categoryId = document.getElementById('categorySelect').value;
        const categoryName = document.getElementById('categorySelect').selectedOptions[0]?.text || '';
        
        await chrome.storage.sync.set({
            userToken: userToken,
            selectedCategoryId: categoryId,
            selectedCategoryName: categoryName
        });
    } catch (error) {
        console.error('保存设置失败:', error);
    }
}

// 绑定事件
function bindEvents() {
    // 用户Token输入事件
    document.getElementById('userTokenInput').addEventListener('change', saveSettings);
    
    // 分类选择事件
    document.getElementById('categorySelect').addEventListener('change', saveSettings);
    
    // 提取并保存按钮
    document.getElementById('extractBtn').addEventListener('click', extractAndSaveProduct);
    
    // 查看JSON按钮
    document.getElementById('viewJsonBtn').addEventListener('click', viewJsonData);
    
    // 监听用户Token输入变化
    document.getElementById('userTokenInput').addEventListener('input', updateUserAndCategory);
    
    // 监听商品类型选择变化
    document.getElementById('categorySelect').addEventListener('change', updateUserAndCategory);
    
    // 复制JSON按钮
    document.getElementById('copyJsonBtn').addEventListener('click', copyJsonData);
}

// 测试服务器连接
async function testServerConnection() {
    try {
        const response = await fetch('https://data.softwared.top/prod/api/v1/platform', {
            method: 'GET',
            mode: 'cors',
            cache: 'no-cache'
        });
        
        if (response.ok) {
            document.getElementById('serverStatusInline').innerHTML = '📡 已连接';
            document.getElementById('serverStatusInline').style.color = '#90EE90';
        } else {
            document.getElementById('serverStatusInline').innerHTML = '📡 连接失败';
            document.getElementById('serverStatusInline').style.color = '#FFB6C1';
        }
    } catch (error) {
        document.getElementById('serverStatusInline').innerHTML = '📡 无法连接';
        document.getElementById('serverStatusInline').style.color = '#FFB6C1';
    }
}

// 更新用户Token和类型显示
function updateUserAndCategory() {
    const userToken = document.getElementById('userTokenInput').value;
    const categorySelect = document.getElementById('categorySelect');
    const categoryName = categorySelect.options[categorySelect.selectedIndex].text;
    
    // 只显示Token的前8个字符
    const displayToken = userToken ? (userToken.length > 8 ? userToken.substring(0, 8) + '...' : userToken) : '未输入';
    document.getElementById('userToken').textContent = displayToken;
    document.getElementById('categoryName').textContent = categoryName === '请选择商品类型' ? '未选择' : categoryName;
}

// 启用按钮
function enableButtons() {
    document.getElementById('extractBtn').disabled = false;
    document.getElementById('viewJsonBtn').disabled = false;
}

// 禁用按钮
function disableButtons() {
    document.getElementById('extractBtn').disabled = true;
    document.getElementById('viewJsonBtn').disabled = true;
}

// 提取并保存商品
async function extractAndSaveProduct() {
    try {
        // 验证输入
        const userToken = document.getElementById('userTokenInput').value.trim();
        const categoryId = document.getElementById('categorySelect').value;
        
        if (!userToken) {
            showStatus('请输入用户Token', 'error');
            return;
        }
        
        if (!categoryId) {
            showStatus('请选择商品类型', 'error');
            return;
        }
        
        // 保存设置
        await saveSettings();
        
        // 禁用按钮，显示加载状态
        disableButtons();
        document.getElementById('extractLoading').style.display = 'inline-block';
        document.getElementById('extractBtnText').textContent = '正在提取...';
        showStatus('正在提取商品数据...', 'info');
        
        // 发送消息到content script
        const response = await chrome.tabs.sendMessage(currentTab.id, {
            action: 'extractAndSaveProductData'
        });
        
        if (response && response.success) {
            showStatus('✓ 商品数据已成功保存到数据库！', 'success');
            
            // 更新商品信息显示
            if (response.data) {
                console.log('保存的数据:', response.data);
                updateProductInfoFromJson(response.data);
            }
        } else {
            const errorMsg = response?.error || '未知错误';
            showStatus('✗ 保存失败: ' + errorMsg, 'error');
        }
    } catch (error) {
        console.error('提取保存失败:', error);
        showStatus('✗ 操作失败: ' + error.message, 'error');
    } finally {
        // 恢复按钮状态
        enableButtons();
        document.getElementById('extractLoading').style.display = 'none';
        document.getElementById('extractBtnText').textContent = '📦 提取并保存商品信息';
    }
}

// 查看JSON数据
async function viewJsonData() {
    try {
        // 验证输入
        const userToken = document.getElementById('userTokenInput').value.trim();
        const categoryId = document.getElementById('categorySelect').value;
        
        if (!userToken) {
            showStatus('请输入用户Token', 'error');
            return;
        }
        
        if (!categoryId) {
            showStatus('请选择商品类型', 'error');
            return;
        }
        
        showStatus('正在加载商品数据...', 'info');
        
        // 发送消息到content script
        const response = await chrome.tabs.sendMessage(currentTab.id, {
            action: 'getProductDataForJson'
        });
        
        if (response && response.success && response.data) {
            const data = response.data;
            
            // 更新商品信息显示
            updateProductInfoFromJson(data);
            
            // 显示JSON数据
            const jsonArea = document.getElementById('jsonDisplayArea');
            const jsonContent = document.getElementById('jsonContent');
            
            jsonContent.textContent = JSON.stringify(data, null, 2);
            jsonArea.style.display = 'block';
            
            showStatus('商品数据已加载', 'success');
        } else {
            const errorMsg = response?.error || '未知错误';
            showStatus('加载失败: ' + errorMsg, 'error');
        }
    } catch (error) {
        console.error('加载数据失败:', error);
        showStatus('操作失败: ' + error.message, 'error');
    }
}

// 从JSON数据更新商品信息显示
function updateProductInfoFromJson(data) {
    // 更新标题
    const titleEl = document.getElementById('productTitle');
    if (data.title) {
        if (data.title.length > 30) {
            titleEl.textContent = data.title.substring(0, 30) + '...';
            titleEl.title = data.title;
        } else {
            titleEl.textContent = data.title;
        }
    }
    
    // 更新价格
    const priceEl = document.getElementById('productPrice');
    if (data.price) {
        priceEl.textContent = typeof data.price === 'number' ? `$${data.price.toFixed(2)}` : `$${data.price}`;
    }
    
    // 更新图片数量
    if (data.images && Array.isArray(data.images)) {
        document.getElementById('imageCount').textContent = data.images.length;
    }
    
    // 更新颜色数量（从options中提取）
    let colorCount = 0;
    if (data.options && Array.isArray(data.options)) {
        const colorOption = data.options.find(opt => opt.name && opt.name.toUpperCase() === 'COLOR');
        if (colorOption && colorOption.values) {
            colorCount = colorOption.values.length;
        }
    }
    document.getElementById('colorCount').textContent = colorCount;
    
    // 更新尺寸数量（从options中提取）
    let sizeCount = 0;
    if (data.options && Array.isArray(data.options)) {
        const sizeOption = data.options.find(opt => opt.name && opt.name.toUpperCase() === 'SIZE');
        if (sizeOption && sizeOption.values) {
            sizeCount = sizeOption.values.length;
        }
    }
    document.getElementById('sizeCount').textContent = sizeCount;
}

// 复制JSON数据
function copyJsonData() {
    const jsonContent = document.getElementById('jsonContent');
    const text = jsonContent.textContent;
    
    navigator.clipboard.writeText(text).then(() => {
        const copyBtn = document.getElementById('copyJsonBtn');
        const originalText = copyBtn.textContent;
        
        copyBtn.textContent = '✓ 已复制';
        copyBtn.style.background = '#28a745';
        
        setTimeout(() => {
            copyBtn.textContent = originalText;
            copyBtn.style.background = '#28a745';
        }, 2000);
    }).catch(err => {
        console.error('复制失败:', err);
        showStatus('复制失败', 'error');
    });
}

// 显示状态信息
function showStatus(message, type = 'info') {
    const statusEl = document.getElementById('status');
    statusEl.textContent = message;
    statusEl.className = `status ${type}`;
}

// 显示错误信息
function showError(message) {
    showStatus(message, 'error');
}

