export function generateIsolirHtml(companyName, whatsappNo, logoBase64) {
  const name = companyName || "Nama Perusahaan";
  const phone = whatsappNo || "-";
  const year = new Date().getFullYear();

  const logoHtml = logoBase64
    ? `<img src="${logoBase64}" alt="Logo" class="logo-img" />`
    : `<svg class="logo-img" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#6c9bfb" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M5 12.55a11 11 0 0 1 14.08 0"></path>
            <path d="M1.42 9a16 16 0 0 1 21.16 0"></path>
            <path d="M8.53 16.11a6 6 0 0 1 6.95 0"></path>
            <line x1="12" y1="20" x2="12.01" y2="20"></line>
          </svg>`;

  return (
    `<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Layanan Diisolir - ${name}</title>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
      body { background-color: #f0f2f5; display: flex; justify-content: center; min-height: 100vh; padding: 20px; }
      .container { width: 100%; max-width: 480px; background-color: #ffffff; border-radius: 20px; overflow: hidden; box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05); position: relative; }
      .header { background-color: #6c9bfb; color: white; padding: 40px 20px 30px; text-align: center; position: relative; }
      .header::after { content: ""; position: absolute; bottom: -1px; left: 0; width: 100%; height: 20px; background-color: #ffffff; border-top-left-radius: 20px; border-top-right-radius: 20px; }
      .logo-container { background-color: white; padding: 15px; border-radius: 12px; display: inline-block; margin-bottom: 15px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); }
      .logo-img { width: 80px; height: auto; display: block; }
      .header h1 { font-size: 18px; font-weight: 700; margin-bottom: 5px; text-transform: uppercase; letter-spacing: 0.5px; }
      .header p { font-size: 14px; opacity: 0.9; }
      .content { padding: 0 24px 30px; }
      .alert-card { background-color: #fff1f0; border: 1px solid #ffccc7; border-radius: 12px; padding: 20px; margin-bottom: 24px; display: flex; align-items: flex-start; gap: 15px; }
      .alert-icon { background-color: #ff4d4f; color: white; width: 32px; height: 32px; border-radius: 8px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
      .alert-text h3 { color: #cf1322; font-size: 16px; font-weight: 700; margin-bottom: 5px; }
      .alert-text p { color: #cf1322; font-size: 13px; line-height: 1.5; }
      .section-title { display: flex; align-items: center; gap: 8px; margin-bottom: 15px; font-weight: 600; color: #1f1f1f; font-size: 15px; }
      .title-bar { width: 4px; height: 18px; background-color: #6c9bfb; border-radius: 2px; }
      .step-item { background-color: #f8f9fa; border-radius: 12px; padding: 15px; margin-bottom: 12px; display: flex; align-items: center; gap: 15px; }
      .step-number { width: 28px; height: 28px; background-color: white; color: #6c9bfb; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 14px; box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05); flex-shrink: 0; }
      .step-text { color: #4b5563; font-size: 13px; font-weight: 500; }
      .mt-large { margin-top: 30px; }
      .contact-box { border: 2px dashed #25D366; border-radius: 12px; padding: 16px; display: flex; align-items: center; justify-content: center; gap: 10px; background-color: #f0fdf4; }
      .contact-number { font-size: 18px; font-weight: 700; color: #111827; letter-spacing: 0.5px; }
      .footer { margin-top: 40px; border-top: 1px solid #f3f4f6; padding-top: 20px; text-align: center; color: #9ca3af; font-size: 11px; line-height: 1.6; }
    </style>
  </head>
  <body>
    <div class="container">
      <div class="header">
        <div class="logo-container">
          ${logoHtml}
        </div>
        <h1>${name}</h1>
        <p>Pusat Layanan Pelanggan</p>
      </div>

      <div class="content">
        <div class="alert-card" style="margin-top: 10px;">
          <div class="alert-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
            </svg>
          </div>
          <div class="alert-text">
            <h3>Layanan Diisolir</h3>
            <p>Masa aktif layanan Anda telah habis atau terdapat tagihan yang belum dilunasi. Layanan internet telah dinonaktifkan sementara.</p>
          </div>
        </div>

        <div class="section-title">
          <div class="title-bar"></div>
          <span>Cara Memulihkan Layanan</span>
        </div>

        <div class="step-item">
          <div class="step-number">1</div>
          <div class="step-text">Lakukan pembayaran tagihan via Admin/E-Wallet</div>
        </div>

        <div class="step-item">
          <div class="step-number">2</div>
          <div class="step-text">Kirim bukti pembayaran ke kontak di bawah ini</div>
        </div>

        <div class="section-title mt-large">
          <div class="title-bar"></div>
          <span>Hubungi Kami</span>
        </div>

        <div class="contact-box">
          <svg width="20" height="20" fill="#25D366" viewBox="0 0 16 16">
            <path d="M13.601 2.326A7.854 7.854 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.06 3.973L0 16l4.14-1.086c1.17.637 2.483.973 3.81.971h.003c4.365 0 7.923-3.558 7.927-7.927a7.89 7.89 0 0 0-2.339-5.637zM7.994 14.522a6.573 6.573 0 0 1-3.356-.92l-.24-.144-2.494.654.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.557 6.557 0 0 1 1.928 4.66c-.004 3.639-2.961 6.592-6.592 6.592z"/>
          </svg>
          <span class="contact-number">${phone}</span>
        </div>

        <div class="footer">
          <p>&copy; ${year} ${name}</p>
        </div>
      </div>
    </div>
  </body>
</html>`
  );
}
