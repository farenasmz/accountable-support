import { expect, test } from "@playwright/test";

type Page = import("@playwright/test").Page;

/** Opens the newest unanswered ticket from the sample data and assigns it to Maya Brooks. */
async function openUnansweredTicket(page: Page) {
  await page.goto("/tickets?status=New");
  await page.locator("table.tickets tbody tr").first().getByRole("link").click();
  await expect(page.getByText("First answered").locator("+ dd")).toHaveText("Not yet");
  await page.getByLabel("Assignee").selectOption("Maya Brooks");
  await expect(page.getByRole("list", { name: "Conversation" })).toContainText("to Maya Brooks");
}

test("replies, adds a note and changes the ticket, and it is all still there after a refresh", async ({ page }) => {
  await openUnansweredTicket(page);
  const conversation = page.getByRole("list", { name: "Conversation" });
  const before = await conversation.getByRole("listitem").count();

  // An internal note does not count as the first answer.
  await page.getByLabel("Internal note").check();
  await page.getByLabel("Message").fill("Probably the driver.");
  await page.getByRole("button", { name: "Add note" }).click();
  await expect(conversation.locator(".kind-note")).toContainText("Probably the driver.");
  await expect(page.getByText("First answered").locator("+ dd")).toHaveText("Not yet");

  await page.getByLabel("Reply to customer").check();
  await page.getByLabel("Message").fill("Please restart the printer and try again.");
  await page.getByRole("button", { name: "Send reply" }).click();
  await expect(conversation.locator(".kind-reply")).toContainText("Maya Brooks");
  await expect(page.getByText("First answered").locator("+ dd")).not.toHaveText("Not yet");

  await page.getByLabel("Customer's answer").check();
  await page.getByLabel("Message").fill("That worked, thank you.");
  await page.getByRole("button", { name: "Record answer" }).click();
  await expect(conversation.locator(".kind-customer")).toHaveCount(2);

  await page.getByLabel("Status").selectOption("Solved");
  await expect(conversation).toContainText("changed the status from");
  const priority = (await page.getByLabel("Priority").inputValue()) === "Low" ? "High" : "Low";
  await page.getByLabel("Priority").selectOption(priority);
  await expect(conversation).toContainText(`to ${priority}`);
  await page.getByLabel("Assignee").selectOption("Unassigned");
  await expect(conversation).toContainText("unassigned the ticket");
  await expect(page.getByText("Solved").locator("+ dd")).not.toHaveText("Not yet");

  await page.reload();
  // note, reply, answer, status, priority and assignee entries were added.
  await expect(conversation.getByRole("listitem")).toHaveCount(before + 6);
  await expect(page.getByLabel("Status")).toHaveValue("Solved");
  await expect(page.getByLabel("Priority")).toHaveValue(priority);
  await expect(page.getByLabel("Assignee")).toHaveValue("");
  const times = await conversation.locator("time").evaluateAll((els) => els.map((e) => e.getAttribute("datetime")!));
  expect([...times].sort()).toEqual(times);
});
