// =====================================================================
// CORE 50 SOE Registration Form — Index.js
// =====================================================================
// HOW TO CONNECT TO GOOGLE SHEETS:
//  1. Open your Google Sheet → Extensions → Apps Script
//  2. Paste the contents of GoogleAppsScript.gs → Save
//  3. Deploy → New Deployment → Web App
//     (Execute as: Me | Who has access: Anyone)
//  4. Copy the Web App URL and paste it below
// =====================================================================

const FORM_CONFIG = {
    // ⬇ PASTE YOUR GOOGLE APPS SCRIPT WEB APP URL HERE ⬇
    googleSheetEndpoint: 'https://script.google.com/macros/s/AKfycbyV9jA0cIBpSb20Mla9WFAwNqZGnPcfdUA-H3-iW8SYS3dOw6m4C2AybnOnb6H_hMEP/exec',
    eventDateTime: 'Saturday, 11th April 2026 | Starting 9:00 AM'
};

// ===== DOM Elements =====
const form         = document.getElementById('registrationForm');
const successModal = document.getElementById('successModal');
const eventDateTimeEl = document.getElementById('eventDateTime');
const submitBtn    = form.querySelector('.btn-submit');

// ===== Validation Helpers =====
function validateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validatePhone(phone) {
    return /^[\d\s\-\+\(\)]{10,}$/.test(phone.replace(/\s/g, ''));
}

function validateField(field) {
    const group = field.closest('.form-group');

    if (!field.value.trim()) {
        group.classList.add('error');
        return false;
    }
    if (field.type === 'email' && !validateEmail(field.value)) {
        group.classList.add('error');
        return false;
    }
    if (field.type === 'tel' && !validatePhone(field.value)) {
        group.classList.add('error');
        return false;
    }

    group.classList.remove('error');
    return true;
}

function validateRadioGroup(name) {
    const radios  = form.querySelectorAll(`input[name="${name}"]`);
    const checked = Array.from(radios).some(r => r.checked);
    const group   = radios[0].closest('.form-group');

    if (!checked) { group.classList.add('error');    return false; }
    group.classList.remove('error');
    return true;
}

function validateForm() {
    let isValid = true;

    form.querySelectorAll('input[type="text"], input[type="email"], input[type="tel"], textarea')
        .forEach(input => { if (!validateField(input)) isValid = false; });

    ['gender', 'ageRange', 'eventSource']
        .forEach(name => { if (!validateRadioGroup(name)) isValid = false; });

    return isValid;
}

// ===== Show a custom error message on a specific field =====
function showFieldError(fieldId, message) {
    const field = document.getElementById(fieldId);
    if (!field) return;
    const group = field.closest('.form-group');
    const errorSpan = group.querySelector('.error-message');
    if (errorSpan) errorSpan.textContent = message;
    group.classList.add('error');
    field.scrollIntoView({ behavior: 'smooth', block: 'center' });
    field.focus();
}

// ===== Real-time Validation =====
form.querySelectorAll('input[type="text"], input[type="email"], input[type="tel"], textarea').forEach(input => {
    input.addEventListener('blur',  () => validateField(input));
    input.addEventListener('focus', () => input.closest('.form-group').classList.remove('error'));
});

form.querySelectorAll('input[type="radio"]').forEach(radio => {
    radio.addEventListener('change', () => radio.closest('.form-group').classList.remove('error'));
});

// ===== Collect Form Data =====
function collectFormData() {
    const fd = new FormData(form);
    return {
        fullName:         fd.get('fullName'),
        email:            fd.get('email'),
        phone:            fd.get('phone'),
        gender:           fd.get('gender'),
        address:          fd.get('address'),
        ageRange:         fd.get('ageRange'),
        eventSource:      fd.get('eventSource'),
        expectations:     fd.get('expectations'),
        registrationDate: new Date().toLocaleString('en-NG', { timeZone: 'Africa/Lagos' }),
        timestamp:        new Date().toISOString()
    };
}

// ===== Submit to Google Sheets =====
async function submitToGoogleSheet(data) {
    // Sends with no-cors so we can't read response headers,
    // but the server-side script handles everything.
    // We use a 2-stage approach: first try with cors to read the response,
    // fall back to no-cors if CORS isn't configured.
    let responseData = null;

    try {
        // Attempt CORS-enabled fetch first (works if script is configured correctly)
        const response = await fetch(FORM_CONFIG.googleSheetEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain' },
            body: JSON.stringify({ action: 'addRegistration', ...data })
        });
        responseData = await response.json();
    } catch (corsError) {
        // Fall back to no-cors (can't read response but data is sent)
        await fetch(FORM_CONFIG.googleSheetEndpoint, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'text/plain' },
            body: JSON.stringify({ action: 'addRegistration', ...data })
        });
        // With no-cors we can't detect duplicates server-side in real time,
        // so we treat it as a successful submission.
        return { success: true, code: 'SUCCESS' };
    }

    return responseData;
}

// ===== Form Submit Handler =====
form.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (!validateForm()) {
        const firstError = form.querySelector('.form-group.error');
        if (firstError) firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
    }

    // Loading state
    submitBtn.classList.add('loading');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting…';

    const data = collectFormData();

    try {
        const result = await submitToGoogleSheet(data);

        if (result && result.success === false) {
            // Handle specific server-side errors
            if (result.code === 'ALREADY_REGISTERED') {
                showFieldError('email',
                    '⚠️ This email is already registered. Each person can only register once.');
                return; // Stay on form, don't show success modal
            } else {
                // Other server errors
                alert('Registration failed: ' + (result.message || 'Unknown error. Please try again.'));
                return;
            }
        }

        // ✅ Success — show modal
        eventDateTimeEl.textContent = FORM_CONFIG.eventDateTime;
        successModal.classList.add('show');

        // Reset form
        form.reset();
        form.querySelectorAll('.form-group').forEach(g => g.classList.remove('error'));

    } catch (error) {
        console.error('Registration error:', error);
        alert('A network error occurred. Please check your connection and try again.\n\nDetails: ' + error.message);
    } finally {
        submitBtn.classList.remove('loading');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Register Now';
    }
});

// ===== Modal Controls =====
function closeModal() {
    successModal.classList.remove('show');
}

successModal.addEventListener('click', (e) => {
    if (e.target === successModal) closeModal();
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && successModal.classList.contains('show')) closeModal();
});

// ===== Init =====
console.log('✅ CORE50 SOE Registration Form loaded');
