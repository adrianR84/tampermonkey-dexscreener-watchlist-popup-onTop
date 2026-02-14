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
      consoleLogs: true,
      selectedTokens: [],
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

    // Check if console logs are enabled
    consoleLogsEnabled() {
      return this.get("consoleLogs");
    },

    // Get selected tokens
    getSelectedTokens() {
      return this.get("selectedTokens");
    },

    // Set selected tokens
    setSelectedTokens(tokens) {
      this.set("selectedTokens", tokens);
    },

    // Toggle script enabled state
    toggleEnabled() {
      const currentState = this.isEnabled();
      this.set("enabled", !currentState);
      return !currentState;
    },

    // Toggle console logs state
    toggleConsoleLogs() {
      const currentState = this.consoleLogsEnabled();
      this.set("consoleLogs", !currentState);
      return !currentState;
    },
  };

  /**
   * Conditional logging function - only logs if console logs are enabled
   */
  function log(...args) {
    if (SETTINGS.consoleLogsEnabled()) {
      console.log(...args);
    }
  }

  /**
   * Conditional error logging function - always logs errors regardless of setting
   */
  function logError(...args) {
    if (SETTINGS.consoleLogsEnabled()) console.error(...args);
  }

  /**
   * Create and show settings modal
   */
  function showSettingsModal() {
    const existingModal = document.getElementById("dexscreener-settings-modal");
    if (existingModal) {
      existingModal.remove();
    }

    // Create modal HTML structure
    const modalHTML = `
      <div id="dexscreener-settings-modal" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0, 0, 0, 0.5); z-index: 10000; display: flex; justify-content: center; align-items: center; font-family: Arial, sans-serif;">
        <div style="background: white; padding: 24px; border-radius: 12px; box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15); min-width: 350px; max-width: 600px; max-height: 90vh; overflow-y: auto;">
          <h2 style="margin: 0 0 20px 0; color: #333; font-size: 20px; font-weight: 600;">DexScreener Monitor Settings</h2>
          
          <div style="margin: 20px 0; padding: 10px;">
            <label style="display: flex; align-items: center; cursor: pointer; font-size: 16px; color: #333;">
              <input type="checkbox" id="enable-script" ${SETTINGS.isEnabled() ? "checked" : ""} style="margin-right: 12px; width: 18px; height: 18px; cursor: pointer;">
              <span>Enable Script Monitoring</span>
            </label>
          </div>
          
          <div id="grouped-settings" style="margin: 20px 0; padding: 16px; background: #f8f9fa; border-radius: 8px; border: 1px solid #e9ecef; transition: all 0.3s ease;">
            
            <div style="margin-bottom: 12px;">
              <label class="grouped-setting-item" style="display: block; cursor: pointer; font-size: 16px; color: #333; margin-bottom: 8px; transition: all 0.3s ease;">
                <span class="grouped-setting-text">Select Tokens to Monitor:</span>
              </label>
              <select id="token-select" multiple style="width: 100%; min-height: 120px; padding: 8px; border: 1px solid #ddd; border-radius: 4px; font-size: 14px; background: white; cursor: pointer; color: black;">
                <option value="" disabled>Select tokens...</option>
              </select>
            </div>
            
            <div id="selected-tokens-display" style="margin-top: 12px; padding: 12px; background: #e8f5e8; border-radius: 6px; border-left: 4px solid #ff9800; font-size: 14px; color: #e65100; min-height: 60px; max-height: 200px; overflow-y: auto;">
              <strong style="color: #e65100;">Selected Tokens:</strong>
              <div id="selected-tokens-list" style="margin-top: 8px; line-height: 1.2;">
                <span style="color: #666; font-style: italic;">No tokens selected</span>
              </div>
            </div>

            <label class="grouped-setting-item" style="display: flex; align-items: center; cursor: pointer; font-size: 16px; color: #333; margin-top: 15px; transition: all 0.3s ease;">
              <input type="checkbox" class="grouped-setting-input" id="console-logs" ${SETTINGS.consoleLogsEnabled() ? "checked" : ""} style="margin-right: 12px; width: 18px; height: 18px; cursor: pointer; transition: all 0.3s ease;">
              <span class="grouped-setting-text">Enable Console Logs</span>
            </label>

          </div>
          
          <div style="margin: 16px 0; padding: 12px; background: #e3f2fd; border-radius: 6px; border-left: 4px solid #2196F3; font-size: 14px; color: #1565c0;">
            <strong>Status:</strong> ${SETTINGS.isEnabled() ? "🟢 Enabled" : "🔴 Disabled"}<br>
            <strong>Server:</strong> ${PYTHON_SERVER_URL}<br>
            <strong>Last Check:</strong> ${lastWatchlistData ? new Date().toLocaleString() : "Never"}
          </div>
          
          <div style="display: flex; gap: 12px; justify-content: flex-end; margin-top: 24px;">
            <button id="save-button" style="background: #2196F3; color: white; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer; font-size: 14px; font-weight: 500; transition: background-color 0.2s;">Save</button>
            <button id="cancel-button" style="background: #6c757d; color: white; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer; font-size: 14px; font-weight: 500; transition: background-color 0.2s;">Cancel</button>
          </div>
        </div>
      </div>
    `;

    // Create temporary container and set HTML
    const tempContainer = document.createElement("div");
    tempContainer.innerHTML = modalHTML;
    const modalOverlay = tempContainer.firstElementChild;

    // Add to DOM
    document.body.appendChild(modalOverlay);

    // Get references to elements
    const enableCheckbox = document.getElementById("enable-script");
    const consoleLogsCheckbox = document.getElementById("console-logs");
    const tokenSelect = document.getElementById("token-select");
    const selectedTokensDisplay = document.getElementById(
      "selected-tokens-list",
    );
    const groupedSettingsContainer =
      document.getElementById("grouped-settings");
    const saveButton = document.getElementById("save-button");
    const cancelButton = document.getElementById("cancel-button");

    // Populate token select with current watchlist
    function populateTokenSelect() {
      const watchlistData = extractWatchlistData();
      const selectedTokens = SETTINGS.getSelectedTokens();

      // Clear existing options except the placeholder
      while (tokenSelect.options.length > 1) {
        tokenSelect.remove(1);
      }

      // Add watchlist tokens to select
      watchlistData.forEach((token) => {
        const option = document.createElement("option");
        const isSelected = selectedTokens.some(
          (selected) =>
            selected.symbol === token.symbol && selected.name === token.name,
        );

        option.value = JSON.stringify({
          symbol: token.symbol,
          name: token.name,
          price: token.price,
        });
        option.textContent = `${token.symbol} - ${token.name} ($${token.price || "N/A"})`;
        option.selected = isSelected;

        tokenSelect.add(option);
      });

      updateSelectedTokensDisplay();
    }

    // Update selected tokens display
    function updateSelectedTokensDisplay() {
      const selectedOptions = Array.from(tokenSelect.selectedOptions);
      const selectedTokens = selectedOptions.map((option) =>
        JSON.parse(option.value),
      );

      SETTINGS.setSelectedTokens(selectedTokens);

      if (selectedTokens.length === 0) {
        selectedTokensDisplay.innerHTML =
          '<span style="color: #666; font-style: italic;">No tokens selected</span>';
      } else {
        selectedTokensDisplay.innerHTML = selectedTokens
          .map(
            (token) =>
              `<div style="margin-bottom: 2px; padding: 2px 6px; background: rgba(255, 255, 255, 0.8); border-radius: 3px; border: 1px solid #ddd; display: inline-block; margin-right: 4px;">
            <strong>${token.symbol}</strong> <span style="color: #2196F3; font-weight: bold;">$${token.price || "N/A"}</span>
          </div>`,
          )
          .join("");
      }
    }

    // Debug logging
    // log("Modal elements found:", {
    //   enableCheckbox: !!enableCheckbox,
    //   consoleLogsCheckbox: !!consoleLogsCheckbox,
    //   groupedSettingsContainer: !!groupedSettingsContainer,
    //   saveButton: !!saveButton,
    //   cancelButton: !!cancelButton,
    // });

    // Function to update grouped settings state
    function updateGroupedSettingsState() {
      const isEnabled = enableCheckbox.checked;
      const opacity = isEnabled ? "1" : "0.3";
      const blur = isEnabled ? "none" : "blur(2px)";
      const pointerEvents = isEnabled ? "auto" : "none";
      const cursor = isEnabled ? "pointer" : "not-allowed";

      groupedSettingsContainer.style.opacity = opacity;
      groupedSettingsContainer.style.filter = blur;
      groupedSettingsContainer.style.pointerEvents = pointerEvents;

      // Update all grouped setting items
      const groupedItems = groupedSettingsContainer.querySelectorAll(
        ".grouped-setting-item",
      );
      const groupedInputs = groupedSettingsContainer.querySelectorAll(
        ".grouped-setting-input",
      );
      const groupedTexts = groupedSettingsContainer.querySelectorAll(
        ".grouped-setting-text",
      );

      groupedItems.forEach((item) => {
        item.style.cursor = cursor;
      });

      groupedInputs.forEach((input) => {
        input.disabled = !isEnabled;
        input.style.cursor = cursor;
      });

      groupedTexts.forEach((text) => {
        text.style.color = isEnabled ? "#333" : "#999";
      });
    }

    // Add event listeners after elements are in DOM
    enableCheckbox.addEventListener("change", updateGroupedSettingsState);

    // Token selection change listener
    tokenSelect.addEventListener("change", updateSelectedTokensDisplay);

    saveButton.addEventListener("click", function () {
      const newEnabledState = enableCheckbox.checked;
      const newConsoleLogsState = consoleLogsCheckbox.checked;

      SETTINGS.set("enabled", newEnabledState);
      SETTINGS.set("consoleLogs", newConsoleLogsState);

      const status = newEnabledState ? "enabled" : "disabled";
      const consoleStatus = newConsoleLogsState ? "enabled" : "disabled";

      log(` Script ${status}`);
      log(` Console logs ${consoleStatus}`);

      const selectedTokens = SETTINGS.getSelectedTokens();
      if (selectedTokens.length > 0) {
        log(
          ` Selected ${selectedTokens.length} tokens for monitoring:`,
          selectedTokens.map((t) => t.symbol).join(", "),
        );
      }

      // If enabled, resume monitoring
      if (newEnabledState) {
        log(" Script enabled - resuming monitoring");
        setTimeout(monitorWatchlist, 1000);
      } else {
        log(" Script disabled - stopping monitoring");
      }

      modalOverlay.remove();
    });

    cancelButton.addEventListener("click", function () {
      modalOverlay.remove();
    });

    // Close modal when clicking overlay
    modalOverlay.addEventListener("click", function (e) {
      if (e.target === modalOverlay) {
        modalOverlay.remove();
      }
    });

    // Close modal with Escape key
    const escapeHandler = function (e) {
      if (e.key === "Escape") {
        modalOverlay.remove();
        document.removeEventListener("keydown", escapeHandler);
      }
    };
    document.addEventListener("keydown", escapeHandler);

    // Add hover effects
    saveButton.addEventListener("mouseenter", function () {
      this.style.backgroundColor = "#1976D2";
    });
    saveButton.addEventListener("mouseleave", function () {
      this.style.backgroundColor = "#2196F3";
    });

    cancelButton.addEventListener("mouseenter", function () {
      this.style.backgroundColor = "#5a6268";
    });
    cancelButton.addEventListener("mouseleave", function () {
      this.style.backgroundColor = "#6c757d";
    });

    // Initialize state
    updateGroupedSettingsState();

    // Populate token select with current watchlist
    populateTokenSelect();
  }

  /**
   * Inject settings icon into DexScreener interface
   */
  function injectSettingsIcon() {
    // Wait for the page to load completely
    setTimeout(() => {
      // Find the Manage button container using vanilla JS
      const manageButton = document.querySelector(".custom-7v7dei");

      if (
        manageButton &&
        !document.getElementById("dexscreener-watchlist-notification-icon")
      ) {
        // Create settings icon button using vanilla JS
        const settingsIcon = document.createElement("button");
        settingsIcon.id = "dexscreener-watchlist-notification-icon";
        settingsIcon.title = "DexScreener Monitor Settings";
        settingsIcon.innerHTML = "⚙️";

        // Apply styles
        Object.assign(settingsIcon.style, {
          background: "rgba(11, 118, 233, 0.5)",
          fontSize: "16px",
          cursor: "pointer",
          padding: "6px 8px",
          borderRadius: "6px",
          transition: "all 0.2s ease",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          marginLeft: "8px",
        });

        // Add hover effects using vanilla JS
        settingsIcon.addEventListener("mouseenter", function () {
          Object.assign(this.style, {
            background: "rgba(11, 118, 233, 1)",
            transform: "scale(1.1)",
          });
        });

        settingsIcon.addEventListener("mouseleave", function () {
          Object.assign(this.style, {
            background: "rgba(11, 118, 233, 0.5)",
            transform: "scale(1)",
          });
        });

        // Add click event to open settings modal using vanilla JS
        settingsIcon.addEventListener("click", function () {
          showSettingsModal();
        });

        // Inject into the manage button container using vanilla JS
        manageButton.appendChild(settingsIcon);

        log(
          "✅ DexScreener settings icon injected into Manage button container",
        );
      }
    }, 5000); // Wait 5 seconds for page to fully load
  }

  /**
   * Register Tampermonkey menu commands
   */
  function registerMenuCommands() {
    // Settings command that opens modal
    GM_registerMenuCommand("Dexscreener Monitor Settings", function () {
      showSettingsModal();
    });
  }

  /**
   * Update menu commands (re-register to update text)
   */
  function updateMenuCommands() {
    // Note: Tampermonkey doesn't provide a way to unregister menu commands
    // This function is a placeholder for potential future updates
    log("🔄 Menu commands updated");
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
        log("No watchlist table found");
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
          logError("Error extracting row:", error);
        }
      });

      return watchlistItems;
    } catch (error) {
      logError("Error extracting watchlist data:", error);
      return [];
    }
  }

  /**
   * Send data to Python backend
   */
  function sendToPython(data) {
    // console.log("📤 Sending data to Python:", data);

    // Add dollar signs to prices before sending
    const dataWithDollarSigns = data.map((token) => ({
      ...token,
      price: token.price ? `$${token.price}` : token.price,
    }));

    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: "POST",
        url: PYTHON_SERVER_URL,
        headers: {
          "Content-Type": "application/json",
        },
        data: JSON.stringify({
          watchlist: dataWithDollarSigns,
          source: "dexscreener-tampermonkey",
          timestamp: new Date().toISOString(),
        }),
        onload: function (response) {
          if (response.status >= 200 && response.status < 300) {
            log(" Data sent successfully to Python backend");
            log(" Response:", response.responseText);
            resolve(response.responseText);
          } else {
            logError(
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
          logError(" Network error:", error);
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
      log(" Script is disabled - skipping monitoring");
      return;
    }

    try {
      const currentWatchlist = extractWatchlistData();
      const selectedTokens = SETTINGS.getSelectedTokens();

      log(` Found ${currentWatchlist.length} tokens in watchlist`);
      log(
        `🎯 Selected tokens in settings:`,
        selectedTokens.map((t) => `${t.symbol} - ${t.name}`).join(", "),
      );

      // Filter watchlist to only include selected tokens
      const filteredWatchlist = currentWatchlist.filter((token) => {
        const isSelected = selectedTokens.some(
          (selected) =>
            selected.symbol === token.symbol && selected.name === token.name,
        );

        // Debug logging for each token
        // if (selectedTokens.length > 0) {
        //   log(
        //     `🔍 Checking ${token.symbol} - ${token.name}: ${isSelected ? "SELECTED" : "NOT SELECTED"}`,
        //   );
        // }

        return isSelected;
      });

      if (filteredWatchlist.length > 0) {
        log(
          `🎯 Monitoring ${filteredWatchlist.length} selected tokens:`,
          filteredWatchlist.map((t) => t.symbol).join(", "),
        );
      } else if (selectedTokens.length > 0) {
        log("⚠️ Selected tokens found but no matches in current watchlist");
      }

      //   log(` Found ${filteredWatchlist.length} selected tokens in watchlist`);

      // Check if data has changed
      const currentDataString = JSON.stringify(filteredWatchlist);
      if (currentDataString !== JSON.stringify(lastWatchlistData)) {
        log(" Watchlist data changed, sending to Python...");
        await sendToPython(filteredWatchlist);
        lastWatchlistData = filteredWatchlist;
      } else {
        log(
          ` No changes detected in selected watchlist (${filteredWatchlist.length} tokens)`,
        );
      }
    } catch (error) {
      logError(" Error in monitorWatchlist:", error);
    }
  }

  /**
   * Setup DOM observer to watch for watchlist changes
   */
  function setupDOMObserver() {
    const observer = new MutationObserver(() => {
      // Check if script is enabled before processing
      if (!SETTINGS.isEnabled()) {
        log(" Script disabled - ignoring DOM changes");
        return;
      }

      log(" DOM change detected, checking watchlist...");
      monitorWatchlist();
    });

    setTimeout(() => {
      const target = document.querySelector(SELECTORS.TABLE) || document.body;
      observer.observe(target, { childList: true, subtree: true });
      log(
        " DOM observer started on:",
        target === document.body ? "document.body" : "watchlist table",
      );
    }, 2000);
  }

  /**
   * Initialize the monitoring
   */
  function init() {
    log(" DexScreener Watchlist Monitor started");

    // Register menu commands
    registerMenuCommands();

    // Inject settings icon into the interface
    injectSettingsIcon();

    // Show initial status
    const enabled = SETTINGS.isEnabled();
    log(` Script is ${enabled ? "enabled" : "disabled"}`);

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
        log("Page navigation detected, checking watchlist...");

        // Only check if script is enabled
        if (SETTINGS.isEnabled()) {
          setTimeout(monitorWatchlist, 1000); // Check 1 second after navigation
        }

        // Re-inject settings icon after navigation
        setTimeout(injectSettingsIcon, 3000);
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
