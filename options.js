// Options page script

document.addEventListener('DOMContentLoaded', () => {
    console.log('选项页面已加载');
    
    // 加载保存的设置
    loadSettings();
    
    // 测试连接
    testConnection();
    
    // 绑定事件
    bindEvents();
});

// 加载设置
async function loadSettings() {
    try {
        const result = await chrome.storage.sync.get([
            'userToken',
            'selectedCategoryId',
            'selectedCategoryName'
        ]);
        
        if (result.userToken) {
            document.getElementById('userToken').value = result.userToken;
        }
        
        if (result.selectedCategoryId) {
            document.getElementById('defaultCategory').value = result.selectedCategoryId;
        }
        
        console.log('设置已加载:', result);
    } catch (error) {
        console.error('加载设置失败:', error);
        showStatus('加载设置失败: ' + error.message, 'error');
    }
}

// 保存设置
async function saveSettings() {
    try {
        const userToken = document.getElementById('userToken').value.trim();
        const categoryId = document.getElementById('defaultCategory').value;
        const categoryName = document.getElementById('defaultCategory').selectedOptions[0]?.text || '';
        
        console.log('准备保存设置:', {
            userToken: userToken,
            selectedCategoryId: categoryId,
            selectedCategoryName: categoryName
        });
        
        await chrome.storage.sync.set({
            userToken: userToken,
            selectedCategoryId: categoryId,
            selectedCategoryName: categoryName
        });
        
        console.log('✅ 设置已保存到chrome.storage.sync');
        showStatus('✓ 设置已成功保存', 'success');
    } catch (error) {
        console.error('保存设置失败:', error);
        showStatus('✗ 保存失败: ' + error.message, 'error');
    }
}

// 重置设置
async function resetSettings() {
    if (!confirm('确定要重置所有设置吗？')) {
        return;
    }
    
    try {
        await chrome.storage.sync.clear();
        
        document.getElementById('userToken').value = '';
        document.getElementById('defaultCategory').value = '';
        
        console.log('设置已重置');
        showStatus('✓ 设置已重置', 'success');
    } catch (error) {
        console.error('重置设置失败:', error);
        showStatus('✗ 重置失败: ' + error.message, 'error');
    }
}

// 测试连接
async function testConnection() {
    const statusEl = document.getElementById('connectionStatus');
    statusEl.textContent = '检查中...';
    statusEl.style.color = '#ffc107';
    
    try {
        const response = await fetch('https://data.softwared.top/prod/api/v1/platform', {
            method: 'GET',
            mode: 'cors',
            cache: 'no-cache'
        });
        
        if (response.ok) {
            const data = await response.json();
            statusEl.textContent = '✓ 已连接';
            statusEl.style.color = '#28a745';
            console.log('服务器连接成功:', data);
        } else {
            statusEl.textContent = '✗ 连接失败';
            statusEl.style.color = '#dc3545';
            console.error('服务器连接失败:', response.status);
        }
    } catch (error) {
        statusEl.textContent = '✗ 无法连接';
        statusEl.style.color = '#dc3545';
        console.error('服务器连接异常:', error);
    }
}

// 绑定事件
function bindEvents() {
    // 保存按钮
    document.getElementById('saveBtn').addEventListener('click', saveSettings);
    
    // 重置按钮
    document.getElementById('resetBtn').addEventListener('click', resetSettings);
    
    // 测试连接按钮
    document.getElementById('testConnectionBtn').addEventListener('click', () => {
        showStatus('正在测试连接...', 'success');
        testConnection();
    });
}

// 显示状态消息
function showStatus(message, type = 'success') {
    const statusEl = document.getElementById('statusMessage');
    statusEl.textContent = message;
    statusEl.className = `status-message ${type}`;
    statusEl.style.display = 'block';
    
    // 3秒后自动隐藏
    setTimeout(() => {
        statusEl.style.display = 'none';
    }, 3000);
}



