import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import { Spinner } from "@/components/ui/Spinner";
import { Button } from "@/components/ui/Button";
import { PageLoader } from "@/components/ui/States";

describe("Spinner and Button loading behavior", () => {
  it("renders decorative circular spinner inside loading Button and blocks duplicate clicks", () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Saving...
      </Button>,
    );

    const btn = screen.getByRole("button", { name: /Saving\.\.\./i });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("aria-busy", "true");
    expect(btn).toHaveAttribute("data-loading", "true");

    const spinner = screen.getByTestId("loading-spinner");
    expect(spinner).toHaveAttribute("aria-hidden", "true");
    expect(spinner.querySelector("svg")).toHaveClass("elyqor-spinner");

    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("renders accessible status role when standalone Spinner has a label", () => {
    render(<Spinner label="Loading data" size="lg" />);
    const status = screen.getByRole("status");
    expect(status).toBeInTheDocument();
    expect(screen.getByText("Loading data")).toHaveClass("sr-only");
    expect(status.querySelector("svg")).toHaveClass("elyqor-spinner");
  });

  it("renders shared circular Spinner inside PageLoader", () => {
    render(<PageLoader message="Preparing workspace..." />);
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.getByTestId("loading-spinner").querySelector("svg")).toHaveClass("elyqor-spinner");
    expect(screen.getByText("Preparing workspace...")).toBeInTheDocument();
  });
});
