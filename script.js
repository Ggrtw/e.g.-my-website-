const STORAGE_KEY = 'cursed-energy-donations';
const OVERLAY_KEY = 'cursed-energy-overlay';
let donations = loadDonations();
let selectedAmount = 100;
let audioCtx = null;

function init() {
  bindEvents();
  renderAll();
  const latest = loadLatestDonation();
  if (latest) {
    updateOverlayUI(latest);
  }

  const donorName = document.getElementById('donorName');
  if (donorName) donorName.focus();
}

function bindEvents() {
  const donateForm = document.getElementById('donateForm');
  if (donateForm) {
    donateForm.addEventListener('submit', handleDonateSubmit);
  }

  const adminForm = document.getElementById('adminForm');
  if (adminForm) {
    adminForm.addEventListener('submit', handleAdminSubmit);
  }

  const clearHistoryBtn = document.getElementById('clearHistoryBtn');
  if (clearHistoryBtn) {
    clearHistoryBtn.addEventListener('click', () => {
      donations = [];
      saveDonations();
      renderAll();
      showToast('ล้างประวัติเรียบร้อยแล้ว');
    });
  }

  document.querySelectorAll('.amount-btn').forEach((button) => {
    button.addEventListener('click', () => {
      selectedAmount = Number(button.dataset.amount);
      document.getElementById('customAmount').value = selectedAmount;
      document.querySelectorAll('.amount-btn').forEach((item) => item.classList.remove('active'));
      button.classList.add('active');
    });
  });

  const copyPromptpayBtn = document.getElementById('copyPromptpayBtn');
  if (copyPromptpayBtn) {
    copyPromptpayBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText('0930954246');
        showToast('คัดลอกเบอร์เรียบร้อย');
      } catch {
        showToast('ไม่สามารถคัดลอกอัตโนมัติได้');
      }
    });
  }

  const openOverlayBtn = document.getElementById('openOverlayBtn');
  const openOverlayBtn2 = document.getElementById('openOverlayBtn2');
  [openOverlayBtn, openOverlayBtn2].forEach((btn) => {
    if (btn) {
      btn.addEventListener('click', () => {
        window.open('overlay.html', 'obs-overlay', 'width=820,height=520');
        showToast('เปิดหน้าต่าง Overlay สำหรับ OBS แล้ว');
      });
    }
  });

  const quickDonateBtn = document.getElementById('quickDonateBtn');
  if (quickDonateBtn) {
    quickDonateBtn.addEventListener('click', () => {
      document.getElementById('donorName').focus();
      document.getElementById('donorName').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }

  const testSoundBtn = document.getElementById('openOverlayBtn3');
  if (testSoundBtn) {
    testSoundBtn.addEventListener('click', () => {
      playTone(100);
      showAnnouncement('มีโดเนทใหม่จากผู้ชม ขอบคุณมากครับ');
      showToast('กำลังเล่นเสียงแจ้งเตือน');
    });
  }

  window.addEventListener('storage', (event) => {
    if (event.key === OVERLAY_KEY) {
      const latest = event.newValue ? JSON.parse(event.newValue) : null;
      if (latest) updateOverlayUI(latest);
    }
  });
}

function handleDonateSubmit(event) {
  event.preventDefault();
  const donorName = document.getElementById('donorName').value.trim() || 'Anonymous';
  const donorMessage = document.getElementById('donorMessage').value.trim();
  const customAmount = Number(document.getElementById('customAmount').value || selectedAmount);
  const amount = Number.isFinite(customAmount) && customAmount > 0 ? customAmount : selectedAmount;

  addDonation({
    name: donorName,
    message: donorMessage || 'ส่งกำลังใจให้ทีมงาน',
    amount,
    source: 'donate'
  });

  event.target.reset();
  document.getElementById('customAmount').value = selectedAmount;
  document.querySelectorAll('.amount-btn').forEach((item) => item.classList.remove('active'));
  document.querySelector('.amount-btn[data-amount="100"]')?.classList.add('active');
}

function handleAdminSubmit(event) {
  event.preventDefault();
  const name = document.getElementById('adminName').value.trim() || 'Admin Demo';
  const amount = Number(document.getElementById('adminAmount').value || 500);
  const message = document.getElementById('adminMessage').value.trim() || 'Test donation from admin';
  addDonation({ name, message, amount, source: 'admin' });
  event.target.reset();
  document.getElementById('adminAmount').value = 500;
}

function addDonation({ name, message, amount, source }) {
  const entry = {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    name: name.trim() || 'Anonymous',
    message: message.trim() || 'ส่งกำลังใจให้ทีมงาน',
    amount: Number(amount),
    tier: getTier(Number(amount)),
    timestamp: Date.now(),
    source
  };

  donations = [entry, ...donations].slice(0, 20);
  saveDonations();
  renderAll();
  updateOverlayUI(entry);
  playTone(entry.amount);
  showAnnouncement(`มีโดเนทใหม่จาก ${entry.name} จำนวน ${formatAmount(entry.amount)}`);
  showToast(`${entry.name} โดเนท ${formatAmount(entry.amount)} แล้ว`);
}

function renderAll() {
  renderStats();
  renderHistory();
  const latest = donations[0];
  if (latest) {
    updateOverlayUI(latest);
  }
}

function renderStats() {
  const countEl = document.getElementById('donationCount');
  const totalEl = document.getElementById('totalAmount');
  const latestTierEl = document.getElementById('latestTier');
  const historyCountEl = document.getElementById('historyCount');

  if (countEl) countEl.textContent = donations.length;
  if (totalEl) totalEl.textContent = formatAmount(donations.reduce((sum, item) => sum + Number(item.amount), 0));
  if (latestTierEl) latestTierEl.textContent = donations[0] ? donations[0].tier : '50';
  if (historyCountEl) historyCountEl.textContent = `${donations.length} รายการ`;
}

function renderHistory() {
  const historyList = document.getElementById('historyList');
  if (!historyList) return;

  if (!donations.length) {
    historyList.innerHTML = '<div class="history-item"><div><strong>ยังไม่มีประวัติการโดเนท</strong><span>สร้างรายการแรกเพื่อเริ่มแสดงผล</span></div></div>';
    return;
  }

  historyList.innerHTML = donations.map((item) => `
    <div class="history-item">
      <div>
        <strong>${escapeHtml(item.name)}</strong>
        <span>${escapeHtml(item.message)}</span>
      </div>
      <div class="amount-chip">${formatAmount(item.amount)}</div>
    </div>
  `).join('');
}

function updateOverlayUI(entry) {
  const overlayName = document.getElementById('overlayName');
  const overlayMessage = document.getElementById('overlayMessage');
  const overlayAmount = document.getElementById('overlayAmount');

  if (overlayName) overlayName.textContent = entry.name;
  if (overlayMessage) overlayMessage.textContent = entry.message;
  if (overlayAmount) overlayAmount.textContent = formatAmount(entry.amount);

  localStorage.setItem(OVERLAY_KEY, JSON.stringify(entry));
}

function loadLatestDonation() {
  try {
    return JSON.parse(localStorage.getItem(OVERLAY_KEY));
  } catch {
    return null;
  }
}

function loadDonations() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(stored) && stored.length) {
      return stored;
    }
  } catch {}

  return [
    {
      id: 'seed-1',
      name: 'Nana',
      message: 'ขอให้การแสดงสดคึกคักทุกคืน',
      amount: 1000,
      tier: '1000+',
      timestamp: Date.now() - 1000 * 60 * 25,
      source: 'seed'
    }
  ];
}

function saveDonations() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(donations));
}

function formatAmount(amount) {
  return `฿${Number(amount).toLocaleString()}`;
}

function getTier(amount) {
  if (amount >= 1000) return '1000+';
  if (amount >= 500) return '500';
  if (amount >= 100) return '100';
  return '50';
}

function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => toast.classList.remove('show'), 2200);
}

function showAnnouncement(message) {
  const announcement = document.getElementById('announcementText');
  if (!announcement) {
    const existing = document.createElement('div');
    existing.id = 'announcementText';
    existing.style.position = 'fixed';
    existing.style.left = '50%';
    existing.style.top = '24px';
    existing.style.transform = 'translateX(-50%)';
    existing.style.background = 'rgba(255, 77, 122, 0.95)';
    existing.style.color = 'white';
    existing.style.padding = '12px 18px';
    existing.style.borderRadius = '999px';
    existing.style.zIndex = '30';
    existing.style.fontWeight = '700';
    existing.style.boxShadow = '0 8px 24px rgba(0,0,0,0.24)';
    document.body.appendChild(existing);
  }

  const element = document.getElementById('announcementText');
  if (!element) return;
  element.textContent = message;
  element.style.opacity = '1';
  clearTimeout(showAnnouncement.timeout);
  showAnnouncement.timeout = setTimeout(() => {
    element.style.opacity = '0';
  }, 2800);
}

function ensureAudioContext() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;

  if (!audioCtx) {
    audioCtx = new AudioCtx();
  }

  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }

  return audioCtx;
}

function playTone(amount) {
  const ctx = ensureAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const tier = getTier(amount);
  const frequencies = {
    '50': [392, 523],
    '100': [440, 659],
    '500': [523, 784],
    '1000+': [587, 932]
  };

  const [f1, f2] = frequencies[tier] || frequencies['50'];
  const oscillator1 = ctx.createOscillator();
  const oscillator2 = ctx.createOscillator();
  const gain = ctx.createGain();

  oscillator1.type = 'triangle';
  oscillator2.type = 'sine';
  oscillator1.frequency.setValueAtTime(f1, now);
  oscillator2.frequency.setValueAtTime(f2, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);

  oscillator1.connect(gain);
  oscillator2.connect(gain);
  gain.connect(ctx.destination);

  oscillator1.start(now);
  oscillator2.start(now);
  oscillator1.stop(now + 0.5);
  oscillator2.stop(now + 0.5);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

init();
