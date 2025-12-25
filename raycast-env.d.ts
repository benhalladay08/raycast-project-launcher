/// <reference types="@raycast/api">

/* 🚧 🚧 🚧
 * This file is auto-generated from the extension's manifest.
 * Do not modify manually. Instead, update the `package.json` file.
 * 🚧 🚧 🚧 */

/* eslint-disable @typescript-eslint/ban-types */

type ExtensionPreferences = {
  /** Folder Path - Path to the directory to browse */
  "folderPath": string,
  /** Alias/Symlink Filter - How to handle symbolic links (aliases) */
  "aliasFilter": "exclude" | "include" | "only"
}

/** Preferences accessible in all the extension's commands */
declare type Preferences = ExtensionPreferences

declare namespace Preferences {
  /** Preferences accessible in the `browse-folders` command */
  export type BrowseFolders = ExtensionPreferences & {}
}

declare namespace Arguments {
  /** Arguments passed to the `browse-folders` command */
  export type BrowseFolders = {}
}

