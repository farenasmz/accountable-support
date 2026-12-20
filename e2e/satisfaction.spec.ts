import { expect, test } from "@playwright/test";

test("a customer rates a solved ticket and the team sees it", async ({ page }) => {
  // Find a solved ticket with no rating yet: its Rating cell shows a dash.
  await page.goto("/tickets?status=Solved");
  const unrated = page.locator("table.tickets tbody tr", { has: page.locator("td:last-child", { hasText: /^-$/ }) });
  await expect(unrated.first()).toBeVisible();
  const number = (await unrated.first().locator("td").first().textContent())!;
  await unrated.first().getByRole("link").click();

  // The ticket shows the satisfaction link.
  await expect(page.getByText("hasn't rated this answer yet")).toBeVisible();
  await page.getByRole("link", { name: /\/satisfaction\// }).click();

  // The customer's page.
  await expect(page.getByRole("heading", { name: "How did we do?" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Tickets" })).toHaveCount(0);
  await page.getByRole("button", { name: "Send rating" }).click();
  await expect(page.getByRole("alert")).toContainText("Choose a rating");
  await page.getByLabel(/^5/).check({ force: true });
  await page.getByLabel("Comment (optional)").fill("Sorted within the hour, thank you.");
  await page.getByRole("button", { name: "Send rating" }).click();
  await expect(page.getByRole("heading", { name: "Thank you for your feedback" })).toBeVisible();

  // It is kept after a refresh, and the form is gone.
  await page.reload();
  await expect(page.getByRole("heading", { name: "You've already rated this ticket" })).toBeVisible();

  // The ticket page and the list show it.
  await page.goto(`/tickets/${number}`);
  await expect(page.getByText("Sorted within the hour, thank you.")).toBeVisible();
  await expect(page.getByRole("img", { name: "5 out of 5" })).toBeVisible();
  await page.goto("/tickets?q=" + number);
  await expect(page.locator("table.tickets tbody tr").first().getByRole("img", { name: "5 out of 5" })).toBeVisible();
});

test("an unsolved ticket has no satisfaction page", async ({ page }) => {
  await page.goto("/tickets?status=Open");
  const number = (await page.locator("table.tickets tbody tr td").first().textContent())!;
  await page.goto(`/satisfaction/${number}`);
  await expect(page.getByRole("alert")).toContainText("couldn't find");
});
