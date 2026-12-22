import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const PORT = 5179;
const URL = `http://localhost:${PORT}`;
const OUT_DIR = path.resolve('docs/sop/assets');

async function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for Vite dev server at ${url}`);
}

function killProcessTree(proc) {
  if (!proc || !proc.pid) return;
  try {
    if (process.platform === 'win32') {
      execSync(`taskkill /pid ${proc.pid} /T /F`, { stdio: 'ignore' });
    } else {
      proc.kill('SIGTERM');
    }
  } catch {
    // ignore already exited
  }
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });

  const viteProc = spawn('npm', ['run', 'dev:web', '--', '--port', String(PORT)], {
    shell: true,
    stdio: 'ignore',
  });

  let browser;
  try {
    await waitForServer(URL);

    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();

    await page.goto(URL, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);

    // 1. Open Sample Project -> 01-main-workspace.png
    await page.getByText('Open Sample Project').click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT_DIR, '01-main-workspace.png') });

    // 2. Open Stage 1 Create Project Modal -> 02-new-project-modal.png
    await page.getByRole('button', { name: 'Project Data' }).click();
    await page.waitForTimeout(200);
    await page.getByRole('button', { name: 'New Project' }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT_DIR, '02-new-project-modal.png') });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    // Close via Cancel button if still open
    const cancelBtn = page.getByRole('button', { name: 'Cancel' });
    if (await cancelBtn.isVisible().catch(() => false)) {
      await cancelBtn.click();
      await page.waitForTimeout(250);
    }
    await page.getByRole('button', { name: 'Home' }).click();
    await page.waitForTimeout(200);

    // 3. Page Navigator left panel -> 03-page-navigator.png
    const leftAside = page.locator('aside').first();
    await leftAside.screenshot({ path: path.join(OUT_DIR, '03-page-navigator.png') });

    // 4. Schematic DOL starter canvas -> 04-schematic-dol-starter.png
    await page.keyboard.press('f');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, '04-schematic-dol-starter.png') });

    // 5. Symbol Library Dock -> 05-symbol-library-dock.png
    const rightAside = page.locator('aside').last();
    await rightAside.getByRole('button', { name: /Symbols/i }).click();
    await page.waitForTimeout(250);
    await rightAside.screenshot({ path: path.join(OUT_DIR, '05-symbol-library-dock.png') });

    // 6. Orthogonal wire routing -> 06-orthogonal-wire-routing.png
    await page.keyboard.press('w');
    await page.mouse.move(620, 420);
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, '06-orthogonal-wire-routing.png') });
    await page.keyboard.press('v');
    await page.waitForTimeout(200);

    // 7. Properties inspector (select -K1 via Devices tab) -> 07-properties-inspector.png
    await leftAside.getByRole('button', { name: /Devices/i }).click();
    await page.waitForTimeout(200);
    await leftAside.getByText('3-Pole Power Contactor Contacts').first().click();
    await page.waitForTimeout(200);
    await rightAside.getByRole('button', { name: /Props/i }).click();
    await page.waitForTimeout(250);
    await rightAside.screenshot({ path: path.join(OUT_DIR, '07-properties-inspector.png') });
    await leftAside.getByRole('button', { name: /Pages/i }).click();
    await page.waitForTimeout(200);

    // 8. Parts & Macros (Siemens S7-1200) -> 08-parts-macros-siemens.png
    await rightAside.getByRole('button', { name: /Parts/i }).click();
    await page.waitForTimeout(250);
    await rightAside.screenshot({ path: path.join(OUT_DIR, '08-parts-macros-siemens.png') });

    // 9. ERC Diagnostics & BOM drawer -> 09-erc-diagnostics-bom.png
    await page.getByRole('button', { name: /ERC/i }).first().click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, '09-erc-diagnostics-bom.png') });

    // 10. Panel Builder Overview -> 10-panel-builder-overview.png
    await page.getByRole('button', { name: 'Panel 2D' }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT_DIR, '10-panel-builder-overview.png') });

    // 11. Panel BOM Sync right panel -> 11-panel-bom-sync.png
    const panelBomAside = page.locator('aside').filter({ hasText: 'Live Panel BOM' });
    await panelBomAside.screenshot({ path: path.join(OUT_DIR, '11-panel-bom-sync.png') });

    // 12. Panel Legend & Cut List (Auto-Pack + Renumber) -> 12-panel-legend-cutlist.png
    await page.getByRole('button', { name: 'Auto-Pack Rail' }).click();
    await page.waitForTimeout(250);
    await page.getByRole('button', { name: 'Renumber' }).click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, '12-panel-legend-cutlist.png') });

    // 13. Command Palette -> 13-command-palette.png
    await page.keyboard.press('F3');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, '13-command-palette.png') });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);

    // 14. Export Menu -> 14-export-menu.png
    await page.getByRole('button', { name: 'Export' }).first().click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, '14-export-menu.png') });

    const files = await fs.readdir(OUT_DIR);
    console.log(`Captured ${files.length} screenshots in ${OUT_DIR}`);
  } finally {
    if (browser) await browser.close();
    killProcessTree(viteProc);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
