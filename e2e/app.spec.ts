import { expect, test } from '@playwright/test';

test.use({ geolocation: { latitude: -53.1638, longitude: -70.9171 }, permissions: ['geolocation'] });

test.beforeEach(async ({ page }) => {
  await page.route('https://nominatim.openstreetmap.org/**', (ruta) =>
    ruta.fulfill({ json: { address: { road: 'Avenida Colón', house_number: '820', city: 'Punta Arenas' } } }),
  );
  await page.route('https://api.open-meteo.com/**', (ruta) =>
    ruta.fulfill({ json: { current: { temperature_2m: 6.4, weather_code: 3 } } }),
  );
});

test('muestra el estado vacío con acceso a crear el primer reporte', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Aún no hay reportes')).toBeVisible();
  await page.locator('ion-button', { hasText: 'Crear primer reporte' }).click();
  await expect(page).toHaveURL(/\/tabs\/nuevo$/);
});

test('valida el formulario y registra un reporte con GPS y dirección', async ({ page }) => {
  await page.goto('/tabs/nuevo');
  const formulario = page.locator('app-formulario');
  await expect(formulario.getByText('Avenida Colón 820, Punta Arenas')).toBeVisible();
  await page.locator('ion-footer ion-button').click();
  await expect(formulario.getByText('Escribe un título para la incidencia')).toBeVisible();
  await page.locator('ion-input[formcontrolname="titulo"] input').fill('Bache frente a la plaza');
  await page
    .locator('ion-textarea[formcontrolname="descripcion"] textarea')
    .fill('Bache profundo en la pista derecha.');
  await page.locator('ion-select[formcontrolname="categoria"]').click();
  await page.locator('ion-action-sheet button', { hasText: 'Bache en calzada' }).click();
  await page.locator('ion-footer ion-button').click();
  await expect(page).toHaveURL(/\/tabs\/reportes$/);
  const tarjeta = page.locator('ion-card.tarjeta', { hasText: 'Bache frente a la plaza' });
  await expect(tarjeta).toContainText('Pendiente');
  await expect(tarjeta).toContainText('Avenida Colón 820');
  await tarjeta.click();
  await expect(page).toHaveURL(/\/reporte\/local-/);
  await expect(page.locator('app-detalle h1')).toHaveText('Bache frente a la plaza');
});

test('avisa cuando no hay conexión', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.getByText('Aún no hay reportes')).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByText('Sin conexión · los reportes se guardan en el teléfono')).toBeVisible();
});
