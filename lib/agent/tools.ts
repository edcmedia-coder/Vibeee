import type Anthropic from "@anthropic-ai/sdk";

export const AGENT_TOOLS: Anthropic.Messages.Tool[] = [
  {
    name: "write_file",
    description:
      "Create or overwrite a file in the sandbox workspace. Provide the full intended content of the file. The path must be relative to the workspace root (no leading slash, no '..').",
    input_schema: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "Path relative to /home/user/workspace, e.g. 'app/page.tsx'",
        },
        content: {
          type: "string",
          description: "Full file contents. Will fully replace any existing file.",
        },
      },
      required: ["path", "content"],
    },
  },
  {
    name: "read_file",
    description:
      "Read a file from the sandbox workspace. Use before editing a file you did not write this session.",
    input_schema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Relative path from /home/user/workspace" },
      },
      required: ["path"],
    },
  },
  {
    name: "list_files",
    description:
      "List files in a directory (relative to /home/user/workspace). Excludes node_modules, .next, and .git.",
    input_schema: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "Directory relative to workspace root. Defaults to '.'.",
        },
        recursive: {
          type: "boolean",
          description: "If true, list up to 5 levels deep. Default false.",
        },
      },
    },
  },
  {
    name: "run_command",
    description:
      "Run a short shell command (max 30s) in the workspace directory. For non-interactive, non-long-running commands only. Do NOT use this to start the dev server — it is already running.",
    input_schema: {
      type: "object",
      properties: {
        command: { type: "string", description: "Shell command to run" },
        timeoutSec: {
          type: "number",
          description: "Timeout in seconds (1-30). Default 20.",
        },
      },
      required: ["command"],
    },
  },
  {
    name: "install_package",
    description:
      "Install an npm package into the workspace project. Use this instead of run_command for adding dependencies.",
    input_schema: {
      type: "object",
      properties: {
        name: {
          type: "string",
          description: "Package name, optionally with version (e.g. 'zod' or 'zod@^3')",
        },
        dev: {
          type: "boolean",
          description: "Install as a devDependency",
        },
      },
      required: ["name"],
    },
  },
  {
    name: "finish",
    description:
      "Signal that the user's request has been fully implemented and the preview reflects the requested changes. Call this exactly once when done.",
    input_schema: {
      type: "object",
      properties: {
        summary: {
          type: "string",
          description: "Short (1-3 sentence) summary of what was built or changed.",
        },
      },
      required: ["summary"],
    },
  },
];

export type ToolName =
  | "write_file"
  | "read_file"
  | "list_files"
  | "run_command"
  | "install_package"
  | "finish";
