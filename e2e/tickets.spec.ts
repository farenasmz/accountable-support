import { expect, test } from "@playwright/test";

type Page = import("@playwright/test").Page;

const rows = (page: Page) => page.locator("table.tickets tbody tr");

/** Waits for the list to show tickets, then checks that every one has this value in the column (counted from 1). */
async function expectColumn(page: Page, column: number, value: string) {
  const cells = rows(page).locator(`td:nth-child(${column})`);
  await expect(cells.first()).toHaveText(value);
  await expect(cells.filter({ hasNotText: new RegExp(`^${value}$`) })).toHaveCount(0);
}

test("starts on the ticket list with the sample data", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/tickets$/);
  await expect(page.getByRole("heading", { name: "Tickets" })).toBeVisible();
  await expect(page.getByText("150 tickets")).toBeVisible();
  await expect(rows(page)).toHaveCount(150);
});

test("searches subjects, customers and organizations", async ({ page }) => {
  await page.goto("/tickets");
  await page.getByRole("searchbox").fill("Kestrel");
  await expect(page.getByText("tickets match your filters")).toBeVisible();
  await expectColumn(page, 4, "Kestrel Freight");
  expect(await rows(page).count()).toBeLessThan(150);
  await page.getByRole("searchbox").fill("qqqqqq");
  await expect(page.getByText("No tickets match")).toBeVisible();
});

test("filters by status, priority, organization and assignee, and clears them", async ({ page }) => {
  await page.goto("/tickets");
  await page.getByLabel("Status").selectOption("Open");
  await expectColumn(page, 6, "Open");
  await page.getByLabel("Priority").selectOption("Normal");
  await expectColumn(page, 5, "Normal");
  await expectColumn(page, 6, "Open");

  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(rows(page)).toHaveCount(150);

  await page.getByLabel("Assignee").selectOption("Unassigned");
  await expectColumn(page, 7, "Unassigned");
  await page.getByLabel("Assignee").selectOption("Everyone");
  await page.getByLabel("Organization").selectOption("Harbor & Pine");
  await expectColumn(page, 4, "Harbor & Pine");
});

test("sorts by a column and keeps the filters in the address", async ({ page }) => {
  await page.goto("/tickets");
  await page.getByRole("button", { name: /^Priority/ }).click();
  await expect(page).toHaveURL(/sort=priority&order=desc/);
  await expect(rows(page).first().locator("td:nth-child(5)")).toHaveText("Urgent");
  await page.getByRole("button", { name: /^Priority/ }).click();
  await expect(rows(page).first().locator("td:nth-child(5)")).toHaveText("Low");
  await page.reload();
  await expect(rows(page).first().locator("td:nth-child(5)")).toHaveText("Low");
});

test("shows the targets and filters to breached tickets", async ({ page }) => {
  await page.goto("/tickets");
  await expect(rows(page).first().locator("td:nth-child(10)")).not.toBeEmpty();
  await page.getByLabel("Breached only").click();
  await expect(page.getByLabel("Breached only")).toBeChecked();
  await expect(page).toHaveURL(/sla=breached/);
  await expect(page.getByText("tickets match your filters")).toBeVisible();
  const count = await rows(page).count();
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThan(150);
  await expect(rows(page).filter({ hasNot: page.locator(".sla-breached, .sla-missed") })).toHaveCount(0);
  await rows(page).first().getByRole("link").click();
  await expect(page.getByText("This ticket is past a target.")).toBeVisible();
});

test("opens a ticket from the list", async ({ page }) => {
  await page.goto("/tickets");
  const first = rows(page).first();
  const subject = (await first.locator("td.subject").textContent())!;
  await first.getByRole("link").click();
  await expect(page.getByRole("heading", { name: subject })).toBeVisible();
  await page.getByRole("link", { name: "Back to tickets" }).click();
  await expect(rows(page)).toHaveCount(150);
});

test("adds a ticket, and it is still there after a refresh", async ({ page }) => {
  await page.goto("/tickets");
  await page.getByRole("button", { name: "New ticket" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Organization").selectOption("Northlight Dental");
  await expect(dialog.getByLabel("Customer", { exact: true })).toHaveValue(/.+/);
  await dialog.getByLabel("Subject").fill("Reception PC will not start");
  await dialog.getByLabel("What the customer reported").fill("It shows a black screen after the logo.");
  await dialog.getByLabel("Priority").selectOption("High");
  await dialog.getByLabel("Assignee").selectOption("Maya Brooks");
  await dialog.getByRole("button", { name: "Add ticket" }).click();

  await expect(page.getByRole("status")).toContainText("added");
  await expect(page.getByText("151 tickets")).toBeVisible();
  await page.reload();
  await expect(page.getByText("151 tickets")).toBeVisible();
  await page.getByRole("searchbox").fill("Reception PC will not start");
  await expect(rows(page)).toHaveCount(1);
  const row = rows(page).first();
  await expect(row).toContainText("Northlight Dental");
  await expect(row).toContainText("Priya Nair");
  await expect(row).toContainText("High");
  await expect(row).toContainText("New");
  await expect(row).toContainText("Maya Brooks");
});
