import { Loader2 } from "lucide-react";

interface ToolCallDisplayProps {
  toolName: string;
  args: Record<string, unknown>;
  state: "call" | "result" | "partial-call";
  result?: unknown;
}

type StrReplaceCommand = "view" | "create" | "str_replace" | "insert" | "undo_edit";
type FileManagerCommand = "rename" | "delete";

function stripLeadingSlash(path: string): string {
  return path.startsWith("/") ? path.slice(1) : path;
}

function getPath(args: Record<string, unknown>): string | null {
  if (typeof args.path === "string") {
    return stripLeadingSlash(args.path);
  }
  return null;
}

function getNewPath(args: Record<string, unknown>): string | null {
  if (typeof args.new_path === "string") {
    return stripLeadingSlash(args.new_path);
  }
  return null;
}

function getCommand(args: Record<string, unknown>): string | null {
  if (typeof args.command === "string") {
    return args.command;
  }
  return null;
}

function generateStrReplaceMessage(
  command: StrReplaceCommand,
  path: string | null,
  isCompleted: boolean
): string {
  const displayPath = path || "file";

  switch (command) {
    case "view":
      return isCompleted ? `Viewed ${displayPath}` : `Viewing ${displayPath}...`;
    case "create":
      return isCompleted ? `Created ${displayPath}` : `Creating ${displayPath}...`;
    case "str_replace":
      return isCompleted ? `Edited ${displayPath}` : `Editing ${displayPath}...`;
    case "insert":
      return isCompleted ? `Inserted into ${displayPath}` : `Inserting into ${displayPath}...`;
    case "undo_edit":
      return isCompleted ? `Undid edit to ${displayPath}` : `Undoing edit to ${displayPath}...`;
    default:
      return isCompleted ? `Modified ${displayPath}` : `Modifying ${displayPath}...`;
  }
}

function generateFileManagerMessage(
  command: FileManagerCommand,
  path: string | null,
  newPath: string | null,
  isCompleted: boolean
): string {
  const displayPath = path || "file";

  switch (command) {
    case "rename":
      if (isCompleted && newPath) {
        return `Renamed ${displayPath} to ${newPath}`;
      }
      return isCompleted ? `Renamed ${displayPath}` : `Renaming ${displayPath}...`;
    case "delete":
      return isCompleted ? `Deleted ${displayPath}` : `Deleting ${displayPath}...`;
    default:
      return isCompleted ? `Modified ${displayPath}` : `Modifying ${displayPath}...`;
  }
}

function generateMessage(
  toolName: string,
  args: Record<string, unknown>,
  isCompleted: boolean
): string {
  const command = getCommand(args);
  const path = getPath(args);

  if (!command) {
    return toolName;
  }

  if (toolName === "str_replace_editor") {
    return generateStrReplaceMessage(command as StrReplaceCommand, path, isCompleted);
  }

  if (toolName === "file_manager") {
    const newPath = getNewPath(args);
    return generateFileManagerMessage(command as FileManagerCommand, path, newPath, isCompleted);
  }

  return toolName;
}

export function ToolCallDisplay({ toolName, args, state, result }: ToolCallDisplayProps) {
  const isCompleted = state === "result" && result !== undefined;
  const message = generateMessage(toolName, args, isCompleted);

  return (
    <div className="inline-flex items-center gap-2 mt-2 px-3 py-1.5 bg-neutral-50 rounded-lg text-xs font-mono border border-neutral-200">
      {isCompleted ? (
        <>
          <div className="w-2 h-2 rounded-full bg-emerald-500" data-testid="success-indicator"></div>
          <span className="text-neutral-700">{message}</span>
        </>
      ) : (
        <>
          <Loader2 className="w-3 h-3 animate-spin text-blue-600" data-testid="loading-spinner" />
          <span className="text-neutral-700">{message}</span>
        </>
      )}
    </div>
  );
}
