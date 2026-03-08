/* ===== AquaPulse - Multi-User Premium Hydration Tracking Platform ===== */

// Constants
const AQUA_PULSE_USERS_KEY = 'aquapulse_users';
const AQUA_PULSE_CURRENT_USER_KEY = 'aquapulse_current_user';
const AQUA_PULSE_DATA_KEY = 'aquapulse_data_';
const AQUA_PULSE_SETTINGS_KEY = 'aquapulse_settings_';
const AQUA_PULSE_ACHIEVEMENTS_KEY = 'aquapulse_achievements_';
const GLASS_GOAL = 8; // 8 glasses ≈ 3L
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * 95; // for r=95

// Global variables
let reminderInterval = null;
let currentTipIndex = 0;
let hydrationChart = null;
let goalChart = null;
let weeklyChart = null;

// LocalStorage helpers for multi-user system
function getAllUsers() {
    try {
        return JSON.parse(localStorage.getItem(AQUA_PULSE_USERS_KEY) || '[]');
    } catch {
        return [];
    }
}

function saveAllUsers(users) {
    localStorage.setItem(AQUA_PULSE_USERS_KEY, JSON.stringify(users));
}

function getCurrentUser() {
    try {
        return JSON.parse(localStorage.getItem(AQUA_PULSE_CURRENT_USER_KEY) || 'null');
    } catch {
        return null;
    }
}

function setCurrentUser(user) {
    if (!user) {
        localStorage.removeItem(AQUA_PULSE_CURRENT_USER_KEY);
        return;
    }
    localStorage.setItem(AQUA_PULSE_CURRENT_USER_KEY, JSON.stringify(user));
}

function getUserData(email) {
    try {
        return JSON.parse(localStorage.getItem(AQUA_PULSE_DATA_KEY + email) || '{}');
    } catch {
        return {};
    }
}

function setUserData(email, data) {
    localStorage.setItem(AQUA_PULSE_DATA_KEY + email, JSON.stringify(data));
}

function getUserSettings(email) {
    try {
        return JSON.parse(localStorage.getItem(AQUA_PULSE_SETTINGS_KEY + email) || '{"dailyGoal":8,"reminders":false,"darkMode":false,"soundEffects":true}');
    } catch {
        return {"dailyGoal":8,"reminders":false,"darkMode":false,"soundEffects":true};
    }
}

function setUserSettings(email, settings) {
    localStorage.setItem(AQUA_PULSE_SETTINGS_KEY + email, JSON.stringify(settings));
}

function getUserAchievements(email) {
    try {
        return JSON.parse(localStorage.getItem(AQUA_PULSE_ACHIEVEMENTS_KEY + email) || '{}');
    } catch {
        return {};
    }
}

function setUserAchievements(email, achievements) {
    localStorage.setItem(AQUA_PULSE_ACHIEVEMENTS_KEY + email, JSON.stringify(achievements));
}

function getTodayKey() {
    return new Date().toISOString().split('T')[0];
}

// Utility functions
function showToast(message, duration = 3000) {
    const toast = document.getElementById('toast');
    const toastMessage = document.getElementById('toastMessage');
    if (toast && toastMessage) {
        toastMessage.textContent = message;
        toast.classList.add('show');
        setTimeout(() => {
            toast.classList.remove('show');
        }, duration);
    }
}

function animateGlass() {
    const glassAnim = document.getElementById('glassAnim');
    if (glassAnim) {
        glassAnim.classList.remove('fill');
        void glassAnim.offsetWidth; // Trigger reflow
        glassAnim.classList.add('fill');
    }
}

function playWaterSound() {
    const user = getCurrentUser();
    const settings = getUserSettings(user?.email || '');
    
    if (settings.soundEffects) {
        // Create a simple water drop sound using Web Audio API
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(400, audioContext.currentTime + 0.1);
        
        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);
        
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.1);
    }
}

// Theme management
function toggleTheme() {
    const body = document.body;
    const themeIcon = document.getElementById('themeIcon');
    const user = getCurrentUser();
    
    if (!user) return;
    
    const settings = getUserSettings(user.email);
    settings.darkMode = !settings.darkMode;
    setUserSettings(user.email, settings);
    
    body.classList.toggle('dark-theme');
    
    if (themeIcon) {
        themeIcon.className = settings.darkMode ? 'fas fa-sun' : 'fas fa-moon';
    }
}

function initTheme() {
    const user = getCurrentUser();
    if (!user) return;
    
    const settings = getUserSettings(user.email);
    const themeIcon = document.getElementById('themeIcon');
    
    if (settings.darkMode) {
        document.body.classList.add('dark-theme');
        if (themeIcon) themeIcon.className = 'fas fa-sun';
    } else {
        document.body.classList.remove('dark-theme');
        if (themeIcon) themeIcon.className = 'fas fa-moon';
    }
}

// Multi-User Login page functions
function initMultiUserLoginPage() {
    initTheme();
    
    // Setup form handlers
    const loginForm = document.getElementById('loginForm');
    const addUserForm = document.getElementById('addUserForm');
    
    if (loginForm) {
        loginForm.addEventListener('submit', (e) => {
            e.preventDefault();
            handleLogin();
        });
    }
    
    if (addUserForm) {
        addUserForm.addEventListener('submit', (e) => {
            e.preventDefault();
            handleAddUser();
        });
    }
}

function showLoginForm() {
    document.getElementById('loginForm').style.display = 'flex';
    document.getElementById('addUserForm').style.display = 'none';
}

function showAddUserForm() {
    document.getElementById('loginForm').style.display = 'none';
    document.getElementById('addUserForm').style.display = 'flex';
}

function handleLogin() {
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    
    if (!email || !password) {
        showToast('Please fill in all fields');
        return;
    }
    
    const users = getAllUsers();
    const user = users.find(u => u.email === email);
    
    if (!user) {
        showToast('User not found. Please create an account first.');
        return;
    }
    
    // Simple password check (in real app, use proper hashing)
    if (user.password !== password) {
        showToast('Incorrect password');
        return;
    }
    
    // Set current user
    setCurrentUser(user);
    
    // Initialize user data if needed
    const data = getUserData(email);
    if (!data[getTodayKey()]) {
        data[getTodayKey()] = { glasses: 0, history: [], date: getTodayKey() };
        setUserData(email, data);
    }
    
    // Initialize achievements if first time
    const achievements = getUserAchievements(email);
    if (Object.keys(achievements).length === 0) {
        achievements.firstGlass = { unlocked: false, unlockedAt: null };
        achievements.dailyGoal = { unlocked: false, unlockedAt: null };
        achievements.streak3 = { unlocked: false, unlockedAt: null };
        achievements.streak7 = { unlocked: false, unlockedAt: null };
        setUserAchievements(email, achievements);
    }
    
    // Clear form
    document.getElementById('loginEmail').value = '';
    document.getElementById('loginPassword').value = '';
    
    showToast(`Welcome back, ${user.username}! Redirecting...`);
    setTimeout(() => {
        window.location.href = 'dashboard.html';
    }, 1500);
}

function handleAddUser() {
    const username = document.getElementById('newUsername').value.trim();
    const email = document.getElementById('newEmail').value.trim();
    const password = document.getElementById('newPassword').value;
    
    // Validation
    if (!username || !email || !password) {
        showToast('Please fill in all fields');
        return;
    }
    
    // Check if email already exists
    const users = getAllUsers();
    if (users.find(u => u.email === email)) {
        showToast('An account with this email already exists');
        return;
    }
    
    // Create new user
    const newUser = {
        username,
        email,
        password, // In real app, hash this password
        createdAt: new Date().toISOString(),
        lastLogin: new Date().toISOString()
    };
    
    users.push(newUser);
    saveAllUsers(users);
    
    // Initialize user data
    const data = getUserData(email);
    data[getTodayKey()] = { glasses: 0, history: [], date: getTodayKey() };
    setUserData(email, data);
    
    // Initialize achievements
    const achievements = getUserAchievements(email);
    achievements.firstGlass = { unlocked: false, unlockedAt: null };
    achievements.dailyGoal = { unlocked: false, unlockedAt: null };
    achievements.streak3 = { unlocked: false, unlockedAt: null };
    achievements.streak7 = { unlocked: false, unlockedAt: null };
    setUserAchievements(email, achievements);
    
    // Clear form
    document.getElementById('newUsername').value = '';
    document.getElementById('newEmail').value = '';
    document.getElementById('newPassword').value = '';
    
    showToast('Account created successfully!');
    showUserSelection();
}

// Landing page functions
function initLandingPage() {
    initTheme();
    // Smooth scroll for benefits section
    window.scrollToBenefits = function() {
        const benefitsSection = document.getElementById('benefits');
        if (benefitsSection) {
            benefitsSection.scrollIntoView({ behavior: 'smooth' });
        }
    };
}

// Dashboard functions
function initDashboard() {
    initTheme();
    checkAuth();
    updateDashboard();
    startTipsCarousel();
    initReminders();
    updateStreak();
    checkAchievements();
}

function checkAuth() {
    const user = getCurrentUser();
    if (!user) {
        window.location.href = 'login.html';
        return;
    }
    
    // Update user info
    const welcomeUser = document.getElementById('welcomeUser');
    const userEmail = document.getElementById('userEmail');
    
    if (welcomeUser) welcomeUser.textContent = `Welcome back, ${user.username}!`;
    if (userEmail) userEmail.textContent = user.email;
}

function updateDashboard() {
    const user = getCurrentUser();
    if (!user) return;
    
    const data = getUserData(user.email);
    const today = getTodayKey();
    const todayData = data[today] || { glasses: 0, history: [], date: today };
    const settings = getUserSettings(user.email);
    
    // Update glass count and progress
    updateProgress(todayData.glasses, settings.dailyGoal);
    
    // Update stats
    updateStats(todayData.glasses, settings.dailyGoal);
    
    // Update history
    updateHistory(todayData.history);
    
    // Update motivation text
    updateMotivation(todayData.glasses, settings.dailyGoal);
}

function updateProgress(glasses, goal) {
    const percent = Math.min(100, Math.round((glasses / goal) * 100));
    const circumference = CIRCLE_CIRCUMFERENCE;
    const offset = circumference - (percent / 100) * circumference;
    
    // Update progress circle
    const progressCircle = document.getElementById('progressCircle');
    if (progressCircle) {
        progressCircle.style.strokeDashoffset = offset;
    }
    
    // Update percentage display
    const percentDisplay = document.getElementById('percentDisplay');
    if (percentDisplay) {
        percentDisplay.textContent = `${percent}%`;
    }
    
    // Update glass count
    const glassCount = document.getElementById('glassCount');
    if (glassCount) {
        glassCount.textContent = glasses;
    }
    
    // Update goal
    const glassGoal = document.getElementById('glassGoal');
    if (glassGoal) {
        glassGoal.textContent = goal;
    }
}

function updateStats(glasses, goal) {
    const remaining = Math.max(0, goal - glasses);
    const percent = Math.min(100, Math.round((glasses / goal) * 100));
    
    // Update stat displays
    const statCurrent = document.getElementById('statCurrent');
    const statRemaining = document.getElementById('statRemaining');
    const statPercent = document.getElementById('statPercent');
    const statGoalGlasses = document.getElementById('statGoalGlasses');
    
    if (statCurrent) statCurrent.textContent = glasses;
    if (statRemaining) statRemaining.textContent = remaining;
    if (statPercent) statPercent.textContent = `${percent}%`;
    if (statGoalGlasses) statGoalGlasses.textContent = goal;
}

function updateHistory(history) {
    const historyList = document.getElementById('historyList');
    if (!historyList) return;
    
    if (history.length === 0) {
        historyList.innerHTML = '<p class="empty-state">No intake recorded today yet. Start your hydration journey!</p>';
        return;
    }
    
    historyList.innerHTML = history
        .slice()
        .reverse()
        .map(item => `
            <div class="history-item">
                <span class="history-time">${item.time}</span>
                <span class="history-glasses">
                    <i class="fas fa-tint"></i>
                    ${item.glasses} glass${item.glasses > 1 ? 'es' : ''}
                </span>
            </div>
        `)
        .join('');
}

function updateMotivation(glasses, goal) {
    const motivationText = document.getElementById('motivationText');
    if (!motivationText) return;
    
    const messages = [
        "Let's reach 3 liters today – one glass at a time.",
        "You're doing great! Keep up the good work!",
        "Hydration is key to a healthy lifestyle!",
        "Every glass counts towards your wellness goal!",
        "Stay hydrated, stay healthy!"
    ];
    
    if (glasses === 0) {
        motivationText.textContent = messages[0];
    } else if (glasses >= goal) {
        motivationText.textContent = "🎉 Congratulations! You've reached your daily goal!";
    } else if (glasses >= goal * 0.75) {
        motivationText.textContent = "Almost there! Just a few more glasses to go!";
    } else if (glasses >= goal * 0.5) {
        motivationText.textContent = "Halfway there! You're doing amazing!";
    } else {
        motivationText.textContent = messages[Math.floor(Math.random() * messages.length)];
    }
}

function addGlass() {
    const user = getCurrentUser();
    if (!user) return;
    
    const data = getUserData(user.email);
    const today = getTodayKey();
    const settings = getUserSettings(user.email);
    
    if (!data[today]) {
        data[today] = { glasses: 0, history: [], date: today };
    }
    
    data[today].glasses++;
    data[today].history.push({
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        glasses: 1,
        timestamp: new Date().toISOString()
    });
    
    setUserData(user.email, data);
    updateDashboard();
    animateGlass();
    playWaterSound();
    showToast('Glass added! Keep it up!');
    checkAchievements();
    updateStreak();
}

function removeGlass() {
    const user = getCurrentUser();
    if (!user) return;
    
    const data = getUserData(user.email);
    const today = getTodayKey();
    
    if (!data[today] || data[today].glasses === 0) {
        showToast('No glasses to remove');
        return;
    }
    
    data[today].glasses--;
    if (data[today].history.length > 0) {
        data[today].history.pop();
    }
    
    setUserData(user.email, data);
    updateDashboard();
    showToast('Glass removed');
}

function resetDaily() {
    if (confirm('Are you sure you want to reset today\'s progress?')) {
        const user = getCurrentUser();
        if (!user) return;
        
        const data = getUserData(user.email);
        const today = getTodayKey();
        
        data[today] = { glasses: 0, history: [], date: today };
        setUserData(user.email, data);
        updateDashboard();
        showToast('Daily progress reset');
    }
}

function startTipsCarousel() {
    const tips = [
        { icon: 'fa-sun', text: 'Start your day with a glass of water to rehydrate after sleep.' },
        { icon: 'fa-apple-alt', text: 'Eat water-rich foods like watermelon, cucumber, and oranges.' },
        { icon: 'fa-mobile-alt', text: 'Set hourly reminders to ensure consistent hydration.' },
        { icon: 'fa-running', text: 'Drink water before, during, and after exercise.' },
        { icon: 'fa-bed', text: 'Keep a glass of water by your bed for nighttime hydration.' }
    ];
    
    setInterval(() => {
        const tipsCarousel = document.getElementById('tipsCarousel');
        if (!tipsCarousel) return;
        
        currentTipIndex = (currentTipIndex + 1) % tips.length;
        const tip = tips[currentTipIndex];
        
        tipsCarousel.innerHTML = `
            <div class="tip-item active">
                <i class="fas ${tip.icon}"></i>
                <p>${tip.text}</p>
            </div>
        `;
    }, 5000);
}

// Reminders
function initReminders() {
    const user = getCurrentUser();
    if (!user) return;
    
    const settings = getUserSettings(user.email);
    if (settings.reminders) {
        startReminders();
    }
}

function toggleReminders() {
    const user = getCurrentUser();
    if (!user) return;
    
    const settings = getUserSettings(user.email);
    settings.reminders = !settings.reminders;
    setUserSettings(user.email, settings);
    
    const reminderIcon = document.getElementById('reminderIcon');
    const reminderText = document.getElementById('reminderText');
    
    if (settings.reminders) {
        startReminders();
        if (reminderIcon) reminderIcon.className = 'fas fa-bell-slash';
        if (reminderText) reminderText.textContent = 'Disable Reminders';
        showToast('Reminders enabled');
    } else {
        stopReminders();
        if (reminderIcon) reminderIcon.className = 'fas fa-bell';
        if (reminderText) reminderText.textContent = 'Enable Reminders';
        showToast('Reminders disabled');
    }
}

function startReminders() {
    // Request notification permission
    if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
    }
    
    // Clear existing interval
    if (reminderInterval) {
        clearInterval(reminderInterval);
    }
    
    // Set new interval (every hour)
    reminderInterval = setInterval(() => {
        sendReminder();
    }, 3600000); // 1 hour in milliseconds
    
    // Send initial reminder after 5 minutes for testing
    setTimeout(() => {
        sendReminder();
    }, 300000);
}

function stopReminders() {
    if (reminderInterval) {
        clearInterval(reminderInterval);
        reminderInterval = null;
    }
}

function sendReminder() {
    const user = getCurrentUser();
    if (!user) return;
    
    const settings = getUserSettings(user.email);
    if (!settings.reminders) return;
    
    // Browser notification
    if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('AquaPulse - Time to hydrate!', {
            body: 'Don\'t forget to drink water! Stay healthy and hydrated.',
            icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="%230ea5e9"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>',
            tag: 'hydration-reminder'
        });
    }
    
    // In-app notification if user is on dashboard
    if (document.getElementById('toast')) {
        showToast('💧 Time for a water break!');
    }
}

// Achievements
function checkAchievements() {
    const user = getCurrentUser();
    if (!user) return;
    
    const data = getUserData(user.email);
    const today = getTodayKey();
    const todayData = data[today] || { glasses: 0 };
    const achievements = getUserAchievements(user.email);
    const settings = getUserSettings(user.email);
    
    // First glass achievement
    if (!achievements.firstGlass.unlocked && todayData.glasses >= 1) {
        achievements.firstGlass.unlocked = true;
        achievements.firstGlass.unlockedAt = new Date().toISOString();
        showToast('🏆 Achievement unlocked: First Glass!');
    }
    
    // Daily goal achievement
    if (!achievements.dailyGoal.unlocked && todayData.glasses >= settings.dailyGoal) {
        achievements.dailyGoal.unlocked = true;
        achievements.dailyGoal.unlockedAt = new Date().toISOString();
        showToast('🏆 Achievement unlocked: Daily Goal!');
    }
    
    setUserAchievements(user.email, achievements);
    updateAchievementsDisplay();
}

function updateAchievementsDisplay() {
    const user = getCurrentUser();
    if (!user) return;
    
    const achievements = getUserAchievements(user.email);
    const achievementsGrid = document.getElementById('achievementsGrid');
    if (!achievementsGrid) return;
    
    const achievementData = [
        { id: 'firstGlass', icon: 'fa-medal', title: 'First Glass', desc: 'Drink your first glass of water' },
        { id: 'dailyGoal', icon: 'fa-star', title: 'Daily Goal', desc: 'Complete your 3L daily goal' },
        { id: 'streak3', icon: 'fa-fire', title: '3-Day Streak', desc: 'Maintain hydration for 3 days' },
        { id: 'streak7', icon: 'fa-crown', title: '7-Day Streak', desc: 'Maintain hydration for a week' }
    ];
    
    achievementsGrid.innerHTML = achievementData.map(achievement => {
        const unlocked = achievements[achievement.id]?.unlocked || false;
        return `
            <div class="achievement-card ${unlocked ? 'unlocked' : 'locked'}">
                <div class="achievement-icon">
                    <i class="fas ${achievement.icon}"></i>
                </div>
                <h4>${achievement.title}</h4>
                <p>${achievement.desc}</p>
            </div>
        `;
    }).join('');
}

// Streak tracking
function updateStreak() {
    const user = getCurrentUser();
    if (!user) return;
    
    const data = getUserData(user.email);
    const settings = getUserSettings(user.email);
    const achievements = getUserAchievements(user.email);
    
    // Calculate current streak
    let streak = 0;
    const today = new Date();
    
    for (let i = 0; i < 365; i++) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        const dateKey = date.toISOString().split('T')[0];
        
        if (data[dateKey] && data[dateKey].glasses >= settings.dailyGoal) {
            streak++;
        } else if (i > 0) {
            break;
        }
    }
    
    // Update streak display
    const streakBadge = document.getElementById('streakBadge');
    const streakCount = document.getElementById('streakCount');
    
    if (streakBadge && streakCount) {
        streakCount.textContent = streak;
        if (streak === 0) {
            streakBadge.style.display = 'none';
        } else {
            streakBadge.style.display = 'flex';
        }
    }
    
    // Check streak achievements
    if (streak >= 3 && !achievements.streak3.unlocked) {
        achievements.streak3.unlocked = true;
        achievements.streak3.unlockedAt = new Date().toISOString();
        showToast('🏆 Achievement unlocked: 3-Day Streak!');
    }
    
    if (streak >= 7 && !achievements.streak7.unlocked) {
        achievements.streak7.unlocked = true;
        achievements.streak7.unlockedAt = new Date().toISOString();
        showToast('🏆 Achievement unlocked: 7-Day Streak!');
    }
    
    setUserAchievements(user.email, achievements);
}

// Analytics functions
function initAnalyticsPage() {
    initTheme();
    checkAuth();
    updateAnalyticsStats();
    initAnalyticsCharts();
    updateInsights();
}

function updateAnalyticsStats() {
    const user = getCurrentUser();
    if (!user) return;
    
    const data = getUserData(user.email);
    const settings = getUserSettings(user.email);
    
    // Calculate stats
    let totalGlasses = 0;
    let goalsCompleted = 0;
    let daysWithData = 0;
    
    Object.values(data).forEach(dayData => {
        totalGlasses += dayData.glasses || 0;
        if (dayData.glasses >= settings.dailyGoal) {
            goalsCompleted++;
        }
        if (dayData.glasses > 0) {
            daysWithData++;
        }
    });
    
    const avgSuccess = daysWithData > 0 ? Math.round((goalsCompleted / daysWithData) * 100) : 0;
    
    // Update displays
    const totalGlassesEl = document.getElementById('totalGlasses');
    const currentStreakEl = document.getElementById('currentStreak');
    const goalsCompletedEl = document.getElementById('goalsCompleted');
    const avgSuccessEl = document.getElementById('avgSuccess');
    
    if (totalGlassesEl) totalGlassesEl.textContent = totalGlasses;
    if (currentStreakEl) currentStreakEl.textContent = calculateStreak();
    if (goalsCompletedEl) goalsCompletedEl.textContent = goalsCompleted;
    if (avgSuccessEl) avgSuccessEl.textContent = `${avgSuccess}%`;
}

function calculateStreak() {
    const user = getCurrentUser();
    if (!user) return 0;
    
    const data = getUserData(user.email);
    const settings = getUserSettings(user.email);
    let streak = 0;
    const today = new Date();
    
    for (let i = 0; i < 365; i++) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        const dateKey = date.toISOString().split('T')[0];
        
        if (data[dateKey] && data[dateKey].glasses >= settings.dailyGoal) {
            streak++;
        } else if (i > 0) {
            break;
        }
    }
    
    return streak;
}

function initAnalyticsCharts() {
    const user = getCurrentUser();
    if (!user) return;
    
    const data = getUserData(user.email);
    const settings = getUserSettings(user.email);
    
    // Prepare data for charts
    const last7Days = [];
    const glassesData = [];
    const goalData = [];
    
    for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateKey = date.toISOString().split('T')[0];
        const dayData = data[dateKey] || { glasses: 0 };
        
        last7Days.push(date.toLocaleDateString('en', { weekday: 'short' }));
        glassesData.push(dayData.glasses);
        goalData.push(settings.dailyGoal);
    }
    
    // Hydration trend chart
    const trendCtx = document.getElementById('hydrationChart');
    if (trendCtx) {
        if (hydrationChart) hydrationChart.destroy();
        
        hydrationChart = new Chart(trendCtx, {
            type: 'line',
            data: {
                labels: last7Days,
                datasets: [{
                    label: 'Glasses Consumed',
                    data: glassesData,
                    borderColor: '#0ea5e9',
                    backgroundColor: 'rgba(14, 165, 233, 0.1)',
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4
                }, {
                    label: 'Daily Goal',
                    data: goalData,
                    borderColor: '#06b6d4',
                    borderWidth: 2,
                    borderDash: [5, 5],
                    fill: false
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: true,
                        position: 'top'
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        }
                    }
                }
            }
        });
    }
    
    // Goal completion chart
    const goalCtx = document.getElementById('goalChart');
    if (goalCtx) {
        if (goalChart) goalChart.destroy();
        
        const completedDays = glassesData.filter(glasses => glasses >= settings.dailyGoal).length;
        const incompleteDays = 7 - completedDays;
        
        goalChart = new Chart(goalCtx, {
            type: 'doughnut',
            data: {
                labels: ['Goals Completed', 'Goals Missed'],
                datasets: [{
                    data: [completedDays, incompleteDays],
                    backgroundColor: ['#10b981', '#ef4444'],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom'
                    }
                }
            }
        });
    }
    
    // Weekly comparison chart
    const weeklyCtx = document.getElementById('weeklyChart');
    if (weeklyCtx) {
        if (weeklyChart) weeklyChart.destroy();
        
        weeklyChart = new Chart(weeklyCtx, {
            type: 'bar',
            data: {
                labels: last7Days,
                datasets: [{
                    label: 'Glasses',
                    data: glassesData,
                    backgroundColor: 'rgba(14, 165, 233, 0.8)',
                    borderColor: '#0ea5e9',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        }
                    }
                }
            }
        });
    }
}

function updateInsights() {
    const user = getCurrentUser();
    if (!user) return;
    
    const data = getUserData(user.email);
    const insightsGrid = document.getElementById('insightsGrid');
    if (!insightsGrid) return;
    
    // Generate insights based on data
    const insights = generateInsights(data);
    
    insightsGrid.innerHTML = insights.map(insight => `
        <div class="insight-card">
            <div class="insight-icon">
                <i class="fas ${insight.icon}"></i>
            </div>
            <h4>${insight.title}</h4>
            <p>${insight.description}</p>
        </div>
    `).join('');
}

function generateInsights(data) {
    const insights = [];
    const days = Object.values(data);
    
    if (days.length === 0) {
        return [{
            icon: 'fa-info-circle',
            title: 'Start Your Journey',
            description: 'Begin tracking your hydration to see personalized insights here.'
        }];
    }
    
    // Best hydration time
    const hourCounts = {};
    days.forEach(day => {
        (day.history || []).forEach(record => {
            const hour = new Date(record.timestamp).getHours();
            hourCounts[hour] = (hourCounts[hour] || 0) + 1;
        });
    });
    
    const bestHour = Object.keys(hourCounts).reduce((a, b) => hourCounts[a] > hourCounts[b] ? a : b);
    if (bestHour) {
        insights.push({
            icon: 'fa-clock',
            title: 'Best Hydration Time',
            description: `You drink most water between ${bestHour}:00-${parseInt(bestHour)+1}:00. Keep up the routine!`
        });
    }
    
    // Improvement trend
    if (days.length >= 7) {
        const recentDays = days.slice(-7);
        const olderDays = days.slice(-14, -7);
        const recentAvg = recentDays.reduce((sum, day) => sum + day.glasses, 0) / recentDays.length;
        const olderAvg = olderDays.length > 0 ? olderDays.reduce((sum, day) => sum + day.glasses, 0) / olderDays.length : 0;
        
        if (recentAvg > olderAvg) {
            const improvement = Math.round(((recentAvg - olderAvg) / olderAvg) * 100);
            insights.push({
                icon: 'fa-chart-line',
                title: 'Improvement Trend',
                description: `Your hydration has improved by ${improvement}% this week. Excellent progress!`
            });
        }
    }
    
    // Needs attention
    const eveningHours = [18, 19, 20, 21, 22];
    const eveningCount = eveningHours.reduce((sum, hour) => sum + (hourCounts[hour] || 0), 0);
    const totalCount = Object.values(hourCounts).reduce((sum, count) => sum + count, 0);
    
    if (totalCount > 0 && eveningCount / totalCount < 0.2) {
        insights.push({
            icon: 'fa-exclamation-triangle',
            title: 'Needs Attention',
            description: 'You tend to drink less water in the evening. Try setting reminders for later hours.'
        });
    }
    
    return insights;
}

function updateAnalyticsRange(range) {
    // Update active chip
    document.querySelectorAll('.chip').forEach(chip => {
        chip.classList.remove('active');
    });
    document.querySelector(`[data-range="${range}"]`).classList.add('active');
    
    // Update charts based on range
    initAnalyticsCharts();
}

function exportData(format) {
    const user = getCurrentUser();
    if (!user) return;
    
    const data = getUserData(user.email);
    const settings = getUserSettings(user.email);
    const achievements = getUserAchievements(user.email);
    
    const exportData = {
        user,
        settings,
        achievements,
        hydrationData: data,
        exportDate: new Date().toISOString()
    };
    
    if (format === 'csv') {
        exportToCSV(data);
    } else if (format === 'json') {
        exportToJSON(exportData);
    }
}

function exportToCSV(data) {
    const csv = [
        'Date,Glasses,Goal Completed',
        ...Object.entries(data).map(([date, dayData]) => {
            const user = getCurrentUser();
            const settings = getUserSettings(user?.email || '');
            const goalCompleted = dayData.glasses >= settings.dailyGoal ? 'Yes' : 'No';
            return `${date},${dayData.glasses},${goalCompleted}`;
        })
    ].join('\n');
    
    downloadFile(csv, 'aquapulse-data.csv', 'text/csv');
}

function exportToJSON(data) {
    const json = JSON.stringify(data, null, 2);
    downloadFile(json, 'aquapulse-data.json', 'application/json');
}

function downloadFile(content, filename, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}

function printReport() {
    window.print();
}

// Profile functions
function initProfilePage() {
    initTheme();
    checkAuth();
    updateProfile();
    updateProfileStats();
    updateProfileAchievements();
    updateProfileHistory();
    initProfileSettings();
}

function updateProfile() {
    const user = getCurrentUser();
    if (!user) return;
    
    const profileUsername = document.getElementById('profileUsername');
    const profileEmail = document.getElementById('profileEmail');
    const profileUserEmail = document.getElementById('profileUserEmail');
    const memberSince = document.getElementById('memberSince');
    
    if (profileUsername) profileUsername.textContent = user.username;
    if (profileEmail) profileEmail.textContent = user.email;
    if (profileUserEmail) profileUserEmail.textContent = user.email;
    if (memberSince) memberSince.textContent = new Date(user.createdAt || user.lastLogin).getFullYear();
}

function updateProfileStats() {
    const user = getCurrentUser();
    if (!user) return;
    
    const data = getUserData(user.email);
    const settings = getUserSettings(user.email);
    
    // Calculate stats
    let totalGlasses = 0;
    let goalsCompleted = 0;
    let daysWithData = 0;
    
    Object.values(data).forEach(dayData => {
        totalGlasses += dayData.glasses || 0;
        if (dayData.glasses >= settings.dailyGoal) {
            goalsCompleted++;
        }
        if (dayData.glasses > 0) {
            daysWithData++;
        }
    });
    
    const avgSuccess = daysWithData > 0 ? Math.round((goalsCompleted / daysWithData) * 100) : 0;
    const streak = calculateStreak();
    
    // Update displays
    const profileTotalGlasses = document.getElementById('profileTotalGlasses');
    const profileStreak = document.getElementById('profileStreak');
    const profileGoalsCompleted = document.getElementById('profileGoalsCompleted');
    const profileSuccessRate = document.getElementById('profileSuccessRate');
    
    if (profileTotalGlasses) profileTotalGlasses.textContent = totalGlasses;
    if (profileStreak) profileStreak.textContent = streak;
    if (profileGoalsCompleted) profileGoalsCompleted.textContent = goalsCompleted;
    if (profileSuccessRate) profileSuccessRate.textContent = `${avgSuccess}%`;
}

function updateProfileAchievements() {
    const user = getCurrentUser();
    if (!user) return;
    
    const achievements = getUserAchievements(user.email);
    const achievementsList = document.getElementById('achievementsList');
    if (!achievementsList) return;
    
    const achievementData = [
        { id: 'firstGlass', icon: 'fa-medal', title: 'First Glass', desc: 'Drink your first glass of water' },
        { id: 'dailyGoal', icon: 'fa-star', title: 'Daily Goal', desc: 'Complete your 3L daily goal' },
        { id: 'streak3', icon: 'fa-fire', title: '3-Day Streak', desc: 'Maintain hydration for 3 days' },
        { id: 'streak7', icon: 'fa-crown', title: '7-Day Streak', desc: 'Maintain hydration for a week' }
    ];
    
    achievementsList.innerHTML = achievementData.map(achievement => {
        const unlocked = achievements[achievement.id]?.unlocked || false;
        const unlockedAt = achievements[achievement.id]?.unlockedAt;
        
        return `
            <div class="achievement-item ${unlocked ? 'unlocked' : 'locked'}">
                <div class="achievement-icon">
                    <i class="fas ${achievement.icon}"></i>
                </div>
                <div class="achievement-info">
                    <h4>${achievement.title}</h4>
                    <p>${achievement.desc}</p>
                    <span class="achievement-date">
                        ${unlocked ? `Unlocked on ${new Date(unlockedAt).toLocaleDateString()}` : 'Not started'}
                    </span>
                </div>
            </div>
        `;
    }).join('');
}

function updateProfileHistory() {
    const user = getCurrentUser();
    if (!user) return;
    
    const data = getUserData(user.email);
    const historyTable = document.getElementById('historyTable');
    if (!historyTable) return;
    
    const recentDays = Object.entries(data)
        .sort(([a], [b]) => new Date(b) - new Date(a))
        .slice(0, 10);
    
    if (recentDays.length === 0) {
        historyTable.innerHTML = '<p class="empty-state">No hydration history yet.</p>';
        return;
    }
    
    const settings = getUserSettings(user.email);
    historyTable.innerHTML = recentDays.map(([date, dayData]) => {
        const dateObj = new Date(date);
        const goalCompleted = dayData.glasses >= settings.dailyGoal;
        
        return `
            <div class="history-table-item">
                <div>
                    <strong>${dateObj.toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' })}</strong>
                    <div style="font-size: 0.85rem; color: var(--text-muted);">
                        ${dayData.glasses} glasses • ${goalCompleted ? '✅ Goal completed' : '❌ Goal missed'}
                    </div>
                </div>
                <div style="text-align: right;">
                    <div style="font-weight: 600;">${Math.round((dayData.glasses / settings.dailyGoal) * 100)}%</div>
                    <div style="font-size: 0.8rem; color: var(--text-muted);">of goal</div>
                </div>
            </div>
        `;
    }).join('');
}

function initProfileSettings() {
    const user = getCurrentUser();
    if (!user) return;
    
    const settings = getUserSettings(user.email);
    
    // Update daily goal select
    const dailyGoalSelect = document.getElementById('dailyGoalSelect');
    if (dailyGoalSelect) {
        dailyGoalSelect.value = settings.dailyGoal;
    }
    
    // Update reminder toggle
    const reminderToggle = document.getElementById('reminderToggle');
    if (reminderToggle) {
        reminderToggle.checked = settings.reminders;
    }
    
    // Update dark mode toggle
    const darkModeToggle = document.getElementById('darkModeToggle');
    if (darkModeToggle) {
        darkModeToggle.checked = settings.darkMode;
    }
    
    // Update sound toggle
    const soundToggle = document.getElementById('soundToggle');
    if (soundToggle) {
        soundToggle.checked = settings.soundEffects;
    }
}

function updateDailyGoal() {
    const user = getCurrentUser();
    if (!user) return;
    
    const dailyGoalSelect = document.getElementById('dailyGoalSelect');
    if (!dailyGoalSelect) return;
    
    const settings = getUserSettings(user.email);
    settings.dailyGoal = parseInt(dailyGoalSelect.value);
    setUserSettings(user.email, settings);
    
    // Update dashboard if on dashboard page
    if (window.location.pathname.includes('dashboard.html')) {
        updateDashboard();
    }
    
    showToast('Daily goal updated');
}

function editProfile() {
    const user = getCurrentUser();
    if (!user) return;
    
    const modal = document.getElementById('editProfileModal');
    const editUsername = document.getElementById('editUsername');
    const editEmail = document.getElementById('editEmail');
    
    if (modal && editUsername && editEmail) {
        editUsername.value = user.username;
        editEmail.value = user.email;
        modal.classList.add('open');
    }
}

function closeEditProfile() {
    const modal = document.getElementById('editProfileModal');
    if (modal) {
        modal.classList.remove('open');
    }
}

function viewSettings() {
    // Scroll to settings section
    const settingsSection = document.querySelector('.settings-section');
    if (settingsSection) {
        settingsSection.scrollIntoView({ behavior: 'smooth' });
    }
}

function clearAllData() {
    const user = getCurrentUser();
    if (!user) return;
    
    if (confirm('Are you sure you want to delete all your data? This action cannot be undone.')) {
        if (confirm('This will permanently delete all your hydration history, achievements, and settings. Are you absolutely sure?')) {
            // Clear user-specific data
            localStorage.removeItem(AQUA_PULSE_DATA_KEY + user.email);
            localStorage.removeItem(AQUA_PULSE_SETTINGS_KEY + user.email);
            localStorage.removeItem(AQUA_PULSE_ACHIEVEMENTS_KEY + user.email);
            
            showToast('All data cleared. You will be redirected to the login page.');
            setTimeout(() => {
                logout();
            }, 2000);
        }
    }
}

function exportAllData() {
    exportData('json');
}

// Logout function
function logout() {
    if (confirm('Are you sure you want to logout?')) {
        stopReminders();
        setCurrentUser(null);
        showToast('Logging out...');
        setTimeout(() => {
            window.location.href = 'login.html';
        }, 1500);
    }
}

// Reset function for all users
function resetAllData() {
    if (confirm('Are you sure you want to reset everything? This will delete ALL users and their data.')) {
        if (confirm('This will permanently delete all user accounts, hydration history, achievements, and settings. Are you absolutely sure?')) {
            localStorage.clear();
            showToast('All data cleared! Ready for fresh setup.');
            
            // Show login form
            showLoginForm();
        }
    }
}

// Initialize page based on current path
function initializeApp() {
    const path = window.location.pathname;
    
    if (path.includes('index.html') || path.endsWith('/')) {
        initLandingPage();
    } else if (path.includes('login.html')) {
        initMultiUserLoginPage();
    } else if (path.includes('dashboard.html')) {
        initDashboard();
    } else if (path.includes('analytics.html')) {
        initAnalyticsPage();
    } else if (path.includes('profile.html')) {
        initProfilePage();
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', initializeApp);

// Handle edit profile form submission
const editProfileForm = document.getElementById('editProfileForm');
if (editProfileForm) {
    editProfileForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const username = document.getElementById('editUsername').value.trim();
        const email = document.getElementById('editEmail').value.trim();
        
        if (!username || !email) {
            showToast('Please fill in all fields');
            return;
        }
        
        const user = getCurrentUser();
        const users = getAllUsers();
        
        // Update user in users list
        const userIndex = users.findIndex(u => u.email === user.email);
        if (userIndex !== -1) {
            users[userIndex].username = username;
            users[userIndex].email = email;
            saveAllUsers(users);
        }
        
        // Update current user
        user.username = username;
        user.email = email;
        setCurrentUser(user);
        
        // Update profile display
        updateProfile();
        closeEditProfile();
        showToast('Profile updated successfully!');
    });
}

// Handle modal backdrop click
document.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal')) {
        e.target.classList.remove('open');
    }
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    // Ctrl/Cmd + D for quick add glass (on dashboard)
    if ((e.ctrlKey || e.metaKey) && e.key === 'd' && window.location.pathname.includes('dashboard.html')) {
        e.preventDefault();
        addGlass();
    }
    
    // Escape to close modals
    if (e.key === 'Escape') {
        document.querySelectorAll('.modal.open').forEach(modal => {
            modal.classList.remove('open');
        });
    }
});

// Service Worker registration for PWA capabilities
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
            .then(registration => {
                console.log('SW registered: ', registration);
            })
            .catch(registrationError => {
                console.log('SW registration failed: ', registrationError);
            });
    });
}
