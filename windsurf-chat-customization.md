# Windsurf Chat Visual Customization Guide

## Current Status
Based on the investigation, Windsurf stores configuration in AppData but doesn't expose direct chat styling through user-accessible settings files.

## Available Options for Visual Differentiation

### 1. Built-in Visual Cues (Already Active)
- **User messages**: Different background color/border
- **Cascade responses**: Distinct styling with AI avatar/icon
- **Code blocks**: Syntax highlighting with potential border color differences
- **Timestamps and sender indicators**: Automatically displayed

### 2. Windsurf Settings (Limited)
- Open Command Palette: `Ctrl+Shift+P`
- Search for "Theme" or "Color Theme"
- Try different built-in themes that may affect chat appearance
- Some themes have better contrast between user/AI messages

### 3. Browser Developer Tools (Advanced)
Since Windsurf is Electron-based:
1. Open Developer Tools: `Ctrl+Shift+I`
2. Inspect chat elements
3. Identify CSS classes for user vs AI messages
4. Note: Changes won't persist between sessions

### 4. Custom CSS Injection (Experimental)
Create a custom extension or user script that injects CSS:
```css
/* Example CSS for differentiation */
.user-message {
    background: #f0f8ff !important;
    border-left: 4px solid #0066cc !important;
}

.ai-message {
    background: #f8f9fa !important;
    border-left: 4px solid #28a745 !important;
}
```

### 5. Feature Request
Contact Windsurf support to request:
- Built-in chat appearance settings
- User-selectable color schemes for chat
- Font size/style options for different message types

## Recommended Approach
1. Try different built-in themes first
2. Use browser dev tools to inspect current styling
3. If needed, create a simple userscript for persistent customization
4. Provide feedback to Windsurf team for native support

## Keyboard Shortcuts for Chat
- `Ctrl/Cmd + /` - Toggle chat panel
- `Ctrl/Cmd + Enter` - Send message
- `↑/↓` - Navigate message history
