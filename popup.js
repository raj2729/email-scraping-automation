const statusEl = document.getElementById("status");

document
    .getElementById("copyApolloNamesEmails")
    .addEventListener("click", async () => {
        runScriptOnPage(
            extractApolloNamesEmails,
            "Apollo first names & emails"
        );
    });

document
    .getElementById("copyPBTeamNamesEmails")
    .addEventListener("click", async () => {
        runScriptOnPage(
            extractTeamNamesEmails,
            "PitchBook Team names & emails"
        );
    });

async function runScriptOnPage(fn, label) {
    let [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    chrome.scripting.executeScript(
        {
            target: { tabId: tab.id },
            func: fn,
        },
        (results) => {
            if (chrome.runtime.lastError) {
                console.error(
                    "Error injecting script:",
                    chrome.runtime.lastError.message
                );
                statusEl.innerText = `❌ ${label} script failed.`;
                return;
            }

            const output = results[0].result || [];
            console.log(`📋 ${label}:`, output);

            if (output.length === 0) {
                statusEl.innerText = `⚠️ No ${label.toLowerCase()} found.`;
                return;
            }

            const formatted = output.join("\n");
            navigator.clipboard
                .writeText(formatted)
                .then(() => {
                    statusEl.innerText = `${label} copied to clipboard!`;
                })
                .catch((err) => {
                    console.error("Clipboard error:", err);
                    statusEl.innerText = `❌ Failed to copy ${label.toLowerCase()}.`;
                });
        }
    );
}

async function extractTeamNamesEmails() {
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    const extractFromPage = () => {
        const teamSection = document.getElementById("executives");
        const rows = teamSection.querySelectorAll("tbody tr.table__row_body");
        const entries = [];

        rows.forEach((row) => {
            const nameAnchor = row.querySelector(
                "td:first-child a[href*='/profile/']"
            );
            const emailAnchor = row.querySelector("a[href^='mailto:']");
            if (nameAnchor && emailAnchor) {
                const fullName = nameAnchor.textContent.trim();
                const firstName = fullName.split(" ")[0];
                const email = emailAnchor
                    .getAttribute("href")
                    .replace("mailto:", "")
                    .trim();
                entries.push(`${firstName}\t${email}`);
            }
        });

        return entries;
    };

    const allEntries = [];
    let isFirstPage = true;

    while (true) {
        if (!isFirstPage) {
            const nextButton = document.querySelector(
                "nav[aria-label='Pagination'] .pagination__next button"
            );

            if (!nextButton || nextButton.disabled) break;

            nextButton.click();
            await sleep(1500); // wait for next page to load
        }

        allEntries.push(...extractFromPage());
        isFirstPage = false;
    }

    return allEntries;
}

function extractApolloNamesEmails() {
    const rows = document.querySelectorAll('[data-testid="contact-name-cell"]');
    const results = [];

    rows.forEach((row) => {
        const nameAnchor = row.querySelector('a[href*="/contacts/"]');
        const emailSpan = row
            .closest('[role="row"]')
            ?.querySelector('[data-testid="EditableEmailCell__link"] span');

        if (nameAnchor && emailSpan) {
            const fullName = nameAnchor.textContent.trim();
            const firstName = fullName.split(" ")[0];
            const email = emailSpan.textContent.trim();

            if (email && email.includes("@")) {
                results.push(`${firstName}\t${email}`);
            }
        }
    });

    return results;
}
