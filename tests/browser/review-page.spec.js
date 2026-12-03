import { test, expect } from "@playwright/test";

// Learner feedback (Build, #16): the place-order button on the review step
// must not be hidden below the fold, even on a phone with several sizes in
// the bag. Kept in its own file so this change can be reverted on its own.
test("positive: review page shows Place demo order without scrolling", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    localStorage.setItem(
      "standard-issue:cart",
      JSON.stringify([
        { size: "S", qty: 1 },
        { size: "M", qty: 2 },
        { size: "L", qty: 1 },
      ]),
    );
    sessionStorage.setItem(
      "standard-issue:shipping",
      JSON.stringify({
        fullName: "Alex Doe",
        address: "12 Main Street",
        city: "Newark",
        postalCode: "07102",
        country: "United States",
      }),
    );
  });
  for (const viewport of [
    { width: 375, height: 667 },
    { width: 1280, height: 720 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/payment.html");
    const button = page.getByRole("button", { name: /Place demo order/ });
    await expect(button).toBeVisible();
    const box = await button.boundingBox();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
  }
});
