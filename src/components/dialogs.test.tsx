import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConfirmDeleteDialog } from "@/projects/confirm-delete-dialog";
import { UpdateAvailableDialog } from "@/components/update-available-dialog";
import { Atmosphere } from "@/components/atmosphere";

describe("dialogs and overlays", () => {
  describe("ConfirmDeleteDialog", () => {
    it("renders title, message, and triggers confirm/cancel", async () => {
      const user = userEvent.setup();
      const onConfirm = vi.fn();
      const onClose = vi.fn();

      render(
        <ConfirmDeleteDialog
          open={true}
          title="Delete project"
          message="Are you sure you want to delete this project?"
          onClose={onClose}
          onConfirm={onConfirm}
        />,
      );

      expect(screen.getByText("Delete project")).toBeInTheDocument();
      expect(
        screen.getByText("Are you sure you want to delete this project?"),
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Delete" })).toHaveAttribute(
        "data-variant",
        "destructive",
      );

      await user.click(screen.getByRole("button", { name: "Cancel" }));
      expect(onClose).toHaveBeenCalled();

      await user.click(screen.getByRole("button", { name: "Delete" }));
      expect(onConfirm).toHaveBeenCalled();
    });
  });

  describe("UpdateAvailableDialog", () => {
    it("renders version badge and release options", async () => {
      const user = userEvent.setup();
      const onOpen = vi.fn();
      const onLater = vi.fn();
      const onSkip = vi.fn();

      render(
        <UpdateAvailableDialog
          open={true}
          currentVersion="0.1.0"
          latest={{
            version: "0.2.0",
            tagName: "v0.2.0",
            htmlUrl: "https://github.com",
            name: "Foxman 0.2.0",
          }}
          onOpenRelease={onOpen}
          onLater={onLater}
          onSkip={onSkip}
        />,
      );

      expect(screen.getByText("v0.1.0")).toBeInTheDocument();
      expect(screen.getByText("v0.2.0")).toBeInTheDocument();

      await user.click(
        screen.getByRole("button", { name: /Open release page/i }),
      );
      expect(onOpen).toHaveBeenCalled();

      await user.click(screen.getByRole("button", { name: "Later" }));
      expect(onLater).toHaveBeenCalled();

      await user.click(screen.getByRole("button", { name: "Skip this version" }));
      expect(onSkip).toHaveBeenCalled();
    });
  });

  describe("Atmosphere", () => {
    it("renders atmosphere background elements", () => {
      const { container } = render(
        <Atmosphere variant="fixed" className="test-atm" />,
      );
      expect(container.firstChild).toHaveClass("test-atm");
    });

    it("renders the absolute variant", () => {
      const { container } = render(<Atmosphere variant="absolute" />);
      expect(container.firstChild).toHaveClass("absolute");
    });
  });
});
