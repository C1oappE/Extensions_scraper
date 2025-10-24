console.log('🚀 AliExpress_scraper content.js 已加载!');
console.log('📍 当前URL:', window.location.href);

class AliExpressProductScraper {
    constructor() {
        console.log('🎯 AliExpressProductScraper 类已初始化');
        this.selectors = {
            title: [
                'h1[data-pl="product-title"]',
                'h1.product-title-text',
                '.product-title h1',
                'h1[class*="title"]',
                '[class*="title--wrap"] h1'
            ],
            price: [
                '.product-price-value',
                '[class*="price"] [class*="current"]',
                '.price--current--H7sGHJk',
                '[class*="SnowPrice"]',
                '.uniform-banner-box-price span',
                '[class*="price-default"]'
            ],
            images: [
                '.images-view-item img',
                '.slider-image-wrap img',
                '[class*="imageView"] img',
                '.images-viewer-wrap img',
                'img[class*="mainImage"]',
                '[class*="magnifier--image"]'
            ],
            thumbnails: [
                '.images-view-item img',
                '[class*="thumbnails"] img',
                '.magnifier-image img',
                '[class*="slider--wrap"] img'
            ],
            variants: [
                '[class*="sku-item"]',
                '[class*="sku-property"]',
                '[class*="SkuProperty"]',
                '[data-sku-prop-id]'
            ],
            description: [
                '[class*="product-description"]',
                '[class*="Product-description"]',
                '.product-overview',
                '[class*="Description"]'
            ],
            shipping: [
                '[class*="shipping"]',
                '[class*="delivery"]'
            ],
            store: [
                '[class*="store-name"]',
                '[class*="shop-name"]',
                '.shop-name a',
                '[class*="store"] a'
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
        });
    }
    
    async extractAndSaveData() {
        try {
            console.log('开始提取并保存AliExpress商品数据...');
            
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
            console.log('开始抓取AliExpress商品数据...');
            
            // 等待页面完全加载
            await this.waitForElement('h1', 10000);
            
            const title = this.extractTitle();
            const price = this.extractPrice();
            const images = await this.extractImages();
            const variants = await this.extractVariants(price);
            const description = this.extractDescription();
            const vendor = this.extractVendor();
            const tagsString = this.extractTags();
            
            // 从background获取平台ID
            const platformId = await this.getPlatformId();
            
            // 获取用户设置（包括分类信息）
            const userSettings = await this.getUserSettings();
            console.log('📋 用户设置:', userSettings);
            
            // 从 tags 中提取 category（倒数第二个）
            const tagsArray = tagsString ? tagsString.split(',').map(t => t.trim()) : [];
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
            
            // 提取原价（AliExpress通常没有原价显示，使用现价作为原价）
            const originalPrice = price || 0;
            
            const data = {
                title: title,
                handle: this.generateHandle(title),
                link: window.location.href,
                body_html: description,
                price: price,
                original_price: originalPrice,  // 原价，如果没有则等于现价
                images: images,
                variants: variants,
                options: this.generateOptions(variants),
                tags: tagsString,
                category: category,  // 从 tags 中提取倒数第二个值
                category_name: userSettings.categoryName || '未选择',  // 用户选择的分类名称
                cid: parseInt(userSettings.categoryId) || 0,  // 用户选择的分类ID
                hot: this.extractHotStatus(),
                vendor: vendor,
                domain: window.location.hostname,
                platform: platformId,
                user_id: await this.getUserId(),
                task_id: 0,  // 默认任务ID
                type: 4,  // 固定为4
                scraped_at: new Date().toISOString(),
                scraper_version: "1.0.0",
                // 为popup显示添加的字段
                imageCount: images ? images.length : 0,
                variantCount: variants ? variants.length : 0
            };
            
            console.log('抓取到的数据:', data);
            
            // 验证必要字段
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
    
    // 等待元素出现
    async waitForElement(selector, timeout = 5000) {
        const startTime = Date.now();
        while (Date.now() - startTime < timeout) {
            const element = document.querySelector(selector);
            if (element) {
                return element;
            }
            await new Promise(resolve => setTimeout(resolve, 100));
        }
        throw new Error(`元素未找到: ${selector}`);
    }
    
    // 提取商品标题
    extractTitle() {
        try {
            console.log('开始提取商品标题...');
            
            // 策略1: 通过常见选择器查找
            for (const selector of this.selectors.title) {
                const element = document.querySelector(selector);
                if (element && element.textContent.trim()) {
                    const title = element.textContent.trim();
                    console.log('✅ 提取到商品标题:', title);
                    return title;
                }
            }
            
            // 策略2: 查找所有h1标签
            const h1Elements = document.querySelectorAll('h1');
            for (const h1 of h1Elements) {
                const text = h1.textContent.trim();
                if (text && text.length > 10 && text.length < 500) {
                    console.log('✅ 从h1标签提取到标题:', text);
                    return text;
                }
            }
            
            // 策略3: 通过页面标题提取
            const pageTitle = document.title;
            if (pageTitle) {
                const cleanTitle = pageTitle.split('|')[0].split('-')[0].trim();
                if (cleanTitle.length > 10) {
                    console.log('✅ 从页面标题提取:', cleanTitle);
                    return cleanTitle;
                }
            }
            
            console.warn('❌ 未能提取到商品标题');
            return '未知商品';
            
        } catch (error) {
            console.error('标题提取失败:', error);
            return '未知商品';
        }
    }
    
    // 提取商品价格
    extractPrice() {
        try {
            console.log('开始提取商品价格...');
            
            // 策略1: 通过常见选择器查找
            for (const selector of this.selectors.price) {
                const elements = document.querySelectorAll(selector);
                for (const element of elements) {
                    const text = element.textContent.trim();
                    // 匹配各种货币符号和价格格式
                    const priceMatch = text.match(/[\$€£¥₽]\s*(\d+(?:[.,]\d+)*(?:[.,]\d{2})?)|(\d+(?:[.,]\d+)*(?:[.,]\d{2})?)\s*[\$€£¥₽]/);
                    if (priceMatch) {
                        const priceStr = (priceMatch[1] || priceMatch[2]).replace(/,/g, '');
                        const price = parseFloat(priceStr);
                        if (price > 0 && price < 1000000) {
                            console.log('✅ 提取到价格:', price);
                            return price;
                        }
                    }
                }
            }
            
            // 策略2: 查找页面中所有包含价格的元素
            const allElements = document.querySelectorAll('*');
            for (const element of allElements) {
                const text = element.textContent;
                if (text && text.length < 50) {  // 价格文本通常较短
                    // 匹配 $XX.XX 格式
                    const priceMatch = text.match(/^\s*\$\s*(\d+(?:\.\d{2})?)\s*$/);
                    if (priceMatch) {
                        const price = parseFloat(priceMatch[1]);
                        if (price > 0 && price < 10000) {
                            console.log('✅ 从元素提取到价格:', price, 'from:', text);
                            return price;
                        }
                    }
                }
            }
            
            // 策略3: 从所有文本中查找价格模式
            const bodyText = document.body.textContent;
            const pricePatterns = [
                /\$(\d+\.\d{2})/g,
                /US\s*\$\s*(\d+(?:\.\d{2})?)/gi,
                /Price:\s*\$?(\d+\.\d{2})/gi
            ];
            
            for (const pattern of pricePatterns) {
                const matches = bodyText.match(pattern);
                if (matches && matches.length > 0) {
                    const firstMatch = matches[0];
                    const priceValue = parseFloat(firstMatch.replace(/[^\d.]/g, ''));
                    if (priceValue > 0 && priceValue < 1000000) {
                        console.log('✅ 从文本提取到价格:', priceValue);
                        return priceValue;
                    }
                }
            }
            
            console.warn('❌ 未能提取到价格信息');
            return 0;
            
        } catch (error) {
            console.error('价格提取失败:', error);
            return 0;
        }
    }
    
    // 提取商品图片
    async extractImages() {
        try {
            console.log('开始提取商品图片...');
            
            const images = [];
            const seenUrls = new Set();
            
            // 策略1: 优先从左侧缩略图列表提取（最可靠的商品图）
            const thumbnailSelectors = [
                '.slider--wrap--Y5c6q2b img',  // 新版缩略图
                '[class*="slider"][class*="wrap"] img',
                '.images-view-list img',
                '[class*="imageView"] img[class*="thumb"]',
                'img[class*="magnifier-image"]'
            ];
            
            for (const selector of thumbnailSelectors) {
                const thumbnails = document.querySelectorAll(selector);
                console.log(`尝试选择器 ${selector}: 找到 ${thumbnails.length} 个缩略图`);
                
                for (const img of thumbnails) {
                    // 检查图片是否在商品图片区域内
                    if (!this.isProductImageElement(img)) {
                        continue;
                    }
                    
                    let imageUrl = img.src || img.getAttribute('src') || img.getAttribute('data-src');
                    
                    if (imageUrl && this.isValidProductImageUrl(imageUrl)) {
                        // 转换为高清图片URL
                        imageUrl = this.convertToHighResImage(imageUrl);
                        
                        if (!seenUrls.has(imageUrl)) {
                            seenUrls.add(imageUrl);
                            images.push(imageUrl);
                            console.log(`✅ 提取缩略图 ${images.length}:`, imageUrl);
                        }
                    }
                }
                
                // 如果已经找到足够的图片，停止
                if (images.length >= 6) break;
            }
            
            // 策略2: 从主图区域补充（如果缩略图不够）
            if (images.length < 3) {
                console.log('缩略图不足，从主图区域补充...');
                const mainImageSelectors = [
                    '.magnifier--image--RNl7RL2',
                    '[class*="magnifier"][class*="image"]',
                    '.images-view-item img[class*="image"]'
                ];
                
                for (const selector of mainImageSelectors) {
                    const mainImages = document.querySelectorAll(selector);
                    console.log(`尝试主图选择器 ${selector}: 找到 ${mainImages.length} 个主图`);
                    
                    for (const img of mainImages) {
                        if (!this.isProductImageElement(img)) {
                            continue;
                        }
                        
                        let imageUrl = img.src || img.getAttribute('src') || img.getAttribute('data-src');
                        
                        if (imageUrl && this.isValidProductImageUrl(imageUrl)) {
                            imageUrl = this.convertToHighResImage(imageUrl);
                            
                            if (!seenUrls.has(imageUrl)) {
                                seenUrls.add(imageUrl);
                                images.push(imageUrl);
                                console.log(`✅ 补充主图 ${images.length}:`, imageUrl);
                            }
                        }
                        
                        if (images.length >= 6) break;
                    }
                    
                    if (images.length >= 6) break;
                }
            }
            
            console.log(`✅ 最终提取到 ${images.length} 张商品图片`);
            return images.slice(0, 6);
            
        } catch (error) {
            console.error('图片提取失败:', error);
            return [];
        }
    }
    
    // 检查图片元素是否属于商品图片区域
    isProductImageElement(img) {
        try {
            // 检查图片自身的属性
            const imgClass = img.className || '';
            const imgAlt = img.alt || '';
            const imgSrc = img.src || '';
            
            // 排除视频封面、播放按钮等
            const videoKeywords = ['video', 'play', 'preview', 'thumbnail'];
            if (videoKeywords.some(keyword => 
                imgClass.toLowerCase().includes(keyword) || 
                imgAlt.toLowerCase().includes(keyword) ||
                imgSrc.toLowerCase().includes(keyword))) {
                console.log('⚠️ 跳过视频相关的图片元素');
                return false;
            }
            
            // 检查图片的父级元素，确保不在广告、推荐等区域
            let parent = img.parentElement;
            let depth = 0;
            
            while (parent && depth < 10) {
                const className = parent.className || '';
                const id = parent.id || '';
                
                // 排除视频相关区域
                if (className.includes('video') || 
                    className.includes('play') ||
                    className.includes('preview') ||
                    id.includes('video')) {
                    console.log('⚠️ 跳过视频区域的图片');
                    return false;
                }
                
                // 排除广告、推荐商品等区域
                if (className.includes('recommend') || 
                    className.includes('advertisement') ||
                    className.includes('banner') ||
                    className.includes('promotion') ||
                    id.includes('recommend') ||
                    id.includes('advertisement')) {
                    console.log('⚠️ 跳过非商品区域的图片');
                    return false;
                }
                
                // 确认是在商品图片展示区域
                if (className.includes('image-view') ||
                    className.includes('imageView') ||
                    className.includes('slider') ||
                    className.includes('magnifier') ||
                    className.includes('product-image') ||
                    className.includes('main-image')) {
                    return true;
                }
                
                parent = parent.parentElement;
                depth++;
            }
            
            return true; // 默认允许
        } catch (error) {
            return true;
        }
    }
    
    // 更严格的商品图片URL验证
    isValidProductImageUrl(url) {
        if (!url || url.length < 10) return false;
        if (url.includes('data:image')) return false;
        if (url.includes('blank.gif')) return false;
        if (url.includes('placeholder')) return false;
        if (url.includes('avatar')) return false;
        if (url.includes('logo')) return false;
        
        // 排除视频相关图片
        const videoPatterns = [
            '48x48',      // 视频缩略图常见尺寸
            '64x64',
            '96x96',
            '120x120',
            'video',
            'play',
            'preview',
            '_v.jpg',
            '_v.png',
            'thumbnail',
            'thumb_'
        ];
        
        if (videoPatterns.some(pattern => url.toLowerCase().includes(pattern))) {
            console.log('⚠️ 视频相关图片，跳过:', url);
            return false;
        }
        
        // 必须是AliExpress的图片服务器
        const validDomains = [
            'ae-pic',
            'ae01.alicdn.com',
            'ae02.alicdn.com',
            'ae03.alicdn.com',
            'ae04.alicdn.com',
            'aliexpress-media.com'
        ];
        
        const hasValidDomain = validDomains.some(domain => url.includes(domain));
        if (!hasValidDomain) {
            console.log('⚠️ 非AliExpress图片域名，跳过:', url);
            return false;
        }
        
        // 检查是否包含图片扩展名
        if (!url.match(/\.(jpg|jpeg|png|webp|avif)/i)) {
            return false;
        }
        
        // 检查URL中的尺寸信息，排除小图
        const sizeMatch = url.match(/(\d+)x(\d+)/);
        if (sizeMatch) {
            const width = parseInt(sizeMatch[1]);
            const height = parseInt(sizeMatch[2]);
            // 商品图通常至少200x200以上
            if (width < 200 || height < 200) {
                console.log('⚠️ 图片尺寸太小，跳过:', url, `(${width}x${height})`);
                return false;
            }
        }
        
        return true;
    }
    
    // 验证图片URL是否有效
    isValidImageUrl(url) {
        if (!url || url.length < 10) return false;
        if (url.includes('data:image')) return false;
        if (url.includes('blank.gif')) return false;
        if (url.includes('placeholder')) return false;
        if (url.includes('avatar')) return false;
        if (url.includes('logo')) return false;
        
        // 检查是否包含图片扩展名
        return url.match(/\.(jpg|jpeg|png|webp|avif)/i) !== null;
    }
    
    // 转换为高清图片URL
    convertToHighResImage(url) {
        try {
            // AliExpress图片URL处理
            let cleanUrl = url;
            
            // 1. 移除尺寸限制参数
            cleanUrl = cleanUrl.replace(/_\d+x\d+\./g, '.');
            cleanUrl = cleanUrl.replace(/\.summ\./, '.');
            
            // 2. 清理错误的后缀（如 .jpgq75.jpg_.avif）
            // 匹配模式：.jpg 后面跟着其他字符，提取正确的扩展名
            cleanUrl = cleanUrl.replace(/\.(jpg|jpeg|png|webp)[^\/]*\.(jpg|jpeg|png|webp|avif)(_)?/gi, '.$1');
            
            // 3. 移除URL参数中的尺寸限制
            cleanUrl = cleanUrl.replace(/[?&]width=\d+/gi, '');
            cleanUrl = cleanUrl.replace(/[?&]height=\d+/gi, '');
            
            // 4. 如果URL包含.avif，尝试转换为.jpg
            cleanUrl = cleanUrl.replace(/\.avif$/i, '.jpg');
            
            // 5. 移除查询参数和片段
            try {
                const urlObj = new URL(cleanUrl);
                // 保留路径，移除查询参数
                cleanUrl = urlObj.origin + urlObj.pathname;
            } catch (e) {
                // 如果URL解析失败，继续使用清理后的URL
            }
            
            // 6. 确保URL以正确的图片扩展名结尾
            if (!cleanUrl.match(/\.(jpg|jpeg|png|webp)$/i)) {
                // 如果没有正确的扩展名，尝试添加.jpg
                cleanUrl = cleanUrl.replace(/\.[^.\/]+$/, '') + '.jpg';
            }
            
            console.log('图片URL转换:', url, '->', cleanUrl);
            return cleanUrl;
            
        } catch (error) {
            console.error('转换图片URL失败:', error);
            return url;
        }
    }
    
    // 提取商品变体(颜色、尺寸等)
    async extractVariants(basePrice) {
        try {
            console.log('\n💎 ========== 开始提取商品变体 ==========');
            
            const variants = [];
            const variantProperties = this.extractVariantProperties();
            
            console.log('📥 提取到的variantProperties:', JSON.stringify(variantProperties));
            
            // 保存原始的variantProperties供generateOptions使用
            this._variantProperties = variantProperties;
            console.log('✅ 已保存到 this._variantProperties');
            
            // 验证保存是否正确
            if (this._variantProperties && this._variantProperties.length > 0) {
                console.log(`验证: _variantProperties有${this._variantProperties.length}个属性`);
                for (let i = 0; i < this._variantProperties.length; i++) {
                    console.log(`  属性${i+1}: ${this._variantProperties[i].length}个值 = [${this._variantProperties[i].join(', ')}]`);
                }
            }
            
            if (variantProperties.length === 0) {
                // 没有变体,创建默认变体
                variants.push({
                    title: 'Default',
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
                // 生成所有变体组合
                const combinations = this.generateVariantCombinations(variantProperties);
                
                combinations.forEach((combo, index) => {
                    const titleParts = combo.filter(v => v);
                    const variantTitle = titleParts.length > 0 ? titleParts.join(' / ') : 'Default';
                    
                    variants.push({
                        title: variantTitle,
                        option1: combo[0] || 'Default Title',
                        option2: combo[1] || '',
                        option3: combo[2] || '',
                        price: (basePrice || 0).toFixed(2),
                        position: index + 1,
                        image_id: null,
                        weight: 0,
                        weight_unit: 'g',
                        currency: 'USD',
                        compare_at_price: '',
                        barcode: ''
                    });
                });
            }
            
            console.log(`✅ 生成了 ${variants.length} 个变体`);
            return variants;
            
        } catch (error) {
            console.error('变体提取失败:', error);
            return [{
                title: 'Default',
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
    }
    
    // 提取变体属性
    extractVariantProperties() {
        const properties = [];
        
        try {
            // 策略1: 从页面JavaScript数据中提取
            const jsData = this.extractFromPageData();
            if (jsData && jsData.length > 0) {
                return jsData;
            }
            
            // 策略2: 从Window对象中查找
            const windowData = this.extractFromWindowData();
            if (windowData && windowData.length > 0) {
                return windowData;
            }
            
            // 策略3: 通过DOM元素提取
            const allSkuOptions = document.querySelectorAll('[data-sku-col]');
            
            if (allSkuOptions.length === 0) {
                return properties;
            }
            
            // 按父容器分组
            const parentContainers = new Map();
            
            for (const option of allSkuOptions) {
                let parent = option.parentElement;
                let depth = 0;
                
                while (parent && depth < 10) {
                    const siblings = parent.querySelectorAll('[data-sku-col]');
                    
                    if (siblings.length >= 2 && siblings.length <= 20) {
                        if (!parentContainers.has(parent)) {
                            parentContainers.set(parent, []);
                        }
                        break;
                    }
                    
                    parent = parent.parentElement;
                    depth++;
                }
            }
            
            // 从每个父容器中提取选项值
            for (const [container, _] of parentContainers) {
                const options = container.querySelectorAll('[data-sku-col]');
                const values = [];
                
                for (const opt of options) {
                    let value = opt.getAttribute('title');
                    
                    // 如果title是null，检查img的alt属性（颜色选项）
                    if (!value || value === 'null') {
                        const img = opt.querySelector('img');
                        if (img) {
                            value = img.getAttribute('alt');
                        }
                    }
                    
                    // 回退到textContent
                    if (!value || value === 'null') {
                        value = opt.textContent.trim();
                    }
                    
                    if (value && value !== 'null') {
                        value = value.trim();
                        
                        // 去除前缀（如 "Color: "）
                        if (value.includes(':')) {
                            const parts = value.split(':');
                            if (parts.length === 2) {
                                value = parts[1].trim();
                            }
                        }
                        
                        if (!this.isInvalidValue(value) && !values.includes(value)) {
                            values.push(value);
                        }
                    }
                }
                
                if (values.length > 0) {
                    properties.push(values);
                }
            }
            
        } catch (error) {
            console.error('提取变体属性失败:', error);
        }
        
        // 应用去重逻辑：智能处理属性值重叠问题
        if (properties.length > 1) {
            console.log('🎯 原始属性值:', properties);
            
            for (let i = 0; i < properties.length; i++) {
                for (let j = i + 1; j < properties.length; j++) {
                    const propA = properties[i];
                    const propB = properties[j];
                    
                    if (!propA || !propB || propA.length === 0 || propB.length === 0) continue;
                    
                    // 检查两个属性值是否完全相同
                    const sameValues = propA.length === propB.length && 
                                      propA.every(val => propB.includes(val));
                    
                    if (sameValues) {
                        console.log(`🗑️ 完全相同，删除属性${j+1}`);
                        properties[j] = []; // 标记为删除
                        continue;
                    }
                    
                    // 检查 A 是否完全包含 B
                    const aContainsB = propB.every(val => propA.includes(val));
                    // 检查 B 是否完全包含 A
                    const bContainsA = propA.every(val => propB.includes(val));
                    
                    // A包含B，且A有更多值
                    if (aContainsB && !bContainsA && propA.length > propB.length) {
                        console.log(`🔄 去重：属性${i+1} 包含属性${j+1}，从属性${i+1} 中移除属性${j+1} 的值`);
                        console.log(`   属性${i+1} 从 [${propA.join(', ')}] 变为 [${properties[i].filter(val => !propB.includes(val)).join(', ')}]`);
                        properties[i] = propA.filter(val => !propB.includes(val));
                    }
                    // B包含A，且B有更多值
                    else if (bContainsA && !aContainsB && propB.length > propA.length) {
                        console.log(`🔄 去重：属性${j+1} 包含属性${i+1}，从属性${j+1} 中移除属性${i+1} 的值`);
                        console.log(`   属性${j+1} 从 [${propB.join(', ')}] 变为 [${properties[j].filter(val => !propA.includes(val)).join(', ')}]`);
                        properties[j] = propB.filter(val => !propA.includes(val));
                    }
                }
            }
            
            // 过滤掉空数组
            const filtered = properties.filter(p => p && p.length > 0);
            console.log('✅ 去重后属性值:', filtered);
            return filtered;
        }
        
        return properties;
    }
    
    // 检查是否是无效值（如ID）
    isInvalidValue(value) {
        if (!value) return true;
        
        // 排除纯数字或数字-数字格式（这些通常是ID）
        if (/^\d+-\d+$/.test(value)) return true;
        if (/^\d+$/.test(value) && value.length > 3) return true;
        
        // 排除太长的值
        if (value.length > 100) return true;
        
        // 排除包含特殊字符的
        if (value.includes('sku-item')) return true;
        if (value.includes('$')) return true;
        
        return false;
    }
    
    // 从页面JavaScript数据中提取SKU
    extractFromPageData() {
        try {
            const scripts = document.querySelectorAll('script');
            
            for (const script of scripts) {
                const content = script.textContent || script.innerHTML;
                
                if (!content || (!content.includes('skuModule') && !content.includes('skuPropertyList'))) {
                    continue;
                }
                
                const patterns = [
                    /window\.runParams\s*=\s*({[\s\S]+?});/,
                    /"data"\s*:\s*({[\s\S]+?})(?:,|\})/,
                    /data:\s*({[\s\S]+?})(?:,|\})/
                ];
                
                for (const pattern of patterns) {
                    const match = content.match(pattern);
                    if (match) {
                        try {
                            const data = JSON.parse(match[1]);
                            const result = this.parseSkuData(data);
                            if (result && result.length > 0) {
                                return result;
                            }
                        } catch (e) {
                            // 继续尝试
                        }
                    }
                }
            }
            
            return null;
        } catch (error) {
            return null;
        }
    }
    
    // 从Window对象中提取
    extractFromWindowData() {
        try {
            if (typeof window.runParams !== 'undefined' && window.runParams.data) {
                if (window.runParams.data.skuModule) {
                    const list = window.runParams.data.skuModule.productSKUPropertyList || 
                                window.runParams.data.skuModule.skuPropertyList;
                    
                    if (list && Array.isArray(list) && list.length > 0) {
                        const propertiesWithNames = [];
                        
                        for (const prop of list) {
                            const values = [];
                            const valueList = prop.skuPropertyValues || prop.values || [];
                            
                            for (const item of valueList) {
                                const val = item.propertyValueDisplayName || item.propertyValueName;
                                if (val && !values.includes(val)) {
                                    values.push(val);
                                }
                            }
                            
                            if (values.length > 0) {
                                // 提取属性名称
                                const propertyName = (prop.skuPropertyName || prop.propertyName || '').toLowerCase();
                                
                                propertiesWithNames.push({
                                    name: propertyName,
                                    values: values
                                });
                            }
                        }
                        
                        if (propertiesWithNames.length > 0) {
                            // 按照属性名称排序：Color > Size > 其他
                            propertiesWithNames.sort((a, b) => {
                                const aIsColor = a.name.includes('color') || a.name.includes('colour');
                                const bIsColor = b.name.includes('color') || b.name.includes('colour');
                                const aIsSize = a.name.includes('size');
                                const bIsSize = b.name.includes('size');
                                
                                if (aIsColor && !bIsColor) return -1;
                                if (!aIsColor && bIsColor) return 1;
                                if (aIsSize && !bIsSize) return -1;
                                if (!aIsSize && bIsSize) return 1;
                                
                                return 0;
                            });
                            
                            console.log('🎨 Window SKU 属性排序后:', propertiesWithNames.map(p => `${p.name}: [${p.values.join(', ')}]`));
                            
                            // 去重逻辑：智能处理属性值重叠问题
                            console.log('🎯 Window 开始智能去重...');
                            
                            for (let i = 0; i < propertiesWithNames.length; i++) {
                                for (let j = i + 1; j < propertiesWithNames.length; j++) {
                                    const propA = propertiesWithNames[i];
                                    const propB = propertiesWithNames[j];
                                    
                                    if (!propA || !propB || propA.values.length === 0 || propB.values.length === 0) continue;
                                    
                                    // 检查两个属性值是否完全相同
                                    const sameValues = propA.values.length === propB.values.length && 
                                                      propA.values.every(val => propB.values.includes(val));
                                    
                                    if (sameValues) {
                                        console.log(`🗑️ Window 完全相同，删除属性${j+1} (${propB.name})`);
                                        propertiesWithNames[j].values = []; // 标记为删除
                                        continue;
                                    }
                                    
                                    // 检查 A 是否完全包含 B
                                    const aContainsB = propB.values.every(val => propA.values.includes(val));
                                    // 检查 B 是否完全包含 A
                                    const bContainsA = propA.values.every(val => propB.values.includes(val));
                                    
                                    // A包含B，且A有更多值
                                    if (aContainsB && !bContainsA && propA.values.length > propB.values.length) {
                                        console.log(`🔄 Window ${propA.name} 包含 ${propB.name}，从 ${propA.name} 中移除 ${propB.name} 的值`);
                                        propA.values = propA.values.filter(val => !propB.values.includes(val));
                                    }
                                    // B包含A，且B有更多值
                                    else if (bContainsA && !aContainsB && propB.values.length > propA.values.length) {
                                        console.log(`🔄 Window ${propB.name} 包含 ${propA.name}，从 ${propB.name} 中移除 ${propA.name} 的值`);
                                        propB.values = propB.values.filter(val => !propA.values.includes(val));
                                    }
                                }
                            }
                            
                            // 过滤掉被标记为删除的属性（values为空）
                            const validProperties = propertiesWithNames.filter(p => p && p.values && p.values.length > 0);
                            
                            console.log('✅ Window SKU 属性去重后:', validProperties.map(p => `${p.name}: [${p.values.join(', ')}]`));
                            
                            // 只返回值数组
                            const result = validProperties.map(p => p.values);
                            return result;
                        }
                    }
                }
                
                return this.parseSkuData(window.runParams.data);
            }
            
            return null;
        } catch (error) {
            return null;
        }
    }
    
    // 解析SKU数据
    parseSkuData(data) {
        try {
            
            // 查找skuModule.productSKUPropertyList
            let skuPropertyList = null;
            
            // 优先查找最准确的路径
            if (data.skuModule && data.skuModule.productSKUPropertyList) {
                skuPropertyList = data.skuModule.productSKUPropertyList;
            } else if (data.skuModule && data.skuModule.skuPropertyList) {
                skuPropertyList = data.skuModule.skuPropertyList;
            } else if (data.skuPropertyList) {
                skuPropertyList = data.skuPropertyList;
            } else {
                const findList = (obj, depth = 0) => {
                    if (depth > 5 || !obj || typeof obj !== 'object') return null;
                    if (obj.productSKUPropertyList) return obj.productSKUPropertyList;
                    if (obj.skuPropertyList) return obj.skuPropertyList;
                    for (const key in obj) {
                        const result = findList(obj[key], depth + 1);
                        if (result) return result;
                    }
                    return null;
                };
                skuPropertyList = findList(data);
            }
            
            if (!skuPropertyList || !Array.isArray(skuPropertyList) || skuPropertyList.length === 0) {
                return null;
            }
            
            // 提取属性并保存属性名，用于正确排序
            const propertiesWithNames = [];
            
            for (const prop of skuPropertyList) {
                const valuesList = prop.skuPropertyValues || prop.values || [];
                
                if (valuesList.length === 0) continue;
                
                const thisPropertyValues = [];
                
                for (const valObj of valuesList) {
                    const displayName = valObj.propertyValueDisplayName || 
                                       valObj.propertyValueName || 
                                       valObj.name || 
                                       valObj.displayName;
                    
                    if (displayName && !this.isInvalidValue(displayName) && !thisPropertyValues.includes(displayName)) {
                        thisPropertyValues.push(displayName);
                    }
                }
                
                if (thisPropertyValues.length > 0) {
                    // 提取属性名称
                    const propertyName = (prop.skuPropertyName || prop.propertyName || '').toLowerCase();
                    
                    propertiesWithNames.push({
                        name: propertyName,
                        values: thisPropertyValues
                    });
                }
            }
            
            if (propertiesWithNames.length === 0) {
                return null;
            }
            
            // 按照属性名称排序：Color > Size > 其他
            propertiesWithNames.sort((a, b) => {
                const aIsColor = a.name.includes('color') || a.name.includes('colour');
                const bIsColor = b.name.includes('color') || b.name.includes('colour');
                const aIsSize = a.name.includes('size');
                const bIsSize = b.name.includes('size');
                
                if (aIsColor && !bIsColor) return -1;
                if (!aIsColor && bIsColor) return 1;
                if (aIsSize && !bIsSize) return -1;
                if (!aIsSize && bIsSize) return 1;
                
                return 0;
            });
            
            console.log('🎨 SKU 属性排序后:', propertiesWithNames.map(p => `${p.name}: [${p.values.join(', ')}]`));
            
            // 去重逻辑：智能处理属性值重叠问题
            console.log('🎯 开始智能去重...');
            
            // 1. 如果两个属性值完全相同，删除后面的
            for (let i = 0; i < propertiesWithNames.length; i++) {
                for (let j = i + 1; j < propertiesWithNames.length; j++) {
                    const propA = propertiesWithNames[i];
                    const propB = propertiesWithNames[j];
                    
                    if (!propA || !propB || propA.values.length === 0 || propB.values.length === 0) continue;
                    
                    // 检查两个属性值是否完全相同
                    const sameValues = propA.values.length === propB.values.length && 
                                      propA.values.every(val => propB.values.includes(val));
                    
                    if (sameValues) {
                        console.log(`🗑️ 完全相同，删除属性${j+1} (${propB.name})`);
                        propertiesWithNames[j].values = []; // 标记为删除
                        continue;
                    }
                    
                    // 检查 A 是否完全包含 B
                    const aContainsB = propB.values.every(val => propA.values.includes(val));
                    // 检查 B 是否完全包含 A
                    const bContainsA = propA.values.every(val => propB.values.includes(val));
                    
                    // A包含B，且A有更多值
                    if (aContainsB && !bContainsA && propA.values.length > propB.values.length) {
                        console.log(`🔄 ${propA.name} 包含 ${propB.name}，从 ${propA.name} 中移除 ${propB.name} 的值`);
                        console.log(`   ${propA.name} 原值: [${propA.values.join(', ')}]`);
                        console.log(`   ${propB.name} 原值: [${propB.values.join(', ')}]`);
                        propA.values = propA.values.filter(val => !propB.values.includes(val));
                        console.log(`   ${propA.name} 新值: [${propA.values.join(', ')}]`);
                    }
                    // B包含A，且B有更多值
                    else if (bContainsA && !aContainsB && propB.values.length > propA.values.length) {
                        console.log(`🔄 ${propB.name} 包含 ${propA.name}，从 ${propB.name} 中移除 ${propA.name} 的值`);
                        console.log(`   ${propA.name} 原值: [${propA.values.join(', ')}]`);
                        console.log(`   ${propB.name} 原值: [${propB.values.join(', ')}]`);
                        propB.values = propB.values.filter(val => !propA.values.includes(val));
                        console.log(`   ${propB.name} 新值: [${propB.values.join(', ')}]`);
                    }
                }
            }
            
            // 过滤掉被标记为删除的属性（values为空）
            const validProperties = propertiesWithNames.filter(p => p && p.values && p.values.length > 0);
            
            console.log('✅ SKU 属性去重后:', validProperties.map(p => `${p.name}: [${p.values.join(', ')}]`));
            
            // 只返回值数组
            const result = validProperties.map(p => p.values);
            
            return result.length > 0 ? result : null;
            
        } catch (error) {
            return null;
        }
    }
    
    // 提取属性名称（颜色、尺寸等）
    extractPropertyName(skuItem) {
        try {
            // 查找标题元素
            const titleSelectors = [
                '[class*="sku-item--title"]',
                '[class*="title"]',
                'label'
            ];
            
            for (const selector of titleSelectors) {
                const titleElement = skuItem.querySelector(selector);
                if (titleElement) {
                    const text = titleElement.textContent.trim();
                    if (text && text.length < 30) {
                        return text.replace(':', '').trim();
                    }
                }
            }
            
            return '未知属性';
        } catch (error) {
            return '未知属性';
        }
    }
    
    // 生成变体组合(笛卡尔积)
    generateVariantCombinations(properties) {
        if (properties.length === 0) return [[]];
        
        const [first, ...rest] = properties;
        const restCombinations = this.generateVariantCombinations(rest);
        
        const combinations = [];
        for (const value of first) {
            for (const restCombo of restCombinations) {
                combinations.push([value, ...restCombo]);
            }
        }
        
        return combinations;
    }
    
    // 生成options配置（直接使用原始属性，不从variants反推）
    generateOptions(variants) {
        console.log('\n📝 ========== generateOptions 开始 ==========');
        
        const options = [];
        
        // 验证this._variantProperties是否存在
        console.log('检查 this._variantProperties:', this._variantProperties);
        
        if (!this._variantProperties || this._variantProperties.length === 0) {
            console.log('⚠️ 没有variantProperties，返回空options');
            return options;
        }
        
        console.log(`✅ 有${this._variantProperties.length}个属性`);
        
        const optionNames = ['COLOR', 'SIZE', 'STYLE'];
        
        // 严格按照原始属性数组生成options
        for (let i = 0; i < this._variantProperties.length && i < 3; i++) {
            const values = this._variantProperties[i];
            
            console.log(`处理属性${i+1}:`, values);
            
            if (Array.isArray(values) && values.length > 0) {
                const option = {
                    name: optionNames[i],
                    position: i + 1,
                    values: values.slice() // 创建副本
                };
                options.push(option);
                console.log(`✓ 创建option: ${optionNames[i]}, 值数量: ${values.length}`);
            }
        }
        
        console.log(`最终生成${options.length}个options:`, JSON.stringify(options));
        
        return options;
    }
    
    // 提取商品描述
    extractDescription() {
        try {
            console.log('📝 开始生成商品描述...');
            
            const title = this.extractTitle();
            const descriptionParts = [];
            
            // 1. 标题和引言
            descriptionParts.push('<h3>About this item</h3>');
            
            // 2. 提取产品详情/特性
            const productDetails = this.extractProductDetails();
            if (productDetails && productDetails.length > 0) {
                descriptionParts.push('<h4>Product details</h4>');
                descriptionParts.push('<ul>');
                productDetails.forEach(detail => {
                    descriptionParts.push(`<li>${detail}</li>`);
                });
                descriptionParts.push('</ul>');
            }
            
            // 3. 提取产品卖点
            const highlights = this.extractProductHighlights();
            if (highlights && highlights.length > 0) {
                descriptionParts.push('<h4>Why you\'ll love it:</h4>');
                descriptionParts.push('<p>' + highlights.join(' ') + '</p>');
            }
            
            // 4. 提取产品规格
            const specifications = this.extractProductSpecifications();
            if (specifications && Object.keys(specifications).length > 0) {
                descriptionParts.push('<h4>Specifications</h4>');
                descriptionParts.push('<ul>');
                
                if (specifications.material) {
                    descriptionParts.push(`<li><strong>Material:</strong> ${specifications.material}</li>`);
                }
                if (specifications.care) {
                    descriptionParts.push(`<li><strong>Care:</strong> ${specifications.care}</li>`);
                }
                if (specifications.origin) {
                    descriptionParts.push(`<li><strong>Country of Origin:</strong> ${specifications.origin}</li>`);
                }
                if (specifications.brand) {
                    descriptionParts.push(`<li><strong>Brand:</strong> ${specifications.brand}</li>`);
                }
                if (specifications.style) {
                    descriptionParts.push(`<li><strong>Style:</strong> ${specifications.style}</li>`);
                }
                
                descriptionParts.push('</ul>');
            }
            
            // 5. 添加商品描述正文
            const mainDescription = this.extractMainDescription();
            if (mainDescription) {
                descriptionParts.push('<h4>Description</h4>');
                descriptionParts.push(`<p>${mainDescription}</p>`);
            }
            
            // 如果所有提取都失败，使用标题作为描述
            if (descriptionParts.length === 1) {
                descriptionParts.push(`<p>${title}</p>`);
            }
            
            const finalDescription = descriptionParts.join('\n');
            console.log(`✅ 生成商品描述完成，长度: ${finalDescription.length} 字符`);
            
            return finalDescription;
            
        } catch (error) {
            console.error('描述提取失败:', error);
            const title = this.extractTitle();
            return `<p>${title}</p>`;
        }
    }
    
    // 提取产品详情列表
    extractProductDetails() {
        try {
            const details = [];
            
            // 查找产品详情区域
            const detailSelectors = [
                '[class*="product-detail"] li',
                '[class*="product-info"] li',
                '[class*="description"] li',
                '[class*="feature"] li'
            ];
            
            for (const selector of detailSelectors) {
                const elements = document.querySelectorAll(selector);
                if (elements.length > 0 && elements.length < 50) {
                    elements.forEach((elem, index) => {
                        if (index < 10) { // 限制最多10条
                            const text = elem.textContent.trim();
                            if (text && text.length > 5 && text.length < 200) {
                                details.push(text);
                            }
                        }
                    });
                    if (details.length > 0) break;
                }
            }
            
            console.log(`  提取到 ${details.length} 条产品详情`);
            return details;
            
        } catch (error) {
            console.error('提取产品详情失败:', error);
            return [];
        }
    }
    
    // 提取产品亮点/卖点
    extractProductHighlights() {
        try {
            const highlights = [];
            const title = this.extractTitle();
            
            // 从标题中提取关键特征
            const highlightKeywords = [
                'Fashion', 'Stylish', 'Comfortable', 'Soft', 'Breathable',
                'Durable', 'High Quality', 'Premium', 'Elegant', 'Casual',
                'Trendy', 'Vintage', 'Modern', 'Classic', 'Unique'
            ];
            
            highlightKeywords.forEach(keyword => {
                if (title.toLowerCase().includes(keyword.toLowerCase())) {
                    highlights.push(keyword);
                }
            });
            
            // 生成通用卖点描述
            if (highlights.length > 0) {
                const intro = `This ${highlights.join(' and ')} item features:`;
                return [intro, 'Perfect for daily wear and special occasions.', 'Makes a great gift choice.'];
            }
            
            return ['High-quality product with excellent craftsmanship.', 'Designed for comfort and style.'];
            
        } catch (error) {
            console.error('提取产品亮点失败:', error);
            return [];
        }
    }
    
    // 提取产品规格信息
    extractProductSpecifications() {
        try {
            const specs = {};
            
            // 从标题或页面内容提取材质信息
            const materials = ['Cotton', 'Polyester', 'Silk', 'Leather', 'Denim', 'Wool', 'Nylon', 'Spandex'];
            const title = this.extractTitle();
            const bodyText = document.body.textContent.toLowerCase();
            
            materials.forEach(material => {
                if (title.toLowerCase().includes(material.toLowerCase()) || 
                    bodyText.includes(material.toLowerCase())) {
                    if (!specs.material) {
                        specs.material = material;
                    }
                }
            });
            
            // 默认护理说明
            specs.care = 'Machine washable / Hand wash recommended';
            
            // 产地（大多数AliExpress商品来自中国）
            specs.origin = 'Imported';
            
            // 品牌信息
            const vendor = this.extractVendor();
            if (vendor && vendor !== 'AliExpress Seller') {
                specs.brand = vendor.replace(/Store|Shop/gi, '').trim();
            }
            
            // 风格信息
            const styles = ['Casual', 'Fashion', 'Vintage', 'Y2K', 'Korean', 'Street'];
            styles.forEach(style => {
                if (title.toLowerCase().includes(style.toLowerCase())) {
                    if (!specs.style) {
                        specs.style = style;
                    }
                }
            });
            
            console.log('  提取到的规格:', specs);
            return specs;
            
        } catch (error) {
            console.error('提取产品规格失败:', error);
            return {};
        }
    }
    
    // 提取主要描述文本
    extractMainDescription() {
        try {
            // 尝试从描述区域提取
            const descSelectors = [
                '[class*="product-description"]',
                '[class*="description-content"]',
                '[class*="detail-desc"]',
                '[id*="description"]'
            ];
            
            for (const selector of descSelectors) {
                const element = document.querySelector(selector);
                if (element) {
                    let text = element.textContent.trim();
                    if (text && text.length > 50) {
                        // 限制长度，清理多余空白
                        text = text.substring(0, 800).replace(/\s+/g, ' ');
                        console.log('  提取到主要描述');
                        return text;
                    }
                }
            }
            
            // 如果没找到，使用标题
            const title = this.extractTitle();
            return `${title}. A great choice for your wardrobe.`;
            
        } catch (error) {
            console.error('提取主要描述失败:', error);
            return '';
        }
    }
    
    // 提取供应商/店铺名称
    extractVendor() {
        try {
            console.log('开始提取供应商信息...');
            
            for (const selector of this.selectors.store) {
                const element = document.querySelector(selector);
                if (element && element.textContent.trim()) {
                    const vendor = element.textContent.trim();
                    console.log('✅ 提取到供应商:', vendor);
                    return vendor;
                }
            }
            
            console.log('未找到供应商信息,使用默认值');
            return 'AliExpress Seller';
            
        } catch (error) {
            console.error('供应商提取失败:', error);
            return 'AliExpress Seller';
        }
    }
    
    // 提取商品分类
    extractCategory() {
        try {
            console.log('🔍 开始提取商品分类...');
            console.log('📍 当前URL:', window.location.href);
            console.log('📄 页面标题:', document.title);
            
            // 调试：查找所有可能包含分类信息的元素
            console.log('\n=== 调试：查找面包屑元素 ===');
            const possibleSelectors = [
                'nav a',
                '[class*="breadcrumb"]',
                '[class*="Breadcrumb"]',
                '[class*="category"]',
                '[class*="Category"]',
                '[data-spm]',
                'a[href*="category"]'
            ];
            
            possibleSelectors.forEach(sel => {
                const elems = document.querySelectorAll(sel);
                if (elems.length > 0 && elems.length < 50) {
                    console.log(`${sel}: 找到${elems.length}个`);
                    for (let i = 0; i < Math.min(3, elems.length); i++) {
                        console.log(`  [${i}]:`, elems[i].textContent.substring(0, 50));
                    }
                }
            });
            
            // 策略1: 从商品标题中提取分类关键词
            const productTitle = this.extractTitle();
            if (productTitle) {
                console.log('📝 商品标题:', productTitle);
                
                // 从标题中提取可能的分类词
                const categoryKeywords = [
                    'Women', 'Men', 'Kids', 'Baby', 'Home', 'Electronics', 
                    'Sports', 'Beauty', 'Toys', 'Automotive', 'Garden',
                    'Clothing', 'Dress', 'Shirt', 'Pants', 'Shoes', 'Bag',
                    'Watch', 'Jewelry', 'Phone', 'Computer', 'Camera'
                ];
                
                for (const keyword of categoryKeywords) {
                    if (productTitle.toLowerCase().includes(keyword.toLowerCase())) {
                        console.log(`✅ 从标题提取到分类关键词: ${keyword}`);
                        return keyword;
                    }
                }
            }
            
            // 策略2: 从页面title标签提取
            const pageTitle = document.title;
            if (pageTitle) {
                // 尝试从标题分割
                const parts = pageTitle.split(/[-–—|]/);
                for (let i = parts.length - 1; i >= 0; i--) {
                    const part = parts[i].trim();
                    if (part && 
                        part !== 'AliExpress' && 
                        part !== 'Online Shopping' &&
                        !part.includes('$') &&
                        part.length > 2 && 
                        part.length < 50) {
                        console.log(`✅ 从页面标题提取到分类: ${part}`);
                        return part;
                    }
                }
            }
            
            // 策略3: 从搜索框或导航栏提取
            const searchBox = document.querySelector('input[type="search"], input[placeholder*="search"]');
            if (searchBox && searchBox.value) {
                console.log(`✅ 从搜索框提取到分类: ${searchBox.value}`);
                return searchBox.value;
            }
            
            console.log('⚠️ 未能提取到商品分类，返回默认值');
            return 'General';
            
        } catch (error) {
            console.error('分类提取失败:', error);
            return '';
        }
    }
    
    // 提取商品标签
    extractTags() {
        try {
            console.log('🏷️ 开始提取商品标签...');
            
            const tags = [];
            
            // 策略1: 从商品标题中提取关键词
            const productTitle = this.extractTitle();
            if (productTitle) {
                console.log('📝 从商品标题提取:', productTitle);
                
                // 定义常见的商品相关关键词
                const keywords = [
                    // 服装类
                    'Women', 'Men', 'Kids', 'Baby', 'Dress', 'Shirt', 'Pants', 'Skirt',
                    'Jacket', 'Coat', 'Hoodie', 'Sweater', 'T-Shirt', 'Jeans', 'Shorts',
                    // 风格类
                    'Casual', 'Fashion', 'Vintage', 'Streetwear', 'Y2K', 'Gothic', 'Punk',
                    'Korean', 'Japanese', 'Bohemian', 'Elegant', 'Sexy',
                    // 材质类
                    'Cotton', 'Denim', 'Leather', 'Silk', 'Polyester', 'Wool',
                    // 季节类
                    'Summer', 'Winter', 'Spring', 'Autumn', 'Fall',
                    // 其他类
                    'Long Sleeve', 'Short Sleeve', 'Sleeveless', 'Plus Size', 'Slim',
                    'Oversized', 'Crop', 'High Waist', 'Print', 'Solid', 'Stripe'
                ];
                
                // 从标题中匹配关键词
                keywords.forEach(keyword => {
                    const regex = new RegExp(`\\b${keyword}\\b`, 'i');
                    if (regex.test(productTitle)) {
                        if (!tags.includes(keyword)) {
                            tags.push(keyword);
                            console.log(`  ✓ 匹配到关键词: ${keyword}`);
                        }
                    }
                });
                
                // 如果关键词太少，分割标题提取更多词
                if (tags.length < 3) {
                    const words = productTitle.split(/\s+/);
                    words.forEach(word => {
                        // 清理标点符号
                        const cleaned = word.replace(/[^a-zA-Z0-9]/g, '');
                        if (cleaned.length > 3 && 
                            cleaned.length < 20 && 
                            !/^\d+$/.test(cleaned) &&
                            !tags.includes(cleaned)) {
                            tags.push(cleaned);
                        }
                    });
                }
            }
            
            // 策略2: 从页面title提取补充标签
            const pageTitle = document.title;
            if (pageTitle && tags.length < 5) {
                console.log('📄 从页面标题补充:', pageTitle);
                
                const parts = pageTitle.split(/[-–—|,]/);
                parts.forEach(part => {
                    const cleaned = part.trim();
                    if (cleaned && 
                        cleaned !== 'AliExpress' && 
                        cleaned !== 'Online Shopping' &&
                        cleaned.length > 2 && 
                        cleaned.length < 30 &&
                        !cleaned.includes('$') &&
                        !tags.includes(cleaned)) {
                        tags.push(cleaned);
                    }
                });
            }
            
            // 策略3: 从店铺名称提取品牌信息
            const vendor = this.extractVendor();
            if (vendor && vendor !== 'AliExpress Seller' && tags.length < 8) {
                const brandName = vendor.replace(/Store|Shop|Official/gi, '').trim();
                if (brandName.length > 2 && !tags.includes(brandName)) {
                    tags.push(brandName);
                    console.log(`  ✓ 添加店铺品牌: ${brandName}`);
                }
            }
            
            // 策略4: 从分类信息提取
            const category = this.extractCategory();
            if (category && !tags.includes(category)) {
                tags.push(category);
                console.log(`  ✓ 添加分类: ${category}`);
            }
            
            // 去重并清理
            const uniqueTags = [...new Set(tags)];
            const cleanedTags = uniqueTags
                .filter(tag => 
                    tag && 
                    tag.length > 1 && 
                    tag.length < 50 && 
                    !/^\d+$/.test(tag) &&
                    !tag.includes('http') &&
                    !tag.includes('www.')
                )
                .slice(0, 20); // 限制最多20个标签
            
            const tagsString = cleanedTags.join(',');
            console.log(`✅ 最终提取到 ${cleanedTags.length} 个标签: ${tagsString}`);
            
            return tagsString;
            
        } catch (error) {
            console.error('标签提取失败:', error);
            return '';
        }
    }
    
    // 检测商品热度状态
    extractHotStatus() {
        try {
            // AliExpress通常显示"X pieces sold"
            const bodyText = document.body.textContent;
            const soldMatch = bodyText.match(/(\d+(?:,\d+)*)\s*(?:pieces?\s+)?sold/i);
            
            if (soldMatch) {
                const soldCount = parseInt(soldMatch[1].replace(/,/g, ''));
                // 销量超过1000认为是热门商品
                if (soldCount > 1000) {
                    console.log('✅ 检测到热门商品,销量:', soldCount);
                    return 'hot';
                }
            }
            
            return 'nohot';
            
        } catch (error) {
            console.error('热度状态检测失败:', error);
            return 'nohot';
        }
    }
    
    // 生成handle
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
    
    // 获取用户ID
    async getUserId() {
        try {
            const result = await chrome.storage.sync.get(['userId']);
            if (result.userId && typeof result.userId === 'number' && result.userId > 0) {
                return result.userId;
            }
            return 1;
        } catch (error) {
            console.error('获取用户ID失败:', error);
            return 1;
        }
    }
    
    // 从background获取平台ID
    async getPlatformId() {
        try {
            const response = await chrome.runtime.sendMessage({ 
                action: 'getPlatformId',
                platformName: 'AliExpress'
            });
            
            if (response && response.success && response.platformId) {
                console.log('✅ 获取到AliExpress平台ID:', response.platformId);
                return response.platformId;
            }
            
            console.warn('⚠️ 获取平台ID失败，使用默认值7');
            return 7;
        } catch (error) {
            console.error('❌ 获取平台ID异常:', error);
            return 7;
        }
    }
    
    // 获取商品信息用于显示
    async getProductInfo() {
        try {
            const title = this.extractTitle();
            const price = this.extractPrice();
            const category = this.extractCategory();
            const tags = this.extractTags();
            
            // 提取颜色和尺寸数量
            const colors = await this.extractColors();
            const sizes = await this.extractSizes();
            const images = await this.extractImages();
            
            return {
                title: title,
                price: price ? `$${price}` : '未检测到',
                category: category || '未检测到',
                tags: tags || '未检测到',
                imageCount: images.length,
                colorCount: colors.length,
                sizeCount: sizes.length
            };
        } catch (error) {
            console.error('获取商品信息失败:', error);
            return {
                title: '未检测到',
                price: '未检测到',
                category: '未检测到',
                tags: '未检测到',
                imageCount: 0,
                colorCount: 0,
                sizeCount: 0
            };
        }
    }
    
    // 获取JSON格式的商品数据
    async getProductDataForJson() {
        try {
            const productData = await this.scrapeData();
            const userSettings = await this.getUserSettings();
            const userId = await this.getUserIdByToken(userSettings.userToken);
            
            const jsonData = {
                title: productData.title || '',
                handle: productData.handle || 'default-handle',
                body_html: productData.body_html || '',
                vendor: productData.vendor || 'Unknown',
                domain: productData.domain || 'aliexpress.com',
                platform: productData.platform || 1,
                cid: parseInt(userSettings.categoryId) || 0,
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
                    scraper_name: 'AliExpress_scraper',
                    extraction_date: new Date().toISOString(),
                    category_name: userSettings.categoryName || '未选择'
                }
            };
            
            return jsonData;
        } catch (error) {
            console.error('获取JSON数据失败:', error);
            throw error;
        }
    }
    
    // 保存到数据库
    async saveToDatabase(data) {
        try {
            console.log('开始保存数据到远程数据库...');
            
            const userSettings = await this.getUserSettings();
            
            if (!userSettings.userToken) {
                throw new Error('Token未设置,请在扩展选项中设置用户Token');
            }
            
            if (!userSettings.categoryId) {
                throw new Error('商品类型未选择,请在下拉框中选择商品类型');
            }
            
            const userId = await this.getUserIdByToken(userSettings.userToken);
            
            console.log('📊 原始数据 - price:', data.price, 'original_price:', data.original_price);
            
            const dbData = {
                title: data.title || '',
                handle: data.handle || 'default-handle',
                body_html: data.body_html || '',
                vendor: data.vendor || 'Unknown',
                domain: data.domain || 'aliexpress.com',
                platform: data.platform || 1,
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
    
    // 格式化图片数据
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
    
    // 格式化选项数据（直接使用原始属性，不从variants反推）
    formatOptions(variants) {
        console.log('\n🔧 ========== formatOptions 开始 ==========');
        console.log('检查 this._variantProperties:', this._variantProperties);
        
        const options = [];
        
        if (!this._variantProperties || this._variantProperties.length === 0) {
            console.log('⚠️ 没有variantProperties，返回空数组');
            return [];
        }
        
        console.log(`✅ 有${this._variantProperties.length}个属性`);
        
        const optionNames = ['COLOR', 'SIZE', 'STYLE'];
        
        // 严格按照原始属性数组生成options
        for (let i = 0; i < this._variantProperties.length && i < 3; i++) {
            const values = this._variantProperties[i];
            
            console.log(`处理属性${i+1}:`, values);
            
            if (Array.isArray(values) && values.length > 0) {
                options.push({
                    name: optionNames[i],
                    position: i + 1,
                    values: values.slice()
                });
                console.log(`✓ 创建option: ${optionNames[i]}, ${values.length}个值`);
            }
        }
        
        console.log(`最终格式化${options.length}个options:`, JSON.stringify(options));
        
        return options;
    }
    
    // 格式化变体数据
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
            
            return {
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
        });
    }
    
    // 格式化标签为数组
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
    
    // 格式化分类为数组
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
    
    // 显示通知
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
}

// 初始化抓取器
console.log('⚙️ 正在初始化 AliExpressProductScraper...');
const scraper = new AliExpressProductScraper();
console.log('✅ AliExpressProductScraper 初始化完成!', scraper);

