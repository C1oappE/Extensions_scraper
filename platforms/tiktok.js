console.log('🚀 TikTok_scraper content.js 已加载!');
console.log('📍 当前URL:', window.location.href);

class TikTokProductScraper {
    constructor() {
        console.log('🎯 TikTokProductScraper 类已初始化');
        // 根据实际TikTok Shop页面结构定义选择器
        this.selectors = {
            // 价格选择器 - 基于截图中的实际结构
            price: [
                'div[class*="flex"][class*="items-center"] span[class*="text"]', // 价格容器中的span
                '.sticky span[class*="text"]',
                'div.flex.items-center span',
                '[class*="price"]'
            ],
            // 主图选择器 - 轮播图中的图片
            mainImage: [
                'div[class*="slick-slide"][class*="slick-active"] img[class*="object-contain"]',
                'div[data-index="0"] img[class*="object-contain"]',
                'div.slick-slide.slick-active img',
                'img[class*="cursor-zoom"]'
            ],
            // 缩略图选择器
            thumbnailImages: [
                'div[class*="slick-track"] img[class*="object-contain"]',
                'img[loading="eager"][class*="object-contain"]',
                'div[class*="slick-list"] img'
            ],
            // 颜色选项选择器
            colorOptions: [
                'span[class*="UITextDisplay"]:not(:empty)', // Quality Blankets等文本
                'div[class*="border-2"][class*="rounded"] span[class*="text-center"]',
                'div[class*="flex-col"][class*="items-center"] span[class*="whitespace-nowrap"]'
            ],
            // 尺寸选项选择器
            sizeOptions: [
                'div[class*="gap-12"][class*="flex-wrap"] span[class*="UITextDisplay"]',
                'div[class*="rounded-4"][class*="border"] span[class*="text-center"]',
                'span[class*="P3-Regular"][class*="whitespace-nowrap"]'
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
                return true;
            }
            
            if (request.action === 'extractAndSaveProductData') {
                this.extractAndSaveData()
                    .then(data => sendResponse({ success: true, data }))
                    .catch(error => sendResponse({ success: false, error: error.message }));
                return true;
            }
            
            if (request.action === 'getProductDataForJson') {
                this.getProductDataForJson()
                    .then(data => sendResponse({ success: true, data }))
                    .catch(error => sendResponse({ success: false, error: error.message }));
                return true;
            }
            
            if (request.action === 'getProductInfo') {
                this.getProductInfo()
                    .then(data => sendResponse({ success: true, data }))
                    .catch(error => sendResponse({ success: false, error: error.message }));
                return true;
            }
            
            if (request.action === 'getCategoryList') {
                this.getCategoryList()
                    .then(data => sendResponse({ success: true, data }))
                    .catch(error => sendResponse({ success: false, error: error.message }));
                return true;
            }
            
            if (request.action === 'saveToDatabase') {
                this.saveToDatabase(request.data)
                    .then(result => sendResponse({ success: true, result }))
                    .catch(error => sendResponse({ success: false, error: error.message }));
                return true;
            }
        });
    }
    
    async getProductInfo() {
        console.log('🔍 TikTok: 获取基本商品信息...');
        try {
            const title = this.extractTitle();
            const price = this.extractPrice();
            const colors = this.extractColors();
            const sizes = this.extractSizes();
            const images = await this.extractImages();
            
            return {
                title: title || '未检测到',
                price: price || '未检测到',
                url: window.location.href,
                imageCount: images.length,
                colorCount: colors.length,
                sizeCount: sizes.length
            };
        } catch (error) {
            console.error('❌ TikTok: 获取商品信息失败:', error);
            return {
                title: '未检测到',
                price: '未检测到',
                url: window.location.href,
                imageCount: 0,
                colorCount: 0,
                sizeCount: 0
            };
        }
    }
    
    async extractAndSaveData() {
        try {
            console.log('开始提取并保存TikTok Shop商品数据...');
            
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
    
    async scrapeData() {
        try {
            console.log('开始抓取TikTok Shop商品数据...');
            
            const originalUrl = window.location.href;
            
            // 等待页面加载完成
            await this.waitForPageLoad();
            
            const title = this.extractTitle();
            const price = this.extractPrice();
            const images = await this.extractImages();
            const variants = await this.extractVariants();
            const description = this.extractDescription();
            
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
            
            // 提取原价（TikTok通常没有原价显示，使用现价作为原价）
            const originalPrice = price || 0;
            
            const data = {
                title: title,
                handle: this.generateHandle(title),
                link: originalUrl,
                body_html: description,
                price: price,
                original_price: originalPrice,  // 原价，如果没有则等于现价
                images: images,
                variants: variants,
                options: this.generateOptionsFromVariants(variants),
                tags: tagsString,
                hot: this.extractHotStatus(),
                vendor: this.extractVendor(),
                domain: window.location.hostname,
                platform: await this.getTikTokPlatformId(),  // 从API获取TikTok平台ID
                user_id: await this.getUserId(),
                scraped_at: new Date().toISOString(),
                scraper_version: "1.0.0",
                category: category,  // 从 tags 中提取倒数第二个值
                imageCount: images ? images.length : 0,
                variantCount: variants ? variants.length : 0
            };
            
            console.log('抓取到的数据:', data);
            
            if (!data.title) {
                throw new Error('无法获取商品标题');
            }
            
            if (!data.price) {
                console.warn('未能获取到价格信息');
            }
            
            return data;
            
        } catch (error) {
            console.error('数据抓取失败:', error);
            throw error;
        }
    }
    
    async waitForPageLoad() {
        // 等待关键元素加载和数据渲染
        const maxAttempts = 20;
        let attempts = 0;
        
        console.log('等待TikTok Shop页面加载...');
        
        while (attempts < maxAttempts) {
            // 检查多个关键元素
            const title = document.querySelector('h1');
            const price = document.querySelector('[class*="price"]');
            const images = document.querySelectorAll('img');
            
            if (title && title.textContent.trim() && images.length > 3) {
                console.log('✅ 页面加载完成，检测到关键元素');
                // 额外等待500ms确保所有数据加载完成
                await new Promise(resolve => setTimeout(resolve, 500));
                return;
            }
            
            await new Promise(resolve => setTimeout(resolve, 500));
            attempts++;
        }
        
        console.warn('⚠️ 页面加载超时，继续尝试抓取');
    }
    
    // 尝试从页面的window对象或脚本中提取数据
    async extractFromPageData() {
        try {
            console.log('🔍 尝试从页面数据中提取商品信息...');
            
            // TikTok可能将数据存储在window对象中
            const pageData = await this.executeInPage(() => {
                // 查找所有script标签中的数据
                const scripts = document.querySelectorAll('script');
                for (const script of scripts) {
                    const content = script.textContent;
                    // 查找包含商品数据的JSON
                    if (content.includes('product') || content.includes('price') || content.includes('sku')) {
                        try {
                            // 尝试提取JSON数据
                            const jsonMatch = content.match(/\{[\s\S]*?\}/);
                            if (jsonMatch) {
                                return JSON.parse(jsonMatch[0]);
                            }
                        } catch (e) {
                            continue;
                        }
                    }
                }
                return null;
            });
            
            if (pageData) {
                console.log('✅ 从页面数据中找到商品信息:', pageData);
                return pageData;
            }
            
            return null;
        } catch (error) {
            console.log('从页面数据提取失败:', error);
            return null;
        }
    }
    
    // 在页面上下文中执行代码
    executeInPage(func) {
        return new Promise((resolve) => {
            const script = document.createElement('script');
            const functionString = `(${func.toString()})()`;
            script.textContent = `
                window.__extractedData = ${functionString};
            `;
            document.head.appendChild(script);
            setTimeout(() => {
                const result = window.__extractedData;
                delete window.__extractedData;
                script.remove();
                resolve(result);
            }, 100);
        });
    }
    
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
            const platformId = await this.getTikTokPlatformId();
            
            console.log('📊 原始数据 - price:', data.price, 'original_price:', data.original_price);
            
            const dbData = {
                title: data.title || '',
                handle: data.handle || 'default-handle',
                body_html: data.body_html || '',
                vendor: data.vendor || 'Unknown',
                domain: data.domain || 'tiktok.com',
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
    
    showNotification(title, message, type = 'info') {
        try {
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
            
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 3000);
            
        } catch (error) {
            console.error('显示通知失败:', error);
        }
    }
    
    async getProductDataForJson() {
        try {
            console.log('📄 开始获取商品数据用于JSON下载...');
            
            const productData = await this.scrapeData();
            
            if (!productData) {
                throw new Error('无法获取商品数据');
            }
            
            const userSettings = await this.getUserSettings();
            const userId = await this.getUserIdByToken(userSettings.userToken);
            
            const jsonData = {
                title: productData.title || '',
                handle: productData.handle || 'default-handle',
                body_html: productData.body_html || '',
                vendor: productData.vendor || 'Unknown',
                domain: productData.domain || 'tiktok.com',
                platform: await this.getTikTokPlatformId(),  // 从API动态获取TikTok平台ID
                cid: parseInt(userSettings.categoryId),
                price: parseFloat(productData.price) || 0,
                original_price: parseFloat(productData.original_price) || parseFloat(productData.price) || 0,  // 原价，如果没有则等于现价
                user_id: userId,
                task_id: 0,
                type: 4,
                images: this.formatImages(productData.images || []),
                options: this.formatOptions(productData.variants || []),
                variants: this.formatVariants(productData.variants || []),
                tags: this.formatTagsAsArray(productData.tags),
                category: this.formatCategoryAsArray(productData.category),
                sales_volume: 0,
                visits: 0,
                additional_purchases: 0,
                metadata: {
                    timestamp: new Date().toISOString(),
                    url: window.location.href,
                    scraper_version: '1.0.0',
                    scraper_name: 'TikTok_scraper',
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
    
    async getDatabaseConfig() {
        return {
            serverHost: 'data.softwared.top',
            serverPort: 443,
            apiEndpoint: '/prod/api/v1/browser-plugins',
            apiKey: '',
            useHttps: true
        };
    }
    
    // 动态获取TikTok平台ID
    async getTikTokPlatformId() {
        try {
            console.log('🔍 开始从background获取TikTok平台ID...');
            
            const response = await chrome.runtime.sendMessage({ 
                action: 'getPlatformId',
                platformName: 'TikTok'
            });
            
            if (response && response.success && response.platformId) {
                console.log('✅ 获取到TikTok平台ID:', response.platformId);
                return response.platformId;
            }
            
            console.warn('⚠️ 获取平台ID失败，使用默认值8');
            return 8;
        } catch (error) {
            console.error('❌ 获取平台ID异常:', error);
            return 8;
        }
    }
    
    async getTikTokPlatformId_OLD() {
        try {
            console.log('🔍 开始从API获取TikTok平台ID...');
            
            const response = await fetch('https://data.softwared.top/prod/api/v1/platform', {
                method: 'GET',
                mode: 'cors',
                cache: 'no-cache'
            });
            
            if (response.ok) {
                const data = await response.json();
                if (data.code === 200 && data.data) {
                    // 查找platform_name为"TikTok"的平台
                    const tiktokPlatform = data.data.find(platform => 
                        platform.platform_name === 'TikTok' && platform.status === 1
                    );
                    
                    if (tiktokPlatform) {
                        console.log(`✅ 成功获取TikTok平台ID: ${tiktokPlatform.id}`);
                        return tiktokPlatform.id;
                    }
                }
            }
            
            console.warn('⚠️ 未能从API获取TikTok平台ID，使用默认值8');
            return 8; // 默认返回8作为TikTok的ID
            
        } catch (error) {
            console.error('❌ 获取TikTok平台ID失败:', error);
            return 8; // 出错时返回默认值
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
    
    // 通过Token查询user_id（通过background script避免CORS问题）
    async getUserIdByToken(token) {
        try {
            if (!token) {
                console.warn('Token为空');
                throw new Error('Token未设置,请在扩展选项中设置用户Token');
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
    
    formatImages(images) {
        if (!Array.isArray(images)) {
            return [];
        }
        
        return images.map((image, index) => {
            const imageId = Date.now() * 1000 + index;
            
            return {
                id: imageId,
                position: index + 1,
                src: typeof image === 'string' ? image : (image.src || image.url || '')
            };
        });
    }
    
    formatOptions(variants) {
        if (!Array.isArray(variants) || variants.length === 0) {
            return [];
        }
        
        const optionsMap = new Map();
        
        variants.forEach(variant => {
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
        
        return Array.from(optionsMap.values()).map(option => ({
            name: option.name,
            position: option.position,
            values: Array.from(option.values)
        }));
    }
    
    formatVariants(variants) {
        if (!Array.isArray(variants)) {
            return [];
        }
        
        return variants.map((variant, index) => {
            const titleParts = [];
            if (variant.option1 && variant.option1 !== 'Default Title') titleParts.push(variant.option1);
            if (variant.option2) titleParts.push(variant.option2);
            if (variant.option3) titleParts.push(variant.option3);
            const title = titleParts.length > 0 ? titleParts.join(' / ') : 'Default Title';
            
            const formattedVariant = {
                title: title,
                option1: variant.option1 || 'Default Title',
                price: variant.price || '0.00',
                position: index + 1,
                option2: variant.option2 || '',
                option3: variant.option3 || '',
                image_id: variant.image_id || null,
                weight: variant.weight || 0,
                weight_unit: variant.weight_unit || 'g',
                currency: variant.currency || 'USD',
                compare_at_price: variant.compare_at_price || '',
                barcode: variant.barcode || ''
            };
            
            return formattedVariant;
        });
    }
    
    formatTagsAsArray(tagsString) {
        try {
            if (!tagsString) {
                return [];
            }
            
            if (Array.isArray(tagsString)) {
                return tagsString;
            }
            
            if (typeof tagsString === 'string' && (tagsString.startsWith('[') || tagsString.startsWith('{'))) {
                try {
                    const parsed = JSON.parse(tagsString);
                    return Array.isArray(parsed) ? parsed : [parsed];
                } catch {
                    // 继续处理
                }
            }
            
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
    
    formatCategoryAsArray(categoryString) {
        try {
            if (!categoryString) {
                return [];
            }
            
            if (Array.isArray(categoryString)) {
                return categoryString;
            }
            
            if (typeof categoryString === 'string' && (categoryString.startsWith('[') || categoryString.startsWith('{'))) {
                try {
                    const parsed = JSON.parse(categoryString);
                    return Array.isArray(parsed) ? parsed : [parsed];
                } catch {
                    // 继续处理
                }
            }
            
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
    
    extractTitle() {
        console.log('开始提取标题...');
        
        // 策略1: 使用更精确的TikTok Shop选择器
        const titleSelectors = [
            'h1[class*="title"]',
            'h1[class*="Title"]',
            'h1[class*="product"]',
            'h1[class*="Product"]',
            '[class*="ProductTitle"]',
            '[class*="productTitle"]',
            'h1',
            '[data-testid="product-title"]'
        ];
        
        for (const selector of titleSelectors) {
            const element = document.querySelector(selector);
            if (element && element.textContent.trim() && element.textContent.trim().length > 10) {
                const title = element.textContent.trim();
                console.log(`✅ 从选择器 ${selector} 提取标题: ${title}`);
                return title;
            }
        }
        
        // 策略2: 从meta标签获取
        const metaTitle = document.querySelector('meta[property="og:title"]');
        if (metaTitle) {
            const title = metaTitle.getAttribute('content');
            console.log(`✅ 从meta标签提取标题: ${title}`);
            return title;
        }
        
        // 策略3: 从页面title获取
        const pageTitle = document.title;
        if (pageTitle && !pageTitle.includes('TikTok')) {
            console.log(`✅ 从页面title提取: ${pageTitle}`);
            return pageTitle.split('|')[0].trim();
        }
        
        console.log('❌ 未找到标题');
        return null;
    }
    
    extractPrice() {
        console.log('开始提取价格...');
        
        // 策略1: 查找折扣价格区域（-45% $17.98 格式）
        try {
            // 查找包含折扣百分比和价格的区域
            const priceContainers = document.querySelectorAll('div[class*="flex"], div[class*="sticky"]');
            for (const container of priceContainers) {
                const text = container.textContent;
                // 匹配 -XX% $XX.XX 格式
                const discountPriceMatch = text.match(/-\d+%\s*\$(\d+\.\d{2})/);
                if (discountPriceMatch) {
                    const price = parseFloat(discountPriceMatch[1]);
                    if (price > 0.01 && price < 10000) {
                        console.log(`✅ 从折扣区域提取价格: $${price}`);
                        return price;
                    }
                }
            }
        } catch (e) {
            console.log('策略1失败:', e);
        }
        
        // 策略2: 查找单独的价格span（排除shipping等关键词）
        try {
            const spans = document.querySelectorAll('span');
            const validPrices = [];
            
            for (const span of spans) {
                const text = span.textContent?.trim();
                if (text && text.match(/^\$\d+\.\d{2}$/)) {
                    const price = parseFloat(text.substring(1));
                    
                    // 检查该span的父元素文本，排除包含shipping的
                    const parentText = span.parentElement?.textContent || '';
                    if (!parentText.toLowerCase().includes('shipping') && 
                        !parentText.toLowerCase().includes('delivery') &&
                        price > 0.01 && price < 10000) {
                        validPrices.push(price);
                        console.log(`找到候选价格: $${price} (父元素: ${parentText.substring(0, 50)})`);
                    }
                }
            }
            
            // 如果找到多个价格，取第一个（通常是当前价格）
            if (validPrices.length > 0) {
                const price = validPrices[0];
                console.log(`✅ 从span元素提取价格: $${price}`);
                return price;
            }
        } catch (e) {
            console.log('策略2失败:', e);
        }
        
        // 策略3: 从页面上半部分查找价格（商品价格通常在顶部）
        try {
            // 只搜索页面前5000个字符
            const bodyText = document.body.textContent.substring(0, 5000);
            const allPrices = bodyText.match(/\$(\d+\.\d{2})/g);
            
            if (allPrices && allPrices.length > 0) {
                const prices = allPrices
                    .map(p => parseFloat(p.substring(1)))
                    .filter(p => p > 0.01 && p < 10000); // 价格范围：$0.01-$10000
                
                if (prices.length > 0) {
                    // 去重并排序
                    const uniquePrices = [...new Set(prices)].sort((a, b) => a - b);
                    // 通常第一个或第二个价格是商品价格（第一个可能是折扣价）
                    const price = uniquePrices[0];
                    console.log(`✅ 从页面顶部提取价格: $${price} (候选价格: ${uniquePrices.join(', ')})`);
                    return price;
                }
            }
        } catch (e) {
            console.log('策略3失败:', e);
        }
        
        console.log('❌ 未找到价格信息');
        return null;
    }
    
    async extractImages() {
        const validImages = [];
        const processedUrls = new Set();
        
        try {
            console.log('开始提取商品图片...');
            
            // 策略1: 从所有slick-slide元素中提取（基于data-index）
            try {
                console.log('策略1: 从slick-slide提取（按data-index排序）');
                
                // 查找所有带data-index的slide
                const slides = document.querySelectorAll('div[data-index]');
                console.log(`找到 ${slides.length} 个带data-index的slide`);
                
                // 按data-index排序
                const sortedSlides = Array.from(slides).sort((a, b) => {
                    const indexA = parseInt(a.getAttribute('data-index')) || 0;
                    const indexB = parseInt(b.getAttribute('data-index')) || 0;
                    return indexA - indexB;
                });
                
                for (const slide of sortedSlides) {
                    const img = slide.querySelector('img[class*="cursor-zoom"]') || 
                               slide.querySelector('img[class*="object-contain"]') ||
                               slide.querySelector('img');
                    
                    if (img && img.src) {
                        const cleanUrl = this.getCleanImageUrl(img.src);
                        if (!processedUrls.has(cleanUrl) && this.isValidProductImage(cleanUrl)) {
                            processedUrls.add(cleanUrl);
                            validImages.push(cleanUrl);
                            const dataIndex = slide.getAttribute('data-index');
                            console.log(`✅ Slide[${dataIndex}] 图片 ${validImages.length}: ${cleanUrl.substring(0, 100)}`);
                        }
                    }
                }
            } catch (e) {
                console.log('策略1失败:', e);
            }
            
            // 策略2: 从slick-track中提取（备用）
            if (validImages.length < 3) {
                try {
                    console.log('策略2: 从slick-track提取');
                    const slickTrack = document.querySelector('div[class*="slick-track"]');
                    if (slickTrack) {
                        const images = slickTrack.querySelectorAll('img[class*="object-contain"]');
                        console.log(`找到 ${images.length} 张轮播图图片`);
                        
                        for (const img of images) {
                            const cleanUrl = this.getCleanImageUrl(img.src);
                            if (!processedUrls.has(cleanUrl) && this.isValidProductImage(cleanUrl)) {
                                processedUrls.add(cleanUrl);
                                validImages.push(cleanUrl);
                                console.log(`✅ slick-track图片 ${validImages.length}: ${cleanUrl.substring(0, 100)}`);
                            }
                        }
                    }
                } catch (e) {
                    console.log('策略2失败:', e);
                }
            }
            
            // 策略3: 查找所有包含ttcdn的高质量图片
            if (validImages.length < 5) {
                try {
                    console.log('策略3: 查找所有ttcdn图片');
                    const allImages = document.querySelectorAll('img');
                    
                    for (const img of allImages) {
                        const src = img.src;
                        // TikTok CDN图片，且包含商品图片特征
                        if (src && src.includes('ttcdn') && src.includes('tos-useast5')) {
                            const cleanUrl = this.getCleanImageUrl(src);
                            if (!processedUrls.has(cleanUrl) && 
                                this.isValidProductImage(cleanUrl) &&
                                !src.includes('avatar') &&
                                !src.includes('logo') &&
                                !src.includes('icon')) {
                                processedUrls.add(cleanUrl);
                                validImages.push(cleanUrl);
                                console.log(`✅ ttcdn图片 ${validImages.length}: ${cleanUrl.substring(0, 100)}`);
                            }
                        }
                    }
                } catch (e) {
                    console.log('策略3失败:', e);
                }
            }
            
            // 策略4: 从meta标签提取（最后备用）
            if (validImages.length === 0) {
                try {
                    console.log('策略4: 从meta标签提取');
                    const metaImage = document.querySelector('meta[property="og:image"]');
                    if (metaImage) {
                        const imageUrl = metaImage.getAttribute('content');
                        if (imageUrl && this.isValidProductImage(imageUrl)) {
                            validImages.push(imageUrl);
                            console.log(`✅ meta标签图片: ${imageUrl}`);
                        }
                    }
                } catch (e) {
                    console.log('策略4失败:', e);
                }
            }
            
        } catch (error) {
            console.error('图片提取过程中出错:', error);
        }
        
        console.log(`\n✅ 最终结果: ${validImages.length} 张商品图片`);
        validImages.forEach((url, index) => {
            console.log(`  ${index + 1}. ${url.substring(0, 120)}`);
        });
        
        // 返回所有图片，不限制数量（或者限制在10张）
        return validImages.slice(0, 10);
    }
    
    // 清理图片URL，移除不必要的参数
    getCleanImageUrl(url) {
        if (!url) return url;
        
        try {
            // TikTok图片URL通常包含很多参数，保留基础URL
            const urlObj = new URL(url);
            // 保留主要路径，移除查询参数中的尺寸限制
            let cleanUrl = url.split('?')[0];
            
            // 如果URL太短，保留原始URL
            if (cleanUrl.length < 50) {
                return url;
            }
            
            return cleanUrl;
        } catch (e) {
            return url;
        }
    }
    
    
    isValidProductImage(url) {
        if (!url || typeof url !== 'string') return false;
        
        // 排除data URLs和无效URLs
        if (url.startsWith('data:') || url.length < 10) return false;
        
        // 排除明显的非商品图片
        const excludePatterns = [
            'logo', 'Logo', 'LOGO',
            'avatar', 'Avatar',
            'icon', 'Icon',
            'sprite',
            'placeholder',
            'loading',
            'default',
            'blank',
            'transparent'
        ];
        
        for (const pattern of excludePatterns) {
            if (url.toLowerCase().includes(pattern.toLowerCase())) {
                return false;
            }
        }
        
        // 必须是图片格式或包含image
        return url.match(/\.(jpg|jpeg|png|webp|gif)/i) || url.includes('image') || url.includes('img');
    }
    
    async extractVariants() {
        const variants = [];
        
        try {
            console.log('开始提取商品变体...');
            
            const basePrice = this.extractPrice();
            
            // 提取颜色选项
            const colors = await this.extractColorOptions();
            console.log(`找到 ${colors.length} 个颜色选项:`, colors);
            
            // 提取尺寸选项
            const sizes = await this.extractSizeOptions();
            console.log(`找到 ${sizes.length} 个尺寸选项:`, sizes);
            
            // 提取其他选项
            const otherOptions = await this.extractOtherOptions();
            console.log(`找到 ${otherOptions.length} 个其他选项:`, otherOptions);
            
            // 如果没有找到任何选项,创建默认变体
            if (colors.length === 0 && sizes.length === 0 && otherOptions.length === 0) {
                console.log('未找到任何选项,创建默认变体');
                variants.push({
                    title: 'Default Title',
                    option1: 'Default Title',
                    option2: '',
                    option3: '',
                    price: (basePrice || 0).toFixed(2),
                    position: 1,
                    image_id: null,
                    weight: 0,
                    weight_unit: 'g',
                    currency: 'USD',
                    compare_at_price: '',
                    barcode: ''
                });
            } else {
                // 生成所有可能的变体组合
                const colorOptions = colors.length > 0 ? colors : [''];
                const sizeOptions = sizes.length > 0 ? sizes : [''];
                const otherOptionsArray = otherOptions.length > 0 ? otherOptions : [''];
                
                let position = 1;
                for (const color of colorOptions) {
                    for (const size of sizeOptions) {
                        for (const other of otherOptionsArray) {
                            const titleParts = [color, size, other].filter(part => part && part.length > 0);
                            const title = titleParts.length > 0 ? titleParts.join(' / ') : 'Default Title';
                            
                            variants.push({
                                title: title,
                                option1: color || 'Default Title',
                                option2: size || '',
                                option3: other || '',
                                price: (basePrice || 0).toFixed(2),
                                position: position++,
                                image_id: null,
                                weight: 0,
                                weight_unit: 'g',
                                currency: 'USD',
                                compare_at_price: '',
                                barcode: ''
                            });
                        }
                    }
                }
            }
            
        } catch (error) {
            console.error('变体提取过程中出错:', error);
            // 出错时返回默认变体
            const basePrice = this.extractPrice();
            return [{
                title: 'Default Title',
                option1: 'Default Title',
                option2: '',
                option3: '',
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
        
        console.log(`✅ 提取到 ${variants.length} 个变体`);
        return variants;
    }
    
    // 提取颜色选项（基于实际TikTok Shop DOM结构）
    async extractColorOptions() {
        const colors = new Set();
        
        try {
            console.log('开始提取颜色选项...');
            
            // 策略1: 精确定位Color区域，查找带图片的按钮
            try {
                // 查找Color:标签
                const walker = document.createTreeWalker(
                    document.body,
                    NodeFilter.SHOW_TEXT,
                    null
                );
                
                let foundColorLabel = false;
                let colorContainer = null;
                
                while (walker.nextNode()) {
                    const node = walker.currentNode;
                    if (node.textContent?.trim() === 'Color:') {
                        foundColorLabel = true;
                        colorContainer = node.parentElement?.parentElement;
                        console.log('✅ 找到Color:标签');
                        break;
                    }
                }
                
                // 在Color容器内查找所有带图片的选项
                if (foundColorLabel && colorContainer) {
                    // 查找所有包含图片的div
                    const colorButtons = colorContainer.querySelectorAll('div[class*="cursor-pointer"]');
                    console.log(`在Color容器中找到 ${colorButtons.length} 个可点击元素`);
                    
                    for (const button of colorButtons) {
                        // 确认有图片
                        const img = button.querySelector('img');
                        if (img) {
                            // 查找颜色名称文本
                            const spans = button.querySelectorAll('span');
                            for (const span of spans) {
                                const text = span.textContent?.trim();
                                // 颜色名称通常比较短，且不包含数字和特殊符号
                                if (text && 
                                    text.length >= 3 && 
                                    text.length < 30 &&
                                    !text.includes('Size') &&
                                    !text.includes('$') &&
                                    !text.match(/^\d+$/)) {  // 排除纯数字
                                    colors.add(text);
                                    console.log(`✅ Color容器中找到颜色: ${text}`);
                                }
                            }
                        }
                    }
                }
            } catch (e) {
                console.log('策略1失败:', e);
            }
            
            // 策略2: 如果策略1失败，查找所有带图片且带文字的按钮
            if (colors.size === 0) {
                try {
                    console.log('策略1未找到，使用策略2...');
                    
                    // 查找所有包含图片的div
                    const allDivs = document.querySelectorAll('div[class*="border"][class*="rounded"]');
                    
                    for (const div of allDivs) {
                        const img = div.querySelector('img');
                        if (img) {
                            const span = div.querySelector('span[class*="text-center"]');
                            if (span) {
                                const text = span.textContent?.trim();
                                // 检查是否是颜色相关文本
                                if (text && text.length >= 3 && text.length < 30) {
                                    // 确认这个div在Color区域（通过查找父元素）
                                    let parent = div.parentElement;
                                    let depth = 0;
                                    let inColorSection = false;
                                    
                                    while (parent && depth < 10) {
                                        if (parent.textContent?.includes('Color:')) {
                                            inColorSection = true;
                                            break;
                                        }
                                        parent = parent.parentElement;
                                        depth++;
                                    }
                                    
                                    if (inColorSection) {
                                        colors.add(text);
                                        console.log(`✅ 图片按钮找到颜色: ${text}`);
                                    }
                                }
                            }
                        }
                    }
                } catch (e) {
                    console.log('策略2失败:', e);
                }
            }
            
        } catch (error) {
            console.error('提取颜色选项失败:', error);
        }
        
        const colorArray = Array.from(colors);
        console.log(`✅ 最终提取到 ${colorArray.length} 个颜色选项:`, colorArray);
        return colorArray;
    }
    
    // 提取尺寸选项（基于实际TikTok Shop DOM结构）
    async extractSizeOptions() {
        const sizes = new Set();
        
        try {
            console.log('开始提取尺寸选项...');
            
            // 定义尺码匹配函数
            const isSizeText = (text) => {
                if (!text || text.length > 50) return false;
                
                text = text.trim();
                
                // 标准字母尺码：XS, S, M, L, XL, XXL, XXXL, XXXXL, XXXXXL等
                if (/^(XS|S|M|L|XL|XXL|XXXL|XXXXL|XXXXXL|2XL|3XL|4XL|5XL|6XL|7XL)$/i.test(text)) {
                    return true;
                }
                
                // 国际鞋码格式：CN36, US7, UK5, EU38等
                if (/^(CN|US|UK|EU|JP)\s*\d+(\.\d+)?$/i.test(text)) {
                    return true;
                }
                
                // 鞋码格式：4-5.5 Women/3-4Men, 6-7 Women等
                if (/^\d+(\.\d+)?-\d+(\.\d+)?\s*(Women|Men|Woman|Man|W|M)/i.test(text)) {
                    return true;
                }
                
                // 简单鞋码范围：4-5.5, 6-7, 7.5-8.5等（但要避免日期格式）
                if (/^\d+(\.\d+)?-\d+(\.\d+)?$/.test(text)) {
                    const parts = text.split('-');
                    const first = parseFloat(parts[0]);
                    const second = parseFloat(parts[1]);
                    // 鞋码通常在3-15之间，且第二个数字大于第一个
                    if (first >= 3 && first <= 15 && second > first && second <= 16) {
                        return true;
                    }
                }
                
                // 尺寸格式：40x50in, 50x60cm等
                if (/^\d+x\d+(in|cm|mm|ft)?$/i.test(text)) {
                    return true;
                }
                
                // 单纯数字尺码（需要谨慎，只在Size区域才接受）
                // 这个会在后续检查中进一步验证
                if (/^\d+(\.\d+)?$/.test(text)) {
                    const num = parseFloat(text);
                    // 常见鞋码范围：3-50（包括CN、US、EU码）
                    if (num >= 3 && num <= 50) {
                        return 'maybe'; // 标记为可能是尺码，需要上下文验证
                    }
                }
                
                return false;
            };
            
            // 策略1: 直接全局搜索所有尺码格式
            try {
                console.log('策略1: 全局搜索所有尺码格式（字母+数字格式）');
                
                const allElements = document.querySelectorAll('div, span, button, [role="button"]');
                console.log(`扫描 ${allElements.length} 个元素...`);
                
                let foundSizeOptions = [];
                
                for (const element of allElements) {
                    const text = element.textContent?.trim();
                    
                    // 使用尺码匹配函数
                    const sizeMatch = isSizeText(text);
                    if (sizeMatch) {
                        const className = element.className || '';
                        const isClickable = className.includes('cursor') || 
                                          className.includes('button') ||
                                          className.includes('rounded') ||
                                          className.includes('border') ||
                                          element.tagName === 'BUTTON';
                        
                        const info = {
                            text: text,
                            isClickable: isClickable,
                            element: element,
                            isMaybe: sizeMatch === 'maybe' // 标记为不确定的尺码
                        };
                        foundSizeOptions.push(info);
                        
                        console.log(`📋 找到候选尺码: ${text}, 可点击:${isClickable}, 不确定:${sizeMatch === 'maybe'}`);
                    }
                }
                
                console.log(`\n总共找到 ${foundSizeOptions.length} 个候选尺码`);
                
                // 分析候选项
                if (foundSizeOptions.length > 0) {
                    const clickableOptions = foundSizeOptions.filter(opt => opt.isClickable);
                    
                    console.log(`- 可点击: ${clickableOptions.length} 个`);
                    
                    // 优先使用可点击的选项
                    const candidateOptions = clickableOptions.length > 0 ? clickableOptions : foundSizeOptions;
                    
                    for (const opt of candidateOptions) {
                        // 检查前面是否有图片（颜色选项通常有图片）
                        const prevSibling = opt.element.previousElementSibling;
                        const hasColorImage = prevSibling && prevSibling.querySelector('img');
                        
                        if (hasColorImage) {
                            console.log(`⚠️ ${opt.text} 前面有图片，可能是颜色选项，跳过`);
                            continue;
                        }
                        
                        // 检查是否在Size区域附近（向上查找8层）
                        let inSizeSection = false;
                        let parent = opt.element.parentElement;
                        let depth = 0;
                        
                        while (parent && depth < 8) {
                            const parentText = parent.textContent || '';
                            if (parentText.includes('Size:') || parentText.includes('size:')) {
                                inSizeSection = true;
                                break;
                            }
                            // 如果在Color区域，不要添加
                            if (parentText.includes('Color:') && !parentText.includes('Size:')) {
                                inSizeSection = false;
                                break;
                            }
                            parent = parent.parentElement;
                            depth++;
                        }
                        
                        // 对于不确定的尺码（isMaybe），必须在Size区域
                        if (opt.isMaybe) {
                            if (inSizeSection) {
                                sizes.add(opt.text);
                                console.log(`✅ 添加不确定尺码: ${opt.text} (在Size区域)`);
                            } else {
                                console.log(`⚠️ ${opt.text} 是不确定尺码且不在Size区域，跳过`);
                            }
                        } else {
                            // 对于明确的尺码（如CN36, S, M, L等），可以宽松一些
                            if (inSizeSection || candidateOptions.length <= 10) {
                                sizes.add(opt.text);
                                console.log(`✅ 添加尺码: ${opt.text} (在Size区域: ${inSizeSection})`);
                            } else {
                                console.log(`⚠️ ${opt.text} 不在Size区域，跳过`);
                            }
                        }
                    }
                }
            } catch (e) {
                console.log('策略1失败:', e);
            }
            
            // 策略2: 查找Size标签附近的所有文本
            if (sizes.size === 0) {
                try {
                    console.log('策略2: 查找Size标签附近的文本');
                    
                    const allText = document.body.innerText;
                    if (allText.includes('Size') || allText.includes('size')) {
                        console.log('✅ 页面包含Size关键词');
                        
                        // 查找所有元素
                        const allElements = document.querySelectorAll('*');
                        
                        for (const element of allElements) {
                            // 检查元素自身或父元素是否包含Size关键词
                            let nearSize = false;
                            let parent = element;
                            let depth = 0;
                            
                            while (parent && depth < 5) {
                                const parentText = parent.textContent || '';
                                if (parentText.includes('Size:') || parentText.includes('size:')) {
                                    nearSize = true;
                                    break;
                                }
                                parent = parent.parentElement;
                                depth++;
                            }
                            
                            if (nearSize) {
                                const text = element.textContent?.trim();
                                if (isSizeText(text)) {
                                    sizes.add(text);
                                    console.log(`✅ Size区域找到: ${text}`);
                                }
                            }
                        }
                    }
                } catch (e) {
                    console.log('策略2失败:', e);
                }
            }
            
        } catch (error) {
            console.error('提取尺寸选项失败:', error);
        }
        
        const sizeArray = Array.from(sizes);
        console.log(`\n✅ 最终提取到 ${sizeArray.length} 个尺寸选项:`, sizeArray);
        return sizeArray;
    }
    
    // 提取其他选项（如样式、型号等）
    async extractOtherOptions() {
        const options = new Set();
        
        try {
            // 查找其他选项选择器（排除已知的颜色和尺寸）
            const optionElements = document.querySelectorAll('[class*="option"], [class*="Option"]');
            for (const element of optionElements) {
                const text = element.textContent;
                // 排除颜色和尺寸
                if (text && 
                    !text.toLowerCase().includes('color') && 
                    !text.toLowerCase().includes('colour') &&
                    !text.toLowerCase().includes('size')) {
                    
                    const buttons = element.querySelectorAll('button, [role="button"]');
                    for (const button of buttons) {
                        const optionText = button.textContent?.trim();
                        if (optionText && optionText.length > 0 && optionText.length < 50) {
                            options.add(optionText);
                        }
                    }
                }
            }
            
        } catch (error) {
            console.error('提取其他选项失败:', error);
        }
        
        return Array.from(options);
    }
    
    generateOptionsFromVariants(variants) {
        if (!Array.isArray(variants) || variants.length === 0) {
            return [];
        }
        
        const optionsMap = new Map();
        
        variants.forEach(variant => {
            if (variant.option1 && variant.option1 !== 'Default Title') {
                if (!optionsMap.has('Option1')) {
                    optionsMap.set('Option1', {
                        name: 'Option1',
                        position: 1,
                        values: new Set()
                    });
                }
                optionsMap.get('Option1').values.add(variant.option1);
            }
        });
        
        return Array.from(optionsMap.values()).map(option => ({
            name: option.name,
            position: option.position,
            values: Array.from(option.values)
        }));
    }
    
    extractDescription() {
        try {
            console.log('开始提取商品描述HTML...');
            
            // 优先尝试生成格式化的详情HTML（总是返回内容）
            const formattedHtml = this.generateFormattedDetailsHtml();
            if (formattedHtml) {
                console.log('✅ 成功生成格式化的Details HTML');
                return formattedHtml;
            }
            
            console.log('⚠️ 格式化生成失败，尝试其他方式...');
            
            // TikTok Shop商品详情选择器（Details区域）
            const detailsSelectors = [
                // 主要的Details内容区域
                '[class*="ProductDetail"]',
                '[class*="product-detail"]',
                '[class*="ProductDescription"]',
                '[class*="product-description"]',
                'div[class*="Description"]',
                // 可能包含详情的通用区域
                'div[id*="detail"]',
                'div[id*="description"]',
                'section[class*="detail"]',
                'section[class*="description"]'
            ];
            
            // 策略1: 查找Details标题下的内容
            const detailsHeadings = document.querySelectorAll('h2, h3, h4, div[class*="title"], div[class*="Title"]');
            for (const heading of detailsHeadings) {
                const headingText = heading.textContent?.trim().toLowerCase();
                if (headingText && (headingText.includes('detail') || headingText.includes('description') || headingText === 'details')) {
                    console.log(`✅ 找到Details标题: ${heading.textContent}`);
                    
                    // 查找标题后的内容区域
                    let contentElement = heading.nextElementSibling;
                    if (contentElement) {
                        const html = contentElement.innerHTML;
                        if (html && html.length > 20) {
                            console.log(`✅ 从Details标题后提取HTML (${html.length}字符)`);
                            return this.cleanDescriptionHtml(html);
                        }
                    }
                    
                    // 尝试获取父元素的内容
                    const parent = heading.parentElement;
                    if (parent) {
                        // 克隆父元素，移除标题
                        const clone = parent.cloneNode(true);
                        const headingClone = clone.querySelector('h2, h3, h4, div[class*="title"], div[class*="Title"]');
                        if (headingClone) {
                            headingClone.remove();
                        }
                        const html = clone.innerHTML;
                        if (html && html.length > 20) {
                            console.log(`✅ 从Details父元素提取HTML (${html.length}字符)`);
                            return this.cleanDescriptionHtml(html);
                        }
                    }
                }
            }
            
            // 策略2: 使用选择器直接查找
            for (const selector of detailsSelectors) {
                const element = document.querySelector(selector);
                if (element) {
                    const html = element.innerHTML;
                    if (html && html.length > 50) {
                        console.log(`✅ 从选择器 ${selector} 提取HTML (${html.length}字符)`);
                        return this.cleanDescriptionHtml(html);
                    }
                }
            }
            
            // 策略3: 查找包含大量文本内容的div
            const allDivs = document.querySelectorAll('div');
            for (const div of allDivs) {
                const html = div.innerHTML;
                const text = div.textContent?.trim() || '';
                
                // 如果这个div包含大量文本且HTML标签较多，可能是详情区域
                if (text.length > 200 && html.length > 300) {
                    const tagCount = (html.match(/<[^>]+>/g) || []).length;
                    if (tagCount > 5) {
                        // 检查是否包含"detail"或相关关键词
                        const className = div.className || '';
                        const id = div.id || '';
                        if (className.toLowerCase().includes('detail') || 
                            className.toLowerCase().includes('description') ||
                            id.toLowerCase().includes('detail') ||
                            id.toLowerCase().includes('description')) {
                            console.log(`✅ 从div提取详情HTML (${html.length}字符)`);
                            return this.cleanDescriptionHtml(html);
                        }
                    }
                }
            }
            
            // 策略4: 最后的备用方案 - 生成简单的描述
            console.log('⚠️ 所有提取策略失败，生成简单描述');
            const fallbackDesc = this.generateFallbackDescription();
            if (fallbackDesc) {
                return fallbackDesc;
            }
            
            console.log('⚠️ 未能生成任何描述');
            return '';
            
        } catch (error) {
            console.error('描述提取失败:', error);
            // 即使出错，也尝试生成基本描述
            try {
                return this.generateFallbackDescription() || '';
            } catch (e) {
                return '';
            }
        }
    }
    
    // 生成备用描述（最后的保障）
    generateFallbackDescription() {
        try {
            let parts = [];
            
            // 商品标题
            const title = this.extractTitle();
            if (title) {
                parts.push(title);
            }
            
            // meta描述
            const metaDesc = document.querySelector('meta[name="description"]')?.getAttribute('content') ||
                           document.querySelector('meta[property="og:description"]')?.getAttribute('content');
            if (metaDesc) {
                parts.push(metaDesc);
            }
            
            // OG标题
            const ogTitle = document.querySelector('meta[property="og:title"]')?.getAttribute('content');
            if (ogTitle && ogTitle !== title) {
                parts.push(ogTitle);
            }
            
            if (parts.length > 0) {
                const text = parts.join(' ');
                console.log(`✅ 生成备用描述 (${text.length}字符)`);
                return `<p>${this.escapeHtml(text)}</p>`;
            }
            
            return null;
        } catch (error) {
            console.error('生成备用描述失败:', error);
            return null;
        }
    }
    
    // 生成格式化的Details HTML（仿照既定格式）
    generateFormattedDetailsHtml() {
        try {
            console.log('开始生成格式化的Details HTML...');
            
            // 先尝试提取Details表格数据
            const detailsData = this.extractDetailsTableData();
            
            let htmlParts = [];
            
            // 添加标题部分
            htmlParts.push('About this product');
            htmlParts.push('Product details');
            
            // 如果提取到了Details数据，使用它们
            if (detailsData && detailsData.length > 0) {
                console.log(`✅ 使用提取的${detailsData.length}个Details项`);
                detailsData.forEach(item => {
                    htmlParts.push(`${item.label}: ${item.value}`);
                });
            } else {
                // 如果没有提取到Details，就用已有的商品信息生成
                console.log('⚠️ 未找到Details数据，使用商品信息生成描述');
                
                // 获取商品标题
                const title = this.extractTitle();
                if (title) {
                    htmlParts.push(title);
                }
                
                // 获取价格
                const price = this.extractPrice();
                if (price) {
                    htmlParts.push(`Price: $${price}`);
                }
                
                // 获取品牌/供应商
                const vendor = this.extractVendor();
                if (vendor) {
                    htmlParts.push(`Brand: ${vendor}`);
                }
                
                // 获取颜色选项
                const colors = this.extractColorOptions();
                if (colors && colors.length > 0) {
                    htmlParts.push(`Available Colors: ${colors.join(', ')}`);
                }
                
                // 获取尺寸选项
                const sizes = this.extractSizeOptions();
                if (sizes && sizes.length > 0) {
                    htmlParts.push(`Available Sizes: ${sizes.join(', ')}`);
                }
                
                // 获取其他选项
                const otherOptions = this.extractOtherOptions();
                if (otherOptions && otherOptions.length > 0) {
                    htmlParts.push(`Options: ${otherOptions.join(', ')}`);
                }
            }
            
            // 如果有meta描述，添加到末尾
            const metaDesc = document.querySelector('meta[name="description"]')?.getAttribute('content') ||
                           document.querySelector('meta[property="og:description"]')?.getAttribute('content');
            if (metaDesc) {
                htmlParts.push(metaDesc);
            }
            
            // 检查是否有足够的内容
            const contentParts = htmlParts.slice(2); // 去掉"About this product"和"Product details"
            
            if (contentParts.length === 0) {
                console.log('⚠️ 没有任何产品详情内容');
                return null;
            }
            
            // 组合成段落
            const combinedText = htmlParts.join(' ');
            const html = `<p>${this.escapeHtml(combinedText)}</p>`;
            
            console.log(`✅ 生成格式化HTML (${html.length}字符, ${contentParts.length}个详情项)`);
            return html;
            
        } catch (error) {
            console.error('生成格式化Details HTML失败:', error);
            return null;
        }
    }
    
    // 提取Details表格数据
    extractDetailsTableData() {
        try {
            const details = [];
            
            // 策略1: 查找"Details"标题下的表格结构
            const allHeadings = document.querySelectorAll('h2, h3, h4, div, span');
            for (const heading of allHeadings) {
                const text = heading.textContent?.trim().toLowerCase();
                if (text === 'details' || text === 'product details') {
                    console.log('✅ 找到Details标题');
                    
                    // 查找该标题后的内容区域
                    let container = heading.parentElement;
                    let attempts = 0;
                    
                    while (container && attempts < 5) {
                        // 查找所有可能的label-value对
                        const rows = container.querySelectorAll('div[class*="row"], tr, [class*="item"]');
                        
                        if (rows.length > 0) {
                            for (const row of rows) {
                                const labelEl = row.querySelector('[class*="label"], th, dt, div:first-child');
                                const valueEl = row.querySelector('[class*="value"], td, dd, div:last-child');
                                
                                if (labelEl && valueEl) {
                                    const label = labelEl.textContent?.trim();
                                    const value = valueEl.textContent?.trim();
                                    
                                    // 过滤无效的Details项
                                    const isValid = label && value && label !== value &&
                                                   label.length > 2 && label.length < 50 &&
                                                   !/^\d+$/.test(label) && // 排除纯数字
                                                   !/^\d+\(\d+\)/.test(label) && // 排除评分格式
                                                   !label.toLowerCase().includes('sold'); // 排除包含sold的
                                    
                                    if (isValid) {
                                        details.push({ label, value });
                                        console.log(`📋 提取: ${label} = ${value}`);
                                    }
                                }
                            }
                        }
                        
                        // 如果找到数据就停止
                        if (details.length > 0) break;
                        
                        container = container.parentElement;
                        attempts++;
                    }
                    
                    if (details.length > 0) break;
                }
            }
            
            // 策略2: 直接查找典型的Details表格结构
            if (details.length === 0) {
                console.log('尝试策略2: 查找典型表格结构');
                
                // 查找包含左右两列的结构
                const allDivs = document.querySelectorAll('div');
                
                for (const div of allDivs) {
                    const children = Array.from(div.children);
                    
                    // 检查是否是两列布局
                    if (children.length >= 2) {
                        let potentialDetails = [];
                        
                        // 检查前几个子元素
                        for (let i = 0; i < Math.min(20, children.length - 1); i += 2) {
                            const leftEl = children[i];
                            const rightEl = children[i + 1];
                            
                            const leftText = leftEl?.textContent?.trim();
                            const rightText = rightEl?.textContent?.trim();
                            
                            // 过滤掉明显不是Details的内容
                            const isInvalidLabel = (text) => {
                                if (!text) return true;
                                // 排除纯数字或评分格式
                                if (/^\d+$/.test(text) || /^\d+\(\d+\)/.test(text)) return true;
                                // 排除包含"sold"的
                                if (text.toLowerCase().includes('sold')) return true;
                                // 排除太短的（小于2个字符）
                                if (text.length < 2) return true;
                                return false;
                            };
                            
                            // 检查是否像Details项（左边短，右边可能更长）
                            if (leftText && rightText && 
                                leftText.length > 2 && leftText.length < 50 &&
                                rightText.length > 0 && rightText.length < 200 &&
                                leftText !== rightText &&
                                !isInvalidLabel(leftText) &&
                                !isInvalidLabel(rightText)) {
                                
                                potentialDetails.push({ label: leftText, value: rightText });
                            }
                        }
                        
                        // 如果找到3个或以上的Details项，认为这是Details区域
                        if (potentialDetails.length >= 3) {
                            details.push(...potentialDetails);
                            console.log(`✅ 找到${potentialDetails.length}个Details项`);
                            break;
                        }
                    }
                }
            }
            
            // 策略3: 查找dl/dt/dd结构
            if (details.length === 0) {
                console.log('尝试策略3: 查找dl/dt/dd结构');
                
                const dls = document.querySelectorAll('dl');
                for (const dl of dls) {
                    const dts = dl.querySelectorAll('dt');
                    const dds = dl.querySelectorAll('dd');
                    
                    if (dts.length > 0 && dds.length > 0 && dts.length === dds.length) {
                        for (let i = 0; i < dts.length; i++) {
                            const label = dts[i].textContent?.trim();
                            const value = dds[i].textContent?.trim();
                            
                            // 过滤无效的Details项
                            const isValid = label && value && label !== value &&
                                           label.length > 2 && label.length < 50 &&
                                           !/^\d+$/.test(label) &&
                                           !/^\d+\(\d+\)/.test(label) &&
                                           !label.toLowerCase().includes('sold');
                            
                            if (isValid) {
                                details.push({ label, value });
                            }
                        }
                        
                        if (details.length > 0) break;
                    }
                }
            }
            
            console.log(`总共提取到 ${details.length} 个Details项`);
            return details;
            
        } catch (error) {
            console.error('提取Details表格数据失败:', error);
            return [];
        }
    }
    
    // 清理和优化描述HTML
    cleanDescriptionHtml(html) {
        try {
            // 移除script和style标签
            html = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '');
            html = html.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
            
            // 移除事件处理器属性
            html = html.replace(/\s*on\w+\s*=\s*["'][^"']*["']/gi, '');
            
            // 移除可能的恶意代码
            html = html.replace(/javascript:/gi, '');
            
            // 清理过多的空白
            html = html.replace(/\s{2,}/g, ' ');
            
            return html.trim();
        } catch (error) {
            console.error('清理HTML失败:', error);
            return html;
        }
    }
    
    // HTML转义函数
    escapeHtml(text) {
        const map = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        };
        return text.replace(/[&<>"']/g, m => map[m]);
    }
    
    extractTags() {
        try {
            console.log('开始提取商品标签...');
            
            let breadcrumbs = null;
            
            // 策略1: 精确查找面包屑容器
            const containerSelectors = [
                '[data-testid="breadcrumb"]',
                '.breadcrumb',
                'nav[aria-label*="readcrumb"]',
                'nav[class*="breadcrumb"]',
                '[class*="Breadcrumb"]'
            ];
            
            for (const selector of containerSelectors) {
                const container = document.querySelector(selector);
                if (container) {
                    const links = container.querySelectorAll('a');
                    // 面包屑通常有2-10个链接
                    if (links.length >= 2 && links.length <= 10) {
                        console.log(`✅ 找到面包屑容器: ${selector}, ${links.length}个链接`);
                        breadcrumbs = links;
                        break;
                    }
                }
            }
            
            // 策略2: 查找包含">"分隔符的紧凑容器
            if (!breadcrumbs) {
                console.log('策略2: 查找包含>分隔符的紧凑容器...');
                const allContainers = document.querySelectorAll('div, nav');
                
                for (const container of allContainers) {
                    const text = container.textContent || '';
                    // 面包屑通常有多个>分隔符
                    const separatorCount = (text.match(/\s*>\s*/g) || []).length;
                    
                    if (separatorCount >= 2 && separatorCount <= 6) {
                        const links = container.querySelectorAll('a');
                        const directChildren = Array.from(container.children);
                        
                        // 条件：2-8个链接，且容器不太大（直接子元素不超过20个）
                        if (links.length >= 2 && links.length <= 8 && 
                            directChildren.length <= 20 && directChildren.length > 0) {
                            
                            const firstLinkText = links[0]?.textContent?.trim().toLowerCase();
                            
                            // 第一个链接应该是shop/home/tiktok等
                            if (firstLinkText && 
                                (firstLinkText.includes('shop') || 
                                 firstLinkText.includes('tiktok') || 
                                 firstLinkText.includes('home'))) {
                                console.log(`✅ 找到紧凑面包屑容器: ${links.length}个链接, ${separatorCount}个分隔符`);
                                breadcrumbs = links;
                                break;
                            }
                        }
                    }
                }
            }
            
            // 策略3: 查找连续的同级shop链接序列
            if (!breadcrumbs) {
                console.log('策略3: 查找连续的shop链接序列...');
                const allLinks = Array.from(document.querySelectorAll('a'));
                
                // 找到第一个包含shop的链接作为起点
                for (let i = 0; i < allLinks.length - 1; i++) {
                    const link = allLinks[i];
                    const text = link.textContent?.trim().toLowerCase();
                    const href = link.getAttribute('href') || '';
                    
                    if ((text && (text.includes('shop') || text === 'home')) || href === '/shop' || href === '/') {
                        // 从这个链接开始，找后续的链接
                        const sequence = [link];
                        
                        // 检查链接的父元素是否是LI（列表项）
                        const parentLi = link.parentElement?.tagName === 'LI' ? link.parentElement : null;
                        
                        if (parentLi) {
                            // 如果在LI中，查找后续的LI兄弟元素
                            let nextLi = parentLi.nextElementSibling;
                            while (nextLi && sequence.length < 10) {
                                if (nextLi.tagName === 'LI') {
                                    const nextLink = nextLi.querySelector('a');
                                    if (nextLink) {
                                        const nextText = nextLink.textContent?.trim();
                                        const nextHref = nextLink.getAttribute('href') || '';
                                        
                                        console.log(`  检查LI链接: "${nextText?.substring(0, 50)}" href=${nextHref?.substring(0, 50)}`);
                                        
                                        // 遇到长文本（商品标题，通常>100字符）就停止
                                        if (nextText && nextText.length >= 100) {
                                            console.log(`  ❌ 遇到长文本，停止: ${nextText.substring(0, 50)}...`);
                                            break;
                                        }
                                        
                                        // 分类链接的特征：
                                        // 1. 文本长度合理（1-100字符）
                                        // 2. href应该是相对路径或包含tiktok.com域名
                                        // 3. 不是外部链接（不以http开头，或者包含tiktok.com）
                                        if (nextText && nextText.length > 0 && nextText.length < 100) {
                                            const isExternalLink = nextHref.startsWith('http') && !nextHref.includes('tiktok.com');
                                            
                                            if (!isExternalLink) {
                                                console.log(`  ✅ 添加到序列: "${nextText}"`);
                                                sequence.push(nextLink);
                                            } else {
                                                console.log(`  ❌ 跳过外部链接: ${nextHref.substring(0, 50)}`);
                                            }
                                        }
                                    }
                                }
                                nextLi = nextLi.nextElementSibling;
                            }
                        } else {
                            // 如果不在LI中，查找直接兄弟元素
                            let nextSibling = link.nextElementSibling;
                            while (nextSibling && sequence.length < 10) {
                                const nextLink = nextSibling.tagName === 'A' ? 
                                    nextSibling : nextSibling.querySelector('a');
                                
                                if (nextLink) {
                                    const nextText = nextLink.textContent?.trim();
                                    const nextHref = nextLink.getAttribute('href') || '';
                                    
                                    if (nextText && nextText.length >= 100) {
                                        break;
                                    }
                                    
                                    if (nextText && nextText.length > 0 && nextText.length < 100) {
                                        const isExternalLink = nextHref.startsWith('http') && !nextHref.includes('tiktok.com');
                                        if (!isExternalLink) {
                                            sequence.push(nextLink);
                                        }
                                    }
                                }
                                nextSibling = nextSibling.nextElementSibling;
                            }
                        }
                        
                        // 如果找到2个以上的链接
                        if (sequence.length >= 2) {
                            console.log(`✅ 找到连续链接序列: ${sequence.length}个`);
                            sequence.forEach((l, idx) => {
                                console.log(`  [${idx}]: ${l.textContent?.trim().substring(0, 50)}`);
                            });
                            breadcrumbs = sequence;
                            break;
                        }
                    }
                }
            }
            
            if (!breadcrumbs || breadcrumbs.length <= 2) {
                console.log('⚠️ 面包屑项数不足，无法提取tags');
                
                // 打印调试信息
                const allLinks = Array.from(document.querySelectorAll('a')).slice(0, 30);
                console.log('=== 页面前30个链接详情 ===');
                allLinks.forEach((a, idx) => {
                    console.log(`[${idx}]`, {
                        text: a.textContent?.trim().substring(0, 50),
                        href: a.getAttribute('href'),
                        classes: a.className,
                        parent: a.parentElement?.tagName,
                        parentClasses: a.parentElement?.className
                    });
                });
                
                // 打印包含>的容器
                console.log('=== 包含">"分隔符的容器 ===');
                const containersWithSeparator = Array.from(document.querySelectorAll('div, nav'))
                    .filter(c => (c.textContent || '').includes('>'))
                    .slice(0, 10);
                containersWithSeparator.forEach((c, idx) => {
                    const text = c.textContent || '';
                    const links = c.querySelectorAll('a');
                    console.log(`[${idx}]`, {
                        tagName: c.tagName,
                        classes: c.className,
                        separatorCount: (text.match(/\s*>\s*/g) || []).length,
                        linksCount: links.length,
                        childrenCount: c.children.length,
                        text: text.substring(0, 100)
                    });
                });
                
                return '';
            }
            
            const tags = [];
            
            // 打印所有面包屑项
            console.log(`面包屑总数: ${breadcrumbs.length}`);
            for (let i = 0; i < breadcrumbs.length; i++) {
                const text = breadcrumbs[i].textContent?.trim();
                console.log(`  [${i}]: ${text} (长度: ${text?.length})`);
            }
            
            // 跳过首项（索引0）和末项（索引length-1），提取中间项
            for (let i = 1; i < breadcrumbs.length - 1; i++) {
                const text = breadcrumbs[i].textContent.trim();
                // 过滤：长度在2-50之间，排除商品标题（通常很长）
                if (text && text.length >= 2 && text.length <= 50) {
                    tags.push(text);
                    console.log(`📋 提取标签[${i}]: ${text}`);
                }
            }
            
            if (tags.length === 0) {
                console.log('⚠️ 未能从面包屑提取tags');
                return '';
            }
            
            const uniqueTags = [...new Set(tags)];
            const tagsString = uniqueTags.join(',');
            console.log(`✅ 提取到 ${uniqueTags.length} 个标签: ${tagsString}`);
            
            return tagsString;
            
        } catch (error) {
            console.error('标签提取失败:', error);
            return '';
        }
    }
    
    extractCategory() {
        try {
            console.log('开始提取商品分类...');
            
            let breadcrumbs = null;
            
            // 策略1: 精确查找面包屑容器（与extractTags保持一致）
            const containerSelectors = [
                '[data-testid="breadcrumb"]',
                '.breadcrumb',
                'nav[aria-label*="readcrumb"]',
                'nav[class*="breadcrumb"]',
                '[class*="Breadcrumb"]'
            ];
            
            for (const selector of containerSelectors) {
                const container = document.querySelector(selector);
                if (container) {
                    const links = container.querySelectorAll('a');
                    if (links.length >= 2 && links.length <= 10) {
                        console.log(`✅ Category找到面包屑容器: ${selector}, ${links.length}个链接`);
                        breadcrumbs = links;
                        break;
                    }
                }
            }
            
            // 策略2: 查找包含">"分隔符的紧凑容器
            if (!breadcrumbs) {
                console.log('Category策略2: 查找包含>分隔符的紧凑容器...');
                const allContainers = document.querySelectorAll('div, nav');
                
                for (const container of allContainers) {
                    const text = container.textContent || '';
                    const separatorCount = (text.match(/\s*>\s*/g) || []).length;
                    
                    if (separatorCount >= 2 && separatorCount <= 6) {
                        const links = container.querySelectorAll('a');
                        const directChildren = Array.from(container.children);
                        
                        if (links.length >= 2 && links.length <= 8 && 
                            directChildren.length <= 20 && directChildren.length > 0) {
                            
                            const firstLinkText = links[0]?.textContent?.trim().toLowerCase();
                            
                            if (firstLinkText && 
                                (firstLinkText.includes('shop') || 
                                 firstLinkText.includes('tiktok') || 
                                 firstLinkText.includes('home'))) {
                                console.log(`✅ Category找到紧凑面包屑容器: ${links.length}个链接, ${separatorCount}个分隔符`);
                                breadcrumbs = links;
                                break;
                            }
                        }
                    }
                }
            }
            
            // 策略3: 查找连续的同级shop链接序列（与extractTags保持一致）
            if (!breadcrumbs) {
                console.log('Category策略3: 查找连续的shop链接序列...');
                const allLinks = Array.from(document.querySelectorAll('a'));
                
                for (let i = 0; i < allLinks.length - 1; i++) {
                    const link = allLinks[i];
                    const text = link.textContent?.trim().toLowerCase();
                    const href = link.getAttribute('href') || '';
                    
                    if ((text && (text.includes('shop') || text === 'home')) || href === '/shop' || href === '/') {
                        const sequence = [link];
                        
                        // 检查链接的父元素是否是LI（列表项）
                        const parentLi = link.parentElement?.tagName === 'LI' ? link.parentElement : null;
                        
                        if (parentLi) {
                            // 如果在LI中，查找后续的LI兄弟元素
                            let nextLi = parentLi.nextElementSibling;
                            while (nextLi && sequence.length < 10) {
                                if (nextLi.tagName === 'LI') {
                                    const nextLink = nextLi.querySelector('a');
                                    if (nextLink) {
                                        const nextText = nextLink.textContent?.trim();
                                        const nextHref = nextLink.getAttribute('href') || '';
                                        
                                        // 遇到长文本（商品标题，通常>100字符）就停止
                                        if (nextText && nextText.length >= 100) {
                                            console.log(`Category遇到长文本，停止: ${nextText.substring(0, 50)}...`);
                                            break;
                                        }
                                        
                                        // 分类链接：文本长度合理，且不是外部链接
                                        if (nextText && nextText.length > 0 && nextText.length < 100) {
                                            const isExternalLink = nextHref.startsWith('http') && !nextHref.includes('tiktok.com');
                                            if (!isExternalLink) {
                                                sequence.push(nextLink);
                                            }
                                        }
                                    }
                                }
                                nextLi = nextLi.nextElementSibling;
                            }
                        } else {
                            // 如果不在LI中，查找直接兄弟元素
                            let nextSibling = link.nextElementSibling;
                            while (nextSibling && sequence.length < 10) {
                                const nextLink = nextSibling.tagName === 'A' ? 
                                    nextSibling : nextSibling.querySelector('a');
                                
                                if (nextLink) {
                                    const nextText = nextLink.textContent?.trim();
                                    const nextHref = nextLink.getAttribute('href') || '';
                                    
                                    if (nextText && nextText.length >= 100) {
                                        break;
                                    }
                                    
                                    if (nextText && nextText.length > 0 && nextText.length < 100) {
                                        const isExternalLink = nextHref.startsWith('http') && !nextHref.includes('tiktok.com');
                                        if (!isExternalLink) {
                                            sequence.push(nextLink);
                                        }
                                    }
                                }
                                nextSibling = nextSibling.nextElementSibling;
                            }
                        }
                        
                        if (sequence.length >= 2) {
                            console.log(`✅ Category找到连续链接序列: ${sequence.length}个`);
                            breadcrumbs = sequence;
                            break;
                        }
                    }
                }
            }
            
            if (!breadcrumbs || breadcrumbs.length < 2) {
                console.log('⚠️ 面包屑项数不足，无法提取category');
                return '';
            }
            
            // 获取倒数第二项（索引 length - 2）
            const categoryIndex = breadcrumbs.length - 2;
            const categoryText = breadcrumbs[categoryIndex].textContent.trim();
            
            console.log(`面包屑总数: ${breadcrumbs.length}, Category索引: ${categoryIndex}`);
            
            // 过滤：长度应该合理（2-50字符）
            if (categoryText && categoryText.length >= 2 && categoryText.length <= 50) {
                console.log(`✅ 提取到商品分类[${categoryIndex}]: ${categoryText}`);
                return categoryText;
            }
            
            console.log('⚠️ 未能提取到商品分类');
            return '';
            
        } catch (error) {
            console.error('分类提取失败:', error);
            return '';
        }
    }
    
    extractVendor() {
        try {
            console.log('开始提取品牌商/卖家信息...');
            
            // 策略1: 查找"Sold by"文本
            const soldBySelectors = [
                '[class*="seller"]',
                '[class*="Seller"]',
                '[class*="shop"]',
                '[class*="Shop"]',
                '[class*="store"]',
                '[class*="Store"]',
                '[data-testid*="seller"]',
                '[data-testid*="shop"]'
            ];
            
            for (const selector of soldBySelectors) {
                const elements = document.querySelectorAll(selector);
                for (const element of elements) {
                    const text = element.textContent;
                    // 查找"Sold by XXX"模式
                    const soldByMatch = text.match(/Sold by\s+(.+?)(?:\s|$|\.|\n)/i);
                    if (soldByMatch) {
                        const vendor = soldByMatch[1].trim();
                        if (vendor.length > 0 && vendor.length < 100) {
                            console.log(`✅ 从"Sold by"提取卖家: ${vendor}`);
                            return vendor;
                        }
                    }
                    
                    // 直接从seller元素提取
                    if (text && text.length > 0 && text.length < 100 &&
                        !text.includes('Sold') && !text.includes('Rating')) {
                        console.log(`✅ 从选择器 ${selector} 提取卖家: ${text.trim()}`);
                        return text.trim();
                    }
                }
            }
            
            // 策略2: 查找品牌信息
            const brandSelectors = [
                '[data-testid="brand"]',
                '[class*="brand"]',
                '[class*="Brand"]',
                '[data-e2e="brand"]'
            ];
            
            for (const selector of brandSelectors) {
                const element = document.querySelector(selector);
                if (element) {
                    const brand = element.textContent.trim();
                    if (brand && brand.length > 0 && brand.length < 100 &&
                        !brand.toLowerCase().includes('brand')) {
                        console.log(`✅ 从选择器 ${selector} 提取品牌: ${brand}`);
                        return brand;
                    }
                }
            }
            
            // 策略3: 从页面文本中查找
            const bodyText = document.body.textContent;
            const soldByMatch = bodyText.match(/Sold by\s+([A-Za-z0-9_-]+)/i);
            if (soldByMatch) {
                const vendor = soldByMatch[1].trim();
                console.log(`✅ 从页面文本提取卖家: ${vendor}`);
                return vendor;
            }
            
            console.log('❌ 未能提取到品牌/卖家信息');
            return 'Unknown';
            
        } catch (error) {
            console.error('品牌/卖家提取失败:', error);
            return 'Unknown';
        }
    }
    
    extractHotStatus() {
        try {
            console.log('开始检查商品库存状态...');
            
            // 检查缺货指示器
            const stockIndicators = document.querySelectorAll('[data-testid*="stock"], [class*="stock"], [class*="availability"]');
            
            for (const indicator of stockIndicators) {
                const text = indicator.textContent.toLowerCase();
                const outOfStockKeywords = ['out of stock', 'sold out', 'unavailable', '缺货', '售罄'];
                
                if (outOfStockKeywords.some(keyword => text.includes(keyword))) {
                    console.log(`✅ 检测到缺货状态: ${text}`);
                    return 'hot';
                }
            }
            
            console.log('商品库存正常');
            return 'nohot';
            
        } catch (error) {
            console.error('库存状态检查失败:', error);
            return 'nohot';
        }
    }
    
    generateHandle(title) {
        if (!title) return '';
        
        return title
            .toLowerCase()
            .replace(/[^a-z0-9\s-]/g, '')
            .replace(/\s+/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '')
            .substring(0, 100);
    }
    
    async getUserId() {
        try {
            console.log('开始获取用户ID...');
            
            const result = await chrome.storage.sync.get(['userId']);
            if (result.userId && typeof result.userId === 'number' && result.userId > 0) {
                console.log(`✅ 使用已设置的用户ID: ${result.userId}`);
                return result.userId;
            }
            
            console.log('⚠️ 未设置用户ID,使用默认值1');
            return 1;
            
        } catch (error) {
            console.error('❌ 获取用户ID失败:', error);
            return 1;
        }
    }
}

// 初始化抓取器
console.log('⚙️ 正在初始化 TikTokProductScraper...');
const scraper = new TikTokProductScraper();
console.log('✅ TikTokProductScraper 初始化完成!', scraper);


