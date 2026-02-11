#!/usr/bin/env python3
"""
DexScreener Watchlist Popup Server
Receives data from Tampermonkey script and displays in a draggable popup window
"""

import tkinter as tk
from tkinter import ttk
import webbrowser
import threading
import time
from flask import Flask, request, jsonify
from flask_cors import CORS
import queue
from datetime import datetime
import logging

# Font settings - customizable
FONT_FAMILY = "Arial"
FONT_SIZE = 8
HEADER_FONT_SIZE = 9

# Window settings
WINDOW_WIDTH = 500
WINDOW_HEIGHT = 300
MIN_WINDOW_HEIGHT = 100
MAX_WINDOW_HEIGHT = 800

# Column widths
COLUMN_WIDTHS = {
    "SYMBOL": 8,
    "NAME": 19,
    "PRICE": 12,
    "1H": 8,
    "6H": 8,
    "24H": 8,
}

# Colors
COLOR_POSITIVE = "green"
COLOR_NEGATIVE = "red"
COLOR_NEUTRAL = "black"
COLOR_VOLUME = "gray"

logging.basicConfig(
    level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)


class TokenPopup:
    """Draggable and minimizable popup window for displaying token data"""

    def __init__(self, data_queue):
        """Initialize the popup window with shared queue for data communication"""
        self.root = tk.Tk()
        self.setup_window()
        self.setup_ui()
        # self.setup_dragging()
        self.is_minimized = False
        self.original_geometry = None

        # Use the shared queue for communication with Flask server
        self.data_queue = data_queue

        # Start checking for data immediately
        self.check_for_data()

    def setup_window(self):
        """Setup main window properties like title, size, and positioning"""
        self.root.title("DexScreener Watchlist")
        self.root.geometry(f"{WINDOW_WIDTH}x{WINDOW_HEIGHT}")
        self.root.attributes("-topmost", True)  # Always on top
        self.root.overrideredirect(False)  # Keep window decorations

        # Set window icon (optional)
        try:
            # You can add an icon file if you have one
            # self.root.iconbitmap('icon.ico')
            pass
        except Exception as e:
            logger.debug(f"Could not set window icon: {e}")
            pass

        # Position window on the right side of screen
        screen_width = self.root.winfo_screenwidth()
        self.root.geometry(f"+{screen_width - WINDOW_WIDTH - 50}+50")

    def setup_ui(self):
        """Setup the user interface with title bar, content area, and controls"""
        # Main container
        self.main_frame = ttk.Frame(self.root, padding="5")
        self.main_frame.pack(fill=tk.BOTH, expand=True)

        # Title bar
        self.title_frame = ttk.Frame(self.main_frame)
        self.title_frame.pack(fill=tk.X, pady=(0, 0))

        # Content frame (this will be hidden when minimized)
        self.content_frame = ttk.Frame(self.main_frame)
        self.content_frame.pack(fill=tk.BOTH, expand=True)

        # Scrollable frame for token list
        self.canvas = tk.Canvas(self.content_frame, highlightthickness=0)
        self.scrollbar = ttk.Scrollbar(
            self.content_frame, orient="vertical", command=self.canvas.yview
        )
        self.scrollable_frame = ttk.Frame(self.canvas)

        self.scrollable_frame.bind(
            "<Configure>",
            lambda e: self.canvas.configure(scrollregion=self.canvas.bbox("all")),
        )

        self.canvas.create_window((0, 0), window=self.scrollable_frame, anchor="nw")
        self.canvas.configure(yscrollcommand=self.scrollbar.set)

        # Bind mousewheel scrolling
        def _on_mousewheel(event):
            self.canvas.yview_scroll(int(-1 * (event.delta / 120)), "units")

        def _bind_to_mousewheel(event):
            self.canvas.bind_all("<MouseWheel>", _on_mousewheel)

        def _unbind_from_mousewheel(event):
            self.canvas.unbind_all("<MouseWheel>")

        self.canvas.bind("<Enter>", _bind_to_mousewheel)
        self.canvas.bind("<Leave>", _unbind_from_mousewheel)

        self.canvas.pack(side="left", fill="both", expand=True)
        self.scrollbar.pack(side="right", fill="y")

        # Token items container
        self.token_container = ttk.Frame(self.scrollable_frame)
        self.token_container.pack(fill="both", expand=True, padx=5, pady=5)

        # Add initial "Waiting for data" message
        waiting_label = ttk.Label(
            self.token_container,
            text="Waiting for data...",
            font=(FONT_FAMILY, FONT_SIZE + 2),
            foreground="gray",
        )
        waiting_label.pack(pady=20)

    def update_tokens(self, watchlist_data):
        """Update token display with new data from queue"""
        # Clear existing token widgets
        for widget in self.token_container.winfo_children():
            widget.destroy()

        if not watchlist_data:
            # Show message when no tokens are available
            no_data_label = ttk.Label(
                self.token_container, text="No tokens in watchlist", font=("Arial", 10)
            )
            no_data_label.pack(pady=20)
            self.resize_window_to_content()
            return

        # Create table header
        header_frame = ttk.Frame(self.token_container)
        header_frame.pack(fill=tk.X, pady=(0, 5))

        # Header columns with fixed widths from settings
        headers = [
            ("SYMBOL", COLUMN_WIDTHS["SYMBOL"]),
            ("NAME", COLUMN_WIDTHS["NAME"]),
            ("PRICE", COLUMN_WIDTHS["PRICE"]),
            ("1H", COLUMN_WIDTHS["1H"]),
            ("6H", COLUMN_WIDTHS["6H"]),
            ("24H", COLUMN_WIDTHS["24H"]),
        ]

        for header_text, width in headers:
            header_label = ttk.Label(
                header_frame,
                text=header_text,
                font=(FONT_FAMILY, HEADER_FONT_SIZE, "bold"),
                width=width,
            )
            header_label.pack(side=tk.LEFT, padx=(0, 2))

        # Create widgets for each token in the watchlist
        for token in watchlist_data:
            self.create_token_widget(token)

        # Update timestamp to show when data was last refreshed
        timestamp = datetime.now().strftime("%H:%M:%S")
        self.root.title(f"DexScreener Watchlist - Last updated: {timestamp}")

        # Auto-resize window to fit content
        self.resize_window_to_content()

    def resize_window_to_content(self):
        """Automatically resize window based on content size"""
        # Update the canvas to ensure proper geometry calculations
        self.canvas.update_idletasks()

        # Get the required height for the content
        content_height = self.scrollable_frame.winfo_reqheight()

        # Calculate total window height (content + padding + title bar)
        total_height = content_height + 15  # 15px for padding and title bar

        # Constrain height within reasonable bounds
        if total_height < MIN_WINDOW_HEIGHT:
            total_height = MIN_WINDOW_HEIGHT
        elif total_height > MAX_WINDOW_HEIGHT:
            total_height = MAX_WINDOW_HEIGHT

        # Apply the new geometry
        current_width = self.root.winfo_width()
        self.root.geometry(f"{current_width}x{total_height}")

    def create_token_widget(self, token):
        """Create a widget for displaying a single token as a compact table row"""
        # Create a simple frame without border for compact display
        token_frame = ttk.Frame(self.token_container)
        token_frame.pack(fill=tk.X, pady=1)

        # Extract token information
        symbol_text = token.get("symbol", "Unknown")
        name_text = token.get("name", "")
        price_text = token.get("price", "N/A")
        href_url = token.get("href", "")
        change1h_text = token.get("change1h", "")
        change6h_text = token.get("change6h", "")
        change24h_text = token.get("change24h", "")

        # Create a single row with all token data aligned with headers
        row_frame = ttk.Frame(token_frame)
        row_frame.pack(fill=tk.X)

        # Symbol column (aligned with SYMBOL header)
        symbol_label = ttk.Label(
            row_frame,
            text=symbol_text,
            font=(FONT_FAMILY, FONT_SIZE),
            width=COLUMN_WIDTHS["SYMBOL"],
        )
        symbol_label.pack(side=tk.LEFT, padx=(0, 2))

        # Name column (aligned with NAME header) - clickable link
        if href_url:
            name_label = ttk.Label(
                row_frame,
                text=name_text[:15],
                font=(FONT_FAMILY, FONT_SIZE, "underline"),
                width=COLUMN_WIDTHS["NAME"] + 4,
                foreground="blue",
                cursor="hand2",
            )

            # Bind click event to open URL
            def open_token_url(event):
                webbrowser.open(href_url)

            name_label.bind("<Button-1>", open_token_url)
        else:
            name_label = ttk.Label(
                row_frame,
                text=name_text[:15],
                font=(FONT_FAMILY, FONT_SIZE),
                width=COLUMN_WIDTHS["NAME"] + 4,
            )
        name_label.pack(side=tk.LEFT, padx=(0, 2))

        # Price column (aligned with PRICE header)
        price_label = ttk.Label(
            row_frame,
            text=price_text,
            font=(FONT_FAMILY, FONT_SIZE),
            width=COLUMN_WIDTHS["PRICE"] + 1,
        )
        price_label.pack(side=tk.LEFT, padx=(0, 2))

        # 1H change column (aligned with 1H header)
        if change1h_text:
            change1h_color = (
                COLOR_POSITIVE
                if "+" in change1h_text
                else COLOR_NEGATIVE
                if "-" in change1h_text
                else COLOR_NEUTRAL
            )
            change1h_label = ttk.Label(
                row_frame,
                text=change1h_text,
                font=(FONT_FAMILY, FONT_SIZE),
                width=COLUMN_WIDTHS["1H"] + 2,
                foreground=change1h_color,
            )
            change1h_label.pack(side=tk.LEFT, padx=(0, 2))

        # 6H change column (aligned with 6H header)
        if change6h_text:
            change6h_color = (
                COLOR_POSITIVE
                if "+" in change6h_text
                else COLOR_NEGATIVE
                if "-" in change6h_text
                else COLOR_NEUTRAL
            )
            change6h_label = ttk.Label(
                row_frame,
                text=change6h_text,
                font=(FONT_FAMILY, FONT_SIZE),
                width=COLUMN_WIDTHS["6H"] + 2,
                foreground=change6h_color,
            )
            change6h_label.pack(side=tk.LEFT, padx=(0, 2))

        # 24H change column (aligned with 24H header)
        if change24h_text:
            change24h_color = (
                COLOR_POSITIVE
                if "+" in change24h_text
                else COLOR_NEGATIVE
                if "-" in change24h_text
                else COLOR_NEUTRAL
            )
            change24h_label = ttk.Label(
                row_frame,
                text=change24h_text,
                font=(FONT_FAMILY, FONT_SIZE),
                width=COLUMN_WIDTHS["24H"],
                foreground=change24h_color,
            )
            change24h_label.pack(side=tk.LEFT, padx=(0, 2))

    def check_for_data(self):
        """Check for new data from the queue and update the display"""
        print(
            "DEBUG: check_for_data called, queue size: {}".format(
                self.data_queue.qsize()
            )
        )
        try:
            while not self.data_queue.empty():
                data = self.data_queue.get_nowait()
                print(
                    "DEBUG: Processing data from queue: {} tokens".format(
                        len(data.get("watchlist", []))
                    )
                )
                print(
                    "DEBUG: Data sample: {}".format(str(data.get("watchlist", [])[:1]))
                )  # Show first token
                self.update_tokens(data.get("watchlist", []))
                logger.info(
                    "Updated display with {} tokens".format(
                        len(data.get("watchlist", []))
                    )
                )
        except queue.Empty:
            print("DEBUG: Queue is empty - checking again in 1 second")
        except Exception as e:
            print("DEBUG: Error in check_for_data: {}".format(e))

        # Schedule next check in 1 second
        self.root.after(1000, self.check_for_data)

    def run(self):
        """Start the popup window and begin the main event loop"""
        logger.info("Starting popup window...")
        self.root.mainloop()


class FlaskServer:
    """Flask server to receive data from Tampermonkey script"""

    def __init__(self, data_queue):
        """Initialize Flask server with CORS and shared queue"""
        self.app = Flask(__name__)
        CORS(self.app)  # Enable CORS for all routes
        self.data_queue = data_queue
        self.setup_routes()


    def setup_routes(self):
        """Setup Flask routes for receiving watchlist data and status"""

        @self.app.route("/api/watchlist", methods=["POST"])
        def receive_watchlist():
            """Receive watchlist data from Tampermonkey script"""
            try:
                data = request.get_json()
                if not data:
                    return jsonify({"error": "No data received"}), 400

                watchlist = data.get("watchlist", [])

                # Display received data in a formatted table
                print("\n" + "=" * 80)
                print("DEXSCREENER WATCHLIST DATA RECEIVED")
                print("=" * 80)

                if watchlist:
                    # Table header
                    print(
                        f"{'Index':<5} {'Symbol':<12} {'Name':<20} {'Price':<15} {'1H':<8} {'6H':<8} {'24H':<8}"
                    )
                    print("-" * 80)

                    # Table rows
                    for idx, token in enumerate(watchlist):
                        symbol = token.get("symbol", "N/A")[:11]
                        name = token.get("name", "N/A")[:19]
                        price = token.get("price", "N/A")[:14]
                        change1h = token.get("change1h", "N/A")[:7]
                        change6h = token.get("change6h", "N/A")[:7]
                        change24h = token.get("change24h", "N/A")[:7]

                        print(
                            f"{idx:<5} {symbol:<12} {name:<20} {price:<15} {change1h:<8} {change6h:<8} {change24h:<8}"
                        )

                    print("-" * 80)
                    print(f"Total tokens: {len(watchlist)}")
                else:
                    print("No tokens in watchlist")

                print(f"Timestamp: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
                print("=" * 80 + "\n")

                logger.info(f"Received watchlist data: {len(watchlist)} tokens")

                # Put data in queue for GUI thread
                print(
                    "DEBUG: Putting data into queue: {} tokens".format(len(watchlist))
                )
                self.data_queue.put(data)
                print("DEBUG: Queue size after put: {}".format(self.data_queue.qsize()))

                return jsonify(
                    {
                        "status": "success",
                        "message": f"Received {len(watchlist)} tokens",
                        "timestamp": datetime.now().isoformat(),
                    }
                )

            except Exception as e:
                logger.error(f"Error processing watchlist data: {e}")
                return jsonify({"error": str(e)}), 500

        @self.app.route("/api/status", methods=["GET"])
        def get_status():
            """Get server status"""
            return jsonify(
                {
                    "status": "running",
                    "timestamp": datetime.now().isoformat(),
                    "queue_size": self.data_queue.qsize(),
                }
            )

    def run(self):
        """Start the Flask server on localhost:5000"""
        logger.info("Starting Flask server on http://localhost:5000")
        self.app.run(host="localhost", port=5000, debug=False, use_reloader=False)


# Create a shared queue that both Flask and Tkinter can access
shared_queue = queue.Queue()


def main():
    """Main function to run both the Flask server and popup window"""
    print("Starting DexScreener Watchlist Popup Server...")

    # Create and start Flask server in a separate thread
    flask_server = FlaskServer(shared_queue)
    flask_thread = threading.Thread(target=flask_server.run, daemon=True)
    flask_thread.start()

    # Wait a moment for the server to start
    time.sleep(1)

    # Create and run the popup window in the main thread
    popup = TokenPopup(shared_queue)
    popup.run()


if __name__ == "__main__":
    main()
