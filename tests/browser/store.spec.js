import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route(/spline\.design/, (route) => route.abort());
});

async function reset(page) {
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.reload();
}

async function signInDemo(page) {
  await page.goto("/account.html");
  await page.locator("#signin-email").fill("alex@example.com");
  await page.locator("#signin-password").fill("demo123");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("Signed in as alex@example.com")).toBeVisible();
}
async function addSize(page, size, times = 1) {
  await page.goto("/");
  await page.locator(`input[name="size"][value="${size}"]`).check();
  for (let count = 0; count < times; count += 1) {
    await page.getByRole("button", { name: "Add to demo bag" }).click();
  }
}

async function seedStore(page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "standard-issue:demo-user",
      JSON.stringify({ id: "demo", email: "alex@example.com", demo: true }),
    );
    localStorage.setItem(
      "standard-issue:cart",
      JSON.stringify([{ size: "M", qty: 1 }]),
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
}

async function openRealLayout(page, route) {
  if (
    ["/account.html", "/signup.html", "/forgot.html", "/reset.html"].includes(
      route,
    )
  ) {
    await page.goto(route);
    return page.locator(
      route === "/account.html"
        ? "#account-content"
        : route === "/signup.html"
          ? "#signup-content"
          : route === "/forgot.html"
            ? "#forgot-form"
            : "#reset-form",
    );
  }
  await seedStore(page);
  if (route === "/order.html") {
    await page.goto("/payment.html");
    await page.locator("#place-order").click();
    await expect(page).toHaveURL(/order\.html\?id=/);
    return page.locator("#order-number");
  }
  await page.goto(route);
  if (route === "/help.html") {
    return page.getByRole("heading", { name: "Help." });
  }
  return page.locator(
    route === "/checkout.html" ? "#fullName" : "#place-order",
  );
}

test("positive: the account link sits on the right with the bag", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".header-actions #account-link")).toHaveCount(1);
  await expect(page.locator("nav.main-nav #account-link")).toHaveCount(0);
});

test("positive: the signed-in account offers a way back to the store", async ({
  page,
}) => {
  await reset(page);
  await signInDemo(page);
  await page.goto("/account.html");
  await expect(
    page.getByRole("link", { name: "Back to the store" }),
  ).toHaveAttribute("href", "index.html");
});

test("positive: placing the order is a separate confirm step", async ({
  page,
}) => {
  await seedStore(page);
  await page.goto("/payment.html");
  await expect(
    page.getByRole("heading", { level: 1, name: "Almost there." }),
  ).toBeVisible();
  await expect(page.locator(".confirm-order #place-order")).toHaveCount(1);
  await expect(page.locator(".demo-card")).toHaveCount(0);
});
test("positive: a size stays in the bag after reload", async ({ page }) => {
  await reset(page);
  await addSize(page, "S");
  await page.reload();
  await expect(page.locator("#bag-count")).toHaveText("1");
  await expect(page.locator("#bag-items")).toContainText("Size S");
});

test("positive: Remove removes only that line", async ({ page }) => {
  await reset(page);
  await addSize(page, "S");
  await addSize(page, "L");
  await page.getByRole("button", { name: "Remove size S" }).click();
  await expect(page.locator("#bag-items")).not.toContainText("Size S");
  await expect(page.locator("#bag-items")).toContainText("Size L");
  await expect(page.locator("#bag-count")).toHaveText("1");
  await expect(
    page.getByRole("button", { name: "Remove size L" }),
  ).toBeFocused();
});

test("negative: a full bag stays unchanged and explains the limit", async ({
  page,
}) => {
  await reset(page);
  await addSize(page, "S", 11);
  await expect(page.locator("#bag-limit")).toHaveText(
    "Your bag is full: up to 10 of a size and 20 shirts in total.",
  );
  await expect(page.locator("#bag-limit")).toBeVisible();
  await expect(page.locator("#add-confirm")).toBeHidden();
  await expect(page.locator("#bag-count")).toHaveText("10");
});

test("positive: complete offline demo order", async ({ page }) => {
  await reset(page);
  await addSize(page, "M", 2);
  await signInDemo(page);
  await page.goto("/#demo-bag");
  await page.getByRole("link", { name: /Check out/ }).click();
  await page.locator("#fullName").fill("Alex Doe");
  await page.locator("#address").fill("12 Main Street");
  await page.locator("#city").fill("Newark");
  await page.locator("#postalCode").fill("07102");
  await page.locator("#country").fill("United States");
  await page.getByRole("button", { name: "Review order" }).click();
  await expect(page).toHaveURL(/payment\.html$/);
  await expect(page.locator("input, select, textarea")).toHaveCount(0);
  await page.getByRole("button", { name: "Place demo order · $30.00" }).click();
  await expect(page).toHaveURL(/order\.html\?id=/);
  await expect(page.locator("#order-number")).toHaveText(/^[A-F0-9]{8}$/);
  await expect(page.locator("#order-total")).toContainText("$30.00");
  await expect(page.locator("#email-status")).toHaveText(
    "Offline demo: no email is sent.",
  );
  await expect(page.locator("#bag-count")).toHaveText("0");
});

test("negative: empty checkout form shows five errors and focuses name", async ({
  page,
}) => {
  await reset(page);
  await addSize(page, "M");
  await signInDemo(page);
  await page.goto("/checkout.html");
  await page.getByRole("button", { name: "Review order" }).click();
  await expect(page.locator(".field-error:visible")).toHaveCount(5);
  await expect(page).toHaveURL(/checkout\.html$/);
  await expect(page.locator("#fullName")).toBeFocused();
});

test("negative: empty bag checkout has no form", async ({ page }) => {
  await reset(page);
  await page.goto("/checkout.html");
  await expect(page.getByText("Your bag is empty.")).toBeVisible();
  await expect(page.locator("form")).toHaveCount(0);
});

test("negative: payment without shipping links to checkout", async ({
  page,
}) => {
  await reset(page);
  await addSize(page, "M");
  await page.goto("/payment.html");
  await expect(
    page.getByRole("link", { name: "Back to checkout" }),
  ).toBeVisible();
  await expect(page.locator("#place-order")).toBeHidden();
});

test("account page explains offline accounts", async ({ page }) => {
  await reset(page);
  await page.goto("/account.html");
  await expect(
    page.getByText("Demo accounts: your email stays in this browser", {
      exact: false,
    }),
  ).toBeVisible();
});

test("positive: the password can be shown and hidden", async ({ page }) => {
  await reset(page);
  await page.goto("/account.html");
  const password = page.locator("#signin-password");
  const toggle = page.locator(".password-toggle");

  await expect(password).toHaveAttribute("type", "password");
  await toggle.click();
  await expect(password).toHaveAttribute("type", "text");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(toggle).toHaveText("Hide");

  await toggle.click();
  await expect(password).toHaveAttribute("type", "password");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(toggle).toHaveText("Show");
});

test("positive: each checkout step marks where the shopper is", async ({
  page,
}) => {
  await seedStore(page);

  await page.goto("/checkout.html");
  await expect(page.locator('[aria-current="step"]')).toHaveText("Shipping");

  await page.goto("/payment.html");
  await expect(page.locator('[aria-current="step"]')).toHaveText("Review");
  await page.locator("#place-order").click();

  await expect(page).toHaveURL(/order\.html\?id=/);
  await expect(page.locator('[aria-current="step"]')).toHaveText("Done");
});

test("positive: sign-in and create-account are separate screens", async ({
  page,
}) => {
  await reset(page);
  await page.goto("/account.html");
  await expect(page.locator("form")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sign in");
  await expect(
    page.getByRole("link", { name: "Create an account" }),
  ).toHaveAttribute("href", "signup.html");

  await page.goto("/signup.html");
  await expect(page.locator("form")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Create an account",
  );
  await expect(
    page.locator("#signup-content").getByRole("link", { name: "Sign in" }),
  ).toHaveAttribute("href", "account.html");
});

test("positive: creating an account from checkout returns to checkout", async ({
  page,
}) => {
  await reset(page);
  await addSize(page, "M");
  await page.goto("/signup.html?next=checkout.html");
  await page.locator("#signup-email").fill("alex@example.com");
  await page.locator("#signup-password").fill("demo123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/checkout\.html$/);
});

test("negative: an outside next is ignored", async ({ page }) => {
  await reset(page);
  await page.goto("/signup.html?next=https%3A%2F%2Fexample.com");
  await page.locator("#signup-email").fill("alex@example.com");
  await page.locator("#signup-password").fill("demo123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/account\.html$/);

  await page.evaluate(() => localStorage.clear());
  await page.goto("/account.html?next=https%3A%2F%2Fexample.com");
  await expect(
    page.getByRole("link", { name: "Create an account" }),
  ).toHaveAttribute("href", "signup.html");
});

for (const route of [
  "/checkout.html",
  "/payment.html",
  "/order.html",
  "/account.html",
  "/signup.html",
  "/forgot.html",
  "/reset.html",
  "/receipt.html",
  "/help.html",
]) {
  test(`store page integrity and accessibility: ${route}`, async ({ page }) => {
    await reset(page);
    const failures = [];
    page.on("pageerror", (error) => failures.push(error.message));
    const layoutElement = await openRealLayout(page, route);
    await expect(layoutElement).toBeVisible();
    await expect(page.getByRole("main")).toBeVisible();
    const brokenImages = await page
      .locator("img")
      .evaluateAll((images) =>
        images
          .filter((image) => !image.complete || image.naturalWidth === 0)
          .map((image) => image.src),
      );
    expect(brokenImages).toEqual([]);
    const links = await page
      .locator("a[href]")
      .evaluateAll((anchors) =>
        anchors.map((anchor) => anchor.getAttribute("href")),
      );
    for (const href of links) {
      if (href.startsWith("#")) {
        expect(
          await page.locator(`[id="${href.slice(1)}"]`).count(),
        ).toBeGreaterThan(0);
      } else if (!/^(https?:|mailto:)/.test(href)) {
        const response = await page.request.get(new URL(href, page.url()).href);
        expect(response.ok(), href).toBeTruthy();
      }
    }
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(results.violations).toEqual([]);
    expect(failures).toEqual([]);
  });

  test(`store page has no narrow overflow: ${route}`, async ({ page }) => {
    await reset(page);
    await page.setViewportSize({ width: 375, height: 812 });
    const layoutElement = await openRealLayout(page, route);
    await expect(layoutElement).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBeTruthy();
  });
}

test("demo account changes the header and can sign out", async ({ page }) => {
  await reset(page);
  await signInDemo(page);
  await expect(page.locator("#account-link")).toHaveText("Account");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.locator("#account-link")).toHaveText("Sign in");
});

test("offline signed-out checkout opens as a guest", async ({ page }) => {
  await reset(page);
  await addSize(page, "M");
  await page.goto("/checkout.html");
  await expect(page.locator("#shipping-form")).toBeVisible();
  await expect(page.locator("#email-field")).toBeVisible();
});

test("negative: a signed-out shopper never sees the checkout form, even for a moment", async ({
  page,
}) => {
  await reset(page);
  await addSize(page, "M");
  // Slow the page script so the moment before it decides is easy to catch.
  await page.route(/\/js\/checkout-page\.js$/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  // A module script delays DOMContentLoaded, so only wait for the HTML to
  // arrive, then check once (isVisible does not retry) before the script runs.
  await page.goto("/checkout.html", { waitUntil: "commit" });
  await page.locator("#order-summary").waitFor({ state: "attached" });
  expect(await page.locator("#shipping-form").isVisible()).toBe(false);
  expect(await page.locator("#order-summary").isVisible()).toBe(false);
  await expect(page.locator("#shipping-form")).toBeVisible();
  await expect(page.locator("#order-summary")).toBeVisible();
});

test("negative: payment details stay hidden until the page knows they apply", async ({
  page,
}) => {
  await reset(page);
  await page.route(/\/js\/payment-page\.js$/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.goto("/payment.html", { waitUntil: "commit" });
  await page.locator("#payment-details").waitFor({ state: "attached" });
  expect(await page.locator("#payment-details").isVisible()).toBe(false);
  await expect(page.getByText("Your bag is empty.")).toBeVisible();
});

test("forgot and reset pages explain demo behavior", async ({ page }) => {
  await reset(page);
  await page.goto("/forgot.html");
  await page.locator("#forgot-email").fill("alex@example.com");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.locator("#forgot-status")).toContainText(
    "Demo mode: no email is sent",
  );
  await page.goto("/reset.html");
  await page.locator("#new-password").fill("demo123");
  await page.locator("#confirm-password").fill("different");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.locator("#reset-status")).toHaveText(
    "Passwords must match.",
  );
  await page.locator("#confirm-password").fill("demo123");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.locator("#reset-status")).toContainText(
    "Demo mode: nothing was changed.",
  );
});

test("bag rows have thumbnails and a live checkout total", async ({ page }) => {
  await reset(page);
  await addSize(page, "M", 2);
  await expect(page.locator("#bag-items img")).toHaveCount(1);
  await expect(page.locator("#bag-items")).toContainText("Size M · Quantity 2");
  await expect(page.locator("#checkout-link")).toHaveText("Check out · $30.00");
});

test("positive: guest orders M times 2 and history survives reload", async ({
  page,
}) => {
  await reset(page);
  await addSize(page, "M", 2);
  await page.goto("/checkout.html");
  for (const [id, value] of Object.entries({
    fullName: "Alex Doe",
    address: "12 Main Street",
    city: "Newark",
    postalCode: "07102",
    country: "United States",
    email: "alex@example.test",
  }))
    await page.locator(`#${id}`).fill(value);
  await page.getByRole("button", { name: "Review order" }).click();
  await page.locator("#place-order").click();
  const reference = await page.locator("#order-number").textContent();
  await expect(page.locator("#order-total")).toHaveText("$30.00");
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Demo order history." }),
  ).toBeVisible();
  await expect(page.locator("#order-history")).toContainText(reference);
  await expect(page.locator("#order-history")).toContainText("$30.00");
});

test("negative: guest email is required and no order is saved", async ({
  page,
}) => {
  await reset(page);
  await addSize(page, "M");
  await page.goto("/checkout.html");
  for (const [id, value] of Object.entries({
    fullName: "Alex Doe",
    address: "12 Main Street",
    city: "Newark",
    postalCode: "07102",
    country: "United States",
  }))
    await page.locator(`#${id}`).fill(value);
  await page.getByRole("button", { name: "Review order" }).click();
  await expect(page.locator("#email-error")).toHaveText(
    "Please enter your email.",
  );
  // Peer feedback (research #9): the same malformed email as version B.
  await page.locator("#email").fill("alex@example");
  await page.getByRole("button", { name: "Review order" }).click();
  await expect(page.locator("#email-error")).toHaveText(
    "Please enter a valid email, like alex@example.test.",
  );
  await expect(page).toHaveURL(/checkout\.html$/);
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("standard-issue:orders") ?? "[]"),
    ),
  ).toEqual([]);
});

test("fit guide has its caption and four rows", async ({ page }) => {
  await page.goto("/");
  const table = page.getByRole("table", {
    name: "Fit guide (demo sample measurements)",
  });
  await expect(table).toBeVisible();
  await expect(table.locator("tbody tr")).toHaveCount(4);
});

test("help is reachable from shop and checkout", async ({ page }) => {
  await reset(page);
  await page.getByRole("link", { name: "Help", exact: true }).click();
  for (const name of ["Delivery.", "Returns.", "Contact."])
    await expect(
      page.getByRole("heading", { name }).locator(".."),
    ).toContainText("Demo policy");
  await addSize(page, "M");
  await page.goto("/checkout.html");
  await page.getByRole("link", { name: "Help", exact: true }).click();
  await expect(page).toHaveURL(/help\.html$/);
});

test("version B places M times 2 and lists the order", async ({ page }) => {
  await reset(page);
  await page.goto("/receipt.html");
  await expect(page.locator("#receipt-line")).toHaveText(
    "White T-shirt · Pick a size × 1",
  );
  await page.locator('input[name="size"][value="M"]').check();
  await page.locator("#quantity").fill("2");
  await expect(page.locator("#receipt-line")).toHaveText(
    "White T-shirt · Size M × 2",
  );
  await expect(page.locator("#receipt-total")).toHaveText("$30.00");
  await expect(page.locator("#place-order")).toContainText("$30.00");
  for (const [id, value] of Object.entries({
    fullName: "Alex Doe",
    address: "12 Main Street",
    city: "Newark",
    postalCode: "07102",
    country: "United States",
    email: "alex@example.test",
  }))
    await page.locator(`#${id}`).fill(value);
  await page.locator("#place-order").click();
  await expect(page.locator("#receipt-reference")).toHaveText(
    /^Reference [A-F0-9]{8}$/,
  );
  await expect(page.locator("#receipt-confirmed-total")).toHaveText("$30.00");
  const ref = (await page.locator("#receipt-reference").textContent()).replace(
    "Reference ",
    "",
  );
  await page.goto("/order.html");
  await expect(page.locator("#order-history")).toContainText(ref);
  await expect(page.locator("#order-history")).toContainText("$30.00");
});

test("version B rejects missing size and quantities outside 1 to 10", async ({
  page,
}) => {
  await reset(page);
  await page.goto("/receipt.html");
  await page.locator("#place-order").click();
  await expect(page.locator("#size-error")).toHaveText(
    "Please pick a shirt size.",
  );
  await page.locator('input[name="size"][value="M"]').check();
  for (const value of ["0", "11"]) {
    await page.locator("#quantity").fill(value);
    await page.locator("#place-order").click();
    await expect(page.locator("#quantity-error")).toHaveText(
      "Choose a quantity from 1 to 10.",
    );
    expect(
      await page.evaluate(() =>
        JSON.parse(localStorage.getItem("standard-issue:orders") ?? "[]"),
      ),
    ).toEqual([]);
  }
});
