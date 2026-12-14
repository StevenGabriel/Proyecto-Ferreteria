import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:3000', // Apunta al puerto del backend y no incluye /api redundante
  timeout: 25000,                   // Margen seguro para arranque inicial sin colgar la UI
});

// Interceptor de reintento automático solo ante cortes transitorios de red (no ante timeouts)
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;
    const isTimeout = error.code === 'ECONNABORTED';
    const isNetworkDrop = !error.response && !isTimeout;
    if (
      config &&
      isNetworkDrop &&
      (!config.method || config.method.toLowerCase() === 'get') &&
      config.url !== '/health'
    ) {
      config.__retryCount = config.__retryCount || 0;
      if (config.__retryCount < 1) {
        config.__retryCount += 1;
        await new Promise((resolve) => setTimeout(resolve, 350));
        return api(config);
      }
    }
    return Promise.reject(error);
  }
);

// Pulso Keep-Alive suave cada 60 segundos solo cuando la pestaña está visible
let lastPingTs = 0;
const pingBackendKeepAlive = () => {
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
  const now = Date.now();
  if (now - lastPingTs < 30000) return;
  lastPingTs = now;
  api.get('/health').catch(() => {});
};

if (typeof window !== 'undefined') {
  setInterval(pingBackendKeepAlive, 60000);
  window.addEventListener('focus', pingBackendKeepAlive);
}

let cachedProductsList = null;

// API de Productos
export const getProducts = async () => {
  try {
    const response = await api.get('/products');
    if (Array.isArray(response.data)) {
      cachedProductsList = response.data;
    }
    return response.data;
  } catch (error) {
    if (cachedProductsList) {
      console.warn('Usando respaldo en memoria de productos tras reconexión:', error.message);
      return cachedProductsList;
    }
    throw error;
  }
};

export const getProduct = async (id) => {
  const response = await api.get(`/products/${id}`);
  return response.data;
};

export const createProduct = async (productData) => {
  const response = await api.post('/products', productData);
  return response.data;
};

export const updateProduct = async (id, productData) => {
  const response = await api.patch(`/products/${id}`, productData);
  return response.data;
};

export const deleteProduct = async (id) => {
  const response = await api.delete(`/products/${id}`);
  return response.data;
};

export const uploadImage = async (imageBase64, filename) => {
  const response = await api.post('/upload', { imageBase64, filename });
  return response.data;
};

// API de Marcas y Ubicaciones
export const getBrands = async () => {
  const response = await api.get('/brands');
  return response.data;
};

export const createBrand = async (brandData) => {
  const response = await api.post('/brands', brandData);
  return response.data;
};

export const updateBrand = async (id, brandData) => {
  const response = await api.patch(`/brands/${id}`, brandData);
  return response.data;
};

export const deleteBrand = async (id) => {
  const response = await api.delete(`/brands/${id}`);
  return response.data;
};

// API de Categorías
export const getCategories = async () => {
  const response = await api.get('/categories');
  return response.data;
};

export const createCategory = async (categoryData) => {
  const response = await api.post('/categories', categoryData);
  return response.data;
};

export const updateCategory = async (id, categoryData) => {
  const response = await api.patch(`/categories/${id}`, categoryData);
  return response.data;
};

export const deleteCategory = async (id) => {
  const response = await api.delete(`/categories/${id}`);
  return response.data;
};

// API de Unidades
export const getUnits = async () => {
  const response = await api.get('/units');
  return response.data;
};

export const createUnit = async (unitData) => {
  const response = await api.post('/units', unitData);
  return response.data;
};

export const updateUnit = async (id, unitData) => {
  const response = await api.patch(`/units/${id}`, unitData);
  return response.data;
};

export const deleteUnit = async (id) => {
  const response = await api.delete(`/units/${id}`);
  return response.data;
};

export const getLocations = async () => {
  const response = await api.get('/locations');
  return response.data;
};

export const createLocation = async (locationData) => {
  const response = await api.post('/locations', locationData);
  return response.data;
};

export const updateLocation = async (id, locationData) => {
  const response = await api.patch(`/locations/${id}`, locationData);
  return response.data;
};

export const deleteLocation = async (id) => {
  const response = await api.delete(`/locations/${id}`);
  return response.data;
};

// API de Almacenes
export const getWarehouses = async () => {
  const response = await api.get('/warehouses');
  return response.data;
};

export const createWarehouse = async (warehouseData) => {
  const response = await api.post('/warehouses', warehouseData);
  return response.data;
};

export const updateWarehouse = async (id, warehouseData) => {
  const response = await api.patch(`/warehouses/${id}`, warehouseData);
  return response.data;
};

export const deleteWarehouse = async (id) => {
  const response = await api.delete(`/warehouses/${id}`);
  return response.data;
};

// API de Lotes de Apertura / Existencias
export const getLots = async (productoId) => {
  const response = await api.get(`/lots${productoId ? `?ProductoID=${productoId}` : ''}`);
  return response.data;
};

export const createLots = async (payload) => {
  const response = await api.post('/lots', payload);
  return response.data;
};

// API de Autenticación
export const loginUser = async (credentials) => {
  const response = await api.post('/auth/login', credentials);
  return response.data;
};

export const registerUser = async (userData) => {
  const response = await api.post('/auth/register', userData);
  return response.data;
};

export const requestPasswordReset = async (correo) => {
  const response = await api.post('/auth/forgot-password', { correo });
  return response.data;
};

export const verifyResetToken = async (token) => {
  const response = await api.post('/auth/verify-reset-token', { token });
  return response.data;
};

export const confirmPasswordReset = async (payload) => {
  const response = await api.post('/auth/confirm-reset', payload);
  return response.data;
};

// API de Empleados y Gestión de Usuarios (RBAC)
export const getEmployees = async () => {
  const response = await api.get('/employees');
  return response.data;
};

export const createEmployee = async (payload) => {
  const response = await api.post('/employees', payload);
  return response.data;
};

export const updateEmployee = async (id, payload) => {
  const response = await api.put(`/employees/${id}`, payload);
  return response.data;
};

export const toggleEmployeeStatus = async (id) => {
  const response = await api.patch(`/employees/${id}/status`);
  return response.data;
};

export const resetEmployeePassword = async (id, nuevaContrasena) => {
  const response = await api.patch(`/employees/${id}/reset-password`, { nuevaContrasena });
  return response.data;
};

export const deleteEmployee = async (id) => {
  const response = await api.delete(`/employees/${id}`);
  return response.data;
};

// API de Control de Inventario, Semáforo de Stock y Caducidad de Lotes (Objetivo 2)
export const getInventorySummary = async () => {
  const response = await api.get('/inventory/summary');
  return response.data;
};

export const getCriticalStock = async (filter = 'ALL', search = '') => {
  const response = await api.get('/inventory/critical-stock', { params: { filter, search } });
  return response.data;
};

export const getExpiringLots = async (filter = 'ALL', search = '') => {
  const response = await api.get('/inventory/expiring-lots', { params: { filter, search } });
  return response.data;
};

export const getKardex = async (params = {}) => {
  const response = await api.get('/inventory/kardex', { params });
  return response.data;
};

export const recordInventoryAdjustment = async (payload) => {
  const response = await api.post('/inventory/adjust', payload);
  return response.data;
};

// API de Ventas y Facturación POS
export const createSale = async (saleData) => {
  const response = await api.post('/sales', saleData);
  return response.data;
};

export const updateSale = async (id, saleData) => {
  const response = await api.put(`/sales/${id}`, saleData);
  return response.data;
};

export const updateSaleInvoice = async (id, invoiceData) => {
  const response = await api.patch(`/sales/${id}/invoice`, invoiceData);
  return response.data;
};

export const getRecentSales = async () => {
  const response = await api.get('/sales/recent');
  return response.data;
};

export const getClients = async () => {
  const response = await api.get('/sales/clients');
  return response.data;
};

export const createClient = async (clientData) => {
  const response = await api.post('/sales/clients', clientData);
  return response.data;
};

export const updateClient = async (id, clientData) => {
  const response = await api.put(`/sales/clients/${id}`, clientData);
  return response.data;
};

export const deleteClient = async (id) => {
  const response = await api.delete(`/sales/clients/${id}`);
  return response.data;
};

// API de Pedidos Online (Click & Collect y Verificación de Pagos QR)
export const createOnlineOrder = async (orderData) => {
  const response = await api.post('/orders', orderData);
  return response.data;
};

export const getOnlineOrders = async (params = {}) => {
  const response = await api.get('/orders', { params });
  return response.data;
};

export const getOnlineOrderById = async (id) => {
  const response = await api.get(`/orders/${id}`);
  return response.data;
};

export const confirmOnlineOrder = async (id, payload) => {
  const response = await api.post(`/orders/${id}/confirm`, payload);
  return response.data;
};

export const cancelOnlineOrder = async (id, payload) => {
  const response = await api.post(`/orders/${id}/cancel`, payload);
  return response.data;
};

export const getInvoices = async (params = {}) => {
  const response = await api.get('/sales/invoices', { params });
  return response.data;
};

export const voidInvoice = async (id, data = {}) => {
  const response = await api.patch(`/sales/${id}/anular`, data);
  return response.data;
};

export const reactivateInvoice = async (id, data = {}) => {
  const response = await api.patch(`/sales/${id}/activar`, data);
  return response.data;
};

// API de Caja Registradora (Apertura, Cierre y Estado)
export const getCashRegisterStatus = async () => {
  const response = await api.get('/sales/cash-register/status');
  return response.data;
};

export const openCashRegister = async (payload) => {
  const response = await api.post('/sales/cash-register/open', payload);
  return response.data;
};

export const getLastCashRegister = async () => {
  const response = await api.get('/sales/cash-register/last');
  return response.data;
};

export const addCashInflow = async (payload) => {
  const response = await api.post('/sales/cash-register/cash-in', payload);
  return response.data;
};

export const closeCashRegister = async (payload) => {
  const response = await api.post('/sales/cash-register/close', payload);
  return response.data;
};

// API de Reportes Estadísticos y Análisis Predictivo
export const getSalesPerformanceReport = async (params = {}) => {
  const response = await api.get('/reports/sales-performance', { params });
  return response.data;
};


export const getDemandForecastReport = async (params = {}) => {
  const response = await api.get('/reports/demand-forecast', { params });
  return response.data;
};

export const getProductForecastDetail = async (productId, params = {}) => {
  const response = await api.get(`/reports/product-forecast/${productId}`, { params });
  return response.data;
};

// API del Chatbot Asistente Virtual
export const askChatbot = async (message, history = []) => {
  const response = await api.post('/chatbot/ask', { message, history });
  return response.data;
};

export default api;


