const { test, expect } = require('@playwright/test');

test('project library layout preference persists after reload', async ({ page }) => {
  await page.locator('[data-page="projects"]').click();
  const listView = page.getByRole('button', { name: 'List view' });
  const gridView = page.getByRole('button', { name: 'Grid view' });
  await listView.click();
  await expect(listView).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#library')).toHaveClass(/list-view/);
  await page.reload();
  await page.locator('[data-page="projects"]').click();
  await expect(listView).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#library')).toHaveClass(/list-view/);
  await gridView.click();
  await expect(gridView).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await page.locator('[data-page="projects"]').click();
  await expect(gridView).toHaveAttribute('aria-pressed', 'true');
});

test('browser tab title follows the active workspace page', async ({ page }) => {
  await expect(page).toHaveTitle('Dashboard | Crochet Studio');
  await page.locator('.nav[data-page="yarn"]').click();
  await expect(page).toHaveTitle('Yarn studio | Crochet Studio');
  await page.locator('.nav[data-page="designer3d"]').click();
  await expect(page).toHaveTitle('3D designer | Crochet Studio');
  await page.locator('.nav[data-page="projects"]').click();
  await expect(page).toHaveTitle('Projects | Crochet Studio');
});

test('breadcrumb workspace link returns to the dashboard from nested pages', async ({ page }) => {
  const breadcrumb = page.getByRole('navigation', { name: 'Breadcrumb' });
  await page.locator('.nav[data-page="yarn"]').click();
  await expect(page.locator('#yarn')).toBeVisible();
  await expect(breadcrumb.getByRole('button', { name: 'Go to dashboard' })).toBeVisible();
  await expect(breadcrumb).toContainText('Yarn');

  await breadcrumb.getByRole('button', { name: 'Go to dashboard' }).click();
  await expect(page.locator('#dashboard')).toBeVisible();
  await expect(page.locator('#crumb')).toHaveText('Dashboard');
});

test('workspace navigation announces the newly opened page to assistive technology', async ({ page }) => {
  const announcement = page.getByRole('status');
  await page.locator('.nav[data-page="yarn"]').click();
  await expect(announcement).toHaveText('Opened Yarn studio');
  await page.locator('.nav[data-page="stitches"]').click();
  await expect(announcement).toHaveText('Opened Stitch library');
});

test('last workspace page is restored after reload', async ({ page }) => {
  await page.locator('.nav[data-page="yarn"]').click();
  await expect(page.locator('#yarn')).toHaveClass(/show/);
  await page.reload();
  await expect(page.locator('#yarn')).toHaveClass(/show/);
  await expect(page.locator('.nav[data-page="yarn"]')).toHaveAttribute('aria-current', 'page');
});

test('project detail does not replace the last restorable workspace page', async ({ page }) => {
  await page.locator('.nav[data-page="projects"]').click();
  const projectCard = page.locator('#library .project-card').first();
  await expect(projectCard).toBeVisible();
  await projectCard.click();
  await expect(page.locator('#projectdetail')).toHaveClass(/show/);
  await page.reload();
  await expect(page.locator('#projects')).toHaveClass(/show/);
});

test('command palette traps focus and restores its opener when dismissed', async ({ page }) => {
  const opener = page.locator('#shortcutsHelp');
  await opener.focus();
  await page.keyboard.press('Control+k');

  const palette = page.locator('#commandPaletteBackdrop');
  const search = page.locator('#commandPaletteSearch');
  await expect(palette).toHaveClass(/open/);
  await expect(search).toBeFocused();

  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('#commandPaletteList button').last()).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(search).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(palette).not.toHaveClass(/open/);
  await expect(opener).toBeFocused();
});

test('related design tools share a current-page workspace switcher', async ({ page }) => {
  const destinations = ['yarn', 'designer2d', 'designer3d', 'stitches', 'patterns'];

  for (const destination of destinations) {
    await page.locator(`.nav[data-page="${destination}"]`).click();
    const switcher = page.locator(`#${destination} .tool-workspace-nav`);
    await expect(switcher).toBeVisible();
    await expect(switcher).toHaveAttribute('aria-label', 'Related design tools');
    await expect(switcher.locator('[aria-current="page"]')).toHaveAttribute('data-go', destination);
    await expect(switcher.locator('.tool-workspace-link')).toHaveCount(5);
  }

  await page.locator('.nav[data-page="yarn"]').click();
  await page.locator('#yarn .tool-workspace-link[data-go="patterns"]').click();
  await expect(page.locator('#patterns')).toHaveClass(/show/);
  await expect(page.locator('#patterns .tool-workspace-link[aria-current="page"]')).toHaveAttribute('data-go', 'patterns');
});

test('design tool switcher stays usable without mobile page overflow', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.locator('#mobileNavToggle').click();
  await page.locator('.nav[data-page="designer2d"]').click();

  const switcher = page.locator('#designer2d .tool-workspace-nav');
  const links = switcher.locator('.tool-workspace-links');
  await expect(switcher).toBeVisible();
  const dimensions = await page.evaluate(() => ({
    pageWidth: document.documentElement.scrollWidth,
    viewportWidth: document.documentElement.clientWidth
  }));
  expect(dimensions.pageWidth).toBeLessThanOrEqual(dimensions.viewportWidth);

  const scroll = await links.evaluate((element) => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
    overflowX: getComputedStyle(element).overflowX
  }));
  expect(scroll.overflowX).toBe('auto');
  expect(scroll.scrollWidth).toBeGreaterThan(scroll.clientWidth);
  await links.evaluate((element) => { element.scrollLeft = element.scrollWidth; });
  await expect.poll(() => links.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
});

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Dashboard | Crochet Studio');
});


test('page metadata and favicon are present and reachable', async ({ page }) => {
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    /crochet projects/i
  );

  const faviconPath = await page.locator('link[rel="icon"]').getAttribute('href');
  expect(faviconPath.endsWith('favicon.svg')).toBeTruthy();
  const faviconResponse = await page.request.get(new URL(faviconPath, page.url()).toString());
  expect(faviconResponse.ok()).toBeTruthy();
});

test('3D engine loads only when the 3D workspace opens', async ({ page }) => {
  expect(await page.evaluate(() => typeof window.THREE)).toBe('undefined');

  await page.locator('.nav[data-page="designer3d"]').click();
  await expect.poll(() => page.evaluate(() => typeof window.THREE)).toBe('object');
});

test('3D editor shows a graceful fallback when WebGL is unavailable', async ({ page }) => {
  const consoleErrors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });

  await page.addInitScript(() => {
    const nativeGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (['webgl2', 'webgl', 'experimental-webgl'].includes(type)) return null;
      return nativeGetContext.call(this, type, ...args);
    };
  });

  await page.reload();
  await page.locator('.nav[data-page="designer3d"]').click();
  await expect(page.locator('#threecanvas .three-renderer-fallback')).toContainText(
    '3D preview is unavailable'
  );
  expect(consoleErrors).toEqual([]);
});

test('all primary navigation destinations open', async ({ page }) => {
  const destinations = [
    'dashboard',
    'projects',
    'yarn',
    'designer3d',
    'designer2d',
    'stitches',
    'patterns',
    'settings'
  ];

  for (const destination of destinations) {
    await page.locator(`.nav[data-page="${destination}"]`).click();
    await expect(page.locator(`#${destination}`)).toHaveClass(/show/);
  }
});

test('form controls across design tools have accessible names', async ({ page }) => {
  const sections = ['designer3d', 'designer2d', 'stitches'];
  const unnamedControls = [];

  for (const section of sections) {
    await page.locator(`.nav[data-page="${section}"]`).click();
    const missing = await page.locator(`#${section} input, #${section} select, #${section} textarea`).evaluateAll((controls) =>
      controls
        .filter((control) => {
          const rect = control.getBoundingClientRect();
          if (!rect.width || !rect.height || getComputedStyle(control).visibility === 'hidden') return false;
          const labelled = control.labels?.length > 0 || control.closest('label');
          return !labelled && !control.getAttribute('aria-label') && !control.getAttribute('aria-labelledby');
        })
        .map((control) => ({ section: control.closest('.page')?.id, id: control.id, tag: control.tagName }))
    );
    unnamedControls.push(...missing);
  }

  expect(unnamedControls).toEqual([]);
});

test('mobile navigation locks background scrolling and restores it when closed', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#mobileNavToggle').click();

  await expect(page.locator('.app')).toHaveClass(/mobile-nav-open/);
  await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
  await expect(page.locator('#mobileNavToggle')).toHaveAttribute('aria-expanded', 'true');

  await page.keyboard.press('Escape');

  await expect(page.locator('.app')).not.toHaveClass(/mobile-nav-open/);
  await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
  await expect(page.locator('#mobileNavToggle')).toHaveAttribute('aria-expanded', 'false');
});

test('workspace sections do not cause page-level horizontal overflow on mobile', async ({ page }) => {
  const destinations = [
    'dashboard',
    'projects',
    'yarn',
    'designer3d',
    'designer2d',
    'stitches',
    'patterns',
    'settings'
  ];

  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });

    for (const destination of destinations) {
      // Mobile navigation is intentionally hidden until the drawer is opened.
      await page.locator('#mobileNavToggle').click();
      await expect(page.locator('.app')).toHaveClass(/mobile-nav-open/);
      await page.locator(`.nav[data-page="${destination}"]`).click();
      await expect(page.locator('.app')).not.toHaveClass(/mobile-nav-open/);
      const dimensions = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth
      }));
      expect(
        dimensions.scrollWidth,
        `${destination} should not create page-level horizontal scrolling at ${width}px`
      ).toBeLessThanOrEqual(dimensions.clientWidth);
      if (destination === 'designer2d') {
        const chartPanel = page.locator('#stitchgrid').locator('xpath=..');
        const chartSize = await chartPanel.evaluate((element) => ({
          overflow: getComputedStyle(element).overflowX,
          clientWidth: element.clientWidth,
          scrollWidth: element.scrollWidth
        }));
        expect(chartSize.overflow).toBe('auto');
        expect(chartSize.scrollWidth).toBeGreaterThan(chartSize.clientWidth);
        await chartPanel.evaluate((element) => { element.scrollLeft = 100; });
        await expect.poll(() => chartPanel.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
      }
    }
  }
});

test('new projects save and remain available after refresh', async ({ page }) => {
  const projectName = 'Playwright persistence test project';

  await page.locator('#new').click();
  await expect(page.locator('#modal')).toHaveClass(/open/);
  await page.locator('#projectname').fill(projectName);
  await page.getByRole('button', { name: 'Save project' }).click();

  await page.locator('.nav[data-page="projects"]').click();
  await expect(page.locator('#library')).toContainText(projectName);

  await page.reload();
  await page.locator('.nav[data-page="projects"]').click();
  await expect(page.locator('#library')).toContainText(projectName);
});

test('2D stitch chart supports editing, resizing, saving, and refresh persistence', async ({ page }) => {
  await page.locator('.nav[data-page="designer2d"]').click();

  const grid = page.locator('#stitchgrid');
  const firstCell = grid.locator('[data-cell="0,0"]');

  await expect(grid.locator('.chart-row')).toHaveCount(12);
  await firstCell.click();
  await expect(firstCell).toHaveAttribute('title', /sc/);

  await page.locator('#addchartrow').click();
  await page.locator('#addchartcol').click();
  await expect(grid.locator('.chart-row')).toHaveCount(13);
  await expect(grid.locator('[data-cell]')).toHaveCount(325);

  const chartName = 'Playwright chart persistence test';
  await page.locator('#chartname').fill(chartName);
  await page.locator('#savechart').click();
  await expect(page.locator('#chartfeedback')).toHaveText('chart saved');

  await page.reload();
  const savedChart = await page.evaluate((name) => {
    const charts = JSON.parse(localStorage.getItem('crochetStudioSavedCharts') || '[]');
    return charts.find((chart) => chart.name === name) || null;
  }, chartName);

  expect(savedChart).not.toBeNull();
  expect(savedChart.rows).toBe(13);
  expect(savedChart.cols).toBe(25);
  expect(savedChart.cells[0][0].stitch).toBe('sc');
});

test('3D editor creates a part, edits transforms, orbits the camera, and persists the model', async ({ page }) => {
  await page.locator('.nav[data-page="designer3d"]').click();

  const canvas = page.locator('#threecanvas canvas');
  await expect(canvas).toHaveCount(1, { timeout: 45000 });

  await page.locator('[data-menu-toggle="build"]').click();
  await page.locator('#partname').fill('Playwright test body');
  await page.locator('#addpart').click();

  await expect(page.locator('#partlist [data-selectpart]')).toHaveCount(1);
  await expect(page.locator('#partselected')).toContainText('Playwright test body');

  await page.locator('[data-menu-toggle="transform"]').click();
  await page.locator('#precisex').fill('0.75');
  await page.locator('#precisex').press('Tab');

  await expect.poll(() => page.evaluate(() => activeModel.parts[selectedPart].x)).toBe(0.75);

  await page.locator('#resettransform').click();
  await expect.poll(() => page.evaluate(() => activeModel.parts[selectedPart].x)).toBe(0);

  const cameraBeforePreset = await page.evaluate(() => threeCamera.position.toArray());
  await page.locator('[data-action="viewfront"]').click();
  await expect.poll(async () => {
    const current = await page.evaluate(() => threeCamera.position.toArray());
    return current.some((value, index) => Math.abs(value - cameraBeforePreset[index]) > 0.1);
  }, { timeout: 10000 }).toBe(true);

  const cameraBeforeDrag = await page.evaluate(() => threeCamera.position.toArray());
  const bounds = await canvas.boundingBox();
  expect(bounds).not.toBeNull();

  const orbitX = bounds.x + bounds.width * 0.85;
  const orbitY = bounds.y + bounds.height * 0.85;
  await page.mouse.move(orbitX, orbitY);
  await page.mouse.down();
  await page.mouse.move(orbitX + 110, orbitY + 55, { steps: 8 });
  await page.mouse.up();

  await expect.poll(async () => {
    const current = await page.evaluate(() => threeCamera.position.toArray());
    return current.some((value, index) => Math.abs(value - cameraBeforeDrag[index]) > 0.02);
  }, { timeout: 10000 }).toBe(true);

  page.once('dialog', (dialog) => dialog.accept());
  await page.locator('#save3d').click();
  await page.reload();
  await page.locator('.nav[data-page="designer3d"]').click();
  await expect(page.locator('#partlist [data-selectpart]')).toHaveCount(1, { timeout: 45000 });
  await expect(page.locator('#partlist')).toContainText('Playwright test body');
});

test('yarn studio saves and edits inventory details and calculates stock totals', async ({ page }) => {
  await page.locator('.nav[data-page="yarn"]').click();
  await page.locator('#yarnname').fill('Test cotton');
  await page.locator('#yarnbrand').fill('Studio basics');
  await page.locator('#yarnweight').selectOption('dk');
  await page.locator('#yarnyardage').fill('180');
  await page.locator('#yarnskeins').fill('3');
  await page.locator('#yarnhook').fill('4');
  await page.locator('#yarninventoryform button[type="submit"]').click();
  await expect(page.locator('#yarninventorylist')).toContainText('Test cotton');
  await expect(page.locator('#totalyarnskeins')).toHaveText('8');
  await expect(page.locator('#totalyarnyardage')).toHaveText('1,540 yd');

  await page.reload();
  await page.locator('.nav[data-page="yarn"]').click();
  await expect(page.locator('#yarninventorylist')).toContainText('Test cotton');
  await expect(page.locator('#yarninventorylist')).toContainText('Studio basics');
});

test('yarn studio aggregates estimated demand across all saved projects', async ({ page }) => {
  await page.locator('.nav[data-page="yarn"]').click();
  await page.locator('#yarnname').fill('Shared project yarn');
  await page.locator('#yarnyardage').fill('100');
  await page.locator('#yarnskeins').fill('3');
  await page.locator('#yarninventoryform button[type="submit"]').click();
  const yarnId = await page.locator('#yarninventorylist .component').filter({ hasText: 'Shared project yarn' }).locator('[data-edityarn]').getAttribute('data-edityarn');

  for (const [projectName, yards] of [['First demand project', 120], ['Second demand project', 90]]) {
    await page.locator('#new').click();
    await page.locator('#projectname').fill(projectName);
    await page.getByRole('button', { name: 'Save project' }).click();
    await page.locator('#addcomponent').click();
    await page.locator('#componentname').fill('Main piece');
    await page.locator('#componentyarn').selectOption(yarnId);
    await page.locator('#componentyardage').fill(String(yards));
    await page.getByRole('button', { name: 'Save component' }).click();
  }

  await page.locator('.nav[data-page="yarn"]').click();
  const demand = page.locator('#yarnprojectdemand');
  await expect(demand).toContainText('210 yd estimated across saved projects');
  await expect(demand).toContainText('300 yd in stock');
  await expect(demand).toContainText('90 yd remaining');
  await expect(page.locator('#yarnprojectcount')).toHaveText('6 projects');
  await page.reload();
  await page.locator('.nav[data-page="yarn"]').click();
  await expect(page.locator('#yarnprojectdemand')).toContainText('210 yd estimated across saved projects');
});

test('stitch library saves searchable personal stitch notes', async ({ page }) => {
  await page.locator('.nav[data-page="stitches"]').click();
  await page.locator('#customstitchname').fill('Test cluster stitch');
  await page.locator('#customstitchabbr').fill('tcs');
  await page.locator('#customstitchnotes').fill('A personal note for a grouped stitch variation.');
  await page.locator('#customstitchform button[type="submit"]').click();
  await expect(page.locator('#customstitchlist')).toContainText('Test cluster stitch');

  await page.locator('#stitchsearch').fill('tcs');
  await expect(page.locator('#stitchlist')).toContainText('A personal note for a grouped stitch variation.');
  await page.reload();
  await page.locator('.nav[data-page="stitches"]').click();
  await page.locator('#stitchsearch').fill('tcs');
  await expect(page.locator('#stitchlist')).toContainText('Test cluster stitch');
});

test('written pattern drafts save, edit, export, and persist', async ({ page }) => {
  await page.locator('.nav[data-page="patterns"]').click();
  await page.locator('#writtenpatternname').fill('Test woodland creature');
  await page.locator('#writtenpatternlevel').selectOption('Intermediate');
  await page.locator('#writtenpatternhook').fill('4.5');
  await page.locator('#writtenpatternmaterials').fill('DK cotton yarn, stuffing, 4.5 mm hook.');
  await page.locator('#writtenpatterninstructions').fill('Round 1: 6 sc in magic ring (6)\nRound 2: inc around (12)');
  await page.locator('#writtenpatternnotes').fill('Sew pieces together securely.');
  await page.locator('#writtenpatternform button[type="submit"]').click();
  await expect(page.locator('#writtenpatternlist')).toContainText('Test woodland creature');
  await expect(page.locator('#writtenpatterncount')).toHaveText('1 drafts');
  await page.reload();
  await page.locator('.nav[data-page="patterns"]').click();
  await expect(page.locator('#writtenpatternlist')).toContainText('Test woodland creature');
  await page.locator('[data-editwritten]').click();
  await expect(page.locator('#writtenpatterninstructions')).toHaveValue(/Round 1/);
  await page.locator('#writtenpatternname').fill('Edited woodland creature');
  await page.locator('#savewrittenpattern').click();
  await expect(page.locator('#writtenpatternlist')).toContainText('Edited woodland creature');

  const downloadPromise = page.waitForEvent('download');
  await page.locator('[data-printwritten]').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('edited-woodland-creature-print-view.html');
  const fs = require('node:fs/promises');
  const printHtml = await fs.readFile(await download.path(), 'utf8');
  expect(printHtml).toContain('<h1>Edited woodland creature</h1>');
  expect(printHtml).toContain('Round 1: 6 sc in magic ring (6)');
  expect(printHtml).toContain('Print / Save as PDF');
  expect(printHtml).toContain('@media print');
  expect(printHtml).toContain('Draft only. Verify stitch counts');
});

test('project cards show completion progress from component statuses', async ({ page }) => {
  await page.locator('#new').click();
  await page.locator('#projectname').fill('Progress tracking test');
  await page.getByRole('button', { name: 'Save project' }).click();

  await page.locator('.nav[data-page="projects"]').click();
  let projectCard = page.locator('#library .project-card').filter({ hasText: 'Progress tracking test' });
  await expect(projectCard.locator('.progress')).toHaveAttribute('aria-valuenow', '0');
  await expect(projectCard.locator('.progress-label')).toHaveText('no components yet');
  await projectCard.click();

  await page.locator('#addcomponent').click();
  await page.locator('#componentname').fill('Completed body');
  await page.locator('#componentstatus').selectOption('completed');
  await page.getByRole('button', { name: 'Save component' }).click();

  await page.locator('#addcomponent').click();
  await page.locator('#componentname').fill('Work in progress wing');
  await page.locator('#componentstatus').selectOption('in-progress');
  await page.getByRole('button', { name: 'Save component' }).click();

  await page.locator('#addcomponent').click();
  await page.locator('#componentname').fill('Planned tail');
  await page.locator('#componentstatus').selectOption('planned');
  await page.getByRole('button', { name: 'Save component' }).click();

  await page.locator('.nav[data-page="projects"]').click();
  projectCard = page.locator('#library .project-card').filter({ hasText: 'Progress tracking test' });
  await expect(projectCard.locator('.progress')).toHaveAttribute('aria-valuenow', '33');
  await expect(projectCard.locator('.progress-label')).toHaveText('1 of 3 components complete · 33%');

  await projectCard.click();
  await page.locator('[data-editcomponent]').nth(1).click();
  await page.locator('#componentstatus').selectOption('completed');
  await page.getByRole('button', { name: 'Save component' }).click();

  await page.locator('.nav[data-page="projects"]').click();
  projectCard = page.locator('#library .project-card').filter({ hasText: 'Progress tracking test' });
  await expect(projectCard.locator('.progress')).toHaveAttribute('aria-valuenow', '67');
  await expect(projectCard.locator('.progress-label')).toHaveText('2 of 3 components complete · 67%');
});

test('project components compare estimated yarn use against saved inventory', async ({ page }) => {
  await page.locator('.nav[data-page="yarn"]').click();
  await page.locator('#yarnname').fill('Project test yarn');
  await page.locator('#yarnyardage').fill('100');
  await page.locator('#yarnskeins').fill('2');
  await page.locator('#yarninventoryform button[type="submit"]').click();

  await page.locator('#new').click();
  await page.locator('#projectname').fill('Yarn estimate test creature');
  await page.getByRole('button', { name: 'Save project' }).click();
  await page.locator('#addcomponent').click();
  await page.locator('#componentname').fill('Main body');
  await page.locator('#componentyarn').selectOption({ label: 'Project test yarn' });
  await page.locator('#componentyardage').fill('250');
  await page.getByRole('button', { name: 'Save component' }).click();

  await expect(page.locator('#projectyarnusage')).toContainText('250 yd estimated');
  await expect(page.locator('#projectyarnusage')).toContainText('50 yd short');
  await page.reload();
  await page.locator('.nav[data-page="projects"]').click();
  await page.locator('#library').getByText('Yarn estimate test creature').click();
  await expect(page.locator('#projectyarnusage')).toContainText('250 yd estimated');
});

test('written patterns can insert and retain a summary from a saved 2D chart', async ({ page }) => {
  await page.locator('.nav[data-page="designer2d"]').click();
  await page.locator('#stitchgrid [data-cell="0,0"]').click();
  await page.locator('#chartname').fill('Linked body chart');
  await page.locator('#savechart').click();
  await expect(page.locator('#chartfeedback')).toHaveText('chart saved');

  await page.locator('.nav[data-page="patterns"]').click();
  await page.locator('#writtenpatternname').fill('Chart-linked creature draft');
  await page.locator('#writtenpatternchart').selectOption({ label: 'Linked body chart' });
  await page.locator('#insertchartpattern').click();
  await expect(page.locator('#writtenpatterninstructions')).toHaveValue(/Chart-derived draft: Linked body chart/);
  await page.locator('#writtenpatternform button[type="submit"]').click();
  await expect(page.locator('#writtenpatternlist')).toContainText('chart: Linked body chart');
});


test('personal stitch definitions become reusable 2D chart symbols and retain 3D behavior', async ({ page }) => {
  await page.locator('.nav[data-page="stitches"]').click();
  await page.locator('#customstitchname').fill('Test bobble stitch');
  await page.locator('#customstitchabbr').fill('bob');
  await page.locator('#customstitchsymbol').fill('✿');
  await page.locator('#customstitchbase').selectOption('hdc');
  await page.locator('#customstitchnotes').fill('A raised decorative stitch used for texture.');
  await page.locator('#customstitchform button[type="submit"]').click();

  await page.locator('.nav[data-page="designer2d"]').click();
  const customOption = page.locator('#stitchtool option').filter({ hasText: 'Test bobble stitch' });
  await expect(customOption).toHaveCount(1);
  await page.locator('#stitchtool').selectOption({ label: 'Test bobble stitch · ✿' });
  await page.locator('#stitchgrid [data-cell="0,0"]').click();

  await expect(page.locator('#stitchgrid [data-cell="0,0"]')).toContainText('✿');
  const savedCell = await page.evaluate(() => JSON.parse(localStorage.getItem('crochetStudioChart')).cells[0][0]);
  expect(savedCell).toMatchObject({
    stitch: 'hdc',
    customName: 'Test bobble stitch',
    customAbbr: 'bob',
    symbol: '✿'
  });
  const geometryInput = await page.evaluate(() => crochetRoundLayout(6, 6, [JSON.parse(localStorage.getItem('crochetStudioChart')).cells[0][0]], 0).stitches[0]);
  expect(geometryInput.stitch).toBe('hdc');
  expect(geometryInput.customName).toBe('Test bobble stitch');

  await page.locator('#chartname').fill('Custom symbol chart');
  await page.locator('#savechart').click();
  await page.locator('.nav[data-page="patterns"]').click();
  await page.locator('#writtenpatternname').fill('Custom symbol pattern draft');
  await page.locator('#writtenpatternchart').selectOption({ label: 'Custom symbol chart' });
  await page.locator('#insertchartpattern').click();
  await expect(page.locator('#writtenpatterninstructions')).toHaveValue(/Test bobble stitch \(bob\)/);
});


test('3D designer includes organic crochet body forms and uses distinct profiles', async ({ page }) => {
  await page.locator('.nav[data-page="designer3d"]').click();
  await expect.poll(() => page.evaluate(() => typeof window.THREE)).toBe('object');
  await expect(page.locator('#parttype option[value="egg"]')).toHaveCount(1);
  await expect(page.locator('#parttype option[value="pear"]')).toHaveCount(1);
  await expect(page.locator('#parttype option[value="bean"]')).toHaveCount(1);

  const profiles = await page.evaluate(() => ({
    egg: crochetPoint(0, 1, 0, 'egg').toArray(),
    pear: crochetPoint(0, 1, 0, 'pear').toArray(),
    bean: crochetPoint(0, 0, 1, 'bean').toArray(),
    sphere: crochetPoint(0, 1, 0, 'sphere').toArray()
  }));
  expect(profiles.egg[1]).toBeGreaterThan(profiles.sphere[1]);
  expect(profiles.pear[1]).toBeGreaterThan(profiles.sphere[1]);
  expect(profiles.bean[0]).toBeGreaterThan(0.1);

  const pearRounds = await page.evaluate(() => defaultCrochetRounds('pear'));
  expect(pearRounds.length).toBeGreaterThan(10);
  expect(pearRounds.some((round, index) => index > 0 && round.stitches > pearRounds[index - 1].stitches)).toBe(true);
});


test('organic profile controls adjust and persist a selected part silhouette', async ({ page }) => {
  await page.locator('.nav[data-page="designer3d"]').click();
  await expect.poll(() => page.evaluate(() => typeof window.THREE)).toBe('object');
  await page.locator('[data-menu-toggle="surface"]').click();
  await page.evaluate(() => {
    activeModel.parts = [{
      id: 'profile-control-test', name: 'Profile test pear', type: 'pear', color: '#879a80',
      scale: 1, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, visible: true, locked: false,
      stitchDensity: 12, yarnThickness: 18, yarnDiameterMm: 3.6, hookSizeMm: 5,
      stitchGauge: 13, rowGauge: 14,
      rounds: [{ round: 1, stitches: 6 }, { round: 2, stitches: 12 }, { round: 3, stitches: 18 }]
    }];
    selectedPart = 0;
    updatePartControls();
  });
  await expect(page.locator('#organicprofilecontrols')).toBeVisible();
  await expect(page.locator('#profiletaperrow')).toBeVisible();
  await expect(page.locator('#profilebellyrow')).toBeVisible();
  await expect(page.locator('#profilecurverow')).toBeHidden();

  const before = await page.evaluate(() => crochetPoint(1, 1, 0, 'pear', activeModel.parts[0]).x);
  await page.locator('#profiletaper').evaluate(el => {
    el.value = '0.38';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const after = await page.evaluate(() => ({
    x: crochetPoint(1, 1, 0, 'pear', activeModel.parts[0]).x,
    saved: activeModel.parts[0].shapeTaper,
    persisted: JSON.parse(localStorage.getItem(modelKey)).personal.parts[0].shapeTaper
  }));
  expect(after.x).not.toBeCloseTo(before);
  expect(after.saved).toBe(0.38);
  expect(after.persisted).toBe(0.38);

  await page.evaluate(() => {
    activeModel.parts[0].type = 'bean';
    updatePartControls();
  });
  await expect(page.locator('#profilecurverow')).toBeVisible();
  await expect(page.locator('#profilebellyrow')).toBeHidden();
});


test('3D parts can attach to a parent and follow its transform', async ({ page }) => {
  await page.locator('.nav[data-page="designer3d"]').click();
  await expect.poll(() => page.evaluate(() => typeof window.THREE)).toBe('object');
  await page.locator('[data-menu-toggle="build"]').click();
  await page.locator('#partname').fill('Assembly body');
  await page.locator('#parttype').selectOption('pear');
  await page.locator('#addpart').click();
  await page.locator('#partname').fill('Assembly head');
  await page.locator('#parttype').selectOption('egg');
  await page.locator('#addpart').click();

  await page.locator('[data-menu-toggle="transform"]').click();

  const before = await page.evaluate(() => {
    const head = findPartGroup(activeModel.parts[1].id);
    const pos = new THREE.Vector3();
    head.getWorldPosition(pos);
    return pos.toArray();
  });
  await page.locator('#partparent').selectOption({ label: 'Assembly body' });
  const attached = await page.evaluate(() => {
    const head = activeModel.parts.find(p => p.name === 'Assembly head');
    const body = activeModel.parts.find(p => p.name === 'Assembly body');
    const headGroup = findPartGroup(head.id);
    const bodyGroup = findPartGroup(body.id);
    const pos = new THREE.Vector3();
    headGroup.getWorldPosition(pos);
    return { parentId: head.parentPartId, bodyId: body.id, parentObject: headGroup.parent.userData.partId, world: pos.toArray() };
  });
  expect(attached.parentId).toBe(attached.bodyId);
  expect(attached.parentObject).toBe(attached.bodyId);
  attached.world.forEach((value, index) => expect(value).toBeCloseTo(before[index], 4));

  await page.evaluate(() => {
    const body = activeModel.parts.find(p => p.name === 'Assembly body');
    body.x += 0.8;
    render3D();
    persistModels();
  });
  const moved = await page.evaluate(() => {
    const head = activeModel.parts.find(p => p.name === 'Assembly head');
    const headGroup = findPartGroup(head.id);
    const pos = new THREE.Vector3();
    headGroup.getWorldPosition(pos);
    return pos.toArray();
  });
  expect(moved[0]).toBeCloseTo(attached.world[0] + 0.8, 3);
  await expect(page.locator('#partparent option[value=""]')).toHaveText(/No parent/);
});

 
test('a linked 2D chart can build matching 3D round counts from its full width', async ({ page }) => {
  await page.locator('.nav[data-page="designer2d"]').click();
  await page.locator('#chartname').fill('Full width chart mapping');
  await page.locator('#stitchgrid [data-cell="0,0"]').click();
  await page.locator('#savechart').click();
  await expect(page.locator('#chartfeedback')).toHaveText('chart saved');

  const chartId = await page.evaluate(() => savedCharts.find(c => c.name === 'Full width chart mapping').id);
  await page.locator('.nav[data-page="designer3d"]').click();
  await page.locator('[data-menu-toggle="build"]').click();
  await page.locator('#partname').fill('Chart mapped body');
  await page.locator('#addpart').click();
  await page.locator('[data-menu-toggle="links"]').click();
  await page.locator('#partchartlink').selectOption(chartId);
  await expect(page.locator('#partchartinfo')).toContainText('current 3d start: 6 stitches');
  await expect(page.locator('#partchartinfo')).toContainText('chart symbols unused');
  await page.locator('#applychartstructure').click();

  await expect(page.locator('#roundeditor [data-roundcount]')).toHaveCount(12);
  await expect(page.locator('#roundeditor [data-roundcount="0"]')).toHaveValue('24');
  await expect(page.locator('#roundpattern')).toContainText('R1: 24 sts');
  await expect(page.locator('#partchartinfo')).toContainText('current 3d start: 24 stitches');
  await expect(page.locator('#partchartinfo')).toContainText('0 chart symbols unused');

  await page.reload();
  await page.locator('.nav[data-page="designer3d"]').click();
  await expect(page.locator('#roundeditor [data-roundcount="0"]')).toHaveValue('24');
  await expect(page.locator('#partchartlink')).toHaveValue(chartId);
});

test('linking a project component automatically links its saved 2D chart and persists', async ({ page }) => {
  await page.locator('#new').click();
  await page.locator('#projectname').fill('Component chart auto-link test');
  await page.getByRole('button', { name: 'Save project' }).click();
  await page.locator('#addcomponent').click();
  await page.locator('#componentname').fill('Dragon wing');
  await page.getByRole('button', { name: 'Save component' }).click();
  await page.locator('#addcomponent').click();
  await page.locator('#componentname').fill('Uncharted tail');
  await page.getByRole('button', { name: 'Save component' }).click();

  const projectId = await page.evaluate(() => projects.find(p => p.name === 'Component chart auto-link test').id);
  const componentId = await page.evaluate((id) => projects.find(p => p.id === id).components[0].id, projectId);
  const unchartedComponentId = await page.evaluate((id) => projects.find(p => p.id === id).components[1].id, projectId);

  await page.locator('.nav[data-page="designer2d"]').click();
  await page.locator('#chartproject').selectOption(projectId);
  await page.locator('#chartcomponent').selectOption(componentId);
  await page.locator('#chartname').fill('Dragon wing chart');
  await page.locator('#stitchgrid [data-cell="0,0"]').click();
  await page.locator('#savechart').click();

  const chartId = await page.evaluate(() => savedCharts.find(c => c.name === 'Dragon wing chart').id);
  await page.locator('.nav[data-page="designer3d"]').click();
  await page.locator('#modelproject').selectOption(projectId);
  await page.locator('[data-menu-toggle="build"]').click();
  await page.locator('#partname').fill('Dragon wing mesh');
  await page.locator('#parttype').selectOption('wing');
  await page.locator('#addpart').click();
  await page.locator('#modelcomponent').selectOption(componentId);
  await page.locator('[data-menu-toggle="links"]').click();

  await expect(page.locator('#partchartlink')).toHaveValue(chartId);
  await expect(page.locator('#partchartinfo')).toContainText('Dragon wing chart');
  await expect(page.locator('#linkedcomponentinfo')).toContainText('matched to this component');
  expect(await page.evaluate(() => activeModel.parts[selectedPart].chartId)).toBe(chartId);

  await page.locator('#modelcomponent').selectOption(unchartedComponentId);
  await expect(page.locator('#partchartlink')).toHaveValue('');
  expect(await page.evaluate(() => activeModel.parts[selectedPart].chartId)).toBe('');
  await page.locator('#modelcomponent').selectOption(componentId);
  await expect(page.locator('#partchartlink')).toHaveValue(chartId);

  await page.reload();
  const savedChartLink = await page.evaluate((id) => models[id]?.parts?.[0]?.chartId, projectId);
  expect(savedChartLink).toBe(chartId);
});

test('project component stitch plans can drive a linked 3D part', async ({ page }) => {
  await page.locator('#new').click();
  await page.locator('#projectname').fill('Component-to-3D sync test');
  await page.getByRole('button', { name: 'Save project' }).click();
  await page.locator('#addcomponent').click();
  await page.locator('#componentname').fill('Dragon body');
  await page.getByRole('button', { name: 'Save component' }).click();

  await page.locator('#components [data-plancomponent]').click();
  await page.locator('#addplanrow').click();
  await page.locator('[data-plan-label="0"]').fill('Round 1');
  await page.locator('[data-plan-text="0"]').fill('6 sc in magic ring');
  await page.locator('[data-plan-count="0"]').fill('6');
  await page.locator('#addplanrow').click();
  await page.locator('[data-plan-label="1"]').fill('Round 2');
  await page.locator('[data-plan-text="1"]').fill('increase around');
  await page.locator('[data-plan-count="1"]').fill('12');
  await page.locator('#saveplan').click();

  const projectId = await page.evaluate(() => projects.find(p => p.name === 'Component-to-3D sync test').id);
  const componentId = await page.evaluate((id) => projects.find(p => p.id === id).components[0].id, projectId);
  await page.locator('.nav[data-page="designer3d"]').click();
  await page.locator('#modelproject').selectOption(projectId);
  await page.locator('[data-menu-toggle="build"]').click();
  await page.locator('#partname').fill('Dragon body mesh');
  await page.locator('#addpart').click();
  await page.locator('#modelcomponent').selectOption(componentId);
  await page.locator('[data-menu-toggle="links"]').click();
  await expect(page.locator('#synccomponentplan')).toBeEnabled();
  await page.locator('#synccomponentplan').click();

  const rounds = await page.evaluate(() => activeModel.parts[selectedPart].rounds.map(r => r.stitches));
  expect(rounds).toEqual([6, 12]);
  const topology = await page.evaluate(() => crochetRoundTopology(activeModel.parts[selectedPart]).map(row => ({
    count: row.stitchCount,
    types: [...new Set(row.stitches.map(stitch => stitch.stitch))],
    planDriven: row.planDriven
  })));
  expect(topology).toEqual([
    { count: 6, types: ['sc'], planDriven: true },
    { count: 12, types: ['inc'], planDriven: true }
  ]);
  await expect(page.locator('#roundeditor [data-roundcount]')).toHaveCount(2);
  await expect(page.locator('#linkedcomponentinfo')).toContainText('applied 2 stitch-plan rows');
  await page.reload();
  const savedRounds = await page.evaluate((id) => models[id]?.parts?.[0]?.rounds?.map(r => r.stitches), projectId);
  expect(savedRounds).toEqual([6, 12]);
});


test('custom stitch names remain visible in 3D rounds and exported stitch graphs', async ({ page }) => {
  await page.locator('.nav[data-page="stitches"]').click();
  await page.locator('#customstitchname').fill('Extended bobble note');
  await page.locator('#customstitchabbr').fill('ebn');
  await page.locator('#customstitchsymbol').fill('B');
  await page.locator('#customstitchbase').selectOption('hdc');
  await page.locator('#customstitchnotes').fill('A custom named stitch that uses half double crochet behavior in the preview.');
  await page.locator('#customstitchform button[type="submit"]').click();

  const customId = await page.evaluate(() => customStitches.find(st => st.name === 'Extended bobble note').id);
  await page.locator('.nav[data-page="designer2d"]').click();
  await page.locator('#stitchtool').selectOption('custom:' + customId);
  await page.locator('#chartname').fill('Custom stitch identity chart');
  await page.locator('#stitchgrid [data-cell="0,0"]').click();
  await page.locator('#savechart').click();
  const chartId = await page.evaluate(() => savedCharts.find(c => c.name === 'Custom stitch identity chart').id);

  await page.locator('.nav[data-page="designer3d"]').click();
  await page.locator('[data-menu-toggle="build"]').click();
  await page.locator('#partname').fill('Custom identity body');
  await page.locator('#addpart').click();
  await page.locator('[data-menu-toggle="links"]').click();
  await page.locator('#partchartlink').selectOption(chartId);
  await page.locator('#applychartstructure').click();

  await expect(page.locator('#roundpattern')).toContainText('Extended bobble note (ebn)');
  const topology = await page.evaluate(() => {
    const part = activeModel.parts[selectedPart];
    const stitch = crochetRoundTopology(part)[0].stitches[0];
    return { stitch: stitch.stitch, customName: stitch.customName, customAbbr: stitch.customAbbr };
  });
  expect(topology).toEqual({ stitch: 'hdc', customName: 'Extended bobble note', customAbbr: 'ebn' });

  const graph = await page.evaluate(async () => {
    const part = activeModel.parts[selectedPart];
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    let exported;
    URL.createObjectURL = blob => { exported = blob.text(); return 'blob:crochet-test'; };
    URL.revokeObjectURL = () => {};
    try { exportCrochetConnectionGraph(part); return JSON.parse(await exported); }
    finally { URL.createObjectURL = originalCreate; URL.revokeObjectURL = originalRevoke; }
  });
  expect(graph.rounds[0].stitches[0]).toMatchObject({
    stitch: 'hdc',
    customName: 'Extended bobble note',
    customAbbr: 'ebn'
  });
});


test('full workspace backup restores all saved data sections', async ({ page }) => {
  const backup = {
    format: 'crochet-studio-workspace',
    version: 1,
    exportedAt: '2026-12-17T12:00:00.000Z',
    data: {
      crochetStudioProjects: [{ id: 'backup-project', name: 'Restored project', components: [] }],
      crochetStudioYarns: [{ id: 'backup-yarn', name: 'Restored yarn', hex: '#879a80', brand: 'Test', weight: 'dk', yardage: 120, skeins: 2, hook: 4 }],
      crochetStudioChart: { rows: 1, cols: 1, cells: [[{ stitch: 'sc', yarn: 'backup-yarn' }]] },
      crochetStudioSavedCharts: [{ id: 'backup-chart', name: 'Restored chart', rows: 1, cols: 1, cells: [[{ stitch: 'sc' }]], yarns: [] }],
      crochetStudio3DModels: { personal: { name: 'Restored model', parts: [] } },
      crochetStudioCustomStitches: [{ id: 'backup-stitch', name: 'Restored stitch', abbr: 'rs', symbol: 'R', base: 'sc', notes: 'Backup test' }],
      crochetStudioWrittenPatterns: [{ id: 'backup-pattern', name: 'Restored pattern', level: 'Beginner', hook: 5, materials: '', instructions: 'Round 1: 6 sc', notes: '' }]
    }
  };
  await page.goto('/');
  await page.locator('.nav[data-page="settings"]').click();
  await expect(page.locator('#exportworkspace')).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#exportworkspace').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/crochet-studio-workspace-backup-.*\.json/);

  await page.evaluate(() => localStorage.clear());
  page.on('dialog', dialog => dialog.accept());
  const reloadPromise = page.waitForEvent('load');
  await page.locator('#importworkspacefile').setInputFiles({
    name: 'workspace-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup))
  });
  await reloadPromise;
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('crochetStudioProjects') || '[]')[0]?.name)).toBe('Restored project');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('crochetStudioWrittenPatterns') || '[]')[0]?.name)).toBe('Restored pattern');
});

test('invalid workspace backup is rejected without replacing existing data', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('crochetStudioProjects', JSON.stringify([{ id: 'keep', name: 'Keep this project', components: [] }])));
  await page.locator('.nav[data-page="settings"]').click();
  await page.locator('#importworkspacefile').setInputFiles({
    name: 'invalid-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ format: 'not-a-workspace', version: 1, data: {} }))
  });
  await expect(page.locator('#workspacebackupstatus')).toContainText('not a supported Crochet Studio workspace backup');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('crochetStudioProjects') || '[]')[0]?.name)).toBe('Keep this project');
});


test('mobile navigation opens as a drawer and closes after navigation or Escape', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const app = page.locator('.app');
  const toggle = page.locator('#mobileNavToggle');
  await expect(toggle).toBeVisible();
  await toggle.click();
  await expect(app).toHaveClass(/mobile-nav-open/);
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await page.locator('.nav[data-page="patterns"]').click();
  await expect(page.locator('#patterns')).toHaveClass(/show/);
  await expect(app).not.toHaveClass(/mobile-nav-open/);
  await expect(page.locator('.nav[data-page="patterns"]')).toHaveAttribute('aria-current', 'page');
  await expect(toggle).toBeFocused();

  await toggle.click();
  await page.keyboard.press('Escape');
  await expect(app).not.toHaveClass(/mobile-nav-open/);
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

test('keyboard shortcut focuses project search and project detail keeps Projects selected', async ({ page }) => {
  await page.locator('.nav[data-page="projects"]').click();
  await page.keyboard.press('Control+k');
  await expect(page.locator('#search')).toBeFocused();
  await page.locator('#new').click();
  await page.locator('#projectname').fill('Navigation state test');
  await page.getByRole('button', { name: 'Save project' }).click();
  await page.locator('.nav[data-page="projects"]').click();
  await page.locator('#library .project-card').filter({ hasText: 'Navigation state test' }).click();
  await expect(page.locator('.nav[data-page="projects"]')).toHaveAttribute('aria-current', 'page');
});

test('pattern studio searches saved charts and sorts them by name', async ({ page }) => {
  await page.locator('.nav[data-page="designer2d"]').click();
  await page.locator('#chartname').fill('Willow leaf chart');
  await page.locator('#savechart').click();
  await expect(page.locator('#chartfeedback')).toHaveText('chart saved');
  await page.locator('.nav[data-page="patterns"]').click();
  await expect(page.locator('#patternlibrary')).toContainText('Willow leaf chart');
  await expect(page.locator('#patternresultcount')).toHaveText('1 of 1 charts');
  await page.locator('#patternsearch').fill('not in this library');
  await expect(page.locator('#patternlibrary')).toContainText('No matching charts');
  await page.locator('#patternsearch').fill('willow');
  await expect(page.locator('#patternlibrary')).toContainText('Willow leaf chart');
  await page.locator('#patternsort').selectOption('name');
  await expect(page.locator('#patternsort')).toHaveValue('name');
});

test('written pattern drafts show a transparent completeness checklist', async ({ page }) => {
  await page.locator('.nav[data-page="patterns"]').click();
  await page.locator('#writtenpatternname').fill('Forest friend');
  await page.locator('#writtenpatterninstructions').fill('Round 1: 6 sc in magic ring (6)');
  await page.locator('#writtenpatternform button[type="submit"]').click();
  const draft = page.locator('#writtenpatternlist .component').filter({ hasText: 'Forest friend' });
  await expect(draft).toContainText('3/4 essentials');
  await expect(draft).toContainText('Needs details');
  await draft.locator('[data-editwritten]').click();
  await page.locator('#writtenpatternmaterials').fill('DK yarn and stuffing');
  await page.locator('#savewrittenpattern').click();
  await expect(draft).toContainText('4/4 essentials');
  await expect(draft).toContainText('Ready for review');
});


test('3D crochet surface adds batched raised stitch relief for every generated stitch', async ({ page }) => {
  await page.locator('.nav[data-page="designer3d"]').click();
  await page.locator('[data-menu-toggle="build"]').click();
  await page.locator('#partname').fill('Surface texture test body');
  await page.locator('#addpart').click();

  const texture = await page.evaluate(() => {
    const part = activeModel.parts[selectedPart];
    const root = findPartGroup(part.id);
    let result = null;
    root.traverse(object => {
      if (object.userData.crochetStitchTexture) {
        result = {
          count: object.userData.stitchMarkCount,
          style: object.userData.textureStyle,
          vertices: object.geometry.getAttribute('position').count,
          colors: object.geometry.getAttribute('color').count,
          materialOpacity: object.material.opacity,
          topLoopCount: object.userData.topLoopCount,
          topLoopBandCount: object.userData.topLoopBandCount,
          stitchOpeningCount: object.userData.stitchOpeningCount,
          stitchOpeningVertexCount: object.userData.stitchOpeningVertexCount,
          stitchOpeningTriangleCount: object.userData.stitchOpeningTriangleCount,
          stitchLegCount: object.userData.stitchLegCount,
          stitchFaceRanges: object.userData.stitchFaceRanges,
          stitchLegTaperRatio: object.userData.stitchLegTaperRatio,
          indexCount: object.geometry.index?.count || 0
        };
      }
    });
    const expected = crochetRoundTopology(part).reduce((total, row) => total + row.stitches.length, 0);
    return { result, expected };
  });

  expect(texture.result).not.toBeNull();
  expect(texture.result.style).toBe('raised-stitch-relief');
  expect(texture.result.count).toBe(texture.expected);
  expect(texture.result.vertices).toBeGreaterThanOrEqual(texture.expected * 4);
  expect(texture.result.colors).toBe(texture.result.vertices);
  expect(texture.result.materialOpacity).toBeCloseTo(0.42, 2);
  expect(texture.result.topLoopCount).toBe(texture.expected);
  expect(texture.result.topLoopBandCount).toBe(texture.expected * 2);
  expect(texture.result.stitchOpeningCount).toBe(texture.expected);
  expect(texture.result.stitchOpeningVertexCount).toBe(texture.expected * 25);
  expect(texture.result.stitchOpeningTriangleCount).toBe(texture.expected * 36);
  expect(texture.result.stitchLegCount).toBe(texture.expected * 2);
  expect(texture.result.stitchFaceRanges).toHaveLength(texture.expected);
  expect(texture.result.stitchFaceRanges[0]).toMatchObject({
    round: 1,
    position: 1,
    stitch: 'sc'
  });
  expect(texture.result.stitchFaceRanges.every((range, index, ranges) =>
    range.faceEnd > range.faceStart &&
    (index === 0 || range.faceStart === ranges[index - 1].faceEnd)
  )).toBe(true);

  expect(texture.result.stitchLegTaperRatio).toBeCloseTo(0.5294, 3);
  expect(texture.result.indexCount).toBeGreaterThanOrEqual(texture.result.stitchOpeningTriangleCount * 3);
});


test('3D surface profiles vary by crochet stitch type', async ({ page }) => {
  await page.locator('.nav[data-page="designer3d"]').click();
  await page.locator('[data-menu-toggle="build"]').click();
  await page.locator('#partname').fill('Stitch profile test');
  await page.locator('#addpart').click();

  const profiles = await page.evaluate(() => {
    const part = activeModel.parts[selectedPart];
    part.stitchOverrides = {
      '1:0': 'sl',
      '1:1': 'sc',
      '1:2': 'hdc',
      '1:3': 'dc',
      '1:4': 'ch',
      '1:5': 'dec'
    };
    crochetRoundCache.delete(part.id);
    crochetTopologyCache.delete(part.id);
    render3D();
    const root = findPartGroup(part.id);
    let texture = null;
    root.traverse(object => {
      if (object.userData.crochetStitchTexture) {
        texture = {
          style: object.userData.textureStyle,
          counts: object.userData.stitchTypeCounts,
          vertices: object.geometry.getAttribute('position').count
        };
      }
    });
    return texture;
  });

  expect(profiles).not.toBeNull();
  expect(profiles.style).toBe('raised-stitch-relief');
  for (const stitch of ['sl', 'sc', 'hdc', 'dc', 'ch', 'dec']) {
    expect(profiles.counts[stitch]).toBeGreaterThan(0);
  }
  expect(profiles.vertices).toBeGreaterThan(6 * 4);
});


test('3D stitch inspection navigates forward to stitches built on a base stitch', async ({ page }) => {
  await page.locator('.nav[data-page="designer3d"]').click();
  await page.locator('[data-menu-toggle="build"]').click();
  await page.locator('#partname').fill('Forward stitch navigation test');
  await page.locator('#addpart').click();

  const base = await page.evaluate(() => {
    const part = activeModel.parts[selectedPart];
    const root = findPartGroup(part.id);
    let mesh = null;
    root.traverse(object => { if (object.userData.crochetStitchTexture && object.userData.stitchFaceRanges?.length) mesh = object; });
    const ranges = mesh?.userData.stitchFaceRanges || [];
    const firstRound = ranges.find(item => item.round === 1);
    if (!firstRound || !mesh) throw new Error('first-round stitch is missing');
    window.__showStitchSelectionForTest(firstRound, mesh);
    return { round: firstRound.round, position: firstRound.position };
  });

  const card = page.locator('#stitch-selection-card');
  await expect(card).toBeVisible();
  const forward = card.locator('[data-connected-stitch][data-connection-direction="next"]').first();
  await expect(forward).toBeVisible();
  await forward.click();
  await expect(card).toContainText('round ' + (base.round + 1));
  await expect(card).toContainText('stitch ');
  await expect(card.locator('[data-connection-direction="previous"]')).toHaveCount(1);
  await card.getByRole('button', { name: 'Close stitch selection' }).click();
});


test('clicking a 3D crochet stitch pins its inspection details until dismissed', async ({ page }) => {
  await page.locator('.nav[data-page="designer3d"]').click();
  await page.locator('[data-menu-toggle="build"]').click();
  await page.locator('#partname').fill('Pinned stitch inspection test');
  await page.locator('#addpart').click();

  const firstStitch = await page.evaluate(() => {
    const part = activeModel.parts[selectedPart];
    const root = findPartGroup(part.id);
    let stitch = null;
    let stitchMesh = null;
    root.traverse(object => {
      if (object.userData.crochetStitchTexture && object.userData.stitchFaceRanges?.length) {
        stitchMesh = object;
        stitch = object.userData.stitchFaceRanges.find(item => item.round > 1 && item.baseIndices?.length);
      }
    });
    if (!stitch || !stitchMesh) throw new Error('generated stitch with base connections is missing');
    const colors = stitchMesh.geometry.getAttribute('color');
    const originalFirstColor = Array.from(colors.array.slice(0, 3));
    window.__showStitchSelectionForTest(stitch, stitchMesh);
    return { round: stitch.round, position: stitch.position, stitch: stitch.stitch, baseIndices: stitch.baseIndices, highlighted: !!stitchMesh.userData.selectedStitchFaceRange, originalFirstColor };
  });

  const card = page.locator('#stitch-selection-card');
  await expect(card).toBeVisible();
  const stitchLabels = { sl: 'slip stitch', sc: 'single crochet', hdc: 'half double crochet', dc: 'double crochet', ch: 'chain', inc: 'increase', dec: 'decrease' };
  await expect(card).toContainText(stitchLabels[firstStitch.stitch] || firstStitch.stitch);
  await expect(card).toContainText('round ' + firstStitch.round);
  await expect(card).toContainText('stitch ' + firstStitch.position);
  await expect(card).toContainText('Connects to base stitch');
  const roundSummary = await page.locator('#stitch-round-summary').evaluate(element => ({
    round: Number(element.dataset.round),
    stitchCount: Number(element.dataset.stitchCount),
    baseReferenceCount: Number(element.dataset.baseReferenceCount),
    uniqueBaseCount: Number(element.dataset.uniqueBaseCount),
    text: element.textContent
  }));
  const expectedRoundSummary = await page.evaluate(round => {
    const part = activeModel.parts[selectedPart];
    const root = findPartGroup(part.id);
    let ranges = [];
    root.traverse(object => { if (object.userData.crochetStitchTexture) ranges = object.userData.stitchFaceRanges || []; });
    const roundRanges = ranges.filter(item => item.round === round);
    const bases = roundRanges.flatMap(item => (item.baseIndices || []).map(index => (round - 1) + ':' + index));
    return { count: roundRanges.length, references: bases.length, unique: new Set(bases).size };
  }, firstStitch.round);
  expect(roundSummary.round).toBe(firstStitch.round);
  expect(roundSummary.stitchCount).toBe(expectedRoundSummary.count);
  expect(roundSummary.baseReferenceCount).toBe(expectedRoundSummary.references);
  expect(roundSummary.uniqueBaseCount).toBe(expectedRoundSummary.unique);
  expect(roundSummary.text).toContain('round overview');
  await expect(card).toHaveAttribute('data-selected', 'true');
  const highlightState = await page.evaluate(() => {
    const part = activeModel.parts[selectedPart];
    const root = findPartGroup(part.id);
    let mesh = null;
    root.traverse(object => { if (object.userData.crochetStitchTexture && object.userData.selectedStitchFaceRange) mesh = object; });
    return { selected: !!mesh, colorsChanged: !!mesh && mesh.geometry.getAttribute('color').array.some((value, index) => value !== mesh.userData.originalStitchColors[index]), connected: mesh?.userData.connectedStitchFaceRanges || [] };
  });
  expect(firstStitch.highlighted).toBe(true);
  expect(highlightState.selected).toBe(true);
  expect(highlightState.colorsChanged).toBe(true);
  expect(highlightState.connected.length).toBe(firstStitch.baseIndices.length);
  expect(highlightState.connected.every(range => range.round === firstStitch.round - 1)).toBe(true);
  const connectedButton = card.locator('[data-connected-stitch]').first();
  await expect(connectedButton).toBeVisible();
  await connectedButton.click();
  await expect(card).toContainText('round ' + (firstStitch.round - 1));
  await expect(card).toContainText('stitch ' + (firstStitch.baseIndices[0] + 1));
  await card.getByRole('button', { name: 'Close stitch selection' }).click();
  await expect(card).toBeHidden();
  await expect(card).toHaveAttribute('data-selected', 'false');
  const clearedHighlight = await page.evaluate(() => {
    const part = activeModel.parts[selectedPart];
    const root = findPartGroup(part.id);
    let mesh = null;
    root.traverse(object => { if (object.userData.crochetStitchTexture) mesh = object; });
    return !!mesh && !mesh.userData.selectedStitchFaceRange && !mesh.userData.connectedStitchFaceRanges && mesh.geometry.getAttribute('color').array.every((value, index) => value === mesh.userData.originalStitchColors[index]);
  });
  expect(clearedHighlight).toBe(true);
});



test('individual 3D crochet stitches can change yarn color and reset to the chart default', async ({ page }) => {
  await page.locator('.nav[data-page="designer3d"]').click();
  await page.locator('[data-menu-toggle="build"]').click();
  await page.locator('#partname').fill('Individual stitch color test');
  await page.locator('#addpart').click();

  const selected = await page.evaluate(() => {
    const part = activeModel.parts[selectedPart];
    const root = findPartGroup(part.id);
    let mesh = null;
    root.traverse(object => {
      if (object.userData.crochetStitchTexture && object.userData.stitchFaceRanges?.length) mesh = object;
    });
    const stitch = mesh?.userData?.stitchFaceRanges?.find(item => item.round > 1);
    if (!stitch || !mesh) throw new Error('generated stitch for color editing is missing');
    window.__showStitchSelectionForTest(stitch, mesh);
    return { round: stitch.round, position: stitch.position };
  });

  const card = page.locator('#stitch-selection-card');
  await expect(card).toBeVisible();
  const customColor = '#e85d3f';
  await page.locator('#stitch-color-editor').fill(customColor);
  const savedColor = await page.evaluate(({ round, position }) => {
    const part = activeModel.parts[selectedPart];
    return part.stitchColorOverrides?.[round + ':' + (position - 1)] || null;
  }, selected);
  expect(savedColor).toBe(customColor);

  const renderedColor = await page.evaluate(({ round, position }) => {
    const part = activeModel.parts[selectedPart];
    const root = findPartGroup(part.id);
    let range = null;
    let mesh = null;
    root.traverse(object => {
      if (object.userData.crochetStitchTexture) {
        mesh = object;
        range = object.userData.stitchFaceRanges?.find(item => item.round === round && item.position === position) || null;
      }
    });
    if (!mesh || !range) return null;
    const index = mesh.geometry.getIndex();
    const colors = mesh.geometry.getAttribute('color');
    const vertex = index.getX(range.faceStart * 3);
    return colors.getX(vertex) + ',' + colors.getY(vertex) + ',' + colors.getZ(vertex);
  }, selected);
  expect(renderedColor).not.toBeNull();

  await page.locator('#reset-stitch-color').click();
  const resetColor = await page.evaluate(({ round, position }) => {
    const part = activeModel.parts[selectedPart];
    return part.stitchColorOverrides?.[round + ':' + (position - 1)] || null;
  }, selected);
  expect(resetColor).toBeNull();
  await expect(page.locator('#reset-stitch-color')).toBeDisabled();
  await card.getByRole('button', { name: 'Close stitch selection' }).click();
});


test('3D crochet stitch appearance can be applied to every stitch in its round', async ({ page }) => {
  await page.locator('.nav[data-page="designer3d"]').click();
  await page.locator('[data-menu-toggle="build"]').click();
  await page.locator('#partname').fill('Whole round appearance test');
  await page.locator('#addpart').click();

  const selected = await page.evaluate(() => {
    const part = activeModel.parts[selectedPart];
    const root = findPartGroup(part.id);
    let mesh = null;
    root.traverse(object => {
      if (object.userData.crochetStitchTexture && object.userData.stitchFaceRanges?.length) mesh = object;
    });
    const stitch = mesh?.userData?.stitchFaceRanges?.find(item => item.round > 1);
    if (!stitch || !mesh) throw new Error('generated stitch for whole-round editing is missing');
    const count = mesh.userData.stitchFaceRanges.filter(item => item.round === stitch.round).length;
    window.__showStitchSelectionForTest(stitch, mesh);
    return { round: stitch.round, position: stitch.position, count };
  });

  const card = page.locator('#stitch-selection-card');
  await expect(card).toBeVisible();
  await page.locator('#stitch-type-editor').selectOption('dc');
  await page.locator('#stitch-color-editor').fill('#e85d3f');
  await page.locator('#apply-round-stitch-appearance').click();

  const applied = await page.evaluate(({ round, count }) => {
    const part = activeModel.parts[selectedPart];
    const typeKeys = Object.keys(part.stitchOverrides || {}).filter(key => key.startsWith(round + ':'));
    const colorKeys = Object.keys(part.stitchColorOverrides || {}).filter(key => key.startsWith(round + ':'));
    return {
      typeCount: typeKeys.length,
      colorCount: colorKeys.length,
      types: typeKeys.map(key => part.stitchOverrides[key]),
      colors: colorKeys.map(key => part.stitchColorOverrides[key])
    };
  }, selected);
  expect(applied.typeCount).toBe(selected.count);
  expect(applied.colorCount).toBe(selected.count);
  expect(applied.types.every(type => type === 'dc')).toBe(true);
  expect(applied.colors.every(color => color === '#e85d3f')).toBe(true);
  await expect(page.locator('#stitch-appearance-status')).toContainText('appearance applied to');

  await page.locator('#reset-round-stitch-appearance').click();
  const reset = await page.evaluate(({ round }) => {
    const part = activeModel.parts[selectedPart];
    return {
      types: Object.keys(part.stitchOverrides || {}).filter(key => key.startsWith(round + ':')).length,
      colors: Object.keys(part.stitchColorOverrides || {}).filter(key => key.startsWith(round + ':')).length
    };
  }, selected);
  expect(reset).toEqual({ types: 0, colors: 0 });
  await expect(page.locator('#stitch-appearance-status')).toContainText('reset');
  await card.getByRole('button', { name: 'Close stitch selection' }).click();
});

test('3D crochet stitch appearance can be copied to another stitch', async ({ page }) => {
  await page.locator('.nav[data-page="designer3d"]').click();
  await page.locator('[data-menu-toggle="build"]').click();
  await page.locator('#partname').fill('Stitch appearance copy test');
  await page.locator('#addpart').click();

  const pair = await page.evaluate(() => {
    const part = activeModel.parts[selectedPart];
    const root = findPartGroup(part.id);
    let mesh = null;
    root.traverse(object => {
      if (object.userData.crochetStitchTexture && object.userData.stitchFaceRanges?.length) mesh = object;
    });
    const ranges = mesh?.userData?.stitchFaceRanges?.filter(item => item.round > 1) || [];
    if (ranges.length < 2 || !mesh) throw new Error('two generated stitches are required');
    const source = ranges[0], target = ranges[1];
    window.__showStitchSelectionForTest(source, mesh);
    return { source: { round: source.round, position: source.position }, target: { round: target.round, position: target.position } };
  });
  const card = page.locator('#stitch-selection-card');
  await expect(card).toBeVisible();
  await page.locator('#stitch-type-editor').selectOption('dc');
  await page.locator('#stitch-color-editor').fill('#e85d3f');
  await page.locator('#copy-stitch-appearance').click();

  await page.evaluate(({ round, position }) => {
    const part = activeModel.parts[selectedPart];
    const root = findPartGroup(part.id);
    let mesh = null;
    root.traverse(object => { if (object.userData.crochetStitchTexture) mesh = object; });
    const target = mesh.userData.stitchFaceRanges.find(item => item.round === round && item.position === position);
    window.__showStitchSelectionForTest(target, mesh);
  }, pair.target);
  await expect(page.locator('#paste-stitch-appearance')).toBeEnabled();
  await page.locator('#paste-stitch-appearance').click();

  const applied = await page.evaluate(({ round, position }) => {
    const part = activeModel.parts[selectedPart];
    const key = round + ':' + (position - 1);
    return { type: part.stitchOverrides?.[key], color: part.stitchColorOverrides?.[key] };
  }, pair.target);
  expect(applied).toEqual({ type: 'dc', color: '#e85d3f' });
  await expect(card).toContainText('double crochet');
  await card.getByRole('button', { name: 'Close stitch selection' }).click();
});

test('individual 3D crochet stitches can change type and reset to the chart default', async ({ page }) => {
  await page.locator('.nav[data-page="designer3d"]').click();
  await page.locator('[data-menu-toggle="build"]').click();
  await page.locator('#partname').fill('Individual stitch editing test');
  await page.locator('#addpart').click();

  const selected = await page.evaluate(() => {
    const part = activeModel.parts[selectedPart];
    const root = findPartGroup(part.id);
    let mesh = null;
    root.traverse(object => {
      if (object.userData.crochetStitchTexture && object.userData.stitchFaceRanges?.length) mesh = object;
    });
    const stitch = mesh?.userData?.stitchFaceRanges?.find(item => item.round > 1);
    if (!stitch || !mesh) throw new Error('generated stitch for editing is missing');
    window.__showStitchSelectionForTest(stitch, mesh);
    return { round: stitch.round, position: stitch.position, originalType: stitch.stitch };
  });

  const labels = { sl: 'slip stitch', sc: 'single crochet', hdc: 'half double crochet', dc: 'double crochet', ch: 'chain', inc: 'increase', dec: 'decrease' };
  const replacement = selected.originalType === 'dc' ? 'sc' : 'dc';
  const card = page.locator('#stitch-selection-card');
  await expect(card).toBeVisible();
  await page.locator('#stitch-type-editor').selectOption(replacement);
  await expect(card).toContainText(labels[replacement]);
  const savedOverride = await page.evaluate(({ round, position }) => {
    const part = activeModel.parts[selectedPart];
    return part.stitchOverrides?.[round + ':' + (position - 1)] || null;
  }, selected);
  expect(savedOverride).toBe(replacement);

  await page.locator('#reset-stitch-type').click();
  await expect(card).toContainText(labels[selected.originalType]);
  const resetOverride = await page.evaluate(({ round, position }) => {
    const part = activeModel.parts[selectedPart];
    return part.stitchOverrides?.[round + ':' + (position - 1)] || null;
  }, selected);
  expect(resetOverride).toBeNull();
  await card.getByRole('button', { name: 'Close stitch selection' }).click();
});


test('responsive workspace toolbars remain inside the viewport on phone-sized screens', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });

  const navToggle = page.locator('#mobileNavToggle');
  for (const pageId of ['projects', 'yarn', 'designer2d', 'patterns', 'settings']) {
    await navToggle.click();
    await page.locator(`.nav[data-page="${pageId}"]`).click();
    await expect(page.locator(`#${pageId}`)).toBeVisible();
    const dimensions = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      toolbarRight: [...document.querySelectorAll('.page.show .heading .actions')]
        .map(element => Math.round(element.getBoundingClientRect().right))
        .filter(right => right > 0)
        .reduce((right, value) => Math.max(right, value), 0)
    }));
    expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport);
    expect(dimensions.toolbarRight).toBeLessThanOrEqual(dimensions.viewport + 1);
  }

  await navToggle.click();
  await page.locator('.nav[data-page="designer3d"]').click();
  await expect(page.locator('#designer3d')).toBeVisible();
  const threeD = await page.locator('#designer3d .heading .actions').evaluate(element => ({
    right: Math.round(element.getBoundingClientRect().right),
    viewport: window.innerWidth
  }));
  expect(threeD.right).toBeLessThanOrEqual(threeD.viewport + 1);
});


test('project library search filters projects live and offers a clear recovery path', async ({ page }) => {
  await page.locator('.nav[data-page="projects"]').click();
  const search = page.getByRole('searchbox', { name: 'Search projects by name, type, level, or description' });
  await expect(page.locator('#library .project-card')).toHaveCount(4);
  await search.fill('octopus');
  await expect(page.locator('#library .project-card')).toHaveCount(1);
  await expect(page.locator('#library')).toContainText('Ocean octopus');
  await search.fill('not-a-real-project');
  await expect(page.locator('#library .search-empty')).toBeVisible();
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(search).toHaveValue('');
  await expect(page.locator('#library .project-card')).toHaveCount(4);
});

test('project library sorting changes card order without breaking search', async ({ page }) => {
  await page.locator('.nav[data-page="projects"]').click();
  const cards = page.locator('#library .project-card h3');
  await page.locator('#projectSort').selectOption('name-asc');
  await expect(cards).toHaveText(['Classic teddy', 'Forest dragon', 'Moss dinosaur', 'Ocean octopus']);
  await page.locator('#search').fill('creature');
  await expect(page.locator('#projectResultCount')).toHaveText('3 of 4 projects');
  await page.locator('#projectSort').selectOption('name-desc');
  await expect(cards).toHaveText(['Ocean octopus', 'Moss dinosaur', 'Forest dragon']);
});

test('dashboard gives first-time users a clear project creation path', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('crochetStudioProjects', JSON.stringify([])));
  await page.reload();

  const emptyState = page.locator('#recent .empty-state');
  await expect(emptyState).toBeVisible();
  await expect(emptyState.getByRole('heading', { name: 'your workspace is ready' })).toBeVisible();
  await emptyState.getByRole('button', { name: /create your first project/i }).click();
  await expect(page.locator('#modal')).toHaveClass(/open/);
  await expect(page.locator('#projectname')).toBeFocused();
});

test('project library switches between grid and list layouts without losing search or sort', async ({ page }) => {
  await page.locator('.nav[data-page="projects"]').click();
  const library = page.locator('#library');
  const listButton = page.getByRole('button', { name: 'List view' });
  const gridButton = page.getByRole('button', { name: 'Grid view' });
  await listButton.click();
  await expect(library).toHaveClass(/list-view/);
  await expect(listButton).toHaveAttribute('aria-pressed', 'true');
  await expect(gridButton).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#projectSort').selectOption('name-asc');
  await page.locator('#search').fill('creature');
  await expect(library.locator('.project-card')).toHaveCount(3);
  await expect(library).toHaveClass(/list-view/);
  await gridButton.click();
  await expect(library).not.toHaveClass(/list-view/);
  await expect(gridButton).toHaveAttribute('aria-pressed', 'true');
  await expect(library.locator('.project-card')).toHaveCount(3);
});

test('workspace command palette opens with Ctrl+K, filters destinations, and navigates by keyboard', async ({ page }) => {
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', { name: 'Workspace commands' });
  await expect(dialog).toBeVisible();
  const search = page.getByRole('searchbox', { name: 'Search commands' });
  await search.fill('stitch');
  await expect(page.locator('#commandPaletteList .command-palette-item')).toHaveCount(2);
  await expect(page.locator('#commandPaletteList')).toContainText('Stitch library');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.locator('#stitches')).toBeVisible();
  await expect(dialog).toBeHidden();
});

test('workspace command palette supports arrow selection, create project, and Escape dismissal', async ({ page }) => {
  await page.keyboard.press('Control+k');
  const search = page.getByRole('searchbox', { name: 'Search commands' });
  await search.fill('create a new project');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.locator('#modal')).toHaveClass(/open/);
  await expect(page.locator('#projectname')).toBeFocused();
  await page.locator('#cancel').click();

  await page.keyboard.press('Control+k');
  await expect(page.getByRole('dialog', { name: 'Workspace commands' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Workspace commands' })).toBeHidden();
});


test('mobile navigation behaves as an accessible modal drawer with contained keyboard focus', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const toggle = page.locator('#mobileNavToggle');
  const drawer = page.locator('#primaryNavigation');
  const main = page.locator('.main');

  await toggle.click();
  await expect(drawer).toHaveAttribute('role', 'dialog');
  await expect(drawer).toHaveAttribute('aria-modal', 'true');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(main).toHaveJSProperty('inert', true);
  await expect(page.locator('#sidebarToggle')).toBeFocused();

  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('.nav[data-page="settings"]')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#sidebarToggle')).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(drawer).not.toHaveAttribute('role', 'dialog');
  await expect(drawer).not.toHaveAttribute('aria-modal');
  await expect(main).toHaveJSProperty('inert', false);
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();
});

test('mobile navigation backdrop closes the drawer and restores the page controls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#mobileNavToggle').click();
  await expect(page.locator('#mobileNavBackdrop')).toHaveAttribute('aria-hidden', 'false');
  await page.locator('#mobileNavBackdrop').click({ force: true });
  await expect(page.locator('.app')).not.toHaveClass(/mobile-nav-open/);
  await expect(page.locator('#mobileNavBackdrop')).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('.main')).toHaveJSProperty('inert', false);
  await expect(page.locator('#mobileNavToggle')).toBeFocused();
});


test('project dialog exposes modal semantics, traps keyboard focus, and restores its opener', async ({ page }) => {
  const opener = page.locator('#new');
  await opener.click();
  const dialog = page.locator('#modal .modal');
  await expect(dialog).toHaveAttribute('role', 'dialog');
  await expect(dialog).toHaveAttribute('aria-modal', 'true');
  await expect(dialog).toHaveAttribute('aria-labelledby', 'modaltitle');
  await expect(page.locator('#modal')).toHaveAttribute('aria-hidden', 'false');
  await expect(page.locator('#projectname')).toBeFocused();

  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('button', { name: 'Save project' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#projectname')).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(page.locator('#modal')).not.toHaveClass(/open/);
  await expect(page.locator('#modal')).toHaveAttribute('aria-hidden', 'true');
  await expect(opener).toBeFocused();
});

test('project dialog can be dismissed from its backdrop', async ({ page }) => {
  await page.locator('#new').click();
  await page.locator('#modal').click({ position: { x: 8, y: 8 } });
  await expect(page.locator('#modal')).not.toHaveClass(/open/);
  await expect(page.locator('#new')).toBeFocused();
});


test('settings can switch sidebar layout and persist the preference', async ({ page }) => {
  await page.locator('.nav[data-page="settings"]').click();
  const app = page.locator('.app');
  const toggle = page.getByRole('button', { name: 'Use compact sidebar' });
  await expect(toggle).toBeVisible();
  await toggle.click();
  await expect(app).toHaveClass(/sidebar-compact/);
  await expect(page.getByRole('button', { name: 'Use full sidebar' })).toBeVisible();
  await expect(page.locator('#sidebarToggle')).toHaveAttribute('aria-label', 'Expand sidebar');

  await page.reload();
  await page.locator('.nav[data-page="settings"]').click();
  await expect(app).toHaveClass(/sidebar-compact/);
  await expect(page.getByRole('button', { name: 'Use full sidebar' })).toBeVisible();
});

test('reduced motion preference updates the interface and persists after reload', async ({ page }) => {
  await page.locator('.nav[data-page="settings"]').click();
  const preference = page.getByRole('checkbox', { name: 'Reduce motion' });
  await expect(preference).not.toBeChecked();
  await preference.check();
  await expect(page.locator('html')).toHaveClass(/reduce-motion/);
  await expect(page.locator('#appearanceStatus')).toContainText('reduced motion is on');

  await page.reload();
  await page.locator('.nav[data-page="settings"]').click();
  await expect(page.getByRole('checkbox', { name: 'Reduce motion' })).toBeChecked();
  await expect(page.locator('html')).toHaveClass(/reduce-motion/);
});


test('workspace back and forward controls follow page navigation', async ({ page }) => {
  const back = page.getByRole('button', { name: 'Go back' });
  const forward = page.getByRole('button', { name: 'Go forward' });
  await expect(back).toBeDisabled();
  await expect(forward).toBeDisabled();

  await page.locator('.nav[data-page="projects"]').click();
  await expect(page.locator('#projects')).toHaveClass(/show/);
  await page.locator('.nav[data-page="yarn"]').click();
  await expect(page.locator('#yarn')).toHaveClass(/show/);
  await expect(back).toBeEnabled();

  await back.click();
  await expect(page.locator('#projects')).toHaveClass(/show/);
  await expect(forward).toBeEnabled();

  await forward.click();
  await expect(page.locator('#yarn')).toHaveClass(/show/);
  await expect(forward).toBeDisabled();
});

test('workspace history discards forward pages after choosing a new destination', async ({ page }) => {
  await page.locator('.nav[data-page="projects"]').click();
  await page.locator('.nav[data-page="yarn"]').click();
  await page.getByRole('button', { name: 'Go back' }).click();
  await expect(page.locator('#projects')).toHaveClass(/show/);

  await page.locator('.nav[data-page="stitches"]').click();
  await expect(page.locator('#stitches')).toHaveClass(/show/);
  await expect(page.getByRole('button', { name: 'Go forward' })).toBeDisabled();
});


test('keyboard users can skip repeated navigation and land on workspace content', async ({ page }) => {
  const skipLink = page.getByRole('link', { name: 'Skip to workspace content' });
  await expect(skipLink).toBeAttached();
  await page.keyboard.press('Tab');
  await expect(skipLink).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#mainContent')).toBeFocused();
  await expect(page.getByRole('main', { name: 'Crochet Studio workspace' })).toBeVisible();
});

test('interactive controls expose a clear keyboard focus indicator', async ({ page }) => {
  await page.keyboard.press('Tab');
  const focusStyle = await page.evaluate(() => {
    const style = getComputedStyle(document.activeElement);
    return { outlineStyle: style.outlineStyle, outlineWidth: style.outlineWidth, outlineColor: style.outlineColor };
  });
  expect(focusStyle.outlineStyle).toBe('solid');
  expect(focusStyle.outlineWidth).toBe('2px');
  expect(focusStyle.outlineColor).not.toBe('rgba(0, 0, 0, 0)');
});


test('creating and updating a project announces the saved result', async ({ page }) => {
  await page.locator('#new').click();
  await page.locator('#projectname').fill('Toast test dragon');
  await page.getByRole('button', { name: 'Save project' }).click();
  const region = page.getByRole('region', { name: 'Workspace notifications' });
  await expect(region.getByRole('status')).toContainText('Project created');
  await expect(region).toContainText('Toast test dragon is saved in your project library.');

  await page.locator('#editproject').click();
  await page.locator('#projectname').fill('Updated toast dragon');
  await page.getByRole('button', { name: 'Save project' }).click();
  await expect(region.getByRole('status').filter({ hasText: 'Project updated' })).toContainText('Project updated');
  await expect(region).toContainText('Updated toast dragon is saved in your project library.');
});

test('workspace notifications can be dismissed and automatically clear', async ({ page }) => {
  await page.locator('#new').click();
  await page.locator('#projectname').fill('Dismissible project');
  await page.getByRole('button', { name: 'Save project' }).click();
  const toast = page.getByRole('status').filter({ hasText: 'Project created' });
  await expect(toast).toBeVisible();
  await toast.getByRole('button', { name: 'Dismiss notification' }).click();
  await expect(toast).toHaveCount(0);
});


test('keyboard shortcuts help explains available shortcuts and restores focus', async ({ page }) => {
  const opener = page.getByRole('button', { name: 'Keyboard shortcuts' });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Open command palette');
  await expect(dialog).toContainText('Ctrl');
  await expect(dialog).toContainText('Close an open overlay');
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(opener).toBeFocused();
});

test('question mark opens keyboard shortcuts help when not typing', async ({ page }) => {
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
  await page.getByRole('button', { name: 'Close keyboard shortcuts' }).click();
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).not.toBeVisible();
});


test('workspace help and command palette never stack and hand off focus cleanly', async ({ page }) => {
  await page.keyboard.press('Control+k');
  const palette = page.getByRole('dialog', { name: 'Workspace commands' });
  const help = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await expect(palette).toBeVisible();

  await page.evaluate(() => openShortcutsHelp());
  await expect(palette).toBeHidden();
  await expect(help).toBeVisible();
  await expect(page.getByRole('button', { name: 'Close keyboard shortcuts' })).toBeFocused();

  await page.evaluate(() => openCommandPalette());
  await expect(help).toBeHidden();
  await expect(palette).toBeVisible();
  await expect(page.getByRole('searchbox', { name: 'Search commands' })).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(palette).toBeHidden();
  await expect(help).toBeHidden();
});


test('project detail shows an accessible progress overview and live component status breakdown', async ({ page }) => {
  await page.locator('#new').click();
  await page.locator('#projectname').fill('Detail progress overview test');
  await page.getByRole('button', { name: 'Save project' }).click();

  const progress = page.getByRole('progressbar', { name: 'Project component completion' });
  await expect(progress).toHaveAttribute('aria-valuenow', '0');
  await expect(page.locator('#detailProgressSummary')).toHaveText('Add components to track your progress.');

  await page.locator('#addcomponent').click();
  await page.locator('#componentname').fill('Finished body');
  await page.locator('#componentstatus').selectOption('completed');
  await page.getByRole('button', { name: 'Save component' }).click();

  await page.locator('#addcomponent').click();
  await page.locator('#componentname').fill('Active wing');
  await page.locator('#componentstatus').selectOption('in-progress');
  await page.getByRole('button', { name: 'Save component' }).click();

  await page.locator('#addcomponent').click();
  await page.locator('#componentname').fill('Planned tail');
  await page.locator('#componentstatus').selectOption('planned');
  await page.getByRole('button', { name: 'Save component' }).click();

  await expect(progress).toHaveAttribute('aria-valuenow', '33');
  await expect(page.locator('#detailProgressPercent')).toHaveText('33%');
  await expect(page.locator('#detailProgressSummary')).toHaveText('1 of 3 components complete');
  await expect(page.locator('#completedComponentCount')).toHaveText('1');
  await expect(page.locator('#startedComponentCount')).toHaveText('1');
  await expect(page.locator('#plannedComponentCount')).toHaveText('1');
  await expect(page.locator('#detailProgressFill')).toHaveCSS('width', /./);

  await page.locator('.nav[data-page="projects"]').click();
  await page.locator('#library .project-card').filter({ hasText: 'Detail progress overview test' }).click();
  await expect(progress).toHaveAttribute('aria-valuenow', '33');
});


test('project components can be searched, filtered by status, and sorted without changing saved data', async ({ page }) => {
  await page.locator('#new').click();
  await page.locator('#projectname').fill('Component organization test');
  await page.getByRole('button', { name: 'Save project' }).click();

  const addComponent = async (name, status, notes) => {
    await page.locator('#addcomponent').click();
    await page.locator('#componentname').fill(name);
    await page.locator('#componentnotes').fill(notes);
    await page.locator('#componentstatus').selectOption(status);
    await page.getByRole('button', { name: 'Save component' }).click();
  };
  await addComponent('Tail', 'planned', 'striped end piece');
  await addComponent('Body', 'completed', 'main shape');
  await addComponent('Wing', 'in-progress', 'left side');

  await expect(page.locator('#componentResultCount')).toHaveText('3 of 3 components');
  await page.locator('#componentStatusFilter').selectOption('completed');
  await expect(page.locator('#components .component')).toHaveCount(1);
  await expect(page.locator('#components')).toContainText('Body');
  await expect(page.locator('#componentResultCount')).toHaveText('1 of 3 components');

  await page.locator('#componentStatusFilter').selectOption('all');
  await page.locator('#componentSearch').fill('striped');
  await expect(page.locator('#components .component')).toHaveCount(1);
  await expect(page.locator('#components')).toContainText('Tail');

  await page.locator('#componentSearch').fill('');
  await page.locator('#componentSort').selectOption('name-desc');
  await expect(page.locator('#components .component').first()).toContainText('Wing');
  await expect(page.locator('#components .component').last()).toContainText('Body');

  await page.locator('#componentStatusFilter').selectOption('in-progress');
  await expect(page.locator('#components .component')).toHaveCount(1);
  await page.locator('#componentStatusFilter').selectOption('completed');
  await page.locator('[data-editcomponent]').click();
  await expect(page.locator('#componentname')).toHaveValue('Body');
});

test('component cards show clear status, stitch-plan details, and direct workspace tools', async ({ page }) => {
  await page.locator('#new').click();
  await page.locator('#projectname').fill('Component card workspace test');
  await page.getByRole('button', { name: 'Save project' }).click();

  await page.locator('#addcomponent').click();
  await page.locator('#componentname').fill('Dragon wing');
  await page.locator('#componenttype').selectOption('Appendage');
  await page.locator('#componentnotes').fill('two matching pieces');
  await page.locator('#componentstatus').selectOption('in-progress');
  await page.getByRole('button', { name: 'Save component' }).click();

  const card = page.locator('#components .component-card');
  await expect(card).toHaveCount(1);
  await expect(card.getByLabel('Status: in progress')).toBeVisible();
  await expect(card).toContainText('0 stitch plan rows');
  await expect(card).toContainText('two matching pieces');
  await expect(card.getByRole('button', { name: 'Stitch plan' })).toBeVisible();
  await expect(card.getByRole('button', { name: '2D chart' })).toBeVisible();
  await expect(card.getByRole('button', { name: 'Edit' })).toBeVisible();
  await expect(card.getByRole('button', { name: 'Delete Dragon wing' })).toBeVisible();

  await card.getByRole('button', { name: 'Edit' }).click();
  await expect(page.locator('#componentname')).toHaveValue('Dragon wing');
});


test('component cards summarize assigned yarn, yardage, and planned stitch totals', async ({ page }) => {
  await page.locator('#new').click();
  await page.locator('#projectname').fill('Component material overview test');
  await page.getByRole('button', { name: 'Save project' }).click();

  await page.locator('#addcomponent').click();
  await page.locator('#componentname').fill('Dragon body');
  await page.locator('#componentyarn').selectOption('moss');
  await page.locator('#componentyardage').fill('85');
  await page.getByRole('button', { name: 'Save component' }).click();

  const card = page.locator('#components .component-card');
  await expect(card).toContainText('Moss green');
  await expect(card).toContainText('85 yd estimated');
  await expect(card).toContainText('0 stitch plan rows');
  await card.getByRole('button', { name: 'Stitch plan' }).click();
  await page.locator('#addplanrow').click();
  await page.getByLabel('Round or row').fill('Round 1');
  await page.locator('[data-plan-text="0"]').fill('6 single crochet');
  await page.getByLabel('Target stitch count').fill('6');
  await page.locator('#saveplan').click();

  await expect(card).toContainText('1 stitch plan row');
  await expect(card).toContainText('6 planned stitches');
  await expect(card).toContainText('Moss green');
  await expect(card).toContainText('85 yd estimated');
});


test('project overview aggregates stitch plans and yarn estimates across components', async ({ page }) => {
  await page.locator('#new').click();
  await page.locator('#projectname').fill('Project workload summary test');
  await page.getByRole('button', { name: 'Save project' }).click();

  const addComponent = async (name, yards) => {
    await page.locator('#addcomponent').click();
    await page.locator('#componentname').fill(name);
    await page.locator('#componentyardage').fill(String(yards));
    await page.getByRole('button', { name: 'Save component' }).click();
  };

  await addComponent('Body', 85);
  await addComponent('Tail', 20);

  await expect(page.locator('#projectPlannedStitches')).toHaveText('0');
  await expect(page.locator('#projectPlanRows')).toHaveText('0');
  await expect(page.locator('#projectEstimatedYards')).toHaveText('105 yd');
  await expect(page.locator('#projectWorkloadNote')).toContainText('0 stitch-plan rows across 2 components');

  await page.getByLabel('Tools for Body').getByRole('button', { name: 'Stitch plan' }).click();
  await page.locator('#addplanrow').click();
  await page.getByLabel('Round or row').fill('Round 1');
  await page.locator('[data-plan-text="0"]').fill('6 single crochet');
  await page.getByLabel('Target stitch count').fill('6');
  await page.locator('#saveplan').click();

  await expect(page.locator('#projectPlannedStitches')).toHaveText('6');
  await expect(page.locator('#projectPlanRows')).toHaveText('1');
  await expect(page.locator('#projectEstimatedYards')).toHaveText('105 yd');
  await expect(page.locator('#projectWorkloadNote')).toContainText('1 stitch-plan row across 2 components');
});


test('dashboard workspace summary reflects project and component progress', async ({ page }) => {
  const initialProjects = Number(await page.locator('#dashboardProjectCount').textContent());
  const initialComponents = Number(await page.locator('#dashboardComponentCount').textContent());
  const initialCompleted = Number(await page.locator('#dashboardCompletedCount').textContent());
  const initialActive = Number(await page.locator('#dashboardActiveCount').textContent());

  await page.locator('#new').click();
  await page.locator('#projectname').fill('Dashboard summary test');
  await page.getByRole('button', { name: 'Save project' }).click();

  await expect(page.locator('#dashboardProjectCount')).toHaveText(String(initialProjects + 1));
  await page.locator('#addcomponent').click();
  await page.locator('#componentname').fill('Finished test piece');
  await page.locator('#componentstatus').selectOption('completed');
  await page.getByRole('button', { name: 'Save component' }).click();

  await expect(page.locator('#dashboardComponentCount')).toHaveText(String(initialComponents + 1));
  await expect(page.locator('#dashboardCompletedCount')).toHaveText(String(initialCompleted + 1));
  await expect(page.locator('#dashboardActiveCount')).toHaveText(String(initialActive));
});
test('workspace header keeps navigation and primary actions usable on narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const header = page.locator('.top');
  await expect(header).toBeVisible();
  await expect(page.locator('#mobileNavToggle')).toBeVisible();
  await expect(page.locator('#search')).toBeVisible();
  await expect(page.locator('#new')).toBeVisible();

  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
    header: document.querySelector('.top').getBoundingClientRect().width,
    actions: document.querySelector('.top .actions').getBoundingClientRect().width
  }));
  expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport);
  expect(dimensions.actions).toBeLessThanOrEqual(dimensions.header + 1);

  await page.locator('#mobileNavToggle').click();
  await expect(page.locator('.app')).toHaveClass(/mobile-nav-open/);
  await expect(page.locator('#mobileNavToggle')).toHaveAttribute('aria-expanded', 'true');
  await page.locator('#primaryNavigation [data-page="yarn"]').click();
  await expect(page.locator('#yarn')).toBeVisible();
  await expect(page.locator('.app')).not.toHaveClass(/mobile-nav-open/);
});


test('workspace pages share consistent surface and control design tokens', async ({ page }) => {
  const designTokens = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    return {
      cardRadius: root.getPropertyValue('--radius-card').trim(),
      controlHeight: root.getPropertyValue('--control-height').trim(),
      raisedSurface: root.getPropertyValue('--surface-raised').trim()
    };
  });

  expect(designTokens).toEqual({
    cardRadius: '12px',
    controlHeight: '36px',
    raisedSurface: '#252d27'
  });

  const destinations = ['dashboard', 'projects', 'yarn', 'designer2d', 'stitches', 'patterns', 'settings'];
  for (const destination of destinations) {
    await page.locator(`.nav[data-page="${destination}"]`).click();
    const visiblePanel = page.locator(`#${destination} .panel:visible`).first();
    if (await visiblePanel.count()) {
      await expect(visiblePanel).toHaveCSS('border-top-left-radius', '12px');
      await expect(visiblePanel).toHaveCSS('background-color', 'rgb(32, 38, 34)');
    }
  }
});

test('workspace form controls retain a clear keyboard focus indicator', async ({ page }) => {
  await page.locator('.nav[data-page="yarn"]').click();
  const control = page.locator('#yarn input:visible').first();
  await expect(control).toBeVisible();
  await control.focus();
  await expect(control).toHaveCSS('outline-style', 'solid');
  await expect(control).toHaveCSS('outline-width', '2px');
});


test('project detail and component actions remain usable on phone-sized screens', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#new').click();
  await page.locator('#projectname').fill('Phone layout test');
  await page.getByRole('button', { name: 'Save project' }).click();
  await page.locator('#mobileNavToggle').click();
  await page.locator('#primaryNavigation [data-page="projects"]').click();
  await page.locator('#library .project-card').filter({ hasText: 'Phone layout test' }).click();
  await page.locator('#addcomponent').click();
  await page.locator('#componentname').fill('Body');
  await page.getByRole('button', { name: 'Save component' }).click();

  const layout = await page.evaluate(() => {
    const detail = document.querySelector('#projectdetail .detailgrid');
    const toolbar = document.querySelector('#projectdetail .component-toolbar');
    const actions = document.querySelector('#projectdetail .component-actions');
    return {
      viewport: document.documentElement.clientWidth,
      document: document.documentElement.scrollWidth,
      detailColumns: getComputedStyle(detail).gridTemplateColumns,
      toolbarColumns: getComputedStyle(toolbar).gridTemplateColumns,
      actionButtons: [...actions.querySelectorAll('button')].map(button => ({
        height: button.getBoundingClientRect().height,
        width: button.getBoundingClientRect().width
      }))
    };
  });

  expect(layout.document).toBeLessThanOrEqual(layout.viewport);
  expect(layout.detailColumns.trim().split(/\\s+/)).toHaveLength(1);
  expect(layout.toolbarColumns.trim().split(/\\s+/)).toHaveLength(1);
  expect(layout.actionButtons.length).toBeGreaterThan(0);
  for (const button of layout.actionButtons) {
    expect(button.height).toBeGreaterThanOrEqual(40);
    expect(button.width).toBeGreaterThan(0);
  }
});


test('3D control dock stays usable and its menus fit on narrow phones', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#mobileNavToggle').click();
  await page.locator('#primaryNavigation [data-page="designer3d"]').click();
  const dock = page.locator('#designer3d #controlDock');
  await expect(dock).toBeVisible();

  const dockMeasurements = await dock.locator('.dock-btn').evaluateAll(buttons => ({
    viewport: window.innerWidth,
    controls: buttons.map(button => {
      const rect = button.getBoundingClientRect();
      return { height: rect.height, right: rect.right, left: rect.left };
    })
  }));
  expect(dockMeasurements.controls.length).toBeGreaterThan(8);
  for (const control of dockMeasurements.controls) {
    expect(control.height).toBeGreaterThanOrEqual(42);
    expect(control.left).toBeGreaterThanOrEqual(0);
    expect(control.right).toBeLessThanOrEqual(dockMeasurements.viewport + 1);
  }

  await page.locator('[data-menu-toggle="build"]').click();
  const menu = page.locator('#designer3d .dock-menu[data-menu="build"]');
  await expect(menu).toBeVisible();
  const menuBounds = await menu.evaluate(element => {
    const rect = element.getBoundingClientRect();
    return { left: rect.left, right: rect.right, width: rect.width, viewport: window.innerWidth };
  });
  expect(menuBounds.left).toBeGreaterThanOrEqual(0);
  expect(menuBounds.right).toBeLessThanOrEqual(menuBounds.viewport + 1);
  expect(menuBounds.width).toBeLessThanOrEqual(menuBounds.viewport);
});


test('design-tool headings and action controls fit compact phone screens', async ({ page }) => {
  const destinations = ['yarn', 'designer2d', 'designer3d', 'stitches', 'patterns'];
  for (const width of [320, 390, 760]) {
    await page.setViewportSize({ width, height: 820 });
    for (const destination of destinations) {
      await page.locator('#mobileNavToggle').click();
      await page.locator('#primaryNavigation [data-page="' + destination + '"]').click();
      const measurements = await page.locator('#' + destination + ' > .heading').evaluate(heading => {
        const rect = heading.getBoundingClientRect();
        const actions = heading.querySelector('.actions');
        const actionRect = actions?.getBoundingClientRect();
        return {
          viewport: window.innerWidth,
          pageWidth: document.documentElement.scrollWidth,
          headingLeft: rect.left,
          headingRight: rect.right,
          actionsRight: actionRect?.right ?? rect.right,
          actionsLeft: actionRect?.left ?? rect.left
        };
      });
      expect(measurements.pageWidth).toBeLessThanOrEqual(width + 1);
      expect(measurements.headingLeft).toBeGreaterThanOrEqual(0);
      expect(measurements.headingRight).toBeLessThanOrEqual(width + 1);
      expect(measurements.actionsLeft).toBeGreaterThanOrEqual(0);
      expect(measurements.actionsRight).toBeLessThanOrEqual(width + 1);
    }
  }
});


test('crochet pattern engine calculates common stitch notation and flags base-count mismatches', async ({ page }) => {
  await page.goto('/');
  const results = await page.evaluate(() => {
    const engine = window.CrochetPatternEngine;
    return {
      plain: engine.analyzeRow('6 sc', 6),
      repeat: engine.analyzeRow('(sc, inc) x 3', 6),
      decreases: engine.analyzeRow('2 sc, dec, 2 sc', 6),
      mismatch: engine.analyzeRow('4 sc', 6),
      unsupported: engine.analyzeRow('make it look nice', 6),
      increase: engine.analyzeRow('increase around', 6),
      magicRing: engine.analyzeRow('6 sc in magic ring', 6)
    };
  });
  expect(results.plain).toMatchObject({ supported: true, complete: true, consumed: 6, output: 6 });
  expect(results.repeat).toMatchObject({ supported: true, complete: true, consumed: 6, output: 9 });
  expect(results.decreases).toMatchObject({ supported: true, complete: true, consumed: 6, output: 5 });
  expect(results.mismatch).toMatchObject({ supported: true, complete: false, consumed: 4, output: 4 });
  expect(results.unsupported.supported).toBe(false);
  expect(results.increase).toMatchObject({ supported: true, complete: true, consumed: 6, output: 12 });
  expect(results.magicRing).toMatchObject({ supported: true, complete: true, consumed: 6, output: 6 });
});

test('component stitch plan previews row counts and persists its starting count', async ({ page }) => {
  await page.goto('/');
  await page.locator('#new').click();
  await page.locator('#projectname').fill('Pattern engine test');
  await page.locator('#projectform button.primary').click();
  await page.locator('#addcomponent').click();
  await page.locator('#componentname').fill('Test body');
  await page.locator('#componentform button.primary').click();
  await page.locator('[data-plancomponent]').first().click();
  await page.locator('#planstartcount').fill('6');
  await page.locator('#addplanrow').click();
  await page.locator('[data-plan-text="0"]').fill('(sc, inc) x 3');
  await page.locator('[data-plan-count="0"]').fill('9');
  await expect(page.locator('#plananalysis')).toContainText('9 stitches out');
  await expect(page.locator('#plananalysis')).toContainText('target matches');
  await page.locator('#saveplan').click();
  await page.reload();
  await page.locator('#mobileNavToggle').click();
  await page.locator('#primaryNavigation [data-page="projects"]').click();
  const savedProject = page.locator('#library [data-open]').filter({ hasText: 'Pattern engine test' }).first();
  await expect(savedProject).toBeVisible();
  await savedProject.click();
  await page.locator('[data-plancomponent]').first().click();
  await expect(page.locator('#planstartcount')).toHaveValue('6');
  await expect(page.locator('[data-plan-text="0"]')).toHaveValue('(sc, inc) x 3');
  await expect(page.locator('[data-plan-count="0"]')).toHaveValue('9');
});
