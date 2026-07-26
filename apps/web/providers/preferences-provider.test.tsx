import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { ThemeSwitch } from "@/components/preferences/theme-switch";
import { PreferencesProvider } from "@/providers/preferences-provider";

describe("PreferencesProvider", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.dataset.theme = "aurore";
  });

  it("applique et persiste le thème sombre", async () => {
    const user = userEvent.setup();
    render(
      <PreferencesProvider>
        <ThemeSwitch />
      </PreferencesProvider>,
    );

    await user.click(screen.getByRole("button", { name: /sombre/i }));

    expect(document.documentElement).toHaveAttribute("data-theme", "minuit");
    expect(window.localStorage.getItem("rentease:theme")).toBe("minuit");
  });
});
