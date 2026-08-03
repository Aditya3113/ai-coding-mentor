// background.js

chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch((error) => console.error("Error setting panel behavior:", error));

// --- UNIFIED MESSAGE LISTENER ---
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    
    // 1. Existing Tracker Logic
    if (request.action === "PROBLEM_SOLVED") {
        chrome.storage.local.get(['solvedProblems'], (result) => {
            let solved = result.solvedProblems || [];
            
            if (!solved.includes(request.title)) {
                solved.push(request.title);
                chrome.storage.local.set({ solvedProblems: solved });
                console.log("AI Coding Mentor: Successfully synced solution for:", request.title);
            }
        });
    } 
    
    // 2. New GitHub Push Logic
    else if (request.action === "PUSH_TO_GITHUB") {
        // We added a .catch() here so if the API engine completely crashes, 
        // it still sends a response back to the UI to un-freeze the button.
        pushToGitHub(request.payload)
            .then(sendResponse)
            .catch((err) => sendResponse({ success: false, error: err.toString() }));
            
        return true; // Keeps the message channel open for the async response
    }
    
    return true; 
});

// --- GITHUB API ENGINE ---
async function pushToGitHub({ title, code, filename, notes }) {
    // We read from 'local' here because main.js downloads the Firebase data 
    // into local storage for high-speed access!
    const storage = await chrome.storage.local.get(['githubToken', 'githubRepo']);
    const token = storage.githubToken;
    const repoName = storage.githubRepo || "LeetCode-Solutions";

    if (!token) {
        return { success: false, error: "GitHub token is missing. Please configure it in the extension settings." };
    }

    try {
        // 1. Authenticate and get the GitHub Username
        const userRes = await fetch('https://api.github.com/user', {
            headers: { 'Authorization': `token ${token}` }
        });
        
        if (!userRes.ok) throw new Error("Invalid GitHub Token. Please check your settings.");
        const userData = await userRes.json();
        const username = userData.login;

        // 2. Format the file content
        const formattedNotes = notes ? `\n/*\nAuthor Notes:\n${notes}\n*/\n\n` : "\n\n";
        const finalContent = `// Problem: ${title}${formattedNotes}${code}`;
        
        // Base64 Encode (UTF-8 safe for special characters)
        const base64Content = btoa(unescape(encodeURIComponent(finalContent)));
        const url = `https://api.github.com/repos/${username}/${repoName}/contents/${filename}`;

        // 3. Check if file already exists (to get its SHA hash for updating)
        const getFileRes = await fetch(url, { headers: { 'Authorization': `token ${token}` } });
        let sha = null;
        if (getFileRes.ok) {
            const fileData = await getFileRes.json();
            sha = fileData.sha;
        }

        // 4. Push the code
        const body = {
            message: `Add solution for ${title}`,
            content: base64Content
        };
        if (sha) body.sha = sha; // Required by GitHub if overwriting an existing file

        const pushRes = await fetch(url, {
            method: 'PUT',
            headers: {
                'Authorization': `token ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(body)
        });

        if (pushRes.ok) {
            return { success: true };
        } else {
            const errorData = await pushRes.json();
            return { success: false, error: errorData.message || "Failed to push to GitHub." };
        }

    } catch (error) {
        return { success: false, error: error.toString() };
    }
}