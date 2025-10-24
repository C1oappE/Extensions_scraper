console.log('🚀 Walmart_scraper content.js 已加载!');
console.log('📍 当前URL:', window.location.href);

class WalmartProductScraper {
    constructor() {
        console.log('🎯 WalmartProductScraper 类已初始化');
        this.selectors = {
            title: [
                'h1[itemprop="name"]',
                'h1.prod-ProductTitle',
                'h1[data-automation-id="product-title"]',
                '.prod-ProductTitle'
            ],
            price: [
                '[itemprop="price"]',
                'span[data-automation-id="product-price"]',
                '.price-characteristic',
                '[aria-label*="current price"]',
                '.price-group .price-main .visuallyhidden'
            ],
            images: [
                '.hover-zoom-hero-image img',
                '[data-testid="hero-image-container"] img',
                '.prod-hero-image img',
                'img[data-zoom-image]'
            ],
            thumbnails: [
                '[data-testid="media-thumbnail"] img',
                '.thumbnail-image img',
                '.prod-thumbnails img'
            ],
            sizes: [
                '[data-automation-id="size-selector"] button',
                '.variant-selector[data-variant-type="size"] button',
                'select[aria-label*="Size"] option'
            ],
            colors: [
                '[data-automation-id="color-selector"] button',
                '.variant-selector[data-variant-type="color"] button',
                'select[aria-label*="Color"] option'
            ],
            badges: [
                '[data-automation-id="badge"]',
                '.badge-wrapper',
                '.prod-badge'
            ],
            description: [
                '[itemprop="description"]',
                '.about-desc',
                '[data-testid="product-description"]',
                '.product-description-container'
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
            
            if (request.action === 'getProductInfo') {
                this.getProductInfo()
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
        console.log('🔍 Walmart: 获取基本商品信息...');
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
            console.error('❌ Walmart: 获取商品信息失败:', error);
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
            console.log('开始提取并保存Walmart商品数据...');
            
            const data = await this.scrapeData();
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
            console.log('开始抓取Walmart商品数据...');
            
            const originalUrl = window.location.href;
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
            
            // 提取原价（Walmart通常没有原价显示，使用现价作为原价）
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
                domain: window.location.hostname,
                platform: await this.getWalmartPlatformId(),  // 从API动态获取平台ID
                user_id: await this.getUserId(),
                scraped_at: new Date().toISOString(),
                scraper_version: "1.0.0",
                category: category,  // 从 tags 中提取倒数第二个值
                imageCount: images ? images.length : 0,
                variantCount: variants ? variants.length : 0
            };
            
            console.log('抓取到的数据:', data);
            
            this.restoreNavigation();
            
            if (!data.title) {
                throw new Error('无法获取商品标题');
            }
            
            if (!data.price) {
                console.warn('未能获取到价格信息');
            }
            
            return data;
            
        } catch (error) {
            console.error('数据抓取失败:', error);
            this.restoreNavigation();
            throw error;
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
            const platformId = await this.getWalmartPlatformId();
            
            console.log('📊 原始数据 - price:', data.price, 'original_price:', data.original_price);
            
            const dbData = {
                title: data.title || '',
                handle: data.handle || 'default-handle',
                body_html: data.body_html || '',
                vendor: data.vendor || 'Unknown',
                domain: data.domain || 'walmart.com',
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
            const platformId = await this.getWalmartPlatformId();
            
            const jsonData = {
                title: productData.title || '',
                handle: productData.handle || 'default-handle',
                body_html: productData.body_html || '',
                vendor: productData.vendor || 'Unknown',
                domain: productData.domain || 'walmart.com',
                
                platform: platformId,  // 从API动态获取Walmart平台ID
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
                    scraper_name: 'Walmart_scraper',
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
    
    // 获取Walmart平台ID
    async getWalmartPlatformId() {
        try {
            console.log('🔍 开始从background获取Walmart平台ID...');
            
            const response = await chrome.runtime.sendMessage({ 
                action: 'getPlatformId',
                platformName: 'Walmart'
            });
            
            if (response && response.success && response.platformId) {
                console.log('✅ 获取到Walmart平台ID:', response.platformId);
                return response.platformId;
            }
            
            console.warn('⚠️ 获取平台ID失败，使用默认值6');
            return 6;
        } catch (error) {
            console.error('❌ 获取平台ID异常:', error);
            return 6;
        }
    }
    
    async getWalmartPlatformId_OLD() {
        try {
            console.log('🔍 开始获取Walmart平台ID...');
            
            const response = await fetch('https://data.softwared.top/prod/api/v1/platform', {
                method: 'GET',
                mode: 'cors',
                cache: 'no-cache'
            });
            
            if (response.ok) {
                const data = await response.json();
                if (data.code === 200 && data.data) {
                    // 查找platform_name为"Walmart"的平台
                    const walmartPlatform = data.data.find(platform => 
                        platform.platform_name === 'Walmart' && platform.status === 1
                    );
                    
                    if (walmartPlatform) {
                        console.log(`✅ 获取到Walmart平台ID: ${walmartPlatform.id}`);
                        return walmartPlatform.id;
                    }
                }
            }
            
            console.warn('⚠️ 未能从API获取Walmart平台ID，使用默认值6');
            return 6; // 默认值
            
        } catch (error) {
            console.error('❌ 获取Walmart平台ID失败:', error);
            return 6; // 默认值
        }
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
    
    getUserId(username) {
        if (!username) return 1;
        
        const numericId = parseInt(username);
        if (!isNaN(numericId) && numericId > 0) {
            return numericId;
        }
        
        let hash = 0;
        for (let i = 0; i < username.length; i++) {
            const char = username.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        
        return Math.abs(hash) || 1;
    }
    
    preventNavigation() {
        this.originalBeforeUnload = window.onbeforeunload;
        this.originalClick = document.onclick;
        
        window.onbeforeunload = (e) => {
            e.preventDefault();
            return '';
        };
        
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
        
        // Walmart价格选择器
        const priceSelectors = [
            '[itemprop="price"]',
            'span[data-automation-id="product-price"]',
            '.price-characteristic',
            '[aria-label*="current price"]',
            '.price-main .visuallyhidden',
            'span.price-group span[itemprop="price"]'
        ];
        
        for (const selector of priceSelectors) {
            const element = document.querySelector(selector);
            if (element) {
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
        
        // 从aria-label提取
        const priceElements = document.querySelectorAll('[aria-label*="price"], [aria-label*="Price"]');
        for (const element of priceElements) {
            const ariaLabel = element.getAttribute('aria-label');
            const priceMatch = ariaLabel.match(/\$?(\d+(?:,\d{3})*(?:\.\d{2})?)/);
            if (priceMatch) {
                const price = parseFloat(priceMatch[1].replace(/,/g, ''));
                console.log(`从aria-label找到价格: $${price}`);
                return price;
            }
        }
        
        console.log('未找到价格信息');
        return null;
    }
    
    async extractImages() {
        const validImages = [];
        const processedUrls = new Set();
        
        try {
            console.log('开始提取Walmart商品图片...');
            
            // 策略1: 从缩略图容器提取
            const thumbnails = document.querySelectorAll('[data-testid="media-thumbnail"] img, .thumbnail-image img');
            console.log(`找到 ${thumbnails.length} 个缩略图`);
            
            thumbnails.forEach((thumb, index) => {
                let imageUrl = thumb.src || thumb.getAttribute('data-src');
                
                if (imageUrl && this.isValidWalmartImage(imageUrl)) {
                    // 转换为高清格式
                    imageUrl = this.convertToHighRes(imageUrl);
                    
                    if (!processedUrls.has(imageUrl)) {
                        processedUrls.add(imageUrl);
                        validImages.push(imageUrl);
                        console.log(`✅ 缩略图 ${index + 1}: ${imageUrl}`);
                    }
                }
            });
            
            // 策略2: 从主图提取
            const heroImages = document.querySelectorAll('.hover-zoom-hero-image img, [data-testid="hero-image-container"] img');
            heroImages.forEach(img => {
                let imageUrl = img.src || img.getAttribute('data-zoom-image');
                
                if (imageUrl && this.isValidWalmartImage(imageUrl)) {
                    imageUrl = this.convertToHighRes(imageUrl);
                    
                    if (!processedUrls.has(imageUrl)) {
                        processedUrls.add(imageUrl);
                        validImages.push(imageUrl);
                        console.log(`✅ 主图: ${imageUrl}`);
                    }
                }
            });
            
        } catch (error) {
            console.error('图片提取过程中出错:', error);
            return [];
        }
        
        console.log(`\n=== 最终结果: ${validImages.length} 张商品图片 ===`);
        return validImages.slice(0, 6);
    }
    
    isValidWalmartImage(url) {
        if (!url) return false;
        
        // 排除无效图片
        const invalidPatterns = [
            'blank.gif',
            'transparent.gif',
            'placeholder',
            'loading',
            'data:image'
        ];
        
        if (invalidPatterns.some(pattern => url.includes(pattern))) {
            return false;
        }
        
        return url.match(/\.(jpg|jpeg|png|webp)/i);
    }
    
    convertToHighRes(url) {
        if (!url) return url;
        
        // Walmart图片URL通常可以通过修改参数来获取高清版本
        // 移除尺寸限制参数
        url = url.replace(/\?.*$/, '');
        
        return url;
    }
    
    extractTags() {
        try {
            console.log('开始提取商品分类标签...');
            
            const tags = [];
            
            // 从面包屑导航提取
            const breadcrumbSelectors = [
                '[data-automation-id="breadcrumb"] a',
                '.breadcrumb a',
                'nav[aria-label="breadcrumb"] a'
            ];
            
            for (const selector of breadcrumbSelectors) {
                const breadcrumbLinks = document.querySelectorAll(selector);
                if (breadcrumbLinks.length > 0) {
                    console.log(`使用选择器 ${selector} 找到 ${breadcrumbLinks.length} 个面包屑`);
                    
                    breadcrumbLinks.forEach((link, index) => {
                        const text = link.textContent.trim();
                        if (text && 
                            text !== 'Home' && 
                            text !== 'All Departments' &&
                            text.length > 1 &&
                            !text.includes('...')) {
                            tags.push(text);
                            console.log(`面包屑 ${index + 1}: ${text}`);
                        }
                    });
                    
                    if (tags.length > 0) break;
                }
            }
            
            const uniqueTags = [...new Set(tags)];
            const cleanedTags = uniqueTags.filter(tag => 
                tag && 
                tag.length > 1 && 
                tag.length < 50 && 
                !/^\d+$/.test(tag)
            );
            
            const tagsString = cleanedTags.join(',');
            console.log(`✅ 提取到 ${cleanedTags.length} 个分类标签: ${tagsString}`);
            
            return tagsString;
            
        } catch (error) {
            console.error('分类标签提取失败:', error);
            return '';
        }
    }
    
    extractCategory() {
        try {
            console.log('开始提取商品分类...');
            
            const breadcrumbSelectors = [
                '[data-automation-id="breadcrumb"] a',
                '.breadcrumb a',
                'nav[aria-label="breadcrumb"] a'
            ];
            
            for (const selector of breadcrumbSelectors) {
                const breadcrumbLinks = document.querySelectorAll(selector);
                if (breadcrumbLinks.length > 0) {
                    for (let i = 1; i < Math.min(breadcrumbLinks.length, 4); i++) {
                        const link = breadcrumbLinks[i];
                        const text = link.textContent.trim();
                        if (text && 
                            text !== 'Home' && 
                            text !== 'All Departments' &&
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
    
    extractVendor() {
        try {
            console.log('开始提取产品品牌商...');
            
            const brandSelectors = [
                '[data-automation-id="product-brand"] a',
                '[itemprop="brand"]',
                '.prod-brand-name a',
                'a[href*="/brand/"]'
            ];
            
            for (const selector of brandSelectors) {
                const element = document.querySelector(selector);
                if (element) {
                    let brand = element.textContent.trim();
                    brand = brand.replace(/^(Visit the|Brand:\s*|品牌:\s*)/i, '').trim();
                    
                    if (brand && brand.length > 0 && brand.length < 100) {
                        console.log(`✅ 从选择器 ${selector} 提取到品牌: ${brand}`);
                        return brand;
                    }
                }
            }
            
            const title = this.extractTitle();
            if (title) {
                const brandPatterns = [
                    /^([A-Z][a-zA-Z0-9&\s]{1,20})\s+/,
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
    
    generateVariants(sizes, colors, styles, basePrice) {
        try {
            console.log('开始生成产品变体...');
            console.log('尺寸:', sizes);
            console.log('颜色:', colors);
            console.log('样式:', styles);
            
            const variants = [];
            let position = 1;
            
            const sizeOptions = sizes && sizes.length > 0 ? sizes : [null];
            const colorOptions = colors && colors.length > 0 ? colors : [null];
            const styleOptions = styles && styles.length > 0 ? styles : [null];
            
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
                            image_id: null,
                            weight: 0,
                            weight_unit: 'g',
                            currency: 'USD',
                            compare_at_price: '',
                            barcode: ''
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
    
    generateOptions(sizes, colors, styles) {
        try {
            console.log('开始生成产品选项...');
            
            const options = [];
            let position = 1;
            
            if (colors && colors.length > 0) {
                options.push({
                    name: "Color",
                    position: position++,
                    values: colors
                });
            }
            
            if (sizes && sizes.length > 0) {
                options.push({
                    name: "Size", 
                    position: position++,
                    values: sizes
                });
            }
            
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
    
    async getUserId() {
        try {
            console.log('开始获取用户ID...');
            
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
    
    async extractSizes() {
        const sizes = new Set();
        
        try {
            console.log('📏 ========== 开始提取尺寸选项 ==========');
            
            // 策略1: 精确定位尺寸选择区域的label
            console.log('📍 策略1: 查找尺寸选择区域...');
            
            const sizeSelectors = [
                'label[data-testid*="variant-label"]',  // Walmart变体标签
                'label[for*="actual_size"]',            // 尺寸选择label
                '[data-testid*="size"] label',
                '[class*="size-selector"] label'
            ];
            
            for (const selector of sizeSelectors) {
                const elements = document.querySelectorAll(selector);
                console.log(`  尝试选择器 "${selector}": 找到 ${elements.length} 个元素`);
                
                elements.forEach((element, index) => {
                    // 检查可见性
                    const rect = element.getBoundingClientRect();
                    const isVisible = rect.width > 0 && rect.height > 0;
                    
                    if (!isVisible) {
                        console.log(`    ⏭️ 元素${index + 1}: 不可见，跳过`);
                        return;
                    }
                    
                    let sizeValue = null;
                    
                    // 方法1: 从 data-testid 提取
                    const testId = element.getAttribute('data-testid');
                    if (testId && testId.includes('variant-label-')) {
                        sizeValue = testId.replace(/.*variant-label-/i, '').trim();
                    }
                    
                    // 方法2: 从 aria-label 提取
                    if (!sizeValue) {
                        const ariaLabel = element.getAttribute('aria-label');
                        if (ariaLabel) {
                            let match = ariaLabel.match(/Size:\s*([^,]+)/i);
                            if (match) {
                                sizeValue = match[1].trim();
                            } else {
                                sizeValue = ariaLabel.trim();
                            }
                        }
                    }
                    
                    // 方法3: 从 for 属性提取
                    if (!sizeValue) {
                        const forAttr = element.getAttribute('for');
                        if (forAttr && forAttr.includes('actual_size-')) {
                            sizeValue = forAttr.replace(/.*actual_size-/i, '').trim();
                        }
                    }
                    
                    // 方法4: 从文本内容提取
                    if (!sizeValue) {
                        sizeValue = element.textContent.trim();
                    }
                    
                    if (sizeValue && this.isValidSizeValue(sizeValue)) {
                        sizes.add(sizeValue);
                        console.log(`    ✅ 元素${index + 1}: ${sizeValue}`);
                    } else if (sizeValue) {
                        console.log(`    ❌ 元素${index + 1}: ${sizeValue} (被过滤)`);
                    }
                });
                
                if (sizes.size > 0) {
                    console.log(`✅ 策略1成功: 从label提取到 ${sizes.size} 个尺寸`);
                    break;
                }
            }
            
            // 策略2: 查找尺寸选择区域内的按钮（备用）
            if (sizes.size === 0) {
                console.log('📍 策略2: 查找尺寸区域内的按钮...');
                
                // 查找包含 "Size:" 或 "Clothing Size:" 的区域
                const allElements = document.querySelectorAll('*');
                let sizeSection = null;
                
                for (const el of allElements) {
                    const text = el.textContent;
                    if ((text.includes('Size:') || text.includes('Clothing Size:')) && 
                        el.querySelectorAll('button').length > 0) {
                        sizeSection = el;
                        break;
                    }
                }
                
                if (sizeSection) {
                    console.log('  找到尺寸选择区域');
                    const buttons = sizeSection.querySelectorAll('button');
                    console.log(`  区域内有 ${buttons.length} 个按钮`);
                    
                    buttons.forEach((button, index) => {
                        const buttonText = button.textContent.trim();
                        if (this.isValidSizeValue(buttonText)) {
                            sizes.add(buttonText);
                            console.log(`    ✅ 按钮${index + 1}: ${buttonText}`);
                        }
                    });
                    
                    if (sizes.size > 0) {
                        console.log(`✅ 策略2成功: 提取到 ${sizes.size} 个尺寸`);
                    }
                }
            }
            
            // 策略3: JSON提取（最后备用）
            if (sizes.size === 0) {
                console.log('📍 策略3: 从JSON数据提取...');
                const scripts = document.querySelectorAll('script[type="application/json"]');
                
                for (const script of scripts) {
                    try {
                        const data = JSON.parse(script.textContent);
                        
                        // 查找options数组中的SIZE选项
                        if (data.options && Array.isArray(data.options)) {
                            for (const option of data.options) {
                                if (option.name && option.name.toUpperCase() === 'SIZE' && Array.isArray(option.values)) {
                                    console.log(`  找到SIZE选项，包含 ${option.values.length} 个值`);
                                    
                                    option.values.forEach(value => {
                                        if (this.isValidSizeValue(value)) {
                                            sizes.add(value);
                                            console.log(`    ✅ 提取尺寸: ${value}`);
                                        } else {
                                            console.log(`    ❌ 过滤掉: ${value}`);
                                        }
                                    });
                                    
                                    break;
                                }
                            }
                        }
                        
                        if (sizes.size > 0) break;
                    } catch (e) {
                        // 跳过无效JSON
                    }
                }
                
                if (sizes.size > 0) {
                    console.log(`✅ 策略3成功: 提取到 ${sizes.size} 个尺寸`);
                } else {
                    console.log('⚠️ 策略3失败: 未找到有效尺寸');
                }
            }
            
        } catch (error) {
            console.error('❌ 尺寸提取失败:', error);
        }
        
        const sizeArray = Array.from(sizes);
        console.log(`\n========== ✅ 最终提取 ${sizeArray.length} 个尺寸 ==========`);
        return sizeArray;
    }
    
    // 递归查找对象中的尺寸数据
    findSizesInObject(obj, sizes = []) {
        if (!obj || typeof obj !== 'object') return sizes;
        
        // 查找包含尺寸信息的键
        const sizeKeys = ['size', 'sizes', 'Size', 'sizeList', 'variantList'];
        
        for (const key in obj) {
            if (sizeKeys.some(k => key.toLowerCase().includes(k.toLowerCase()))) {
                const value = obj[key];
                
                // 如果是数组
                if (Array.isArray(value)) {
                    value.forEach(item => {
                        let sizeValue = null;
                        
                        if (typeof item === 'string') {
                            sizeValue = item;
                        } else if (typeof item === 'object' && item) {
                            sizeValue = item.name || item.label || item.value || item.displayName;
                        }
                        
                        // 只添加有效的尺寸值
                        if (sizeValue && this.isValidSizeValue(sizeValue)) {
                            sizes.push(sizeValue);
                        }
                    });
                }
                // 如果是字符串，验证后添加
                else if (typeof value === 'string' && this.isValidSizeValue(value)) {
                    sizes.push(value);
                }
            }
            
            // 递归查找 - 但限制数量避免过度提取
            if (typeof obj[key] === 'object' && sizes.length < 20) {
                this.findSizesInObject(obj[key], sizes);
            }
        }
        
        return sizes;
    }
    
    isValidSizeValue(value) {
        if (!value || typeof value !== 'string') return false;
        
        const cleanValue = value.trim();
        const upperValue = cleanValue.toUpperCase();
        
        // 长度检查 - 放宽到40字符以支持 "Kids: 3-4 Years", "Womens: XL" 等格式
        if (cleanValue.length < 1 || cleanValue.length > 40) return false;
        
        // 排除明显的UI文本
        const lowerValue = cleanValue.toLowerCase();
        if (lowerValue.includes('select') || 
            lowerValue.includes('choose') ||
            lowerValue.includes('add') ||
            lowerValue.includes('cart') ||
            lowerValue.includes('buy') ||
            lowerValue.includes('color') ||
            cleanValue.includes('$')) {
            return false;
        }
        
        // 提取冒号后的部分（处理 "Kids: 3-4 Years", "Men: L" 等格式）
        let testValue = cleanValue;
        if (cleanValue.includes(':')) {
            const parts = cleanValue.split(':');
            if (parts.length === 2) {
                const prefix = parts[0].trim().toLowerCase();
                // 只接受合法的前缀
                const validPrefixes = ['kids', 'men', 'womens', 'women', 'mens', 'girls', 'boys', 'adult', 'youth', 'toddler', 'infant', 'baby', 'pet', 'unisex'];
                if (validPrefixes.includes(prefix)) {
                    testValue = parts[1].trim();
                } else if (prefix.includes('clothing') || prefix.includes('actual')) {
                    // "Clothing Size:", "Actual Color:" 等，这不是尺码
            return false;
                }
            }
        }
        
        // 排除异常的重复格式：SS, MM, LL, XLXL, SMLSML 等
        const upperTest = testValue.toUpperCase();
        if (upperTest === 'SS' || upperTest === 'MM' || upperTest === 'LL') {
            return false;  // 单字母重复2次
        }
        if (upperTest === 'XLXL' || upperTest === 'SMSM' || upperTest === 'MDMD') {
            return false;  // 双字母重复2次
        }
        
        // 有效的尺寸模式（扩展支持Walmart的各种格式）
        const validPatterns = [
            /^XXS$/i,                           // XXS (允许的双字母重复)
            /^XS$/i,                            // XS
            /^S$/i,                             // S
            /^M$/i,                             // M
            /^L$/i,                             // L
            /^XL$/i,                            // XL
            /^XXL$/i,                           // XXL
            /^XXXL$/i,                          // XXXL
            /^[0-9]X$/i,                        // 1X, 2X, 3X, 4X...
            /^[0-9]XL$/i,                       // 1XL, 2XL, 3XL...
            /^(SM|MD|LG)$/i,                    // SM, MD, LG
            /^[0-9]{1,2}$/,                     // 2, 4, 6, 8, 10, 12, 14, 16, 18, 20...
            /^(XXS|XS|S|M|L|XL|XXL|XXXL)\s*\([^)]+\)$/i,  // XS (5-6), S (7-8), M (10), L (12-14), XL (16-18)
            /^[0-9]XL?\s*\([^)]+\)$/i,          // 2XL (20-22)
            /^XL\s+PLUS\s*\([^)]+\)$/i,         // XL PLUS (16P-18P)
            /^[0-9]+\s*\/\s*[0-9]+$/,           // 6/7, 8/10 等数字尺码
            /^[0-9]+-[0-9]+\s+Years?$/i,        // 3-4 Years, 4-5 Years, 6-7 Years, 8-9 Years
            /^[0-9]+\s+Years?$/i,               // 2 Years, 3 Years, 4 Years, 5 Years
            /^[0-9]+-[0-9]+\s+Months?$/i,       // 12-18 Months, 18-24 Months
            /^[0-9]+\s+Months?$/i,              // 6 Months, 12 Months
            /^Newborn$/i,                       // Newborn
            /^Toddler$/i,                       // Toddler
            /^Infant$/i,                        // Infant
            /^Pet$/i,                           // Pet (宠物尺码)
            /^[0-9]+T$/i,                       // 2T, 3T, 4T (toddler sizes)
            /^[0-9]+Y$/i                        // 6Y, 8Y, 10Y (youth sizes)
        ];
        
        return validPatterns.some(pattern => pattern.test(testValue));
    }
    
    // 查找商品主容器（避免提取推荐商品的数据）
    findProductContainer() {
        // 尝试多种选择器找到主商品容器
        const selectors = [
            '[data-testid="product-container"]',
            '[data-testid="product-detail"]',
            'main[id*="main"]',
            '#main-content',
            '[role="main"]',
            'main'
        ];
        
        for (const selector of selectors) {
            const container = document.querySelector(selector);
            if (container) {
                console.log(`找到商品容器: ${selector}`);
                return container;
            }
        }
        
        // 如果都找不到，尝试找包含商品标题的最近父容器
        const titleElement = document.querySelector('h1[itemprop="name"], h1');
        if (titleElement) {
            let container = titleElement.parentElement;
            for (let i = 0; i < 5 && container; i++) {
                if (container.tagName === 'MAIN' || container.id === 'main-content') {
                    console.log('通过标题元素找到容器');
                    return container;
                }
                container = container.parentElement;
            }
        }
        
        return null;
    }
    
    async extractColors() {
        const colors = new Set();
        
        try {
            console.log('🎨 ========== 开始提取颜色选项 ==========');
            
            // 策略1: 优先从可见的颜色选择label提取（最准确）
            console.log('📍 策略1: 查找颜色选择区域...');
            
            // 尝试多种选择器定位颜色标签
            const selectors = [
                'label[data-testid*="variant-label"]',  // Walmart变体标签
                'label[for*="actual_color"]',           // 颜色选择label
                'button[aria-label*="Color:" i]',       // 备用：颜色按钮
                '[data-testid*="color"] label',
                '[class*="color-swatch"] label'
            ];
            
            for (const selector of selectors) {
                const elements = document.querySelectorAll(selector);
                console.log(`  尝试选择器 "${selector}": 找到 ${elements.length} 个元素`);
                
                elements.forEach((element, index) => {
                    // 检查元素是否在可见的颜色选择区域内
                    const rect = element.getBoundingClientRect();
                    const isVisible = rect.width > 0 && rect.height > 0;
                    
                    if (!isVisible) {
                        console.log(`    ⏭️ 元素${index + 1}: 不可见，跳过`);
                        return;
                    }
                    
                    let colorName = null;
                    
                    // 方法1: 从 data-testid 中提取
                    const testId = element.getAttribute('data-testid');
                    if (testId && testId.includes('variant-label-')) {
                        colorName = testId.replace(/.*variant-label-/i, '').trim();
                    }
                    
                    // 方法2: 从 aria-label 提取
                    if (!colorName) {
                        const ariaLabel = element.getAttribute('aria-label');
                        if (ariaLabel) {
                            // 尝试多种匹配模式
                            let match = ariaLabel.match(/Color:\s*([^,]+)/i);
                            if (match) {
                                colorName = match[1].trim();
                            } else {
                                colorName = ariaLabel.trim();
                            }
                        }
                    }
                    
                    // 方法3: 从 for 属性提取
                    if (!colorName) {
                        const forAttr = element.getAttribute('for');
                        if (forAttr && forAttr.includes('actual_color-')) {
                            colorName = forAttr.replace(/.*actual_color-/i, '').trim();
                        }
                    }
                    
                    if (colorName && this.isValidWalmartColorValue(colorName)) {
                        colors.add(colorName);
                        console.log(`    ✅ 元素${index + 1}: ${colorName}`);
                    } else if (colorName) {
                        console.log(`    ❌ 元素${index + 1}: ${colorName} (被过滤)`);
                    }
                });
                
                if (colors.size > 0) {
                    console.log(`✅ 策略1成功: 从label提取到 ${colors.size} 个颜色`);
                    break; // 找到就停止
                }
            }
            
            // 策略2: 如果按钮提取失败，尝试从颜色选择区域查找
            if (colors.size === 0) {
                console.log('📍 策略2: 查找颜色区域...');
                
                // 查找包含 "Color:" 文本的区域
                const colorSection = Array.from(document.querySelectorAll('*')).find(el => {
                    return el.textContent.includes('Color:') && el.querySelectorAll('button').length > 0;
                });
                
                if (colorSection) {
                    console.log('  找到颜色选择区域');
                    const buttons = colorSection.querySelectorAll('button');
                    console.log(`  区域内有 ${buttons.length} 个按钮`);
                    
                    buttons.forEach((button, index) => {
                        const ariaLabel = button.getAttribute('aria-label');
                        if (ariaLabel) {
                            console.log(`    按钮${index + 1} aria-label: "${ariaLabel}"`);
                            
                            // 尝试提取颜色名
                            const match = ariaLabel.match(/Color:\s*([^,]+)/i) || 
                                         ariaLabel.match(/color,\s*([^,]+)/i);
                            if (match) {
                                const colorName = match[1].trim();
                                if (this.isValidWalmartColorValue(colorName)) {
                                    colors.add(colorName);
                                    console.log(`      ✅ 提取颜色: ${colorName}`);
                                }
                    }
                }
            });
                }
                
                if (colors.size > 0) {
                    console.log(`✅ 策略2成功: 提取到 ${colors.size} 个颜色`);
                }
            }
            
            // 策略3: JSON提取（作为备用，但要严格过滤）
            if (colors.size === 0) {
                console.log('📍 策略3: 从JSON数据提取...');
                const scripts = document.querySelectorAll('script[type="application/json"]');
                
                for (const script of scripts) {
                    try {
                        const data = JSON.parse(script.textContent);
                        
                        // 查找options数组中的COLOR选项
                        if (data.options && Array.isArray(data.options)) {
                            for (const option of data.options) {
                                if (option.name && option.name.toUpperCase() === 'COLOR' && Array.isArray(option.values)) {
                                    console.log(`  找到COLOR选项，包含 ${option.values.length} 个值`);
                                    
                                    option.values.forEach(value => {
                                        if (this.isValidWalmartColorValue(value)) {
                                            colors.add(value);
                                            console.log(`    ✅ 提取颜色: ${value}`);
                                        } else {
                                            console.log(`    ❌ 过滤掉: ${value}`);
                                        }
                                    });
                                    
                                    break; // 找到COLOR选项后停止
                                }
                            }
                        }
                        
                        if (colors.size > 0) break; // 找到就停止
                    } catch (e) {
                        // 跳过无效JSON
                    }
                }
                
                if (colors.size > 0) {
                    console.log(`✅ 策略3成功: 提取到 ${colors.size} 个颜色`);
                } else {
                    console.log('⚠️ 策略3失败: 未找到有效颜色');
                }
            }
            
        } catch (error) {
            console.error('❌ 颜色提取失败:', error);
        }
        
        const colorArray = Array.from(colors);
        console.log(`\n========== ✅ 最终提取 ${colorArray.length} 个颜色 ==========`);
        return colorArray;
    }
    
    // 递归查找对象中的颜色数据
    findColorsInObject(obj, colors = [], depth = 0) {
        if (!obj || typeof obj !== 'object' || depth > 10) return colors;
        
        // 查找包含颜色信息的键
        const colorKeys = ['color', 'colors', 'Color', 'swatchList', 'variantList', 'variants', 'options'];
        
        for (const key in obj) {
            if (colorKeys.some(k => key.toLowerCase().includes(k.toLowerCase()))) {
                const value = obj[key];
                
                // 如果是数组
                if (Array.isArray(value)) {
                    value.forEach((item, index) => {
                        let colorValue = null;
                        
                        if (typeof item === 'string') {
                            colorValue = item;
                        } else if (typeof item === 'object' && item) {
                            // 查找对象中的name, label, value, title, displayName, ariaLabel等字段
                            colorValue = item.name || 
                                        item.label || 
                                        item.value || 
                                        item.displayName || 
                                        item.title ||
                                        item.alt ||
                                        item.ariaLabel ||
                                        item['aria-label'];
                        }
                        
                        // 验证颜色值是否有效
                        if (colorValue && this.isValidWalmartColorValue(colorValue)) {
                            if (!colors.includes(colorValue)) {
                            colors.push(colorValue);
                                console.log(`  ✅ JSON颜色 [${colors.length}]: ${colorValue}`);
                            }
                        }
                    });
                }
                // 如果是字符串
                else if (typeof value === 'string' && this.isValidWalmartColorValue(value)) {
                    if (!colors.includes(value)) {
                    colors.push(value);
                        console.log(`  ✅ JSON颜色 [${colors.length}]: ${value}`);
                    }
                }
            }
            
            // 递归查找 - 增加深度参数
            if (typeof obj[key] === 'object' && colors.length < 100) {
                this.findColorsInObject(obj[key], colors, depth + 1);
            }
        }
        
        return colors;
    }
    
    // 验证是否是有效的颜色名称（宽松版本，主要排除明显无效的值）
    isValidColorName(value) {
        if (!value || typeof value !== 'string') return false;
        
        const cleanValue = value.trim();
        
        // 基本长度检查
        if (cleanValue.length < 2 || cleanValue.length > 100) return false;
        
        // 排除十六进制颜色代码
        if (/^#[0-9A-Fa-f]{3,8}$/.test(cleanValue)) return false;
        
        // 排除纯数字ID（连续8个以上的数字或字母数字组合）
        if (/^[0-9A-Z]{10,}$/i.test(cleanValue)) return false;
        
        // 排除明显的尺寸格式
        if (this.isValidSizeValue(cleanValue)) return false;
        
        // 排除常见UI文本
        if (this.isCommonUIText(cleanValue)) return false;
        
        // 必须至少包含一个字母（排除纯数字）
        if (!/[a-zA-Z]/.test(cleanValue)) return false;
        
        // 排除明显的URL或路径
        if (cleanValue.includes('http') || cleanValue.includes('www.') || cleanValue.includes('.com')) return false;
        
        // 其他的都接受（包括各种特殊字符，因为颜色名称可能很复杂）
        return true;
    }
    
    // Walmart 专用颜色值验证（更严格）
    isValidWalmartColorValue(value) {
        if (!value || typeof value !== 'string') return false;
        
        const cleanValue = value.trim();
        
        // 基本长度检查 - 放宽到40字符，因为Walmart有些颜色名很长
        if (cleanValue.length < 2 || cleanValue.length > 40) return false;
        
        // 排除十六进制颜色代码（如 #2e2f32, #FFFFFF）
        if (/^#[0-9A-Fa-f]{3,8}$/i.test(cleanValue)) {
            return false;
        }
        
        // 排除问句（包含问号）
        if (cleanValue.includes('?')) return false;
        
        const lowerValue = cleanValue.toLowerCase();
        
        // 如果包含2个以上斜杠（太复杂），排除
        const slashCount = (cleanValue.match(/\//g) || []).length;
        if (slashCount > 1) {
            return false;
        }
        
        // 排除包含无关词汇的文本
        const excludeWords = [
            'lenses', 'lens', 'type of', 'what', 'how', 'when', 'where',
            'need', 'want', 'select', 'choose', 'option', 'click',
            'please', 'check', 'see', 'view', 'show', 'display',
            'pack', 'single'  // 排除包装规格
        ];
        
        if (excludeWords.some(word => lowerValue.includes(word))) {
            return false;
        }
        
        // 排除包装规格相关的完整匹配
        const packSizePatterns = [
            /^single$/i,
            /^[0-9]+\s*pack$/i,      // "2 Pack", "3 Pack"
            /^pack\s*of\s*[0-9]+$/i  // "Pack of 2"
        ];
        
        if (packSizePatterns.some(pattern => pattern.test(cleanValue))) {
            return false;
        }
        
        // 排除浏览器名称和其他非颜色词
        const invalidNames = [
            'chrome', 'firefox', 'safari', 'edge', 'opera',
            'internet explorer', 'browser'
        ];
        
        if (invalidNames.includes(lowerValue)) {
            return false;
        }
        
        // 排除尺寸
        if (this.isValidSizeValue(cleanValue)) return false;
        
        // 排除常见UI文本
        if (this.isCommonUIText(cleanValue)) return false;
        
        // 排除纯数字或数字ID
        if (/^[0-9]+$/.test(cleanValue)) return false;
        if (/^[0-9A-Z]{10,}$/i.test(cleanValue)) return false;
        
        // 必须至少包含一个字母
        if (!/[a-zA-Z]/.test(cleanValue)) return false;
        
        // 排除某些材质名称（非颜色）
        const materialNames = ['chrome', 'metal', 'steel', 'plastic', 'wood'];
        if (materialNames.some(word => lowerValue === word)) {
            return false;
        }
        
        return true;
    }
    
    // 检查是否是常见UI文本（需要排除的）
    isCommonUIText(text) {
        const uiTexts = [
            'Menu', 'Search', 'Cancel', 'Close', 'Back', 'Next', 'Previous',
            'Pickup', 'Delivery', 'Shipping', 'Share', 'Zoom', 'View',
            'Image', 'Video', 'Modal', 'Clear', 'Change', 'Add', 'Remove',
            'Cart', 'Wishlist', 'Compare', 'Details', 'Specifications',
            'Reviews', 'Questions', 'Walmart', 'Filter', 'Sort', 'More',
            'Less', 'Show', 'Hide', 'Open', 'Expand', 'Collapse',
            'Select', 'Choose', 'Size', 'Color', 'Quantity', 'Buy',
            'Product', 'Item', 'Price', 'Sale', 'Discount', 'Save',
            'Stars', 'Rating', 'Review', 'Verified', 'Purchase', 'Report',
            'Feedback', 'Top', 'Reviewer', 'Trial', 'Available', 'Stock',
            'How do you want', 'Start', 'Extra', 'Banner', 'Intent', 'Plus',
            'Photo', 'Customer', 'Debit', 'Card', 'Privacy', 'Legal',
            'Warranty', 'Return', 'Policy', 'Disclaimer', 'Information',
            'Seller', 'Pro seller', 'Give feedback', 'out of', 'Out of stock'
        ];
        
        return uiTexts.some(ui => text.toLowerCase().includes(ui.toLowerCase()));
    }
    
    isValidColorValue(value) {
        if (!value || typeof value !== 'string') return false;
        
        let cleanValue = value.trim()
            .replace(/[\u200E\u200F\u202A-\u202E]/g, '')
            .replace(/\[U\+[0-9A-F]+\]/gi, '');
        
        if (cleanValue.length < 2 || cleanValue.length > 30) return false;
        
        const invalidValues = [
            'Color', 'Color:', 'Colour', 'Colour:',
            'Select', 'Choose', 'Click',
            'Currently unavailable', 'See more', 'Add to Cart',
            '$', 'Buy Now', 'Price'
        ];
        
        const lowerValue = cleanValue.toLowerCase();
        if (invalidValues.some(invalid => lowerValue.includes(invalid.toLowerCase()))) {
            return false;
        }
        
        if (cleanValue.endsWith(':')) {
            return false;
        }
        
        if (/^[0-9\s\-_]+$/.test(cleanValue)) return false;
        
        return true;
    }
    
    async extractStyles() {
        const styles = new Set();
        
        try {
            console.log('开始提取样式选项...');
            
            // Walmart可能不常用style变体，这里保留基本提取逻辑
            const styleSelectors = [
                'button[data-variant-id*="style"]',
                'select[aria-label*="Style"] option'
            ];
            
            for (const selector of styleSelectors) {
                const elements = document.querySelectorAll(selector);
                elements.forEach(element => {
                    const styleText = element.textContent.trim() || element.value;
                    if (styleText && this.isValidStyleText(styleText)) {
                        styles.add(styleText);
                        console.log(`提取样式: ${styleText}`);
                    }
                });
            }
            
        } catch (error) {
            console.error('样式提取过程中出错:', error);
        }
        
        return Array.from(styles);
    }
    
    isValidStyleText(text) {
        if (!text || typeof text !== 'string') return false;
        
        const cleanText = text.trim();
        
        if (cleanText.length < 2 || cleanText.length > 50) return false;
        
        const invalidTexts = [
            'Style:', 'Select', 'Choose', 'Add to Cart',
            'Buy Now', 'See more', '$'
        ];
        
        const lowerText = cleanText.toLowerCase();
        if (invalidTexts.some(invalid => lowerText.includes(invalid.toLowerCase()))) return false;
        
        if (cleanText.endsWith(':')) {
            return false;
        }
        
        return true;
    }
    
    extractHotStatus() {
        try {
            console.log('开始检查商品库存状态...');
            
            const stockSelectors = [
                '[data-automation-id="fulfillment-badge"]',
                '.fulfillment-badge',
                '[data-testid="out-of-stock"]'
            ];
            
            for (const selector of stockSelectors) {
                const elements = document.querySelectorAll(selector);
                for (const element of elements) {
                    const text = element.textContent.toLowerCase().trim();
                    
                    const outOfStockKeywords = [
                        'out of stock',
                        'currently unavailable', 
                        'unavailable',
                        'sold out'
                    ];
                    
                    if (outOfStockKeywords.some(keyword => text.includes(keyword))) {
                        console.log(`✅ 检测到缺货状态: ${text}`);
                        return 'hot';
                    }
                }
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
            
            // Walmart描述选择器
            const descSelectors = [
                '[itemprop="description"]',
                '.about-desc',
                '[data-testid="product-description"]',
                '.product-description-container'
            ];
            
            for (const selector of descSelectors) {
                const element = document.querySelector(selector);
                if (element) {
                    let text = element.textContent.trim();
                    if (text && text.length > 50) {
                        text = text.replace(/\s+/g, ' ').trim();
                        if (text.length > 500) {
                            text = text.substring(0, 500) + '...';
                        }
                        console.log(`✅ 从 ${selector} 提取描述`);
                        return `<p>${text}</p>`;
                    }
                }
            }
            
            const title = document.querySelector('h1[itemprop="name"]');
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
console.log('⚙️ 正在初始化 WalmartProductScraper...');
const scraper = new WalmartProductScraper();
console.log('✅ WalmartProductScraper 初始化完成!', scraper);
