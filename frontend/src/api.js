
import axios from "axios";

/* =========================================
   BILLBUDDY — CENTRAL API CONFIGURATION
========================================= */

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "/api";

const TOKEN_KEY = "billbuddy_token";
const USER_KEY = "billbuddy_user";

/* =========================================
   AXIOS INSTANCE
========================================= */

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,

  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

/* =========================================
   AUTHENTICATION STORAGE
========================================= */

export const authStorage = {
  getToken() {
    return localStorage.getItem(TOKEN_KEY);
  },

  setToken(token) {
    localStorage.setItem(TOKEN_KEY, token);
  },

  getUser() {
    try {
      const user = localStorage.getItem(USER_KEY);
      return user ? JSON.parse(user) : null;
    } catch {
      localStorage.removeItem(USER_KEY);
      return null;
    }
  },

  setUser(user) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },

  setSession(token, user) {
    this.setToken(token);
    this.setUser(user);
  },

  isAuthenticated() {
    return Boolean(this.getToken());
  },

  clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
};

/* =========================================
   REQUEST INTERCEPTOR
========================================= */

api.interceptors.request.use(
  (config) => {
    const token = authStorage.getToken();

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },

  (error) => Promise.reject(error)
);

/* =========================================
   RESPONSE INTERCEPTOR
========================================= */

api.interceptors.response.use(
  (response) => response,

  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || "";

    const isAuthRequest =
      requestUrl.includes("/auth/login") ||
      requestUrl.includes("/auth/register");

    if (status === 401 && !isAuthRequest) {
      authStorage.clearSession();

      window.dispatchEvent(
        new Event("billbuddy:unauthorized")
      );
    }

    return Promise.reject(error);
  }
);

/* =========================================
   ERROR HANDLING
========================================= */

export function getErrorMessage(error) {
  if (error.code === "ECONNABORTED") {
    return "Request timed out. Please try again.";
  }

  if (!error.response) {
    return "Unable to connect to the server. Please check your connection.";
  }

  const data = error.response.data;

  if (typeof data?.message === "string") {
    return data.message;
  }

  if (typeof data?.error === "string") {
    return data.error;
  }

  switch (error.response.status) {
    case 400:
      return "Invalid request. Please check your details.";

    case 401:
      return "Authentication required. Please log in.";

    case 403:
      return "You do not have permission to perform this action.";

    case 404:
      return "The requested resource was not found.";

    case 409:
      return "This record already exists or conflicts with another record.";

    case 422:
      return "Please check the information you entered.";

    case 429:
      return "Too many requests. Please try again later.";

    case 500:
      return "Something went wrong on the server.";

    default:
      return "An unexpected error occurred.";
  }
}

/* =========================================
   AUTHENTICATION API
========================================= */

export const authAPI = {
  register: (data) =>
    api.post("/auth/register", data),

  login: (data) =>
    api.post("/auth/login", data),

  getMe: () =>
    api.get("/auth/me"),

  changePassword: (data) =>
    api.patch("/auth/password", data),

  logout: () =>
    authStorage.clearSession(),
};

/* =========================================
   BUSINESS PROFILE API
========================================= */

export const businessAPI = {
  get: () =>
    api.get("/business"),

  update: (data) =>
    api.put("/business", data),
};

/* =========================================
   CUSTOMER MANAGEMENT API
========================================= */

export const customerAPI = {
  getAll: (params = {}) =>
    api.get("/customers", { params }),

  getById: (id) =>
    api.get(`/customers/${id}`),

  create: (data) =>
    api.post("/customers", data),

  update: (id, data) =>
    api.put(`/customers/${id}`, data),

  delete: (id) =>
    api.delete(`/customers/${id}`),
};

/* =========================================
   PRODUCTS AND SERVICES API
========================================= */

export const productAPI = {
  getAll: (params = {}) =>
    api.get("/products", { params }),

  getById: (id) =>
    api.get(`/products/${id}`),

  create: (data) =>
    api.post("/products", data),

  update: (id, data) =>
    api.put(`/products/${id}`, data),

  delete: (id) =>
    api.delete(`/products/${id}`),
};

/* =========================================
   INVOICE MANAGEMENT API
========================================= */

export const invoiceAPI = {
  getAll: (params = {}) =>
    api.get("/invoices", { params }),

  getById: (id) =>
    api.get(`/invoices/${id}`),

  create: (data) =>
    api.post("/invoices", data),

  update: (id, data) =>
    api.put(`/invoices/${id}`, data),

  delete: (id) =>
    api.delete(`/invoices/${id}`),

  issue: (id) =>
    api.post(`/invoices/${id}/issue`),

  duplicate: (id) =>
    api.post(`/invoices/${id}/duplicate`),

  downloadPDF: (id) =>
    api.get(`/invoices/${id}/pdf`, {
      responseType: "blob",
      headers: {
        Accept: "application/pdf",
      },
      timeout: 30000,
    }),
};

/* =========================================
   PAYMENT MANAGEMENT API
========================================= */

export const paymentAPI = {
  getAll: (params = {}) =>
    api.get("/payments", { params }),

  getByInvoice: (invoiceId) =>
    api.get(`/invoices/${invoiceId}/payments`),

  create: (invoiceId, data) =>
    api.post(`/invoices/${invoiceId}/payments`, data),
};

/* =========================================
   DASHBOARD AND ANALYTICS API
========================================= */

export const dashboardAPI = {
  getSummary: (params = {}) =>
    api.get("/dashboard/summary", { params }),

  getRevenue: (params = {}) =>
    api.get("/dashboard/revenue", { params }),

  getRecentInvoices: (params = {}) =>
    api.get("/dashboard/recent-invoices", { params }),

  getPaymentOverview: () =>
    api.get("/dashboard/payment-overview"),
};

/* =========================================
   PDF DOWNLOAD UTILITY
========================================= */

export async function downloadInvoicePDF(
  invoiceId,
  invoiceNumber
) {
  const response = await invoiceAPI.downloadPDF(invoiceId);

  const contentType =
    response.headers["content-type"] || "";

  if (!contentType.includes("application/pdf")) {
    throw new Error("The server did not return a valid PDF.");
  }

  const blob = new Blob([response.data], {
    type: "application/pdf",
  });

  const url = window.URL.createObjectURL(blob);

  const link = document.createElement("a");

  const safeName = String(
    invoiceNumber || invoiceId
  ).replace(/[^a-zA-Z0-9_-]/g, "_");

  link.href = url;
  link.download = `BillBuddy-${safeName}.pdf`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => {
    window.URL.revokeObjectURL(url);
  }, 1000);
}

/* =========================================
   HEALTH CHECK
========================================= */

export const healthAPI = {
  check: () => api.get("/health"),
};

/* =========================================
   DEFAULT EXPORT
========================================= */

export default api;
