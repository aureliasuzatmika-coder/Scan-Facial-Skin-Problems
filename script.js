// --- Elemen DOM ---
const webcamFeed = document.getElementById('webcam-feed');
const startScanButton = document.getElementById('start-scan-button');
const messageText = document.getElementById('message-text');
const scanOverlay = document.getElementById('scan-overlay');
const form = document.getElementById('skin-data-form');
const resultSection = document.getElementById('result-section');

// Elemen Output Baru
const mainProblemP = document.getElementById('main-problem'); // (Dihapus dari HTML, diganti detailed-problem)
const detailedProblemP = document.getElementById('detailed-problem'); 
const likelyCauseP = document.getElementById('likely-cause');
const keyIngredientsP = document.getElementById('key-ingredients');

const productNameP = document.getElementById('product-name');
const productReasoningP = document.getElementById('product-reasoning');
const resetButton = document.getElementById('reset-button');

// Elemen Input Baru
const rednessSelect = document.getElementById('redness');
const poreSizeSelect = document.getElementById('pore-size');
const acnePatternSelect = document.getElementById('acne-pattern'); // NEW
const lifestyleSelect = document.getElementById('lifestyle'); // NEW

// Elemen Tampilan Hasil Otomatis
const autoAcneLevelSpan = document.getElementById('auto-acne-level');

const skinTypeSelect = document.getElementById('skin-type');
const sensitivitySelect = document.getElementById('sensitivity');


let stream = null; // Variabel untuk menyimpan stream kamera

// --- (Fungsi startWebcam, calculateAcneLevel, getAcneLabel, updateAcneOverlay tetap sama) ---

// --- 1. Fungsi Akses Kamera ---
async function startWebcam() {
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
        stream = null;
        webcamFeed.srcObject = null;
        messageText.textContent = "Scan Dihentikan. Tekan 'Start Scan' untuk mulai lagi.";
        startScanButton.textContent = "Start Scan";
        scanOverlay.style.opacity = '0';
        return;
    }

    try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
        webcamFeed.srcObject = stream;
        messageText.textContent = "Kamera Aktif. Tekan 'Analisis & Dapatkan Produk'.";
        startScanButton.textContent = "Stop Scan";
    } catch (error) {
        console.error("Gagal mengakses kamera:", error);
        messageText.textContent = "ERROR: Gagal mengakses kamera. Pastikan izin diberikan.";
        startScanButton.textContent = "Coba Lagi";
    }
}

// --- 2. FUNGSI KLASIFIKASI AI: MENGHITUNG LEVEL JERAWAT SECARA OTOMATIS ---
function calculateAcneLevel(data) {
    const { skinType, redness, poreSize } = data;
    let baseScore = 0; // Skor dasar 0-10

    // 1. Kontribusi Kemerahan (Faktor Utama Inflamasi)
    if (redness === 'low') baseScore += 2;
    if (redness === 'medium') baseScore += 5;
    if (redness === 'high') baseScore += 8;

    // 2. Kontribusi Ukuran Pori (Faktor Utama Komedo & Penyumbatan)
    if (skinType === 'oily' || skinType === 'combination') {
        if (poreSize === 'large') baseScore += 2; // Pori besar meningkatkan risiko jerawat
        else if (poreSize === 'medium') baseScore += 1;
    } else if (skinType === 'dry' && redness !== 'none') {
        // Pada kulit kering, jerawat biasanya bukan karena pori tapi karena inflamasi
        if (poreSize === 'large') baseScore -= 1; // Kurangi sedikit risiko
    }

    // 3. Batasi Skor Akhir
    let finalScore = Math.min(10, Math.round(baseScore));
    return finalScore;
}

// --- 3. Fungsi Kontrol Overlay dan Label Kualitatif ---
function getAcneLabel(level) {
    if (level == 0) return "0 (Bersih)";
    if (level <= 3) return `${level} (Ringan)`;
    if (level <= 7) return `${level} (Sedang)`;
    return `${level} (Parah)`;
}

function updateAcneOverlay(acneLevel) {
    // Hapus kelas lama
    scanOverlay.className = ''; 

    // Terapkan overlay hanya jika kamera aktif dan level > 0
    if (stream && acneLevel > 0) {
        scanOverlay.classList.add(`acne-level-${acneLevel}`);
        scanOverlay.style.opacity = '1'; 
    } else {
        scanOverlay.style.opacity = '0'; // Sembunyikan jika 0 atau kamera mati
    }
}


// --- 4. Database Produk & Logika Klasifikasi (Inti Rekomendasi) ---
const productDatabase = {
    oily_severe: {
        type: "Medis Aktif Kuat",
        name: "Acne Clear Max Serum (Retinol-A)",
        ingredients: ["Retinoid (Adapalene/Tretinoin)", "Benzoyl Peroxide", "Niacinamide"],
        reason: "Jerawat parah (8-10) membutuhkan penanganan kuat. Kombinasi Retinoid untuk regenerasi sel dan Benzoyl Peroxide untuk membunuh bakteri P. acnes."
    },
    oily_mild: {
        type: "Skincare Aktif",
        name: "Salicylic Acid Gentle Toner + Sulfur Spot Treatment",
        ingredients: ["BHA (Salicylic Acid)", "Sulfur", "Green Tea Extract"],
        reason: "Fokus pada eksfoliasi lembut dan kontrol minyak. BHA membersihkan pori, Sulfur membantu mengeringkan jerawat aktif."
    },
    dry_sensitive: {
        type: "Barrier Repair & Soothing",
        name: "Intense Hydrating Barrier Cream",
        ingredients: ["Ceramide", "Hyaluronic Acid (HA)", "Oat Extract", "Glycerin"],
        reason: "Kering dan sensitif tinggi. Fokus HARUS pada perbaikan barrier dan hidrasi non-iritasi. Hindari semua eksfolian keras."
    },
    dry_normal: {
        type: "Intense Hydration",
        name: "Rich Emollient Moisturizer",
        ingredients: ["Shea Butter", "Petroleum Jelly (Vaseline)", "Squalane"],
        reason: "Kering kronis tanpa sensitivitas. Diperlukan pelembap yang kaya dan emolien berat untuk menahan kelembaban."
    },
    normal_low: {
        type: "Maintenance & Brightening",
        name: "Daily Brightening Vitamin C Gel",
        ingredients: ["Vitamin C (Ascorbic Acid)", "Ferulic Acid", "Centella Asiatica (Cica)"],
        reason: "Sehat. Maintenance fokus pada anti-oksidan (Vit C) untuk mencegah penuaan dan Cica untuk menenangkan."
    },
    combination_high: {
        type: "Soothing & Balance",
        name: "Soothing Centella Calming Serum",
        ingredients: ["Centella Asiatica (Cica)", "Galactomyces", "Allantoin"],
        reason: "Kombinasi/sensitif tinggi. Serum Centella Asiatica menenangkan area sensitif dan memberikan hidrasi ringan tanpa memicu minyak berlebih."
    },
    barrier_damage: {
        type: "Fokus Perbaikan",
        name: "Skincare Minimalis pH 5.5",
        ingredients: ["Ceramide", "Panthenol (Vitamin B5)", "Hyaluronic Acid"],
        reason: "Kerusakan Barrier. Hentikan semua produk aktif. Fokus 100% pada pemulihan kelembaban dan lapisan kulit. Hanya gunakan cleanser, moisturizer, dan sunscreen."
    }
};

function runClassification(data) {
    const { skinType, acneLevel, sensitivity, redness, poreSize, acnePattern, lifestyle } = data;
    
    let problem = "";
    let recommendationKey = "";
    let cause = "Penyebab yang Paling Mungkin: ";
    
    // ** A. LOGIKA UTAMA (PROBLEM & REKOMENDASI) **
    if (acneLevel >= 8) {
        problem = "**Acne Vulgaris (Jerawat Parah) & Peradangan Tinggi**";
        recommendationKey = 'oily_severe';
    } else if (skinType === 'oily' || skinType === 'combination') {
        if (acneLevel >= 1) {
            problem = "**Komedo & Jerawat Inflamasi Ringan/Sedang**";
            recommendationKey = 'oily_mild';
        } else if (sensitivity === 'high' && redness !== 'none') {
            problem = "**Kulit Berminyak, Sensitif, dan Reaktif (Awal Kerusakan Barrier)**";
            recommendationKey = 'combination_high';
        } else {
            problem = "**Sebum Berlebih & Pori-pori Tersumbat**";
            recommendationKey = 'normal_low';
        }
    } else if (skinType === 'dry') {
        if (sensitivity === 'high' || redness === 'high') {
            problem = "**Gangguan Skin Barrier Akut & Kulit Kering**";
            recommendationKey = 'dry_sensitive';
        } else {
            problem = "**Kulit Kering Kronis & Kurang Nutrisi**";
            recommendationKey = 'dry_normal';
        }
    } else if (skinType === 'normal') {
        problem = (sensitivity === 'high') ? "**Kulit Normal Namun Reaktif**" : "**Kulit Sehat (Maintenance)**";
        recommendationKey = (sensitivity === 'high') ? 'combination_high' : 'normal_low';
    }
    
    // ** B. LOGIKA PENYEBAB (MEMPERKUAT ANALISIS AI) **
    
    // 1. Analisis Kerusakan Barrier
    if (problem.includes("Barrier") || (sensitivity === 'high' && redness === 'high')) {
        cause += "Kerusakan lapisan pelindung kulit (skin barrier) akibat penggunaan produk keras atau over-exfoliation. ";
        recommendationKey = 'barrier_damage'; // OVERWRITE jika barrier rusak
    } else {
        // 2. Analisis Letak Jerawat (Acne Mapping)
        if (acnePattern === 'jawline' && acneLevel >= 3) {
            cause += "Kemungkinan besar dipicu oleh **Gangguan Hormonal** (contoh: masa menstruasi, PCOS) atau **Stres berat**. ";
        } else if (acnePattern === 'tzone' && acneLevel >= 3) {
            cause += "Dipicu oleh **Produksi Sebum Berlebih** di area T (area yang berminyak) dan **Diet Tinggi Minyak/Gorengan** (simulasi dari input). ";
        } else if (acnePattern === 'cheeks' && acneLevel >= 3) {
            cause += "Sangat erat kaitannya dengan **Faktor Lingkungan Kotor**, **Polusi**, atau kebiasaan seperti jarang ganti sarung bantal/memegang wajah. ";
        }

        // 3. Analisis Gaya Hidup
        if (lifestyle === 'oily_diet') {
            cause += "Dukungan dari data historis menunjukkan **Diet Tinggi Gorengan** memperparah produksi minyak. ";
        } else if (lifestyle === 'stress_hormonal') {
             cause += "Terdapat indikasi kuat pemicu utama adalah **Fluktuasi Hormon/Stres**. ";
        } else if (lifestyle === 'dirty_env') {
             cause += "Kondisi **Lingkungan/Kebersihan** diindikasikan sebagai pemicu utama inflamasi. ";
        }
    }
    
    // ** C. KOREKSI FINAL (SAFETY CHECK)**
    const finalRecommendation = productDatabase[recommendationKey];
    if (sensitivity === 'high' && (finalRecommendation.name.includes('Retinol') || finalRecommendation.name.includes('Acid')) && recommendationKey !== 'dry_sensitive' && recommendationKey !== 'barrier_damage') {
        problem += " | **Koreksi AI:** Produk Keras Dihindari karena Sensitivitas!";
        cause += " Produk rekomendasi awal disesuaikan karena sensitivitas tinggi. ";
        return { 
            problem: problem, 
            cause: cause, 
            recommendation: productDatabase['combination_high'] 
        };
    }
    
    return { problem: problem, cause: cause, recommendation: finalRecommendation };
}


// --- 5. Event Listeners ---
startScanButton.addEventListener('click', startWebcam);

form.addEventListener('submit', (e) => {
    e.preventDefault();
    
    if (!stream) {
        alert("Silakan Start Scan (Aktifkan Kamera) terlebih dahulu.");
        return;
    }

    // 1. AMBIL INPUT DASAR BARU
    const inputData = {
        skinType: skinTypeSelect.value,
        sensitivity: sensitivitySelect.value,
        redness: rednessSelect.value,
        poreSize: poreSizeSelect.value,
        acnePattern: acnePatternSelect.value, // NEW
        lifestyle: lifestyleSelect.value // NEW
    };

    // 2. HITUNG LEVEL JERAWAT SECARA OTOMATIS OLEH AI (OUTPUT VISUAL)
    const autoAcneLevel = calculateAcneLevel(inputData);

    // 3. PERBARUI OVERLAY DI KAMERA (Visualisasi Hasil AI)
    updateAcneOverlay(autoAcneLevel);

    // 4. SIAPKAN DATA AKHIR UNTUK KLASIFIKASI REKOMENDASI
    const finalData = {
        skinType: inputData.skinType,
        acneLevel: autoAcneLevel, // Nilai yang dihitung
        sensitivity: inputData.sensitivity,
        // Masukkan semua input untuk logika klasifikasi lanjutan
        redness: inputData.redness,
        poreSize: inputData.poreSize,
        acnePattern: inputData.acnePattern,
        lifestyle: inputData.lifestyle
    };
    
    // Simulasikan Pemrosesan (Delay)
    startScanButton.disabled = true;
    startScanButton.textContent = "Menganalisis...";
    autoAcneLevelSpan.textContent = "Menghitung...";

    setTimeout(() => {
        const result = runClassification(finalData);
        const rec = result.recommendation; // Ambil hasil rekomendasi

        // Tampilkan Hasil Analisis Detail
        detailedProblemP.innerHTML = `**Masalah Terdeteksi:** ${result.problem}`;
        likelyCauseP.innerHTML = `**Penyebab Inti:** ${result.cause}`;
        
        // Tampilkan Rekomendasi
        productNameP.textContent = `[${rec.type}] - ${rec.name}`;
        productReasoningP.innerHTML = `**Fungsi Produk:** ${rec.reason}`; 
        keyIngredientsP.innerHTML = `**Key Ingredients:** ${rec.ingredients.join(', ')}.`;
        
        // Tampilkan Hasil Level Jerawat Otomatis
        autoAcneLevelSpan.textContent = getAcneLabel(autoAcneLevel);


        // Tampilkan hasil
        resultSection.classList.remove('hidden');
        startScanButton.disabled = false;
        startScanButton.textContent = "Stop Scan";

    }, 1500); // Delay 1.5 detik
});

resetButton.addEventListener('click', () => {
    // Reset form
    form.reset();
    
    // Reset tampilan
    resultSection.classList.add('hidden');
    autoAcneLevelSpan.textContent = 'N/A'; // Reset skor otomatis
    detailedProblemP.textContent = '';
    likelyCauseP.textContent = '';
    
    // Hentikan dan restart kamera (opsional)
    if (stream) startWebcam();
    
    // Pastikan overlay hilang
    scanOverlay.style.opacity = '0';
});


// Inisialisasi awal
document.addEventListener('DOMContentLoaded', () => {
    // Tidak ada lagi slider jerawat yang perlu diinisialisasi
});