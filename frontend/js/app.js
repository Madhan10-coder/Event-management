const API_URL = 'http://localhost:5000/api';
let socket;

const App = {
    init() {
        this.checkAuth();
        this.initThemeToggle();
        if (this.isAuthenticated()) {
            this.initSocketio();
            this.loadUserData();
            // Silently verify the token is still valid on the server side
            this.verifyToken();
        }
        this.bindEvents();
    },

    // --- Authentication ---
    isAuthenticated() {
        return !!localStorage.getItem('token');
    },

    // Silently checks if the stored JWT is still valid with the server
    async verifyToken() {
        const token = localStorage.getItem('token');
        if (!token) return;
        try {
            const res = await fetch(`${API_URL}/users/profile`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.status === 401) {
                // Token is expired or invalid — force logout and redirect
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                window.location.href = 'login.html';
            }
        } catch (e) {
            // Network error — stay on page, don't force logout
        }
    },

    checkAuth() {
        const publicPages = ['index.html', 'login.html', 'signup.html', ''];
        const currentPath = window.location.pathname.split('/').pop() || 'index.html';

        if (!this.isAuthenticated() && !publicPages.includes(currentPath)) {
            window.location.href = 'login.html';
        } else if (this.isAuthenticated() && (currentPath === 'login.html' || currentPath === 'signup.html')) {
            window.location.href = 'dashboard.html';
        }
    },

    async login(email, password) {
        try {
            const res = await fetch(`${API_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            const data = await res.json();

            if (data.success) {
                localStorage.setItem('token', data.token);
                localStorage.setItem('user', JSON.stringify(data.user));
                this.showToast('Login successful!', 'success');
                setTimeout(() => window.location.href = 'dashboard.html', 1000);
            } else {
                this.showToast(data.message || 'Login failed', 'error');
            }
        } catch (error) {
            this.showToast('Network error during login', 'error');
        }
    },

    async register(name, email, password, role) {
        try {
            const res = await fetch(`${API_URL}/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email, password, role })
            });
            const data = await res.json();

            if (data.success) {
                localStorage.setItem('token', data.token);
                localStorage.setItem('user', JSON.stringify(data.user));
                this.showToast('Registration successful!', 'success');
                setTimeout(() => window.location.href = 'dashboard.html', 1000);
            } else {
                this.showToast(data.message || 'Registration failed', 'error');
            }
        } catch (error) {
            this.showToast('Network error during registration', 'error');
        }
    },

    logout() {
        const user = JSON.parse(localStorage.getItem('user'));

        fetch(`${API_URL}/auth/logout`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: user ? user.id : null })
        }).finally(() => {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = 'login.html';
        });
    },

    // --- API Helpers ---
    async apiGet(endpoint) {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API_URL}${endpoint}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.status === 401) {
            this.logout();
            return null;
        }
        return res.json();
    },

    async apiPut(endpoint, body) {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API_URL}${endpoint}`, {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(body)
        });
        return res.json();
    },

    async apiDelete(endpoint) {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API_URL}${endpoint}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.status === 401) {
            this.logout();
            return null;
        }
        return res.json();
    },

    async createEvent(eventData) {
        try {
            const data = await this.apiPost('/events', eventData);
            if (data.success) {
                this.showToast('Event created successfully!', 'success');
                const modal = document.getElementById('event-modal');
                if (modal) modal.style.display = 'none';
                const form = document.getElementById('event-form');
                if (form) form.reset();
                // Trigger refresh if on events page
                window.dispatchEvent(new CustomEvent('refresh_events'));
            } else {
                this.showToast(data.message || 'Failed to create event', 'error');
            }
        } catch (error) {
            this.showToast('Network error during event creation', 'error');
        }
    },

    async deleteEvent(eventId) {
        if (!confirm('Are you sure you want to delete this event?')) return;
        try {
            const data = await this.apiDelete(`/events/${eventId}`);
            if (data.success) {
                this.showToast('Event deleted', 'success');
                window.dispatchEvent(new CustomEvent('refresh_events'));
            } else {
                this.showToast(data.message || 'Failed to delete event', 'error');
            }
        } catch (error) {
            this.showToast('Network error during deletion', 'error');
        }
    },

    async registerForEvent(eventId) {
        try {
            const data = await this.apiPost(`/events/register/${eventId}`, {});
            if (data.success) {
                this.showToast('Successfully registered!', 'success');
                window.dispatchEvent(new CustomEvent('refresh_events'));
            } else {
                this.showToast(data.message || 'Failed to register', 'error');
            }
        } catch (error) {
            this.showToast('Network error during registration', 'error');
        }
    },

    isAdmin() {
        const user = JSON.parse(localStorage.getItem('user'));
        return user && user.role && user.role.toLowerCase() === 'admin';
    },

    // --- Core Data Loading ---
    loadUserData() {
        const user = JSON.parse(localStorage.getItem('user'));
        if (user) {
            console.log('App: Loading user data for', user.email, 'with role', user.role);

            // Update UI with user info
            document.querySelectorAll('.user-name-display').forEach(el => el.textContent = user.name);
            document.querySelectorAll('.user-avatar-display').forEach(el => el.textContent = user.name[0]);

            // Handle role-based UI
            const isAdmin = user.role && user.role.toLowerCase() === 'admin';

            if (isAdmin) {
                console.log('App: Granting admin access to UI elements');
                document.querySelectorAll('.admin-only').forEach(el => {
                    // Use initial/default display for the specific element type
                    if (el.tagName === 'LI' || el.tagName === 'DIV') {
                        el.style.display = 'flex';
                    } else {
                        el.style.display = 'inline-flex';
                    }
                });
            } else {
                document.querySelectorAll('.admin-only').forEach(el => {
                    el.style.display = 'none';
                });
            }
        }
    },

    // --- Real-time Socket.io ---
    initSocketio() {
        const user = JSON.parse(localStorage.getItem('user'));
        if (!user) return;

        // Note: Require Socket.io client script attached in HTML
        if (typeof io !== 'undefined') {
            socket = io('http://localhost:5000');

            socket.on('connect', () => {
                console.log('Connected to real-time server');
                socket.emit('join_user_room', user.id);
            });

            socket.on('new_notification', (data) => {
                this.showToast(`New Notification: ${data.message}`, 'info');
                this.updateBadge('notification-badge', 1);
                // Dispatch custom event so specific pages can react if open
                window.dispatchEvent(new CustomEvent('rt_notification', { detail: data }));
            });

            socket.on('new_activity', (data) => {
                window.dispatchEvent(new CustomEvent('rt_activity', { detail: data }));
            });

            socket.on('profile_updated', (data) => {
                localStorage.setItem('user', JSON.stringify(data.user));
                this.loadUserData();
                this.showToast('Profile was updated (synced)', 'success');
            });
        }
    },

    // --- UI Helpers ---
    showToast(message, type = 'success') {
        let container = document.getElementById('toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toast-container';
            document.body.appendChild(container);
        }

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;

        let icon = '✓';
        if (type === 'error') icon = '✕';
        if (type === 'info') icon = 'ℹ';

        toast.innerHTML = `
            <div style="font-weight: bold; font-size: 1.2rem;">${icon}</div>
            <div>${message}</div>
        `;

        container.appendChild(toast);

        setTimeout(() => {
            toast.style.animation = 'fadeOut 0.3s ease forwards';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    },

    updateBadge(badgeId, increment = 1) {
        const el = document.getElementById(badgeId);
        if (el) {
            let current = parseInt(el.textContent) || 0;
            el.textContent = current + increment;
            el.style.display = 'block';
        }
    },

    initThemeToggle() {
        const savedTheme = localStorage.getItem('theme') || 'light';
        document.documentElement.setAttribute('data-theme', savedTheme);

        const toggler = document.getElementById('theme-toggle');
        if (toggler) {
            toggler.addEventListener('click', () => {
                const currentTheme = document.documentElement.getAttribute('data-theme');
                const newTheme = currentTheme === 'light' ? 'dark' : 'light';
                document.documentElement.setAttribute('data-theme', newTheme);
                localStorage.setItem('theme', newTheme);
                this.showToast(`${newTheme} mode enabled`, 'success');
            });
        }
    },

    bindEvents() {
        // Auth Forms
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            loginForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const email = document.getElementById('email').value.trim();
                const password = document.getElementById('password').value;
                this.login(email, password);
            });
        }

        const signupForm = document.getElementById('signupForm');
        if (signupForm) {
            signupForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const name = document.getElementById('name').value.trim();
                const email = document.getElementById('email').value.trim();
                const password = document.getElementById('password').value;
                const role = document.getElementById('role').value;
                this.register(name, email, password, role);
            });
        }

        // Logout
        const logoutBtn = document.getElementById('logout-btn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', (e) => {
                e.preventDefault();
                this.logout();
            });
        }

        // Mobile Sidebar Toggle
        const sidebarToggle = document.getElementById('mobile-menu-toggle');
        if (sidebarToggle) {
            sidebarToggle.addEventListener('click', () => {
                document.querySelector('.sidebar').classList.toggle('active');
            });
        }

        // Event Modal Controls
        const newEventBtn = document.getElementById('new-event-btn');
        const eventModal = document.getElementById('event-modal');
        const closeModal = document.getElementById('close-modal');
        const cancelEvent = document.getElementById('cancel-event');
        const eventForm = document.getElementById('event-form');

        if (newEventBtn && eventModal) {
            newEventBtn.addEventListener('click', () => {
                eventModal.style.display = 'flex';
            });
        }

        if (closeModal) {
            closeModal.addEventListener('click', () => {
                eventModal.style.display = 'none';
            });
        }

        if (cancelEvent) {
            cancelEvent.addEventListener('click', () => {
                eventModal.style.display = 'none';
            });
        }

        if (eventForm) {
            eventForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const eventData = {
                    title: document.getElementById('event-title').value,
                    description: document.getElementById('event-desc').value,
                    event_date: document.getElementById('event-date').value,
                    location: document.getElementById('event-location').value
                };
                this.createEvent(eventData);
            });
        }

        // Close modal on outside click
        window.addEventListener('click', (e) => {
            if (e.target === eventModal) {
                eventModal.style.display = 'none';
            }
        });
    }
};

document.addEventListener('DOMContentLoaded', () => {
    App.init();
});
