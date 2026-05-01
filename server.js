const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const app = express();
const port = 5000;

// Setup storage for uploaded images
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const dir = './uploads';
        if (!fs.existsSync(dir)){
            fs.mkdirSync(dir);
        }
        cb(null, dir);
    },
    filename: function (req, file, cb) {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});

const upload = multer({ storage: storage });

app.use('/uploads', express.static('uploads'));
app.use(express.static(__dirname));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true }));

// In-memory store untuk data redirect
const redirectStore = {};

// Endpoint untuk menyimpan data redirect baru
app.post('/api/register-redirect', express.json(), (req, res) => {
    console.log("Menerima pendaftaran link:", req.body.title);
    const id = Math.random().toString(36).substring(2, 8);
    redirectStore[id] = req.body;
    res.json({ id });
});

// Endpoint Redirect yang dibaca oleh Facebook (Open Graph)
app.get('/r/:id', (req, res) => {
    const data = redirectStore[req.params.id];
    if (!data) return res.status(404).send("Link Expired atau Tidak Ditemukan");

    const userAgent = req.headers['user-agent'] || '';
    const isFacebookBot = userAgent.includes('facebookexternalhit') || userAgent.includes('Facebot');

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>${data.title || 'Loading...'}</title>
    <meta property="og:title" content="${data.title || ''}">
    <meta property="og:description" content="${data.description || ''}">
    <meta property="og:image" content="${data.image}">
    <meta property="og:url" content="${req.protocol}://${req.get('host')}${req.originalUrl}">
    <meta property="og:type" content="website">
    <meta name="twitter:card" content="summary_large_image">
    
    ${!isFacebookBot ? `
    <script>
        // Redirect hanya untuk manusia setelah jeda singkat
        setTimeout(() => {
            window.location.replace("${data.targetUrl}");
        }, 1500);
    </script>
    ` : '<!-- Bot detected: Redirect disabled -->'}
</head>
<body style="background: #121212; color: #fff; display: flex; align-items: center; justify-content: center; height: 100vh; font-family: 'Inter', sans-serif; margin: 0;">
    <div style="text-align: center; max-width: 400px; padding: 20px;">
        <div style="margin-bottom: 25px;">
            <img src="${data.image}" style="width: 120px; height: 120px; object-fit: cover; border-radius: 20px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
        </div>
        <h3 style="margin-bottom: 10px;">Mengarahkan Anda...</h3>
        <p style="color: #888; font-size: 14px; line-height: 1.5;">Harap tunggu sebentar, kami sedang menyiapkan halaman produk untuk Anda.</p>
        <div style="margin-top: 20px; border: 2px solid #333; border-top: 2px solid #ff4d4d; width: 30px; height: 30px; border-radius: 50%; animation: spin 0.8s linear infinite; margin: 0 auto;"></div>
        <a href="${data.targetUrl}" style="display: inline-block; margin-top: 30px; color: #ff4d4d; text-decoration: none; font-weight: 600; font-size: 14px;">Klik di sini jika tidak otomatis</a>
    </div>
    <style>
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
    </style>
</body>
</html>`;
    res.send(html);
});

// Route khusus untuk generator (Aplikasi Utama)
app.get('/app', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Route untuk menangani bungkus link (index.html)
app.get('/link', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Endpoint to handle image upload
app.post('/upload-local', upload.single('image'), (req, res) => {
    if (!req.file) {
        return res.status(400).send('No file uploaded.');
    }
    res.json({ url: `/uploads/${req.file.filename}` });
});

app.listen(port, () => {
    console.log(`\x1b[32m%s\x1b[0m`, `--- SERVER AKTIF ---`);
    console.log(`Buka aplikasi di: http://localhost:${port}`);
    console.log(`Silakan jalankan Ngrok: ngrok http ${port}`);
});
