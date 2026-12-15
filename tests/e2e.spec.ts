import { expect, test } from "@playwright/test";

// Minimal valid 1x1 PNG buffer
const TINY_PNG = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082",
  "hex"
);

test.describe("MarketPilot AI E2E Verification", () => {
  test("Landing page renders Reelmark-inspired design, curved carousel, and mobile responsiveness", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Understand Markets/i })
    ).toBeVisible();
    await expect(page.getByText("AI-Powered Market Intelligence")).toBeVisible();
    await expect(page.getByText("Demo Preview").first()).toBeVisible();
    await expect(page.getByText("Find your next signal")).toBeVisible();

    // Verify no horizontal overflow on desktop
    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(desktopOverflow).toBe(false);

    // Check mobile viewport (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(mobileOverflow).toBe(false);

    expect(errors).toEqual([]);
  });

  test("Full user flow: signup -> onboarding -> dashboard -> analyzer upload -> paper trading -> admin guard", async ({
    page,
  }) => {
    const uniqueEmail = `analyst_${Date.now()}@marketpilot.test`;

    // 1. Signup + Credentials UX (password toggle, strength meter, Google OAuth feedback)
    await page.goto("/signup");
    await page.getByRole("link", { name: /Continue with Google/i }).click();
    await expect(page.getByText(/Google sign-in is not configured/i)).toBeVisible();

    await page.getByLabel(/Full name/i).fill("Jordan Vance");
    await page.getByLabel(/Email address/i).fill(uniqueEmail);
    const pwInput = page.locator('input[name="password"]');
    await pwInput.fill("StrongPass!2026");
    await expect(page.getByText("Strong")).toBeVisible();
    await page.getByRole("button", { name: "Show password" }).first().click();
    await expect(pwInput).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: /Create Account/i }).click();

    await page.waitForURL(/\/onboarding/);

    // 2. Onboarding
    await page.getByRole("button", { name: "Intermediate" }).click();
    await page
      .getByRole("button", { name: /Complete Setup & Enter Dashboard/i })
      .click();

    await page.waitForURL(/\/dashboard$/);
    await expect(
      page.getByRole("heading", { name: /Welcome back, Jordan Vance/i })
    ).toBeVisible();

    // 2b. Logout and Login with created credentials
    await page.getByRole("button", { name: /Log out/i }).click();
    await page.waitForURL(/\/$/);
    await page.goto("/login");
    await page.getByRole("link", { name: /Continue with Google/i }).click();
    await expect(page.getByText(/Google sign-in is not configured/i)).toBeVisible();
    await page.getByLabel(/Email address/i).fill(uniqueEmail);
    await page.locator('input[name="password"]').fill("StrongPass!2026");
    await page.getByRole("button", { name: /^Log in$/i }).click();
    await page.waitForURL(/\/dashboard$/);

    // 3. Protected Admin guard redirects regular user
    await page.goto("/admin");
    await page.waitForURL(/\/dashboard$/);

    // 4. Screenshot upload in AI Analyzer
    await page.goto("/dashboard/analyzer");
    await expect(page.getByText(/AI Market Analyzer/i)).toBeVisible();
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: "market-capture.png",
      mimeType: "image/png",
      buffer: TINY_PNG,
    });
    await expect(page.getByAltText(/Uploaded market screenshot preview/i)).toBeVisible();

    // 5. Paper trading simulation persistence
    await page.goto("/dashboard/paper-trading");
    await expect(page.getByText(/SIMULATED PAPER PORTFOLIO ONLY/i)).toBeVisible();
    await page
      .getByPlaceholder("Contract question...")
      .fill("Simulated FOMC Test Market");
    await page.getByRole("button", { name: /Place Simulated Trade/i }).click();
    await expect(page.getByText("Simulated FOMC Test Market").first()).toBeVisible();

    await page.reload();
    await expect(page.getByText("Simulated FOMC Test Market").first()).toBeVisible();
    await page.getByRole("button", { name: "Close" }).first().click();
    await expect(page.getByText(/Closed \(/i)).toBeVisible();

    // 6. Market Explorer loads cleanly
    await page.goto("/markets");
    await expect(page.getByRole("heading", { name: "Market Explorer" })).toBeVisible();
  });

  test("Admin account logs in and views protected Admin Dashboard", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByLabel(/Email address/i).fill("admin@marketpilot.ai");
    await page.locator('input[name="password"]').fill("MarketPilotAdmin!2026");
    await page.getByRole("button", { name: /^Log in$/i }).click();

    await page.waitForURL(/\/dashboard/);
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Admin Dashboard" })).toBeVisible();
    await expect(page.getByText("admin@marketpilot.ai")).toBeVisible();
  });
});
