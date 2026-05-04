import React, { useState, useEffect, useRef } from 'react';
import { 
  Users, 
  Plus, 
  QrCode, 
  Scan, 
  Settings, 
  Trash2, 
  Edit3, 
  Search, 
  Camera, 
  X, 
  ChevronRight, 
  CheckCircle2, 
  Clock, 
  LogOut, 
  ShieldCheck,
  Moon,
  Sun,
  Award,
  Video,
  Download,
  CreditCard,
  Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';
import { Html5Qrcode } from 'html5-qrcode';
import confetti from 'canvas-confetti';
import * as htmlToImage from 'html-to-image';
import { 
  collection, 
  onSnapshot, 
  setDoc, 
  doc, 
  deleteDoc, 
  query, 
  where,
  getDocs
} from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from './lib/firebase';

// --- Types ---
interface Student {
  id: string;
  code: string;
  name: string;
  studentClass: string;
  photo?: string;
  rank: number;
  isRegistered?: boolean;
}

interface AttendanceLog {
  id: string;
  studentId: string;
  date: string;
  entryTime: string;
  exitTime?: string;
  status: 'PRESENT' | 'EXITED' | 'BLOCKED';
}

// --- ID Card Template (Hidden or Overlay) ---
const IDCardTemplate = ({ student, isDark, idPrefix }: { student: Student, isDark: boolean, idPrefix: string }) => {
  return (
    <div 
      id={`${idPrefix}-${student.id}`}
      className={`w-[450px] h-[280px] p-6 rounded-[32px] border relative overflow-hidden flex flex-col justify-between ${
        isDark 
        ? 'bg-slate-900 border-slate-700 text-white shadow-2xl' 
        : 'bg-white border-gray-100 text-gray-900 shadow-xl'
      }`}
      style={{ 
        backgroundImage: isDark 
          ? 'radial-gradient(circle at top right, rgba(79, 70, 229, 0.15), transparent)' 
          : 'radial-gradient(circle at top right, rgba(79, 70, 229, 0.05), transparent)' 
      }}
    >
      {/* Background Accent */}
      <div className={`absolute -right-12 -top-12 w-48 h-48 rounded-full blur-[80px] ${isDark ? 'bg-indigo-500/20' : 'bg-indigo-500/10'}`} />
      
      {/* Header */}
      <div className="flex items-center justify-between relative z-10">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white shadow-lg">
            <Award size={18} />
          </div>
          <h2 className="text-lg font-black tracking-tight uppercase">MCC <span className="text-indigo-600">x</span> Vionix</h2>
        </div>
        <span className={`text-[8px] font-black uppercase tracking-[0.2em] px-2 py-1 rounded-full ${isDark ? 'bg-slate-800 text-slate-400' : 'bg-gray-100 text-gray-400'}`}>Official ID</span>
      </div>

      {/* Main Content */}
      <div className="flex gap-6 mt-4 relative z-10">
        <div className={`w-28 h-28 rounded-2xl overflow-hidden border-2 flex-shrink-0 ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-gray-50 border-gray-100'}`}>
          {student.photo ? (
            <img src={student.photo} alt={student.name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-gray-400">
              <Users size={32} />
            </div>
          )}
        </div>
        
        <div className="flex-1 min-w-0 text-left">
          <h3 className="text-xl font-black truncate mb-1 leading-tight">{student.name}</h3>
          
          <div className="space-y-4">
            <div className="flex items-center gap-2 font-mono text-[10px] tracking-tight">
              <span className="opacity-50">UID:</span>
              <span className="font-bold text-indigo-500">{student.code}</span>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-[7px] font-black uppercase tracking-widest block opacity-40 mb-0.5 text-left">Class</span>
                <span className="text-[12px] font-bold block text-left">{student.studentClass}</span>
              </div>
              <div>
                <span className="text-[7px] font-black uppercase tracking-widest block opacity-40 mb-0.5 text-left">Rank</span>
                <span className="text-[12px] font-bold block text-left">#{student.rank}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-end justify-between relative z-10 pt-4 border-t border-dashed border-gray-200 dark:border-slate-800">
        <div className="flex flex-col text-left">
          <span className="text-[9px] font-black uppercase text-indigo-600 mb-0.5">Authorized Pupil</span>
          <span className="text-[7px] font-medium opacity-50">Academic Excellence Initiative</span>
        </div>
        <div className={`p-1.5 rounded-lg ${isDark ? 'bg-white shadow-sm' : 'bg-gray-50'}`}>
          <QRCodeSVG value={student.code} size={40} level="H" bgColor={isDark ? "#ffffff" : "#f9fafb"}  />
        </div>
      </div>
    </div>
  );
};

// --- App Component ---
export default function App() {
  const [view, setView] = useState<'dashboard' | 'admin'>('dashboard');
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<AttendanceLog[]>([]);
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [password, setPassword] = useState('');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<{type: 'success' | 'error' | 'info', message: string} | null>(null);
  const [generatedStudent, setGeneratedStudent] = useState<Student | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);

  // Stats
  const totalStudents = students.length;
  const presentToday = attendance.filter(log => log.date === new Date().toISOString().split('T')[0] && (log.status === 'PRESENT' || log.status === 'EXITED')).length;

  // Initialize Firebase Listeners
  useEffect(() => {
    // Dark Mode from localStorage
    const savedDarkMode = localStorage.getItem('mcc_dark_mode');
    if (savedDarkMode === 'true') setIsDarkMode(true);

    // Students Listener
    const studentsUnsubscribe = onSnapshot(collection(db, 'students'), (snapshot) => {
      const studentData = snapshot.docs.map(doc => doc.data() as Student);
      // Sort by rank ascending
      const sorted = studentData.sort((a, b) => a.rank - b.rank);
      setStudents(sorted);
      setIsLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'students');
    });

    // Attendance Listener
    const attendanceUnsubscribe = onSnapshot(collection(db, 'attendance'), (snapshot) => {
      const attendanceData = snapshot.docs.map(doc => doc.data() as AttendanceLog);
      setAttendance(attendanceData);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'attendance');
    });

    return () => {
      studentsUnsubscribe();
      attendanceUnsubscribe();
    };
  }, []);

  // Sync dark mode to localStorage
  useEffect(() => {
    localStorage.setItem('mcc_dark_mode', isDarkMode.toString());
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // Auth Handling
  const handleAdminAuth = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === 'vionix-mcc.key') {
      setIsAdminMode(true);
      setShowPasswordModal(false);
      setPassword('');
      setView('admin');
    } else {
      alert('Incorrect Password!');
    }
  };

  const handleLogout = () => {
    setIsAdminMode(false);
    setView('dashboard');
  };

  // Student Actions
  const addStudent = async (student: Student) => {
    try {
      await setDoc(doc(db, 'students', student.id), student);
      setGeneratedStudent(student);
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 }
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `students/${student.id}`);
    }
  };

  const updateStudent = async (student: Student) => {
    try {
      await setDoc(doc(db, 'students', student.id), student);
      setEditingStudent(null);
      setShowAddModal(false);
      confetti({
        particleCount: 50,
        spread: 50,
        origin: { y: 0.6 }
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `students/${student.id}`);
    }
  };

  const deleteStudent = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this student?')) {
      try {
        setIsLoading(true);
        await deleteDoc(doc(db, 'students', id));
        
        // Cleanup attendance logs
        const q = query(collection(db, 'attendance'), where('studentId', '==', id));
        const snapshots = await getDocs(q);
        const deletePromises = snapshots.docs.map(d => deleteDoc(doc(db, 'attendance', d.id)));
        await Promise.all(deletePromises);
        
        setIsLoading(false);
        alert('Student deleted successfully');
      } catch (error) {
        setIsLoading(false);
        handleFirestoreError(error, OperationType.DELETE, `students/${id}`);
      }
    }
  };

  const downloadIDCard = async (studentId: string, prefix: string) => {
    const element = document.getElementById(`${prefix}-${studentId}`);
    if (element) {
      try {
        // Wait a bit for the element to be fully rendered
        await new Promise(resolve => setTimeout(resolve, 100));
        const dataUrl = await htmlToImage.toPng(element, { 
          quality: 1.0,
          pixelRatio: 2, // Higher quality
          backgroundColor: isDarkMode ? '#0f172a' : '#ffffff' 
        });
        const link = document.createElement('a');
        link.download = `MCC_ID_${studentId}.png`;
        link.href = dataUrl;
        link.click();
      } catch (err) {
        console.error("ID Card download failed:", err);
        alert("Failed to generate ID Card image.");
      }
    }
  };

  // Attendance Logic
  const handleScan = async (studentCode: string) => {
    const student = students.find(s => s.code === studentCode);
    if (!student) {
      setScanResult({ type: 'error', message: "Invalid Student ID" });
      return;
    }

    const today = new Date().toISOString().split('T')[0];
    const now = new Date().toLocaleTimeString();
    
    // Find today's log for this student
    const existingLog = attendance.find(log => log.studentId === student.id && log.date === today);

    try {
      if (!existingLog) {
        // 1st Scan: Entry
        const newLogId = crypto.randomUUID();
        const newLog: AttendanceLog = {
          id: newLogId,
          studentId: student.id,
          date: today,
          entryTime: now,
          status: 'PRESENT'
        };
        await setDoc(doc(db, 'attendance', newLogId), newLog);
        setScanResult({ type: 'success', message: `Welcome ${student.name}! Entry Recorded.` });
        confetti({ particleCount: 30, spread: 60 });
      } else {
        if (existingLog.status === 'PRESENT') {
          // 2nd Scan: Exit
          await setDoc(doc(db, 'attendance', existingLog.id), {
            ...existingLog,
            exitTime: now,
            status: 'EXITED'
          });
          setScanResult({ type: 'info', message: `Goodbye ${student.name}! Exit Recorded.` });
        } else {
          // 3rd Scan: Blocked
          setScanResult({ type: 'error', message: "Already Registered! Attendance for today is completed." });
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'attendance');
    }
  };

  const manualToggleAttendance = async (studentId: string) => {
    const today = new Date().toISOString().split('T')[0];
    const log = attendance.find(l => l.studentId === studentId && l.date === today);
    
    try {
      if (!log) {
        const newLogId = crypto.randomUUID();
        const newLog: AttendanceLog = {
          id: newLogId,
          studentId: studentId,
          date: today,
          entryTime: new Date().toLocaleTimeString(),
          status: 'PRESENT'
        };
        await setDoc(doc(db, 'attendance', newLogId), newLog);
      } else {
        await deleteDoc(doc(db, 'attendance', log.id));
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'attendance');
    }
  };

  // Filtered Students
  const filteredStudents = students.filter(s => 
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    s.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.studentClass.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-950 font-sans transition-colors duration-300">
      {/* Navbar */}
      <nav className="sticky top-0 z-40 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-gray-100 dark:border-slate-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-500/20">
            < Award size={24} />
          </div>
          <div className="text-left">
            <h1 className="text-xl font-black text-gray-900 dark:text-white tracking-tight uppercase">MCC <span className="text-indigo-600">x</span> Vionix</h1>
            <p className="text-[10px] font-bold text-gray-400 dark:text-slate-500 tracking-widest uppercase mb-[-2px]">Academy Portal</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button 
            onClick={() => setIsDarkMode(!isDarkMode)}
            className="p-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-500 dark:text-slate-400 transition-colors"
          >
            {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          
          {!isAdminMode ? (
            <button 
              onClick={() => setShowPasswordModal(true)}
              className="p-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-500 dark:text-slate-400 transition-colors"
            >
              <ShieldCheck size={20} />
            </button>
          ) : (
            <button 
              onClick={handleLogout}
              className="flex items-center gap-2 px-4 py-2.5 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-xl font-bold text-sm hover:bg-red-100 transition-all"
            >
              <LogOut size={16} />
              Logout
            </button>
          )}
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-8 relative">
        {isLoading && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-gray-50/50 dark:bg-slate-950/50 backdrop-blur-sm rounded-[40px]">
            <div className="flex flex-col items-center gap-4">
              <Loader2 className="w-12 h-12 text-indigo-600 animate-spin" />
              <p className="text-gray-500 font-bold tracking-widest uppercase text-xs">Syncing Real-time Data...</p>
            </div>
          </div>
        )}
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div className="text-left">
            <h2 className="text-4xl font-black text-gray-900 dark:text-white mb-2 leading-tight">
              {view === 'dashboard' ? "Student Dashboard" : "Operations Center"}
            </h2>
            <p className="text-gray-500 dark:text-slate-400 font-medium text-lg">
              {view === 'dashboard' ? "Managing the next generation of athletic excellence." : "Staff administrative control and attendance management."}
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex flex-col items-end">
              <span className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest mb-1">Live Status</span>
              <div className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-2xl shadow-sm">
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-sm font-bold text-gray-700 dark:text-slate-300">{presentToday} Students Present</span>
              </div>
            </div>
            {isAdminMode && (
              <button 
                onClick={() => setShowAddModal(true)}
                className="flex items-center gap-2 px-6 py-4 bg-indigo-600 text-white rounded-2xl font-bold shadow-xl shadow-indigo-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all"
              >
                <Plus size={20} />
                Add Student
              </button>
            )}
          </div>
        </div>

        {/* Dashboard Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main List */}
          <div className="lg:col-span-2 space-y-6">
            <div className="flex items-center gap-4 bg-white dark:bg-slate-900 p-2 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm transition-all focus-within:ring-2 focus-within:ring-indigo-500/20">
              <div className="p-3 text-gray-400">
                <Search size={22} />
              </div>
              <input 
                type="text" 
                placeholder="Search students by name, ID or class..."
                className="flex-1 bg-transparent border-none outline-none text-gray-950 dark:text-white font-medium placeholder:text-gray-400"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <AnimatePresence mode='popLayout'>
                {filteredStudents.length > 0 ? (
                  filteredStudents.map((student, index) => {
                    const isPresentToday = attendance.some(a => a.studentId === student.id && a.date === new Date().toISOString().split('T')[0] && (a.status === 'PRESENT' || a.status === 'EXITED'));
                    const isTopRank = student.rank === 1;
                    
                    return (
                      <motion.div
                        key={student.id}
                        layout
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className={`group relative p-6 rounded-[32px] border transition-all duration-500 ${
                          isTopRank
                          ? 'bg-gradient-to-br from-amber-50 to-white dark:from-amber-950/20 dark:to-slate-900 border-amber-200 dark:border-amber-800 shadow-xl shadow-amber-500/10'
                          : isPresentToday 
                          ? 'golden-glow' 
                          : 'bg-white dark:bg-slate-900 border-gray-100 dark:border-slate-800 hover:border-gray-200 dark:hover:border-slate-700 shadow-sm'
                        }`}
                      >
                        {/* Hidden ID Card for Capture */}
                        <div className="fixed -left-[2000px] top-0 pointer-events-none opacity-0">
                          <IDCardTemplate student={student} isDark={isDarkMode} idPrefix="id-card-list" />
                        </div>

                        {isTopRank && (
                          <div className="absolute -top-3 -right-3 px-4 py-1.5 bg-amber-500 text-white rounded-full text-[10px] font-black uppercase tracking-widest shadow-lg shadow-amber-500/40 z-10 animate-bounce">
                            Elite Rank #1
                          </div>
                        )}

                        <div className="flex justify-between items-start mb-6">
                          <div className={`p-1 bg-white dark:bg-slate-800 rounded-2xl shadow-lg ring-4 overflow-hidden w-24 h-24 ${isTopRank ? 'ring-amber-500/20' : 'ring-gray-50 dark:ring-slate-950'}`}>
                            {student.photo ? (
                              <img src={student.photo} alt={student.name} className="w-full h-full object-cover rounded-xl" />
                            ) : (
                              <div className="w-full h-full bg-gray-100 dark:bg-slate-700 flex items-center justify-center text-gray-400">
                                <Users size={32} />
                              </div>
                            )}
                          </div>
                          <div className="text-right">
                            <span className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest block mb-1">Rank</span>
                            <div className="flex items-center gap-1 justify-end">
                              < Award className={isTopRank ? "text-amber-500" : "text-slate-400"} size={16} />
                              <span className={`text-2xl font-black ${isTopRank ? 'text-amber-600 dark:text-amber-400' : 'text-gray-900 dark:text-white'}`}>#{student.rank}</span>
                            </div>
                          </div>
                        </div>

                        <div className="mb-6 text-left">
                           <div className="flex items-center gap-2 mb-1">
                             <h3 className="text-2xl font-black text-gray-900 dark:text-white truncate">{student.name}</h3>
                             {isPresentToday && (
                               <span className="px-2 py-0.5 bg-indigo-500 text-white text-[10px] font-black rounded-lg uppercase tracking-tight">Present</span>
                             )}
                           </div>
                           <div className="flex items-center gap-2 text-indigo-500 dark:text-indigo-400 font-mono text-sm tracking-tight">
                             <span className="opacity-50">UID:</span>
                             <span className="font-bold">{student.code}</span>
                             <span className="mx-1 opacity-20">|</span>
                             <span className="opacity-50 text-[10px]">CLASS:</span>
                             <span className="font-bold uppercase tracking-wider text-[10px]">{student.studentClass}</span>
                           </div>
                        </div>

                        <div className="flex items-center justify-between pt-6 border-t border-gray-100 dark:border-slate-800">
                          <div className="flex gap-2">
                             {isAdminMode ? (
                               <>
                                 <button 
                                   onClick={() => {
                                     setEditingStudent(student);
                                     setShowAddModal(true);
                                   }}
                                   className="p-3 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 rounded-2xl hover:bg-indigo-100 transition-colors"
                                   title="Edit Profile"
                                 >
                                   <Edit3 size={18} />
                                 </button>
                                 <button 
                                   onClick={(e) => {
                                     e.stopPropagation();
                                     deleteStudent(student.id);
                                   }}
                                   className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-2xl hover:bg-red-100 transition-colors"
                                   title="Delete Student"
                                 >
                                   <Trash2 size={18} />
                                 </button>
                                 <button 
                                   onClick={() => manualToggleAttendance(student.id)}
                                   className={`flex items-center gap-2 px-4 py-3 rounded-2xl font-bold text-sm transition-all ${
                                     isPresentToday 
                                     ? 'bg-amber-100 text-amber-700 hover:bg-amber-200' 
                                     : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-900/20 dark:text-indigo-400'
                                   }`}
                                 >
                                   {isPresentToday ? "Remove" : "Mark"}
                                 </button>
                               </>
                             ) : (
                               <button 
                                 onClick={() => downloadIDCard(student.id, "id-card-list")}
                                 className="flex items-center gap-2 px-4 py-3 bg-gray-50 dark:bg-slate-800 text-gray-600 dark:text-slate-400 rounded-2xl hover:bg-gray-100 transition-colors font-bold text-xs"
                               >
                                 <Download size={14} />
                                 Download ID
                               </button>
                             )}
                          </div>
                          
                          <div className="p-2 bg-gray-50 dark:bg-slate-800 rounded-xl group-hover:bg-white dark:group-hover:bg-slate-700 transition-colors border border-transparent group-hover:border-gray-100 dark:group-hover:border-slate-600">
                            <QRCodeSVG value={student.code} size={40} level="H" />
                          </div>
                        </div>
                      </motion.div>
                    );
                  })
                ) : (
                  <div className="col-span-full py-20 text-center border-2 border-dashed border-gray-200 dark:border-slate-800 rounded-[40px]">
                    <p className="text-gray-400 font-bold tracking-widest uppercase text-sm">No Students Found</p>
                  </div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Right Sidebar */}
          <div className="space-y-8">
            {/* Quick Scan Card - ONLY FOR ADMIN */}
            {isAdminMode && (
              <div className="bg-indigo-600 rounded-[40px] p-8 text-white shadow-2xl shadow-indigo-500/40 relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-48 h-48 bg-white/10 rounded-full blur-3xl -translate-y-24 translate-x-12" />
                <div className="relative z-10 text-left">
                  <div className="w-16 h-16 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center mb-6">
                    <QrCode size={32} />
                  </div>
                  <h3 className="text-3xl font-black mb-2 tracking-tight">QR Scanner</h3>
                  <p className="text-indigo-100 font-medium mb-8 leading-relaxed">Swift attendance tracking. Auto-detects Entry, Exit or Repetition.</p>
                  <button 
                    onClick={() => setScanning(!scanning)}
                    className="w-full py-4 bg-white text-indigo-600 rounded-2xl font-black text-lg hover:shadow-lg hover:-translate-y-1 active:translate-y-0 transition-all flex items-center justify-center gap-2"
                  >
                    <Scan size={24} />
                    {scanning ? "Stop Global Scan" : "Launch Smart Scan"}
                  </button>
                </div>
              </div>
            )}

            {/* Attendance Feed */}
            <div className="bg-white dark:bg-slate-900 rounded-[40px] p-8 border border-gray-100 dark:border-slate-800 shadow-sm relative overflow-hidden">
               <div className="flex items-center justify-between mb-8">
                 <h3 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">Live Feed</h3>
                 <span className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">Today</span>
               </div>

               <div className="space-y-6 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                 {attendance.filter(log => log.date === new Date().toISOString().split('T')[0]).length > 0 ? (
                    [...attendance]
                      .filter(log => log.date === new Date().toISOString().split('T')[0])
                      .reverse()
                      .map((log) => {
                        const student = students.find(s => s.id === log.studentId);
                        return (
                          <div key={log.id} className="flex items-start gap-4">
                            <div className="w-10 h-10 bg-gray-50 dark:bg-slate-800 rounded-xl flex-shrink-0 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                              {log.status === 'PRESENT' ? <CheckCircle2 size={20} /> : <Clock size={20} />}
                            </div>
                            <div className="flex-1 min-w-0 text-left">
                               <p className="text-sm font-bold text-gray-900 dark:text-white truncate">{student?.name || "Unknown Pupil"}</p>
                               <p className="text-xs font-medium text-gray-500 dark:text-slate-400">
                                 {log.status === 'PRESENT' ? `Checked in at ${log.entryTime}` : `Checked out at ${log.exitTime}`}
                               </p>
                            </div>
                          </div>
                        );
                      })
                 ) : (
                   <div className="text-center py-10 opacity-30 select-none">
                     <p className="font-bold text-sm tracking-widest uppercase text-gray-400">Waiting for activity...</p>
                   </div>
                 )}
               </div>
            </div>
          </div>
        </div>
      </main>

      {/* QR Scanner Overlay */}
      <AnimatePresence>
        {scanning && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-slate-950/95 backdrop-blur-2xl"
          >
            <div className="w-full max-w-lg">
              <div className="flex justify-between items-center mb-8">
                <h3 className="text-3xl font-black text-white">System Scanning...</h3>
                <button 
                  onClick={() => {
                    setScanning(false);
                    setScanResult(null);
                  }}
                  className="p-3 bg-white/10 hover:bg-white/20 text-white rounded-full transition-colors"
                >
                  <X size={28} />
                </button>
              </div>

              <div className="relative">
                <Scanner onResult={(code) => handleScan(code)} />
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                   <div className="w-64 h-64 border-2 border-white/30 rounded-[40px] relative">
                      <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-indigo-400 rounded-tl-2xl" />
                      <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-indigo-400 rounded-tr-2xl" />
                      <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-indigo-400 rounded-bl-2xl" />
                      <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-indigo-400 rounded-tr-2xl" />
                      <div className="absolute inset-x-8 top-1/2 -translate-y-1/2 h-0.5 bg-indigo-400/50 animate-scan-line" />
                   </div>
                </div>
              </div>

              <AnimatePresence>
                {scanResult && (
                  <motion.div 
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    className={`mt-8 p-6 rounded-3xl border-2 flex items-center gap-4 ${
                      scanResult.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' :
                      scanResult.type === 'error' ? 'bg-red-500/10 border-red-500/20 text-red-500' :
                      'bg-indigo-500/10 border-indigo-500/20 text-indigo-400'
                    }`}
                  >
                    <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center flex-shrink-0">
                      {scanResult.type === 'success' ? <CheckCircle2 size={24} /> : scanResult.type === 'error' ? <X size={24} /> : <Clock size={24} />}
                    </div>
                    <div className="text-left">
                      <p className="font-bold text-lg">{scanResult.message}</p>
                      <button 
                        onClick={() => setScanResult(null)}
                        className="text-xs font-black uppercase tracking-widest mt-1 opacity-70 underline"
                      >
                        Dismiss
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Password Modal */}
      <AnimatePresence>
        {showPasswordModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-slate-950/60 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-white dark:bg-slate-900 w-full max-md p-8 rounded-[40px] shadow-2xl relative"
            >
              <button onClick={() => setShowPasswordModal(false)} className="absolute top-6 right-6 p-2 text-gray-400 hover:text-gray-900 transition-colors">
                <X size={24} />
              </button>
              <div className="w-16 h-16 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mb-6">
                <ShieldCheck size={32} />
              </div>
              <h3 className="text-3xl font-black text-gray-900 dark:text-white mb-2 text-left">Staff Access</h3>
              <p className="text-gray-500 dark:text-slate-400 font-medium mb-8 text-left">Enter administrative key to unlock portal.</p>
              
              <form onSubmit={handleAdminAuth}>
                <input 
                  type="password" 
                  autoFocus
                  placeholder="Password Key"
                  className="w-full px-6 py-4 bg-gray-50 dark:bg-slate-800 border-2 border-gray-100 dark:border-slate-800 rounded-2xl text-lg font-bold outline-none focus:border-indigo-500 transition-all text-gray-900 dark:text-white mb-6"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button 
                  type="submit"
                  className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black text-lg shadow-xl shadow-indigo-500/20 hover:shadow-indigo-500/40 hover:-translate-y-1 active:translate-y-0 transition-all"
                >
                  Verify Access
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add Student Modal */}
      <AnimatePresence>
        {showAddModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-slate-950/60 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ y: 50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="bg-white dark:bg-slate-900 w-full max-w-2xl p-10 rounded-[48px] shadow-2xl relative overflow-y-auto max-h-[90vh]"
            >
              <button 
                onClick={() => {
                  setShowAddModal(false);
                  setGeneratedStudent(null);
                  setEditingStudent(null);
                }} 
                className="absolute top-8 right-8 p-2 text-gray-400 hover:text-gray-900 transition-colors"
                title="Close"
              >
                <X size={28} />
              </button>
              
              {!generatedStudent ? (
                <>
                  <div className="flex items-center gap-4 mb-10 text-left">
                    <div className="w-14 h-14 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 rounded-2xl flex items-center justify-center">
                      {editingStudent ? <Edit3 size={32} /> : <Plus size={32} />}
                    </div>
                    <div>
                      <h3 className="text-3xl font-black text-gray-900 dark:text-white">{editingStudent ? "Edit Profile" : "New Enrollment"}</h3>
                      <p className="text-gray-500 dark:text-slate-400 font-medium">{editingStudent ? "Update student records and rank." : "Add a new student to the MCC registry."}</p>
                    </div>
                  </div>

                  <AddStudentForm 
                    students={students}
                    initialData={editingStudent || undefined}
                    onAdd={(s) => {
                      if (editingStudent) {
                        updateStudent(s);
                      } else {
                        addStudent(s);
                      }
                    }} 
                  />
                </>
              ) : (
                <div className="flex flex-col items-center py-6">
                  <div className="w-16 h-16 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 rounded-2xl flex items-center justify-center mb-6">
                    <CheckCircle2 size={32} />
                  </div>
                  <h3 className="text-3xl font-black text-gray-900 dark:text-white mb-2">Enrollment Success</h3>
                  <p className="text-gray-500 dark:text-slate-400 font-medium mb-12">Student has been registered. ID Card is ready.</p>

                  {/* ID Card Display with unique prefix for distinct DOM instance */}
                  <div className="mb-12 ring-8 ring-gray-100 dark:ring-slate-800 rounded-[36px] overflow-hidden shadow-2xl">
                    <IDCardTemplate student={generatedStudent} isDark={isDarkMode} idPrefix="id-card-success" />
                  </div>

                  <div className="flex w-full gap-4">
                    <button 
                      onClick={() => downloadIDCard(generatedStudent.id, "id-card-success")}
                      className="flex-1 py-4 bg-indigo-600 text-white rounded-2xl font-black text-lg flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-[0.98] transition-all shadow-xl shadow-indigo-500/20"
                    >
                      <Download size={20} />
                      Download Image
                    </button>
                    <button 
                      onClick={() => {
                        setShowAddModal(false);
                        setGeneratedStudent(null);
                        setEditingStudent(null);
                      }}
                      className="flex-1 py-4 bg-gray-100 dark:bg-slate-800 text-gray-900 dark:text-white rounded-2xl font-black text-lg hover:bg-gray-200 dark:hover:bg-slate-700 transition-all"
                    >
                      Return to Dashboard
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <style>{`
        @keyframes scan-line {
          0% { top: 20%; opacity: 0; }
          50% { opacity: 1; }
          100% { top: 80%; opacity: 0; }
        }
        .animate-scan-line {
          animation: scan-line 2s cubic-bezier(0.4, 0, 0.2, 1) infinite;
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 5px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #e2e8f0;
          border-radius: 10px;
        }
        .dark .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #1e293b;
        }
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
      `}</style>
    </div>
  );
}

// --- Scanner Component ---
function Scanner({ onResult }: { onResult: (res: string) => void }) {
  const [error, setError] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  useEffect(() => {
    const scannerId = "reader";
    const scanner = new Html5Qrcode(scannerId);
    scannerRef.current = scanner;
    
    let isMounted = true;

    const startScanner = async () => {
      try {
        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 250, height: 250 },
          },
          (decodedText) => {
            if (isMounted) onResult(decodedText);
          },
          () => {
            // Background scan failure (failed to find QR in frame), ignore
          }
        );
      } catch (err: any) {
        console.error("Scanner failed:", err);
        if (isMounted) {
          setError(err?.message || "Failed to start camera. Please check permissions.");
        }
      }
    };

    startScanner();

    return () => {
      isMounted = false;
      if (scanner.isScanning) {
        scanner.stop().catch(err => {
          console.warn("Scan stop error:", err);
        });
      }
    };
  }, [onResult]);

  return (
    <div className="relative w-full aspect-video bg-slate-900 rounded-[40px] overflow-hidden border-8 border-white/10 shadow-2xl">
      <div id="reader" className="w-full h-full" />
      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center bg-slate-900/90 backdrop-blur-sm">
          <div className="p-4 bg-red-500/20 text-red-500 rounded-full mb-4">
            <Video size={48} />
          </div>
          <p className="text-white font-bold mb-2">Camera Error</p>
          <p className="text-slate-400 text-sm max-w-xs">{error}</p>
        </div>
      )}
    </div>
  );
}

// --- Add Student Form Component ---
function AddStudentForm({ onAdd, students, initialData }: { onAdd: (s: Student) => void, students: Student[], initialData?: Student }) {
  const [name, setName] = useState(initialData?.name || '');
  const [code, setCode] = useState(initialData?.code || '');
  const [studentClass, setStudentClass] = useState(initialData?.studentClass || '');
  const [rank, setRank] = useState<number>(initialData?.rank || 1);
  const [photo, setPhoto] = useState<string | null>(initialData?.photo || null);
  const [takingPhoto, setTakingPhoto] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const startCamera = async () => {
    setTakingPhoto(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch (err) {
      alert("Camera Access Denied");
      setTakingPhoto(false);
    }
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) {
        // High res capture
        canvasRef.current.width = videoRef.current.videoWidth;
        canvasRef.current.height = videoRef.current.videoHeight;
        ctx.scale(-1, 1);
        ctx.drawImage(videoRef.current, -canvasRef.current.width, 0);
        setPhoto(canvasRef.current.toDataURL('image/jpeg', 0.9));
        stopCamera();
      }
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
    }
    setTakingPhoto(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !code || !studentClass) return alert("Fill all fields");
    
    // Check for unique ID, but ignore if we are editing the same student
    if (!initialData && students.some(s => s.code === code)) {
      alert("This Student ID is already registered!");
      return;
    }
    
    onAdd({
      id: initialData?.id || crypto.randomUUID(),
      name,
      code,
      studentClass,
      photo: photo || undefined,
      rank: Number(rank),
      isRegistered: true
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <div className="flex flex-col md:flex-row items-center gap-10">
        <div className="relative group">
          <div className="w-48 h-48 bg-gray-50 dark:bg-slate-800 rounded-[40px] flex items-center justify-center overflow-hidden border-2 border-dashed border-gray-200 dark:border-slate-700 transition-all focus-within:border-indigo-500">
            {photo ? (
              <img src={photo} alt="Preview" className="w-full h-full object-cover" />
            ) : takingPhoto ? (
              <video ref={videoRef} className="w-full h-full object-cover scale-x-[-1]" />
            ) : (
              <Camera size={48} className="text-gray-300" />
            )}
          </div>
          
          <div className="mt-4 flex justify-center gap-2">
            {!takingPhoto ? (
               <button 
                type="button" 
                onClick={startCamera}
                className="px-4 py-2 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 rounded-xl text-sm font-bold flex items-center gap-2 hover:bg-indigo-100 transition-colors"
               >
                 <Video size={16} />
                 {photo ? "Change Photo" : "Take Photo"}
               </button>
            ) : (
               <button 
                type="button" 
                onClick={capturePhoto}
                className="px-4 py-2 bg-emerald-500 text-white rounded-xl text-sm font-bold flex items-center gap-2 shadow-lg shadow-emerald-500/20"
               >
                 <Camera size={16} />
                 Capture
               </button>
            )}
          </div>
          <canvas ref={canvasRef} className="hidden" />
        </div>

        <div className="flex-1 space-y-6 w-full text-left">
           <div>
             <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-slate-500 mb-2 block ml-1">Full Name</label>
             <input 
              required
              className="w-full px-6 py-4 bg-gray-50 dark:bg-slate-800 border-2 border-gray-100 dark:border-slate-800 rounded-2xl font-bold outline-none focus:border-indigo-500 text-gray-900 dark:text-white transition-all placeholder:text-gray-300"
              placeholder="e.g. John Smith"
              value={name}
              onChange={(e) => setName(e.target.value)}
             />
           </div>
           
           <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-slate-500 mb-2 block ml-1">Student ID</label>
                <input 
                  required
                  disabled={!!initialData}
                  className={`w-full px-6 py-4 bg-gray-50 dark:bg-slate-800 border-2 border-gray-100 dark:border-slate-800 rounded-2xl font-bold outline-none focus:border-indigo-500 text-gray-900 dark:text-white transition-all placeholder:text-gray-300 ${initialData ? 'opacity-50 cursor-not-allowed' : ''}`}
                  placeholder="e.g. V-101"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </div>
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-slate-500 mb-2 block ml-1">Class</label>
                <input 
                  required
                  className="w-full px-6 py-4 bg-gray-50 dark:bg-slate-800 border-2 border-gray-100 dark:border-slate-800 rounded-2xl font-bold outline-none focus:border-indigo-500 text-gray-900 dark:text-white transition-all placeholder:text-gray-300"
                  placeholder="e.g. Advanced"
                  value={studentClass}
                  onChange={(e) => setStudentClass(e.target.value)}
                />
              </div>
           </div>

           <div>
              <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-slate-500 mb-2 block ml-1">Academic Rank (1 = Top)</label>
              <input 
                required
                type="number"
                min="1"
                className="w-full px-6 py-4 bg-gray-50 dark:bg-slate-800 border-2 border-gray-100 dark:border-slate-800 rounded-2xl font-bold outline-none focus:border-indigo-500 text-gray-900 dark:text-white transition-all placeholder:text-gray-300"
                placeholder="e.g. 1"
                value={rank}
                onChange={(e) => setRank(Number(e.target.value))}
              />
           </div>
        </div>
      </div>

      <div className="flex gap-4 pt-4">
        <button 
          type="submit"
          className="flex-1 py-5 bg-indigo-600 text-white rounded-3xl font-black text-xl shadow-xl shadow-indigo-500/20 hover:shadow-indigo-500/40 hover:-translate-y-1 active:translate-y-0 transition-all"
        >
          {initialData ? "Update records" : "Complete Enrollment"}
        </button>
      </div>
    </form>
  );
}
