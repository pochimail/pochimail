import { Button } from "@pochimail/ui/components/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetCornerClose,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@pochimail/ui/components/sheet";
import {
  Sidebar,
  SidebarInset,
  SidebarLayout,
  SidebarProvider,
} from "@pochimail/ui/components/sidebar";
import { Toaster, toast, undoToast } from "@pochimail/ui/components/sonner";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";

function Harness() {
  return (
    <>
      <button type="button">Before</button>
      <Sheet>
        <SheetTrigger asChild>
          <Button>Open</Button>
        </SheetTrigger>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Title</SheetTitle>
            <SheetDescription>Sentence</SheetDescription>
          </SheetHeader>
          <SheetClose asChild>
            <Button variant="ghost">Later</Button>
          </SheetClose>
          <Button>Review</Button>
          <SheetCornerClose />
        </SheetContent>
      </Sheet>
    </>
  );
}

const open = async () => {
  const opener = screen.getByRole("button", { name: "Open" });
  await userEvent.click(opener);
  return opener;
};

it("Esc closes the sheet and returns focus to the opener (guards focus lost to the page body)", async () => {
  render(<Harness />);
  const opener = await open();
  expect(screen.getByRole("dialog", { name: "Title" })).toBeTruthy();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(opener);
});

it.each([
  ["the × button", () => screen.getByRole("button", { name: "Close" })],
  ["a SheetClose action", () => screen.getByRole("button", { name: "Later" })],
])(
  "%s closes the sheet and returns focus to the opener (guards a dead close control)",
  async (_n, control) => {
    render(<Harness />);
    const opener = await open();
    await userEvent.click(control());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);
  },
);

it("traps Tab inside the open sheet and labels it by its title and sentence (guards focus escaping to the page behind)", async () => {
  render(<Harness />);
  await open();
  const dialog = screen.getByRole("dialog", { name: "Title" });
  expect(dialog.getAttribute("aria-describedby")).toBeTruthy();
  for (let i = 0; i < 6; i++) {
    await userEvent.tab();
    expect(dialog.contains(document.activeElement)).toBe(true);
  }
  await userEvent.tab({ shift: true });
  expect(dialog.contains(document.activeElement)).toBe(true);
});

function Controlled() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open</Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent>
          <SheetTitle>Title</SheetTitle>
          <SheetDescription>Sentence</SheetDescription>
          <SheetCornerClose />
        </SheetContent>
      </Sheet>
    </>
  );
}

it("returns focus to the button that opened a sheet without a trigger (guards focus lost to the page body)", async () => {
  render(<Controlled />);
  const opener = await open();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(opener);
});

it("opens with its scrim inside the page sheet, not over the sidebar (guards a scrim that dims the whole window)", async () => {
  render(
    <SidebarProvider>
      <SidebarLayout>
        <Sidebar>
          <button type="button">Nav</button>
        </Sidebar>
        <SidebarInset>
          <Harness />
        </SidebarInset>
      </SidebarLayout>
    </SidebarProvider>,
  );
  await open();
  const layer = document.querySelector("[data-slot=page-sheet] [data-slot=page-layer]");
  expect(layer?.contains(screen.getByRole("dialog"))).toBe(true);
  expect(layer?.querySelector("[data-slot=sheet-overlay]")).toBeTruthy();
  expect(document.querySelector("[data-slot=sidebar] [data-slot=sheet-overlay]")).toBeNull();
});

it("mounts inside a given container (guards a sheet that cannot be framed in stories and tests)", async () => {
  const frame = document.createElement("div");
  document.body.append(frame);
  render(
    <Sheet defaultOpen>
      <SheetContent container={frame}>
        <SheetTitle>Framed</SheetTitle>
        <SheetDescription>In a frame</SheetDescription>
        <SheetCornerClose />
      </SheetContent>
    </Sheet>,
  );
  expect(frame.contains(screen.getByRole("dialog", { name: "Framed" }))).toBe(true);
  frame.remove();
});

afterEach(() => {
  toast.dismiss();
  cleanup();
});

async function openWithUndoToast() {
  const onUndo = vi.fn();
  render(
    <>
      <Harness />
      <Toaster />
    </>,
  );
  await open();
  act(() => {
    undoToast("Moved", onUndo);
  });
  return { onUndo, undo: await screen.findByRole("button", { name: "Undo" }) };
}

it("lets a pointer use a toast's Undo and stays open (guards an Undo that is dead, or that closes the sheet)", async () => {
  const { onUndo, undo } = await openWithUndoToast();
  await userEvent.click(undo);
  expect(onUndo).toHaveBeenCalledOnce();
  expect(screen.getByRole("dialog", { name: "Title" })).toBeTruthy();
});

it("lets the keyboard reach a toast's Undo and stays open (guards a focus trap that keeps Undo out of reach)", async () => {
  const { onUndo, undo } = await openWithUndoToast();
  await userEvent.keyboard("{Alt>}t{/Alt}");
  for (let press = 0; press < 4 && document.activeElement !== undo; press++) await userEvent.tab();
  expect(document.activeElement).toBe(undo);
  await userEvent.keyboard("{Enter}");
  expect(onUndo).toHaveBeenCalledOnce();
  expect(screen.getByRole("dialog", { name: "Title" })).toBeTruthy();
});
