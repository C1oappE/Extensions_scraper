console.log('🚀 Temu_scraper content.js 已加载!');
console.log('📍 当前URL:', window.location.href);

class TemuProductScraper {
    constructor() {
        console.log('🎯 TemuProductScraper 类已初始化');
        this.selectors = {
            title: [
                'h1[data-testid="pdp-product-name"]',
                'h1._2rE-7Lg6',
                'h1[class*="product-title"]',
                '.product-title h1',
                'h1'
            ],
            price: [
                'div._1vkz0rqG span',
                'div._1xoMD3-o span._14At0Pe5',
                '.price-current',
                '[data-testid="price-current"]',
                'span[class*="price"]'
            ],
            images: [
                'img[data-cui-image="1"]',
                'img[src*="kwcdn.com"]',
                '.main-image img',
                '.product-image img'
            ],
            thumbnails: [
                '.thumbnail img',
                '[data-testid="thumbnail"] img',
                '.image-list img'
            ]
        };
        
        // 初始化API缓存
        this.categoryCache = null;
        this.platformCache = null;
        
        // 请求节流控制
        this.lastRequestTime = 0;
        this.minRequestInterval = 2000; // 最小请求间隔2秒
        
        this.init();
    }
    
    init() {
        console.log('🚀 Temu商品爬虫已启动');
        
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            console.log('📨 收到消息:', request);
            
            if (request.action === 'scrapeProduct' || request.action === 'extractAndSaveProductData') {
                console.log('🚀 开始提取并保存商品数据...');
                
                // 使用立即执行的异步函数确保错误处理
                (async () => {
                    try {
                        console.log('🔄 开始数据提取流程...');
                        
                        // 获取用户选择的category_name和cid（从popup传递过来）
                        const userSelectedCategoryName = request.categoryName;
                        const userCid = request.cid; // 直接从popup传递过来的cid
                        const username = request.username;
                        
                        console.log('📝 用户选择的分类:', userSelectedCategoryName);
                        console.log('📝 用户选择的cid:', userCid);
                        console.log('👤 用户名:', username);
                        
                        // 提取商品数据，传入用户选择的category_name和cid
                        const data = await this.scrapeData(userSelectedCategoryName, userCid);
                        console.log('✅ 数据提取完成:', data);
                        
                        // 如果有用户名，添加到数据中
                        if (username) {
                            data.username = username;
                        }
                        
                        console.log('💾 开始保存到数据库...');
                        await this.saveToDatabase(data);
                        console.log('✅ 数据保存完成');
                        
                        sendResponse({ success: true, data: data });
                    } catch (error) {
                        console.error('❌ 完整流程失败:', error);
                        console.error('❌ 错误堆栈:', error.stack);
                        sendResponse({ success: false, error: error.message });
                    }
                })();
                
                return true; // 保持消息通道开放
            } else if (request.action === 'getProductInfo') {
                console.log('🔍 获取基本商品信息...');
                (async () => {
                    try {
                        // 快速获取基本信息用于popup显示
                        const priceData = this.extractPrice();
                        const colors = this.extractColors();
                        const sizes = this.extractSizes();
                        const images = await this.extractImages();
                        
                        const quickInfo = {
                            title: this.extractTitle(),
                            price: priceData.price || priceData,
                            url: window.location.href,
                            imageCount: images.length,
                            colorCount: colors.length,
                            sizeCount: sizes.length
                        };
                        console.log('✅ 基本信息获取完成:', quickInfo);
                        sendResponse({ success: true, data: quickInfo });
                    } catch (error) {
                        console.error('❌ 基本信息获取失败:', error);
                        sendResponse({ success: false, error: error.message });
                    }
                })();
                return true;
            } else if (request.action === 'getProductDataForJson') {
                console.log('📋 获取完整商品数据用于JSON显示...');
                
                (async () => {
                    try {
                        console.log('🔄 开始获取完整数据...');
                        
                        // 调用专门的方法获取JSON数据
                        const data = await this.getProductDataForJson();
                        console.log('✅ 完整数据获取完成:', data);
                        sendResponse({ success: true, data: data });
                    } catch (error) {
                        console.error('❌ 完整数据获取失败:', error);
                        console.error('❌ 错误堆栈:', error.stack);
                        sendResponse({ success: false, error: error.message });
                    }
                })();
                
                return true;
            } else if (request.action === 'testApiCalls') {
                console.log('🧪 测试API调用...');
                
                (async () => {
                    try {
                        await this.testApiCalls();
                        sendResponse({ success: true, message: 'API测试完成，请查看控制台日志' });
                    } catch (error) {
                        console.error('❌ API测试失败:', error);
                        sendResponse({ success: false, error: error.message });
                    }
                })();
                
                return true;
            } else if (request.action === 'updateCategorySelection') {
                console.log('📝 更新分类选择...');
                const { categoryName } = request;
                
                if (!categoryName) {
                    console.error('❌ 分类名称为空');
                    sendResponse({ success: false, error: '分类名称不能为空' });
                    return true;
                }
                
                // 直接计算新的cid
                (async () => {
                    try {
                        const cid = await this.updateCidByCategoryName(categoryName);
                        const result = {
                            category_name: categoryName,
                            cid: cid
                        };
                        console.log('✅ 分类选择更新完成:', result);
                        sendResponse({ success: true, data: result });
                    } catch (error) {
                        console.error('❌ 分类选择更新失败:', error);
                        sendResponse({ success: false, error: error.message });
                    }
                })();
                
                return true;
            } else if (request.action === 'quickTest') {
                console.log('🧪 快速测试基本功能...');
                try {
                    const envCheck = this.checkBasicEnvironment();
                    const title = this.extractTitle();
                    const priceData = this.extractPrice();
                    
                    const testResult = {
                        environment: envCheck,
                        title: title,
                        price: priceData,
                        timestamp: new Date().toISOString()
                    };
                    
                    console.log('✅ 快速测试完成:', testResult);
                    sendResponse({ success: true, data: testResult });
                } catch (error) {
                    console.error('❌ 快速测试失败:', error);
                    console.error('❌ 错误堆栈:', error.stack);
                    sendResponse({ success: false, error: error.message });
                }
                return true;
            }
        });
    }

    // 请求节流控制 - 防止IP封锁
    async waitForNextRequest() {
        const now = Date.now();
        const timeSinceLastRequest = now - this.lastRequestTime;
        
        if (timeSinceLastRequest < this.minRequestInterval) {
            const waitTime = this.minRequestInterval - timeSinceLastRequest;
            console.log(`⏳ 请求节流：等待 ${waitTime}ms 以避免IP封锁...`);
            await new Promise(resolve => setTimeout(resolve, waitTime));
        }
        
        this.lastRequestTime = Date.now();
    }

    // 基本环境检测
    checkBasicEnvironment() {
        console.log('🔍 检查基本环境...');
        console.log('  - 当前URL:', window.location.href);
        console.log('  - 页面标题:', document.title);
        console.log('  - DOM是否就绪:', document.readyState);
        console.log('  - 页面内容长度:', document.body?.textContent?.length || 0);
        
        // 检查是否是Temu商品页面
        const isTemu = window.location.hostname.includes('temu.com');
        const hasProductContent = document.querySelector('[data-testid], .product, #goods_price, .price') !== null;
        
        console.log('  - 是否Temu域名:', isTemu);
        console.log('  - 是否有商品内容:', hasProductContent);
        
        return { isTemu, hasProductContent };
    }

    // 检测是否遇到安全验证页面
    detectSecurityVerification() {
        // 更精确的安全验证检测
        const pageText = document.body.textContent || '';
        const pageTitle = document.title || '';
        
        // 检查页面标题是否包含安全验证相关内容
        const titleHasSecurityVerification = pageTitle.toLowerCase().includes('security verification') ||
                                           pageTitle.toLowerCase().includes('安全验证');
        
        // 检查是否有验证码相关的特定元素
        const hasCaptchaElements = document.querySelector('.captcha, #captcha, [class*="captcha"], [id*="captcha"]') !== null;
        
        // 检查是否有"Please click on the uppercase letter"这样的具体验证指令
        const hasSpecificVerificationText = pageText.includes('Please click on the uppercase letter') ||
                                          pageText.includes('click on the uppercase letter') ||
                                          pageText.includes('Security Verification') && pageText.includes('uppercase');
        
        // 检查页面是否主要内容都是验证相关（页面内容很少且主要是验证）
        const isMainlyVerification = pageText.length < 1000 && 
                                   (pageText.toLowerCase().includes('security verification') || 
                                    pageText.toLowerCase().includes('安全验证'));
        
        const hasSecurityVerification = titleHasSecurityVerification || 
                                      hasCaptchaElements || 
                                      hasSpecificVerificationText || 
                                      isMainlyVerification;
        
        if (hasSecurityVerification) {
            console.warn('⚠️ 检测到安全验证页面，可能遇到IP封锁');
            console.warn('  - 标题包含验证:', titleHasSecurityVerification);
            console.warn('  - 有验证码元素:', hasCaptchaElements);
            console.warn('  - 有具体验证文本:', hasSpecificVerificationText);
            console.warn('  - 主要是验证内容:', isMainlyVerification);
            return true;
        }
        
        return false;
    }

    // 测试API调用和ID获取
    async testApiCalls() {
        console.log('🧪 开始测试API调用...');
        
        // 测试分类API
        console.log('📡 测试分类API...');
        const categories = await this.fetchCategories();
        console.log('分类API测试结果:', categories);
        
        // 测试平台API
        console.log('📡 测试平台API...');
        const platforms = await this.fetchPlatforms();
        console.log('平台API测试结果:', platforms);
        
        // 测试分类ID获取
        console.log('🔍 测试分类ID获取...');
        const testCategories = ['女装', '男装', '童装', '鞋类', '箱包'];
        for (const categoryName of testCategories) {
            const categoryId = await this.getCategoryId(categoryName);
            console.log(`分类 "${categoryName}" -> ID: ${categoryId}`);
        }
        
        // 测试平台ID获取
        console.log('🔍 测试平台ID获取...');
        const platformId = await this.getPlatformId('Temu');
        console.log(`平台 "Temu" -> ID: ${platformId}`);
        
        console.log('✅ API测试完成');
        
        // 测试分类选择功能
        console.log('🧪 测试分类选择功能...');
        const testCid1 = await this.updateCidByCategoryName('女装');
        const testCid2 = await this.updateCidByCategoryName('男装');
        const testCid3 = await this.updateCidByCategoryName('不存在的分类');
        
        console.log('分类选择测试结果:');
        console.log(`  女装 -> cid: ${testCid1}`);
        console.log(`  男装 -> cid: ${testCid2}`);
        console.log(`  不存在的分类 -> cid: ${testCid3}`);
        
        // 测试完整的数据提取（包含默认分类选择）
        console.log('🧪 测试完整数据提取...');
        try {
            const fullData = await this.scrapeData();
            console.log('完整数据提取结果:');
            console.log(`  category: ${fullData.category}`);
            console.log(`  category_name: ${fullData.category_name}`);
            console.log(`  cid: ${fullData.cid}`);
            console.log(`  available_categories: ${fullData.available_categories.length} 个`);
        } catch (error) {
            console.error('完整数据提取失败:', error);
        }
    }

    // 根据用户选择的分类名称更新cid
    async updateCidByCategoryName(categoryName) {
        console.log(`🔄 根据用户选择的分类更新cid: "${categoryName}"`);
        
        if (!categoryName) {
            console.log('❌ 分类名称为空，无法更新cid');
            return null;
        }
        
        const categoryId = await this.getCategoryId(categoryName);
        console.log(`✅ 分类 "${categoryName}" 对应的cid: ${categoryId}`);
        
        return categoryId;
    }

    // 处理用户选择分类的消息
    async handleCategorySelection(categoryName, productData) {
        console.log(`📝 用户选择了分类: "${categoryName}"`);
        
        // 更新category_name字段
        productData.category_name = categoryName;
        
        // 根据选择的分类名称获取cid
        const cid = await this.updateCidByCategoryName(categoryName);
        productData.cid = cid;
        
        console.log(`✅ 更新后的数据:`, {
            category_name: productData.category_name,
            cid: productData.cid
        });
        
        return productData;
    }

    // 获取分类数据
    async fetchCategories() {
        if (this.categoryCache) {
            console.log('📋 使用缓存的分类数据:', this.categoryCache.length, '个分类');
            return this.categoryCache;
        }
        
        try {
            console.log('📡 获取分类数据...');
            
            // 添加超时控制
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 10000); // 10秒超时
            
            const response = await fetch('https://data.softwared.top/prod/api/v1/category', {
                signal: controller.signal
            });
            clearTimeout(timeoutId);
            
            console.log('📡 分类API响应状态:', response.status);
            
            if (!response.ok) {
                throw new Error(`HTTP错误: ${response.status}`);
            }
            
            const result = await response.json();
            console.log('📡 分类API原始响应:', result);
            
            if (result.code === 200 && result.data) {
                this.categoryCache = result.data;
                console.log('✅ 分类数据获取成功:', this.categoryCache.length, '个分类');
                console.log('📋 分类列表:', this.categoryCache.map(cat => `${cat.category_name}(ID:${cat.id})`));
                return this.categoryCache;
            } else {
                throw new Error(`分类API返回错误: ${result.message || '未知错误'}`);
            }
        } catch (error) {
            console.error('❌ 获取分类数据失败:', error);
            console.log('🔄 返回空数组作为默认值');
            return [];
        }
    }

    // 获取平台数据
    async fetchPlatforms() {
        if (this.platformCache) {
            console.log('📋 使用缓存的平台数据:', this.platformCache.length, '个平台');
            return this.platformCache;
        }
        
        try {
            console.log('📡 获取平台数据...');
            
            // 添加超时控制
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 10000); // 10秒超时
            
            const response = await fetch('https://data.softwared.top/prod/api/v1/platform', {
                signal: controller.signal
            });
            clearTimeout(timeoutId);
            
            console.log('📡 平台API响应状态:', response.status);
            
            if (!response.ok) {
                throw new Error(`HTTP错误: ${response.status}`);
            }
            
            const result = await response.json();
            console.log('📡 平台API原始响应:', result);
            
            if (result.code === 200 && result.data) {
                this.platformCache = result.data.filter(platform => platform.status === 1);
                console.log('✅ 平台数据获取成功:', this.platformCache.length, '个平台');
                console.log('📋 平台列表:', this.platformCache.map(plat => `${plat.platform_name}(ID:${plat.id})`));
                return this.platformCache;
            } else {
                throw new Error(`平台API返回错误: ${result.message || '未知错误'}`);
            }
        } catch (error) {
            console.error('❌ 获取平台数据失败:', error);
            console.log('🔄 返回空数组作为默认值');
            return [];
        }
    }

    // 根据分类名称获取分类ID
    async getCategoryId(categoryName) {
        console.log(`🔍 开始查找分类ID，输入分类名: "${categoryName}"`);
        
        if (!categoryName) {
            console.log('❌ 分类名为空，返回null');
            return null;
        }
        
        const categories = await this.fetchCategories();
        console.log(`📋 获取到 ${categories.length} 个分类数据`);
        
        if (categories.length === 0) {
            console.log('❌ 分类数据为空，返回null');
            return null;
        }
        
        // 精确匹配
        console.log(`🔍 尝试精确匹配分类名: "${categoryName}"`);
        let category = categories.find(cat => {
            const match = cat.status === 1 && cat.category_name === categoryName;
            console.log(`  检查分类: ${cat.category_name}(ID:${cat.id}, status:${cat.status}) -> 匹配: ${match}`);
            return match;
        });
        
        if (category) {
            console.log(`✅ 找到精确分类匹配: ${categoryName} -> ID: ${category.id}`);
            return category.id;
        }
        
        // 如果精确匹配失败，尝试默认分类
        console.log(`❌ 精确匹配失败，尝试使用默认分类`);
        const defaultCategory = categories.find(cat => cat.status === 1);
        if (defaultCategory) {
            console.log(`✅ 使用默认分类: ${defaultCategory.category_name} -> ID: ${defaultCategory.id}`);
            return defaultCategory.id;
        }
        
        console.log(`❌ 未找到任何可用分类，返回null`);
        return null;
    }

    // 根据平台名称获取平台ID
    async getPlatformId(platformName = 'Temu') {
        console.log(`🔍 开始查找平台ID，输入平台名: "${platformName}"`);
        
        const platforms = await this.fetchPlatforms();
        console.log(`📋 获取到 ${platforms.length} 个平台数据`);
        
        if (platforms.length === 0) {
            console.log('❌ 平台数据为空，返回默认值5');
            return 5; // 默认返回Temu的ID
        }
        
        // 精确匹配
        console.log(`🔍 尝试精确匹配平台名: "${platformName}"`);
        const platform = platforms.find(plat => {
            const match = plat.platform_name === platformName;
            console.log(`  检查平台: ${plat.platform_name}(ID:${plat.id}) -> 匹配: ${match}`);
            return match;
        });
        
        if (platform) {
            console.log(`✅ 找到平台匹配: ${platformName} -> ID: ${platform.id}`);
            return platform.id;
        } else {
            console.log(`❌ 未找到平台匹配: ${platformName}，返回默认值5`);
            return 5; // 默认返回Temu的ID
        }
    }
    
    async scrapeData(userSelectedCategoryName = null, userCid = null) {
        console.log('🔍 开始提取商品数据...');
        
        // 基本环境检测
        const envCheck = this.checkBasicEnvironment();
        if (!envCheck.isTemu) {
            throw new Error('当前页面不是Temu网站');
        }
        if (!envCheck.hasProductContent) {
            console.warn('⚠️ 未检测到明显的商品内容，但继续尝试提取...');
        }
        
        // 检测是否遇到安全验证页面
        if (this.detectSecurityVerification()) {
            throw new Error('检测到安全验证页面，请手动完成验证后重试，或等待一段时间后再次尝试');
        }
        
        // 请求节流控制
        await this.waitForNextRequest();
        
        try {
            const title = this.extractTitle();
            console.log('📝 标题提取完成:', title);
            
            const priceData = this.extractPrice();
            console.log('💰 价格提取完成:', priceData);
            
            const images = await this.extractImages();
            console.log('🖼️ 图片提取完成:', images.length, '张');
            
            const description = await this.extractDescription();
            console.log('📄 描述提取完成:', description ? '成功' : '失败');
            
            const colors = this.extractColors();
            console.log('🎨 颜色提取完成:', colors);
            
            const sizes = this.extractSizes();
            console.log('📏 尺寸提取完成:', sizes);
            
            const tags = this.extractTags();
            console.log('🏷️ 标签提取完成:', tags);
            
            // 提取面包屑信息
            const breadcrumbData = this.extractBreadcrumbData();
            console.log('🍞 面包屑数据提取完成:', breadcrumbData);
            
            const vendor = this.extractVendor();
            console.log('🏪 商家提取完成:', vendor);
            
            // 获取平台ID
            console.log('🔍 开始获取平台ID...');
            const platformId = await this.getPlatformId('Temu');
            
            // 获取所有可用分类供用户选择
            console.log('🔍 开始获取分类数据...');
            const availableCategories = await this.fetchCategories();
            console.log('📋 分类数据获取结果:', availableCategories);
            console.log('📋 可用分类数量:', availableCategories.length);
            
            if (availableCategories.length > 0) {
                console.log('📋 分类列表:', availableCategories.map(cat => `${cat.category_name}(ID:${cat.id}, status:${cat.status})`));
            } else {
                console.log('❌ 未获取到任何分类数据');
            }
            
            // 确定最终使用的category_name和cid
            let finalCategoryName = null;
            let finalCid = null;
            
            // 【优先级1】如果用户在popup中选择了分类，优先使用用户选择
            if (userSelectedCategoryName && userCid) {
                finalCategoryName = userSelectedCategoryName;
                finalCid = userCid;
                console.log(`✅ 使用用户选择的分类: ${finalCategoryName} -> cid: ${finalCid}`);
            } 
            // 【优先级2】如果用户没有选择，尝试从面包屑分类匹配
            else if (breadcrumbData.category) {
                console.log(`🔍 尝试从面包屑分类匹配: "${breadcrumbData.category}"`);
                finalCid = await this.getCategoryId(breadcrumbData.category);
                if (finalCid) {
                    finalCategoryName = breadcrumbData.category;
                    console.log(`✅ 面包屑分类匹配成功: ${finalCategoryName} -> cid: ${finalCid}`);
                } else {
                    console.log(`❌ 面包屑分类匹配失败: "${breadcrumbData.category}"`);
                }
            }
            
            // 【优先级3】如果面包屑匹配失败，使用第一个可用分类作为默认值
            if (!finalCategoryName && availableCategories.length > 0) {
                console.log('🔍 尝试使用第一个可用分类...');
                const firstCategory = availableCategories.find(cat => cat.status === 1);
                if (firstCategory) {
                    finalCategoryName = firstCategory.category_name;
                    finalCid = firstCategory.id;
                    console.log(`✅ 使用默认分类: ${finalCategoryName} -> cid: ${finalCid}`);
                } else {
                    console.log('❌ 未找到状态为1的分类');
                }
            }
            
            // 【优先级4】如果以上都失败，使用第一个可用分类或null
            if (!finalCategoryName) {
                console.log('⚠️ 未找到合适的分类，将使用null');
                finalCategoryName = null;
                finalCid = null;
            }
            
            console.log(`📋 面包屑提取的分类: category_name="${finalCategoryName}", cid=${finalCid}`);
            
            // 获取用户设置
            const userSettings = await this.getUserSettings();
            console.log('📋 用户设置:', userSettings);
            
            // 通过Token获取用户ID
            let userId = 1; // 默认值
            if (userSettings.userToken) {
                try {
                    userId = await this.getUserIdByToken(userSettings.userToken);
                    console.log('✅ 通过Token获取到用户ID:', userId);
                } catch (error) {
                    console.error('❌ 获取用户ID失败:', error);
                    console.warn('⚠️ 将使用默认user_id: 1');
                }
            } else {
                console.warn('⚠️ 未设置userToken，使用默认user_id: 1');
            }
            
            // 从用户设置获取cid（与其他平台保持一致）
            if (userSettings.categoryId) {
                finalCid = parseInt(userSettings.categoryId);
                // 查找对应的分类名称
                const selectedCategory = availableCategories.find(cat => cat.id === finalCid);
                if (selectedCategory) {
                    finalCategoryName = selectedCategory.category_name;
                }
                console.log(`✅ 使用用户设置的分类: ${finalCategoryName} -> cid: ${finalCid}`);
            } else if (userCid) {
                // 如果用户设置中没有，但popup传入了cid，使用传入的
                finalCid = userCid;
                finalCategoryName = userSelectedCategoryName;
                console.log(`✅ 使用popup传入的分类: ${finalCategoryName} -> cid: ${finalCid}`);
            }
            
            console.log(`📋 最终确定的分类: category_name="${finalCategoryName}", cid=${finalCid}, user_id=${userId}`);
            
            const productData = {
                title: title,
                body_html: description, // HTML格式的商品描述（从Product details提取）
                vendor: vendor,
                user_id: userId, // 通过Token获取的用户ID
                task_id: 0, // 任务ID默认为0
                category: breadcrumbData.tags, // 改为数组格式（所有分类层级）
                category_name: finalCategoryName, // 最终使用的分类名称（优先用户选择）
                cid: finalCid, // 对应的分类ID（从用户设置获取）
                available_categories: availableCategories.filter(cat => cat.status === 1).map(cat => ({
                    id: cat.id,
                    name: cat.category_name,
                    description: cat.description
                })), // 🆕 提供给前端下拉框的分类选项
                tags: breadcrumbData.tags, // 🆕 改为数组格式（不使用JSON.stringify）
                type: 4, // 固定为4
                images: images,
                variants: this.generateVariants(colors, sizes, priceData, images),
                options: this.generateOptions(colors, sizes),
                // 添加价格字段到主数据中
                price: priceData.currentPrice || priceData.price || priceData || 0,
                platform: platformId || 5, // 通过API获取的平台ID，默认为5
                domain: "www.temu.com", // 添加域名字段
                handle: this.generateHandle(title), // 添加handle字段
                metafields: {
                    source_url: window.location.href,
                    breadcrumb_path: breadcrumbData.fullPath,
                    original_price: priceData.originalPrice || null,
                    current_price: priceData.currentPrice || priceData.price || priceData,
                    extracted_at: new Date().toISOString()
                }
            };

            console.log('✅ 数据提取完成:', productData);
            
            // 详细检查options字段
            console.log('📋 详细检查options字段:');
            console.log('  - options:', productData.options);
            console.log('  - options类型:', typeof productData.options);
            console.log('  - options是数组:', Array.isArray(productData.options));
            console.log('  - options长度:', productData.options?.length);
            if (productData.options && productData.options.length > 0) {
                productData.options.forEach((opt, index) => {
                    console.log(`  - options[${index}]:`, opt);
                });
            }
            
            return productData;
            
        } catch (error) {
            console.error('❌ 数据提取失败:', error);
            // 返回基本数据结构，避免完全失败
            return {
                title: this.extractTitle() || '未知商品',
                body_html: '<div class="product-details"><p>数据提取失败</p></div>', // HTML格式的商品描述
                vendor: 'Temu',
                category: [], // 🆕 改为空数组
                tags: [], // 🆕 改为空数组（不使用JSON.stringify）
                type: 4,
                images: [],
                variants: [],
                options: [],
                price: 0,
                platform: 5,
                domain: "www.temu.com",
                handle: `temu-product-${Date.now()}`,
                metafields: {
                    source_url: window.location.href,
                    error: error.message,
                    extracted_at: new Date().toISOString()
                }
            };
        }
    }

    // 提取面包屑数据
    extractBreadcrumbData() {
        console.log('🍞 开始提取面包屑数据...');
        console.log('🔍 当前URL:', window.location.href);
        console.log('🔍 页面标题:', document.title);
        
        try {
            const breadcrumbData = {
                category: '未分类',
                tags: [],
                fullPath: ''
            };
            
            // 方法1: 根据截图中的面包屑结构提取
            console.log('🔍 查找面包屑导航...');
            
            // 根据截图，面包屑路径: Home > Men's Underwear & Sleepwear > Men's Novelty Clothing > ...
            const breadcrumbSelectors = [
                'a', // 先尝试所有链接，然后通过智能过滤
                'nav a',
                'ol li a',
                'ul li a',
                'nav ol li a',
                'nav ul li a',
                'nav[aria-label="breadcrumb"] a',
                '.breadcrumb a',
                'div[class*="breadcrumb"] a',
                'a[href*="/category/"]'
            ];
            
            let breadcrumbLinks = [];
            
            // 调试：打印页面中所有的nav元素
            const allNavs = document.querySelectorAll('nav');
            console.log(`📋 页面中共有 ${allNavs.length} 个nav元素`);
            allNavs.forEach((nav, index) => {
                const navText = nav.textContent?.trim().substring(0, 100);
                console.log(`  nav[${index}]: ${navText}`);
            });
            
            // 调试：打印页面中所有的ol元素
            const allOls = document.querySelectorAll('ol');
            console.log(`📋 页面中共有 ${allOls.length} 个ol元素`);
            allOls.forEach((ol, index) => {
                const olText = ol.textContent?.trim().substring(0, 100);
                console.log(`  ol[${index}]: ${olText}`);
            });
            
            for (const selector of breadcrumbSelectors) {
                const links = document.querySelectorAll(selector);
                console.log(`🔍 尝试选择器: "${selector}" - 找到 ${links.length} 个链接`);
                
                if (links.length > 0) {
                    // 打印前几个链接的信息用于调试
                    Array.from(links).slice(0, 5).forEach((link, idx) => {
                        const text = link.textContent?.trim();
                        const href = link.getAttribute('href');
                        console.log(`    [${idx}] text: "${text}", href: "${href}"`);
                    });
                    
                    // 智能过滤面包屑链接
                    const validLinks = Array.from(links).filter((link, index) => {
                        const text = link.textContent?.trim();
                        const href = link.getAttribute('href');
                        
                        // 基本条件
                        if (!text || !href || text.length === 0 || text.length > 100) {
                            return false;
                        }
                        
                        // 排除明显不是面包屑的链接
                        const excludeKeywords = ['login', 'cart', 'account', 'search', 'sign in', 'register', 'wishlist', 'order', 'track'];
                        const textLower = text.toLowerCase();
                        if (excludeKeywords.some(keyword => textLower.includes(keyword))) {
                            return false;
                        }
                        
                        // 面包屑链接的特征：
                        // 1. href指向首页或分类页
                        const isBreadcrumbHref = href === '/' || 
                                               href.includes('/category/') || 
                                               href.includes('/c/') ||
                                               href.toLowerCase().includes('home') ||
                                               href.includes('men') ||
                                               href.includes('women') ||
                                               href.includes('clothing');
                        
                        // 2. 文本是分类名称（通常包含's或特定关键词）
                        const isCategoryName = text.includes("'s") || 
                                             text.toLowerCase().includes('home') ||
                                             text.includes('Men') ||
                                             text.includes('Women') ||
                                             text.includes('Clothing') ||
                                             text.includes('Underwear') ||
                                             text.includes('Sleepwear') ||
                                             text.includes('Novelty') ||
                                             text.includes('Piece');
                        
                        return isBreadcrumbHref || isCategoryName;
                    });
                    
                    console.log(`    ➜ 过滤后有效链接: ${validLinks.length} 个`);
                    
                    if (validLinks.length >= 2) { // 至少需要2个链接才算有效的面包屑
                        breadcrumbLinks = validLinks;
                        console.log(`✅ 找到有效面包屑链接 ${validLinks.length} 个，使用选择器: ${selector}`);
                        break;
                    }
                }
            }
            
            if (breadcrumbLinks.length > 0) {
                // 从链接中提取面包屑文本
                const allBreadcrumbTexts = breadcrumbLinks
                    .map(link => link.textContent?.trim())
                    .filter(text => text && text.length > 0);
                
                console.log('📋 提取到的完整面包屑:', allBreadcrumbTexts);
                console.log('📋 面包屑数量:', allBreadcrumbTexts.length);
                
                // 打印每个面包屑项
                allBreadcrumbTexts.forEach((text, idx) => {
                    console.log(`  [${idx}] "${text}"`);
                });
                
                // 新规则：
                // 1. tags: 去掉Home和最后一个商品标题，保留中间的分类
                // 2. category: 商品标题之前的最后一个分类
                
                // 找到Home的位置
                let startIndex = 0;
                const homeIndex = allBreadcrumbTexts.findIndex(text => 
                    text.toLowerCase() === 'home' || text === '首页'
                );
                
                if (homeIndex !== -1) {
                    startIndex = homeIndex + 1; // 跳过Home
                    console.log(`✅ 找到Home在索引 ${homeIndex}，从索引 ${startIndex} 开始提取`);
                } else {
                    console.log('⚠️ 未找到Home，从索引 0 开始提取');
                }
                
                // 提取中间部分（去掉Home和最后的商品标题）
                const middleParts = allBreadcrumbTexts.slice(startIndex);
                console.log('📋 去掉Home后的部分:', middleParts);
                console.log('📋 去掉Home后的数量:', middleParts.length);
                
                if (middleParts.length > 0) {
                    // tags: 去掉最后一个（商品标题），保留中间的分类路径
                    if (middleParts.length > 1) {
                        breadcrumbData.tags = middleParts.slice(0, -1); // 去掉最后一个
                        breadcrumbData.category = middleParts[0]; // 🆕 改为Home后的第一个分类
                        console.log('✅ tags（去掉Home和商品标题）:', breadcrumbData.tags);
                        console.log('✅ tags数量:', breadcrumbData.tags.length);
                        console.log('✅ category（Home后的第一个）:', breadcrumbData.category);
                    } else {
                        // 如果只有一个元素（没有分类层级），将其作为category
                        breadcrumbData.tags = [];
                        breadcrumbData.category = middleParts[0];
                        console.log('⚠️ 只有一个分类层级');
                        console.log('✅ category:', breadcrumbData.category);
                        console.log('✅ tags: []（空数组）');
                    }
                    
                    // fullPath: 完整路径（包括Home）
                    breadcrumbData.fullPath = allBreadcrumbTexts.join(' > ');
                    console.log('✅ fullPath:', breadcrumbData.fullPath);
                    console.log('✅ 从链接提取面包屑成功');
                } else {
                    console.log('❌ middleParts为空，无法提取tags和category');
                }
            } else {
                console.log('❌ breadcrumbLinks为空，未找到面包屑链接');
            }
            
            // 方法2: 如果没找到链接，尝试从文本中提取
            if (breadcrumbData.tags.length === 0 && breadcrumbData.category === '未分类') {
                console.log('🔍 尝试从文本中提取面包屑...');
                
                const breadcrumbContainers = document.querySelectorAll('nav, .breadcrumb, [class*="breadcrumb"], [aria-label*="breadcrumb"]');
                
                for (const container of breadcrumbContainers) {
                    const text = container.textContent?.trim();
                    if (text && (text.includes('>') || text.includes('/'))) {
                        console.log(`检查容器文本: ${text}`);
                        
                        // 处理 > 分隔的面包屑
                        let parts = [];
                        if (text.includes('>')) {
                            parts = text.split('>').map(part => part.trim()).filter(part => part);
                        } else if (text.includes('/')) {
                            parts = text.split('/').map(part => part.trim()).filter(part => part);
                        }
                        
                        if (parts.length > 1) {
                            // 应用新规则：去掉Home和最后一个商品标题
                            let startIndex = 0;
                            if (parts[0].toLowerCase() === 'home' || parts[0] === '首页') {
                                startIndex = 1;
                            }
                            
                            const middleParts = parts.slice(startIndex);
                            if (middleParts.length > 1) {
                                breadcrumbData.tags = middleParts.slice(0, -1);
                                breadcrumbData.category = middleParts[0]; // 🆕 改为Home后的第一个
                            } else if (middleParts.length === 1) {
                                breadcrumbData.tags = [];
                                breadcrumbData.category = middleParts[0];
                            }
                            
                            breadcrumbData.fullPath = parts.join(' > ');
                            console.log('✅ 从文本提取面包屑 tags:', breadcrumbData.tags);
                            console.log('✅ 从文本提取面包屑 category:', breadcrumbData.category);
                            break;
                        }
                    }
                }
            }
            
            // 方法3: 从URL中提取分类信息作为备用
            if (breadcrumbData.category === '未分类') {
                console.log('🔍 尝试从URL提取分类信息...');
                const url = window.location.href;
                const categoryMatch = url.match(/\/category\/([^\/]+)/i) || url.match(/\/c\/([^\/]+)/i);
                
                if (categoryMatch) {
                    const categoryFromUrl = decodeURIComponent(categoryMatch[1]).replace(/[-_]/g, ' ');
                    breadcrumbData.category = categoryFromUrl;
                    breadcrumbData.tags = [categoryFromUrl]; // 只保留分类，不包括Home
                    breadcrumbData.fullPath = `Home > ${categoryFromUrl}`;
                    console.log('✅ 从URL提取分类:', categoryFromUrl);
                }
            }
            
            // 方法4: 从页面标题中提取备用信息
            if (breadcrumbData.category === '未分类') {
                console.log('🔍 从页面标题提取备用信息...');
                const title = document.title;
                
                if (title && title.includes('-')) {
                    const titleParts = title.split('-').map(part => part.trim());
                    if (titleParts.length > 1) {
                        // 通常最后一部分是网站名，倒数第二部分可能是分类
                        const possibleCategory = titleParts[titleParts.length - 2];
                        if (possibleCategory && !possibleCategory.toLowerCase().includes('temu')) {
                            breadcrumbData.category = possibleCategory;
                            breadcrumbData.tags = [possibleCategory]; // 只保留分类，不包括Home
                            breadcrumbData.fullPath = `Home > ${possibleCategory}`;
                            console.log('✅ 从页面标题提取分类:', possibleCategory);
                        }
                    }
                }
            }
            
            console.log('✅ 面包屑数据提取完成:', breadcrumbData);
            return breadcrumbData;
            
        } catch (error) {
            console.error('❌ 面包屑数据提取失败:', error);
            return {
                category: '未分类',
                tags: [],
                fullPath: ''
            };
        }
    }

    extractTitle() {
        console.log('📝 开始提取标题...');
        
        try {
            console.log('  - 可用的标题选择器:', this.selectors.title);
            
            for (let i = 0; i < this.selectors.title.length; i++) {
                const selector = this.selectors.title[i];
                console.log(`  - 尝试选择器 ${i + 1}/${this.selectors.title.length}: ${selector}`);
                
                const element = document.querySelector(selector);
                console.log(`    元素存在: ${element ? '是' : '否'}`);
                
                if (element) {
                    const textContent = element.textContent;
                    console.log(`    文本内容: "${textContent}"`);
                    console.log(`    文本长度: ${textContent ? textContent.length : 0}`);
                    
                    if (textContent) {
                        let title = textContent.trim();
                        console.log(`    清理前标题: "${title}"`);
                        
                        // 清理标题，移除Temu后缀
                        title = title.replace(/\s*-\s*Temu.*$/i, '');
                        title = title.replace(/\s*\|\s*Temu.*$/i, '');
                        console.log(`    清理后标题: "${title}"`);
                        
                        if (title) {
                            console.log(`✅ 找到标题: ${title}`);
                            return title;
                        }
                    }
                }
            }
            
            // 备用方案：从页面标题提取
            console.log('  - 尝试从页面标题提取...');
            const pageTitle = document.title;
            console.log(`  - 页面标题: "${pageTitle}"`);
            
            if (pageTitle) {
                let title = pageTitle.replace(/\s*-\s*Temu.*$/i, '');
                title = title.replace(/\s*\|\s*Temu.*$/i, '');
                console.log(`✅ 从页面标题提取: ${title}`);
                return title;
            }
            
            console.log('⚠️ 所有方法都未找到标题');
            return '未知商品';
            
        } catch (error) {
            console.error('❌ 标题提取失败:', error);
            console.error('❌ 错误堆栈:', error.stack);
            return '未知商品';
        }
    }

    extractPrice() {
        console.log('💰 开始提取价格...');
        
        try {
            console.log('🔍 纯DOM价格提取策略（避免网络请求）...\n');
            
            // 直接从DOM中提取价格，不进行任何网络请求
            return this.extractPriceFromDOM();

        } catch (error) {
            console.error('❌ 价格提取失败:', error);
            return {
                price: 0,
                originalPrice: null,
                currentPrice: null
            };
        }
    }


    extractPriceFromDOM() {
        console.log('🔍 从DOM提取价格...');
        
        try {
            // 方法1: 优先从goods_price容器中提取
            console.log('📍 方法1: 从goods_price容器提取...');
            const goodsPriceContainer = document.getElementById('goods_price');
            
            if (goodsPriceContainer) {
                console.log('✅ 找到goods_price容器');
                const priceData = this.extractPricesFromContainer(goodsPriceContainer);
                if (priceData && (priceData.originalPrice || priceData.currentPrice)) {
                    console.log('✅ 从goods_price容器获取到价格:', priceData);
                    return priceData;
                }
            } else {
                console.log('⚠️  未找到goods_price容器');
            }
            
            // 方法2: 如果goods_price容器失败，使用通用扫描
            console.log('📍 方法2: 通用价格扫描...');
            return this.scanAllPrices();

        } catch (error) {
            console.error('❌ DOM价格提取失败:', error);
            return {
                price: 0,
                originalPrice: null,
                currentPrice: null
            };
        }
    }

    extractPricesFromContainer(container) {
        console.log('🔍 从价格容器提取价格...');
        
        const foundPrices = [];
        
        // 在容器中查找所有价格元素
        const priceElements = container.querySelectorAll('span, div, p, strong, b');
        console.log(`在容器中找到 ${priceElements.length} 个价格元素`);
        
        priceElements.forEach(element => {
            const text = element.textContent?.trim();
            if (!text || !text.includes('$')) return;
            
                // 检查是否有删除线
                const computedStyle = window.getComputedStyle(element);
                const textDecoration = computedStyle.textDecoration || '';
                const hasLineThrough = textDecoration.includes('line-through');
                
                // 检查父元素删除线
                let parentHasLineThrough = false;
                let parent = element.parentElement;
                while (parent && parent !== container) {
                    const parentStyle = window.getComputedStyle(parent);
                    if (parentStyle.textDecoration.includes('line-through')) {
                        parentHasLineThrough = true;
                        break;
                    }
                    parent = parent.parentElement;
                }
                
                // 检查HTML属性中的删除线
                const hasHtmlLineThrough = element.style.textDecoration?.includes('line-through') ||
                                         element.getAttribute('style')?.includes('line-through');
                
                // 检查父元素HTML属性中的删除线
                let parentHtmlLineThrough = false;
                let parentForHtml = element.parentElement;
                while (parentForHtml && parentForHtml !== container) {
                    if (parentForHtml.style.textDecoration?.includes('line-through') ||
                        parentForHtml.getAttribute('style')?.includes('line-through')) {
                        parentHtmlLineThrough = true;
                        break;
                    }
                    parentForHtml = parentForHtml.parentElement;
                }
                
                const finalHasLineThrough = hasLineThrough || parentHasLineThrough || hasHtmlLineThrough || parentHtmlLineThrough;
            
            // 匹配价格格式（支持小数点）
            const priceMatches = text.match(/\$\s*(\d+(?:\.\d{1,2})?)/g);
            if (!priceMatches) return;
            
            priceMatches.forEach(priceText => {
                const priceMatch = priceText.match(/\$\s*(\d+(?:\.\d{1,2})?)/);
                if (!priceMatch) return;
                
                const price = parseFloat(priceMatch[1]);
                if (price <= 0 || price >= 10000) return;
                
                // 检查是否是分期价格（通常包含"Pay"、"today"等关键词）
                const isPaymentPrice = text.toLowerCase().includes('pay') || 
                                     text.toLowerCase().includes('today') ||
                                     text.toLowerCase().includes('installment');
                
                foundPrices.push({
                    price: price,
                    hasLineThrough: finalHasLineThrough,
                    text: text,
                    isPaymentPrice: isPaymentPrice
                });
                
                console.log(`  容器中的价格: $${price} - 删除线:${finalHasLineThrough} 分期:${isPaymentPrice} 文本:"${text}"`);
            });
        });
        
        console.log(`\n容器中共找到 ${foundPrices.length} 个价格\n`);
        
        // 分类价格
        const lineThroughPrices = foundPrices.filter(p => p.hasLineThrough);
        const normalPrices = foundPrices.filter(p => !p.hasLineThrough);
        
        let originalPrice = null;
        let currentPrice = null;
        
        // 提取原价（有删除线的价格，选择最大的）
        if (lineThroughPrices.length > 0) {
            lineThroughPrices.sort((a, b) => b.price - a.price);
            originalPrice = lineThroughPrices[0].price;
            console.log(`✅ 原价: $${originalPrice} (有删除线)`);
        } else {
            console.log(`⚠️  未找到有删除线的原价，尝试其他方法...`);
            
            // 备用方法：查找所有价格，选择最大的作为原价
            const allPrices = foundPrices.map(p => p.price);
            if (allPrices.length > 0) {
                const maxPrice = Math.max(...allPrices);
                const minPrice = Math.min(...allPrices);
                
                // 如果最大价格明显大于最小价格，且最小价格不是分期价格，则最大价格可能是原价
                if (maxPrice > minPrice && maxPrice - minPrice > 1) {
                    const maxPriceData = foundPrices.find(p => p.price === maxPrice);
                    if (maxPriceData && !maxPriceData.isPaymentPrice) {
                        originalPrice = maxPrice;
                        console.log(`✅ 原价: $${originalPrice} (通过价格比较推断)`);
                    }
                }
            }
        }
        
        // 提取现价（无删除线的价格，排除分期价格）
        if (normalPrices.length > 0) {
            // 优先排除分期价格
            const mainPrices = normalPrices.filter(p => !p.isPaymentPrice);
            let candidates = mainPrices.length > 0 ? mainPrices : normalPrices;
            
            console.log(`主要价格候选: ${candidates.length} 个，分期价格: ${normalPrices.length - candidates.length} 个`);
            
            // 如果有原价，现价必须比原价低
            if (originalPrice) {
                const lowerPrices = candidates.filter(p => p.price < originalPrice);
                if (lowerPrices.length > 0) {
                    candidates = lowerPrices;
                    console.log(`找到 ${lowerPrices.length} 个比原价低的价格`);
                } else {
                    console.log(`⚠️  没有比原价($${originalPrice})低的价格，使用所有无删除线价格`);
                }
            }
            
            if (candidates.length > 0) {
                // 选择最小的价格作为现价（现价通常比原价低）
                candidates.sort((a, b) => a.price - b.price);
                currentPrice = candidates[0].price;
                console.log(`✅ 现价: $${currentPrice}`);
            }
        }

        const finalPrice = currentPrice || originalPrice || 0;

        console.log(`\n💰 容器提取结果:`);
        console.log(`   原价: $${originalPrice || 'N/A'}`);
        console.log(`   现价: $${currentPrice || 'N/A'}`);
        console.log(`   主价格: $${finalPrice}\n`);

        return {
            price: finalPrice,
            originalPrice: originalPrice,
            currentPrice: currentPrice
        };
    }

    scanAllPrices() {
        console.log('🔍 通用价格扫描...');
        
        // 扫描所有可能的价格元素
        const allElements = document.querySelectorAll('span, div, p, strong, b');
        const foundPrices = [];
        
        allElements.forEach(element => {
            const text = element.textContent?.trim();
            if (!text || !text.includes('$')) return;
            
            // 检查是否有删除线
            const computedStyle = window.getComputedStyle(element);
            const textDecoration = computedStyle.textDecoration || '';
            const hasLineThrough = textDecoration.includes('line-through');
            
            // 检查父元素删除线
            let parentHasLineThrough = false;
            let parent = element.parentElement;
            while (parent && parent !== document.body) {
                const parentStyle = window.getComputedStyle(parent);
                if (parentStyle.textDecoration.includes('line-through')) {
                    parentHasLineThrough = true;
                    break;
                }
                parent = parent.parentElement;
            }
            
            // 检查HTML属性中的删除线
            const hasHtmlLineThrough = element.style.textDecoration?.includes('line-through') ||
                                     element.getAttribute('style')?.includes('line-through');
            
            // 检查父元素HTML属性中的删除线
            let parentHtmlLineThrough = false;
            let parentForHtml = element.parentElement;
            while (parentForHtml && parentForHtml !== document.body) {
                if (parentForHtml.style.textDecoration?.includes('line-through') ||
                    parentForHtml.getAttribute('style')?.includes('line-through')) {
                    parentHtmlLineThrough = true;
                    break;
                }
                parentForHtml = parentForHtml.parentElement;
            }
            
            const finalHasLineThrough = hasLineThrough || parentHasLineThrough || hasHtmlLineThrough || parentHtmlLineThrough;
            
            // 匹配价格格式（支持小数点）
            const priceMatches = text.match(/\$\s*(\d+(?:\.\d{1,2})?)/g);
            if (!priceMatches) return;
            
            priceMatches.forEach(priceText => {
                const priceMatch = priceText.match(/\$\s*(\d+(?:\.\d{1,2})?)/);
                if (!priceMatch) return;
                
                const price = parseFloat(priceMatch[1]);
                if (price <= 0 || price >= 10000) return;
                
                foundPrices.push({
                    price: price,
                    hasLineThrough: finalHasLineThrough,
                    text: text
                });
                
                console.log(`  $${price} - 删除线:${finalHasLineThrough} 文本:"${text}"`);
            });
        });
        
        console.log(`\n共找到 ${foundPrices.length} 个价格\n`);
        
        // 分类价格
        const lineThroughPrices = foundPrices.filter(p => p.hasLineThrough);
        const normalPrices = foundPrices.filter(p => !p.hasLineThrough);
        
        let originalPrice = null;
        let currentPrice = null;
        
        // 提取原价
        if (lineThroughPrices.length > 0) {
            lineThroughPrices.sort((a, b) => b.price - a.price);
            originalPrice = lineThroughPrices[0].price;
            console.log(`✅ 原价: $${originalPrice} (有删除线)`);
        } else {
            console.log(`⚠️  未找到有删除线的原价，尝试其他方法...`);
            
            // 备用方法：查找所有价格，选择最大的作为原价
            const allPrices = foundPrices.map(p => p.price);
            if (allPrices.length > 0) {
                const maxPrice = Math.max(...allPrices);
                const minPrice = Math.min(...allPrices);
                
                // 如果最大价格明显大于最小价格，且最小价格不是分期价格，则最大价格可能是原价
                if (maxPrice > minPrice && maxPrice - minPrice > 1) {
                    const maxPriceData = foundPrices.find(p => p.price === maxPrice);
                    if (maxPriceData && !maxPriceData.isPaymentPrice) {
                        originalPrice = maxPrice;
                        console.log(`✅ 原价: $${originalPrice} (通过价格比较推断)`);
                    }
                }
            }
        }
        
        // 提取现价
        if (normalPrices.length > 0) {
            let candidates = normalPrices;
            
            // 如果有原价，现价必须比原价低
            if (originalPrice) {
                const lowerPrices = normalPrices.filter(p => p.price < originalPrice);
                if (lowerPrices.length > 0) {
                    candidates = lowerPrices;
                    console.log(`找到 ${lowerPrices.length} 个比原价低的价格`);
                } else {
                    console.log(`⚠️  没有比原价($${originalPrice})低的价格，使用所有无删除线价格`);
                }
            }
            
            if (candidates.length > 0) {
                // 选择最小的价格作为现价（现价通常比原价低）
                candidates.sort((a, b) => a.price - b.price);
                currentPrice = candidates[0].price;
                console.log(`✅ 现价: $${currentPrice}`);
            }
        }

        const finalPrice = currentPrice || originalPrice || 0;

        console.log(`\n💰 通用扫描结果:`);
        console.log(`   原价: $${originalPrice || 'N/A'}`);
        console.log(`   现价: $${currentPrice || 'N/A'}`);
        console.log(`   主价格: $${finalPrice}\n`);

        return {
            price: finalPrice,
            originalPrice: originalPrice,
            currentPrice: currentPrice
        };
    }


    // 价格调试方法
    debugPriceElements() {
        console.log('🔍 开始价格元素调试分析...');
        
        try {
            // 查找所有包含$符号的元素
            const allElements = document.querySelectorAll('*');
            const priceElements = [];
            
            allElements.forEach(element => {
                const text = element.textContent?.trim();
                if (text && text.includes('$') && text.match(/\$\d+/)) {
                    const style = element.getAttribute('style') || '';
                    const className = element.className || '';
                    
                    priceElements.push({
                        element: element,
                        text: text,
                        tagName: element.tagName,
                        className: className,
                        style: style,
                        hasLineThrough: style.includes('line-through')
                    });
                }
            });
            
            console.log(`📊 找到 ${priceElements.length} 个包含价格的元素:`);
            priceElements.forEach((item, index) => {
                console.log(`${index + 1}. ${item.tagName}.${item.className}: "${item.text}" ${item.hasLineThrough ? '(删除线)' : ''}`);
            });
            
        } catch (error) {
            console.error('❌ 价格调试失败:', error);
        }
    }

    async extractImages() {
        console.log('🖼️ 开始提取商品图片...');
        const validImages = [];
        
        try {
            // 根据截图，图片URL都在li的img标签中，直接从DOM提取即可
            console.log('=== 方法1: 从缩略图列表（ol/ul > li > img）提取 ===');
            
            // 查找包含商品缩略图的列表
            const lists = document.querySelectorAll('ol, ul');
            console.log(`页面上共有 ${lists.length} 个列表容器`);
            
            let foundImages = false;
            
            for (const list of lists) {
                const listItems = list.querySelectorAll('li');
                
                // 缩略图列表通常包含3-20个li
                if (listItems.length >= 3 && listItems.length <= 20) {
                    console.log(`检查列表：包含 ${listItems.length} 个li`);
                    
                    const tempImages = [];
                    
                    // 提取每个li中的img
                    listItems.forEach((li, index) => {
                        const img = li.querySelector('img');
                        if (img) {
                            // 尝试多种属性获取图片URL
                            const src = img.src || 
                                       img.getAttribute('data-src') || 
                                       img.getAttribute('data-original') ||
                                       img.getAttribute('lazy-src');
                            
                            if (src && src.includes('kwcdn.com') && src.includes('/product/')) {
                                tempImages.push({
                                    src: src,
                                    index: index
                                });
                            }
                        }
                    });
                    
                    // 如果找到足够的图片，认定为缩略图列表
                    if (tempImages.length >= 3) {
                        console.log(`✅ 确认为缩略图列表！提取到 ${tempImages.length} 张图片`);
                        
                        tempImages.forEach(item => {
                            const standardUrl = this.convertToStandardSize(item.src);
                            // 不在这里去重，后面统一去重
                            validImages.push(standardUrl);
                            console.log(`  [${item.index}] ${standardUrl.substring(0, 70)}...`);
                        });
                        
                        foundImages = true;
                        break; // 找到缩略图列表就停止
                    }
                }
            }
            
            console.log(`方法1共提取到 ${validImages.length} 张图片\n`);

            // === 方法2: 扫描所有img标签（补充） ===
            if (validImages.length < 3) {
                console.log('=== 方法2: 扫描所有img标签 ===');
                
                const allImages = document.querySelectorAll('img');
                console.log(`页面上共有 ${allImages.length} 个img标签`);
                
                allImages.forEach((img, index) => {
                    const src = img.src || 
                               img.getAttribute('data-src') || 
                               img.getAttribute('data-original');
                    
                    if (src && src.includes('kwcdn.com') && src.includes('/product/')) {
                        const standardUrl = this.convertToStandardSize(src);
                        validImages.push(standardUrl);
                        
                        if (validImages.length <= 10) { // 只输出前10个日志
                            console.log(`  [${index}] ${standardUrl.substring(0, 70)}...`);
                        }
                    }
                });
                
                console.log(`方法2共提取到 ${validImages.length} 张图片\n`);
            }
            
            // 去重（基于完整URL，不只是ID）并限制数量
            const uniqueImages = [];
            const seenUrls = new Set();
            
            validImages.forEach(url => {
                // 使用完整URL去重，而不是只用ID
                if (!seenUrls.has(url)) {
                    seenUrls.add(url);
                    uniqueImages.push(url);
                }
            });
            
            const finalImages = uniqueImages.slice(0, 10);
            console.log(`去重前: ${validImages.length} 张，去重后: ${finalImages.length} 张商品图片\n`);
            
            // 调试信息
            if (finalImages.length === 0) {
                console.log('❌ 错误：未找到任何商品图片！');
                console.log('调试信息：');
                console.log(`  - 页面上的所有ol: ${document.querySelectorAll('ol').length} 个`);
                console.log(`  - 页面上的所有ul: ${document.querySelectorAll('ul').length} 个`);
                console.log(`  - 页面上的所有li: ${document.querySelectorAll('li').length} 个`);
                console.log(`  - 页面上的所有img: ${document.querySelectorAll('img').length} 个`);
                console.log(`  - kwcdn.com的img: ${document.querySelectorAll('img[src*="kwcdn.com"]').length} 个`);
                
                // 输出前5个img的src用于调试
                const debugImages = Array.from(document.querySelectorAll('img')).slice(0, 5);
                console.log('前5个img标签的src:');
                debugImages.forEach((img, i) => {
                    console.log(`  [${i}] ${img.src || img.getAttribute('data-src') || 'null'}`);
                });
            }
            
            return finalImages.map((src, index) => ({
                id: this.generateImageId(src, index),
                position: index + 1,
                src: src
            }));
            
        } catch (error) {
            console.error('❌ 图片提取失败:', error);
            console.error(error.stack);
            return [];
        }
    }

    // 触发缩略图加载
    async triggerThumbnailImages() {
        console.log('🖱️ 开始触发缩略图加载...');
        
        try {
            const thumbnailSelectors = [
                '.thumbnail img',
                '[data-testid="thumbnail"] img',
                '.image-list img',
                '[class*="thumb"] img'
            ];
            
            for (const selector of thumbnailSelectors) {
                const thumbnails = document.querySelectorAll(selector);
                console.log(`找到 ${thumbnails.length} 个缩略图 (${selector})`);
                
                for (const thumbnail of thumbnails) {
                    try {
                        // 模拟鼠标悬停
                        thumbnail.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
                        await new Promise(resolve => setTimeout(resolve, 200));
                        
                        // 模拟点击
                        thumbnail.click();
                        await new Promise(resolve => setTimeout(resolve, 300));
                        
                    } catch (e) {
                        console.log('⚠️ 触发缩略图失败:', e.message);
                    }
                }
            }
            
        } catch (error) {
            console.error('❌ 缩略图触发失败:', error);
        }
    }

    async extractDescription() {
        console.log('📄 开始提取商品描述...');
        
        try {
            const title = this.extractTitle() || 'Product';
            const priceData = this.extractPrice();
            const price = priceData.currentPrice || priceData.price || priceData;
            
            // 方法1: 从goodsDetail区域提取Product details
            const goodsDetailElement = document.getElementById('goodsDetail');
            
            let details = [];
            
            if (goodsDetailElement) {
                console.log('✅ 找到goodsDetail元素');
                
                // 提取所有商品详情项 - 尝试多个选择器
                const detailSelectors = ['._1YBVObhm', 'div[class*="detail"]', 'div'];
                
                for (const selector of detailSelectors) {
                    const detailItems = goodsDetailElement.querySelectorAll(selector);
                    
                    detailItems.forEach(item => {
                        const text = item.textContent?.trim();
                        if (text && 
                            text.length > 0 && 
                            text.length < 200 &&
                            text.includes(':') && // 必须包含冒号（键值对格式）
                            !text.toLowerCase().includes('product details') &&
                            !text.toLowerCase().includes('save') &&
                            !text.toLowerCase().includes('report') &&
                            !text.toLowerCase().includes('store information')) {
                            
                            // 清理掉"Copy"等按钮文本
                            const cleanText = text.replace(/Copy$/i, '').trim();
                            if (cleanText.length > 0 && !details.includes(cleanText)) {
                                details.push(cleanText);
                            }
                        }
                    });
                    
                    if (details.length > 5) break; // 如果已经找到足够的详情，停止
                }
                
                console.log(`✅ 提取到 ${details.length} 个产品详情`);
                console.log('📋 详情列表:', details);
            } else {
                console.log('⚠️ 未找到goodsDetail元素');
            }
            
            // 生成丰富的HTML description
            let html = '<div class="product-description">\n';
            
            // 添加商品标题
            html += `  <h1>${title}</h1>\n`;
            
            // 添加价格信息
            if (price > 0) {
                html += '  <div class="price-info">\n';
                html += `    <p class="current-price">Price: $${price}</p>\n`;
                if (priceData.originalPrice && priceData.originalPrice !== price) {
                    html += `    <p class="original-price">Original Price: $${priceData.originalPrice}</p>\n`;
                }
                html += '  </div>\n';
            }
            
            // 添加商品简介
            html += '  <div class="product-intro">\n';
            html += `    <p>Discover this amazing ${title} on Temu. `;
            html += 'Made with quality materials and designed for your comfort and style. ';
            html += 'Perfect for everyday wear with attention to detail and excellent craftsmanship.</p>\n';
            html += '  </div>\n';
            
            // 添加Product Details（如果有）
            if (details.length > 0) {
                html += '  <div class="product-details">\n';
                html += '    <h2>Product Details</h2>\n';
                html += '    <ul>\n';
                
                details.forEach(detail => {
                    const escapedDetail = detail
                        .replace(/&/g, '&amp;')
                        .replace(/</g, '&lt;')
                        .replace(/>/g, '&gt;')
                        .replace(/"/g, '&quot;');
                    html += `      <li>${escapedDetail}</li>\n`;
                });
                
                html += '    </ul>\n';
                html += '  </div>\n';
            }
            
            // 添加特性说明
            html += '  <div class="features">\n';
            html += '    <h2>Key Features</h2>\n';
            html += '    <ul>\n';
            html += '      <li>High-quality materials for durability and comfort</li>\n';
            html += '      <li>Attention to detail in design and construction</li>\n';
            html += '      <li>Versatile style suitable for various occasions</li>\n';
            html += '      <li>Easy care and maintenance</li>\n';
            html += '      <li>Great value for money</li>\n';
            html += '    </ul>\n';
            html += '  </div>\n';
            
            // 添加购买建议
            html += '  <div class="purchase-info">\n';
            html += '    <h2>Why Choose This Product?</h2>\n';
            html += '    <p>This product combines style, quality, and affordability. ';
            html += 'Whether you\'re looking for everyday essentials or something special, ';
            html += 'this item delivers on all fronts. Shop with confidence knowing you\'re getting ';
            html += 'a product that\'s been carefully selected for quality and value.</p>\n';
            html += '  </div>\n';
            
            html += '</div>';
            
            console.log(`✅ 生成丰富的HTML描述，长度: ${html.length} 字符`);
            return html;
            
        } catch (error) {
            console.error('❌ 描述提取失败:', error);
            return '<div class="product-details"><p>Product information not available.</p></div>';
        }
    }

    extractColors() {
        console.log('🎨 开始提取颜色选项...');
        const colors = [];
        
        try {
            // 方法1: 精确定位颜色选择区域，记录正确位置特征
            console.log('🔍 方法1: 精确定位颜色选择区域（基于位置特征）...');
            
            // 步骤1: 找到"Color:"标签，记录其位置特征
            let colorLabelElement = null;
            const allElements = document.querySelectorAll('*');
            
            for (const element of allElements) {
                const text = element.textContent?.trim();
                // 精确匹配"Color: [颜色名]"格式
                if (text && text.match(/^Color\s*:\s*[A-Za-z\s]+$/i) && 
                    !text.match(/^Size/i) && !text.match(/^Qty/i)) {
                    console.log('✅ 找到Color标签:', text);
                    colorLabelElement = element;
                    break;
                }
            }
            
            if (colorLabelElement) {
                // 步骤2: 从Color标签向下查找颜色选择容器
                // 基于截图分析，颜色选择区域通常在Color标签的下一个或下几个兄弟元素中
                let colorContainer = null;
                let currentElement = colorLabelElement.parentElement;
                
                // 向上查找到包含颜色选择区域的父容器
                for (let i = 0; i < 3; i++) {
                    if (currentElement) {
                        // 查找包含多个颜色按钮的容器
                        const colorButtons = currentElement.querySelectorAll('div[role="button"], button');
                        const validColorButtons = Array.from(colorButtons).filter(btn => {
                            const ariaLabel = btn.getAttribute('aria-label');
                            const text = btn.textContent?.trim();
                            const hasImage = btn.querySelector('img');
                            
                            // 颜色按钮特征：有aria-label或文本，且通常包含图片
                            return (ariaLabel || text) && hasImage;
                        });
                        
                        // 找到包含2-10个有效颜色按钮的容器
                        if (validColorButtons.length >= 2 && validColorButtons.length <= 10) {
                            console.log(`✅ 定位到颜色选择容器，包含 ${validColorButtons.length} 个颜色按钮`);
                            colorContainer = currentElement;
                            break;
                        }
                        currentElement = currentElement.parentElement;
                    }
                }
                
                if (colorContainer) {
                    // 步骤3: 在确定的容器内精确提取颜色选项
                    const colorButtons = colorContainer.querySelectorAll('div[role="button"], button');
                    console.log(`在颜色容器中找到 ${colorButtons.length} 个按钮`);
                    
                    colorButtons.forEach((button, index) => {
                        // 更严格的颜色按钮特征检查
                        const hasImage = button.querySelector('img');
                        const buttonRect = button.getBoundingClientRect();
                        const isVisible = buttonRect.width > 0 && buttonRect.height > 0;
                        
                        // 颜色按钮必须：1) 有图片 2) 可见 3) 不是导航按钮
                        if (!hasImage || !isVisible) {
                            console.log(`❌ 按钮 ${index + 1} 不符合颜色按钮特征，跳过`);
                            return;
                        }
                        
                        // 检查按钮是否在颜色选择区域内（通过父元素特征判断）
                        const isInColorSection = button.closest('div') && 
                            (button.closest('div').textContent?.includes('Color:') || 
                             button.parentElement?.parentElement?.textContent?.includes('Color:'));
                        
                        if (!isInColorSection) {
                            console.log(`❌ 按钮 ${index + 1} 不在颜色选择区域内，跳过`);
                            return;
                        }
                        
                        const ariaLabel = button.getAttribute('aria-label');
                        const dataAriaEnter = button.getAttribute('data-aria-enter');
                        const text = button.textContent?.trim();
                        
                        // 排除明显的非颜色按钮文本
                        const excludeTexts = [
                            'recommended', 'most recent', 'see all', 'reviews', 'chat', 'follow',
                            'report', 'store', 'information', 'free shipping', 'clothing',
                            'details', 'issue', 'view more', 'options', 'size guide'
                        ];
                        
                        const textLower = text?.toLowerCase() || '';
                        const isExcludedText = excludeTexts.some(exclude => textLower.includes(exclude));
                        
                        if (isExcludedText) {
                            console.log(`❌ 按钮 ${index + 1} 包含排除文本，跳过: ${text}`);
                            return;
                        }
                        
                        // 优先级：aria-label > data-aria-enter > 按钮文本
                        let colorValue = null;
                        if (ariaLabel && this.isColorOption(ariaLabel)) {
                            colorValue = ariaLabel.trim();
                            console.log(`✅ 从aria-label提取颜色: ${colorValue}`);
                        } else if (dataAriaEnter && this.isColorOption(dataAriaEnter)) {
                            colorValue = dataAriaEnter.trim();
                            console.log(`✅ 从data-aria-enter提取颜色: ${colorValue}`);
                        } else if (text && this.isColorOption(text)) {
                            // 清理按钮文本，只取第一行（避免多行文本干扰）
                            const cleanText = text.split('\n')[0].trim();
                            if (cleanText && this.isColorOption(cleanText)) {
                                colorValue = cleanText;
                                console.log(`✅ 从按钮文本提取颜色: ${colorValue}`);
                            }
                        }
                        
                        if (colorValue) {
                            colors.push(colorValue);
                        } else {
                            console.log(`❌ 按钮 ${index + 1} 未通过颜色验证:`, {
                                ariaLabel,
                                dataAriaEnter,
                                text: text?.substring(0, 50) + (text?.length > 50 ? '...' : '')
                            });
                        }
                    });
                } else {
                    console.log('❌ 未找到颜色选择容器');
                }
            } else {
                console.log('❌ 未找到Color标签');
            }
            
            // 方法2: 如果方法1失败，使用更严格的全局查找
            if (colors.length === 0) {
                console.log('🔍 方法2: 严格全局查找...');
                
                // 只查找在特定容器内的按钮
                const strictSelectors = [
                    'div[class*="color"] div[role="button"][aria-label]',
                    'div[class*="option"] div[role="button"][aria-label]',
                    'div[class*="variant"] div[role="button"][aria-label]',
                    'div[class*="choice"] div[role="button"][aria-label]',
                    'div[class*="color"] div[role="button"][data-aria-enter]',
                    'div[class*="option"] div[role="button"][data-aria-enter]',
                    'div[class*="variant"] div[role="button"][data-aria-enter]',
                    'div[class*="choice"] div[role="button"][data-aria-enter]'
                ];
                
                for (const selector of strictSelectors) {
                    const buttons = document.querySelectorAll(selector);
                    console.log(`严格选择器 ${selector}: 找到 ${buttons.length} 个按钮`);
                    
                    buttons.forEach(button => {
                        const ariaLabel = button.getAttribute('aria-label');
                        const dataAriaEnter = button.getAttribute('data-aria-enter');
                        
                        // 优先检查aria-label
                        if (ariaLabel && this.isColorOption(ariaLabel)) {
                            colors.push(ariaLabel.trim());
                            console.log(`✅ 从严格选择器aria-label提取颜色: ${ariaLabel}`);
                        }
                        // 如果aria-label无效，检查data-aria-enter
                        else if (dataAriaEnter && this.isColorOption(dataAriaEnter)) {
                            colors.push(dataAriaEnter.trim());
                            console.log(`✅ 从严格选择器data-aria-enter提取颜色: ${dataAriaEnter}`);
                        }
                    });
                    
                    if (colors.length > 0) break;
                }
            }
            
            // 方法2: 如果方法1失败，查找Color:标签区域
            if (colors.length === 0) {
                console.log('🔍 方法2: 查找Color标签区域...');
                
                // 查找包含"Color:"的元素
                const allTextNodes = document.querySelectorAll('*');
                let colorLabel = null;
                
                for (const element of allTextNodes) {
                    const text = element.textContent?.trim();
                    // 精确匹配 "Color: XXX"，排除Size、Qty等
                    if (text && text.match(/^Color\s*:\s*\w+/i) && !text.match(/^Size/i) && !text.match(/^Qty/i)) {
                        colorLabel = element;
                        console.log('✅ 找到Color标签:', text);
                        break;
                    }
                }
                
                if (colorLabel) {
                    // 获取Color标签所在的容器
                    let colorSection = colorLabel.parentElement;
                    
                    // 向上查找包含颜色选项的容器
                    for (let i = 0; i < 3; i++) {
                        if (colorSection && colorSection.parentElement) {
                            colorSection = colorSection.parentElement;
                            
                            // 检查这个容器是否包含颜色按钮
                            const buttons = colorSection.querySelectorAll('div[role="button"], button');
                            if (buttons.length >= 2 && buttons.length <= 10) {
                                console.log(`✅ 定位到颜色区域容器，包含 ${buttons.length} 个按钮`);
                                break;
                            }
                        }
                    }
                    
                    // 在颜色区域中查找颜色按钮
                    const regionButtons = colorSection.querySelectorAll('div[role="button"], button');
                    console.log(`在颜色区域找到 ${regionButtons.length} 个按钮`);
                    
                    regionButtons.forEach(button => {
                        // 优先从aria-label提取
                        const ariaLabel = button.getAttribute('aria-label');
                        if (ariaLabel && this.isColorOption(ariaLabel)) {
                            colors.push(ariaLabel.trim());
                            console.log(`✅ 从aria-label提取颜色: ${ariaLabel}`);
                            return;
                        }
                        
                        // 从图片alt提取
                        const img = button.querySelector('img[alt]');
                        if (img) {
                            const alt = img.getAttribute('alt');
                            if (alt && this.isColorOption(alt)) {
                                colors.push(alt.trim());
                                console.log(`✅ 从图片alt提取颜色: ${alt}`);
                                return;
                            }
                        }
                        
                        // 从按钮内部文本提取
                        const buttonText = button.textContent?.trim();
                        if (buttonText) {
                            const cleanText = buttonText.split('\n')[0].trim();
                            
                            if (cleanText && 
                                cleanText.length >= 3 && 
                                cleanText.length < 30 && 
                                !cleanText.toLowerCase().includes('color') &&
                                !cleanText.toLowerCase().includes('size') &&
                                this.isColorOption(cleanText)) {
                                colors.push(cleanText);
                                console.log(`✅ 从按钮文本提取颜色: ${cleanText}`);
                            }
                        }
                    });
                }
            }

            // 方法2: 如果方法1失败，查找包含颜色预览图的区域
            if (colors.length === 0) {
                console.log('🔍 备用方案：查找颜色预览图...');
                
                // 查找包含颜色预览图的按钮
                const colorImages = document.querySelectorAll('img[alt]');
                const seenColors = new Set();
                let potentialColors = [];
                
                colorImages.forEach(img => {
                    const alt = img.getAttribute('alt');
                    const parent = img.closest('div[role="button"], button');
                    
                    // 确保图片在按钮内，且alt是有效颜色
                    if (alt && parent && this.isColorOption(alt) && !seenColors.has(alt)) {
                        seenColors.add(alt);
                        potentialColors.push({
                            color: alt.trim(),
                            img: img
                        });
                    }
                });
                
                // 只选择数量合理的颜色（通常2-10个）
                if (potentialColors.length >= 2 && potentialColors.length <= 10) {
                    colors.push(...potentialColors.map(p => p.color));
                    console.log(`✅ 从颜色图片提取${colors.length}个颜色`);
                }
            }
            
            // 去重并保持顺序
            const uniqueColors = [...new Set(colors)];
            console.log(`✅ 最终提取到 ${uniqueColors.length} 个颜色选项:`, uniqueColors);
            return uniqueColors;
            
        } catch (error) {
            console.error('❌ 颜色提取失败:', error);
            return [];
        }
    }

    // 验证是否为颜色选项（精确提取策略）
    isColorOption(value) {
        if (!value || typeof value !== 'string') return false;
        
        const trimmedValue = value.trim();
        
        // 基本验证
        if (trimmedValue.length < 2) return false; // 太短
        if (trimmedValue.length > 40) return false; // 太长
        if (trimmedValue.match(/^\d+$/)) return false; // 纯数字
        
        // 精确排除商品落地页常见非颜色内容（参考价格提取的过滤策略）
        const excludePatterns = [
            // 基础导航和界面元素
            /^size$/i, /^sizes$/i, /^color$/i, /^colors$/i, /^qty$/i, /^quantity$/i,
            /^select$/i, /^choose$/i, /^add$/i, /^save$/i, /^submit$/i, /^search$/i,
            /^guide$/i, /^help$/i, /^support$/i, /^contact$/i, /^about$/i,
            /^home$/i, /^menu$/i, /^navigation$/i, /^nav$/i, /^button$/i, /^link$/i,
            
            // 商品页面特有元素
            /^what's included$/i, /^what is included$/i, /^included$/i,
            /^categories$/i, /^submit search$/i, /^united states english$/i,
            /^most recent$/i, /^previous slide$/i, /^next slide$/i,
            /^select amount$/i, /^free shipping for this item$/i,
            /^star store$/i, /^image$/i, /^sold out$/i, /^in stock$/i,
            /^delivery$/i, /^shipping$/i, /^add to cart$/i, /^buy now$/i,
            
            // 评分和评论相关
            /^rating$/i, /^score$/i, /^stars$/i, /^review$/i, /^reviews$/i,
            /^customer$/i, /^customers$/i, /^feedback$/i, /^opinion$/i,
            /^\d+\.\d+$/i, // 评分数字如 4.8, 4.9
            /^\d+\s*stars?$/i, // "5 stars", "4 star"
            
            // 尺寸相关（颜色提取时排除）
            /^XS$/i, /^S$/i, /^M$/i, /^L$/i, /^XL$/i, /^XXL$/i, /^XXXL$/i,
            /^2XL$/i, /^3XL$/i, /^4XL$/i, /^5XL$/i, /^6XL$/i,
            /^small$/i, /^medium$/i, /^large$/i, /^extra large$/i,
            /^one size$/i, /^free size$/i, /^standard$/i, /^regular$/i,
            /^\d+$/i, // 纯数字尺寸
            /^\d+[A-Z]$/i, // 如 32A, 34B
            /^\d+\/\d+$/i, // 如 32/34
            /^US\s*\d+/i, /^EU\s*\d+/i, /^UK\s*\d+/i, // 鞋码
            /^\d+\s*(cm|inch|inches|ft|feet|cord)$/i, // 长度单位
            
            // 商品描述和分类
            /^casual$/i, /^fashion$/i, /^style$/i, /^design$/i, /^pattern$/i,
            /^material$/i, /^fabric$/i, /^cotton$/i, /^polyester$/i, /^wool$/i,
            /^leather$/i, /^denim$/i, /^silk$/i, /^linen$/i, /^blend$/i,
            
            // 功能和特性描述
            /^waterproof$/i, /^breathable$/i, /^stretch$/i, /^elastic$/i,
            /^comfortable$/i, /^soft$/i, /^warm$/i, /^cool$/i, /^lightweight$/i,
            /^durable$/i, /^washable$/i, /^wrinkle free$/i, /^anti-wrinkle$/i,
            
            // 价格和促销相关
            /^price$/i, /^cost$/i, /^discount$/i, /^sale$/i, /^offer$/i,
            /^deal$/i, /^promotion$/i, /^coupon$/i, /^voucher$/i,
            /^off$/i, /^save$/i, /^free$/i, /^shipping$/i,
            
            // 品牌和商家信息
            /^brand$/i, /^manufacturer$/i, /^seller$/i, /^store$/i,
            /^official$/i, /^authentic$/i, /^original$/i, /^genuine$/i,
            
            // 通用操作词汇
            /^click$/i, /^tap$/i, /^press$/i, /^touch$/i, /^swipe$/i,
            /^scroll$/i, /^zoom$/i, /^view$/i, /^show$/i, /^hide$/i,
            /^open$/i, /^close$/i, /^expand$/i, /^collapse$/i,
            
            // 页面状态和提示
            /^loading$/i, /^wait$/i, /^please wait$/i, /^processing$/i,
            /^error$/i, /^success$/i, /^complete$/i, /^done$/i,
            /^try again$/i, /^retry$/i, /^refresh$/i, /^reload$/i
        ];
        
        for (const pattern of excludePatterns) {
            if (pattern.test(trimmedValue)) {
                console.log(`❌ 排除非颜色内容: ${trimmedValue}`);
                return false;
            }
        }
        
        // 颜色格式验证（更宽松）
        const colorFormatPattern = /^[a-zA-Z\u4e00-\u9fa5][a-zA-Z\u4e00-\u9fa5\s\-&']*(\s\d{1,2})?$/;
        
        if (!colorFormatPattern.test(trimmedValue)) {
            console.log(`❌ 不符合颜色格式: ${trimmedValue}`);
            return false;
        }
        
        console.log(`✅ 有效颜色: ${trimmedValue}`);
        return true;
    }

    // 检查是否在黑名单中
    isInBlacklist(value, type = 'color') {
        const lowerValue = value.toLowerCase();
        
        // 通用黑名单
        const commonBlacklist = [
            'what\'s included', 'what is included', 'included',
            'categories', 'submit search', 'united states english',
            'most recent', 'save', 'previous slide', 'next slide',
            'options', 'add', 'english', 'united', 'states',
            'submit', 'search', 'recent', 'slide', 'previous', 'next', 'option',
            'sold out', 'in stock', 'delivery', 'shipping', 'select', 'choose',
            'add to cart', 'buy now', 'quantity', 'qty', 'size guide', 'guide',
            'color:', 'size:', 'qty:', 'rating', 'score', 'stars', 'review',
            'reviews', 'customer', 'customers', 'feedback', 'opinion'
        ];
        
        // 颜色专用黑名单
        const colorBlacklist = [
            'size', 'sizes', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', '2XL', '3XL', '4XL', '5XL',
            'small', 'medium', 'large', 'extra', 'petite', 'plus', 'tall', 'short', 'regular',
            'slim', 'loose', 'tight', 'fitted', 'oversized', 'standard', 'custom',
            'casual', 'fashion', 'letter', 'sweatshirt', 'set', 'outfit', 'dress', 'shirt',
            'pants', 'jeans', 'skirt', 'jacket', 'coat', 'sweater', 'cardigan', 'blouse',
            'top', 'bottom', 'shorts', 'trousers', 'leggings', 'jumpsuit', 'romper',
            'overall', 'coverall', 'uniform', 'costume', 'attire', 'clothing', 'apparel',
            'garment', 'fabric', 'material', 'textile', 'cotton', 'polyester', 'wool',
            'silk', 'leather', 'denim', 'linen', 'cashmere', 'velvet', 'satin', 'chiffon',
            'organza', 'tulle', 'lace', 'embroidery', 'print', 'pattern', 'design', 'style',
            'cut', 'fit', 'sleeve', 'collar', 'pocket', 'button', 'zipper', 'snap', 'hook',
            'eye', 'loop', 'strap', 'belt', 'tie', 'bow', 'ribbon', 'trim', 'hem', 'seam',
            'stitch', 'thread', 'yarn', 'fiber', 'strand', 'filament', 'wire', 'cord',
            'rope', 'string', 'chain', 'link', 'ring', 'loop', 'hook', 'clasp', 'buckle',
            'snap', 'button', 'zipper', 'velcro', 'hook and loop', 'magnetic', 'snap',
            'toggle', 'drawstring', 'elastic', 'rubber', 'plastic', 'metal', 'wood',
            'glass', 'ceramic', 'porcelain', 'stone', 'marble', 'granite', 'slate',
            'limestone', 'sandstone', 'concrete', 'brick', 'tile', 'mosaic', 'pattern',
            'design', 'motif', 'ornament', 'decoration', 'embellishment', 'trim', 'border',
            'edge', 'margin', 'frame', 'outline', 'contour', 'silhouette', 'shape', 'form',
            'figure', 'model', 'mannequin', 'dummy', 'display', 'showcase', 'exhibition',
            'presentation', 'demonstration', 'illustration', 'example', 'sample', 'specimen',
            'prototype', 'mockup', 'draft', 'sketch', 'drawing', 'painting', 'artwork',
            'graphic', 'image', 'picture', 'photo', 'photograph', 'snapshot', 'portrait',
            'landscape', 'still life', 'abstract', 'realistic', 'impressionistic',
            'expressionistic', 'surrealistic', 'cubistic', 'futuristic', 'modern',
            'contemporary', 'classic', 'traditional', 'vintage', 'retro', 'antique',
            'historic', 'ancient', 'medieval', 'renaissance', 'baroque', 'rococo',
            'neoclassical', 'romantic', 'gothic', 'art nouveau', 'art deco', 'bauhaus',
            'minimalist', 'maximalist', 'eclectic', 'bohemian', 'hippie', 'punk', 'goth',
            'emo', 'scene', 'indie', 'alternative', 'underground', 'mainstream', 'popular',
            'trendy', 'fashionable', 'stylish', 'elegant', 'sophisticated', 'refined',
            'polished', 'sleek', 'smooth', 'rough', 'textured', 'patterned', 'solid',
            'striped', 'polka dot', 'checkered', 'plaid', 'tartan', 'gingham', 'paisley',
            'floral', 'geometric'
        ];
        
        // 尺寸专用黑名单
        const sizeBlacklist = [
            'color', 'colors', 'red', 'blue', 'green', 'yellow', 'black', 'white',
            'gray', 'grey', 'brown', 'pink', 'purple', 'orange', 'crimson', 'navy',
            'beige', 'tan', 'cream', 'ivory', 'silver', 'gold', 'bronze', 'copper',
            'maroon', 'burgundy', 'scarlet', 'coral', 'salmon', 'peach', 'apricot',
            'lime', 'mint', 'teal', 'turquoise', 'aqua', 'cyan', 'magenta', 'violet',
            'indigo', 'lavender', 'lilac', 'mauve', 'rose', 'crimson', 'dark gray',
            'light gray', 'charcoal', 'slate', 'steel', 'ash', 'smoke', 'pearl',
            'champagne', 'blush', 'dusty', 'muted', 'vibrant', 'bright', 'deep',
            'light', 'dark', 'pale', 'rich', 'bold', 'subtle', 'neutral', 'earth',
            'natural', 'artificial', 'synthetic', 'organic', 'cotton', 'polyester',
            'wool', 'silk', 'leather', 'denim', 'linen', 'cashmere', 'velvet',
            'satin', 'chiffon', 'organza', 'tulle', 'lace', 'embroidery', 'print',
            'pattern', 'design', 'style', 'cut', 'fit', 'sleeve', 'collar',
            'pocket', 'button', 'zipper', 'snap', 'hook', 'eye', 'loop', 'strap',
            'belt', 'tie', 'bow', 'ribbon', 'trim', 'hem', 'seam', 'stitch',
            'thread', 'yarn', 'fiber', 'strand', 'filament', 'wire', 'cord',
            'rope', 'string', 'chain', 'link', 'ring', 'loop', 'hook', 'clasp',
            'buckle', 'snap', 'button', 'zipper', 'velcro', 'hook and loop',
            'magnetic', 'snap', 'toggle', 'drawstring', 'elastic', 'rubber',
            'plastic', 'metal', 'wood', 'glass', 'ceramic', 'porcelain', 'stone',
            'marble', 'granite', 'slate', 'limestone', 'sandstone', 'concrete',
            'brick', 'tile', 'mosaic', 'pattern', 'design', 'motif', 'ornament',
            'decoration', 'embellishment', 'trim', 'border', 'edge', 'margin',
            'frame', 'outline', 'contour', 'silhouette', 'shape', 'form', 'figure',
            'model', 'mannequin', 'dummy', 'display', 'showcase', 'exhibition',
            'presentation', 'demonstration', 'illustration', 'example', 'sample',
            'specimen', 'prototype', 'mockup', 'draft', 'sketch', 'drawing',
            'painting', 'artwork', 'graphic', 'image', 'picture', 'photo',
            'photograph', 'snapshot', 'portrait', 'landscape', 'still life',
            'abstract', 'realistic', 'impressionistic', 'expressionistic',
            'surrealistic', 'cubistic', 'futuristic', 'modern', 'contemporary',
            'classic', 'traditional', 'vintage', 'retro', 'antique', 'historic',
            'ancient', 'medieval', 'renaissance', 'baroque', 'rococo', 'neoclassical',
            'romantic', 'gothic', 'art nouveau', 'art deco', 'bauhaus', 'minimalist',
            'maximalist', 'eclectic', 'bohemian', 'hippie', 'punk', 'goth', 'emo',
            'scene', 'indie', 'alternative', 'underground', 'mainstream', 'popular',
            'trendy', 'fashionable', 'stylish', 'elegant', 'sophisticated', 'refined',
            'polished', 'sleek', 'smooth', 'rough', 'textured', 'patterned', 'solid',
            'striped', 'polka dot', 'checkered', 'plaid', 'tartan', 'gingham',
            'paisley', 'floral', 'geometric'
        ];
        
        // 根据类型选择黑名单
        let blacklist = commonBlacklist;
        if (type === 'color') {
            blacklist = [...commonBlacklist, ...colorBlacklist];
        } else if (type === 'size') {
            blacklist = [...commonBlacklist, ...sizeBlacklist];
        }
        
        return blacklist.some(item => lowerValue.includes(item.toLowerCase()));
    }

    extractSizes() {
        console.log('📏 开始提取尺寸选项...');
        const sizes = new Set();
        
        try {
            // 方法1: 精确定位尺寸选择区域，记录正确位置特征
            console.log('🔍 方法1: 精确定位尺寸选择区域（基于位置特征）...');
            
            // 步骤1: 找到"Size"标签，记录其位置特征
            let sizeLabelElement = null;
            const allElements = document.querySelectorAll('*');
            
            for (const element of allElements) {
                const text = element.textContent?.trim();
                // 精确匹配"Size"相关格式，但排除"Size guide"等
                if (text && (
                    text.match(/^Size\s*:\s*[A-Za-z0-9\s]+$/i) ||
                    text.match(/^Size\s+[A-Za-z0-9\s]+$/i) ||
                    text.match(/^Size$/i)
                ) && !text.match(/^Color/i) && !text.match(/^Qty/i) && 
                !text.toLowerCase().includes('guide') && 
                !text.toLowerCase().includes('chart')) {
                    console.log('✅ 找到Size标签:', text);
                    sizeLabelElement = element;
                    break;
                }
            }
            
            if (sizeLabelElement) {
                // 步骤2: 从Size标签向下查找尺寸选择容器
                let sizeContainer = null;
                let currentElement = sizeLabelElement.parentElement;
                
                // 向上查找到包含尺寸选择区域的父容器
                for (let i = 0; i < 3; i++) {
                    if (currentElement) {
                        // 查找包含多个尺寸按钮的容器
                        const sizeButtons = currentElement.querySelectorAll('div[role="button"], button');
                        const validSizeButtons = Array.from(sizeButtons).filter(btn => {
                            const ariaLabel = btn.getAttribute('aria-label');
                            const text = btn.textContent?.trim();
                            
                            // 尺寸按钮特征：有aria-label或文本，且内容看起来像尺寸
                            if (ariaLabel && this.isValidSize(ariaLabel)) return true;
                            if (text && this.isValidSize(text.split('\n')[0].trim())) return true;
                            return false;
                        });
                        
                        // 找到包含2-20个有效尺寸按钮的容器
                        if (validSizeButtons.length >= 2 && validSizeButtons.length <= 20) {
                            console.log(`✅ 定位到尺寸选择容器，包含 ${validSizeButtons.length} 个尺寸按钮`);
                            sizeContainer = currentElement;
                            break;
                        }
                        currentElement = currentElement.parentElement;
                    }
                }
                
                if (sizeContainer) {
                    // 步骤3: 在确定的容器内精确提取尺寸选项
                    const sizeButtons = sizeContainer.querySelectorAll('div[role="button"], button');
                    console.log(`在尺寸容器中找到 ${sizeButtons.length} 个按钮`);
                    
                    sizeButtons.forEach((button, index) => {
                        // 更严格的尺寸按钮特征检查
                        const buttonRect = button.getBoundingClientRect();
                        const isVisible = buttonRect.width > 0 && buttonRect.height > 0;
                        
                        // 尺寸按钮必须可见
                        if (!isVisible) {
                            console.log(`❌ 按钮 ${index + 1} 不可见，跳过`);
                            return;
                        }
                        
                        // 检查按钮是否在尺寸选择区域内
                        const isInSizeSection = button.closest('div') && 
                            (button.closest('div').textContent?.includes('Size') || 
                             button.parentElement?.parentElement?.textContent?.includes('Size'));
                        
                        if (!isInSizeSection) {
                            console.log(`❌ 按钮 ${index + 1} 不在尺寸选择区域内，跳过`);
                            return;
                        }
                        
                        const ariaLabel = button.getAttribute('aria-label');
                        const dataAriaEnter = button.getAttribute('data-aria-enter');
                        const text = button.textContent?.trim();
                        
                        // 排除明显的非尺寸按钮文本
                        const excludeTexts = [
                            'size guide', 'size chart', 'measurement', 'guide', 'chart',
                            'recommended', 'most recent', 'see all', 'reviews', 'chat', 'follow',
                            'report', 'store', 'information', 'free shipping', 'clothing',
                            'details', 'issue', 'view more', 'options'
                        ];
                        
                        const textLower = text?.toLowerCase() || '';
                        const isExcludedText = excludeTexts.some(exclude => textLower.includes(exclude));
                        
                        if (isExcludedText) {
                            console.log(`❌ 按钮 ${index + 1} 包含排除文本，跳过: ${text}`);
                            return;
                        }
                        
                        // 优先级：aria-label > data-aria-enter > 按钮文本
                        let sizeValue = null;
                        if (ariaLabel && this.isValidSize(ariaLabel)) {
                            sizeValue = ariaLabel.trim();
                            console.log(`✅ 从aria-label提取尺寸: ${sizeValue}`);
                        } else if (dataAriaEnter && this.isValidSize(dataAriaEnter)) {
                            sizeValue = dataAriaEnter.trim();
                            console.log(`✅ 从data-aria-enter提取尺寸: ${sizeValue}`);
                        } else if (text && this.isValidSize(text)) {
                            // 清理按钮文本，只取第一行（避免多行文本干扰）
                            const cleanText = text.split('\n')[0].trim();
                            if (cleanText && this.isValidSize(cleanText)) {
                                sizeValue = cleanText;
                                console.log(`✅ 从按钮文本提取尺寸: ${sizeValue}`);
                            }
                        }
                        
                        if (sizeValue) {
                            sizes.add(sizeValue);
                        } else {
                            console.log(`❌ 按钮 ${index + 1} 未通过尺寸验证:`, {
                                ariaLabel,
                                dataAriaEnter,
                                text: text?.substring(0, 50) + (text?.length > 50 ? '...' : '')
                            });
                        }
                    });
                } else {
                    console.log('❌ 未找到尺寸选择容器');
                }
            } else {
                console.log('❌ 未找到Size标签');
            }
            
            // 方法2: 如果方法1失败，使用更严格的全局查找
            if (sizes.size === 0) {
                console.log('🔍 方法2: 严格全局查找...');
                
                // 查找所有可能的尺寸按钮
                const sizeSelectors = [
                    'div[role="button"]',
                    'button',
                    'div[aria-label]',
                    'span[role="button"]'
                ];
                
                for (const selector of sizeSelectors) {
                    const sizeButtons = document.querySelectorAll(selector);
                    console.log(`查找尺寸按钮: ${selector} - 找到 ${sizeButtons.length} 个`);
                    
                    sizeButtons.forEach(button => {
                        const ariaLabel = button.getAttribute('aria-label');
                        const dataAriaEnter = button.getAttribute('data-aria-enter');
                        const text = button.textContent?.trim();
                        
                        // 优先从aria-label中提取尺寸
                        if (ariaLabel && this.isValidSize(ariaLabel)) {
                            sizes.add(ariaLabel);
                            console.log(`✅ 从aria-label找到尺寸: ${ariaLabel}`);
                        }
                        // 如果aria-label无效，检查data-aria-enter
                        else if (dataAriaEnter && this.isValidSize(dataAriaEnter)) {
                            sizes.add(dataAriaEnter);
                            console.log(`✅ 从data-aria-enter找到尺寸: ${dataAriaEnter}`);
                        }
                        // 最后从按钮文本中提取尺寸
                        else if (text && this.isValidSize(text)) {
                            sizes.add(text);
                            console.log(`✅ 从按钮文本找到尺寸: ${text}`);
                        }
                    });
                    
                    if (sizes.size > 0) break; // 找到尺寸就停止
                }
            }
            
            // 方法2: 如果方法1失败，查找Size:标签区域
            if (sizes.size === 0) {
                console.log('🔍 方法2: 查找Size标签区域...');
                
                // 首先找到Size标签
                let sizeSection = null;
                const allTextNodes = document.querySelectorAll('*');
                
                for (const element of allTextNodes) {
                    const text = element.textContent?.trim();
                    if (text && text.match(/^Size\s*:/i) && !text.match(/^Color/i) && !text.match(/^Qty/i)) {
                        console.log('✅ 找到Size标签:', text);
                        sizeSection = element.parentElement;
                        break;
                    }
                }
                
                if (sizeSection) {
                    // 向上查找包含尺寸选项的容器
                    for (let i = 0; i < 3; i++) {
                        if (sizeSection && sizeSection.parentElement) {
                            sizeSection = sizeSection.parentElement;
                            
                            // 检查这个容器是否包含尺寸按钮
                            const buttons = sizeSection.querySelectorAll('div[role="button"], button');
                            if (buttons.length >= 2 && buttons.length <= 20) {
                                console.log(`✅ 定位到尺寸区域容器，包含 ${buttons.length} 个按钮`);
                                break;
                            }
                        }
                    }
                    
                    // 只在尺寸区域中查找尺寸按钮
                    const regionButtons = sizeSection.querySelectorAll('div[role="button"], button');
                    console.log(`在尺寸区域找到 ${regionButtons.length} 个按钮`);
                    
                    regionButtons.forEach(button => {
                        const ariaLabel = button.getAttribute('aria-label');
                        const text = button.textContent?.trim();
                        
                        // 从aria-label中提取尺寸
                        if (ariaLabel && this.isValidSize(ariaLabel)) {
                            sizes.add(ariaLabel);
                            console.log(`✅ 从aria-label找到尺寸: ${ariaLabel}`);
                        }
                        
                        // 从按钮文本中提取尺寸
                        if (text && this.isValidSize(text)) {
                            sizes.add(text);
                            console.log(`✅ 从按钮文本找到尺寸: ${text}`);
                        }
                    });
                }
            }

            // 方法2: 如果方法1失败，使用通用查找
            if (sizes.size === 0) {
                console.log('🔍 方法2: 通用尺寸按钮查找...');
                
                // 查找所有可能的尺寸按钮
                const sizeButtonSelectors = [
                    'div[role="button"]',
                    'button',
                    'div[aria-label]'
                ];
                
                for (const selector of sizeButtonSelectors) {
                    const sizeButtons = document.querySelectorAll(selector);
                    console.log(`查找尺寸按钮: ${selector} - 找到 ${sizeButtons.length} 个`);
                    
                    sizeButtons.forEach(button => {
                        const ariaLabel = button.getAttribute('aria-label');
                        const text = button.textContent?.trim();
                        
                        [ariaLabel, text].forEach(value => {
                            if (value && this.isValidSize(value)) {
                                sizes.add(value);
                                console.log(`✅ 找到尺寸: ${value}`);
                            }
                        });
                    });
                    
                    if (sizes.size > 0) break; // 找到尺寸就停止
                }
            }

            // 方法3: 通用尺寸按钮查找
            if (sizes.size === 0) {
                console.log('🔍 通用尺寸按钮查找...');
                
                const genericSizeSelectors = [
                    'button[aria-label*="size"]',
                    'button[title*="size"]',
                    'div[role="button"]',
                    '.size-option',
                    '[class*="size"] button'
                ];
                
                genericSizeSelectors.forEach(selector => {
                    const elements = document.querySelectorAll(selector);
                    elements.forEach(element => {
                        const ariaLabel = element.getAttribute('aria-label');
                        const title = element.getAttribute('title');
                        const text = element.textContent?.trim();
                        
                        [ariaLabel, title, text].forEach(value => {
                            if (value && this.isValidSize(value)) {
                                sizes.add(value);
                                console.log(`✅ 从通用选择器找到尺寸: ${value}`);
                            }
                        });
                    });
                });
            }
            
            const sizeArray = Array.from(sizes);
            console.log(`✅ 最终提取到 ${sizeArray.length} 个尺寸选项:`, sizeArray);
            return sizeArray;
            
        } catch (error) {
            console.error('❌ 尺寸提取失败:', error);
            return [];
        }
    }

    // 验证是否为有效尺寸（精确提取策略）
    isValidSize(value) {
        if (!value || typeof value !== 'string') return false;
        
        const trimmedValue = value.trim();
        
        // 基本验证
        if (trimmedValue.length < 1) return false;
        if (trimmedValue.length > 10) return false;
        
        // 精确排除商品落地页常见非尺寸内容（参考价格提取的过滤策略）
        const excludePatterns = [
            // 基础导航和界面元素
            /^color$/i, /^colors$/i, /^qty$/i, /^quantity$/i, /^select$/i, /^choose$/i,
            /^add$/i, /^save$/i, /^submit$/i, /^search$/i, /^guide$/i, /^help$/i,
            /^support$/i, /^contact$/i, /^about$/i, /^home$/i, /^menu$/i, /^button$/i,
            
            // 商品页面特有元素
            /^what's included$/i, /^what is included$/i, /^included$/i,
            /^categories$/i, /^submit search$/i, /^united states english$/i,
            /^most recent$/i, /^previous slide$/i, /^next slide$/i,
            /^select amount$/i, /^free shipping for this item$/i,
            /^star store$/i, /^image$/i, /^sold out$/i, /^in stock$/i,
            /^delivery$/i, /^shipping$/i, /^add to cart$/i, /^buy now$/i,
            
            // 评分和评论相关（尺寸提取时排除）
            /^rating$/i, /^score$/i, /^stars$/i, /^review$/i, /^reviews$/i,
            /^customer$/i, /^customers$/i, /^feedback$/i, /^opinion$/i,
            /^\d+\.\d+$/i, // 评分数字如 4.8, 4.9
            /^\d+\s*stars?$/i, // "5 stars", "4 star"
            
            // 颜色相关（尺寸提取时排除）
            /^red$/i, /^blue$/i, /^green$/i, /^yellow$/i, /^black$/i, /^white$/i,
            /^gray$/i, /^grey$/i, /^brown$/i, /^pink$/i, /^purple$/i, /^orange$/i,
            /^crimson$/i, /^navy$/i, /^beige$/i, /^tan$/i, /^cream$/i, /^ivory$/i,
            /^silver$/i, /^gold$/i, /^bronze$/i, /^copper$/i, /^maroon$/i,
            /^burgundy$/i, /^scarlet$/i, /^coral$/i, /^salmon$/i, /^peach$/i,
            /^apricot$/i, /^lime$/i, /^mint$/i, /^teal$/i, /^turquoise$/i,
            /^aqua$/i, /^cyan$/i, /^magenta$/i, /^violet$/i, /^indigo$/i,
            /^lavender$/i, /^lilac$/i, /^mauve$/i, /^rose$/i, /^khaki$/i,
            /^dark gray$/i, /^light gray$/i, /^charcoal$/i, /^slate$/i,
            
            // 商品描述和分类
            /^casual$/i, /^fashion$/i, /^style$/i, /^design$/i, /^pattern$/i,
            /^material$/i, /^fabric$/i, /^cotton$/i, /^polyester$/i, /^wool$/i,
            /^leather$/i, /^denim$/i, /^silk$/i, /^linen$/i, /^blend$/i,
            
            // 功能和特性描述
            /^waterproof$/i, /^breathable$/i, /^stretch$/i, /^elastic$/i,
            /^comfortable$/i, /^soft$/i, /^warm$/i, /^cool$/i, /^lightweight$/i,
            /^durable$/i, /^washable$/i, /^wrinkle free$/i, /^anti-wrinkle$/i,
            
            // 价格和促销相关
            /^price$/i, /^cost$/i, /^discount$/i, /^sale$/i, /^offer$/i,
            /^deal$/i, /^promotion$/i, /^coupon$/i, /^voucher$/i,
            /^off$/i, /^save$/i, /^free$/i, /^shipping$/i,
            
            // 品牌和商家信息
            /^brand$/i, /^manufacturer$/i, /^seller$/i, /^store$/i,
            /^official$/i, /^authentic$/i, /^original$/i, /^genuine$/i,
            
            // 通用操作词汇
            /^click$/i, /^tap$/i, /^press$/i, /^touch$/i, /^swipe$/i,
            /^scroll$/i, /^zoom$/i, /^view$/i, /^show$/i, /^hide$/i,
            /^open$/i, /^close$/i, /^expand$/i, /^collapse$/i,
            
            // 页面状态和提示
            /^loading$/i, /^wait$/i, /^please wait$/i, /^processing$/i,
            /^error$/i, /^success$/i, /^complete$/i, /^done$/i,
            /^try again$/i, /^retry$/i, /^refresh$/i, /^reload$/i,
            /^steel$/i,
            /^ash$/i,
            /^smoke$/i,
            /^pearl$/i,
            /^champagne$/i,
            /^blush$/i,
            /^dusty$/i,
            /^muted$/i,
            /^vibrant$/i,
            /^bright$/i,
            /^deep$/i,
            /^light$/i,
            /^dark$/i,
            /^pale$/i,
            /^rich$/i,
            /^bold$/i,
            /^subtle$/i,
            /^neutral$/i,
            /^earth$/i,
            /^natural$/i,
            /^artificial$/i,
            /^synthetic$/i,
            /^organic$/i,
            /^cotton$/i,
            /^polyester$/i,
            /^wool$/i,
            /^silk$/i,
            /^leather$/i,
            /^denim$/i,
            /^linen$/i,
            /^cashmere$/i,
            /^velvet$/i,
            /^satin$/i,
            /^chiffon$/i,
            /^organza$/i,
            /^tulle$/i,
            /^lace$/i,
            /^embroidery$/i,
            /^print$/i,
            /^pattern$/i,
            /^design$/i,
            /^style$/i,
            /^cut$/i,
            /^fit$/i,
            /^sleeve$/i,
            /^collar$/i,
            /^pocket$/i,
            /^button$/i,
            /^zipper$/i,
            /^snap$/i,
            /^hook$/i,
            /^eye$/i,
            /^loop$/i,
            /^strap$/i,
            /^belt$/i,
            /^tie$/i,
            /^bow$/i,
            /^ribbon$/i,
            /^trim$/i,
            /^hem$/i,
            /^seam$/i,
            /^stitch$/i,
            /^thread$/i,
            /^yarn$/i,
            /^fiber$/i,
            /^strand$/i,
            /^filament$/i,
            /^wire$/i,
            /^cord$/i,
            /^rope$/i,
            /^string$/i,
            /^chain$/i,
            /^link$/i,
            /^ring$/i,
            /^loop$/i,
            /^hook$/i,
            /^clasp$/i,
            /^buckle$/i,
            /^snap$/i,
            /^button$/i,
            /^zipper$/i,
            /^velcro$/i,
            /^hook and loop$/i,
            /^magnetic$/i,
            /^snap$/i,
            /^toggle$/i,
            /^drawstring$/i,
            /^elastic$/i,
            /^rubber$/i,
            /^plastic$/i,
            /^metal$/i,
            /^wood$/i,
            /^glass$/i,
            /^ceramic$/i,
            /^porcelain$/i,
            /^stone$/i,
            /^marble$/i,
            /^granite$/i,
            /^slate$/i,
            /^limestone$/i,
            /^sandstone$/i,
            /^concrete$/i,
            /^brick$/i,
            /^tile$/i,
            /^mosaic$/i,
            /^pattern$/i,
            /^design$/i,
            /^motif$/i,
            /^ornament$/i,
            /^decoration$/i,
            /^embellishment$/i,
            /^trim$/i,
            /^border$/i,
            /^edge$/i,
            /^margin$/i,
            /^frame$/i,
            /^outline$/i,
            /^contour$/i,
            /^silhouette$/i,
            /^shape$/i,
            /^form$/i,
            /^figure$/i,
            /^model$/i,
            /^mannequin$/i,
            /^dummy$/i,
            /^display$/i,
            /^showcase$/i,
            /^exhibition$/i,
            /^presentation$/i,
            /^demonstration$/i,
            /^illustration$/i,
            /^example$/i,
            /^sample$/i,
            /^specimen$/i,
            /^prototype$/i,
            /^mockup$/i,
            /^draft$/i,
            /^sketch$/i,
            /^drawing$/i,
            /^painting$/i,
            /^artwork$/i,
            /^graphic$/i,
            /^image$/i,
            /^picture$/i,
            /^photo$/i,
            /^photograph$/i,
            /^snapshot$/i,
            /^portrait$/i,
            /^landscape$/i,
            /^still life$/i,
            /^abstract$/i,
            /^realistic$/i,
            /^impressionistic$/i,
            /^expressionistic$/i,
            /^surrealistic$/i,
            /^cubistic$/i,
            /^futuristic$/i,
            /^modern$/i,
            /^contemporary$/i,
            /^classic$/i,
            /^traditional$/i,
            /^vintage$/i,
            /^retro$/i,
            /^antique$/i,
            /^historic$/i,
            /^ancient$/i,
            /^medieval$/i,
            /^renaissance$/i,
            /^baroque$/i,
            /^rococo$/i,
            /^neoclassical$/i,
            /^romantic$/i,
            /^gothic$/i,
            /^art nouveau$/i,
            /^art deco$/i,
            /^bauhaus$/i,
            /^minimalist$/i,
            /^maximalist$/i,
            /^eclectic$/i,
            /^bohemian$/i,
            /^hippie$/i,
            /^punk$/i,
            /^goth$/i,
            /^emo$/i,
            /^scene$/i,
            /^indie$/i,
            /^alternative$/i,
            /^underground$/i,
            /^mainstream$/i,
            /^popular$/i,
            /^trendy$/i,
            /^fashionable$/i,
            /^stylish$/i,
            /^elegant$/i,
            /^sophisticated$/i,
            /^refined$/i,
            /^polished$/i,
            /^sleek$/i,
            /^smooth$/i,
            /^rough$/i,
            /^textured$/i,
            /^patterned$/i,
            /^solid$/i,
            /^striped$/i,
            /^polka dot$/i,
            /^checkered$/i,
            /^plaid$/i,
            /^tartan$/i,
            /^gingham$/i,
            /^paisley$/i,
            /^floral$/i,
            /^geometric$/i,
            /^rating$/i,
            /^score$/i,
            /^stars$/i,
            /^review$/i,
            /^reviews$/i,
            /^customer$/i,
            /^customers$/i,
            /^feedback$/i,
            /^opinion$/i
        ];
        
        for (const pattern of excludePatterns) {
            if (pattern.test(trimmedValue)) {
                console.log(`❌ 排除非尺寸内容: ${trimmedValue}`);
                return false;
            }
        }
        
        // 排除评分数字（如 4.8, 4.6 等）
        if (/^\d+\.\d+$/.test(trimmedValue)) {
            const num = parseFloat(trimmedValue);
            if (num >= 1.0 && num <= 5.0) {
                console.log(`❌ 排除评分数字: ${trimmedValue}`);
                return false;
            }
        }
        
        // 排除纯数字且小于10的（可能是评分）
        if (/^\d+$/.test(trimmedValue)) {
            const num = parseInt(trimmedValue);
            if (num >= 1 && num <= 10) {
                console.log(`❌ 排除可能的评分数字: ${trimmedValue}`);
                return false;
            }
        }
        
        // 标准尺寸格式
        const validSizePatterns = [
            /^(XXS|XS|S|M|L|XL|XXL|XXXL|1XL|2XL|3XL|4XL|5XL|6XL)$/i,  // 字母尺寸（包含1XL）
            /^(\d+XL)$/i,                      // 数字+XL格式 (如 1XL, 2XL等)
            /^(\d+)$/,                         // 纯数字尺寸 (如 38, 40, 42)
            /^(\d+[A-Z])$/i,                   // 数字+字母 (如 38B, 40C)
            /^(\d+\/\d+)$/,                    // 分数尺寸 (如 1/2, 3/4)
            /^(\d+\.\d+)$/,                    // 小数尺寸 (如 8.5, 9.5)
            /^(US|EU|UK)\s*\d+/i,              // 带地区标识的尺寸
            /^\d+\s*(cm|inch|inches|ft|feet|cord)$/i // 长度单位
        ];
        
        // 检查是否匹配任何有效模式
        const isValid = validSizePatterns.some(pattern => pattern.test(trimmedValue));
        
        if (isValid) {
            console.log(`✅ 有效尺寸: ${trimmedValue}`);
        } else {
            console.log(`❌ 无效尺寸: ${trimmedValue}`);
        }
        
        return isValid;
    }

    extractTags() {
        console.log('🏷️ 开始提取标签...');
        
        try {
            // 注意：tags现在只从面包屑提取，不包含商品标题关键词
            // 面包屑tags已经在extractBreadcrumbData中处理好了
            // 这里不需要额外处理
            
            console.log('✅ 标签提取完成（已在面包屑数据中处理）');
            return []; // 返回空数组，因为tags已经在breadcrumbData中
            
        } catch (error) {
            console.error('❌ 标签提取失败:', error);
            return [];
        }
    }

    extractVendor() {
        console.log('🏪 开始提取商家信息...');
        
        try {
            const vendorSelectors = [
                '[data-testid="seller-name"]',
                '.seller-name',
                '.vendor-name',
                '[class*="seller"]',
                '[class*="vendor"]'
            ];
            
            for (const selector of vendorSelectors) {
                const element = document.querySelector(selector);
                if (element && element.textContent) {
                    const vendor = element.textContent.trim();
                    console.log(`✅ 找到商家: ${vendor}`);
                    return vendor;
                }
            }
            
            console.log('⚠️ 未找到商家信息，使用默认值');
            return 'Temu';
            
        } catch (error) {
            console.error('❌ 商家提取失败:', error);
            return 'Temu';
        }
    }

    // 生成商品handle - 基于标题创建URL友好的标识符
    generateHandle(title) {
        console.log('🔗 开始生成handle，标题:', title);
        
        try {
            if (!title) {
                // 如果没有标题，从URL中提取
                const url = window.location.href;
                const urlParts = url.split('/');
                const lastPart = urlParts[urlParts.length - 1];
                
                // 提取URL中的商品ID或标识符
                const match = lastPart.match(/([a-zA-Z0-9-_]+)/);
                if (match) {
                    const handle = match[1].toLowerCase();
                    console.log(`✅ 从URL生成handle: ${handle}`);
                    return handle;
                }
                
                // 默认handle
                const defaultHandle = `temu-product-${Date.now()}`;
                console.log(`✅ 使用默认handle: ${defaultHandle}`);
                return defaultHandle;
            }
            
            // 从标题生成handle
            let handle = title
                .toLowerCase()                          // 转小写
                .replace(/[^\w\s-]/g, '')              // 移除特殊字符，保留字母数字空格和连字符
                .replace(/\s+/g, '-')                  // 空格替换为连字符
                .replace(/-+/g, '-')                   // 多个连字符合并为一个
                .replace(/^-|-$/g, '')                 // 移除开头和结尾的连字符
                .substring(0, 100);                    // 限制长度
            
            // 如果handle为空，生成默认值
            if (!handle) {
                handle = `temu-product-${Date.now()}`;
            }
            
            console.log(`✅ 生成handle: ${handle}`);
            return handle;
            
        } catch (error) {
            console.error('❌ handle生成失败:', error);
            return `temu-product-${Date.now()}`;
        }
    }

    generateVariants(colors, sizes, priceData, images) {
        console.log('🔄 开始生成变体...');
        
        try {
            const variants = [];
            const currentPrice = priceData.currentPrice || priceData.price || priceData || 0;
            const originalPrice = priceData.originalPrice || null;
            
            if (colors.length === 0 && sizes.length === 0) {
                variants.push({
                    title: 'Default Title',
                    option1: 'Default Title',
                    option2: '',
                    option3: '',
                    image_id: images.length > 0 ? images[0].id : null,
                    price: currentPrice.toString(),
                    weight: 1400,
                    weight_unit: 'g',
                    currency: 'USD',
                    compare_at_price: originalPrice ? originalPrice.toString() : currentPrice.toString(),
                    position: 1,
                    barcode: ''
                });
            } else {
                let position = 1;
                
                if (colors.length > 0 && sizes.length > 0) {
                    colors.forEach((color, colorIndex) => {
                        sizes.forEach((size, sizeIndex) => {
                            variants.push({
                                title: `${color} / ${size}`,
                                option1: color,
                                option2: size,
                                option3: '',
                                image_id: images.length > colorIndex ? images[colorIndex].id : (images.length > 0 ? images[0].id : null),
                                price: currentPrice.toString(),
                                weight: 1400,
                                weight_unit: 'g',
                                currency: 'USD',
                                compare_at_price: originalPrice ? originalPrice.toString() : currentPrice.toString(),
                                position: position++,
                                barcode: ''
                            });
                        });
                    });
                } else if (colors.length > 0) {
                    colors.forEach((color, index) => {
                        variants.push({
                            title: color,
                            option1: color,
                            option2: '',
                            option3: '',
                            image_id: images.length > index ? images[index].id : (images.length > 0 ? images[0].id : null),
                            price: currentPrice.toString(),
                            weight: 1400,
                            weight_unit: 'g',
                            currency: 'USD',
                            compare_at_price: originalPrice ? originalPrice.toString() : currentPrice.toString(),
                            position: position++,
                            barcode: ''
                        });
                    });
                } else if (sizes.length > 0) {
                    sizes.forEach((size, index) => {
                        variants.push({
                            title: size,
                            option1: size,
                            option2: '',
                            option3: '',
                            image_id: images.length > 0 ? images[0].id : null,
                            price: currentPrice.toString(),
                            weight: 1400,
                            weight_unit: 'g',
                            currency: 'USD',
                            compare_at_price: originalPrice ? originalPrice.toString() : currentPrice.toString(),
                            position: position++,
                            barcode: ''
                        });
                    });
                }
            }
            
            console.log(`✅ 生成了 ${variants.length} 个变体`);
            return variants;
            
        } catch (error) {
            console.error('❌ 变体生成失败:', error);
            return [];
        }
    }

    generateOptions(colors, sizes) {
        console.log('⚙️ 开始生成选项...');
        
        try {
            const options = [];
            
            if (colors.length > 0) {
                options.push({
                    name: 'COLOR',
                    position: 1,
                    values: colors
                });
            }
            
            if (sizes.length > 0) {
                options.push({
                    name: 'SIZE',
                    position: colors.length > 0 ? 2 : 1,
                    values: sizes
                });
            }
            
            console.log(`✅ 生成了 ${options.length} 个选项`);
            return options;
            
        } catch (error) {
            console.error('❌ 选项生成失败:', error);
            return [];
        }
    }

    isValidProductImage(url) {
        if (!url || typeof url !== 'string') return false;
        
        // 排除非商品图片 - 更严格的过滤
        const excludePatterns = [
            /flag/i,
            /icon/i,
            /logo/i,
            /avatar/i,
            /openingemail/i,
            /banner/i,
            /placeholder/i,
            /loading/i,
            /sprite/i,
            /bg[-_]/i,
            /background/i,
            /thumbnail[-_]placeholder/i,
            /default[-_]image/i,
            // 排除尺寸太小的图片路径（通常是图标）
            /\/\d{1,2}x\d{1,2}\//,  // 如 /16x16/ /32x32/
            /\/icon\d{1,3}\//i,      // 如 /icon16/ /icon32/
        ];
        
        for (const pattern of excludePatterns) {
            if (pattern.test(url)) {
                console.log(`❌ 排除图片: ${url.substring(0, 60)}... (匹配排除规则)`);
                return false;
            }
        }
        
        // 只接受kwcdn.com的product图片
        const isValid = url.includes('kwcdn.com') && url.includes('/product/');
        
        // 额外检查：图片路径应该包含合理的尺寸（商品图通常是较大尺寸）
        if (isValid) {
            // 检查是否包含合理的图片尺寸标识
            const sizeMatch = url.match(/\/(\d+)x(\d+)\//);
            if (sizeMatch) {
                const width = parseInt(sizeMatch[1]);
                const height = parseInt(sizeMatch[2]);
                
                // 商品图片通常至少150x150以上
                if (width < 100 || height < 100) {
                    console.log(`❌ 排除图片: ${url.substring(0, 60)}... (尺寸太小: ${width}x${height})`);
                    return false;
                }
            }
        }
        
        return isValid;
    }

    generateImageId(url, index) {
        // 生成图片ID，可以基于URL或使用递增数字
        if (!url) return 37535452725385 + index;
        
        const urlMatch = url.match(/\/([a-f0-9-]+)\./);
        if (urlMatch) {
            // 如果URL中有UUID，使用它的数字部分生成ID
            const uuid = urlMatch[1];
            const numericPart = uuid.replace(/[^0-9]/g, '');
            return parseInt(numericPart.substring(0, 12)) || (37535452725385 + index);
        }
        // 否则使用基础ID + 索引
        return 37535452725385 + index;
    }

    extractImageId(url) {
        // 从URL中提取图片ID（保留原方法用于兼容性）
        if (!url) return null;
        
        const match = url.match(/\/([a-f0-9-]+)\./);
        return match ? match[1] : null;
    }

    convertToStandardSize(url) {
        if (!url) return url;
        
        // 根据Temu图片URL格式转换
        // 缩略图格式: .jpg?imageView2/2/w/180/q/70/format/webp
        // 标准图格式: .jpg?imageView2/2/w/800/q/70/format/webp
        
        // 方法1: 替换imageView2参数中的宽度
        if (url.includes('imageView2')) {
            const standardUrl = url.replace(/(imageView2\/2\/w\/)(\d+)(\/q\/\d+\/format\/webp)/, '$1800$3');
            if (standardUrl !== url) {
                console.log(`🔄 转换图片URL: w/${url.match(/w\/(\d+)/)?.[1]} -> w/800`);
                return standardUrl;
            }
        }
        
        // 方法2: 如果URL中包含尺寸参数（如 /180x180/），替换为 /800x800/
        if (url.match(/\/\d+x\d+\//)) {
            const standardUrl = url.replace(/\/\d+x\d+\//, '/800x800/');
            console.log(`🔄 转换图片URL: 尺寸格式 -> 800x800`);
            return standardUrl;
        }
        
        // 方法3: 如果没有imageView2参数，添加标准尺寸参数
        if (!url.includes('imageView2') && url.includes('kwcdn.com')) {
            const separator = url.includes('?') ? '&' : '?';
            const standardUrl = `${url}${separator}imageView2/2/w/800/q/70/format/webp`;
            console.log(`🔄 添加标准尺寸参数`);
            return standardUrl;
        }
        
        return url;
    }

    // 保存到数据库（完全照搬AliExpress）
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
            
            // 从 metafields 中提取原价
            const originalPrice = data.metafields?.original_price || data.price || 0;
            
            console.log('📊 原始数据 - price:', data.price, 'original_price:', originalPrice);
            
            const dbData = {
                title: data.title || '',
                handle: data.handle || 'default-handle',
                body_html: data.body_html || '',
                vendor: data.vendor || 'Temu',
                domain: data.domain || 'www.temu.com',
                platform: data.platform || 5,
                cid: parseInt(userSettings.categoryId),
                price: parseFloat(data.price) || 0,
                original_price: parseFloat(originalPrice) || parseFloat(data.price) || 0,
                user_id: userId,
                task_id: 0,
                type: 4,
                images: this.formatImages(data.images || []),
                options: this.formatOptions(data.options || []),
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
    
    // 格式化图片数据（照搬AliExpress）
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
    
    // 格式化选项数据（Temu已经在scrapeData中生成好了）
    formatOptions(options) {
        // Temu的options已经通过generateOptions生成，直接返回即可
        if (Array.isArray(options)) {
            return options;
        }
        return [];
    }
    
    // 格式化变体数据（照搬AliExpress）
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
    
    // 格式化标签为数组（照搬AliExpress）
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
    
    // 格式化分类为数组（照搬AliExpress）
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
    
    // 显示通知（照搬AliExpress）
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
                box-shadow: 0 4px 6px rgba(0,0,0,0.1);
                z-index: 10000;
                max-width: 300px;
                animation: slideIn 0.3s ease-out;
            `;
            
            notification.innerHTML = `
                <div style="font-weight: bold; margin-bottom: 5px;">${title}</div>
                <div style="font-size: 14px;">${message}</div>
            `;
            
            document.body.appendChild(notification);
            
            setTimeout(() => {
                notification.style.animation = 'slideOut 0.3s ease-out';
                setTimeout(() => {
                    notification.remove();
                }, 300);
            }, 3000);
            
        } catch (error) {
            console.error('显示通知失败:', error);
        }
    }
    
    // 获取用户设置（从chrome.storage.sync中读取）
    // 获取用户设置（完全照搬AliExpress）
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
                throw new Error('Token未设置');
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
    
    // 获取用于JSON展示的商品数据（与saveToDatabase完全一致）
    async getProductDataForJson() {
        try {
            console.log('📄 开始获取商品数据用于JSON下载...');
            
            const productData = await this.scrapeData();
            const userSettings = await this.getUserSettings();
            
            if (!userSettings.userToken) {
                throw new Error('Token未设置,请在扩展选项中设置用户Token');
            }
            
            if (!userSettings.categoryId) {
                throw new Error('商品类型未选择,请在下拉框中选择商品类型');
            }
            
            const userId = await this.getUserIdByToken(userSettings.userToken);
            
            // 从 metafields 中提取原价（与saveToDatabase完全一致）
            const originalPrice = productData.metafields?.original_price || productData.price || 0;
            
            console.log('📊 JSON数据 - price:', productData.price, 'original_price:', originalPrice);
            
            // 使用与saveToDatabase完全相同的格式化逻辑
            const jsonData = {
                title: productData.title || '',
                handle: productData.handle || 'default-handle',
                body_html: productData.body_html || '',
                vendor: productData.vendor || 'Temu',
                domain: productData.domain || 'www.temu.com',
                platform: productData.platform || 5,
                cid: parseInt(userSettings.categoryId),
                price: parseFloat(productData.price) || 0,
                original_price: parseFloat(originalPrice) || parseFloat(productData.price) || 0,
                user_id: userId,
                task_id: 0,
                type: 4,
                images: this.formatImages(productData.images || []),
                options: this.formatOptions(productData.options || []),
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
                    scraper_name: 'Temu_scraper',
                    extraction_date: new Date().toISOString(),
                    category_name: userSettings.categoryName || '未选择'
                }
            };
            
            console.log('📄 JSON数据准备完成:', jsonData);
            console.log('  - cid:', jsonData.cid);
            console.log('  - user_id:', jsonData.user_id);
            console.log('  - price:', jsonData.price);
            console.log('  - original_price:', jsonData.original_price);
            
            return jsonData;
        } catch (error) {
            console.error('获取JSON数据失败:', error);
            throw error;
        }
    }
}

// 初始化爬虫
console.log('⚙️ 正在初始化 TemuProductScraper...');
const scraper = new TemuProductScraper();
console.log('✅ TemuProductScraper 初始化完成!', scraper);
