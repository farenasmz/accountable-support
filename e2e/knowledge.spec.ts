import { expect, test } from "@playwright/test";

test("searches the knowledge base and opens an article with its tickets", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Knowledge base" }).click();
  await expect(page.getByRole("heading", { name: "Knowledge base" })).toBeVisible();
  await expect(page.locator(".article-card").first()).toBeVisible();
  const all = await page.locator(".article-card").count();
  expect(all).toBeGreaterThanOrEqual(15);
  await page.getByRole("searchbox").fill("password");
  await expect(page.getByText("match your search")).toBeVisible();
  expect(await page.locator(".article-card").count()).toBeLessThan(all);
  await page.getByRole("link", { name: "Resetting a staff password" }).click();
  await expect(page.getByRole("heading", { name: "Resetting a staff password" })).toBeVisible();
});

test("writes an article, links it to a ticket and sees the ticket on the article", async ({ page }) => {
  await page.goto("/knowledge/new");
  await page.getByLabel("Title").fill("Replacing a till printer roll");
  await page.getByLabel("Category").fill("Devices");
  await page.getByLabel("Article").fill("Open the lid, drop in the roll and close it.");
  await page.getByRole("button", { name: "Save article" }).click();
  await expect(page.getByRole("heading", { name: "Replacing a till printer roll" })).toBeVisible();
  const articleUrl = page.url();

  await page.goto("/tickets/1001");
  await page.getByRole("button", { name: "Link an article" }).click();
  await page.getByRole("searchbox", { name: "Search articles to link" }).fill("till printer");
  await page.getByRole("button", { name: "Link Replacing a till printer roll" }).click();
  await expect(page.getByRole("button", { name: "Unlink Replacing a till printer roll" })).toBeVisible();

  // Still there after a refresh, and the article shows the ticket.
  await page.reload();
  await expect(page.getByRole("link", { name: "Replacing a till printer roll" })).toBeVisible();
  await page.goto(articleUrl);
  await expect(page.locator(".link-list a[href='/tickets/1001']")).toBeVisible();

  await page.getByRole("button", { name: "Edit article" }).click();
  await page.getByLabel("Article").fill("Open the lid, drop in the roll, close it and press Feed.");
  await page.getByRole("button", { name: "Save article" }).click();
  await expect(page.getByText("press Feed")).toBeVisible();
});
