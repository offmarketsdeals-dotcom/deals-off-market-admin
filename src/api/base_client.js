import config from "./config";

class APIBase {
    constructor (baseurl) {
        this.baseURL = baseurl;
        this.token = localStorage.getItem('token');
    }

    //Token
    setAuthToken(token) {
        localStorage.setItem('token', token);
        this.token = token;
    }

    removeAuthToken() {   
        localStorage.removeItem('token');
        this.token = null;
    }

    getHeaders() {
        const headers = {
            "Content-Type": 'application/json',
        };
        
        if (this.token) {
            headers['Authorization'] = `Bearer ${this.token}`;
        }
        
        return headers;
    }

    async makeRequest(url, options = {}) {
        const fullUrl = `${this.baseURL}${url}`;
        const config = {
            headers: this.getHeaders(),
            ...options,
        };

        try {
            const response = await fetch(fullUrl, config);
            const resultData = await response.json();

            if (!response.ok) {
                throw {
                    name: 'app',
                    message: resultData.message || 'Request failed',
                    status: response.status,
                    ...resultData,
                };
            }

            if (!resultData.success) {
                throw {
                    name: 'app',
                    message: resultData.message,
                };
            }

            return resultData;
        } catch (e) {
            if (e.name === 'app') {
                throw e;
            }
            throw {
                name: 'app',
                message: 'Network error occurred',
                originalError: e,
            };
        }
    }

    //Calls
    async get (url) {
        return this.makeRequest(url, {
            method: 'GET',
        });
    }

    async post (url, payload) {
        return this.makeRequest(url, {
            method: 'POST',
            body: JSON.stringify(payload),
        });
    }

    async put (url, payload) {
        return this.makeRequest(url, {
            method: 'PUT',
            body: JSON.stringify(payload),
        });
    }

    async patch (url, payload) {
        return this.makeRequest(url, {
            method: 'PATCH',
            body: JSON.stringify(payload),
        });
    }

    async delete (url) {
        return this.makeRequest(url, {
            method: 'DELETE',
        });
    }
}

export default new APIBase(config.baseurl);
