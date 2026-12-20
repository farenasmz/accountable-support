import { expect, test } from "@playwright/test";

test("the dashboard shows the figures and charts from the sample data", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByText("150", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ticket volume by week" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Satisfaction over time" })).toBeVisible();
  // Four charts, each drawn as an svg.
  await expect(page.locator(".chart .recharts-wrapper > svg.recharts-surface")).toHaveCount(4);
  await expect(page.locator(".chart .recharts-bar-rectangle").first()).toBeVisible();
  await expect(page.locator(".chart .recharts-line-curve")).toHaveCount(1);
});
