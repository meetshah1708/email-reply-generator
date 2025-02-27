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
            console.log('Sending email content:', emailContent); // Debug log

            const response = await fetch('http://localhost:8080/api/generate-reply', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                },
                body: JSON.stringify({
                    content: emailContent,
                    tone: "professional"
                })
            });

            console.log('Response status:', response.status); // Debug log

            if (!response.ok) {
                const errorText = await response.text();
                console.error('API Error Response:', errorText); // Debug log
                throw new Error(`API Request Failed: ${response.status} - ${errorText}`);
            }

            const responseText = await response.text();
            console.log('Raw API Response:', responseText); // Debug log

            let data;
            try {
                data = JSON.parse(responseText);
            } catch (e) {
                console.error('JSON Parse Error:', e); // Debug log
                throw new Error('Invalid JSON response from API');
            }

            console.log('Parsed API Response:', data); // Debug log

            if (!data || !data.generatedReply) {
                console.error('Unexpected response structure:', data); // Debug log
                throw new Error('No reply text found in API response');
            }

            const composeBox = document.querySelector('[role="textbox"][g_editable="true"]') ||
                             document.querySelector('[role="textbox"]') ||
                             document.querySelector('[contenteditable="true"]');

            if (!composeBox) {
                throw new Error('Compose box not found');
            }

            console.log('Found compose box, inserting reply...'); // Debug log
            
            // Clear existing content
            composeBox.innerHTML = '';
            
            // Insert new content
            composeBox.focus();
            document.execCommand('insertText', false, data.generatedReply);
            
            // Fallback if execCommand doesn't work
            if (!composeBox.textContent) {
                composeBox.innerHTML = data.generatedReply;
                composeBox.dispatchEvent(new Event('input', { bubbles: true }));
            }

            console.log('Reply inserted successfully'); // Debug log

        } catch (error) {
            console.error('Error details:', error);
            alert(`Failed to generate reply: ${error.message}`);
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