document.addEventListener('DOMContentLoaded', function() {
    const chatInput = document.getElementById('chat-input');
    const sendButton = document.getElementById('send-button');
    const chatMessages = document.getElementById('chat-messages');
    const emptyState = document.getElementById('empty-state');
    const promptTags = document.querySelectorAll('.prompt-tag');
    const now = new Date();

    // 加载示例问题
    function loadExamplePrompts() {
        fetch('/api/ai/example-prompts')
            .then(response => response.json())
            .then(data => {
                if (data.success && data.prompts) {
                    const container = document.querySelector('.prompt-examples');
                    if (container) {
                        container.innerHTML = ''; // 清空现有内容
                        data.prompts.forEach(p => {
                            const tag = document.createElement('span');
                            tag.className = 'prompt-tag';
                            tag.dataset.prompt = p.prompt;
                            tag.innerHTML = `<i class="${p.icon}"></i> ${p.prompt}`;
                            tag.addEventListener('click', () => sendPrompt(p.prompt));
                            container.appendChild(tag);
                        });
                    }
                }
            })
            .catch(error => console.error('加载示例问题失败:', error));
    }

    // 发送消息函数
    function sendMessage(message) {
        // 确保message是字符串类型并去除首尾空格
        message = String(message || '').trim();
        if (!message) return;

        // 隐藏空状态
        if (emptyState) {
            emptyState.style.display = 'none';
        }

        // 添加用户消息
        addUserMessage(message);

        // 显示加载状态
        const loadingMessage = addLoadingMessage();

        // 调用API获取AI响应
        fetch('/api/ai/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                message: message
            })
        })
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP错误! 状态码: ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            // 移除加载状态
            if (loadingMessage) {
                chatMessages.removeChild(loadingMessage);
            }

            if (data.success) {
                addAIMessage(data.message);
            } else {
                addErrorMessage(`获取响应失败: ${data.error || "请稍后再试"}`);
            }

            // 滚动到底部
            scrollToBottom();
        })
        .catch(error => {
            // 移除加载状态
            if (loadingMessage) {
                chatMessages.removeChild(loadingMessage);
            }

            addErrorMessage(`网络请求失败: ${error.message}`);
            scrollToBottom();
        });

        // 清空输入框
        chatInput.value = '';
    }

    // 添加用户消息
    function addUserMessage(message) {
        const messageElement = document.createElement('div');
        messageElement.className = 'message user-message';
        messageElement.innerHTML = `
            <div class="message-meta">
                <div class="avatar user-avatar">U</div>
                <div class="timestamp">${formatTime(now)}</div>
            </div>
            <div class="message-content">${message}</div>
        `;
        chatMessages.appendChild(messageElement);
    }

    // 添加AI消息
    function addAIMessage(message) {
        const messageElement = document.createElement('div');
        messageElement.className = 'message ai-message';
        // 使用marked.js渲染Markdown
        const renderedMessage = marked.parse(message);
        messageElement.innerHTML = `
            <div class="message-meta">
                <div class="avatar ai-avatar">AI</div>
                <div class="timestamp">${formatTime(new Date())}</div>
            </div>
            <div class="message-content">${renderedMessage}</div>
        `;
        chatMessages.appendChild(messageElement);

        // 使用 KaTeX 渲染数学公式
        renderMathInElement(messageElement, {
            delimiters: [
                {left: '$$', right: '$$', display: true},
                {left: '$', right: '$', display: false},
                {left: '\\(', right: '\\)', display: false},
                {left: '\\[', right: '\\]', display: true}
            ],
            throwOnError: false
        });
    }

    // 添加加载消息
    function addLoadingMessage() {
        const loadingElement = document.createElement('div');
        loadingElement.className = 'loading-message';
        loadingElement.innerHTML = `
            <div class="spinner"></div>
            <span>正在分析数据...</span>
        `;
        chatMessages.appendChild(loadingElement);
        return loadingElement;
    }

    // 添加错误消息
    function addErrorMessage(message) {
        const errorElement = document.createElement('div');
        errorElement.className = 'message error-message';
        errorElement.innerHTML = `
            <i class="fas fa-exclamation-triangle"></i>
            ${message}
        `;
        chatMessages.appendChild(errorElement);
    }

    // 发送预设提示的函数
    function sendPrompt(prompt) {
        chatInput.value = prompt;
        sendButton.click();
    }

    // 滚动到底部
    function scrollToBottom() {
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    // 格式化时间
    function formatTime(date) {
        const hours = date.getHours().toString().padStart(2, '0');
        const minutes = date.getMinutes().toString().padStart(2, '0');
        return `${hours}:${minutes}`;
    }

    // 绑定事件
    sendButton.addEventListener('click', function() {
        sendMessage(chatInput.value);
    });

    chatInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            sendMessage(chatInput.value);
        }
    });

    promptTags.forEach(tag => {
        const prompt = tag.dataset.prompt;
        tag.addEventListener('click', function() {
            sendPrompt(prompt);
        });

        tag.addEventListener('mouseenter', function() {
            this.style.transform = 'translateY(-2px)';
        });

        tag.addEventListener('mouseleave', function() {
            this.style.transform = 'translateY(0)';
        });
    });

    // 初始化
    loadExamplePrompts();
});