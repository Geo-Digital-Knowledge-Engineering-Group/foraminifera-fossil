/**
 * Capture all four panels of Figure 3 (a, b, c, d) from a single v33 installation
 * using Playwright, along with per-panel JSON receipts containing input, response,
 * releaseTag, and dataSha256.
 *
 * Usage (local isolated v33):
 *   node eval/capture_v33_app.cjs \
 *     --app-url http://127.0.0.1:13000 \
 *     --api-url http://127.0.0.1:13001 \
 *     --out-dir client/src/assets/scs/revision_v33/figure3 \
 *     --mode local
 *
 * Usage (live post-deploy v33, after Task 7 approval):
 *   node eval/capture_v33_app.cjs \
 *     --app-url https://geoknow.asrlab.cloud \
 *     --api-url https://foraminifera-fossil.onrender.com \
 *     --out-dir eval/results/v33/figure3_live \
 *     --mode live
 */
const fs = require("fs");
const path = require("path");
const assert = require("assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");

const ROOT = path.resolve(__dirname, "..");
const CHARS = require(path.join(ROOT, "api", "data", "characters.json")).characters;

function parseArgs(argv) {
  const opts = {
    appUrl: "http://127.0.0.1:13000",
    apiUrl: "http://127.0.0.1:13001",
    outDir: path.join(ROOT, "client/src/assets/scs/revision_v33/figure3"),
    mode: "local",
    scale: 2,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--app-url") opts.appUrl = argv[++i];
    else if (a === "--api-url") opts.apiUrl = argv[++i];
    else if (a === "--out-dir") opts.outDir = path.resolve(argv[++i]);
    else if (a === "--mode") opts.mode = argv[++i];
    else if (a === "--scale") opts.scale = Number(argv[++i]) || 2;
  }
  opts.appUrl = opts.appUrl.replace(/\/+$/, "");
  opts.apiUrl = opts.apiUrl.replace(/\/+$/, "");
  return opts;
}

async function clipUnionScreenshot(page, topLocator, bottomLocator, filePath) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(250);
  const topBox = await topLocator.boundingBox();
  const botBox = await bottomLocator.boundingBox();
  assert.ok(topBox && botBox, `Missing boundingBox for screenshot ${filePath}`);
  const x = Math.max(0, Math.floor(Math.min(topBox.x, botBox.x) - 16));
  const y = Math.max(0, Math.floor(topBox.y - 12));
  const right = Math.ceil(Math.max(topBox.x + topBox.width, botBox.x + botBox.width) + 16);
  const bottom = Math.ceil(botBox.y + botBox.height + 12);
  const docWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  const width = Math.min(docWidth - x, right - x);
  const height = bottom - y;
  await page.screenshot({
    path: filePath,
    fullPage: true,
    clip: { x, y, width, height },
  });
  return { x, y, width, height };
}

(async () => {
  const opts = parseArgs(process.argv.slice(2));
  fs.mkdirSync(opts.outDir, { recursive: true });

  // Verify /api/health up front to capture authoritative releaseTag and dataSha256
  const healthRes = await fetch(`${opts.apiUrl}/api/health`);
  assert.equal(healthRes.status, 200, `/api/health returned ${healthRes.status}`);
  const health = await healthRes.json();
  assert.equal(health.status, "ok", `/api/health not ok: ${JSON.stringify(health)}`);
  const releaseTag = health.release?.tag || health.api?.tag || "v33";
  const dataSha256 = health.release?.dataSha256 || health.api?.dataSha256;
  assert.equal(releaseTag, "v33", `Expected releaseTag v33, got ${releaseTag}`);
  assert.ok(dataSha256 && dataSha256.length === 64, "Missing dataSha256 in /api/health");

  console.error("[fig3] Health OK:", releaseTag, dataSha256.slice(0, 8), "launching Chrome...");
  const browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 30000 });
  console.error("[fig3] Chrome launched.");
  try {
    const context = await browser.newContext({
      viewport: { width: 1520, height: 2200 },
      deviceScaleFactor: opts.scale,
    });
    await context.addInitScript(() => localStorage.setItem("foram_lang", "en"));

    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    // ─── PANEL (a) & (b): Wizard 5-step walk to Rhabdammina + WoRMS (AphiaID 112315) ───
    await page.goto(`${opts.appUrl}/tani`, { waitUntil: "networkidle" });
    await page.locator('[data-testid="release-version"]').waitFor();
    await page.waitForFunction(
      (tag) => {
        const el = document.querySelector('[data-testid="release-version"]');
        return el && el.textContent && el.textContent.includes(tag);
      },
      `GeoKnow ${releaseTag}`
    );

    const footerVersionText = (await page.locator('[data-testid="release-version"]').textContent()).trim();
    assert.ok(
      footerVersionText.includes(`GeoKnow ${releaseTag}`) && footerVersionText.includes(dataSha256.slice(0, 8)),
      `Footer version text did not include tag & short SHA: ${footerVersionText}`
    );

    // Click Step-by-step Wizard mode
    await page.locator(".mode-card").nth(0).click();
    await page.locator(".question-card").waitFor();

    const wizardSteps = [
      { step: 1, label: "Agglutinated", description: "Wall composition (CHR_01)" },
      { step: 2, label: "No", description: "True septa / septation (AGG_Q1)" },
      { step: 3, label: "Elongated tubular and uncoiled", description: "General test form (AGG_Q2A -> AGG_Q2A.TUBULAR_UNCOILED)" },
      { step: 4, label: "Yes", description: "Branching of the tube (AGG_Q3B)" },
      { step: 5, label: "Yes", description: "Radiation of robust branches from a central area (AGG_Q4B)" },
    ];

    const wizardApiTrace = [];
    let taxonProfileResponse = null;

    // Listen for /api/taxa/profile?name=Rhabdammina
    const profilePromise = page.waitForResponse(
      (r) => r.url().includes("/api/taxa/profile") && r.url().includes("Rhabdammina"),
      { timeout: 30000 }
    );

    for (const s of wizardSteps) {
      const btn = page
        .locator(".answer-btn")
        .filter({ has: page.locator(".answer-label", { hasText: new RegExp(`^${s.label}$`, "i") }) })
        .first();
      await btn.waitFor({ timeout: 10000 });
      const respPromise = page.waitForResponse(
        (r) =>
          (r.url().endsWith("/api/diagnose/question/entry") || r.url().endsWith("/api/diagnose/question")) &&
          r.request().method() === "POST"
      );
      await btn.click();
      const resp = await respPromise;
      assert.equal(resp.status(), 200, `Step ${s.step} (${s.label}) returned ${resp.status()}`);
      const reqBody = resp.request().postDataJSON();
      const respBody = await resp.json();
      wizardApiTrace.push({
        step: s.step,
        selectedLabel: s.label,
        endpoint: new URL(resp.url()).pathname,
        request: reqBody,
        responseNodeType: respBody.nodeType,
        responseNodeIdOrName: respBody.node?.id || respBody.node?.name,
      });
      if (s.step === 5) {
        assert.equal(respBody.nodeType, "genus");
        assert.equal(respBody.node.name, "Rhabdammina");
        wizardApiTrace[wizardApiTrace.length - 1].fullResponse = respBody;
      }
    }

    await page.locator(".result-card.genus-result").waitFor();
    const profRes = await profilePromise;
    assert.equal(profRes.status(), 200, `TaxonProfile returned ${profRes.status()}`);
    taxonProfileResponse = await profRes.json();
    assert.equal(taxonProfileResponse.success, true);
    assert.equal(taxonProfileResponse.taxonomy?.aphiaId, 112315, `Expected Rhabdammina AphiaID 112315, got ${JSON.stringify(taxonProfileResponse.taxonomy)}`);
    assert.equal(taxonProfileResponse.taxonomy?.status, "accepted");

    // Wait for TaxonProfileCard to render AphiaID 112315 in DOM
    await page.locator(".taxon-card").getByText("112315").waitFor({ timeout: 10000 });

    // Verify breadcrumb shows "Elongated tubular and uncoiled" (NOT "Tubular and coiled")
    const crumbTexts = await page.locator(".wizard-breadcrumb-inline .breadcrumb-a").allTextContents();
    assert.ok(
      crumbTexts.some((t) => /Elongated tubular and uncoiled/i.test(t)),
      `Breadcrumb missing 'Elongated tubular and uncoiled': ${JSON.stringify(crumbTexts)}`
    );
    assert.ok(
      !crumbTexts.some((t) => /Tubular and coiled/i.test(t)),
      `Breadcrumb erroneously showed 'Tubular and coiled': ${JSON.stringify(crumbTexts)}`
    );

    // Panel (a): collapse TaxonProfileCard's open <details> via normal UI click so Rhabdammina rules + footer fit cleanly together
    const openTaxonDetails = page.locator(".taxon-card details[open] > summary");
    const openCount = await openTaxonDetails.count();
    for (let i = 0; i < openCount; i++) {
      await openTaxonDetails.nth(0).click();
    }
    await page.waitForTimeout(300);

    const panelAPath = path.join(opts.outDir, "Figure_3a_Rhabdammina_Wizard.png");
    console.error("[fig3] Capturing Panel (a)...");
    const panelABox = await clipUnionScreenshot(
      page,
      page.locator(".wizard-topbar"),
      page.locator(".site-footer-bottom"),
      panelAPath
    );

    fs.writeFileSync(
      path.join(opts.outDir, "Figure_3a_receipt.json"),
      JSON.stringify(
        {
          panel: "3(a)",
          title: "Five-answer step-by-step decision-tree walk to Rhabdammina with rule cards",
          captureMode: opts.mode,
          capturedAt: new Date().toISOString(),
          appUrl: opts.appUrl,
          apiUrl: opts.apiUrl,
          releaseTag,
          dataSha256,
          footerVersionText,
          screenshot: path.basename(panelAPath),
          clip: panelABox,
          breadcrumbs: crumbTexts,
          input: wizardSteps,
          response: wizardApiTrace[wizardApiTrace.length - 1].fullResponse,
          stepTrace: wizardApiTrace.map(({ fullResponse, ...rest }) => rest),
        },
        null,
        2
      ) + "\n",
      "utf8"
    );

    // Panel (b): expand Taxonomy + WoRMS Environment sections in TaxonProfileCard and capture TaxonProfileCard + footer
    const taxonSummaries = page.locator(".taxon-card details > summary");
    await taxonSummaries.nth(0).click(); // Taxonomy
    await taxonSummaries.nth(1).click(); // WoRMS Environment Data
    await page.waitForTimeout(300);

    const panelBPath = path.join(opts.outDir, "Figure_3b_Rhabdammina_WoRMS.png");
    console.error("[fig3] Capturing Panel (b)...");
    const panelBBox = await clipUnionScreenshot(
      page,
      page.locator(".taxon-card"),
      page.locator(".site-footer-bottom"),
      panelBPath
    );

    fs.writeFileSync(
      path.join(opts.outDir, "Figure_3b_receipt.json"),
      JSON.stringify(
        {
          panel: "3(b)",
          title: "Rhabdammina WoRMS taxonomic validation (AphiaID 112315)",
          captureMode: opts.mode,
          capturedAt: new Date().toISOString(),
          appUrl: opts.appUrl,
          apiUrl: opts.apiUrl,
          releaseTag,
          dataSha256,
          footerVersionText,
          screenshot: path.basename(panelBPath),
          clip: panelBBox,
          input: { endpoint: "/api/taxa/profile", name: "Rhabdammina" },
          response: taxonProfileResponse,
        },
        null,
        2
      ) + "\n",
      "utf8"
    );

    // ─── PANEL (c) & (d): Character Scoring Mode — Table XI Scenario A (Ammodiscus, 19 pts, 18 excluded) ───
    await page.goto(`${opts.appUrl}/tani`, { waitUntil: "networkidle" });
    await page.locator(".mode-card").nth(1).click();
    assert.equal(await page.locator(".chr-block").count(), 21);

    async function choose(cid, value) {
      const c = CHARS.find((x) => x.id === cid);
      const label = c.value_labels_en?.[value] || value;
      await page
        .locator(".chr-block")
        .filter({ has: page.getByText(cid, { exact: true }) })
        .getByRole("button", { name: label, exact: true })
        .click();
    }

    const scenarioAInput = {
      CHR_01: "AGGLUTINATED",
      CHR_03: "ABSENT",
      CHR_04: "UNDIVIDED",
      CHR_06: "PLANISPIRAL",
      CHR_07: "SINGLE_PLANE",
    };
    for (const [cid, val] of Object.entries(scenarioAInput)) {
      await choose(cid, val);
    }

    const scoreRespPromise = page.waitForResponse(
      (r) => r.url().endsWith("/api/diagnose/score") && r.request().method() === "POST"
    );
    await page.locator(".diagnose-button").click();
    const scoreReply = await scoreRespPromise;
    assert.equal(scoreReply.status(), 200);
    const scoreResult = await scoreReply.json();
    assert.equal(scoreResult.status, "CONFIRMED_GENUS");
    assert.equal(scoreResult.identification, "Ammodiscus");
    assert.equal(scoreResult.ranking[0].score, 19);
    assert.equal(scoreResult.excluded.length, 18);

    await page.locator(".score-status-banner").waitFor();
    // Wait for Ammodiscus TaxonProfileCard to finish loading (avoid gray skeleton in screenshot)
    await page.locator(".score-result .taxon-skeleton").waitFor({ state: "detached", timeout: 20000 }).catch(() => {});
    const openScoreTaxonDetails = page.locator(".score-result .taxon-card details[open] > summary");
    const openScoreCount = await openScoreTaxonDetails.count();
    for (let i = 0; i < openScoreCount; i++) {
      await openScoreTaxonDetails.nth(0).click();
    }
    await page.waitForTimeout(300);

    // Panel (c): Scenario A status banner + ranking + matched evidence + footer (excluded list collapsed)
    const panelCPath = path.join(opts.outDir, "Figure_3c_ScenarioA_Ranking.png");
    console.error("[fig3] Capturing Panel (c)...");
    const panelCBox = await clipUnionScreenshot(
      page,
      page.locator(".score-status-banner"),
      page.locator(".site-footer-bottom"),
      panelCPath
    );

    fs.writeFileSync(
      path.join(opts.outDir, "Figure_3c_receipt.json"),
      JSON.stringify(
        {
          panel: "3(c)",
          title: "Table XI Scenario A character scoring (Ammodiscus, 19 points, CONFIRMED_GENUS)",
          captureMode: opts.mode,
          capturedAt: new Date().toISOString(),
          appUrl: opts.appUrl,
          apiUrl: opts.apiUrl,
          releaseTag,
          dataSha256,
          footerVersionText,
          screenshot: path.basename(panelCPath),
          clip: panelCBox,
          input: scenarioAInput,
          response: scoreResult,
        },
        null,
        2
      ) + "\n",
      "utf8"
    );

    // Panel (d): Expand excluded genera (18) and capture excluded section + footer
    await page.locator(".excluded-section summary").click();
    assert.equal(await page.locator(".excluded-list li").count(), 18);
    await page.waitForTimeout(300);

    const panelDPath = path.join(opts.outDir, "Figure_3d_ScenarioA_Exclusions.png");
    console.error("[fig3] Capturing Panel (d)...");
    const panelDBox = await clipUnionScreenshot(
      page,
      page.locator(".excluded-section"),
      page.locator(".site-footer-bottom"),
      panelDPath
    );

    fs.writeFileSync(
      path.join(opts.outDir, "Figure_3d_receipt.json"),
      JSON.stringify(
        {
          panel: "3(d)",
          title: "Table XI Scenario A excluded genera (18 genera) and responsible mandatory rules",
          captureMode: opts.mode,
          capturedAt: new Date().toISOString(),
          appUrl: opts.appUrl,
          apiUrl: opts.apiUrl,
          releaseTag,
          dataSha256,
          footerVersionText,
          screenshot: path.basename(panelDPath),
          clip: panelDBox,
          input: scenarioAInput,
          response: {
            status: scoreResult.status,
            identification: scoreResult.identification,
            excludedCount: scoreResult.excluded.length,
            excluded: scoreResult.excluded,
          },
        },
        null,
        2
      ) + "\n",
      "utf8"
    );

    // Also verify section-orientation warning (CHR_21=OBLIQUE) preserves ranking
    await choose("CHR_21", "OBLIQUE");
    const warnPromise = page.waitForResponse(
      (r) => r.url().endsWith("/api/diagnose/score") && r.request().method() === "POST"
    );
    await page.locator(".diagnose-button").click();
    const warned = await (await warnPromise).json();
    assert.equal(warned.sectionWarning?.code, "SECTION_SENSITIVITY");
    await page.locator(".score-result .section-warning").waitFor();
    assert.deepEqual(
      warned.ranking.map((r) => ({ genus: r.genus, score: r.score })),
      scoreResult.ranking.map((r) => ({ genus: r.genus, score: r.score }))
    );

    assert.deepEqual(pageErrors, [], `Page errors observed: ${JSON.stringify(pageErrors)}`);

    const browserSummary = {
      captureMode: opts.mode,
      capturedAt: new Date().toISOString(),
      releaseTag,
      dataSha256,
      footerVersionText,
      passed: true,
      panelsCaptured: [
        path.basename(panelAPath),
        path.basename(panelBPath),
        path.basename(panelCPath),
        path.basename(panelDPath),
      ],
      rhabdamminaBreadcrumbValid: true,
      rhabdamminaWormsAphiaId: taxonProfileResponse.taxonomy.aphiaId,
      scenarioAIdentification: scoreResult.identification,
      scenarioAScore: scoreResult.ranking[0].score,
      scenarioAExcludedCount: scoreResult.excluded.length,
      characterRows: 21,
      sectionWarningRendered: true,
      sectionWarningChangesRanking: false,
      pageErrors,
      deviceScaleFactor: opts.scale,
      productionModified: false,
    };

    fs.writeFileSync(
      path.join(ROOT, "eval/results/v33", opts.mode === "live" ? "browser_verification_live.json" : "browser_verification.json"),
      JSON.stringify(browserSummary, null, 2) + "\n",
      "utf8"
    );
    console.log(JSON.stringify(browserSummary, null, 2));
    await context.close();
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
