console.log('🚀 Amazon_scraper content.js 已加载!');
console.log('📍 当前URL:', window.location.href);

class AmazonProductScraper {
    constructor() {
        console.log('🎯 AmazonProductScraper 类已初始化');
        this.selectors = {
            title: [
                '#productTitle',
                'h1.a-size-large.product-title',
                'h1[data-automation-id="product-title"]'
            ],
            price: [
                '.a-price.a-price-now .a-offscreen',
                '.a-price.a-text-price .a-offscreen',
                '.a-price-whole',
                '[data-a-color="price"] .a-offscreen',
                '.a-price .a-offscreen'
            ],
            images: [
                '#landingImage',
                '#imgTagWrapperId img',
                '#main-image img',
                '.a-dynamic-image'
            ],
            thumbnails: [
                '#altImages .a-button-thumbnail img',
                '#imageBlock_feature_div img',
                '.imageThumbnail img'
            ],
            sizes: [
                '#variation_size_name .selection',
                '[data-defaultasin] [aria-labelledby*="size"] button',
                '.a-dropdown-container select[name*="size"] option',
                '#size_name .a-dropdown-link'
            ],
            colors: [
                '#variation_color_name .selection',
                '[data-defaultasin] [aria-labelledby*="color"] button',
                '.a-dropdown-container select[name*="color"] option',
                '#color_name .a-dropdown-link'
            ],
            badges: [
                '#acBadge_feature_div',
                '[data-component-type="s-messaging-widget"]',
                '.a-badge-text',
                '[aria-label*="Amazon\'s Choice"]',
                '[aria-label*="Best Seller"]'
            ],
            description: [
                '#feature-bullets ul',
                '#productDescription',
                '.a-unordered-list.a-vertical.a-spacing-mini',
                '[data-feature-name="featurebullets"]'
            ]
        };
        
        this.init();
    }
    
    init() {
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            console.log('收到消息:', request);
            
            if (request.action === 'scrapeProductData' || request.action === 'extractProductData') {
                this.scrapeData()
                    .then(data => sendResponse({ success: true, data }))
                    .catch(error => sendResponse({ success: false, error: error.message }));
                return true; // 保持消息通道开放
            }
            
            if (request.action === 'extractAndSaveProductData') {
                this.extractAndSaveData()
                    .then(data => sendResponse({ success: true, data }))
                    .catch(error => sendResponse({ success: false, error: error.message }));
                return true; // 保持消息通道开放
            }
            
            if (request.action === 'getProductDataForJson') {
                this.getProductDataForJson()
                    .then(data => sendResponse({ success: true, data }))
                    .catch(error => sendResponse({ success: false, error: error.message }));
                return true; // 保持消息通道开放
            }
            
            if (request.action === 'getProductInfo') {
                this.getProductInfo()
                    .then(data => sendResponse({ success: true, data }))
                    .catch(error => sendResponse({ success: false, error: error.message }));
                return true; // 保持消息通道开放
            }
            
            if (request.action === 'getCategoryList') {
                this.getCategoryList()
                    .then(data => sendResponse({ success: true, data }))
                    .catch(error => sendResponse({ success: false, error: error.message }));
                return true; // 保持消息通道开放
            }
            
            if (request.action === 'saveToDatabase') {
                this.saveToDatabase(request.data)
                    .then(result => sendResponse({ success: true, result }))
                    .catch(error => sendResponse({ success: false, error: error.message }));
                return true; // 保持消息通道开放
            }
            
        });
    }
    
    async extractAndSaveData() {
        try {
            console.log('开始提取并保存Amazon商品数据...');
            
            // 先提取数据
            const data = await this.scrapeData();
            
            // 然后保存到数据库
            await this.saveToDatabase(data);
            
            console.log('商品数据提取并保存完成');
            return data;
            
        } catch (error) {
            console.error('提取并保存数据失败:', error);
            throw error;
        }
    }
    
    async getPlatformId() {
        try {
            const response = await chrome.runtime.sendMessage({ 
                action: 'getPlatformId',
                platformName: 'Amazon'
            });
            
            if (response && response.success && response.platformId) {
                console.log('✅ 获取到Amazon平台ID:', response.platformId);
                return response.platformId;
            }
            
            console.warn('⚠️ 获取平台ID失败，使用默认值3');
            return 3;
        } catch (error) {
            console.error('❌ 获取平台ID异常:', error);
            return 3;
        }
    }
    
    async scrapeData() {
        try {
            console.log('开始抓取Amazon商品数据...');
            
            // 获取平台ID
            const platformId = await this.getPlatformId();
            
            // 记录当前URL，防止页面跳转
            const originalUrl = window.location.href;
            
            // 临时阻止页面导航
            this.preventNavigation();
            
            const title = this.extractTitle();
            const sizes = await this.extractSizes();
            const colors = await this.extractColors();
            const styles = await this.extractStyles();
            
            const price = this.extractPrice();
            const variants = this.generateVariants(sizes, colors, styles, price);
            const images = await this.extractImages();
            
            // 提取 tags
            const tagsString = this.extractTags();
            const tagsArray = tagsString ? tagsString.split(',').map(t => t.trim()) : [];
            
            // 从 tags 中提取 category（倒数第二个）
            let category = [];
            if (tagsArray.length >= 2) {
                category = [tagsArray[tagsArray.length - 2]];
            } else if (tagsArray.length === 1) {
                category = [tagsArray[0]];
            } else {
                const extractedCategory = this.extractCategory();
                if (extractedCategory) {
                    category = [extractedCategory];
                }
            }
            
            // 提取原价（Amazon通常没有原价显示，使用现价作为原价）
            const originalPrice = price || 0;
            
            const data = {
                title: title,
                handle: this.generateHandle(title),
                link: originalUrl,
                body_html: this.extractDescription(),
                price: price,
                original_price: originalPrice,  // 原价，如果没有则等于现价
                images: images,
                variants: variants,
                options: this.generateOptions(sizes, colors, styles),
                tags: tagsString,
                hot: this.extractHotStatus(),
                vendor: this.extractVendor(),
                domain: window.location.hostname,  // 提取域名，如amazon.com
                platform: platformId,  // 动态获取Amazon平台ID
                user_id: await this.getUserId(),  // 直接获取用户ID
                scraped_at: new Date().toISOString(),
                scraper_version: "1.0.0",
                // 为popup显示添加的字段
                category: category,  // 从 tags 中提取倒数第二个值
                imageCount: images ? images.length : 0,
                variantCount: variants ? variants.length : 0
            };
            
            console.log('抓取到的数据:', data);
            
            // 恢复页面导航
            this.restoreNavigation();
            
            // 验证必要字段
            if (!data.title) {
                throw new Error('无法获取商品标题');
            }
            
            if (!data.price) {
                console.warn('未能获取到价格信息');
            }
            
            // 不在这里保存，由extractAndSaveData统一处理
            return data;
            
        } catch (error) {
            console.error('数据抓取失败:', error);
            // 确保恢复导航
            this.restoreNavigation();
            throw error;
        }
    }
    
    // 直接连接远程数据库存储数据
    async saveToDatabase(data) {
        try {
            console.log('开始保存数据到远程数据库...');
            
            const userSettings = await this.getUserSettings();
            
            if (!userSettings.userToken) {
                throw new Error('Token未设置，请在扩展选项中设置用户Token');
            }
            
            if (!userSettings.categoryId) {
                throw new Error('商品类型未选择，请在下拉框中选择商品类型');
            }
            
            const userId = await this.getUserIdByToken(userSettings.userToken);
            const platformId = await this.getPlatformId();
            
            console.log('📊 原始数据 - price:', data.price, 'original_price:', data.original_price);
            
            const dbData = {
                title: data.title || '',
                handle: data.handle || 'default-handle',
                body_html: data.body_html || '',
                vendor: data.vendor || 'Unknown',
                domain: data.domain || 'amazon.com',
                platform: platformId,
                cid: parseInt(userSettings.categoryId),
                price: parseFloat(data.price) || 0,
                original_price: parseFloat(data.original_price) || parseFloat(data.price) || 0,
                user_id: userId,
                task_id: 0,
                type: 4,
                images: this.formatImages(data.images || []),
                options: this.formatOptions(data.variants || []),
                variants: this.formatVariants(data.variants || []),
                tags: this.formatTagsAsArray(data.tags),
                category: this.formatCategoryAsArray(data.category),
                sales_volume: 0,
                visits: 0,
                additional_purchases: 0
            };
            
            console.log('💾 发送到数据库的数据 - price:', dbData.price, 'original_price:', dbData.original_price);
            console.log('发送到数据库的完整数据结构:', dbData);
            
            const response = await chrome.runtime.sendMessage({
                action: 'saveToDatabase',
                data: dbData
            });
            
            if (response.success) {
                console.log('✅ 数据成功保存到远程数据库:', response.data);
                this.showNotification('成功', '商品数据已保存到数据库', 'success');
            } else {
                console.error('❌ 后台保存失败:', response.error);
                throw new Error(`后台保存失败: ${response.error}`);
            }
            
        } catch (error) {
            console.error('❌ 保存到数据库失败:', error);
            this.showNotification('保存失败', `数据库错误: ${error.message}`, 'error');
            throw new Error(`数据库保存失败: ${error.message}`);
        }
    }
    
    // 显示通知
    showNotification(title, message, type = 'info') {
        try {
            // 创建通知元素
            const notification = document.createElement('div');
            notification.style.cssText = `
                position: fixed;
                top: 20px;
                right: 20px;
                background: ${type === 'success' ? '#4CAF50' : type === 'error' ? '#f44336' : '#2196F3'};
                color: white;
                padding: 15px 20px;
                border-radius: 5px;
                z-index: 10000;
                max-width: 350px;
                box-shadow: 0 4px 8px rgba(0,0,0,0.2);
                font-family: Arial, sans-serif;
                font-size: 14px;
            `;
            
            notification.innerHTML = `
                <div style="font-weight: bold; margin-bottom: 5px;">${title}</div>
                <div>${message}</div>
            `;
            
            document.body.appendChild(notification);
            
            // 3秒后自动移除通知
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 3000);
            
        } catch (error) {
            console.error('显示通知失败:', error);
        }
    }
    
    
    // 获取商品数据用于JSON下载 - 返回与API接口相同的数据格式
    async getProductDataForJson() {
        try {
            console.log('📄 开始获取商品数据用于JSON下载...');
            
            // 获取平台ID
            const platformId = await this.getPlatformId();
            
            // 获取商品信息
            const productData = await this.scrapeData();
            
            if (!productData) {
                throw new Error('无法获取商品数据');
            }
            
            // 获取用户设置
            const userSettings = await this.getUserSettings();
            
            // 通过token查询user_id
            const userId = await this.getUserIdByToken(userSettings.userToken);
            
            // 构建与外部API接口完全相同的数据格式
            const jsonData = {
                // 基础商品信息
                title: productData.title || '',
                handle: productData.handle || 'default-handle',
                body_html: productData.body_html || '',
                vendor: productData.vendor || 'Unknown',
                domain: productData.domain || 'amazon.com',
                
                // 平台和分类信息
                platform: platformId,  // 动态获取Amazon平台ID
                cid: parseInt(userSettings.categoryId),  // 分类ID
                
                // 价格信息
                price: parseFloat(productData.price) || 0,
                original_price: parseFloat(productData.original_price) || parseFloat(productData.price) || 0,  // 原价，如果没有则等于现价
                
                // 用户信息 - 通过username查询得到的user_id
                user_id: userId,
                
                // 任务信息
                task_id: 0,
                type: 4,  // 插件采集类型
                
                // 商品数据 - 按照指定格式
                images: this.formatImages(productData.images || []),
                options: this.formatOptions(productData.variants || []),
                variants: this.formatVariants(productData.variants || []),
                tags: this.formatTagsAsArray(productData.tags),
                category: this.formatCategoryAsArray(productData.category),
                
                // 统计信息
                sales_volume: 0,
                visits: 0,
                additional_purchases: 0,
                
                // 添加元数据信息
                metadata: {
                    timestamp: new Date().toISOString(),
                    url: window.location.href,
                    scraper_version: '1.0.0',
                    scraper_name: 'Amazon_scraper',
                    extraction_date: new Date().toISOString(),
                    category_name: userSettings.categoryName || '未选择'
                }
            };
            
            console.log('✅ API接口格式的JSON数据准备完成:', jsonData);
            return jsonData;
            
        } catch (error) {
            console.error('❌ 获取JSON数据失败:', error);
            throw error;
        }
    }
    
    // 获取数据库配置 - 使用新的API接口
    async getDatabaseConfig() {
        return {
            serverHost: 'data.softwared.top',  // 新的API服务器地址
            serverPort: 443,                   // HTTPS端口
            apiEndpoint: '/prod/api/v1/browser-plugins',
            apiKey: '',
            useHttps: true  // 强制使用HTTPS
        };
    }
    
    // 获取分类列表
    async getCategoryList() {
        try {
            const response = await fetch('https://data.softwared.top/prod/api/v1/category', {
                method: 'GET',
                mode: 'cors',
                cache: 'no-cache'
            });
            
            if (response.ok) {
                const data = await response.json();
                if (data.code === 200 && data.data) {
                    return data.data;
                }
            }
            throw new Error('获取分类列表失败');
        } catch (error) {
            console.error('获取分类列表失败:', error);
            // 返回默认分类列表作为备用
            return [
                {id: 1, category_name: "女装"},
                {id: 2, category_name: "男装"},
                {id: 3, category_name: "童装"},
                {id: 4, category_name: "鞋类"},
                {id: 5, category_name: "箱包"},
                {id: 6, category_name: "配饰"},
                {id: 7, category_name: "美妆个护"},
                {id: 8, category_name: "家居用品"},
                {id: 9, category_name: "运动户外"},
                {id: 10, category_name: "节日装饰"},
                {id: 11, category_name: "宠物用品"},
                {id: 12, category_name: "办公文具"},
                {id: 13, category_name: "玩具"},
                {id: 14, category_name: "内衣睡衣"},
                {id: 15, category_name: "照明灯饰"},
                {id: 16, category_name: "其他"}
            ];
        }
    }
    
    // 获取平台列表并找到Amazon的ID
    async getAmazonPlatformId() {
        try {
            const response = await fetch('https://data.softwared.top/prod/api/v1/platform', {
                method: 'GET',
                mode: 'cors',
                cache: 'no-cache'
            });
            
            if (response.ok) {
                const data = await response.json();
                if (data.code === 200 && data.data) {
                    const amazonPlatform = data.data.find(platform => 
                        platform.platform_name === 'Amazon' && platform.status === 1
                    );
                    if (amazonPlatform) {
                        return amazonPlatform.id;
                    }
                }
            }
            throw new Error('获取Amazon平台ID失败');
        } catch (error) {
            console.error('获取Amazon平台ID失败:', error);
            return 3; // 默认返回3作为Amazon的ID
        }
    }
    
    // 通过Token查询user_id（通过background script避免CORS问题）
    async getUserIdByToken(token) {
        try {
            if (!token) {
                console.warn('Token为空');
                throw new Error('Token未设置，请在扩展选项中设置用户Token');
            }
            
            console.log('🔍 通过Token查询用户ID...');
            console.log('Token:', token);
            
            // 通过background script发起请求，避免CORS限制
            const response = await chrome.runtime.sendMessage({
                action: 'getUserIdByToken',
                token: token
            });
            
            if (response.success) {
                console.log('✅ 通过Token成功获取用户ID:', response.userId);
                return response.userId;
            } else {
                console.error('❌ Token验证失败:', response.error);
                throw new Error(response.error || 'Token验证失败');
            }
            
        } catch (error) {
            console.error('查询用户ID失败:', error);
            throw error;
        }
    }
    
    // 格式化图片数据
    formatImages(images) {
        if (!Array.isArray(images)) {
            return [];
        }
        
        return images.map((image, index) => {
            // 生成唯一的图片ID (使用时间戳+索引确保唯一性)
            const imageId = Date.now() * 1000 + index;
            
            return {
                id: imageId,
                position: index + 1,
                src: typeof image === 'string' ? image : (image.src || image.url || '')
            };
        });
    }
    
    // 格式化选项数据
    formatOptions(variants) {
        if (!Array.isArray(variants) || variants.length === 0) {
            return [];
        }
        
        const optionsMap = new Map();
        
        variants.forEach(variant => {
            // 处理option1 (通常是颜色)
            if (variant.option1 && variant.option1 !== 'Default Title') {
                if (!optionsMap.has('COLOR')) {
                    optionsMap.set('COLOR', {
                        name: 'COLOR',
                        position: 1,
                        values: new Set()
                    });
                }
                optionsMap.get('COLOR').values.add(variant.option1);
            }
            
            // 处理option2 (通常是尺寸)
            if (variant.option2 && variant.option2 !== '') {
                if (!optionsMap.has('SIZE')) {
                    optionsMap.set('SIZE', {
                        name: 'SIZE',
                        position: 2,
                        values: new Set()
                    });
                }
                optionsMap.get('SIZE').values.add(variant.option2);
            }
            
            // 处理option3 (其他属性)
            if (variant.option3 && variant.option3 !== '') {
                if (!optionsMap.has('STYLE')) {
                    optionsMap.set('STYLE', {
                        name: 'STYLE',
                        position: 3,
                        values: new Set()
                    });
                }
                optionsMap.get('STYLE').values.add(variant.option3);
            }
        });
        
        // 转换为数组格式
        return Array.from(optionsMap.values()).map(option => ({
            name: option.name,
            position: option.position,
            values: Array.from(option.values)
        }));
    }
    
    // 格式化变体数据
    formatVariants(variants) {
        if (!Array.isArray(variants)) {
            return [];
        }
        
        return variants.map((variant, index) => {
            // 构建title - 变体属性拼接
            const titleParts = [];
            if (variant.option1 && variant.option1 !== 'Default Title') titleParts.push(variant.option1);
            if (variant.option2) titleParts.push(variant.option2);
            if (variant.option3) titleParts.push(variant.option3);
            const title = titleParts.length > 0 ? titleParts.join(' / ') : 'Default Title';
            
            // 构建变体对象 - 完整保留所有字段，空值也保留
            const formattedVariant = {
                title: title,
                option1: variant.option1 || 'Default Title', // 没有要给默认值 Default Title
                price: variant.price || '0.00',
                position: index + 1,
                option2: variant.option2 || '',              // 没有就置空
                option3: variant.option3 || '',              // 没有就置空
                image_id: variant.image_id || null,          // 没有就null
                weight: variant.weight || 0,                 // 没有就0
                weight_unit: variant.weight_unit || 'g',     // 没有就默认g
                currency: variant.currency || 'USD',         // 没有就默认USD
                compare_at_price: variant.compare_at_price || '', // 没有就置空
                barcode: variant.barcode || ''               // 没有就置空
            };
            
            return formattedVariant;
        });
    }
    
    // 使用XMLHttpRequest发送HTTP请求，绕过CORS限制
    makeHttpRequest(url, options) {
        return new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            
            xhr.open(options.method, url, true);
            
            // 设置请求头
            if (options.headers) {
                for (const [key, value] of Object.entries(options.headers)) {
                    xhr.setRequestHeader(key, value);
                }
            }
            
            // 设置响应处理
            xhr.onreadystatechange = function() {
                if (xhr.readyState === 4) {
                    if (xhr.status >= 200 && xhr.status < 300) {
                        // 创建一个类似fetch的响应对象
                        const response = {
                            status: xhr.status,
                            statusText: xhr.statusText,
                            ok: xhr.status >= 200 && xhr.status < 300,
                            headers: new Map(),
                            json: () => Promise.resolve(JSON.parse(xhr.responseText || '{}')),
                            text: () => Promise.resolve(xhr.responseText || '')
                        };
                        
                        // 解析响应头
                        const headerLines = xhr.getAllResponseHeaders().split('\r\n');
                        headerLines.forEach(line => {
                            const [name, value] = line.split(': ');
                            if (name && value) {
                                response.headers.set(name.toLowerCase(), value);
                            }
                        });
                        
                        resolve(response);
                    } else {
                        reject(new Error(`HTTP ${xhr.status}: ${xhr.statusText}`));
                    }
                }
            };
            
            xhr.onerror = function() {
                reject(new Error('Network error'));
            };
            
            xhr.ontimeout = function() {
                reject(new Error('Request timeout'));
            };
            
            // 设置超时时间
            xhr.timeout = 30000; // 30秒
            
            // 发送请求
            xhr.send(options.body);
        });
    }
    
    // 测试服务器连接
    async testServerConnection() {
        try {
            console.log('🔍 开始测试服务器连接...');
            const config = await this.getDatabaseConfig();
            
            const protocol = config.useHttps ? 'https://' : 'http://';
            const testUrl = `${protocol}${config.serverHost}:${config.serverPort}/health`;
            
            console.log('🌐 测试URL:', testUrl);
            
            // 尝试HTTPS连接
            if (config.useHttps) {
                try {
                    const response = await this.makeHttpRequest(testUrl, {
                        method: 'GET',
                        headers: { 'Content-Type': 'application/json' }
                    });
                    
                    if (response.ok) {
                        const data = await response.json();
                        console.log('✅ HTTPS连接测试成功:', data);
                        return { success: true, protocol: 'HTTPS', data };
                    }
                } catch (error) {
                    console.log('❌ HTTPS连接测试失败:', error.message);
                }
            }
            
            // 尝试HTTP连接
            try {
                const httpUrl = testUrl.replace('https://', 'http://');
                console.log('🔓 尝试HTTP连接:', httpUrl);
                
                const response = await fetch(httpUrl, {
                    method: 'GET',
                    headers: { 'Content-Type': 'application/json' },
                    mode: 'cors'
                });
                
                if (response.ok) {
                    const data = await response.json();
                    console.log('✅ HTTP连接测试成功:', data);
                    return { success: true, protocol: 'HTTP', data };
                }
            } catch (error) {
                console.log('❌ HTTP连接测试失败:', error.message);
            }
            
            // 使用后台脚本测试连接
            try {
                const response = await chrome.runtime.sendMessage({
                    action: 'testConnection'
                });
                
                if (response.success) {
                    console.log('✅ 后台连接测试成功:', response.data);
                    return { success: true, data: response.data };
                } else {
                    console.log('❌ 后台连接测试失败:', response.error);
                    return { success: false, error: response.error };
                }
            } catch (bgError) {
                console.log('❌ 后台连接测试异常:', bgError.message);
                return { success: false, error: bgError.message };
            }
            
        } catch (error) {
            console.error('连接测试异常:', error);
            return { success: false, error: error.message };
        }
    }
    
           async getUserSettings() {
               try {
                   const result = await chrome.storage.sync.get([
                       'userToken',
                       'selectedCategoryId',
                       'selectedCategoryName'
                   ]);
                   
                   return {
                       userToken: result.userToken || '',
                       categoryId: result.selectedCategoryId || '',
                       categoryName: result.selectedCategoryName || ''
                   };
               } catch (error) {
                   console.error('获取用户设置失败:', error);
                   return {
                       userToken: '',
                       categoryId: '',
                       categoryName: ''
                   };
               }
           }
    
    // 将tags字符串转换为数组格式
    formatTagsAsArray(tagsString) {
        try {
            if (!tagsString) {
                return [];
            }
            
            // 如果已经是数组，直接返回
            if (Array.isArray(tagsString)) {
                return tagsString;
            }
            
            // 如果已经是JSON格式的字符串，解析为数组
            if (typeof tagsString === 'string' && (tagsString.startsWith('[') || tagsString.startsWith('{'))) {
                try {
                    const parsed = JSON.parse(tagsString);
                    return Array.isArray(parsed) ? parsed : [parsed];
                } catch {
                    // 不是有效JSON，继续处理
                }
            }
            
            // 如果是逗号分隔的字符串，转换为数组
            if (typeof tagsString === 'string') {
                const tagsArray = tagsString.split(',').map(tag => tag.trim()).filter(tag => tag);
                return tagsArray;
            }
            
            return [];
            
        } catch (error) {
            console.error('格式化标签失败:', error);
            return [];
        }
    }
    
    // 将category字符串转换为数组格式
    formatCategoryAsArray(categoryString) {
        try {
            if (!categoryString) {
                return [];
            }
            
            // 如果已经是数组，直接返回
            if (Array.isArray(categoryString)) {
                return categoryString;
            }
            
            // 如果已经是JSON格式的字符串，解析为数组
            if (typeof categoryString === 'string' && (categoryString.startsWith('[') || categoryString.startsWith('{'))) {
                try {
                    const parsed = JSON.parse(categoryString);
                    return Array.isArray(parsed) ? parsed : [parsed];
                } catch {
                    // 不是有效JSON，继续处理
                }
            }
            
            // 如果是逗号分隔的字符串，转换为数组
            if (typeof categoryString === 'string') {
                const categoryArray = categoryString.split(',').map(cat => cat.trim()).filter(cat => cat);
                return categoryArray;
            }
            
            return [];
            
        } catch (error) {
            console.error('格式化分类失败:', error);
            return [];
        }
    }
    
    // 将用户名转换为用户ID
    getUserId(username) {
        if (!username) return 1;
        
        // 如果username已经是数字，直接返回
        const numericId = parseInt(username);
        if (!isNaN(numericId) && numericId > 0) {
            return numericId;
        }
        
        // 否则基于用户名生成一个简单的hash ID
        let hash = 0;
        for (let i = 0; i < username.length; i++) {
            const char = username.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // 转换为32位整数
        }
        
        // 确保返回正整数
        return Math.abs(hash) || 1;
    }
    
    preventNavigation() {
        // 临时阻止页面跳转
        this.originalBeforeUnload = window.onbeforeunload;
        this.originalClick = document.onclick;
        
        // 阻止beforeunload事件
        window.onbeforeunload = (e) => {
            e.preventDefault();
            return '';
        };
        
        // 阻止可能导致跳转的点击事件
        document.onclick = (e) => {
            const target = e.target;
            if (target.tagName === 'A' || target.closest('a')) {
                e.preventDefault();
                e.stopPropagation();
                console.log('阻止了可能的页面跳转');
                return false;
            }
        };
        
        console.log('已启用导航保护');
    }
    
    restoreNavigation() {
        // 恢复原来的事件处理器
        window.onbeforeunload = this.originalBeforeUnload;
        document.onclick = this.originalClick;
        console.log('已恢复正常导航');
    }
    
    extractTitle() {
        for (const selector of this.selectors.title) {
            const element = document.querySelector(selector);
            if (element && element.textContent.trim()) {
                return element.textContent.trim();
            }
        }
        return null;
    }
    
    extractPrice() {
        console.log('开始提取价格...');
        
        // 方法1: 优先获取折扣后价格（当前价格）
        const currentPriceSelectors = [
            '.a-price.a-text-price.a-size-medium.a-color-base .a-offscreen', // 当前价格
            '.a-price-now .a-offscreen', // 现价
            '.a-price .a-offscreen:first-child', // 第一个价格（通常是折扣价）
            'span[aria-label*="$"] .a-offscreen', // 带$符号的价格
            '.a-price-whole' // 整数价格部分
        ];
        
        for (const selector of currentPriceSelectors) {
            const element = document.querySelector(selector);
            if (element && element.textContent) {
                const priceText = element.textContent.trim();
                console.log(`找到价格文本: ${priceText} (选择器: ${selector})`);
                
                const priceMatch = priceText.match(/[\d,]+\.?\d*/);
                if (priceMatch) {
                    const price = parseFloat(priceMatch[0].replace(/,/g, ''));
                    console.log(`提取到价格: $${price}`);
                    return price;
                }
            }
        }
        
        // 方法2: 从价格区域直接提取数字
        const priceContainers = document.querySelectorAll('.a-price, [data-a-color="price"]');
        for (const container of priceContainers) {
            const priceText = container.textContent.trim();
            // 查找 $XX.XX 格式的价格
            const priceMatch = priceText.match(/\$(\d+(?:,\d{3})*(?:\.\d{2})?)/);
            if (priceMatch) {
                const price = parseFloat(priceMatch[1].replace(/,/g, ''));
                // 优先选择较小的价格（折扣价）
                console.log(`从容器找到价格: $${price}`);
                return price;
            }
        }
        
        // 方法3: 从页面文本中查找价格模式
        const bodyText = document.body.textContent;
        const allPrices = bodyText.match(/\$\d+(?:,\d{3})*(?:\.\d{2})?/g);
        if (allPrices && allPrices.length > 0) {
            // 转换为数字并选择最常见的合理价格范围
            const prices = allPrices.map(p => parseFloat(p.substring(1).replace(/,/g, '')))
                                   .filter(p => p > 0 && p < 10000) // 过滤合理价格范围
                                   .sort((a, b) => a - b); // 从小到大排序
            
            if (prices.length > 0) {
                console.log(`从页面文本找到价格: $${prices[0]}`);
                return prices[0]; // 返回最小价格（通常是折扣价）
            }
        }
        
        console.log('未找到价格信息');
        return null;
    }
    
    async extractImages() {
        const validImages = [];
        const processedImageIds = new Set();
        
        try {
            console.log('开始快速提取商品图片...');
            
            // 策略1: 优先使用data-old-hires属性
            console.log('=== 策略1: 优先data-old-hires属性 ===');
            const thumbnailContainer = document.querySelector('#altImages');
            
            if (thumbnailContainer) {
                const thumbnails = thumbnailContainer.querySelectorAll('img');
                console.log(`找到 ${thumbnails.length} 个缩略图`);
                
                thumbnails.forEach((thumb, index) => {
                    // 优先使用data-old-hires属性
                    let imageUrl = thumb.getAttribute('data-old-hires');
                    let source = 'data-old-hires';
                    
                    // 如果没有data-old-hires，使用data-a-hires
                    if (!imageUrl) {
                        imageUrl = thumb.getAttribute('data-a-hires');
                        source = 'data-a-hires';
                    }
                    
                    // 如果还没有，从src转换为高清格式
                    if (!imageUrl && thumb.src) {
                        imageUrl = this.convertSrcToHighRes(thumb.src);
                        source = 'src转换';
                    }
                    
                    console.log(`缩略图 ${index + 1}: ${source} = ${imageUrl}`);
                    
                    if (imageUrl && this.isValidProductImage(imageUrl)) {
                        const imageId = this.extractImageId(imageUrl);
                        if (imageId && !processedImageIds.has(imageId)) {
                            // 统一转换为1500px格式
                            const standardUrl = this.convertToStandardSize(imageUrl);
                            
                            if (this.isValidImageLink(standardUrl)) {
                                processedImageIds.add(imageId);
                                validImages.push(standardUrl);
                                console.log(`✅ 缩略图 ${index + 1} 成功: ID=${imageId} (${source})`);
                                console.log(`   标准URL: ${standardUrl}`);
                            } else {
                                console.log(`❌ 缩略图 ${index + 1} 验证失败: ${standardUrl}`);
                            }
                        } else {
                            console.log(`⚠️ 缩略图 ${index + 1} 跳过: ID重复或无效 (${imageId})`);
                        }
                    } else {
                        console.log(`❌ 缩略图 ${index + 1} 无有效URL`);
                    }
                });
            }
            
            // 策略2: 从主图动态数据补充
            if (validImages.length < 3) {
                console.log('\n=== 策略2: 主图动态数据补充 ===');
                const mainImage = document.querySelector('#landingImage') || 
                                 document.querySelector('#imgTagWrapperId img') ||
                                 document.querySelector('.a-dynamic-image');
                
                if (mainImage) {
                    const dynamicData = mainImage.getAttribute('data-a-dynamic-image');
                    if (dynamicData) {
                        try {
                            const imageData = JSON.parse(dynamicData);
                            const imageUrls = Object.keys(imageData);
                            console.log(`主图动态数据包含 ${imageUrls.length} 个版本`);
                            
                            imageUrls.forEach(url => {
                                if (this.isValidProductImage(url)) {
                                    const imageId = this.extractImageId(url);
                                    if (imageId && !processedImageIds.has(imageId) && validImages.length < 6) {
                                        processedImageIds.add(imageId);
                                        const standardUrl = this.convertToStandardSize(url);
                                        
                                        if (this.isValidImageLink(standardUrl)) {
                                            validImages.push(standardUrl);
                                            console.log(`✅ 动态数据补充: ID=${imageId}`);
                                        }
                                    }
                                }
                            });
                        } catch (e) {
                            console.log('解析主图动态数据失败:', e);
                        }
                    }
                }
            }
            
            // 策略3: 从页面脚本中提取更多图片
            if (validImages.length < 4) {
                console.log('\n=== 策略3: 脚本数据补充 ===');
                this.extractFromScripts(processedImageIds, validImages);
            }

        } catch (error) {
            console.error('图片提取过程中出错:', error);
            return [];
        }

        console.log(`\n=== 最终结果: ${validImages.length} 张商品图片 ===`);
        validImages.forEach((url, index) => {
            const imageId = this.extractImageId(url);
            console.log(`${index + 1}. ID: ${imageId} - ${url}`);
        });
        
        return validImages.slice(0, 6);
    }
    
    // 从缩略图src转换为高清格式
    convertSrcToHighRes(srcUrl) {
        if (!srcUrl) return null;
        
        // 提取图片ID
        const imageId = this.extractImageId(srcUrl);
        if (!imageId) return null;
        
        // 提取扩展名
        const extension = srcUrl.match(/\.(jpg|jpeg|png|webp)/i)?.[0] || '.jpg';
        
        // 构建高清URL (1500px)
        const highResUrl = `https://m.media-amazon.com/images/I/${imageId}._AC_SL1500_${extension}`;
        
        console.log(`src转换: ${srcUrl} -> ${highResUrl}`);
        return highResUrl;
    }

    // 转换为标准尺寸 - 统一接口
    convertToStandardSize(url) {
        if (!url) return url;
        
        // 提取图片ID和扩展名
        const idMatch = url.match(/\/I\/([A-Za-z0-9+]+)/);
        if (!idMatch) return url;
        
        const imageId = idMatch[1];
        const extension = url.match(/\.(jpg|jpeg|png|webp)/i)?.[0] || '.jpg';
        
        // 统一转换为高质量大图 (1500px)
        const standardUrl = `https://m.media-amazon.com/images/I/${imageId}._AC_SL1500_${extension}`;
        
        console.log(`尺寸统一为高清: ${url} -> ${standardUrl}`);
        return standardUrl;
    }

    // 从脚本中提取图片数据
    extractFromScripts(processedImageIds, validImages) {
        const scripts = document.querySelectorAll('script');
        
        for (const script of scripts) {
            const content = script.textContent;
            
            // 查找包含图片数据的脚本
            if (content.includes('colorImages') || content.includes('ImageBlockATF') || content.includes('landingImage')) {
                // 提取图片URL的正则
                const imagePattern = /"(https:\/\/[^"]*\/images\/I\/[^"]*\.(jpg|jpeg|png|webp)[^"]*)"/gi;
                const matches = content.match(imagePattern);
                
                if (matches) {
                    console.log(`脚本中发现 ${matches.length} 个图片引用`);
                    
                    matches.forEach(match => {
                        const url = match.replace(/['"]/g, '');
                        if (this.isValidProductImage(url)) {
                            const imageId = this.extractImageId(url);
                            if (imageId && !processedImageIds.has(imageId) && validImages.length < 6) {
                                processedImageIds.add(imageId);
                                const standardUrl = this.convertToStandardSize(url);
                                
                                if (this.isValidImageLink(standardUrl)) {
                                    validImages.push(standardUrl);
                                    console.log(`✅ 脚本补充: ID=${imageId}`);
                                }
                            }
                        }
                    });
                }
                
                if (validImages.length >= 6) break;
            }
        }
    }
    
    // 提取图片ID
    extractImageId(url) {
        if (!url) return null;
        const match = url.match(/\/I\/([A-Za-z0-9+]+)/);
        return match ? match[1] : null;
    }

    // 验证是否为有效的商品图片
    isValidProductImage(url) {
        if (!url || !url.includes('/images/I/')) return false;
        
        // 排除明显的非商品图片
        const invalidPatterns = [
            'play-icon-overlay',
            'blank.gif',
            'transparent.gif',
            '_SR38,50_',  // 小缩略图
            '_SS40_', '_SS50_', '_SS64_',  // 小方形缩略图
            'video-overlay',
            'play-button',
            '_SX40_', '_SY40_',  // 小尺寸缩略图
            '_AC_SR38,50_'  // AC格式小缩略图
        ];
        
        if (invalidPatterns.some(pattern => url.includes(pattern))) {
            return false;
        }
        
        // 必须是图片格式
        return url.match(/\.(jpg|jpeg|png|webp)/i);
    }

    // 验证图片链接是否有效
    isValidImageLink(url) {
        if (!url || !this.isValidProductImage(url)) {
            return false;
        }
        
        // 检查图片ID是否有效（至少8个字符）
        const imageId = this.extractImageId(url);
        if (!imageId || imageId.length < 8) {
            console.log(`图片ID太短: ${imageId}`);
            return false;
        }
        
        // 检查URL结构是否正确
        if (!url.includes('media-amazon.com/images/I/') && !url.includes('images-amazon.com/images/I/')) {
            console.log(`URL结构无效: ${url}`);
            return false;
        }
        
        // 只排除已知的错误ID
        const knownBadIds = [
            '31jRG73Yg', // 错误ID
            'J7IOS',     // 错误ID
            '41NBV5BHH'  // 新发现的错误ID
        ];
        
        // 检查是否是已知的错误ID
        if (knownBadIds.some(badId => imageId === badId)) {
            console.log(`已知错误ID，跳过: ${imageId}`);
            return false;
        }
        
        // 检查图片ID的质量特征
        if (this.isLowQualityImageId(imageId)) {
            console.log(`疑似低质量图片ID，跳过: ${imageId}`);
            return false;
        }
        
        console.log(`图片验证通过: ID=${imageId}`);
        return true;
    }

    // 检查是否是低质量图片ID
    isLowQualityImageId(imageId) {
        if (!imageId) return true;
        
        // 太短的ID通常是错误的
        if (imageId.length < 9) {
            return true;
        }
        
        // 检查字符组成 - Amazon的有效图片ID通常有更好的字符分布
        const hasNumbers = /[0-9]/.test(imageId);
        const hasLetters = /[A-Za-z]/.test(imageId);
        
        // 必须包含字母和数字
        if (!hasNumbers || !hasLetters) {
            return true;
        }
        
        // 检查连续重复字符（可能是生成的无效ID）
        if (/(.)\1{3,}/.test(imageId)) {
            return true;
        }
        
        // 检查是否只包含很少的不同字符
        const uniqueChars = new Set(imageId.toLowerCase()).size;
        if (uniqueChars < 4) {
            return true;
        }
        
        return false;
    }

    // 提取商品分类标签（面包屑导航）
    extractTags() {
        try {
            console.log('开始提取商品分类标签...');
            
            const tags = [];
            
            // 策略1: 从面包屑导航提取
            const breadcrumbSelectors = [
                '#wayfinding-breadcrumbs_feature_div a',
                '[data-feature-name="breadcrumbs"] a',
                '.a-breadcrumb a',
                '#nav-subnav a',
                '[aria-label="Breadcrumb"] a'
            ];
            
            for (const selector of breadcrumbSelectors) {
                const breadcrumbLinks = document.querySelectorAll(selector);
                if (breadcrumbLinks.length > 0) {
                    console.log(`使用选择器 ${selector} 找到 ${breadcrumbLinks.length} 个面包屑`);
                    
                    breadcrumbLinks.forEach((link, index) => {
                        const text = link.textContent.trim();
                        if (text && 
                            text !== 'Home' && 
                            text !== '主页' && 
                            text !== 'Amazon.com' &&
                            text !== '›' &&
                            text.length > 1 &&
                            !text.includes('...')) {
                            tags.push(text);
                            console.log(`面包屑 ${index + 1}: ${text}`);
                        }
                    });
                    
                    if (tags.length > 0) break; // 找到有效的面包屑就停止
                }
            }
            
            // 策略2: 从页面标题或描述中提取分类信息
            if (tags.length === 0) {
                console.log('面包屑提取失败，尝试从页面其他位置提取分类...');
                
                // 尝试从页面导航栏提取
                const navSelectors = [
                    '#nav-subnav .nav-a',
                    '.nav-progressive-attribute a',
                    '.s-breadcrumb a'
                ];
                
                for (const selector of navSelectors) {
                    const navLinks = document.querySelectorAll(selector);
                    if (navLinks.length > 0) {
                        navLinks.forEach(link => {
                            const text = link.textContent.trim();
                            if (text && text.length > 2 && !text.includes('$')) {
                                tags.push(text);
                            }
                        });
                        
                        if (tags.length > 0) break;
                    }
                }
            }
            
            // 去重并清理
            const uniqueTags = [...new Set(tags)];
            const cleanedTags = uniqueTags.filter(tag => 
                tag && 
                tag.length > 1 && 
                tag.length < 50 && 
                !/^\d+$/.test(tag) // 排除纯数字
            );
            
            const tagsString = cleanedTags.join(',');
            console.log(`✅ 提取到 ${cleanedTags.length} 个分类标签: ${tagsString}`);
            
            return tagsString;
            
        } catch (error) {
            console.error('分类标签提取失败:', error);
            return '';
        }
    }
    
    // 提取商品分类（从面包屑导航中获取主要分类）
    extractCategory() {
        try {
            console.log('开始提取商品分类...');
            
            // 策略1: 从面包屑导航提取主要分类
            const breadcrumbSelectors = [
                '#wayfinding-breadcrumbs_feature_div a',
                '[data-feature-name="breadcrumbs"] a',
                '.a-breadcrumb a',
                '#nav-subnav a',
                '[aria-label="Breadcrumb"] a'
            ];
            
            for (const selector of breadcrumbSelectors) {
                const breadcrumbLinks = document.querySelectorAll(selector);
                if (breadcrumbLinks.length > 0) {
                    // 通常第二个或第三个链接是主要分类
                    for (let i = 1; i < Math.min(breadcrumbLinks.length, 4); i++) {
                        const link = breadcrumbLinks[i];
                        const text = link.textContent.trim();
                        if (text && 
                            text !== 'Home' && 
                            text !== '主页' && 
                            text !== 'Amazon.com' &&
                            text !== '›' &&
                            text.length > 1 &&
                            text.length < 50 &&
                            !text.includes('...') &&
                            !/^\d+$/.test(text)) {
                            console.log(`✅ 提取到商品分类: ${text}`);
                            return text;
                        }
                    }
                }
            }
            
            // 策略2: 从页面标题中提取
            const title = document.title;
            if (title) {
                const titleParts = title.split('|');
                if (titleParts.length > 1) {
                    const category = titleParts[1].trim();
                    if (category && category.length > 1 && category.length < 50) {
                        console.log(`✅ 从标题提取到商品分类: ${category}`);
                        return category;
                    }
                }
            }
            
            console.log('⚠️ 未能提取到商品分类');
            return '';
            
        } catch (error) {
            console.error('商品分类提取失败:', error);
            return '';
        }
    }

    // 生成handle (slug格式)
    generateHandle(title) {
        if (!title) return '';
        
        return title
            .toLowerCase()
            .replace(/[^a-z0-9\s-]/g, '') // 移除特殊字符
            .replace(/\s+/g, '-') // 空格替换为连字符
            .replace(/-+/g, '-') // 多个连字符合并为一个
            .replace(/^-|-$/g, '') // 移除开头和结尾的连字符
            .substring(0, 100); // 限制长度
    }

    // 提取品牌商(vendor)
    extractVendor() {
        try {
            console.log('开始提取产品品牌商...');
            
            // 策略1: 从品牌链接或品牌信息区域提取
            const brandSelectors = [
                '[data-feature-name="bylineInfo"] a',
                '#bylineInfo a',
                '.a-link-normal[href*="/stores/"]',
                '[data-attribute="brand"] span',
                '.po-brand td.a-span9',
                '.a-size-base.po-break-word'
            ];
            
            for (const selector of brandSelectors) {
                const element = document.querySelector(selector);
                if (element) {
                    let brand = element.textContent.trim();
                    
                    // 清理品牌名称
                    brand = brand.replace(/^(Visit the|Brand:\s*|品牌:\s*)/i, '').trim();
                    
                    if (brand && brand.length > 0 && brand.length < 100) {
                        console.log(`✅ 从选择器 ${selector} 提取到品牌: ${brand}`);
                        return brand;
                    }
                }
            }
            
            // 策略2: 从产品标题中提取品牌
            const title = this.extractTitle();
            if (title) {
                // 常见品牌名称模式
                const brandPatterns = [
                    /^([A-Z][a-zA-Z0-9&\s]{1,20})\s+/,  // 开头的大写单词
                    /\b(Nike|Adidas|Apple|Samsung|Sony|Canon|Dell|HP|Lenovo|ASUS)\b/i
                ];
                
                for (const pattern of brandPatterns) {
                    const match = title.match(pattern);
                    if (match) {
                        const brand = match[1].trim();
                        console.log(`✅ 从标题提取到品牌: ${brand}`);
                        return brand;
                    }
                }
            }
            
            console.log('❌ 未能提取到品牌信息');
            return 'Unknown';
            
        } catch (error) {
            console.error('品牌提取失败:', error);
            return 'Unknown';
        }
    }

    // 生成variants (尺寸、颜色、样式的笛卡尔积)
    generateVariants(sizes, colors, styles, basePrice) {
        try {
            console.log('开始生成产品变体...');
            console.log('尺寸:', sizes);
            console.log('颜色:', colors);
            console.log('样式:', styles);
            
            const variants = [];
            let position = 1;
            
            // 确保至少有一个选项
            const sizeOptions = sizes && sizes.length > 0 ? sizes : [null];
            const colorOptions = colors && colors.length > 0 ? colors : [null];
            const styleOptions = styles && styles.length > 0 ? styles : [null];
            
            // 生成所有组合的笛卡尔积
            for (const color of colorOptions) {
                for (const size of sizeOptions) {
                    for (const style of styleOptions) {
                        const titleParts = [color, size, style].filter(part => part);
                        const variantTitle = titleParts.length > 0 ? titleParts.join(' / ') : 'Default';
                        
                        const variant = {
                            title: variantTitle,
                            option1: color,
                            option2: size, 
                            option3: style,
                            price: (basePrice || 0).toFixed(2),
                            position: position++,
                            image_id: null,           // 默认null，后续可对应
                            weight: 0,                // 默认0
                            weight_unit: 'g',         // 默认g
                            currency: 'USD',          // 默认USD
                            compare_at_price: '',     // 默认空
                            barcode: ''               // 默认空
                        };
                        
                        variants.push(variant);
                    }
                }
            }
            
            console.log(`✅ 生成了 ${variants.length} 个产品变体`);
            return variants;
            
        } catch (error) {
            console.error('生成变体失败:', error);
            return [{
                title: "Default",
                option1: null,
                option2: null,
                option3: null,
                price: (basePrice || 0).toFixed(2),
                position: 1,
                image_id: null,
                weight: 0,
                weight_unit: 'g',
                currency: 'USD',
                compare_at_price: '',
                barcode: ''
            }];
        }
    }

    // 生成options (选项配置)
    generateOptions(sizes, colors, styles) {
        try {
            console.log('开始生成产品选项...');
            
            const options = [];
            let position = 1;
            
            // 添加颜色选项
            if (colors && colors.length > 0) {
                options.push({
                    name: "Color",
                    position: position++,
                    values: colors
                });
            }
            
            // 添加尺寸选项
            if (sizes && sizes.length > 0) {
                options.push({
                    name: "Size", 
                    position: position++,
                    values: sizes
                });
            }
            
            // 添加样式选项
            if (styles && styles.length > 0) {
                options.push({
                    name: "Style",
                    position: position++,
                    values: styles
                });
            }
            
            console.log(`✅ 生成了 ${options.length} 个产品选项`);
            return options;
            
        } catch (error) {
            console.error('生成选项失败:', error);
            return [];
        }
    }

    // 获取商品基本信息（用于popup快速显示）
    async getProductInfo() {
        try {
            console.log('开始获取商品基本信息...');
            
            const title = this.extractTitle();
            const price = this.extractPrice();
            const category = this.extractCategory();
            const tags = this.extractTags();
            
            // 快速获取颜色和尺寸数量
            const colorButtons = document.querySelectorAll('[data-csa-c-content-id*="color"] button');
            const sizeButtons = document.querySelectorAll('[data-csa-c-content-id*="size"] button');
            
            // 快速获取图片数量
            const thumbnailContainer = document.querySelector('#altImages');
            const imageCount = thumbnailContainer ? thumbnailContainer.querySelectorAll('img').length : 0;
            
            const info = {
                title: title || '未检测到',
                price: price || 0,
                category: category || '未检测到',
                tags: tags || '未检测到',
                imageCount: imageCount,
                colorCount: colorButtons.length,
                sizeCount: sizeButtons.length
            };
            
            console.log('✅ 商品基本信息获取完成:', info);
            return info;
            
        } catch (error) {
            console.error('❌ 获取商品基本信息失败:', error);
            return {
                title: '未检测到',
                price: 0,
                category: '未检测到',
                tags: '未检测到',
                imageCount: 0,
                colorCount: 0,
                sizeCount: 0
            };
        }
    }

    // 获取采集者姓名
    async getUserId() {
        try {
            console.log('开始获取用户ID...');
            
            // 从Chrome存储中获取用户ID
            const result = await chrome.storage.sync.get(['userId']);
            if (result.userId && typeof result.userId === 'number' && result.userId > 0) {
                console.log(`✅ 使用已设置的用户ID: ${result.userId}`);
                return result.userId;
            }
            
            console.log('⚠️ 未设置用户ID，使用默认值1');
            return 1;
            
        } catch (error) {
            console.error('❌ 获取用户ID失败:', error);
            return 1;
        }
    }

    // 从Chrome存储中获取已保存的采集者姓名
    async getStoredCollectorName() {
        try {
            const result = await chrome.storage.sync.get(['collectorName']);
            return result.collectorName || null;
        } catch (error) {
            console.error('读取存储的姓名失败:', error);
            return null;
        }
    }

    // 保存采集者姓名到Chrome存储
    async saveCollectorName(name) {
        try {
            await chrome.storage.sync.set({ collectorName: name });
            console.log(`✅ 采集者姓名已保存: ${name}`);
        } catch (error) {
            console.error('保存姓名失败:', error);
        }
    }

    // 从Amazon页面提取用户姓名
    extractAmazonUserName() {
        try {
            // 尝试多种选择器获取Amazon用户名
            const nameSelectors = [
                '#nav-link-accountList .nav-line-1',
                '[data-nav-role="signin"] .nav-line-1',
                '#nav-flyout-ya-signin .nav-line-1',
                '.nav-line-1-container .nav-line-1',
                '[aria-label*="Account"] .nav-line-1'
            ];
            
            for (const selector of nameSelectors) {
                const element = document.querySelector(selector);
                if (element) {
                    let text = element.textContent.trim();
                    // 清理文本，移除"Hello, "等前缀
                    text = text.replace(/^(Hello,?\s*|Hi,?\s*|你好,?\s*)/i, '');
                    
                    if (text && text !== 'Sign in' && text !== '登录' && text.length > 0 && text.length < 50) {
                        console.log(`从选择器 ${selector} 获取到用户名: ${text}`);
                        return text;
                    }
                }
            }
            
            console.log('❌ 未能从Amazon页面获取到用户名');
            return null;
            
        } catch (error) {
            console.error('提取Amazon用户名失败:', error);
            return null;
        }
    }

    // 提示用户输入姓名
    async promptForUserName() {
        try {
            const name = prompt('请输入您的姓名（采集者信息）:', '');
            if (name && name.trim().length > 0) {
                return name.trim();
            }
            return null;
        } catch (error) {
            console.error('提示输入姓名失败:', error);
            return null;
        }
    }

    async extractSizes() {
        const sizes = new Set();
        
        try {
            // 方法1: 从尺寸选择器中提取（根据截图中的结构）
            const sizeSelectors = [
                '#inline-twister-expanded-dimension-text-size_name .a-size-base', // 当前选中的尺寸
                '[data-csa-c-content-id*="size"] .a-size-base', // 尺寸文本
                '#size_name .a-dropdown-link', // 下拉选择
                '#variation_size_name .selection' // 变体选择
            ];
            
            for (const selector of sizeSelectors) {
                const elements = document.querySelectorAll(selector);
                elements.forEach(element => {
                    const sizeText = element.textContent.trim();
                    if (sizeText && !sizeText.includes('Select') && sizeText.length < 50) {
                        sizes.add(sizeText);
                    }
                });
            }

            // 方法2: 从尺寸按钮中提取
            const sizeButtons = document.querySelectorAll('[data-csa-c-content-id*="size"] button, #size_name button');
            for (const button of sizeButtons) {
                // 模拟hover来触发选项显示
                const mouseEnter = new MouseEvent('mouseenter', { bubbles: true });
                button.dispatchEvent(mouseEnter);
                
                await new Promise(resolve => setTimeout(resolve, 50));
                
                const sizeText = button.textContent.trim() || button.getAttribute('aria-label') || '';
                if (sizeText && !sizeText.includes('Select') && sizeText.length < 50) {
                    sizes.add(sizeText);
                }
            }

            // 方法3: 从脚本中提取尺寸信息
            const scripts = document.querySelectorAll('script');
            for (const script of scripts) {
                const content = script.textContent;
                if (content.includes('dimensionValuesDisplayData') || content.includes('size_name')) {
                    const sizeMatches = content.match(/"displayValue":\s*"([^"]+)"/g);
                    if (sizeMatches) {
                        sizeMatches.forEach(match => {
                            const size = match.match(/"displayValue":\s*"([^"]+)"/)?.[1];
                            if (size && size.length < 50 && !size.includes('Select')) {
                                sizes.add(size);
                            }
                        });
                    }
                }
            }

        } catch (error) {
            console.error('尺寸提取过程中出错:', error);
        }

        // 过滤所有尺寸值
        const filteredSizes = new Set();
        sizes.forEach(size => {
            if (this.isValidSizeValue(size)) {
                filteredSizes.add(size);
            }
        });

        return Array.from(filteredSizes);
    }
    
    isValidSizeValue(value) {
        if (!value || typeof value !== 'string') return false;
        
        const cleanValue = value.trim();
        
        // 长度检查
        if (cleanValue.length < 1 || cleanValue.length > 20) return false;
        
        // 排除无效的尺寸值（支持多语言）
        const invalidValues = [
            // 英文
            'Size', 'Size:', 'Select', 'Choose', 'Click',
            'Currently unavailable', 'See more', 'Add to Cart',
            '$', 'Buy Now', 'Price', 'Color', 'Style', 'Chart',
            'Size Chart', 'Size Guide',
            
            // 西班牙语
            'Tamaño', 'Tamaño:', 'Talla', 'Talla:',
            'Tabla de Tallas', 'Guía de Tallas',
            
            // 法语
            'Taille', 'Taille:', 'Guide des Tailles',
            
            // 德语
            'Größe', 'Größe:', 'Größentabelle',
            
            // 意大利语
            'Taglia', 'Taglia:', 'Tabella Taglie',
            
            // 日语
            'サイズ', 'サイズ表',
            
            // 中文
            '尺寸', '尺码', '尺码表', '尺寸指南'
        ];
        
        // 检查是否包含无效值（不区分大小写）
        const lowerValue = cleanValue.toLowerCase();
        if (invalidValues.some(invalid => lowerValue.includes(invalid.toLowerCase()))) {
            return false;
        }
        
        // 排除包含冒号结尾的标签（如 "Size:", "Tamaño:"）
        if (cleanValue.endsWith(':')) {
            return false;
        }
        
        return true;
    }
    
    async extractColors() {
        const colors = new Set();
        
        try {
            console.log('开始提取颜色选项...');
            
            // 方法1: 从脚本中提取颜色数据（最可靠）
            const scripts = document.querySelectorAll('script');
            for (const script of scripts) {
                const content = script.textContent;
                if (content.includes('dimensionValuesDisplayData')) {
                    try {
                        // 匹配color_name相关数据
                        const colorMatches = content.match(/color_name[^}]*displayValue[^}]*['"]([^'"]+)['"]/g);
                        if (colorMatches) {
                            colorMatches.forEach(match => {
                                const displayValue = match.match(/displayValue[^}]*['"]([^'"]+)['"]/);
                        if (displayValue && displayValue[1] && this.isValidColorValue(displayValue[1])) {
                            colors.add(displayValue[1]);
                            console.log(`从脚本提取颜色: ${displayValue[1]}`);
                        }
                            });
                        }
                    } catch (e) {
                        console.log('解析颜色脚本失败:', e);
                    }
                }
            }
            
            // 方法2: 查找所有颜色相关的按钮和图片
            const colorSelectors = [
                '[data-csa-c-slot-id*="color"] button img',
                '[data-csa-c-content-id*="color"] button img',
                'button[data-a-button-group-name*="color"] img',
                '.a-button-toggle img[alt]'
            ];
            
            colorSelectors.forEach(selector => {
                const images = document.querySelectorAll(selector);
                images.forEach(img => {
                    const alt = img.getAttribute('alt');
                    if (alt && this.isValidColorValue(alt)) {
                        colors.add(alt);
                        console.log(`从图片alt提取颜色: ${alt}`);
                    }
                });
            });
            
            // 方法3: 通过hover所有可能的颜色按钮
            const allButtons = document.querySelectorAll('button[data-csa-c-type="button"], .a-button-toggle button');
            for (const button of allButtons) {
                try {
                    // 检查按钮是否可能是颜色选择器
                    const buttonText = button.textContent.toLowerCase();
                    const hasColorImage = button.querySelector('img[alt]');
                    
                    if (hasColorImage || buttonText.includes('color')) {
                        // 模拟hover
                        button.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
                        await new Promise(resolve => setTimeout(resolve, 100));
                        
                        // 检查多个可能的颜色显示位置
                        const colorDisplays = [
                            '#inline-twister-expanded-dimension-text-color_name .a-size-base',
                            '.a-color-base.inline-twister-dim-title-value',
                            '[data-csa-c-content-id*="color"] .a-size-base'
                        ];
                        
                        for (const selector of colorDisplays) {
                            const element = document.querySelector(selector);
                            if (element && element.textContent.trim()) {
                                const colorName = element.textContent.trim();
                                if (this.isValidColorValue(colorName)) {
                                    colors.add(colorName);
                                    console.log(`通过hover获取颜色: ${colorName}`);
                                }
                            }
                        }
                    }
                } catch (e) {
                    // 忽略hover失败
                }
            }
            
            // 方法4: 从产品详情表格获取
            const tableRows = document.querySelectorAll('tr');
            tableRows.forEach(row => {
                const cells = row.querySelectorAll('td, th');
                if (cells.length >= 2) {
                    const firstCell = cells[0].textContent.trim().toLowerCase();
                    if (firstCell === 'color' || firstCell === 'colour') {
                        const colorValue = cells[1].textContent.trim();
                        if (colorValue && colorValue.length < 50 && this.isValidColorValue(colorValue)) {
                            colors.add(colorValue);
                            console.log(`从表格提取颜色: ${colorValue}`);
                        }
                    }
                }
            });
            
            // 方法5: 获取当前显示的颜色
            const currentColorSelectors = [
                '#inline-twister-expanded-dimension-text-color_name .a-size-base',
                '.a-color-base.inline-twister-dim-title-value',
                '[data-csa-c-content-id*="color_name"] .a-size-base'
            ];
            
            currentColorSelectors.forEach(selector => {
                const element = document.querySelector(selector);
                if (element && element.textContent.trim()) {
                    const colorName = element.textContent.trim();
                    if (this.isValidColorValue(colorName)) {
                        colors.add(colorName);
                        console.log(`获取当前颜色: ${colorName}`);
                    }
                }
            });

        } catch (error) {
            console.error('颜色提取过程中出错:', error);
        }

        // 过滤并清理所有颜色值
        const filteredColors = new Set();
        colors.forEach(color => {
            if (this.isValidColorValue(color)) {
                // 清理特殊字符后添加
                const cleanColor = color.trim()
                    .replace(/[\u200E\u200F\u202A-\u202E]/g, '')
                    .replace(/\[U\+[0-9A-F]+\]/gi, '');
                filteredColors.add(cleanColor);
            }
        });

        const colorArray = Array.from(filteredColors);
        console.log(`最终颜色列表 (${colorArray.length}项):`, colorArray);
        return colorArray;
    }
    
    isValidColorValue(value) {
        if (!value || typeof value !== 'string') return false;
        
        // 清理特殊字符（如Unicode控制字符）
        let cleanValue = value.trim()
            .replace(/[\u200E\u200F\u202A-\u202E]/g, '') // 移除Unicode方向控制字符
            .replace(/\[U\+[0-9A-F]+\]/gi, ''); // 移除[U+200E]这样的Unicode标记
        
        // 长度检查
        if (cleanValue.length < 2 || cleanValue.length > 30) return false;
        
        // 排除无效的颜色值（支持多语言）
        const invalidValues = [
            // 英文
            'Color', 'Color:', 'Colour', 'Colour:',
            'Select', 'Choose', 'Click', 'Play', 'Video',
            'Currently unavailable', 'See more', 'Add to Cart',
            '$', 'Buy Now', 'Price',
            
            // 西班牙语
            'Color:', 'Seleccionar',
            
            // 法语
            'Couleur', 'Couleur:',
            
            // 德语
            'Farbe', 'Farbe:',
            
            // 意大利语
            'Colore', 'Colore:',
            
            // 日语
            'カラー', '色',
            
            // 中文
            '颜色', '颜色:'
        ];
        
        // 检查是否包含无效值（不区分大小写）
        const lowerValue = cleanValue.toLowerCase();
        if (invalidValues.some(invalid => lowerValue.includes(invalid.toLowerCase()))) {
            return false;
        }
        
        // 排除包含冒号结尾的标签（如 "Color:", "Colour:"）
        if (cleanValue.endsWith(':')) {
            return false;
        }
        
        // 排除纯数字或特殊字符
        if (/^[0-9\s\-_]+$/.test(cleanValue)) return false;
        
        return true;
    }
    
    
    async extractStyles() {
        const styles = new Set();
        
        try {
            console.log('开始提取样式选项...');
            
            // 方法1: 从多种可能的选中样式位置获取
            const selectedStyleSelectors = [
                '#inline-twister-expanded-dimension-text-style_name .a-size-base',
                '[data-csa-c-content-id*="inline-twister-row-style_name"] .a-size-base',
                '#tp-inline-twister-dim-title-style_name .a-color-secondary',
                '.inline-twister-dim-title-value .a-text-bold'
            ];
            
            for (const selector of selectedStyleSelectors) {
                const element = document.querySelector(selector);
                if (element && element.textContent.trim()) {
                    const text = element.textContent.trim();
                    if (text.length < 100) { // 避免获取到太长的无关文本
                        styles.add(text);
                        console.log(`从选中状态提取样式: ${text} (${selector})`);
                    }
                }
            }
            
            // 方法2: 从多种样式按钮结构获取
            const styleButtonSelectors = [
                '[data-csa-c-slot-id*="style_name"] button',
                '.a-button-toggle[aria-labelledby*="style_name"]',
                '[data-csa-c-content-id*="style_name"] .a-button-list button',
                '[data-action="a-button-group"] button[data-a-button-group-name*="style"]',
                'ul[role="radiogroup"][data-action*="style"] button'
            ];
            
            for (const selector of styleButtonSelectors) {
                const buttons = document.querySelectorAll(selector);
                buttons.forEach(button => {
                    const text = button.textContent.trim();
                    const ariaLabel = button.getAttribute('aria-label') || '';
                    
                    if (text && this.isValidStyleText(text)) {
                        styles.add(text);
                        console.log(`从按钮提取样式: ${text}`);
                    } else if (ariaLabel && this.isValidStyleText(ariaLabel)) {
                        styles.add(ariaLabel);
                        console.log(`从aria-label提取样式: ${ariaLabel}`);
                    }
                });
            }
            
            // 方法3: 从产品标题中提取型号信息作为style
            const titleElement = document.querySelector('#productTitle');
            if (titleElement && styles.size === 0) {
                const title = titleElement.textContent;
                // 匹配常见的型号模式
                const modelMatches = title.match(/(Model\s+[A-Z0-9]+(?:\s+\([^)]+\))?)/gi);
                if (modelMatches) {
                    modelMatches.forEach(model => {
                        styles.add(model);
                        console.log(`从标题提取型号作为样式: ${model}`);
                    });
                }
            }
            
            // 方法4: 从脚本中提取style数据
            const scripts = document.querySelectorAll('script');
            for (const script of scripts) {
                const content = script.textContent;
                if (content.includes('dimensionValuesDisplayData')) {
                    try {
                        const styleMatch = content.match(/style_name[^}]+displayValue[^}]+/g);
                        if (styleMatch) {
                            styleMatch.forEach(match => {
                                const displayValue = match.match(/displayValue['"]\s*:\s*['"]([^'"]+)['"]/);
                                if (displayValue && displayValue[1]) {
                                    styles.add(displayValue[1]);
                                    console.log(`从脚本提取样式: ${displayValue[1]}`);
                                }
                            });
                        }
                    } catch (e) {
                        console.log('解析样式脚本失败:', e);
                    }
                }
            }
            
            // 方法5: 从特殊的变体选择区域获取，添加更严格的过滤
            const variantSections = document.querySelectorAll('.a-section[data-csa-c-type="widget"]');
            variantSections.forEach(section => {
                const sectionText = section.textContent.toLowerCase();
                if (sectionText.includes('model') || sectionText.includes('style') || sectionText.includes('type')) {
                    const buttons = section.querySelectorAll('button, .a-button');
                    buttons.forEach(button => {
                        const text = button.textContent.trim();
                        if (text && this.isValidStyleText(text)) {
                            styles.add(text);
                            console.log(`从变体区域提取样式: ${text}`);
                        }
                    });
                }
            });
            
            // 过滤掉无关的文本
            const filteredStyles = new Set();
            styles.forEach(style => {
                if (this.isValidStyleText(style)) {
                    filteredStyles.add(style);
                }
            });
            
            return Array.from(filteredStyles);

        } catch (error) {
            console.error('样式提取过程中出错:', error);
        }

        const styleArray = Array.from(filteredStyles);
        console.log(`最终样式列表 (${styleArray.length}项):`, styleArray);
        return styleArray;
    }
    
    isValidStyleText(text) {
        if (!text || typeof text !== 'string') return false;
        
        const cleanText = text.trim();
        
        // 长度检查
        if (cleanText.length < 2 || cleanText.length > 50) return false;
        
        // 排除视频控件和无关文本（支持多语言）
        const invalidTexts = [
            // 英文
            'Click to play video', 'Play', 'Mute', 'Seek to live', 'Playback Rate',
            'Chapters', 'Descriptions', 'Captions', 'Audio Track', 'Fullscreen',
            'Add to Cart', 'Buy Now', 'Add to List', 'See more', 'Currently unavailable',
            'Style:', '10+', '$', 'behind live',
            
            // 西班牙语
            'Estilo:', 'Modelo:',
            
            // 法语
            'Style:', 'Modèle:',
            
            // 德语
            'Stil:', 'Modell:',
            
            // 意大利语
            'Stile:', 'Modello:',
            
            // 中文
            '样式:', '型号:'
        ];
        
        // 不区分大小写检查
        const lowerText = cleanText.toLowerCase();
        if (invalidTexts.some(invalid => lowerText.includes(invalid.toLowerCase()))) return false;
        
        // 排除包含冒号结尾的标签
        if (cleanText.endsWith(':')) {
            return false;
        }
        
        // 只保留真正的样式选项（包含技术规格或型号的文本）
        const validPatterns = [
            /FHD|HD|4K|1080p|720p|240Hz|180Hz|165Hz|144Hz|120Hz|60Hz/i, // 显示器规格
            /Model\s+[A-Z0-9]+/i, // 型号
            /\b(Curved|Flat|IPS|VA|TN)\b/i, // 显示器类型
            /\b(Ambidextrous|Ergonomic|Gaming|Wireless|Wired)\b/i, // 产品特性
            /\b(Standard|Small|Large|Mini|Pro|Plus)\b/i, // 尺寸规格
            /\b\d+\s*(inch|mm|cm)\b/i // 尺寸数值
        ];
        
        return validPatterns.some(pattern => pattern.test(cleanText));
    }
    
    
    extractHotStatus() {
        try {
            console.log('开始检查商品库存状态...');
            
            // 策略1: 检查库存状态指示器
            const stockSelectors = [
                // 缺货指示器
                '[data-feature-name="availability"] .a-size-medium.a-color-price',
                '#availability .a-color-price',
                '#availability .a-color-state',
                '.a-offscreen',
                '.a-color-price',
                '.a-color-state'
            ];
            
            for (const selector of stockSelectors) {
                const elements = document.querySelectorAll(selector);
                for (const element of elements) {
                    const text = element.textContent.toLowerCase().trim();
                    
                    // 检查缺货关键词
                    const outOfStockKeywords = [
                        'out of stock',
                        'currently unavailable', 
                        'unavailable',
                        'temporarily out of stock',
                        'in stock soon',
                        '缺货',
                        '暂时缺货',
                        '库存不足',
                        'stock'
                    ];
                    
                    if (outOfStockKeywords.some(keyword => text.includes(keyword))) {
                        console.log(`✅ 检测到缺货状态: ${text}`);
                        return 'hot';
                    }
                }
            }
            
            // 策略2: 检查购买按钮状态
            const buyButton = document.querySelector('#add-to-cart-button') || 
                             document.querySelector('.a-button-input[aria-labelledby="submit.add-to-cart-announce"]');
            
            if (buyButton && buyButton.disabled) {
                console.log('✅ 检测到购买按钮被禁用 - 可能缺货');
                return 'hot';
            }
            
            // 策略3: 检查尺寸/颜色选项是否大量缺货
            const variantButtons = document.querySelectorAll([
                '[data-csa-c-content-id*="size"] .a-button-input',
                '[data-csa-c-content-id*="color"] .a-button-input',
                '.swatches .a-button-input'
            ].join(','));
            
            let disabledCount = 0;
            let totalCount = variantButtons.length;
            
            variantButtons.forEach(button => {
                if (button.disabled || button.classList.contains('a-button-disabled')) {
                    disabledCount++;
                }
            });
            
            // 如果超过70%的选项被禁用，认为是缺货/断码
            if (totalCount > 0 && (disabledCount / totalCount) > 0.7) {
                console.log(`✅ 检测到大量断码: ${disabledCount}/${totalCount} 选项不可用`);
                return 'hot';
            }
            
            console.log('商品库存正常，无缺货现象');
            return 'nohot';
            
        } catch (error) {
            console.error('库存状态检查失败:', error);
            return 'nohot';
        }
    }
    
    extractDescription() {
        try {
            console.log('开始提取商品描述...');
            
            // 策略1: About this item 区域
            const featureBullets = document.querySelector('#feature-bullets ul');
            if (featureBullets) {
                const listItems = featureBullets.querySelectorAll('li');
                if (listItems.length > 0) {
                    const features = [];
                    
                    listItems.forEach(li => {
                        const span = li.querySelector('span');
                        if (span) {
                            const text = span.textContent.trim();
                            // 更严格的过滤条件
                            if (text && 
                                text.length > 15 && 
                                !text.includes('Make sure') &&
                                !text.includes('See more') &&
                                !text.includes('查看更多') &&
                                !text.includes('›') &&
                                !text.match(/^\s*$/)) {
                                features.push(text);
                            }
                        }
                    });
                    
                    if (features.length > 0) {
                        const html = '<ul>' + features.map(f => `<li>${f}</li>`).join('') + '</ul>';
                        console.log(`✅ 从About this item提取到 ${features.length} 个特性`);
                        console.log('特性预览:', features[0].substring(0, 100));
                        return html;
                    }
                }
            }
            
            // 策略2: 产品描述区域
            const descSelectors = [
                '#productDescription',
                '#aplus_feature_div',
                '[data-feature-name="productDescription"]',
                '#productDetails_detailBullets_sections1'
            ];
            
            for (const selector of descSelectors) {
                const element = document.querySelector(selector);
                if (element) {
                    let text = element.textContent.trim();
                    if (text && text.length > 50) {
                        // 清理文本
                        text = text.replace(/\s+/g, ' ').trim();
                        if (text.length > 500) {
                            text = text.substring(0, 500) + '...';
                        }
                        console.log(`✅ 从 ${selector} 提取描述`);
                        console.log('描述预览:', text.substring(0, 100));
                        return `<p>${text}</p>`;
                    }
                }
            }
            
            // 策略3: 从页面标题和基本信息构建描述
            const title = document.querySelector('#productTitle');
            if (title) {
                const titleText = title.textContent.trim();
                if (titleText) {
                    console.log('✅ 使用产品标题作为描述');
                    return `<p>${titleText}</p>`;
                }
            }
            
            console.log('❌ 未找到任何有效的商品描述');
            return '';

        } catch (error) {
            console.error('描述提取失败:', error);
            return '';
        }
    }
}

// 初始化抓取器
console.log('⚙️ 正在初始化 AmazonProductScraper...');
const scraper = new AmazonProductScraper();
console.log('✅ AmazonProductScraper 初始化完成!', scraper);
