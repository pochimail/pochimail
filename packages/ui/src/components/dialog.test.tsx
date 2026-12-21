import { Button } from "@pochimail/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@pochimail/ui/components/dialog";
import {
  Sidebar,
  SidebarInset,
  SidebarLayout,
  SidebarProvider,
} from "@pochimail/ui/components/sidebar";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, it } from "vitest";

function Controlled() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Sentence</DialogDescription>
        </DialogContent>
      </Dialog>
    </>
  );
}

function InShell() {
  return (
    <SidebarProvider>
      <SidebarLayout>
        <Sidebar>
          <button type="button">Nav</button>
        </Sidebar>
        <SidebarInset>
          <Controlled />
        </SidebarInset>
      </SidebarLayout>
    </SidebarProvider>
  );
}

const open = async () => {
  const opener = screen.getByRole("button", { name: "Open" });
  await userEvent.click(opener);
  return opener;
};

// Guards: a dialog scrim that dims the sidebar or the whole window inside the app.
it("opens inside the page layer with its scrim off the sidebar", async () => {
  render(<InShell />);
  await open();
  const layer = document.querySelector("[data-slot=page-sheet] [data-slot=page-layer]");
  expect(layer?.contains(screen.getByRole("dialog"))).toBe(true);
  expect(layer?.querySelector("[data-slot=dialog-overlay]")).toBeTruthy();
  expect(document.querySelector("[data-slot=sidebar] [data-slot=dialog-overlay]")).toBeNull();
});

// Guards: focus lost to the page body when a dialog opened without a trigger closes.
it("returns focus to the opener without a Radix trigger", async () => {
  render(<Controlled />);
  const opener = await open();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(opener);
});

// Guards: a dialog outside the app shell (Setup, storage) that sits under the page's own controls.
it("falls back to the body above the page outside SidebarProvider", async () => {
  render(<Controlled />);
  await open();
  const dialog = screen.getByRole("dialog");
  const overlay = document.querySelector<HTMLElement>("[data-slot=dialog-overlay]");
  expect(document.querySelector("[data-slot=page-layer]")).toBeNull();
  expect(document.body.contains(dialog)).toBe(true);
  expect(dialog.classList.contains("z-50")).toBe(true);
  expect(overlay?.classList.contains("z-50")).toBe(true);
});
