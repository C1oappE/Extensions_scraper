console.log('🚀 Shopify_scraper content.js 已加载!');
console.log('📍 当前URL:', window.location.href);

class ShopifyProductScraper {
    constructor() {
        console.log('🎯 ShopifyProductScraper 类已初始化');
        this.productData = null;
        this.platformId = null;  // 动态获取的平台ID
        this.init();
    }
    
    init() {
        
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            console.log('📨 收到消息:', request);
            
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
                this.scrapeData()
                    .then(data => sendResponse({ success: true, data }))
                    .catch(error => sendResponse({ success: false, error: error.message }));
                return true;
            }
        });
    }
    
    async getProductInfo() {
        console.log('🔍 Shopify: 获取基本商品信息...');
        try {
            const productData = await this.getProductJson();
            
            if (!productData) {
                throw new Error('无法获取商品数据');
            }
            
            // 计算颜色和尺寸数量
            let colorCount = 0;
            let sizeCount = 0;
            
            if (productData.options && Array.isArray(productData.options)) {
                productData.options.forEach(option => {
                    const name = option.name.toLowerCase();
                    if (name.includes('color') || name.includes('colour') || name.includes('颜色')) {
                        colorCount = option.values ? option.values.length : 0;
                    } else if (name.includes('size') || name.includes('尺寸') || name.includes('尺码')) {
                        sizeCount = option.values ? option.values.length : 0;
                    }
                });
            }
            
            // 获取价格（从第一个variant）
            let price = 0;
            if (productData.variants && productData.variants.length > 0) {
                price = parseFloat(productData.variants[0].price) || 0;
            }
            
            return {
                title: productData.title || '未检测到',
                price: price,
                url: window.location.href,
                imageCount: productData.images ? productData.images.length : 0,
                colorCount: colorCount,
                sizeCount: sizeCount
            };
        } catch (error) {
            console.error('❌ Shopify: 获取商品信息失败:', error);
            return {
                title: '未检测到',
                price: 0,
                url: window.location.href,
                imageCount: 0,
                colorCount: 0,
                sizeCount: 0
            };
        }
    }
    
    async extractAndSaveData() {
        try {
            console.log('开始提取并保存Shopify商品数据...');
            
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
            console.log('🔍 开始提取Shopify商品数据...');
            
            // 获取商品JSON数据
            const productData = await this.getProductJson();
            
            if (!productData) {
                throw new Error('无法获取商品数据');
            }
            
            console.log('✅ 获取到商品数据:', productData);
            
            // 获取用户设置（包括分类信息）
            const userSettings = await this.getUserSettings();
            
            // 验证用户设置
            if (!userSettings.userToken) {
                throw new Error('Token未设置，请在扩展选项中设置用户Token');
            }
            
            if (!userSettings.categoryId) {
                throw new Error('商品类型未选择，请在下拉框中选择商品类型');
            }
            
            // 动态获取平台ID
            const platformId = await this.getPlatformId();
            
            // 提取商品信息
            const title = productData.title || '';
            const vendor = productData.vendor || 'Unknown';
            const productType = productData.product_type || '';
            const tags = productData.tags || [];
            
            // 提取价格（Shopify JSON API返回的是字符串格式的美元价格）
            const price = productData.variants && productData.variants.length > 0
                ? parseFloat(productData.variants[0].price) || 0
                : 0;
            
            // 提取原价（compare_at_price）
            const originalPrice = productData.variants && productData.variants.length > 0 && productData.variants[0].compare_at_price
                ? parseFloat(productData.variants[0].compare_at_price) || price
                : price;
            
            // 提取图片
            const images = this.extractImages(productData);
            
            // 提取变体
            const variants = this.extractVariants(productData);
            
            // 提取选项
            const options = this.extractOptions(productData);
            
            // 生成描述
            const bodyHtml = this.generateDescription(productData);
            
            // 获取域名
            const domain = window.location.hostname;
            
            // 生成handle
            const handle = productData.handle || this.generateHandle(title);
            
            // 获取用户ID
            const userId = await this.getUserIdByToken(userSettings.userToken);
            
            const result = {
                title: title,
                body_html: bodyHtml,
                vendor: vendor,
                product_type: productType,
                tags: Array.isArray(tags) ? tags : (typeof tags === 'string' ? tags.split(',').map(t => t.trim()) : []),
                category: productType ? [productType] : [],  // 使用product_type作为category数组
                type: 4,  // 固定为4
                images: images,
                variants: variants,
                options: options,
                price: price,
                original_price: originalPrice,  // 添加原价字段
                platform: platformId,  // 动态获取的平台ID
                platform_name: 'Shopify',  // 固定平台名称
                cid: parseInt(userSettings.categoryId) || 0,  // 分类ID
                user_id: userId,  // 用户ID
                task_id: 0,  // 任务ID默认为0
                domain: domain,
                handle: handle,
                sales_volume: 0,  // 销量默认为0
                visits: 0,  // 访问量默认为0
                additional_purchases: 0,  // 额外购买默认为0
                metadata: {
                    timestamp: new Date().toISOString(),
                    url: window.location.href,
                    scraper_version: '1.0.0',
                    scraper_name: 'Shopify_scraper',
                    extraction_date: new Date().toISOString(),
                    category_name: userSettings.categoryName || '未选择'
                },
                metafields: {
                    source_url: window.location.href,
                    shopify_product_id: productData.id,
                    shopify_created_at: productData.created_at,
                    shopify_updated_at: productData.updated_at,
                    shopify_published_at: productData.published_at,
                    shopify_template_suffix: productData.template_suffix,
                    shopify_published_scope: productData.published_scope,
                    extracted_at: new Date().toISOString()
                }
            };
            
            console.log('✅ 数据提取完成:', result);
            return result;
            
        } catch (error) {
            console.error('❌ 数据提取失败:', error);
            throw error;
        }
    }
    
    // 动态获取平台ID
    async getPlatformId() {
        // 如果已经获取过，直接返回缓存的值
        if (this.platformId !== null) {
            return this.platformId;
        }
        
        try {
            console.log('📡 正在从background获取Shopify平台ID...');
            
            // 通过消息传递从background获取平台ID
            const response = await new Promise((resolve, reject) => {
                chrome.runtime.sendMessage({
                    action: 'getPlatformId',
                    platformName: 'Shopify'
                }, (response) => {
                    if (chrome.runtime.lastError) {
                        reject(new Error(chrome.runtime.lastError.message));
                    } else {
                        resolve(response);
                    }
                });
            });
            
            if (response.success && response.platformId) {
                this.platformId = response.platformId;
                console.log(`✅ 获取到Shopify平台ID: ${this.platformId}`);
                return this.platformId;
            }
            
            // 如果找不到，使用默认值1
            console.warn('⚠️ 未找到Shopify平台，使用默认ID: 1');
            this.platformId = 1;
            return this.platformId;
            
        } catch (error) {
            console.error('❌ 获取平台ID失败:', error);
            // 出错时使用默认值1
            this.platformId = 1;
            return this.platformId;
        }
    }
    
    // 获取商品JSON数据
    async getProductJson() {
        try {
            // 方法1: 尝试从当前页面URL + .json获取
            const currentUrl = window.location.href.split('?')[0];
            const jsonUrl = currentUrl.endsWith('.json') ? currentUrl : currentUrl + '.json';
            
            console.log('📡 尝试获取商品JSON:', jsonUrl);
            
            const response = await fetch(jsonUrl);
            if (response.ok) {
                const data = await response.json();
                if (data.product) {
                    console.log('✅ 通过.json获取到商品数据');
                    return data.product;
                }
            }
            
            // 方法2: 尝试从页面中的JSON-LD获取
            console.log('📡 尝试从JSON-LD获取数据');
            const jsonLdScript = document.querySelector('script[type="application/ld+json"]');
            if (jsonLdScript) {
                const jsonData = JSON.parse(jsonLdScript.textContent);
                if (jsonData['@type'] === 'Product') {
                    console.log('✅ 从JSON-LD获取到商品数据');
                    return this.convertJsonLdToProduct(jsonData);
                }
            }
            
            // 方法3: 尝试从window对象获取
            console.log('📡 尝试从window对象获取数据');
            if (window.ShopifyAnalytics && window.ShopifyAnalytics.meta) {
                const meta = window.ShopifyAnalytics.meta;
                if (meta.product) {
                    console.log('✅ 从ShopifyAnalytics获取到商品数据');
                    return meta.product;
                }
            }
            
            throw new Error('无法获取商品数据');
            
        } catch (error) {
            console.error('❌ 获取商品JSON失败:', error);
            throw error;
        }
    }
    
    // 将JSON-LD格式转换为Shopify产品格式
    convertJsonLdToProduct(jsonLd) {
        const product = {
            title: jsonLd.name,
            description: jsonLd.description,
            vendor: jsonLd.brand?.name || 'Unknown',
            images: [],
            variants: [],
            options: []
        };
        
        // 提取图片
        if (jsonLd.image) {
            if (Array.isArray(jsonLd.image)) {
                product.images = jsonLd.image.map((url, index) => ({ src: url, position: index + 1 }));
            } else if (typeof jsonLd.image === 'string') {
                product.images = [{ src: jsonLd.image, position: 1 }];
            }
        }
        
        // 提取价格和变体
        if (jsonLd.offers) {
            const offers = Array.isArray(jsonLd.offers) ? jsonLd.offers : [jsonLd.offers];
            product.variants = offers.map((offer, index) => ({
                id: index + 1,
                title: offer.name || 'Default',
                price: parseFloat(offer.price) * 100,
                available: offer.availability === 'https://schema.org/InStock'
            }));
            
            // 设置基础价格
            if (offers.length > 0) {
                product.price = parseFloat(offers[0].price) * 100;
            }
        }
        
        return product;
    }
    
    // 提取图片
    extractImages(productData) {
        const images = [];
        
        if (productData.images && Array.isArray(productData.images)) {
            productData.images.forEach((image, index) => {
                let imgUrl = '';
                let imgId = null;
                let imgPosition = index + 1;
                
                if (typeof image === 'string') {
                    // 如果是字符串URL
                    imgUrl = image;
                    imgId = this.generateImageId(image, index);
                } else if (typeof image === 'object' && image.src) {
                    // 如果是对象
                    imgUrl = image.src;
                    imgId = image.id || this.generateImageId(image.src, index);
                    imgPosition = image.position || (index + 1);
                }
                
                // 只保留必要的三个字段
                images.push({
                    id: imgId,
                    position: imgPosition,
                    src: imgUrl
                });
            });
        }
        
        console.log(`✅ 提取到 ${images.length} 张图片`);
        return images;
    }
    
    // 提取变体
    extractVariants(productData) {
        const variants = [];
        
        if (productData.variants && Array.isArray(productData.variants)) {
            productData.variants.forEach((variant, index) => {
                // 基础必填字段
                const variantData = {
                    title: variant.title || 'Default Title',
                    option1: variant.option1 || 'Default Title',  // 必须有值
                    price: variant.price || '0',
                    position: variant.position || (index + 1)
                };
                
                // option2 - 有值才添加
                if (variant.option2) {
                    variantData.option2 = variant.option2;
                }
                
                // option3 - 有值才添加
                if (variant.option3) {
                    variantData.option3 = variant.option3;
                }
                
                // image_id - 有值才添加
                if (variant.image_id) {
                    variantData.image_id = variant.image_id;
                }
                
                // weight - 有值才添加
                if (variant.weight) {
                    variantData.weight = variant.weight;
                }
                
                // weight_unit - 有值才添加
                if (variant.weight_unit) {
                    variantData.weight_unit = variant.weight_unit;
                }
                
                // currency - 有值才添加
                if (variant.price_currency) {
                    variantData.currency = variant.price_currency;
                }
                
                // compare_at_price - 有值才添加
                if (variant.compare_at_price) {
                    variantData.compare_at_price = variant.compare_at_price;
                }
                
                // barcode - 有值才添加
                if (variant.barcode) {
                    variantData.barcode = variant.barcode;
                }
                
                variants.push(variantData);
            });
        }
        
        console.log(`✅ 提取到 ${variants.length} 个变体`);
        return variants;
    }
    
    // 提取选项
    extractOptions(productData) {
        const options = [];
        
        if (productData.options && Array.isArray(productData.options)) {
            productData.options.forEach((option, index) => {
                if (option.name && option.values && option.values.length > 0) {
                    options.push({
                        name: option.name.toUpperCase(),  // 转换为大写
                        position: option.position || (index + 1),
                        values: option.values  // 变体值数组
                    });
                }
            });
        }
        
        console.log(`✅ 提取到 ${options.length} 个选项`);
        return options;
    }
    
    // 生成描述
    generateDescription(productData) {
        // 优先使用原始的body_html
        if (productData.body_html) {
            return productData.body_html;
        }
        
        // 如果没有body_html，生成一个简单的描述
        let html = '<div class="product-description">\n';
        
        // 添加标题
        html += `  <h1>${productData.title}</h1>\n`;
        
        // 添加价格（价格已经是美元格式的字符串）
        if (productData.variants && productData.variants.length > 0) {
            const price = parseFloat(productData.variants[0].price) || 0;
            html += '  <div class="price-info">\n';
            html += `    <p class="current-price">Price: $${price.toFixed(2)}</p>\n`;
            if (productData.variants[0].compare_at_price) {
                const comparePrice = parseFloat(productData.variants[0].compare_at_price) || 0;
                html += `    <p class="original-price">Original Price: $${comparePrice.toFixed(2)}</p>\n`;
            }
            html += '  </div>\n';
        }
        
        // 添加描述
        if (productData.description) {
            html += '  <div class="product-details">\n';
            html += `    <p>${productData.description}</p>\n`;
            html += '  </div>\n';
        }
        
        // 添加供应商信息
        if (productData.vendor) {
            html += '  <div class="vendor-info">\n';
            html += `    <p><strong>Brand:</strong> ${productData.vendor}</p>\n`;
            html += '  </div>\n';
        }
        
        html += '</div>';
        
        return html;
    }
    
    // 生成handle
    generateHandle(title) {
        if (!title) return `shopify-product-${Date.now()}`;
        
        return title
            .toLowerCase()
            .replace(/[^\w\s-]/g, '')
            .replace(/\s+/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '')
            .substring(0, 100);
    }
    
    // 生成图片ID
    generateImageId(url, index) {
        if (!url) return 37535452725385 + index;
        
        const match = url.match(/\/(\d+)\//);
        if (match) {
            return parseInt(match[1]) || (37535452725385 + index);
        }
        
        return 37535452725385 + index;
    }
    
    // 保存到数据库
    async saveToDatabase(productData) {
        console.log('💾 开始保存到数据库...');
        console.log('📊 Shopify原始数据 - price:', productData.price, 'original_price:', productData.original_price);
        
        try {
            const response = await new Promise((resolve, reject) => {
                chrome.runtime.sendMessage({
                    action: 'saveToDatabase',
                    data: productData
                }, (response) => {
                    if (chrome.runtime.lastError) {
                        reject(new Error(chrome.runtime.lastError.message));
                    } else {
                        resolve(response);
                    }
                });
            });
            
            if (response.success) {
                console.log('✅ 数据保存成功');
                this.showNotification('成功', '商品数据已保存到数据库', 'success');
                return response;
            } else {
                throw new Error(response.error || '保存失败');
            }
        } catch (error) {
            console.error('❌ 数据保存失败:', error);
            this.showNotification('保存失败', `数据库错误: ${error.message}`, 'error');
            throw error;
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
    
    // 获取用户设置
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
    
    // 通过Token获取用户ID（通过background script避免CORS问题）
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
}

// 初始化爬虫
console.log('⚙️ 正在初始化 ShopifyProductScraper...');
const scraper = new ShopifyProductScraper();
console.log('✅ ShopifyProductScraper 初始化完成!', scraper);

