import { Tabs, TabsContent, TabsList, TabsTrigger } from "@pochimail/ui/components/tabs";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";

// Guards: a header switch that is not a tablist, so assistive technology cannot tell which view is shown or move between views with the arrow keys.
it("marks the shown tab selected and moves between tabs with the arrow keys", async () => {
  const user = userEvent.setup();
  render(
    <Tabs defaultValue="a">
      <TabsList aria-label="Views">
        <TabsTrigger value="a">First</TabsTrigger>
        <TabsTrigger value="b">Second</TabsTrigger>
      </TabsList>
      <TabsContent value="a">One</TabsContent>
      <TabsContent value="b">Two</TabsContent>
    </Tabs>,
  );
  expect(screen.getByRole("tab", { name: "First" }).getAttribute("aria-selected")).toBe("true");
  await user.click(screen.getByRole("tab", { name: "First" }));
  await user.keyboard("{ArrowRight}");
  expect(screen.getByRole("tab", { name: "Second" }).getAttribute("aria-selected")).toBe("true");
  expect(screen.getByRole("tabpanel").textContent).toBe("Two");
});
