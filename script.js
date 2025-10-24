document.addEventListener('DOMContentLoaded', () => {
    const ttsIcon = document.getElementById('tts-icon');
    
    // Selector for the entire page container (used by the main icon)
    const PAGE_CONTAINER_SELECTOR = '.pf'; 
    
    // Selector for individual text blocks (used for click-to-read)
    const TEXT_BLOCK_SELECTOR = '.t'; 

    // Check for browser support
    if (!('speechSynthesis' in window)) {
        ttsIcon.textContent = "TTS Not Supported";
        ttsIcon.style.color = "red";
        return;
    }

    let isReading = false;
    let isPaused = false;
    let utterance = null;
    let isReadingFullPage = false; 
    
    // NEW FLAG: Prevents new block clicks from starting a new utterance until the current one finishes.
    let isBlockReading = false; 

    // ----------------------------------------------------------------------
    // --- UTILITY FUNCTIONS ---
    // ----------------------------------------------------------------------

    function getCurrentPageElement() {
        // Finds the most visible page container for full-page reading
        const pageElements = document.querySelectorAll(PAGE_CONTAINER_SELECTOR);
        let closestPage = null;
        let minDistance = Infinity;
        
        for (const page of pageElements) {
            const rect = page.getBoundingClientRect();
            if (rect.bottom > 0 && rect.top < window.innerHeight) { 
                const distance = Math.abs(rect.top); 
                if (distance < minDistance) {
                    minDistance = distance;
                    closestPage = page;
                }
            }
        }
        return closestPage || document.body;
    }

    function getBookText(element) {
        let text = [];
        
        if (element && element.textContent && element.matches(TEXT_BLOCK_SELECTOR)) {
            // Text for single clicked block
            text.push(element.textContent);
        } else {
            // Text for full page
            element = getCurrentPageElement();
            function extractText(node) {
                if (node.nodeType === Node.TEXT_NODE && node.textContent.trim().length > 0) {
                    if (node.parentElement && node.parentElement.id !== 'tts-icon') {
                        text.push(node.textContent.trim());
                    }
                } else if (node.nodeType === Node.ELEMENT_NODE) {
                    if (node.tagName === 'SCRIPT' || node.tagName === 'STYLE' || node.id === 'tts-icon' || node.id === 'sidebar') {
                        return;
                    }
                    for (let child of node.childNodes) {
                        extractText(child);
                    }
                }
            }
            extractText(element);
        }

        return text.join(' ').replace(/[\n\r\t\s]{2,}/g, ' ');
    }
    
    function resetReadingState() {
        isReading = false;
        isPaused = false;
        utterance = null;
        isReadingFullPage = false;
        isBlockReading = false; // Reset block reading flag
        ttsIcon.textContent = '🔊';
        ttsIcon.setAttribute('aria-label', 'Read Aloud');
    }

    // ----------------------------------------------------------------------
    // --- CORE TTS CONTROL ---
    // ----------------------------------------------------------------------

    function speak(textToRead, isFullPage) {
        // Always cancel any previous speech before starting a new one
        window.speechSynthesis.cancel();
        resetReadingState(); // Reset state completely

        if (textToRead.length < 1) {
            return;
        }

        isReadingFullPage = isFullPage;
        isBlockReading = !isFullPage; // Set flag if reading a block

        utterance = new SpeechSynthesisUtterance(textToRead);
        
        utterance.onstart = () => {
            isReading = true;
            isPaused = false;
            if (isReadingFullPage) {
                // Only change icon for full-page reading (block reading is temporary)
                ttsIcon.textContent = '⏸️'; 
                ttsIcon.setAttribute('aria-label', 'Pause Reading');
            }
        };

        utterance.onend = () => {
            resetReadingState();
        };
        
        utterance.onerror = (event) => {
            console.error('SpeechSynthesisUtterance.onerror', event.error);
            resetReadingState();
        };
        
        utterance.rate = 1.0; 
        utterance.pitch = 1.0; 

        window.speechSynthesis.speak(utterance);
    }

    function togglePauseResume() {
        // Only allow pause/resume on full-page reading mode (controlled by the main icon)
        if (!isReading || !isReadingFullPage) return; 
        
        if (isPaused) {
            window.speechSynthesis.resume();
            isPaused = false;
            ttsIcon.textContent = '⏸️';
            ttsIcon.setAttribute('aria-label', 'Pause Reading');
        } else {
            window.speechSynthesis.pause();
            isPaused = true;
            ttsIcon.textContent = '▶️';
            ttsIcon.setAttribute('aria-label', 'Resume Reading');
        }
    }
    
    function stopReading() {
        window.speechSynthesis.cancel();
        resetReadingState();
    }

    // ----------------------------------------------------------------------
    // --- EVENT LISTENERS ---
    // ----------------------------------------------------------------------

    // 1. Click on the main icon for full page reading (or pause/resume)
    ttsIcon.addEventListener('click', () => {
        if (!isReading) {
            // Start reading the entire visible page
            speak(getBookText(getCurrentPageElement()), true);
        } else {
            // Pause/Resume if already reading a full page
            togglePauseResume();
        }
    });

    ttsIcon.addEventListener('dblclick', (e) => {
        e.preventDefault(); 
        stopReading();
    });
    
    // 2. Click on the text content for block-level reading and interruption
    document.addEventListener('click', (event) => {
        // Ignore clicks on the icon
        if (event.target.closest('#tts-icon')) {
            return;
        }
        
        const blockElement = event.target.closest(TEXT_BLOCK_SELECTOR);
        
        if (blockElement) {
            // --- INTERRUPTION LOGIC ---
            if (isBlockReading) {
                // If a block is currently reading, the click acts as an immediate STOP.
                stopReading();
                return; // Stop and do not start a new speech
            }
            
            if (isReadingFullPage) {
                 // If the user clicks a block while reading the full page, stop it.
                 stopReading();
            }

            // --- START NEW BLOCK READING ---
            const textToRead = getBookText(blockElement);
            speak(textToRead, false);
        }
    });
});