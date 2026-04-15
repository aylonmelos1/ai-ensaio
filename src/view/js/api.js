const API_BASE = '/api';

// Helper to get auth token
function getToken() {
    return localStorage.getItem('auth_token');
}

// Helper to set auth token
function setToken(token) {
    localStorage.setItem('auth_token', token);
}

// Generic fetch wrapper
async function apiFetch(endpoint, options = {}) {
    const token = getToken();
    const headers = {
        ...(options.headers || {})
    };

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    if (!(options.body instanceof FormData)) {
        headers['Content-Type'] = headers['Content-Type'] || 'application/json';
        if (options.body && typeof options.body === 'object') {
            options.body = JSON.stringify(options.body);
        }
    }

    try {
        const response = await fetch(`${API_BASE}${endpoint}`, {
            ...options,
            headers
        });

        if (!response.ok) {
            let errorMsg = 'Erro na requisição';
            try {
                const errorData = await response.json();
                errorMsg = errorData.error || errorMsg;
            } catch (e) { }
            throw new Error(errorMsg);
        }

        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
            return await response.json();
        }
        
        return response;
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
}

const api = {
    auth: {
        async register(name, email, password) {
            const data = await apiFetch('/auth/register', {
                method: 'POST',
                body: { name, email, password }
            });
            if (data.token) setToken(data.token);
            return data;
        },
        async login(email, password) {
            // Assumindo que exista um endpoint /auth/login no backend
            const data = await apiFetch('/auth/login', {
                method: 'POST',
                body: { email, password }
            });
            if (data.token) setToken(data.token);
            return data;
        },
        logout() {
            localStorage.removeItem('auth_token');
        },
        isAuthenticated() {
            return !!getToken();
        }
    },
    orders: {
        async create(plan, styleSlugs, uploadSessionId) {
            return await apiFetch('/orders', {
                method: 'POST',
                body: { plan, styleSlugs, uploadSessionId }
            });
        },
        async get(orderId) {
            return await apiFetch(`/orders/${orderId}`);
        },
        async list() {
             return await apiFetch(`/orders`);
        }
    },
    styles: {
        async list() {
            return await apiFetch('/styles');
        }
    },
    upload: {
        async createSession() {
            return await apiFetch('/upload-sessions', {
                method: 'POST'
            });
        },
        async uploadPhoto(sessionId, file) {
            const formData = new FormData();
            formData.append('photo', file);
            return await apiFetch(`/upload-sessions/${sessionId}/photos`, {
                method: 'POST',
                body: formData
            });
        }
    }
};

window.api = api;