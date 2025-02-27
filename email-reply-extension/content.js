console.log("Email Writer Extension - Content Script Loaded");

function createAIButton() {
   const button = document.createElement('div');
   button.className = 'T-I J-J5-Ji aoO v7 T-I-atl L3';
   button.style.marginRight = '8px';
   button.innerHTML = 'AI Reply';
   button.setAttribute('role','button');
   button.setAttribute('data-tooltip','Generate AI Reply');
   return button;
}

function getEmailContent() {
    const selectors = [
        '.h7',
        '.a3s.aiL',
        '.gmail_quote',
        '[role="presentation"]'
    ];
    for (const selector of selectors) {
        const content = document.querySelector(selector);
        if (content) {
            return content.innerText.trim();
        }
        return '';
    }
}


function findComposeToolbar() {
    const selectors = [
        '.btC',
        '.aDh',
        '[role="toolbar"]',
        '.gU.Up'
    ];
    for (const selector of selectors) {
        const toolbar = document.querySelector(selector);
        if (toolbar) {
            return toolbar;
        }
        return null;
    }
}

function injectButton() {
    const existingButton = document.querySelector('.ai-reply-button');
    if (existingButton) existingButton.remove();

    const toolbar = findComposeToolbar();
    if (!toolbar) {
        console.log("Toolbar not found");
        return;
    }

    console.log("Toolbar found, creating AI button");
    const button = createAIButton();
    button.classList.add('ai-reply-button');

    button.addEventListener('click', async () => {
        try {
            button.innerHTML = 'Generating...';
            button.disabled = true;

            const emailContent = getEmailContent();
            const response = await fetch('http://localhost:8080/api/generate-reply', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'Origin': chrome.runtime.getURL(''),
                },
                mode: 'cors',
                body: JSON.stringify({
                    content: emailContent,
                    tone: "professional"
                })
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`API Request Failed: ${response.status} - ${errorText}`);
            }

            // Parse response and extract reply text
            const data = await response.json();
            console.log('API Response:', data); // Debug log
            
            // Extract the reply text properly
            const generatedReply = data.generatedReply || 
                                 (typeof data === 'object' && data.reply) || 
                                 (typeof data === 'string' ? data : null);

            if (!generatedReply) {
                throw new Error('No reply text found in API response');
            }

            const composeBox = document.querySelector('[role="textbox"][g_editable="true"]') ||
                             document.querySelector('[role="textbox"]') ||
                             document.querySelector('[contenteditable="true"]');

            if (composeBox) {
                composeBox.focus();
                // Insert text using more reliable method
                if (document.execCommand) {
                    document.execCommand('insertText', false, generatedReply);
                } else {
                    composeBox.textContent = generatedReply;
                    // Trigger input event to ensure Gmail registers the change
                    composeBox.dispatchEvent(new Event('input', { bubbles: true }));
                }
                console.log("Reply inserted successfully");
            } else {
                throw new Error('Compose box was not found');
            }
        } catch (error) {
            console.error('Error details:', error);
            if (error.message.includes('CORS')) {
                alert('CORS Error: Please ensure the API server is running and properly configured');
            } else {
                alert(`Failed to generate reply: ${error.message}`);
            }
        } finally {
            button.innerHTML = 'AI Reply';
            button.disabled = false;
        }
    });

    toolbar.insertBefore(button, toolbar.firstChild);
}

const observer = new MutationObserver((mutations) => {
    for(const mutation of mutations) {
        const addedNodes = Array.from(mutation.addedNodes);
        const hasComposeElements = addedNodes.some(node =>
            node.nodeType === Node.ELEMENT_NODE && 
            (node.matches('.aDh, .btC, [role="dialog"]') || node.querySelector('.aDh, .btC, [role="dialog"]'))
        );

        if (hasComposeElements) {
            console.log("Compose Window Detected");
            setTimeout(injectButton, 500);
        }
    }
});


observer.observe(document.body, {
    childList: true,
    subtree: true
});