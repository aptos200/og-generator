document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const primaryTextInput = document.getElementById('primary-text');
    const imageCaptionInput = document.getElementById('preview-caption'); // mapped to preview-caption text
    const displayUrlInput = document.getElementById('display-url');
    const destinationUrlInput = document.getElementById('destination-url');
    const imageUploadInput = document.getElementById('image-upload');
    const uploadTrigger = document.getElementById('upload-trigger');
    const publishBtn = document.getElementById('publish-btn');
    const outputModal = document.getElementById('output-modal');
    const closeModalBtn = document.querySelector('.close-modal');
    const copyHtmlBtn = document.getElementById('copy-html-btn');
    const downloadHtmlBtn = document.getElementById('download-html-btn');
    const htmlOutputTextarea = document.getElementById('html-output');

    // Preview Elements
    const previewPrimaryText = document.getElementById('preview-primary-text');
    const previewCaption = document.getElementById('preview-caption');
    const previewDisplayUrl = document.getElementById('preview-display-url');
    const previewImage = document.getElementById('preview-image');
    const previewPlayBtn = document.getElementById('preview-play-btn');

    const tunnelUrlInput = document.getElementById('tunnel-url');

    let currentImageUrl = 'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?q=80&w=2070';
    let selectedFile = null;

    // 0. Check for Query Parameters (from Extension)
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has('title')) primaryTextInput.value = urlParams.get('title');
    if (urlParams.has('url')) destinationUrlInput.value = urlParams.get('url');
    if (urlParams.has('image')) {
        currentImageUrl = urlParams.get('image');
        previewImage.src = currentImageUrl;
    }

    // Handle Facebook Session
    if (urlParams.has('fb_user')) {
        updateFBProfile(urlParams.get('fb_user'), urlParams.get('fb_xs'));
    } else {
        // Auto-detect via Extension handshake with retry
        console.log("Handshaking with extension...");
        let handshakeAttempts = 0;
        const handshakeInterval = setInterval(() => {
            handshakeAttempts++;
            console.log(`Handshake attempt #${handshakeAttempts}`);
            window.postMessage({ type: "REQUEST_FB_SESSION" }, "*");
            
            // Jika sudah 5 detik belum detek, coba minta Pages langsung
            if (handshakeAttempts === 5) {
                window.postMessage({ type: "REQUEST_FB_PAGES" }, "*");
            }
        }, 1000);

        // Listen for extension response
        window.addEventListener("message", (event) => {
            if (event.data.type === "RESPONSE_FB_SESSION") {
                if (event.data.cUser) {
                    console.log("FB Session detected!", event.data.cUser);
                    clearInterval(handshakeInterval);
                    updateFBProfile(event.data.cUser, event.data.xs);
                    // Langsung minta daftar halaman
                    window.postMessage({ type: "REQUEST_FB_PAGES" }, "*");
                } else {
                    console.log("FB Session response received but empty. User might be logged out.");
                }
            }

            if (event.data.type === "RESPONSE_FB_PAGES") {
                console.log("Received FB Pages response:", event.data);
                if (event.data.pages && event.data.pages.length > 0) {
                    updateFBPages(event.data.pages);
                    clearInterval(handshakeInterval); // Hentikan handshake jika sudah dapat data
                } else if (event.data.error) {
                    console.error("Error fetching pages from extension:", event.data.error);
                }
            }

            if (event.data.type === "RESPONSE_FB_POST") {
                const result = event.data.result;
                if (result && result.id) {
                    alert("Berhasil Posting ke Halaman!\nPost ID: " + result.id);
                    console.log("Post Success:", result);
                } else {
                    console.error("Post Error:", event.data);
                    alert("Gagal Posting: " + (event.data.error || result?.error?.message || "Unknown Error"));
                }
                const publishBtn = document.getElementById('publish-btn');
                publishBtn.textContent = "POST TO FACEBOOK";
                publishBtn.disabled = false;
            }
        });

        // Timeout handshake after 5 seconds
        setTimeout(() => clearInterval(handshakeInterval), 5000);
    }

    function updateFBProfile(fbUser, fbXs) {
        document.querySelector('.profile-text h3').textContent = `FB User: ${fbUser}`;
        document.querySelector('.profile-text p').textContent = "Session Auto-Detected";
        document.querySelector('.avatar').src = `https://graph.facebook.com/${fbUser}/picture?type=large`;
        
        localStorage.setItem('fb_user', fbUser);
        localStorage.setItem('fb_xs', fbXs);
    }

    function updateFBPages(pages) {
        const pageSelect = document.getElementById('fb-pages-select'); 
        pageSelect.innerHTML = ""; // Clear existing
        
        if (!pages || pages.length === 0) {
            console.log("No pages found in response.");
            pageSelect.innerHTML = "<option>Halaman tidak ditemukan</option>";
            return;
        }

        const defaultOpt = document.createElement('option');
        defaultOpt.textContent = "Pilih Halaman...";
        pageSelect.appendChild(defaultOpt);

        pages.forEach(page => {
            const option = document.createElement('option');
            option.value = page.id;
            option.textContent = page.name;
            option.dataset.accessToken = page.access_token;
            pageSelect.appendChild(option);
        });

        console.log(`Berhasil memuat ${pages.length} halaman.`);

        // Update preview profile when page selection changes
        pageSelect.addEventListener('change', () => {
            const selected = pages.find(p => p.id === pageSelect.value);
            if (selected) {
                document.querySelector('.preview-profile-text h4').textContent = selected.name;
                document.querySelector('.preview-profile .select-icon').innerHTML = `<img src="https://graph.facebook.com/${selected.id}/picture" style="width:100%; border-radius:50%">`;
            }
        });

        // Set initial preview if pages found
        if (pages.length > 0) {
            document.querySelector('.preview-profile-text h4').textContent = pages[0].name;
            document.querySelector('.preview-profile .select-icon').innerHTML = `<img src="https://graph.facebook.com/${pages[0].id}/picture" style="width:100%; border-radius:50%">`;
        }
    }
    
    // Initial sync
    updatePreview();

    function updatePreview() {
        previewPrimaryText.textContent = primaryTextInput.value || 'Teks utama postingan akan muncul di sini...';
        previewCaption.textContent = primaryTextInput.value || 'Judul Card / Caption'; // Default to title
        previewDisplayUrl.textContent = (displayUrlInput.value || 'facebook.com').toUpperCase();
        previewImage.src = currentImageUrl;
    }

    // 1. Live Preview Updates
    primaryTextInput.addEventListener('input', updatePreview);
    displayUrlInput.addEventListener('input', updatePreview);
    destinationUrlInput.addEventListener('input', updatePreview);

    // Handle Image Selection
    uploadTrigger.addEventListener('click', () => imageUploadInput.click());
    
    imageUploadInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            selectedFile = file;
            const reader = new FileReader();
            reader.onload = (event) => {
                currentImageUrl = event.target.result;
                previewImage.src = currentImageUrl;
                previewPlayBtn.style.display = 'none';
            };
            reader.readAsDataURL(file);
        }
    });

    // 3. Auto-Post to Facebook Logic (Vercel + Spoofing Edition)
    publishBtn.addEventListener('click', async () => {
        const pageSelect = document.getElementById('fb-pages-select');
        const selectedOption = pageSelect.options[pageSelect.selectedIndex];
        
        if (!selectedOption || !selectedOption.value || selectedOption.value === "Pilih Halaman...") {
            alert("Harap pilih Facebook Page terlebih dahulu!");
            return;
        }

        const vercelUrlInput = document.getElementById('vercel-url');
        const vercelBase = vercelUrlInput.value.trim().replace(/\/$/, '');
        
        if (!vercelBase) {
            alert("Harap masukkan Vercel App URL Anda terlebih dahulu!");
            return;
        }

        const pageId = selectedOption.value;
        const pageAccessToken = selectedOption.dataset.accessToken;
        const message = primaryTextInput.value.trim();
        const targetUrl = destinationUrlInput.value.trim() || 'https://shopee.co.id';
        const displayUrl = displayUrlInput.value.trim() || 'shopee.co.id';
        const title = previewCaption.textContent.trim();
        const imageUrl = currentImageUrl; // Gunakan URL gambar publik

        publishBtn.textContent = "Generating Link...";
        publishBtn.disabled = true;

        try {
            // 1. Pack data ke JSON lalu encode ke Base64 (Stateless)
            const dataObj = {
                t: title,
                i: imageUrl,
                u: targetUrl
            };
            const base64Data = btoa(JSON.stringify(dataObj));
            const finalRedirectUrl = `${vercelBase}/r?d=${base64Data}`;

            console.log("Final Redirect URL (Clickable):", finalRedirectUrl);
            publishBtn.textContent = "Posting via Extension...";

            // 2. Kirim ke ekstensi dengan teknik Spoofing
            window.postMessage({
                type: "REQUEST_FB_POST",
                data: {
                    pageId: pageId,
                    accessToken: pageAccessToken,
                    message: message,
                    link: finalRedirectUrl, // Link Vercel asli
                    title: title, // Judul Card
                    displayUrl: displayUrl, // DOMAIN PALSU (SPOOFING)
                    picture: imageUrl // Gambar Card
                }
            }, "*");

        } catch (error) {
            console.error("Process error:", error);
            alert("Gagal memproses data. Pastikan semua kolom terisi.");
            publishBtn.textContent = "POST TO FACEBOOK";
            publishBtn.disabled = false;
        }
    });

    // Modal close logic
    closeModalBtn.onclick = () => outputModal.style.display = "none";
    window.onclick = (e) => { if (e.target == outputModal) outputModal.style.display = "none"; };

    copyHtmlBtn.onclick = () => {
        htmlOutputTextarea.select();
        document.execCommand("copy");
        copyHtmlBtn.textContent = "Copied!";
        setTimeout(() => copyHtmlBtn.textContent = "Copy HTML", 2000);
    };

    downloadHtmlBtn.onclick = () => {
        const text = htmlOutputTextarea.value;
        const blob = new Blob([text], { type: 'text/html' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'index.html';
        a.click();
        window.URL.revokeObjectURL(url);
    };
});

