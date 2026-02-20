---
trigger: always_on
---

# Project Rules

## System Requirements

### Development Environment
- **Python Version**: 3.10.10
- **Node.js Version**: v24.7.0
- **npm Version**: 11.5.1
- **Operating System**: Microsoft Windows 10 Home
- **OS Version**: 10.0.19045 N/A Build 19045

## Development Guidelines

### Code Style
- Follow PEP 8 for Python code
- Use ESLint and Prettier for JavaScript/TypeScript code
- Write meaningful commit messages
- Include docstrings and comments

### Project Structure
- Keep dependencies up-to-date
- Use virtual environments for Python projects
- Follow semantic versioning for releases

## Installation Instructions

### Python Environment
```bash
# Create virtual environment
python -m venv venv

# Activate virtual environment (Windows)
venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt
```

### Node.js Environment
```bash
# Install dependencies
npm install

# Run development server
npm run dev
```

## Testing
- Write unit tests for all functions
- Maintain test coverage above 80%
- Run tests before committing changes
