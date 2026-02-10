Set WshShell = CreateObject("WScript.Shell")
WshShell.CurrentDirectory = "c:\_Adi\_Work\_scripts\dexscreener-watchlist\token-popup-window"
WshShell.Run "cmd /c ""venv\Scripts\activate && pythonw.exe popup-server.py""", 0, False
Set WshShell = Nothing
