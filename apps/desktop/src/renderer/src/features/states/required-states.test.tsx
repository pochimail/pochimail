// @vitest-environment jsdom

import { setLocale } from "@pochimail/ui/i18n/format.ts";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EmptyCategoryState } from "#renderer/lib/empty-category-state.tsx";
import { NeedsReconnectState } from "./required-states.tsx";

const navigate = vi.fn();
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigate }));

afterEach(() => {
  cleanup();
  setLocale("en");
});

type Case = {
  name: string;
  ui: (onAction: () => void, onSecondary: () => void) => React.ReactElement;
  role: "alert" | "status";
  title: string;
  primary: string;
  secondary?: string;
};
const cases: Case[] = [
  {
    name: "account needs reconnecting",
    ui: (a, s) => (
      <NeedsReconnectState name="me@example.com" provider="gmail" onAction={a} onSecondary={s} />
    ),
    role: "status",
    title: "me@example.com signed out, so I can’t read it.",
    primary: "Reconnect Gmail",
    secondary: "Remove account",
  },
];

describe("required states (brief §6)", () => {
  for (const c of cases) {
    it(`${c.name}: is announced as ${c.role} and named by its failure (guards a silent or unnamed state)`, () => {
      render(
        c.ui(
          () => {},
          () => {},
        ),
      );
      expect(screen.getByRole(c.role).textContent).toContain(c.title);
    });

    it(`${c.name}: offers exactly one primary action that fires (guards a dead end or two primaries)`, async () => {
      const onAction = vi.fn();
      const onSecondary = vi.fn();
      render(c.ui(onAction, onSecondary));
      const buttons = screen.getAllByRole("button");
      expect(buttons.length).toBe(c.secondary ? 2 : 1);
      await userEvent.click(screen.getByRole("button", { name: c.primary }));
      expect(onAction).toHaveBeenCalledTimes(1);
      if (c.secondary) {
        await userEvent.click(screen.getByRole("button", { name: c.secondary }));
        expect(onSecondary).toHaveBeenCalledTimes(1);
      }
    });
  }

  it("empty category: is a named status whose one action leads to the overview (guards a dead end)", async () => {
    render(<EmptyCategoryState />);
    expect(screen.getByRole("status", { name: "Nothing to clean here" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Back to overview" }));
    expect(navigate).toHaveBeenCalledWith({ to: "/overview" });
  });

  it("renders French and Japanese copy from the catalog (guards a hard-coded English state)", () => {
    setLocale("fr");
    render(<EmptyCategoryState />);
    expect(screen.getByRole("status", { name: "Rien à nettoyer ici" })).toBeTruthy();
    cleanup();
    setLocale("ja");
    render(<EmptyCategoryState />);
    expect(screen.getByRole("button", { name: "概要に戻る" })).toBeTruthy();
  });
});
