# DexScreener Watchlist Popup

A system that monitors your DexScreener watchlist and displays token information in a draggable, minimizable popup window on your desktop.

## How It Works

1. **Tampermonkey Script**: Runs in your browser on DexScreener pages, extracts watchlist data
2. **Python Server**: Receives data via HTTP and displays it in a desktop popup window
3. **Popup Window**: Shows token prices, changes, and other information - always on top and draggable

## Installation

### 1. Install Python Dependencies

```bash
# Create virtual environment (recommended)
python -m venv venv

# Activate (Windows)
venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt
```

### 2. Install Tampermonkey Script

1. Install [Tampermonkey](https://www.tampermonkey.net/) extension for your browser
2. Open `dexscreener-tampermonkey.user.js` in your browser
3. Tampermonkey should prompt to install the script
4. Click "Install"

### 3. Start the Python Server

**Option A: Using the VBS Script (Recommended)**

```bash
# Double-click or run from command line
start-popup.vbs
```

This will start the server in the background without a console window.

**Option B: Manual Start**

```bash
python popup-server.py
```

A popup window should appear on your desktop. It will initially show "Waiting for data..."

## Usage

1. Start the Python server (either `start-popup.vbs` or `python popup-server.py`)
2. Open [DexScreener](https://dexscreener.com/) in your browser
3. Navigate to your watchlist
4. The Tampermonkey script will automatically detect changes and send them to the popup
5. The popup will update with your watchlist data

## Features

- **Always on Top**: Popup stays above other windows
- **Draggable**: Click and drag the title bar to move
- **Minimizable**: Click the `−` button to minimize to just the title bar
- **Real-time Updates**: Automatically updates when watchlist changes
- **Color-coded Changes**: Green for gains, red for losses
- **Token Information**: Shows symbol, name, price, 24h change, and volume

## Troubleshooting

### Connection Issues

- Make sure the Python server is running before opening DexScreener
- Check that port 5000 is not blocked by firewall
- Look at the console output in both the Python server and browser (F12)

### Data Not Appearing

- The script looks for specific HTML elements on DexScreener
- If DexScreener updates their layout, the selectors may need adjustment
- Check the browser console (F12) for any JavaScript errors

### Performance

- The script checks for changes every 5 seconds by default
- You can modify `CHECK_INTERVAL` in the Tampermonkey script

## Configuration

### Tampermonkey Script

Edit `dexscreener-tampermonkey.user.js`:

- `CHECK_INTERVAL`: How often to check for changes (milliseconds)
- `PYTHON_SERVER_URL`: Change if running on different port/host

### Python Server

Edit `popup-server.py`:

- Window size and position in `setup_window()`
- Update frequency in `check_for_data()`
- Styling in `create_token_widget()`

## Development

The system consists of:

- **Frontend**: Tampermonkey userscript (JavaScript)
- **Backend**: Flask server + Tkinter GUI (Python)
- **Communication**: HTTP POST requests with JSON data

### Data Format

The Tampermonkey script sends JSON like:

```json
{
  "watchlist": [
    {
      "symbol": "BTC",
      "name": "Bitcoin",
      "price": "$43,123",
      "change24h": "+2.5%",
      "volume24h": "$1.2B",
      "pairAddress": "0x...",
      "timestamp": "2024-01-01T12:00:00Z"
    }
  ],
  "source": "dexscreener-tampermonkey",
  "timestamp": "2024-01-01T12:00:00Z"
}
```

## License

MIT License - feel free to modify and distribute.
