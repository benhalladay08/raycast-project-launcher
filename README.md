# Folder Actions

A powerful Raycast extension for browsing folders and executing custom actions on them. Streamline your workflow by quickly opening folders in your favorite applications with customizable commands and priorities.

## Features

### Core Functionality

- **Browse Folders**: Navigate through folders in a specified directory with a clean, intuitive interface
- **Multiple Command Options**: Choose from built-in commands or create your own
  - Open in Finder
  - Open in VS Code
  - Open Premiere Pro Projects (automatically finds .prproj files)
- **Per-Folder Default Commands**: Set a default command for each folder that runs instantly with Enter
- **Priority System**: Assign priorities (1-10) to folders for custom sorting
- **Symlink & Alias Support**: Handles both Unix symlinks and macOS Finder aliases with configurable filtering

### Smart Features

- **Path Expansion**: Supports `~` for home directory in configuration
- **Automatic Window Management**: Raycast closes automatically after running commands
- **Persistent Settings**: Your default commands and priorities are saved using LocalStorage
- **Flexible Command Types**: Supports both shell commands and URL schemes (e.g., `vscode://`)

## Installation

1. Clone this repository or download the source code
2. Navigate to the project directory
3. Install dependencies:

   ```bash
   npm install
   ```

4. Build the extension:

   ```bash
   npm run build
   ```

5. Import the extension in Raycast (Preferences → Extensions → Add Extension)

## Configuration

Configure the extension in Raycast preferences:

1. **Folder Path**: The directory to browse for folders (e.g., `~/Projects` or `/Users/username/Documents`)
2. **Alias Filter**: How to handle symbolic links and Finder aliases
   - `exclude`: Hide all aliases (default)
   - `include`: Show both regular folders and aliases
   - `only`: Show only aliases

## Usage

### Basic Workflow

1. Launch the extension from Raycast
2. Browse the list of folders
3. Press **Enter** to run the default command (or select a folder if no default is set)
4. Use keyboard shortcuts for advanced actions

### Keyboard Shortcuts

| Shortcut | Action |
| ---------- | -------- |
| **Enter** | Run the default command for the folder (or open folder list if no default set) |
| **⌘ Enter** | Select/change the command for this folder |
| **⌘ Enter** (in command list) | Run command once without setting as default |
| **Enter** (in command list) | Run command AND set as default for this folder |
| **⌘ ⇧ Enter** | Set priority (1-10) for sorting |
| **⌘ ⌫** | Clear the default command for this folder |
| **⌘ ⇧ ⌫** | Clear the priority for this folder |

### Setting Default Commands

1. Select a folder and press **⌘ Enter**
2. Choose a command from the list
3. Press **Enter** to run it AND set it as the default for this folder
4. Next time, just press **Enter** on that folder to run the default command instantly

### Setting Priorities

1. Select a folder and press **⌘ ⇧ Enter**
2. Choose a priority from 1-10 (1 = highest priority)
3. Folders are sorted by priority (ascending), then alphabetically
4. Folders without priorities appear at the bottom

### Custom Commands

The extension includes three built-in commands:

- **Open in Finder**: Opens the folder in macOS Finder
- **Open in VS Code**: Opens the folder in Visual Studio Code
- **Open Premiere Pro Project**: Finds and opens `.prproj` files in Adobe Premiere Pro 2025

You can extend this by modifying the `COMMAND_OPTIONS` array in `src/browse-folders.tsx`.

## Example Use Cases

- **Project Management**: Quickly open project folders in VS Code with priorities for active projects
- **Video Editing**: Browse video project folders and open them directly in Premiere Pro
- **Organized Workspace**: Set different default commands for different types of folders (code, documents, media)
- **Client Work**: Prioritize current client folders to keep them at the top of the list

## Development

### Prerequisites

- Node.js and npm
- Raycast (macOS only)

### Commands

```bash
# Install dependencies
npm install

# Development mode with hot reload
npm run dev

# Build for production
npm run build

# Lint code
npm run lint

# Publish to Raycast Store
npm run publish
```

## Technical Details

- **Framework**: Raycast API v1.65.0
- **UI**: React 18.2.0 with TypeScript
- **Storage**: LocalStorage API for persistent settings
- **Alias Detection**: Uses `mdls` and `osascript` for macOS Finder alias support
- **Command Execution**: Supports both shell commands and URL schemes

## Troubleshooting

**Folders not showing up?**

- Check that the folder path in preferences is correct
- Ensure you have read permissions for the directory
- Verify the alias filter setting if you expect to see symlinks

**Commands not working?**

- Make sure applications are installed (VS Code, Premiere Pro, etc.)
- For VS Code, ensure the `code` command is installed in PATH
- Check that the folder path is accessible

**Priorities not sorting correctly?**

- Lower numbers = higher priority (1 appears at top)
- Folders without priorities appear at the bottom alphabetically

## License

MIT

## Note

This extension was written by Github Copilot using the Claude Sonnet 4.5 model, with guidance and oversight from Ben Halladay.
