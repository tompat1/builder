import { expect, test, type Page } from '@playwright/test';

const user = {
  id: 'usr_test',
  login: 'builder',
  name: 'Builder Test',
  email: '',
  role: 'member',
  hasPassword: true,
  avatarUrl: ''
};

const activeHouseId = 'hus_1234567890abcdef1234567890abcdef';
const otherHouseId = 'hus_abcdef1234567890abcdef1234567890';
const houses = [
  {
    id: activeHouseId,
    name: 'Current house',
    createdAt: '2026-10-10T10:00:00.000Z',
    createdBy: 'Builder Test'
  },
  {
    id: otherHouseId,
    name: 'House without a thumbnail',
    createdAt: '2026-10-09T10:00:00.000Z',
    createdBy: 'Builder Test'
  }
];

async function mockSavedHouses(page: Page, trelloConnected = false) {
  await page.addInitScript((houseId) => {
    sessionStorage.setItem('builder.session', 'test-token');
    localStorage.setItem('builder.house.active', houseId);
  }, activeHouseId);
  await page.route('**/api/auth/me', async (route) => {
    await route.fulfill({ json: { user } });
  });
  await page.route('**/api/houses', async (route) => {
    await route.fulfill({ json: { houses } });
  });
  await page.route('**/api/trello/status*', async (route) => {
    await route.fulfill({ json: { configured: trelloConnected, connected: trelloConnected } });
  });
}

async function closeMoodBoardIfOpen(page: Page) {
  const closeButton = page.locator('#btn-mood-close');
  if (await closeButton.isVisible()) await closeButton.click();
}

test('the saved houses panel stays open inside and closes outside', async ({ page, isMobile }) => {
  await mockSavedHouses(page);
  await page.goto('/build');
  await closeMoodBoardIfOpen(page);

  const trigger = page.locator(isMobile ? '#btn-save-project-mobile' : '#btn-save-project');
  await expect(trigger).toBeVisible();
  await trigger.click();

  const panel = page.locator('#house-save-panel');
  await expect(panel).toBeVisible();
  await panel.locator('#house-save-name').fill('Still open');
  await expect(panel).toBeVisible();
  await expect(panel.getByTestId('house-thumb-placeholder')).toBeVisible();

  await page.mouse.click(1, 1);
  await expect(panel).toBeHidden();
});

test('saved-house secondary actions have visible separation', async ({ page, isMobile }) => {
  await mockSavedHouses(page, true);
  await page.goto('/build');
  await closeMoodBoardIfOpen(page);
  await page.locator(isMobile ? '#btn-save-project-mobile' : '#btn-save-project').click();

  const onboarding = page.locator('#btn-onboarding');
  const disconnect = page.locator('#btn-trello-disconnect');
  await expect(disconnect).toBeVisible();
  const horizontalGap = await page.evaluate(() => {
    const first = document.querySelector('#btn-onboarding')?.getBoundingClientRect();
    const second = document.querySelector('#btn-trello-disconnect')?.getBoundingClientRect();
    if (!first || !second) return -1;
    return second.left - first.right;
  });
  expect(horizontalGap).toBeGreaterThanOrEqual(8);
  await expect(onboarding).toBeVisible();
});

test('manual save is visibly disabled while the request is pending', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The manual-save panel action is covered at the desktop breakpoint.');
  await mockSavedHouses(page);

  let releaseSave!: () => void;
  const savePending = new Promise<void>((resolve) => {
    releaseSave = resolve;
  });
  await page.route(`**/api/houses/${activeHouseId}`, async (route) => {
    if (route.request().method() !== 'PUT') {
      await route.continue();
      return;
    }
    await savePending;
    await route.fulfill({ json: { ok: true } });
  });

  await page.goto('/build');
  await closeMoodBoardIfOpen(page);
  await page.locator('#btn-save-project').click();
  const saveButton = page.locator('#house-save-manual-btn');
  const requestStarted = page.waitForRequest((request) =>
    request.method() === 'PUT' && request.url().includes(activeHouseId)
  );
  await saveButton.click();
  await requestStarted;

  await expect(saveButton).toBeDisabled();
  await expect(saveButton).toHaveClass(/bg-slate-400/);
  await expect(saveButton).toHaveAttribute('aria-busy', 'true');

  releaseSave();
  await expect(saveButton).toBeEnabled();
});
