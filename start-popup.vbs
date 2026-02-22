Set WshShell = CreateObject("WScript.Shell")
WshShell.CurrentDirectory = "C:\_Adi\_Work\_scripts\tampermonkey-scripts\dexscreener-watchlist-popup-onTop"
WshShell.Run """venv\Scripts\pythonw.exe"" popup-server.py", 0, False
Set WshShell = Nothing
