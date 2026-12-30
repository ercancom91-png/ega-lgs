import { test, expect } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'https://ercancom91-png.github.io/ega-lgs/';

const ACCOUNTS = {
  student: { user: 'elif.kaya', pass: 'Ogrenci2026!', group: '8-A Matematik Grubu' },
  teacherA: { user: 'ayse.yilmaz', pass: 'Ogretmen2026!', group: '8-A Matematik Grubu', visible: ['Elif', 'Emre', 'Zeynep', 'Mert'] },
  teacherB: { user: 'mehmet.kaya', pass: 'Ogretmen2026!', group: '8-B Türkçe Grubu', visible: ['Selin', 'Can'] },
};

function attachErrorListeners(page) {
  const consoleErrors = [];
  const networkErrors = [];
  const localhostLeaks = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('response', (res) => {
    if (res.status() >= 400) networkErrors.push(`${res.status()} ${res.url()}`);
  });
  page.on('request', (req) => {
    if (BASE_URL.includes('github.io') && req.url().includes('localhost')) {
      localhostLeaks.push(req.url());
    }
  });

  return { consoleErrors, networkErrors, localhostLeaks };
}

async function login(page, user, pass) {
  await page.getByPlaceholder(/kullanıcı/i).first().fill(user);
  await page.getByPlaceholder(/parola|şifre/i).first().fill(pass);
  await page.getByRole('button', { name: /giriş/i }).first().click();
}

test.describe('ega-lgs 3 Rol E2E Kullanıcı Testi', () => {
  test('1. Üyeliksiz (Misafir) & Ön Kontrol', async ({ page }) => {
    const errors = attachErrorListeners(page);
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });

    const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(hasOverflow, 'Ana sayfada yatay taşma var').toBeFalsy();

    expect(errors.consoleErrors, 'Console hataları').toEqual([]);
    expect(errors.networkErrors, '404/500 ağ hataları').toEqual([]);
    expect(errors.localhostLeaks, 'Canlıda localhost isteği').toEqual([]);
  });

  test('2. Öğrenci Girişi, Oturum Koruma & Yetki İzolasyonu', async ({ page }) => {
    await page.goto(`${BASE_URL}giris/`, { waitUntil: 'networkidle' });
    await login(page, ACCOUNTS.student.user, ACCOUNTS.student.pass);

    await expect(page.getByText(ACCOUNTS.student.group)).toBeVisible();

    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByText(ACCOUNTS.student.group)).toBeVisible();

    await page.goto(`${BASE_URL}ogretmen/`, { waitUntil: 'networkidle' });
    await expect(page.getByText('Selin Arslan')).not.toBeVisible();
  });

  test('3. Öğretmen Girişi & Sınıf İzolasyonu (8-A / 8-B)', async ({ page }) => {
    await page.goto(`${BASE_URL}ogretmen/giris/`, { waitUntil: 'networkidle' });
    await login(page, ACCOUNTS.teacherA.user, ACCOUNTS.teacherA.pass);

    for (const name of ACCOUNTS.teacherA.visible) {
      await expect(page.getByText(name).first()).toBeVisible();
    }
    await expect(page.getByText('Selin Arslan')).not.toBeVisible();

    await page.getByRole('button', { name: /çıkış/i }).first().click();
    await page.goto(`${BASE_URL}ogretmen/giris/`, { waitUntil: 'networkidle' });
    await login(page, ACCOUNTS.teacherB.user, ACCOUNTS.teacherB.pass);

    for (const name of ACCOUNTS.teacherB.visible) {
      await expect(page.getByText(name).first()).toBeVisible();
    }
  });

  test('4. Ödev Oluşturucu: A4/A5, Boşluk Doldurma, Eşleştirme', async ({ page }) => {
    await page.goto(`${BASE_URL}ogretmen/giris/`, { waitUntil: 'networkidle' });
    await login(page, ACCOUNTS.teacherA.user, ACCOUNTS.teacherA.pass);

    await page.goto(`${BASE_URL}ogretmen/odevler/olustur/`, { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /Ödev Oluştur/i })).toBeVisible();

    // Kağıt boyutu A4 -> A5
    const kagit = page.locator('select').filter({ hasText: 'A4' }).first();
    await kagit.selectOption('A5');
    await expect(kagit).toHaveValue('A5');

    // Boşluk doldurma bloğu ekle ve [kelime] kullan
    await page.getByRole('button', { name: /Boşluk Doldurma/i }).first().click();
    const metin = page.locator('textarea').last();
    await metin.fill('Fotosentez için [ışık] gereklidir.');
    await expect(page.locator('.studio-kagit')).toContainText('__________');
    await expect(page.locator('.studio-kagit')).toContainText('ışık'); // kelime bankası

    // Eşleştirme bloğu ekle ve çift ekle
    await page.getByRole('button', { name: /Eşleştirme/i }).first().click();
    await page.getByRole('button', { name: /\+ Yeni Çift Ekle/i }).last().click();
    const solInputs = page.locator('.studio-es-satir input');
    const count = await solInputs.count();
    await solInputs.nth(count - 2).fill('Ankara');
    await solInputs.nth(count - 1).fill('Türkiye');
    await expect(page.locator('.studio-kagit')).toContainText('Ankara');
    await expect(page.locator('.studio-kagit')).toContainText('Türkiye');

    // Yazdır butonu görünür
    await expect(page.getByRole('button', { name: /Yazdır \/ PDF İndir/i })).toBeVisible();
  });
});
