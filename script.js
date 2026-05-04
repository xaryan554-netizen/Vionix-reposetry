document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

function initApp() {
    // 1. Theme Handling
    const themeToggle = document.getElementById('theme-toggle');
    const themeIcon = document.getElementById('theme-icon');
    const body = document.body;

    // Load saved theme
    const savedTheme = localStorage.getItem('theme') || 'light';
    body.className = savedTheme + '-mode';
    updateThemeIcon(savedTheme);

    themeToggle.addEventListener('click', () => {
        const isLight = body.classList.contains('light-mode');
        const newTheme = isLight ? 'dark' : 'light';
        
        body.className = newTheme + '-mode';
        localStorage.setItem('theme', newTheme);
        updateThemeIcon(newTheme);
    });

    function updateThemeIcon(theme) {
        if (theme === 'dark') {
            themeIcon.setAttribute('data-lucide', 'sun');
        } else {
            themeIcon.setAttribute('data-lucide', 'moon');
        }
        if (window.lucide) lucide.createIcons();
    }

    // 2. Photo Change Handling
    const changePhotoBtn = document.getElementById('change-photo-btn');
    const photoInput = document.getElementById('photo-input');
    const profilePhoto = document.getElementById('profile-photo');

    if (changePhotoBtn && photoInput) {
        changePhotoBtn.addEventListener('click', () => {
            photoInput.click();
        });

        photoInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (event) => {
                    const base64Image = event.target.result;
                    profilePhoto.src = base64Image;
                    
                    // Save to localStorage
                    const urlParams = new URLSearchParams(window.location.search);
                    const currentId = urlParams.get('id') || (JSON.parse(localStorage.getItem('students') || '[]')[0]?.id);
                    
                    if (currentId) {
                        const students = JSON.parse(localStorage.getItem('students') || '[]');
                        const updatedStudents = students.map(s => {
                            if (s.id === currentId) {
                                return { ...s, photo: base64Image };
                            }
                            return s;
                        });
                        localStorage.setItem('students', JSON.stringify(updatedStudents));
                    }
                };
                reader.readAsDataURL(file);
            }
        });
    }

    // Administrative Access Logic (Secure Vault)
    const adminTrigger = document.getElementById('admin-trigger');
    const passwordModal = document.getElementById('password-modal');
    const closeAuthBtn = document.getElementById('close-auth-modal');
    const authSubmitBtn = document.getElementById('auth-submit');
    const accessKeyInput = document.getElementById('access-key-input');
    const authError = document.getElementById('auth-error');
    const toggleVisibilityBtn = document.getElementById('toggle-visibility');

    const ACCESS_KEY = 'vionix-mcc.key';

    const openAdminModal = () => {
        passwordModal?.classList.remove('hidden');
        accessKeyInput.value = '';
        authError?.classList.add('hidden');
        accessKeyInput?.focus();
    };

    const closeAdminModal = () => {
        passwordModal?.classList.add('hidden');
    };

    const handleAuth = () => {
        const enteredKey = accessKeyInput.value.trim();
        if (enteredKey === ACCESS_KEY) {
            window.location.href = 'admin.html';
        } else {
            authError?.classList.remove('hidden');
            const modalContent = passwordModal?.querySelector('.modal-content');
            if (modalContent) {
                modalContent.classList.remove('shake');
                void modalContent.offsetWidth; // trigger reflow
                modalContent.classList.add('shake');
            }
        }
    };

    adminTrigger?.addEventListener('click', openAdminModal);
    closeAuthBtn?.addEventListener('click', closeAdminModal);
    authSubmitBtn?.addEventListener('click', handleAuth);

    accessKeyInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') handleAuth();
    });

    toggleVisibilityBtn?.addEventListener('click', () => {
        const isPassword = accessKeyInput.type === 'password';
        accessKeyInput.type = isPassword ? 'text' : 'password';
        toggleVisibilityBtn.innerHTML = isPassword ? '<i data-lucide="eye-off"></i>' : '<i data-lucide="eye"></i>';
        if (window.lucide) lucide.createIcons();
    });

    // Close on outside click
    passwordModal?.addEventListener('click', (e) => {
        if (e.target === passwordModal) closeAdminModal();
    });

    // Data Fetching
    const urlParams = new URLSearchParams(window.location.search);
    const studentId = urlParams.get('id');
    const students = JSON.parse(localStorage.getItem('students') || '[]');

    if (students.length === 0 || !studentId) {
        // Coaching is empty or no valid ID provided
        document.getElementById('profile-container')?.classList.add('hidden');
        document.getElementById('empty-coaching-view')?.classList.remove('hidden');
    } else {
        loadStudentData(studentId);
    }
}

function loadStudentData(id) {
    const profileContainer = document.getElementById('profile-container');
    const emptyView = document.getElementById('empty-coaching-view');
    const studentCard = document.getElementById('student-card');
    const statusText = document.getElementById('status-text');
    
    // Fetch from localStorage
    const students = JSON.parse(localStorage.getItem('students') || '[]');
    const attendance = JSON.parse(localStorage.getItem('attendance') || '[]');
    
    const student = students.find(s => s.id === id);
    
    if (!student) {
        profileContainer?.classList.add('hidden');
        emptyView?.classList.remove('hidden');
        return;
    }

    // Populate Data
    document.getElementById('student-name').textContent = student.name;
    document.getElementById('student-id').textContent = `#${student.id}`;
    document.getElementById('student-class').textContent = student.className || student.class || 'General';
    document.getElementById('student-rank').textContent = student.rank || 'Standard';
    
    if (student.photo) {
        document.getElementById('profile-photo').src = student.photo;
    } else {
        document.getElementById('profile-photo').src = `https://api.dicebear.com/7.x/avataaars/svg?seed=${student.name}`;
    }

    // Attendance Logic (Entry -> Exit)
    const today = new Date().toISOString().split('T')[0];
    const todayRecord = attendance.find(a => a.studentId === id && a.date === today);

    if (todayRecord && todayRecord.status !== 'reset') {
        studentCard.classList.add('present');
        statusText.textContent = todayRecord.status === 'present' ? 'Present' : 'Session Ended';
        
        document.getElementById('last-entry').textContent = todayRecord.entryTime || '--:--';
        document.getElementById('last-exit').textContent = todayRecord.exitTime || '--:--';
    } else {
        studentCard.classList.remove('present');
        statusText.textContent = 'Not Present';
        document.getElementById('last-entry').textContent = '--:--';
        document.getElementById('last-exit').textContent = '--:--';
    }

    // Calculate Total Attendance Percentage
    const studentAttendance = attendance.filter(a => a.studentId === id && (a.status === 'present' || a.status === 'exit'));
    const totalDays = 30; // 30 day cycle model
    const percentage = Math.min(100, Math.round((studentAttendance.length / totalDays) * 100));
    
    document.getElementById('attendance-percent').textContent = `${percentage}%`;

    // Generate QR Code
    const qrContainer = document.getElementById('qrcode');
    qrContainer.innerHTML = '';
    new QRCode(qrContainer, {
        text: id,
        width: 140,
        height: 140,
        colorDark : "#1e293b",
        colorLight : "#ffffff",
        correctLevel : QRCode.CorrectLevel.H
    });

    profileContainer?.classList.remove('hidden');
    emptyView?.classList.add('hidden');
    
    // Refresh Icons
    if (window.lucide) lucide.createIcons();
}
