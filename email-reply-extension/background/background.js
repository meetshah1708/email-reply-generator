// Background script for Email Reply Extension - implemented as a service worker

// Service worker activation
chrome.runtime.onInstalled.addListener(() => {
  console.log('Email Reply Extension installed');
});

// Listen for messages from content scripts or popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Handle message to generate reply
  if (message.action === 'generateReply' && message.emailContent) {
    console.log('Background script received generate reply request');
    
    // Get the API endpoint from storage or use default
    chrome.storage.sync.get(['apiUrl'], (result) => {
      const apiUrl = result.apiUrl || 'http://localhost:8080';
      
      // Call the API to generate a reply
      fetch(`${apiUrl}/api/generate-reply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          emailContent: message.emailContent,
          tone: message.tone || 'professional'
        })
      })
      .then(response => {
        if (!response.ok) {
          throw new Error(`HTTP error! Status: ${response.status}`);
        }
        return response.json();
      })
      .then(data => {
        // Send the generated reply back to the content script
        sendResponse({ 
          success: true, 
          replyText: data.generatedReply
        });
      })
      .catch(error => {
        console.error('Error generating reply:', error);
        sendResponse({ 
          success: false, 
          error: error.message || 'Failed to generate reply'
        });
      });
    });
    
    return true; // Required to use sendResponse asynchronously
  }
  
  // Handle other message types as needed
  return false;
});

// Handle commands (keyboard shortcuts)
chrome.commands.onCommand.addListener((command) => {
  if (command === 'generate-reply') {
    // Send message to the active tab's content script
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { action: 'generateReply' });
      }
    });
  }
});

// Context menu integration for right-click options
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'generate-email-reply',
    title: 'Generate Email Reply',
    contexts: ['editable']
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'generate-email-reply') {
    chrome.tabs.sendMessage(tab.id, { action: 'generateReply' });
  }
});

// No self.clients.claim() or registration calls needed,
// Chrome handles service worker registration automatically
// based on the manifest.json configuration