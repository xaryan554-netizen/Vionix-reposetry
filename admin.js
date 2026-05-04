document.addEventListener('DOMContentLoaded', () => {
    initAdmin();
});

function initAdmin() {
    // 1. Data Context
    let students = JSON.parse(localStorage.getItem('students') || '[]');
    let attendance = JSON.parse(localStorage.getItem('attendance') || '[]');

    // 2. Elements
    const studentGrid = document.getElementById('student-cards-grid');
    const studentSearch = document.getElementById('student-search');
    const openModalBtn = document.getElementById('open-add-modal');
    const closeModalBtn = document.getElementById('close-student-modal');
    const studentModal = document.getElementById('student-modal');
    const studentForm = document.getElementById('student-form');
    const toastContainer = document.getElementById('toast-container');
    const themeToggle = document.getElementById('theme-toggle');
    const themeIcon = document.getElementById('theme-icon');
    
    // Scanner Elements
    const toggleScannerBtn = document.getElementById('toggle-scanner');
    const scanFeedback = document.getElementById('scan-feedback');
    let html5QrCode = null;
    let isScannerActive = false;

    // Camera Elements
    const startCameraBtn = document.getElementById('start-camera');
    const cameraContainer = document.getElementById('camera-container');
    const cameraStream = document.getElementById('camera-stream');
    const photoCanvas = document.getElementById('photo-canvas');
    const captureBtn = document.getElementById('capture-btn');
    const photoPreview = document.getElementById('form-photo-preview');
    let activeStream = null;

    // 3. Theme
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.body.className = `${savedTheme}-mode admin-page`;
    updateThemeIcon(savedTheme);

    themeToggle.addEventListener('click', () => {
        const isLight = document.body.classList.contains('light-mode');
        const newTheme = isLight ? 'dark' : 'light';
        document.body.className = `${newTheme}-mode admin-page`;
        localStorage.setItem('theme', newTheme);
        updateThemeIcon(newTheme);
    });

    function updateThemeIcon(theme) {
        themeIcon.setAttribute('data-lucide', theme === 'dark' ? 'sun' : 'moon');
        if (window.lucide) lucide.createIcons();
    }

    // 4. Student Management Logic
    const renderStudents = (filter = '') => {
        studentGrid.innerHTML = '';
        const today = new Date().toISOString().split('T')[0];
        
        const filtered = students.filter(s => 
            s.name.toLowerCase().includes(filter.toLowerCase()) || 
            s.id.toLowerCase().includes(filter.toLowerCase())
        );

        if (filtered.length === 0) {
            document.getElementById('admin-empty-state').classList.remove('hidden');
        } else {
            document.getElementById('admin-empty-state').classList.add('hidden');
            
            filtered.forEach(student => {
                // Determine if present today
                const todayRecord = attendance.find(a => a.studentId === student.id && a.date === today);
                const isPresent = todayRecord && todayRecord.status === 'present';
                
                const card = document.createElement('div');
                card.className = `student-admin-card ${isPresent ? 'present' : ''}`;
                card.innerHTML = `
                    <div class="card-photo-wrap">
                        <img src="${student.photo || `https://api.dicebear.com/7.x/avataaars/svg?seed=${student.name}`}" alt="${student.name}">
                        ${isPresent ? '<span class="present-pill">PRESENT</span>' : ''}
                    </div>
                    <div class="card-content">
                        <h4>${student.name}</h4>
                        <p class="card-id">ID: ${student.id}</p>
                        <p class="card-class">${student.className || 'General Class'}</p>
                        <div class="card-actions">
                            <button onclick="togglePresence('${student.id}')" class="btn-presence-toggle" title="Toggle Presence">
                                <i data-lucide="${isPresent ? 'x-circle' : 'check-circle'}"></i>
                            </button>
                            <button onclick="editStudent('${student.id}')" class="btn-edit-student">
                                <i data-lucide="edit-3"></i>
                            </button>
                            <button onclick="deleteStudent('${student.id}')" class="btn-delete-student">
                                <i data-lucide="trash-2"></i>
                            </button>
                        </div>
                    </div>
                `;
                studentGrid.appendChild(card);
            });
        }
        
        // Update mini stats
        document.getElementById('total-students').textContent = students.length;
        const presentCount = students.filter(s => {
            const rec = attendance.find(a => a.studentId === s.id && a.date === today);
            return rec && rec.status === 'present';
        }).length;
        document.getElementById('present-today').textContent = presentCount;

        if (window.lucide) lucide.createIcons();
    };

    // 5. Attendance Scanner Logic
    const handleScan = (decodedText) => {
        const student = students.find(s => s.id === decodedText);
        if (!student) {
            showToast('Student Not Found', 'error');
            return;
        }

        const today = new Date().toISOString().split('T')[0];
        const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        
        let todayRecords = attendance.filter(a => a.studentId === decodedText && a.date === today);
        
        if (todayRecords.length === 0) {
            // 1st Scan: Entry
            const newRecord = {
                studentId: decodedText,
                date: today,
                status: 'present',
                entryTime: now
            };
            attendance.push(newRecord);
            showToast(`${student.name} - Entry Marked`, 'success');
        } else if (todayRecords.length === 1 && todayRecords[0].status === 'present') {
            // 2nd Scan: Exit
            todayRecords[0].status = 'exit';
            todayRecords[0].exitTime = now;
            showToast(`${student.name} - Exit Marked`, 'info');
        } else {
            // 3rd Scan+: Blocked
            showToast(`${student.name} - Already Registered Today`, 'warning');
            return;
        }

        localStorage.setItem('attendance', JSON.stringify(attendance));
        renderStudents();
        
        // Visual feedback
        scanFeedback.textContent = `Success: ${student.name} recognized.`;
        scanFeedback.className = 'scan-feedback success';
        scanFeedback.classList.remove('hidden');
        setTimeout(() => scanFeedback.classList.add('hidden'), 3000);
    };

    toggleScannerBtn.addEventListener('click', () => {
        if (!isScannerActive) {
            document.getElementById('reader').classList.remove('hidden');
            html5QrCode = new Html5Qrcode("reader");
            html5QrCode.start(
                { facingMode: "environment" },
                { fps: 10, qrbox: { width: 250, height: 250 } },
                handleScan
            ).then(() => {
                isScannerActive = true;
                toggleScannerBtn.textContent = 'Stop Scanner';
                toggleScannerBtn.classList.add('active');
            }).catch(err => {
                showToast('Camera Access Error', 'error');
                console.error(err);
            });
        } else {
            html5QrCode.stop().then(() => {
                isScannerActive = false;
                toggleScannerBtn.textContent = 'Start Scanner';
                toggleScannerBtn.classList.remove('active');
                document.getElementById('reader').classList.add('hidden');
            });
        }
    });

    // 6. Camera Capture Logic
    startCameraBtn.addEventListener('click', async () => {
        try {
            activeStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
            cameraStream.srcObject = activeStream;
            cameraContainer.classList.remove('hidden');
            photoPreview.parentElement.classList.add('hidden');
        } catch (err) {
            showToast('Unable to access camera', 'error');
            console.error(err);
        }
    });

    captureBtn.addEventListener('click', () => {
        const context = photoCanvas.getContext('2d');
        photoCanvas.width = cameraStream.videoWidth;
        photoCanvas.height = cameraStream.videoHeight;
        context.drawImage(cameraStream, 0, 0, photoCanvas.width, photoCanvas.height);
        
        const photoData = photoCanvas.toDataURL('image/jpeg');
        photoPreview.src = photoData;
        
        // Stop camera
        activeStream.getTracks().forEach(track => track.stop());
        cameraContainer.classList.add('hidden');
        photoPreview.parentElement.classList.remove('hidden');
    });

    // 7. CRUD Operations
    studentForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const idInput = document.getElementById('form-id').value.trim();
        const existingStudentIdx = students.findIndex(s => s.id === idInput);
        const editId = document.getElementById('edit-id').value;

        // Validation for new IDs
        if (!editId && existingStudentIdx !== -1) {
            showToast('ID already exists!', 'error');
            return;
        }

        const studentData = {
            id: idInput,
            name: document.getElementById('form-name').value.trim(),
            className: document.getElementById('form-class').value.trim(),
            rank: document.getElementById('form-rank').value,
            photo: photoPreview.src
        };

        if (editId) {
            const idx = students.findIndex(s => s.id === editId);
            students[idx] = studentData;
            showToast('Profile Updated', 'success');
        } else {
            students.push(studentData);
            showToast('Student Added', 'success');
        }

        localStorage.setItem('students', JSON.stringify(students));
        studentModal.classList.add('hidden');
        renderStudents();
    });

    window.deleteStudent = (id) => {
        if (confirm('Are you sure you want to delete this student?')) {
            students = students.filter(s => s.id !== id);
            localStorage.setItem('students', JSON.stringify(students));
            renderStudents();
            showToast('Student Removed', 'error');
        }
    };

    window.editStudent = (id) => {
        const student = students.find(s => s.id === id);
        if (!student) return;

        document.getElementById('edit-id').value = student.id;
        document.getElementById('form-id').value = student.id;
        document.getElementById('form-name').value = student.name;
        document.getElementById('form-class').value = student.className || '';
        document.getElementById('form-rank').value = student.rank || 'Standard';
        photoPreview.src = student.photo || '';
        
        document.getElementById('modal-title').textContent = 'Edit Profile';
        studentModal.classList.remove('hidden');
    };

    window.togglePresence = (id) => {
        const today = new Date().toISOString().split('T')[0];
        const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        
        const existingIdx = attendance.findIndex(a => a.studentId === id && a.date === today);
        
        if (existingIdx !== -1) {
            // Remove presence (Reset)
            attendance.splice(existingIdx, 1);
            showToast('Presence Removed', 'info');
        } else {
            // Mark present
            attendance.push({
                studentId: id,
                date: today,
                status: 'present',
                entryTime: now
            });
            showToast('Marked Present', 'success');
        }
        
        localStorage.setItem('attendance', JSON.stringify(attendance));
        renderStudents();
    };

    // UI Helpers
    openModalBtn.addEventListener('click', () => {
        studentForm.reset();
        document.getElementById('edit-id').value = '';
        document.getElementById('modal-title').textContent = 'New Student';
        photoPreview.src = 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + Math.random();
        studentModal.classList.remove('hidden');
    });

    closeModalBtn.addEventListener('click', () => {
        if (activeStream) activeStream.getTracks().forEach(track => track.stop());
        studentModal.classList.add('hidden');
    });

    studentSearch.addEventListener('input', (e) => {
        renderStudents(e.target.value);
    });

    function showToast(msg, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `<span>${msg}</span>`;
        toastContainer.appendChild(toast);
        setTimeout(() => toast.remove(), 3000);
    }

    // Initial Render
    renderStudents();
}
