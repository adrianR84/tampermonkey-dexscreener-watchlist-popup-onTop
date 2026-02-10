// ==UserScript==
// @name         DexScreener Watchlist Tokens Monitor
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  Reads watchlist data from DexScreener and sends to Python backend
// @author       You
// @match        https://dexscreener.com/*
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// ==/UserScript==

(function () {
  "use strict";

  // Configuration
  const PYTHON_SERVER_URL = "http://localhost:5000/api/watchlist";

  // DexScreener selectors
  const SELECTORS = {
    WATCHLIST_NAME: "a.chakra-link.custom-17zilpi",
    TABLE_ROW: "a.ds-dex-table-row",
    PRICE: ".ds-dex-table-row-col-price",
    PRICE_CHANGE_1H: ".ds-dex-table-row-col-price-change-h1",
    PRICE_CHANGE_6H: ".ds-dex-table-row-col-price-change-h6",
    PRICE_CHANGE_24H: ".ds-dex-table-row-col-price-change-h24",
    TOKEN_SYMBOL: ".ds-dex-table-row-base-token-symbol",
    TOKEN_NAME: ".ds-dex-table-row-base-token-name-text",
    TABLE: ".ds-dex-table",
  };

  // Store last known watchlist to avoid duplicates
  let lastWatchlistData = null;

  /**
   * Settings management
   */
  const SETTINGS = {
    // Default settings
    defaults: {
      enabled: true,
    },

    // Get a setting value
    get(key) {
      return GM_getValue(key, this.defaults[key]);
    },

    // Set a setting value
    set(key, value) {
      GM_setValue(key, value);
    },

    // Check if script is enabled
    isEnabled() {
      return this.get("enabled");
    },

    // Toggle script enabled state
    toggleEnabled() {
      const currentState = this.isEnabled();
      this.set("enabled", !currentState);
      return !currentState;
    },
  };

  /**
   * Register Tampermonkey menu commands
   */
  function registerMenuCommands() {
    // Toggle enable/disable command
    GM_registerMenuCommand(
      SETTINGS.isEnabled() ? "🔴 Disable Script" : "🟢 Enable Script",
      function () {
        const newState = SETTINGS.toggleEnabled();
        const status = newState ? "enabled" : "disabled";
        console.log(`📋 Script ${status}`);

        // Show notification
        showNotification(`Script ${status}`, newState ? "success" : "warning");

        // Re-register menu commands to update the text
        updateMenuCommands();

        // If disabled, stop monitoring
        if (!newState) {
          console.log("⏸️ Script disabled - stopping monitoring");
        } else {
          console.log("▶️ Script enabled - resuming monitoring");
          // Resume monitoring if enabled
          setTimeout(monitorWatchlist, 1000);
        }
      },
    );
  }

  /**
   * Update menu commands (re-register to update text)
   */
  function updateMenuCommands() {
    // Note: Tampermonkey doesn't provide a way to unregister menu commands
    // This function is a placeholder for potential future updates
    console.log("🔄 Menu commands updated");
  }

  /**
   * Show a simple notification
   */
  function showNotification(message, type = "info") {
    // Create a simple notification element
    const notification = document.createElement("div");
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      padding: 12px 20px;
      background: ${type === "success" ? "#4CAF50" : type === "warning" ? "#FF9800" : "#2196F3"};
      color: white;
      border-radius: 6px;
      font-family: Arial, sans-serif;
      font-size: 14px;
      z-index: 10000;
      box-shadow: 0 2px 10px rgba(0,0,0,0.2);
      transition: opacity 0.3s ease;
    `;
    notification.textContent = message;

    document.body.appendChild(notification);

    // Auto-remove after 3 seconds
    setTimeout(() => {
      notification.style.opacity = "0";
      setTimeout(() => {
        if (notification.parentNode) {
          notification.parentNode.removeChild(notification);
        }
      }, 300);
    }, 3000);
  }

  /**
   * Extract watchlist data from DexScreener page
   */
  function extractWatchlistData() {
    try {
      const watchlistItems = [];

      // Check if we're on a watchlist page
      const watchlistTable = document.querySelector(SELECTORS.TABLE);
      if (!watchlistTable) {
        console.log("No watchlist table found");
        return [];
      }

      // Get all table rows
      const tableRows = document.querySelectorAll(SELECTORS.TABLE_ROW);

      tableRows.forEach((row, index) => {
        try {
          // Extract token data using the specific selectors
          const tokenData = {
            index: index,
            symbol: "",
            name: "",
            price: "",
            change1h: "",
            change6h: "",
            change24h: "",
            href: "",
            timestamp: new Date().toISOString(),
          };

          // Extract token symbol
          const symbolElement = row.querySelector(SELECTORS.TOKEN_SYMBOL);
          if (symbolElement) {
            tokenData.symbol = symbolElement.textContent.trim();
          }

          // Extract token name
          const nameElement = row.querySelector(SELECTORS.TOKEN_NAME);
          if (nameElement) {
            tokenData.name = nameElement.textContent.trim();
          }

          // Extract price
          const priceElement = row.querySelector(SELECTORS.PRICE);
          if (priceElement) {
            // First check if there's a span with title (for very small prices < 0.0001)
            const priceSpan = priceElement.querySelector("span[title]");
            if (priceSpan && priceSpan.hasAttribute("title")) {
              // Extract price from span title attribute
              const titleText = priceSpan.getAttribute("title").trim();
              const titleMatch = titleText.match(/[$]?([\d,]+\.?\d*)/);
              if (titleMatch) {
                tokenData.price = titleMatch[1];
              }
            } else {
              // Fallback to regular text extraction
              const priceText = priceElement.textContent.trim();
              // Extract price value (handle formats like "$0.001234", "0.001234", etc.)
              const priceMatch = priceText.match(/[$]?([\d,]+\.?\d*)/);
              if (priceMatch) {
                tokenData.price = priceMatch[1];
              }
            }
          }

          // Extract 1H price change
          const change1hElement = row.querySelector(SELECTORS.PRICE_CHANGE_1H);
          if (change1hElement) {
            tokenData.change1h = change1hElement.textContent.trim();
          }

          // Extract 6H price change
          const change6hElement = row.querySelector(SELECTORS.PRICE_CHANGE_6H);
          if (change6hElement) {
            tokenData.change6h = change6hElement.textContent.trim();
          }

          // Extract 24H price change
          const change24hElement = row.querySelector(
            SELECTORS.PRICE_CHANGE_24H,
          );
          if (change24hElement) {
            tokenData.change24h = change24hElement.textContent.trim();
          }

          // Extract href from the row
          if (row && row.href) {
            tokenData.href = row.href;
          }

          // Only add if we have at least a symbol or price
          if (tokenData.symbol || tokenData.price) {
            watchlistItems.push(tokenData);
            // console.log("🔍 Token extracted:", tokenData);
          }
        } catch (error) {
          console.error("Error extracting row:", error);
        }
      });

      return watchlistItems;
    } catch (error) {
      console.error("Error extracting watchlist data:", error);
      return [];
    }
  }

  /**
   * Send data to Python backend
   */
  function sendToPython(data) {
    // console.log("📤 Sending data to Python:", data);
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: "POST",
        url: PYTHON_SERVER_URL,
        headers: {
          "Content-Type": "application/json",
        },
        data: JSON.stringify({
          watchlist: data,
          source: "dexscreener-tampermonkey",
          timestamp: new Date().toISOString(),
        }),
        onload: function (response) {
          if (response.status >= 200 && response.status < 300) {
            console.log(" Data sent successfully to Python backend");
            console.log(" Response:", response.responseText);
            resolve(response.responseText);
          } else {
            console.error(
              " Failed to send data:",
              response.status,
              response.responseText,
            );
            reject(
              new Error(`HTTP ${response.status}: ${response.responseText}`),
            );
          }
        },
        onerror: function (error) {
          console.error(" Network error:", error);
          reject(error);
        },
      });
    });
  }

  /**
   * Main monitoring function
   */
  async function monitorWatchlist() {
    // Check if script is enabled
    if (!SETTINGS.isEnabled()) {
      console.log("⏸️ Script is disabled - skipping monitoring");
      return;
    }

    try {
      const currentWatchlist = extractWatchlistData();

      console.log(`🔎 Found ${currentWatchlist.length} tokens in watchlist`);

      // Check if data has changed
      const currentDataString = JSON.stringify(currentWatchlist);
      if (currentDataString !== JSON.stringify(lastWatchlistData)) {
        console.log("🔄 Watchlist data changed, sending to Python...");
        await sendToPython(currentWatchlist);
        lastWatchlistData = currentWatchlist;
      } else {
        console.log(
          `⏸️ No changes detected in watchlist (${currentWatchlist.length} tokens)`,
        );
      }
    } catch (error) {
      console.error("❌ Error in monitorWatchlist:", error);
    }
  }

  /**
   * Setup DOM observer to watch for watchlist changes
   */
  function setupDOMObserver() {
    const observer = new MutationObserver(() => {
      // Check if script is enabled before processing
      if (!SETTINGS.isEnabled()) {
        console.log("⏸️ Script disabled - ignoring DOM changes");
        return;
      }

      console.log("🔄 DOM change detected, checking watchlist...");
      monitorWatchlist();
    });

    setTimeout(() => {
      const target = document.querySelector(SELECTORS.TABLE) || document.body;
      observer.observe(target, { childList: true, subtree: true });
      console.log(
        "👁️ DOM observer started on:",
        target === document.body ? "document.body" : "watchlist table",
      );
    }, 2000);
  }

  /**
   * Initialize the monitoring
   */
  function init() {
    console.log(" DexScreener Watchlist Monitor started");

    // Register menu commands
    registerMenuCommands();

    // Show initial status
    const enabled = SETTINGS.isEnabled();
    console.log(`📋 Script is ${enabled ? "enabled" : "disabled"}`);
    showNotification(
      `Script ${enabled ? "enabled" : "disabled"}`,
      enabled ? "success" : "warning",
    );

    // Only start monitoring if enabled
    if (enabled) {
      // Initial check
      setTimeout(monitorWatchlist, 2000); // Wait 2 seconds for page to load
    }

    // Set up DOM observer for watchlist changes
    setupDOMObserver();

    // Also monitor on page changes (for single-page app behavior)
    let lastUrl = location.href;
    new MutationObserver(() => {
      const url = location.href;
      if (url !== lastUrl) {
        lastUrl = url;
        console.log(" Page navigation detected, checking watchlist...");

        // Only check if script is enabled
        if (SETTINGS.isEnabled()) {
          setTimeout(monitorWatchlist, 1000); // Check 1 second after navigation
        }
      }
    }).observe(document, { subtree: true, childList: true });
  }

  // Start monitoring when page is ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
