import { test, expect, describe, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { ToolCallDisplay } from "../ToolCallDisplay";

describe("ToolCallDisplay", () => {
  afterEach(() => {
    cleanup();
  });
  describe("str_replace_editor tool", () => {
    describe("view command", () => {
      test("shows 'Viewing...' when in progress", () => {
        render(
          <ToolCallDisplay
            toolName="str_replace_editor"
            args={{ command: "view", path: "/App.jsx" }}
            state="call"
          />
        );
        expect(screen.getByText("Viewing App.jsx...")).toBeDefined();
        expect(screen.getByTestId("loading-spinner")).toBeDefined();
      });

      test("shows 'Viewed' when completed", () => {
        render(
          <ToolCallDisplay
            toolName="str_replace_editor"
            args={{ command: "view", path: "/App.jsx" }}
            state="result"
            result="File contents here"
          />
        );
        expect(screen.getByText("Viewed App.jsx")).toBeDefined();
        expect(screen.getByTestId("success-indicator")).toBeDefined();
      });
    });

    describe("create command", () => {
      test("shows 'Creating...' when in progress", () => {
        render(
          <ToolCallDisplay
            toolName="str_replace_editor"
            args={{ command: "create", path: "/components/Button.jsx" }}
            state="call"
          />
        );
        expect(screen.getByText("Creating components/Button.jsx...")).toBeDefined();
      });

      test("shows 'Created' when completed", () => {
        render(
          <ToolCallDisplay
            toolName="str_replace_editor"
            args={{ command: "create", path: "/components/Button.jsx" }}
            state="result"
            result="File created"
          />
        );
        expect(screen.getByText("Created components/Button.jsx")).toBeDefined();
      });
    });

    describe("str_replace command", () => {
      test("shows 'Editing...' when in progress", () => {
        render(
          <ToolCallDisplay
            toolName="str_replace_editor"
            args={{ command: "str_replace", path: "/App.jsx", old_str: "foo", new_str: "bar" }}
            state="call"
          />
        );
        expect(screen.getByText("Editing App.jsx...")).toBeDefined();
      });

      test("shows 'Edited' when completed", () => {
        render(
          <ToolCallDisplay
            toolName="str_replace_editor"
            args={{ command: "str_replace", path: "/App.jsx", old_str: "foo", new_str: "bar" }}
            state="result"
            result="Replacement made"
          />
        );
        expect(screen.getByText("Edited App.jsx")).toBeDefined();
      });
    });

    describe("insert command", () => {
      test("shows 'Inserting into...' when in progress", () => {
        render(
          <ToolCallDisplay
            toolName="str_replace_editor"
            args={{ command: "insert", path: "/App.jsx", insert_line: 5, new_str: "new code" }}
            state="call"
          />
        );
        expect(screen.getByText("Inserting into App.jsx...")).toBeDefined();
      });

      test("shows 'Inserted into' when completed", () => {
        render(
          <ToolCallDisplay
            toolName="str_replace_editor"
            args={{ command: "insert", path: "/App.jsx", insert_line: 5, new_str: "new code" }}
            state="result"
            result="Text inserted"
          />
        );
        expect(screen.getByText("Inserted into App.jsx")).toBeDefined();
      });
    });

    describe("undo_edit command", () => {
      test("shows 'Undoing edit to...' when in progress", () => {
        render(
          <ToolCallDisplay
            toolName="str_replace_editor"
            args={{ command: "undo_edit", path: "/App.jsx" }}
            state="call"
          />
        );
        expect(screen.getByText("Undoing edit to App.jsx...")).toBeDefined();
      });

      test("shows 'Undid edit to' when completed", () => {
        render(
          <ToolCallDisplay
            toolName="str_replace_editor"
            args={{ command: "undo_edit", path: "/App.jsx" }}
            state="result"
            result="Undo complete"
          />
        );
        expect(screen.getByText("Undid edit to App.jsx")).toBeDefined();
      });
    });
  });

  describe("file_manager tool", () => {
    describe("rename command", () => {
      test("shows 'Renaming...' when in progress", () => {
        render(
          <ToolCallDisplay
            toolName="file_manager"
            args={{ command: "rename", path: "/old.jsx", new_path: "/new.jsx" }}
            state="call"
          />
        );
        expect(screen.getByText("Renaming old.jsx...")).toBeDefined();
      });

      test("shows 'Renamed X to Y' when completed with new_path", () => {
        render(
          <ToolCallDisplay
            toolName="file_manager"
            args={{ command: "rename", path: "/old.jsx", new_path: "/new.jsx" }}
            state="result"
            result={{ success: true }}
          />
        );
        expect(screen.getByText("Renamed old.jsx to new.jsx")).toBeDefined();
      });

      test("shows 'Renamed X' when completed without new_path", () => {
        render(
          <ToolCallDisplay
            toolName="file_manager"
            args={{ command: "rename", path: "/old.jsx" }}
            state="result"
            result={{ success: true }}
          />
        );
        expect(screen.getByText("Renamed old.jsx")).toBeDefined();
      });
    });

    describe("delete command", () => {
      test("shows 'Deleting...' when in progress", () => {
        render(
          <ToolCallDisplay
            toolName="file_manager"
            args={{ command: "delete", path: "/unused.jsx" }}
            state="call"
          />
        );
        expect(screen.getByText("Deleting unused.jsx...")).toBeDefined();
      });

      test("shows 'Deleted' when completed", () => {
        render(
          <ToolCallDisplay
            toolName="file_manager"
            args={{ command: "delete", path: "/unused.jsx" }}
            state="result"
            result={{ success: true }}
          />
        );
        expect(screen.getByText("Deleted unused.jsx")).toBeDefined();
      });
    });
  });

  describe("edge cases", () => {
    test("falls back to tool name when args are empty", () => {
      render(
        <ToolCallDisplay
          toolName="str_replace_editor"
          args={{}}
          state="call"
        />
      );
      expect(screen.getByText("str_replace_editor")).toBeDefined();
    });

    test("falls back to tool name for unknown tool", () => {
      render(
        <ToolCallDisplay
          toolName="unknown_tool"
          args={{ command: "do_something", path: "/file.txt" }}
          state="call"
        />
      );
      expect(screen.getByText("unknown_tool")).toBeDefined();
    });

    test("uses 'file' as fallback when path is missing", () => {
      render(
        <ToolCallDisplay
          toolName="str_replace_editor"
          args={{ command: "create" }}
          state="call"
        />
      );
      expect(screen.getByText("Creating file...")).toBeDefined();
    });

    test("handles deeply nested paths", () => {
      render(
        <ToolCallDisplay
          toolName="str_replace_editor"
          args={{ command: "create", path: "/src/components/ui/Button.jsx" }}
          state="result"
          result="Created"
        />
      );
      expect(screen.getByText("Created src/components/ui/Button.jsx")).toBeDefined();
    });

    test("handles paths without leading slash", () => {
      render(
        <ToolCallDisplay
          toolName="str_replace_editor"
          args={{ command: "create", path: "App.jsx" }}
          state="result"
          result="Created"
        />
      );
      expect(screen.getByText("Created App.jsx")).toBeDefined();
    });

    test("handles partial-call state as in-progress", () => {
      render(
        <ToolCallDisplay
          toolName="str_replace_editor"
          args={{ command: "create", path: "/App.jsx" }}
          state="partial-call"
        />
      );
      expect(screen.getByText("Creating App.jsx...")).toBeDefined();
      expect(screen.getByTestId("loading-spinner")).toBeDefined();
    });
  });

  describe("visual indicators", () => {
    test("shows spinner for in-progress state", () => {
      const { container } = render(
        <ToolCallDisplay
          toolName="str_replace_editor"
          args={{ command: "create", path: "/App.jsx" }}
          state="call"
        />
      );
      expect(screen.getByTestId("loading-spinner")).toBeDefined();
      expect(screen.queryByTestId("success-indicator")).toBeNull();
    });

    test("shows success indicator for completed state", () => {
      const { container } = render(
        <ToolCallDisplay
          toolName="str_replace_editor"
          args={{ command: "create", path: "/App.jsx" }}
          state="result"
          result="Done"
        />
      );
      expect(screen.getByTestId("success-indicator")).toBeDefined();
      expect(screen.queryByTestId("loading-spinner")).toBeNull();
    });

    test("applies correct container styling", () => {
      const { container } = render(
        <ToolCallDisplay
          toolName="str_replace_editor"
          args={{ command: "create", path: "/App.jsx" }}
          state="call"
        />
      );
      const div = container.firstChild as HTMLElement;
      expect(div.className).toContain("inline-flex");
      expect(div.className).toContain("bg-neutral-50");
      expect(div.className).toContain("rounded-lg");
      expect(div.className).toContain("font-mono");
    });
  });
});
