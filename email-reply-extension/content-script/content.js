// content.js - Content script for Email Reply Extension

// Global variables
let apiEndpoint = 'http://localhost:8080/api/generate-reply';

// Wait for the DOM to be fully loaded
document.addEventListener('DOMContentLoaded', function() {
    console.log('Email Reply Extension content script loaded');
    
    // Initialize the extension functionality
    initEmailReplyExtension();
});

// Listen for messages from popup or background script - with improved error handling
chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
  try {
    console.log("Content script received message:", request.action);
    
    if (request.action === 'generateReply') {
      // Wrap in try/catch to prevent uncaught exceptions
      try {
        const composeWindow = findComposeWindow();
        if (composeWindow) {
          const emailBody = getEmailContent(composeWindow);
          // Show tone selector to initiate reply generation
          showToneSelector(composeWindow, emailBody);
          sendResponse({ success: true });
        } else {
          console.warn("No compose window found when generate reply requested");
          sendResponse({ success: false, error: 'No compose window found' });
        }
      } catch (err) {
        console.error("Error handling generateReply message:", err);
        sendResponse({ success: false, error: err.message });
      }
      return true; // Keep message channel open for async response
    }
    
    if (request.action === 'testApiConnection') {
      testApiConnection(request.apiUrl)
        .then(() => {
          sendResponse({ success: true });
        })
        .catch(error => {
          console.error("API connection test failed:", error);
          sendResponse({ success: false, error: error.message });
        });
      return true; // Required for async response
    }
  } catch (err) {
    console.error("Error in message listener:", err);
    sendResponse({ success: false, error: "Extension error: " + err.message });
    return true;
  }
});

/**
 * Initializes the Email Reply Extension functionality
 */
function initEmailReplyExtension() {
    // Listen for relevant elements in the email page
    setupEmailDetection();
    
    // Set up message listener for communication with background script
    setupMessageListener();
}

/**
 * Sets up detection for email elements on the page
 */
function setupEmailDetection() {
    // This is a basic implementation that would need to be customized
    // based on the specific email service(s) you're targeting (Gmail, Outlook, etc.)
    
    // Example: Monitor for compose windows or reply buttons
    const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
            if (mutation.addedNodes && mutation.addedNodes.length > 0) {
                checkForEmailElements();
            }
        });
    });
    
    // Start observing the document with the configured parameters
    observer.observe(document.body, { childList: true, subtree: true });
    
    // Also check immediately in case elements are already present
    checkForEmailElements();
}

/**
 * Checks for email interface elements and attaches extension functionality
 */
function checkForEmailElements() {
    // Example implementation - detect reply areas or compose windows
    // This would need to be customized for the specific email service
    
    // For Gmail-like interfaces:
    const replyButtons = document.querySelectorAll('[role="button"][aria-label*="Reply"]');
    const composeAreas = document.querySelectorAll('.compose-area, [role="textbox"]');
    
    replyButtons.forEach(button => {
        // Only add listeners to buttons that don't already have our listeners
        if (!button.dataset.emailReplyExtensionInitialized) {
            button.dataset.emailReplyExtensionInitialized = 'true';
            button.addEventListener('click', handleReplyButtonClick);
        }
    });
    
    composeAreas.forEach(area => {
        if (!area.dataset.emailReplyExtensionInitialized) {
            area.dataset.emailReplyExtensionInitialized = 'true';
            injectReplyHelperInterface(area);
        }
    });
}

/**
 * Handles click events on reply buttons
 * @param {Event} event - The click event
 */
function handleReplyButtonClick(event) {
    console.log('Reply button clicked');
    // Wait for the reply area to appear and then enhance it
    setTimeout(() => checkForEmailElements(), 500);
}

/**
 * Injects the reply helper interface near a compose area - with error handling
 * @param {Element} composeArea - The email compose area element
 */
function injectReplyHelperInterface(composeArea) {
  try {
    // Create a button for the email reply functionality
    const helperButton = document.createElement('button');
    helperButton.textContent = 'Generate Reply';
    helperButton.className = 'email-reply-extension-button';
    helperButton.style.cssText = `
        background-color: #4285f4;
        color: white;
        border: none;
        border-radius: 4px;
        padding: 8px 12px;
        margin: 5px;
        cursor: pointer;
    `;
    
    helperButton.addEventListener('click', (e) => {
      try {
        e.preventDefault();
        e.stopPropagation();
        
        // Get the email content we're replying to
        const emailContent = getEmailContent();
        
        // Request reply suggestions from the extension's background script
        chrome.runtime.sendMessage(
          { action: 'generateReply', emailContent: emailContent },
          (response) => {
            try {
              if (chrome.runtime.lastError) {
                console.error("Chrome runtime error:", chrome.runtime.lastError);
                return;
              }
              
              if (response && response.replyText) {
                insertReplyText(composeArea, response.replyText);
              } else {
                console.warn("Received empty response:", response);
              }
            } catch (err) {
              console.error("Error handling message response:", err);
            }
          }
        );
      } catch (err) {
        console.error("Error in button click handler:", err);
      }
    });
    
    // Insert the button near the compose area
    if (composeArea && composeArea.parentElement) {
      const parentElement = composeArea.parentElement;
      parentElement.insertBefore(helperButton, composeArea);
    } else {
      console.warn("Cannot inject helper interface - invalid compose area");
    }
  } catch (err) {
    console.error("Error injecting reply helper interface:", err);
  }
}

/**
 * Gets the content of the email being replied to
 * @returns {string} The email content
 */
function getEmailContent() {
    // This is a simplified implementation
    // In a real extension, you would need to extract the actual email content
    // based on the structure of the email service
    
    const emailElements = document.querySelectorAll('.email-content, .message-body');
    let emailContent = '';
    
    emailElements.forEach(element => {
        emailContent += element.textContent + '\n';
    });
    
    return emailContent || 'Unable to extract email content';
}

/**
 * Inserts the generated reply text into the compose area
 * @param {Element} composeArea - The email compose area element
 * @param {string} replyText - The generated reply text
 */
function insertReplyText(composeArea, replyText) {
    // Insert the text into the compose area
    // This would need to be adapted to the specific email service
    
    if (composeArea.isContentEditable) {
        composeArea.textContent = replyText;
    } else {
        composeArea.value = replyText;
    }
    
    // Focus the compose area to allow immediate editing
    composeArea.focus();
}

/**
 * Sets up listener for messages from the extension's background script
 */
function setupMessageListener() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message.action === 'insertReply') {
            const activeComposeArea = document.querySelector('[role="textbox"]:focus');
            
            if (activeComposeArea) {
                insertReplyText(activeComposeArea, message.replyText);
                sendResponse({ success: true });
            } else {
                sendResponse({ success: false, error: 'No active compose area found' });
            }
            return true; // Indicate we'll respond asynchronously
        }
    });
}

// Main function to generate and insert reply
async function generateAndInsertReply() {
  try {
    // 1. Extract email content
    const emailContent = extractEmailContent();
    if (!emailContent) {
      throw new Error('Could not extract email content');
    }

    // 2. Send to API for processing
    const response = await fetch(apiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email: emailContent })
    });

    if (!response.ok) {
      throw new Error(`API request failed with status ${response.status}`);
    }

    const data = await response.json();

    // 3. Insert the generated reply into Gmail compose box
    insertReplyIntoComposeBox(data.generatedReply);
    return true;
  } catch (error) {
    console.error('Error generating reply:', error);
    throw error;
  }
}

// Extract the content of the opened email
function extractEmailContent() {
  // Gmail DOM selectors may need to be adjusted based on Gmail's structure
  // This is a basic implementation that needs to be tested and refined
  const emailBody = document.querySelector('.a3s');
  
  if (emailBody) {
    return emailBody.innerText;
  }
  
  return null;
}

// Insert the generated reply text into Gmail's compose box
function insertReplyIntoComposeBox(replyText) {
  // Find Gmail's compose box
  // This is a simplified implementation and might need adjustments
  const composeBox = document.querySelector('[role="textbox"]');
  
  if (composeBox) {
    composeBox.innerHTML = replyText;
    return true;
  } else {
    // If compose box not found, try to click reply button first
    const replyButton = findReplyButton();
    if (replyButton) {
      replyButton.click();
      // Wait for compose box to appear
      setTimeout(() => {
        const newComposeBox = document.querySelector('[role="textbox"]');
        if (newComposeBox) {
          newComposeBox.innerHTML = replyText;
        }
      }, 1000);
      return true;
    }
    throw new Error('Could not find Gmail compose box');
  }
}

// Helper to find and click Gmail's reply button
function findReplyButton() {
  // This is a simplified implementation
  // Gmail's UI elements might have different selectors
  const buttons = document.querySelectorAll('div[role="button"]');
  for (let button of buttons) {
    if (button.textContent.toLowerCase().includes('reply')) {
      return button;
    }
  }
  return null;
}

// Function to find Gmail's compose window
function findComposeWindow() {
  // Try multiple selectors to increase robustness
  const selectors = [
    'div[role="dialog"][aria-label*="Compose"]',
    'div[role="dialog"][aria-label*="New Message"]',
    '.aAU', // Compose form container
    '.M9'   // Another compose window identifier
  ];
  
  for (const selector of selectors) {
    const element = document.querySelector(selector);
    if (element) return element;
  }
  
  return null;
}

// Function to find toolbar in compose window with improved selectors and retry logic
function findToolbar(composeWindow) {
  if (!composeWindow) return null;
  
  // Expanded set of selectors to find toolbar in different Gmail versions/modes
  const toolbarSelectors = [
    // Original selectors
    '.aB.gQ.pE', // Formatting toolbar
    '.oc.gU',    // Action buttons container
    '.aal',      // Another toolbar identifier
    '.adx',      // Alternative toolbar identifier
    'div[role="toolbar"]', // Generic toolbar role
    
    // Additional selectors for current Gmail versions
    '.btC',      // Bottom toolbar area in compose window
    '.bAK',      // Top action bar in compose window
    '.aDh',      // Common toolbar container
    '.aDj',      // Another toolbar variation
    '.aA5',      // Send button container (parent can be used as toolbar)
    'table[role="presentation"] tr:last-child td', // Table-based layout in some modes
    '[gh="cm"] > div > div > div:nth-child(3)' // Common structure path
  ];
  
  // Try all selectors
  for (const selector of toolbarSelectors) {
    const toolbar = composeWindow.querySelector(selector);
    if (toolbar) return toolbar;
  }
  
  // If no standard toolbar is found, try to find the send button and use its parent as toolbar
  const sendButton = composeWindow.querySelector('[role="button"][data-tooltip^="Send"], [role="button"][aria-label^="Send"]');
  if (sendButton) {
    // Walk up to find a suitable container
    let parent = sendButton.parentElement;
    for (let i = 0; i < 5 && parent; i++) {
      if (parent.childElementCount > 1) {
        return parent; // Use this as our toolbar if it has multiple children
      }
      parent = parent.parentElement;
    }
    
    // If we found the send button but no good parent, return the immediate parent as fallback
    return sendButton.parentElement;
  }
  
}

// Function to inject button into compose window with improved retry logic
function injectReplyButton(composeWindow) {
  if (!composeWindow) return false;
  
  // Check if button already exists
  if (composeWindow.querySelector('.ai-reply-button')) return true;
  
  // Find toolbar with retry logic
  let toolbar = findToolbar(composeWindow);
  
  if (!toolbar) {
    console.warn("Could not find toolbar in compose window, will retry");
    // We'll implement a retry approach instead of immediately failing
    return false;
  }
  
  // Create button with appropriate styling matching Gmail
  const aiButton = document.createElement('div');
  aiButton.className = 'ai-reply-button T-I J-J5-Ji aoO T-I-atl';
  aiButton.setAttribute('role', 'button');
  aiButton.innerHTML = `
    <div class="ai-button-content" style="display: flex; align-items: center;">
      <span class="ai-icon" style="margin-right: 5px;">🤖</span>
      <span>AI Reply</span>
    </div>
  `;
  
  // Add hover effect similar to Gmail buttons
  aiButton.style.cssText = `
    cursor: pointer;
    background-color: #1a73e8;
    color: white;
    border-radius: 4px;
    padding: 0 15px;
    height: 36px;
    display: flex;
    align-items: center;
    margin-right: 10px;
    font-family: 'Google Sans', Roboto, sans-serif;
    font-size: 14px;
    font-weight: 500;
    letter-spacing: 0.25px;
  `;
  
  // Add hover styles
  aiButton.addEventListener('mouseover', () => {
    aiButton.style.backgroundColor = '#1765cc';
    aiButton.style.boxShadow = '0 1px 2px 0 rgba(60,64,67,0.3), 0 1px 3px 1px rgba(60,64,67,0.15)';
  });
  
  aiButton.addEventListener('mouseout', () => {
    aiButton.style.backgroundColor = '#1a73e8';
    aiButton.style.boxShadow = 'none';
  });
  
  // Add click event listener
  aiButton.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    // Get the email content
    const emailBody = getEmailContent(composeWindow);
    
    // Show tone selector
    showToneSelector(composeWindow, emailBody);
  });
  
  // Insert the button at appropriate position
  try {
    if (toolbar.firstChild) {
      toolbar.insertBefore(aiButton, toolbar.firstChild);
    } else {
      toolbar.appendChild(aiButton);
    }
    console.log("Successfully injected AI Reply button");
    return true;
  } catch (error) {
    console.error("Error injecting button:", error);
    return false;
  }
}

// Function to show tone selector
function showToneSelector(composeWindow, emailBody) {
  // Remove any existing tone selector
  const existingSelector = document.querySelector('.tone-selector-container');
  if (existingSelector) {
    existingSelector.remove();
  }
  
  const tones = ['Professional', 'Friendly', 'Concise', 'Detailed'];
  
  // Create tone selector container styled like Gmail dropdowns
  const selectorContainer = document.createElement('div');
  selectorContainer.className = 'tone-selector-container';
  selectorContainer.style.cssText = `
    position: absolute;
    background: white;
    box-shadow: 0 2px 10px rgba(0,0,0,0.2);
    border-radius: 4px;
    padding: 8px 0;
    z-index: 1001;
    font-family: 'Google Sans', Roboto, sans-serif;
    min-width: 180px;
  `;
  
  // Add heading
  const heading = document.createElement('div');
  heading.textContent = 'Select tone for AI reply:';
  heading.style.cssText = `
    padding: 8px 16px;
    font-size: 14px;
    color: #202124;
    border-bottom: 1px solid #e8eaed;
    margin-bottom: 8px;
  `;
  selectorContainer.appendChild(heading);
  
  // Add tone buttons
  tones.forEach(tone => {
    const button = document.createElement('div');
    button.textContent = tone;
    button.style.cssText = `
      padding: 8px 16px;
      cursor: pointer;
      font-size: 14px;
      color: #202124;
    `;
    
    // Add hover effect
    button.addEventListener('mouseover', () => {
      button.style.backgroundColor = '#f5f5f5';
    });
    
    button.addEventListener('mouseout', () => {
      button.style.backgroundColor = 'transparent';
    });
    
    button.addEventListener('click', () => {
      generateReply(composeWindow, emailBody, tone);
      document.body.removeChild(selectorContainer);
    });
    
    selectorContainer.appendChild(button);
  });
  
  // Position and add to DOM
  document.body.appendChild(selectorContainer);
  
  // Position near the compose window
  const aiButton = composeWindow.querySelector('.ai-reply-button');
  if (aiButton) {
    const rect = aiButton.getBoundingClientRect();
    selectorContainer.style.top = `${rect.bottom + 5}px`;
    selectorContainer.style.left = `${rect.left}px`;
  } else {
    // Fallback positioning
    const rect = composeWindow.getBoundingClientRect();
    selectorContainer.style.top = `${rect.top + 50}px`;
    selectorContainer.style.left = `${rect.left + 50}px`;
  }
  
  // Close when clicking outside
  document.addEventListener('click', function closeSelector(e) {
    if (!selectorContainer.contains(e.target) && 
        !(composeWindow.querySelector('.ai-reply-button') && 
          composeWindow.querySelector('.ai-reply-button').contains(e.target))) {
      if (document.body.contains(selectorContainer)) {
        document.body.removeChild(selectorContainer);
      }
      document.removeEventListener('click', closeSelector);
    }
  });
}

// Function to generate AI reply with improved error handling
function generateReply(composeWindow, emailBody, tone) {
  // Create Gmail-style loading indicator
  const loadingOverlay = document.createElement('div');
  loadingOverlay.className = 'ai-loading-overlay';
  loadingOverlay.style.cssText = `
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(255, 255, 255, 0.8);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    z-index: 1000;
    border-radius: 8px;
  `;
  
  // Add spinner
  loadingOverlay.innerHTML = `
    <div class="spinner" style="border: 3px solid #f3f3f3; border-top: 3px solid #3498db; border-radius: 50%; width: 30px; height: 30px; animation: spin 1s linear infinite;"></div>
    <div style="margin-top: 15px; font-family: 'Google Sans', Roboto, sans-serif; font-size: 14px;">Generating AI reply...</div>
  `;
  
  // Add animation style if it doesn't exist
  if (!document.querySelector('style#ai-reply-animations')) {
    const style = document.createElement('style');
    style.id = 'ai-reply-animations';
    style.textContent = `
      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
    `;
    document.head.appendChild(style);
  }
  
  // Find the compose area container to position the loading overlay
  const composeAreaContainer = findComposeArea(composeWindow)?.parentElement;
  if (composeAreaContainer) {
    composeAreaContainer.style.position = 'relative';
    composeAreaContainer.appendChild(loadingOverlay);
  } else {
    // Fallback to append to compose window
    composeWindow.appendChild(loadingOverlay);
  }

  // Get API URL from storage or use default
  chrome.storage.sync.get(['apiUrl', 'retryAttempts'], (result) => {
    const apiUrl = result.apiUrl || 'http://localhost:8080';
    console.log("Using API URL:", apiUrl);
    const maxRetries = result.retryAttempts || 2; // Default to 2 retries
    
    // Function to remove loading overlay
    const removeLoadingOverlay = () => {
      if (composeAreaContainer && composeAreaContainer.contains(loadingOverlay)) {
        composeAreaContainer.removeChild(loadingOverlay);
      } else if (composeWindow.contains(loadingOverlay)) {
        composeWindow.removeChild(loadingOverlay);
      }
    };
    
    // Function to make API request with retry capability
    const makeApiRequestWithRetry = (attemptCount = 0) => {
      // Log the attempt for debugging
      console.log(`API request attempt ${attemptCount + 1} of ${maxRetries + 1}`);
      
      // Format the endpoint URL
      let endpoint = `${apiUrl}/api/generate-reply`;
      // Ensure the URL is properly formatted
      if (!endpoint.startsWith('http://') && !endpoint.startsWith('https://')) {
        endpoint = `http://${endpoint}`;
      }
      
      console.log("Making request to:", endpoint);
      
      // Validate email content
      const emailContent = emailBody || 'No email content found';
      if (emailContent.length < 5) {
        // Show error for insufficient content
        showNotification(composeWindow, 'Error: Insufficient email content to generate reply', 'error');
        removeLoadingOverlay();
        return;
      }
      
      // Create dummy response for testing if needed
      // Uncomment this code to bypass actual API calls during testing
      /*
      if (true) {
        setTimeout(() => {
          const dummyResponse = {
            generatedReply: "This is a dummy reply for testing purposes. " +
              "The API connection is being simulated while you debug the extension. " +
              "You would normally see an actual generated reply here based on your email content " +
              "and selected tone (" + tone + ")."
          };
          
          handleSuccessResponse(dummyResponse);
        }, 1500);
        return;
      }
      */
      
      // Make the API request with timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000); // 15 second timeout
      
      fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          emailContent: emailContent,
          tone: tone.toLowerCase()
        }),
        signal: controller.signal
      })
      .then(response => {
        clearTimeout(timeoutId); // Clear the timeout
        
        if (!response.ok) {
          throw new Error(`Server responded with status: ${response.status}`);
        }
        return response.json();
      })
      .then(data => {
        // Handle successful response
        handleSuccessResponse(data);
      })
      .catch(error => {
        console.error('Error generating reply:', error);
        
        // Handle different error types
        let errorMessage = 'Error generating AI reply. Please try again.';
        
        if (error.name === 'AbortError') {
          errorMessage = 'Request timed out. Please check your API server.';
        } else if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
          errorMessage = 'Network error. Check your API URL and server.';
        }
        
        // Retry logic
        if (attemptCount < maxRetries) {
          showNotification(composeWindow, `Retrying... (${attemptCount + 1}/${maxRetries})`, 'info');
          setTimeout(() => makeApiRequestWithRetry(attemptCount + 1), 1500);
        } else {
          // Show detailed error after all retries fail
          showNotification(composeWindow, errorMessage, 'error');
          
          // Log error details to console for debugging
          console.error('All retry attempts failed:', error);
          console.log('API URL used:', endpoint);
          console.log('Request payload:', {
            emailContent: emailContent.substring(0, 100) + '...',
            tone: tone
          });
          
          // Remove loading overlay after all retries
          removeLoadingOverlay();
        }
      });
    };
    
    // Helper function to handle successful response
    const handleSuccessResponse = (data) => {
      // Validate the response data
      if (!data || !data.generatedReply || data.generatedReply.trim() === '') {
        showNotification(composeWindow, 'Received empty response from server', 'error');
        removeLoadingOverlay();
        return;
      }
      
      // Insert generated reply into compose area
      const composeArea = findComposeArea(composeWindow);
      if (composeArea) {
        // Insert the reply
        composeArea.innerHTML = data.generatedReply;
        
        // Trigger input event to ensure Gmail registers the change
        composeArea.dispatchEvent(new Event('input', { bubbles: true }));
        
        // Focus on the compose area
        composeArea.focus();
        
        // Show success notification
        showNotification(composeWindow, 'AI reply generated successfully!', 'success');
      } else {
        showNotification(composeWindow, 'Could not find compose area to insert reply', 'error');
      }
      
      // Remove loading overlay
      removeLoadingOverlay();
    };
    
    // Start the API request process
    makeApiRequestWithRetry();
  });
}

// Function to show Gmail-style notification with improved styling
function showNotification(composeWindow, message, type = 'info') {
  // Remove any existing notification
  const existingNotification = document.querySelector('.ai-notification');
  if (existingNotification) {
    existingNotification.remove();
  }

  const notification = document.createElement('div');
  notification.className = 'ai-notification';
  
  // Style based on message type
  let backgroundColor = '#1a73e8'; // info (blue)
  let icon = '💬';
  
  if (type === 'error') {
    backgroundColor = '#d93025'; // red
    icon = '❌';
  } else if (type === 'success') {
    backgroundColor = '#0f9d58'; // green
    icon = '✓';
  } else if (type === 'warning') {
    backgroundColor = '#f4b400'; // yellow
    icon = '⚠️';
  }
  
  notification.style.cssText = `
    position: fixed;
    bottom: 24px;
    left: 50%;
    transform: translateX(-50%);
    background-color: ${backgroundColor};
    color: white;
    padding: 12px 16px;
    border-radius: 4px;
    font-family: 'Google Sans', Roboto, sans-serif;
    font-size: 14px;
    box-shadow: 0 2px 10px rgba(0,0,0,0.2);
    z-index: 2000;
    display: flex;
    align-items: center;
    min-width: 250px;
    max-width: 450px;
    animation: slideUpFade 0.3s forwards;
  `;
  
  notification.innerHTML = `
    <span style="margin-right: 10px; font-size: 16px;">${icon}</span>
    <span style="flex-grow: 1;">${message}</span>
    <span class="close-btn" style="cursor: pointer; padding: 0 5px;">×</span>
  `;
  
  // Add animation styles
  if (!document.querySelector('style#ai-notification-animations')) {
    const style = document.createElement('style');
    style.id = 'ai-notification-animations';
    style.textContent = `
      @keyframes slideUpFade {
        from { opacity: 0; transform: translate(-50%, 20px); }
        to { opacity: 1; transform: translate(-50%, 0); }
      }
      @keyframes fadeOut {
        from { opacity: 1; }
        to { opacity: 0; }
      }
    `;
    document.head.appendChild(style);
  }
  
  // Add to DOM
  document.body.appendChild(notification);
  
  // Add close button functionality
  const closeBtn = notification.querySelector('.close-btn');
  closeBtn.addEventListener('click', () => {
    notification.style.animation = 'fadeOut 0.3s forwards';
    setTimeout(() => {
      if (document.body.contains(notification)) {
        document.body.removeChild(notification);
      }
    }, 300);
  });
  
  // Auto-remove after 5 seconds for non-error messages
  if (type !== 'error') {
    setTimeout(() => {
      if (document.body.contains(notification)) {
        notification.style.animation = 'fadeOut 0.3s forwards';
        setTimeout(() => {
          if (document.body.contains(notification)) {
            document.body.removeChild(notification);
          }
        }, 300);
      }
    }, 5000);
  }
}

// Function to test API connection
function testApiConnection(apiUrl) {
  return new Promise((resolve, reject) => {
    // Format the endpoint URL
    let endpoint = `${apiUrl}/api/health`;
    if (!endpoint.startsWith('http://') && !endpoint.startsWith('https://')) {
      endpoint = `http://${endpoint}`;
    }
    
    // Set timeout to 5 seconds
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    
    fetch(endpoint, { 
      method: 'GET',
      signal: controller.signal
    })
    .then(response => {
      clearTimeout(timeoutId);
      if (response.ok) {
        resolve(true);
      } else {
        reject(new Error(`Server responded with status: ${response.status}`));
      }
    })
    .catch(error => {
      clearTimeout(timeoutId);
      reject(error);
    });
  });
}

// Listen for messages from popup or background script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'generateReply') {
    const composeWindow = findComposeWindow();
    if (composeWindow) {
      const emailBody = getEmailContent(composeWindow);
      // Show tone selector to initiate reply generation
      showToneSelector(composeWindow, emailBody);
      sendResponse({ success: true });
    } else {
      sendResponse({ success: false, error: 'No compose window found' });
    }
    return true; // Keep the message channel open for async response
  }
});

// Initialize observers for compose window with improved retry logic
function initializeObservers() {
  console.log("Initializing Gmail observers");
  
  // Retry counter and state for button injection
  let retryAttempts = 0;
  const MAX_RETRIES = 10;
  let checkComposeInterval = null;
  
  // Function to check and inject button with retry capability
  const checkAndInjectButton = () => {
    const composeWindow = findComposeWindow();
    
    if (composeWindow) {
      if (!composeWindow.querySelector('.ai-reply-button')) {
        console.log(`Attempt ${retryAttempts + 1} to inject button`);
        const success = injectReplyButton(composeWindow);
        
        if (!success && retryAttempts < MAX_RETRIES) {
          retryAttempts++;
          return; // Continue retrying on next interval
        } else if (success) {
          console.log("Successfully injected button after", retryAttempts, "retries");
          clearInterval(checkComposeInterval);
          retryAttempts = 0;
        } else {
          console.error("Failed to inject button after", MAX_RETRIES, "attempts");
          clearInterval(checkComposeInterval);
          retryAttempts = 0;
        }
      } else {
        // Button already exists
        clearInterval(checkComposeInterval);
        retryAttempts = 0;
      }
    } else {
      // No compose window found, nothing to do
      if (retryAttempts >= MAX_RETRIES) {
        console.log("No compose window found after", MAX_RETRIES, "attempts");
        clearInterval(checkComposeInterval);
        retryAttempts = 0;
      } else {
        retryAttempts++;
      }
    }
  };
  
  // Observer for tracking DOM changes to detect compose window
  const composeDomObserver = new MutationObserver((mutations) => {
    // Look for changes that might indicate a compose window appeared
    const relevantChanges = mutations.some(mutation => {
      // Check for dialog elements or compose-related attributes
      return Array.from(mutation.addedNodes).some(node => {
        if (node.nodeType === Node.ELEMENT_NODE) {
          const element = node;
          return element.getAttribute('role') === 'dialog' || 
                 element.querySelector('[role="dialog"]') ||
                 element.className.includes('compose');
        }
        return false;
      });
    });
    
    if (relevantChanges) {
      // Clear any existing interval
      if (checkComposeInterval) {
        clearInterval(checkComposeInterval);
      }
      
      // Reset retry counter
      retryAttempts = 0;
      
      // Start checking with delays to allow Gmail UI to fully render
      checkComposeInterval = setInterval(checkAndInjectButton, 500);
    }
  });
  
  // Start observing with optimal configuration
  composeDomObserver.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['role', 'aria-label', 'class']
  });
  
  // Check immediately and set up interval for initial page load
  checkAndInjectButton();
  if (!checkComposeInterval) {
    checkComposeInterval = setInterval(checkAndInjectButton, 500);
  }
  
  // Also check when hash changes (Gmail uses hash-based routing)
  window.addEventListener('hashchange', () => {
    console.log("URL hash changed, checking for compose window");
    
    // Clear any existing interval
    if (checkComposeInterval) {
      clearInterval(checkComposeInterval);
    }
    
    // Reset retry counter
    retryAttempts = 0;
    
    // Start checking with delays
    setTimeout(() => {
      checkComposeInterval = setInterval(checkAndInjectButton, 500);
    }, 300);
  });
  
  // Listen for custom event from background script
  window.addEventListener('ai_extension_check_compose', () => {
    console.log("Received check compose event from background script");
    
    // Clear any existing interval
    if (checkComposeInterval) {
      clearInterval(checkComposeInterval);
    }
    
    // Reset retry counter
    retryAttempts = 0;
    
    // Start checking with delays
    setTimeout(() => {
      checkComposeInterval = setInterval(checkAndInjectButton, 500);
    }, 500);
  });
}

// Main initialization
function initialize() {
  // Wait for Gmail to fully load
  if (document.readyState === 'complete') {
    initializeObservers();
  } else {
    window.addEventListener('load', initializeObservers);
  }
}

// Start initialization
initialize();