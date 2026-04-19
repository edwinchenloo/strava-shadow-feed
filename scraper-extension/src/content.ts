/**
 * Strava Shadow Scraper - content.ts
 * Scrapes activity IDs and metadata from the Strava Dashboard.
 */

interface ActivityData {
    id: string;
    title: string;
    athlete: string;
    scrapedAt: string;
}

const processedActivityIds = new Set<string>();

/**
 * Extracts activity information from the current page.
 */
function scrapeActivities() {
    // 1. Find all links that look like activity links
    const links = document.querySelectorAll('a[href*="/activities/"]');
    
    if (links.length === 0) return;

    links.forEach(link => {
        const href = link.getAttribute('href');
        if (!href) return;

        // 2. Extract the ID (match /activities/12345678)
        const match = href.match(/\/activities\/(\d+)/);
        if (!match || !match[1]) return;

        const activityId = match[1];
        if (processedActivityIds.has(activityId)) return;

        // 3. Robust Metadata Extraction
        // Find the "card" container - look for the parent that contains both this link and likely an athlete link
        const card = link.closest('div[class*="Activity"], div[class*="Card"], [data-testid="activity-card"], .feed-entry, li');

        let title = link.textContent?.trim() || 'Unknown Activity';
        let athlete = 'Unknown Athlete';

        if (card) {
            // A. Search for athlete link in the same card
            const athleteLink = card.querySelector('a[href*="/athletes/"]');
            if (athleteLink) {
                athlete = athleteLink.textContent?.trim() || athlete;
            }

            // B. If title is still just the ID or empty, try a better selector
            if (title === activityId || title === 'Unknown Activity') {
                const titleEl = card.querySelector('[data-testid="activity-name"], .entry-title, h3, h4');
                if (titleEl) title = titleEl.textContent?.trim() || title;
            }
        }

        // Clean up common issues:
        // - If title is empty or just whitespace
        if (!title || title.length < 2) title = 'Untitled Activity';
        // - Strip " - " if athlete name is often prepended
        athlete = athlete.replace(/\s+-\s+$/, '');

        const data: ActivityData = {
            id: activityId,
            title,
            athlete,
            scrapedAt: new Date().toISOString()
        };

        processedActivityIds.add(activityId);
        console.log(`[Strava Scraper] ✅ Found: ${activityId} | ${athlete} | ${title}`);
        
        saveActivityData(data);
    });
}

/**
 * Sends or stores the scraped data.
 */
function saveActivityData(data: ActivityData) {
    if (typeof chrome !== 'undefined' && chrome.storage) {
        chrome.storage.local.set({ [`activity_${data.id}`]: data });
    }
}

// Initial scrape
console.log("[Strava Scraper] Initializing Enhanced Scraper...");
scrapeActivities();

// Debounced observer
let timeoutId: number | null = null;
const observer = new MutationObserver((mutations) => {
    if (timeoutId) window.clearTimeout(timeoutId);
    timeoutId = window.setTimeout(() => {
        scrapeActivities();
    }, 1000);
});

observer.observe(document.body, {
    childList: true,
    subtree: true
});

console.log("[Strava Scraper] Observer active.");
