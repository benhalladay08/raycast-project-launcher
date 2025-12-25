import { ActionPanel, Action, List, Icon, getPreferenceValues, showToast, Toast, LocalStorage, useNavigation, closeMainWindow, popToRoot } from "@raycast/api";
import { useEffect, useState } from "react";
import { readdir, stat, lstat } from "fs/promises";
import { join } from "path";
import { exec } from "child_process";
import { promisify } from "util";
import { homedir } from "os";

const execAsync = promisify(exec);

function expandPath(path: string): string {
  if (path.startsWith("~/")) {
    return join(homedir(), path.slice(2));
  }
  return path;
}

async function isFinderAlias(filePath: string): Promise<boolean> {
  try {
    // Check if file has the Finder alias flag using mdls command
    const { stdout } = await execAsync(`mdls -name kMDItemKind "${filePath}"`);
    return stdout.includes("Alias");
  } catch {
    return false;
  }
}

async function resolveFinderAlias(aliasPath: string): Promise<string | null> {
  try {
    const escapedPath = aliasPath.replace(/'/g, "'\\''");
    const script = `tell application "Finder" to get POSIX path of (original item of (POSIX file "${escapedPath}" as alias) as alias)`;
    const { stdout } = await execAsync(`osascript -e '${script}'`);
    return stdout.trim();
  } catch {
    return null;
  }
}

interface Preferences {
  folderPath: string;
  aliasFilter?: "exclude" | "include" | "only";
}

interface CommandOption {
  title: string;
  command: string;
  icon: Icon;
  type?: "shell" | "url";
}

const COMMAND_OPTIONS: CommandOption[] = [
  { title: "Open in Finder", command: "open {folder}", icon: Icon.Finder, type: "shell" },
  { title: "Open in VS Code", command: "vscode://file/{folder}", icon: Icon.Code, type: "url" },
  { 
    title: "Open Premiere Pro Project", 
    command: "prproj_file=$(find \"{folder}\" -name \"*.prproj\" -print -quit) && [ -n \"$prproj_file\" ] && open -a \"Adobe Premiere Pro 2025\" \"$prproj_file\" || echo \"No .prproj file found\"", 
    icon: Icon.Play, 
    type: "shell" 
  },
];

interface Folder {
  name: string;
  path: string;
}

export default function Command() {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [defaultCommands, setDefaultCommands] = useState<Record<string, string>>({});
  const [priorities, setPriorities] = useState<Record<string, number>>({});
  const [rawFolders, setRawFolders] = useState<Folder[]>([]);
  const preferences = getPreferenceValues<Preferences>();

  useEffect(() => {
    loadFolders();
    loadDefaultCommands();
    loadPriorities();
  }, []);

  useEffect(() => {
    // Sort folders whenever raw folders or priorities change
    if (rawFolders.length === 0) return;
    
    const sorted = [...rawFolders].sort((a, b) => {
      const priorityA = priorities[a.path];
      const priorityB = priorities[b.path];

      // Items with priority come first
      if (priorityA !== undefined && priorityB === undefined) return -1;
      if (priorityB !== undefined && priorityA === undefined) return 1;
      
      // Both have priority - sort by priority ascending (1 before 2)
      if (priorityA !== undefined && priorityB !== undefined) {
        if (priorityA !== priorityB) return priorityA - priorityB;
      }
      
      // Neither has priority, or priorities are equal - sort alphabetically
      return a.name.localeCompare(b.name);
    });
    
    setFolders(sorted);
  }, [rawFolders, priorities]);

  async function loadDefaultCommands() {
    const stored = await LocalStorage.getItem<string>("defaultCommands");
    if (stored) {
      setDefaultCommands(JSON.parse(stored));
    }
  }

  async function loadPriorities() {
    const stored = await LocalStorage.getItem<string>("priorities");
    if (stored) {
      setPriorities(JSON.parse(stored));
    }
  }

  async function setPriority(folderPath: string, priority: number) {
    const updated = { ...priorities, [folderPath]: priority };
    setPriorities(updated);
    await LocalStorage.setItem("priorities", JSON.stringify(updated));
    await showToast({
      style: Toast.Style.Success,
      title: `Priority set to ${priority}`,
    });
  }

  async function clearPriority(folderPath: string) {
    const updated = { ...priorities };
    delete updated[folderPath];
    setPriorities(updated);
    await LocalStorage.setItem("priorities", JSON.stringify(updated));
    await showToast({
      style: Toast.Style.Success,
      title: "Priority cleared",
    });
  }

  async function setDefaultCommand(folderPath: string, command: string) {
    const updated = { ...defaultCommands, [folderPath]: command };
    setDefaultCommands(updated);
    await LocalStorage.setItem("defaultCommands", JSON.stringify(updated));
    await showToast({
      style: Toast.Style.Success,
      title: "Default command set",
    });
  }

  async function loadFolders() {
    try {
      const expandedPath = expandPath(preferences.folderPath);
      const entries = await readdir(expandedPath);
      const aliasFilter = preferences.aliasFilter || "exclude";
      
      const folderPromises = entries.map(async (entry) => {
        const fullPath = join(expandedPath, entry);
        const lstats = await lstat(fullPath);
        const isSymlink = lstats.isSymbolicLink();
        const isAlias = await isFinderAlias(fullPath);
        const isAnyAlias = isSymlink || isAlias;
        
        // Resolve the target path
        let targetPath = fullPath;
        let isDirectory = false;
        
        if (isSymlink) {
          const stats = await stat(fullPath).catch(() => null);
          if (!stats) return null;
          isDirectory = stats.isDirectory();
        } else if (isAlias) {
          const resolved = await resolveFinderAlias(fullPath);
          if (!resolved) return null;
          targetPath = resolved;
          const stats = await stat(resolved).catch(() => null);
          if (!stats) return null;
          isDirectory = stats.isDirectory();
        } else {
          isDirectory = lstats.isDirectory();
        }
        
        if (!isDirectory) return null;
        
        // Apply alias filter
        if (aliasFilter === "exclude" && isAnyAlias) return null;
        if (aliasFilter === "only" && !isAnyAlias) return null;
        
        return { name: entry, path: targetPath };
      });

      const results = await Promise.all(folderPromises);
      const validFolders = results.filter((f): f is Folder => f !== null);
      setRawFolders(validFolders);
    } catch (error) {
      await showToast({
        style: Toast.Style.Failure,
        title: "Failed to load folders",
        message: error instanceof Error ? error.message : "Unknown error",
      });
    } finally {
      setIsLoading(false);
    }
  }

  async function runCommand(folder: Folder, commandTemplate: string, saveAsDefault = false) {
    const command = commandTemplate.replace(/\{folder\}/g, folder.path);
    const isUrl = commandTemplate.includes("://");

    if (saveAsDefault) {
      await setDefaultCommand(folder.path, commandTemplate);
    }

    await showToast({
      style: Toast.Style.Animated,
      title: "Running command...",
    });

    try {
      if (isUrl) {
        await execAsync(`open "${command}"`);
      } else {
        await execAsync(command, { cwd: folder.path });
      }
      await popToRoot();
      await closeMainWindow({ clearRootSearch: true });
    } catch (error) {
      await showToast({
        style: Toast.Style.Failure,
        title: "Command failed",
        message: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  return (
    <List isLoading={isLoading} searchBarPlaceholder="Search folders...">
      {folders.map((folder) => {
        const defaultCmd = defaultCommands[folder.path];
        const commandOption = defaultCmd ? COMMAND_OPTIONS.find(opt => opt.command === defaultCmd) : null;
        const priority = priorities[folder.path];
        const subtitle = commandOption 
          ? `${commandOption.title}` 
          : folder.path;
        const accessories = priority ? [{ text: `Priority: ${priority}` }] : [];
        
        return (
        <List.Item
          key={folder.path}
          title={folder.name}
          icon={Icon.Folder}
          subtitle={subtitle}
          accessories={accessories}
          actions={
            <ActionPanel>
              {defaultCmd ? (
                <Action
                  title="Run Default Command"
                  icon={Icon.Terminal}
                  onAction={() => runCommand(folder, defaultCmd, false)}
                />
              ) : (
                <Action.Open title="Open in Finder" target={folder.path} icon={Icon.Finder} />
              )}
              <Action.Push
                title="Select Command"
                icon={Icon.List}
                shortcut={{ modifiers: ["cmd"], key: "return" }}
                target={<CommandSelectionList folder={folder} onSelectCommand={setDefaultCommand} />}
              />
              <Action.Push
                title="Set Priority"
                icon={Icon.LevelMeter}
                shortcut={{ modifiers: ["cmd", "shift"], key: "return" }}
                target={<PrioritySelectionList folder={folder} onSetPriority={setPriority} />}
              />
              {defaultCmd && (
                <Action
                  title="Clear Default Command"
                  icon={Icon.Trash}
                  shortcut={{ modifiers: ["cmd"], key: "backspace" }}
                  onAction={async () => {
                    const updated = { ...defaultCommands };
                    delete updated[folder.path];
                    setDefaultCommands(updated);
                    await LocalStorage.setItem("defaultCommands", JSON.stringify(updated));
                    await showToast({
                      style: Toast.Style.Success,
                      title: "Default command cleared",
                    });
                  }}
                />
              )}
              {priority && (
                <Action
                  title="Clear Priority"
                  icon={Icon.XMarkCircle}
                  shortcut={{ modifiers: ["cmd", "shift"], key: "backspace" }}
                  onAction={() => clearPriority(folder.path)}
                />
              )}
              <Action.ShowInFinder path={folder.path} />
              <Action.OpenWith path={folder.path} />
              <Action.CopyToClipboard
                title="Copy Path"
                content={folder.path}
                shortcut={{ modifiers: ["cmd"], key: "c" }}
              />
            </ActionPanel>
          }
        />
      )})
    }
    </List>
  );
}

function CommandSelectionList({ folder, onSelectCommand }: { 
  folder: Folder; 
  onSelectCommand: (path: string, command: string) => Promise<void>;
}) {
  const { pop } = useNavigation();

  return (
    <List navigationTitle={`Run Command on ${folder.name}`}>
      {COMMAND_OPTIONS.map((option) => (
        <List.Item
          key={option.title}
          title={option.title}
          icon={option.icon}
          actions={
            <ActionPanel>
              <Action
                title="Set as Default"
                icon={Icon.Star}
                onAction={async () => {
                  await onSelectCommand(folder.path, option.command);
                  pop();
                }}
              />
              <Action
                title="Run and Set as Default"
                icon={Icon.Terminal}
                shortcut={{ modifiers: ["cmd"], key: "return" }}
                onAction={async () => {
                  await onSelectCommand(folder.path, option.command);
                  const command = option.command.replace(/\{folder\}/g, folder.path);
                  await showToast({
                    style: Toast.Style.Animated,
                    title: "Running command...",
                  });
                  try {
                    if (option.type === "url") {
                      await execAsync(`open "${command}"`);
                    } else {
                      await execAsync(command, { cwd: folder.path });
                    }
                    await popToRoot();
                    await closeMainWindow({ clearRootSearch: true });
                  } catch (error) {
                    await showToast({
                      style: Toast.Style.Failure,
                      title: "Command failed",
                      message: error instanceof Error ? error.message : "Unknown error",
                    });
                  }
                  pop();
                }}
              />
            </ActionPanel>
          }
        />
      ))}
    </List>
  );
}

function PrioritySelectionList({ folder, onSetPriority }: { 
  folder: Folder; 
  onSetPriority: (path: string, priority: number) => Promise<void>;
}) {
  const { pop } = useNavigation();

  return (
    <List navigationTitle={`Set Priority for ${folder.name}`}>
      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
        <List.Item
          key={num}
          title={`Priority ${num}`}
          icon={Icon.Hashtag}
          actions={
            <ActionPanel>
              <Action
                title="Set Priority"
                icon={Icon.Check}
                onAction={async () => {
                  await onSetPriority(folder.path, num);
                  pop();
                }}
              />
            </ActionPanel>
          }
        />
      ))}
    </List>
  );
}
