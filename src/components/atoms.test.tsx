import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrandMark } from "@/components/brand-mark";
import { DialogIcon } from "@/components/dialog-icon";
import { ThemeToggle } from "@/components/theme-toggle";

describe("atomic components", () => {
  describe("BrandMark", () => {
    it("renders image with alt title", () => {
      render(<BrandMark title="Foxman App" className="my-brand" />);
      const img = screen.getByAltText("Foxman App");
      expect(img).toBeInTheDocument();
      expect(img).toHaveClass("my-brand");
      expect(img).toHaveAttribute("src", "/foxman-icon.png");
    });
  });

  describe("DialogIcon", () => {
    it("renders children with fox tone by default", () => {
      const { container } = render(
        <DialogIcon>
          <span>icon</span>
        </DialogIcon>,
      );
      expect(container.firstChild).toHaveClass("text-fox");
      expect(screen.getByText("icon")).toBeInTheDocument();
    });

    it("renders with danger tone", () => {
      const { container } = render(
        <DialogIcon tone="danger">
          <span>alert</span>
        </DialogIcon>,
      );
      expect(container.firstChild).toHaveClass("text-destructive");
    });
  });

  describe("ThemeToggle", () => {
    it("cycles theme on button click", async () => {
      const user = userEvent.setup();
      const onCycle = vi.fn();
      render(<ThemeToggle theme="dark" onCycle={onCycle} />);

      const btn = screen.getByRole("button", { name: "Theme: dark" });
      expect(btn).toBeInTheDocument();
      await user.click(btn);
      expect(onCycle).toHaveBeenCalledTimes(1);
    });

    it("renders system and light icons accurately", () => {
      const { rerender } = render(
        <ThemeToggle theme="system" onCycle={vi.fn()} />,
      );
      expect(
        screen.getByRole("button", { name: "Theme: system" }),
      ).toBeInTheDocument();

      rerender(<ThemeToggle theme="light" onCycle={vi.fn()} />);
      expect(
        screen.getByRole("button", { name: "Theme: light" }),
      ).toBeInTheDocument();
    });

    it("opens the theme menu and selects a theme", async () => {
      const user = userEvent.setup();
      const onSelectTheme = vi.fn();
      render(
        <ThemeToggle theme="system" label="System" onSelectTheme={onSelectTheme} />,
      );

      await user.click(screen.getByRole("button", { name: "Theme: System" }));
      await user.click(screen.getByRole("menuitemradio", { name: "Dark" }));
      expect(onSelectTheme).toHaveBeenCalledWith("dark");
    });
  });
});
