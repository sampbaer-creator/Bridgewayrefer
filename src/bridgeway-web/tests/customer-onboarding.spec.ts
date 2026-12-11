import { expect, test } from "@playwright/test";

const config = { stripe: true, managedCalling: true, email: true, identity: true };

test("platform admin creates a customer, sees email delivery and copies the payment link", async ({ page }) => {
  const customers: Record<string, unknown>[] = [];
  await page.route("**/api/admin/session", route => route.fulfill({ json: { acceptingGlobally: true, smtpConfigured: true, stripeConfigured: true } }));
  await page.route("**/api/admin/businesses", route => route.fulfill({ json: { businesses: [], totals: { businesses: 0, cards: 0, taps: 0, referrals: 0 } } }));
  await page.route("**/api/admin/financial", route => route.fulfill({ status: 503, json: {} }));
  await page.route("**/api/admin/onboarding", async route => {
    if (route.request().method() === "POST") {
      expect(route.request().postDataJSON()).toEqual({ ownerEmail: "owner@example.invalid", plan: "managed-calling", sendEmail: true });
      customers.push({ businessId: "biz-a", name: "Fictional Dental", ownerName: "Pat Owner", notes: "Met at the dental expo", ownerEmail: "owner@example.invalid", plan: "managed-calling", status: "Awaiting payment", createdAt: "2026-11-24T12:00:00Z", linkExpiresAt: "2026-12-08T12:00:00Z", ownerSignedIn: false, canIssueLink: true });
      return route.fulfill({ status: 201, json: { businessId: "biz-a", link: "https://bridgewayrefer.com/onboard#token=abc&workspace=biz-a", email: "failed" } });
    }
    return route.fulfill({ json: { customers, config } });
  });
  await page.route("**/api/admin/onboarding/biz-a/link", async route => {
    expect(route.request().postDataJSON()).toEqual({ sendEmail: true });
    return route.fulfill({ json: { businessId: "biz-a", link: "https://bridgewayrefer.com/onboard#token=new&workspace=biz-a", email: "sent" } });
  });

  await page.goto("/admin");
  await page.getByRole("button", { name: "Setup links" }).click();
  const section = page.getByRole("region", { name: "Setup links" });
  await section.getByLabel("Owner email").fill("owner@example.invalid");
  await section.getByLabel("Plan").selectOption("managed-calling");
  await section.getByRole("button", { name: "Send setup link" }).click();
  await expect(section.getByRole("status")).toContainText("Email delivery failed");
  await expect(section.getByRole("textbox", { name: "Setup link" })).toHaveValue(/onboard#token=abc/);
  await expect(section.getByRole("cell", { name: "Awaiting payment" })).toBeVisible();
  await expect(section.getByRole("cell", { name: /Pat Owner/ })).toBeVisible();
  await section.getByRole("button", { name: "Resend link" }).click();
  await expect(section.getByRole("status")).toContainText("Email sent to the owner");
  await expect(section.getByRole("textbox", { name: "Setup link" })).toHaveValue(/token=new/);
});

test("corporate customers get a follow-up record, not a payment link", async ({ page }) => {
  await page.route("**/api/admin/session", route => route.fulfill({ json: { acceptingGlobally: true } }));
  await page.route("**/api/admin/businesses", route => route.fulfill({ json: { businesses: [], totals: { businesses: 0, cards: 0, taps: 0, referrals: 0 } } }));
  await page.route("**/api/admin/financial", route => route.fulfill({ status: 503, json: {} }));
  await page.route("**/api/admin/onboarding", route => route.fulfill({ json: { config: { ...config, stripe: false }, customers: [
    { businessId: "biz-c", name: "Big Group", ownerEmail: "cfo@example.invalid", plan: "corporate", status: "Manual follow-up", createdAt: "2026-11-24T12:00:00Z", ownerSignedIn: false, canIssueLink: false },
  ] } }));
  await page.goto("/admin");
  await page.getByRole("button", { name: "Setup links" }).click();
  const section = page.getByRole("region", { name: "Setup links" });
  await expect(section.getByText("Stripe is not configured")).toBeVisible();
  await expect(section.getByRole("button", { name: "Send setup link" })).toBeDisabled();
  await expect(section.getByRole("link", { name: "Contact owner" })).toHaveAttribute("href", /^mailto:cfo@example\.invalid/);
  await expect(section.getByRole("button", { name: "Resend link" })).toHaveCount(0);
});

test("the invited owner selects NFC cards, opens Checkout and reaches the dashboard after confirmation", async ({ page }) => {
  let signedIn = false;
  let confirmed = false;
  const token = "a".repeat(64);
  const logo = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aFfQAAAAASUVORK5CYII=";
  await page.route("**/api/auth/providers", route => route.fulfill({ json: { google: true } }));
  await page.route("**/api/onboarding/status", route => {
    expect(route.request().postDataJSON()).toEqual({ workspace: "biz-a", token });
    return signedIn
      ? route.fulfill({ json: { ownerEmail: "owner@example.invalid", plan: "workspace", monthlyPriceUsd: 50, status: confirmed ? "active" : "awaiting_payment", paymentConfirmed: confirmed } })
      : route.fulfill({ status: 401, json: {} });
  });
  await page.route("**/api/onboarding/checkout", route => {
    expect(route.request().postDataJSON()).toEqual({
      workspace: "biz-a", token, confirmDetails: true,
      details: { firstName: "Pat", lastName: "Owner", businessName: "Fictional Dental", phone: "", industry: "healthcare", specialty: "Orthodontics", material: "metal", quantity: 3, finish: "Matte black", logo },
    });
    return route.fulfill({ json: { url: "/checkout-placeholder" } });
  });
  await page.route("**/checkout-placeholder", route => route.fulfill({ body: '<h1>Stripe Checkout</h1><a href="/onboard?checkout=success">Return to BridgeWay</a>', contentType: "text/html" }));
  await page.route("**/staff", route => route.fulfill({ body: "<h1>Workspace dashboard</h1>", contentType: "text/html" }));

  await page.goto(`/onboard#token=${token}&workspace=biz-a`);
  await expect(page.getByRole("link", { name: /Sign in with Google/ })).toHaveAttribute("href", "/staff/login?flow=onboard&provider=google");
  expect(new URL(page.url()).hash).toBe("");
  signedIn = true;
  await page.reload();
  await page.getByLabel("First name").fill("Pat");
  await page.getByLabel("Last name").fill("Owner");
  await expect(page.getByLabel("Work email")).toHaveValue("owner@example.invalid");
  await page.getByLabel("Practice or office name").fill("Fictional Dental");
  await page.getByLabel("Business specialty").fill("Orthodontics");
  await page.getByRole("button", { name: "Next: Choose NFC cards" }).click();
  const preview = page.getByRole("group", { name: "NFC card preview" });
  await expect(preview.getByRole("img", { name: "Metal NFC referral card, front view, for Fictional Dental" })).toBeVisible();
  expect((await preview.boundingBox())?.width).toBeGreaterThan(300);
  await page.getByLabel("Material").selectOption("wood");
  await expect(preview.getByRole("img", { name: /^Wood NFC referral card, front view/ })).toBeVisible();
  await preview.getByRole("button", { name: "Back" }).click();
  await expect(preview.getByRole("img", { name: /^Wood NFC referral card, back view/ })).toBeVisible();
  await page.getByLabel("Material").selectOption("plastic");
  await expect(preview.getByRole("img", { name: /^Plastic NFC referral card, front view/ })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByLabel("Material").selectOption("metal");
  await page.getByLabel("Quantity").fill("3");
  await page.getByLabel("Preferred color or finish").fill("Matte black");
  await page.getByLabel("Upload logo").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: Buffer.from(logo, "base64") });
  await expect(preview.locator("img")).toHaveAttribute("src", `data:image/png;base64,${logo}`);
  await page.getByRole("button", { name: "Next: Review and pay" }).click();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(preview.locator("img")).toHaveAttribute("src", `data:image/png;base64,${logo}`);
  await page.getByRole("button", { name: "Next: Review and pay" }).click();
  await expect(page.getByText("3 metal · Matte black · Logo added")).toBeVisible();
  await expect(page.getByText(/\$50\/month/)).toBeVisible();
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await expect(page.getByRole("heading", { name: "Stripe Checkout" })).toBeVisible();
  await page.getByRole("link", { name: "Return to BridgeWay" }).click();
  await expect(page.getByText("Waiting for Stripe to confirm", { exact: false })).toBeVisible();
  await expect(page).toHaveURL(/onboard\?checkout=success/);
  confirmed = true;
  await expect(page.getByRole("heading", { name: "Workspace dashboard" })).toBeVisible({ timeout: 10000 });
  expect(await page.evaluate(() => localStorage.getItem("bridgeway.workspace"))).toBe("biz-a");
});

test("an expired or replaced link explains how to get a new one", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("bridgeway.onboarding", JSON.stringify({ workspace: "biz-a", token: "c".repeat(64) })));
  await page.route("**/api/onboarding/status", route => route.fulfill({ status: 410, json: { error: "This setup link has expired or was replaced. Ask BridgeWay for a new link." } }));
  await page.goto("/onboard");
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(/expired or was replaced/);
  await expect(page.getByRole("button", { name: "Continue to payment" })).toHaveCount(0);
});

for (const width of [1440, 1024, 768, 390]) {
  test(`owner review remains readable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => sessionStorage.setItem("bridgeway.onboarding", JSON.stringify({ workspace: "biz-a", token: "d".repeat(64) })));
    await page.route("**/api/onboarding/status", route => route.fulfill({ json: {
      detailsSaved: true, businessName: "Fictional Dental", ownerName: "Pat Owner", ownerEmail: "owner@example.invalid", alertEmail: "team@example.invalid", industry: "healthcare", specialty: "Orthodontics", monthlyPriceUsd: 50, plan: "workspace", status: "awaiting_payment", paymentConfirmed: false,
    } }));
    await page.goto("/onboard");
    await expect(page.getByRole("heading", { name: "Review and pay" })).toBeVisible();
    await expect(page.getByText("$50/month", { exact: false })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page.getByRole("button", { name: "Continue to payment" })).toBeEnabled();
    await page.screenshot({ path: `test-results/onboarding-${width}.png`, fullPage: true });
  });
}

test("admin connects the sender mailbox and can request a test email", async ({ page }) => {
  let connected = false;
  await page.route("**/api/admin/session", route => route.fulfill({ json: { acceptingGlobally: true } }));
  await page.route("**/api/admin/businesses", route => route.fulfill({ json: { businesses: [], totals: { businesses: 0, cards: 0, taps: 0, referrals: 0 } } }));
  await page.route("**/api/admin/financial", route => route.fulfill({ status: 503, json: {} }));
  await page.route("**/api/admin/onboarding", route => route.fulfill({ json: { customers: [], config } }));
  await page.route("**/api/admin/email", route => route.fulfill({ json: { required: true, connected, email: "bridgewayrefer@outlook.com" } }));
  await page.route("**/api/admin/email/test", route => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataJSON()).toEqual({});
    return route.fulfill({ json: { accepted: true } });
  });
  await page.goto("/admin?mailbox=wrong-account");
  const sender = page.getByRole("region", { name: "Sender email connection" });
  await expect(sender.getByText(/That was a different mailbox/)).toBeVisible();
  await expect(sender.getByRole("link", { name: "Connect sender mailbox" })).toHaveAttribute("href", "/api/admin/email/connect");
  await expect(sender.getByRole("button", { name: "Send test email" })).toHaveCount(0);
  connected = true;
  await page.goto("/admin?mailbox=connected");
  await expect(sender.getByText(/Connected to Microsoft/)).toBeVisible();
  await sender.getByRole("button", { name: "Send test email" }).click();
  await expect(sender.getByText(/Microsoft accepted the test email/)).toBeVisible();
});

test("test Stripe keys explain billing readiness before the admin submits a customer", async ({ page }) => {
  await page.route("**/api/admin/session", route => route.fulfill({ json: { acceptingGlobally: true } }));
  await page.route("**/api/admin/businesses", route => route.fulfill({ json: { businesses: [], totals: { businesses: 0, cards: 0, taps: 0, referrals: 0 } } }));
  await page.route("**/api/admin/financial", route => route.fulfill({ status: 503, json: {} }));
  await page.route("**/api/admin/email", route => route.fulfill({ json: { required: true, connected: true, email: "bridgewayrefer@outlook.com" } }));
  await page.route("**/api/admin/onboarding", route => route.fulfill({ json: { customers: [], config: { ...config, stripe: false, stripeIssue: "test_key" } } }));
  await page.goto("/admin?mailbox=setup");
  await expect(page.getByText(/Complete Stripe activation and configure live billing/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Send setup link" })).toBeDisabled();
});

test("sandbox mode enables invitations and clearly labels test checkout", async ({ page }) => {
  await page.route("**/api/admin/session", route => route.fulfill({ json: { acceptingGlobally: true } }));
  await page.route("**/api/admin/businesses", route => route.fulfill({ json: { businesses: [], totals: { businesses: 0, cards: 0, taps: 0, referrals: 0 } } }));
  await page.route("**/api/admin/financial", route => route.fulfill({ status: 503, json: {} }));
  await page.route("**/api/admin/email", route => route.fulfill({ json: { required: true, connected: true, email: "bridgewayrefer@outlook.com" } }));
  await page.route("**/api/admin/onboarding", route => route.fulfill({ json: { customers: [], config: { ...config, testMode: true } } }));
  await page.goto("/admin?mailbox=setup");
  await expect(page.getByText("Stripe sandbox is enabled.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Send setup link" })).toBeEnabled();
  await page.addInitScript(() => sessionStorage.setItem("bridgeway.onboarding", JSON.stringify({ workspace: "biz-a", token: "e".repeat(64) })));
  await page.route("**/api/onboarding/status", route => route.fulfill({ json: { detailsSaved: true, businessName: "Sandbox Office", plan: "workspace", status: "awaiting_payment", paymentConfirmed: false, testMode: true } }));
  await page.goto("/onboard");
  await expect(page.getByText(/this is a test workspace/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue to test payment" })).toBeEnabled();
});
