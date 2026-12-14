const API_URL = 'http://localhost:8081/api/products';
const TOKEN_KEY = 'jwtToken';

const token = localStorage.getItem(TOKEN_KEY);
if (!token) {
    window.location.href = 'login.html';
}

const productForm = document.getElementById('productForm');
const productIdInput = document.getElementById('productId');
const productNameInput = document.getElementById('productName');
const productPriceInput = document.getElementById('productPrice');
const formTitle = document.getElementById('formTitle');
const submitButton = document.getElementById('submitButton');
const cancelEditButton = document.getElementById('cancelEditButton');
const tableBody = document.getElementById('productTableBody');
const productCount = document.getElementById('productCount');
const formNotice = document.getElementById('formNotice');
const listNotice = document.getElementById('listNotice');
const connectionStatus = document.getElementById('connectionStatus');
const connectionText = document.getElementById('connectionText');
const refreshButton = document.getElementById('refreshButton');
const logoutButton = document.getElementById('logoutButton');

let products = [];
let editingId = null;

function logout() {
    localStorage.removeItem(TOKEN_KEY);
    window.location.href = 'login.html';
}

if (logoutButton) {
    logoutButton.addEventListener('click', logout);
}

function showNotice(element, message, type) {
    element.textContent = message;
    element.className = `notice notice-${type}`;
    element.hidden = false;
}

function clearNotice(element) {
    element.hidden = true;
    element.textContent = '';
}

async function requestApi(url, options = {}) {
    const currentToken = localStorage.getItem(TOKEN_KEY);
    if (!currentToken) {
        logout();
        return;
    }

    const headers = {
        ...(options.headers || {}),
        'Authorization': `Bearer ${currentToken}`
    };

    const response = await fetch(url, { ...options, headers });

    if (response.status === 401 || response.status === 403) {
        logout();
        throw new Error('Sesi berakhir atau tidak terotorisasi. Silakan login ulang.');
    }

    if (response.ok) {
        return response.status === 204 ? null : response.json();
    }

    let message = `Permintaan gagal (HTTP ${response.status}).`;
    try {
        const body = await response.json();
        if (typeof body.error === 'string') {
            message = body.error;
        } else {
            const validationMessages = Object.values(body).filter(value => typeof value === 'string');
            if (validationMessages.length > 0) message = validationMessages.join(' ');
        }
    } catch {
        // Keep the HTTP status message when the response has no JSON body.
    }
    throw new Error(message);
}

function createActionButton(label, action, id, style) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `button small ${style}`;
    button.dataset.action = action;
    button.dataset.productId = id;
    button.textContent = label;
    return button;
}

function renderProducts() {
    tableBody.replaceChildren();
    productCount.textContent = String(products.length);

    if (products.length === 0) {
        const row = tableBody.insertRow();
        const cell = row.insertCell();
        cell.colSpan = 4;
        cell.className = 'empty';
        cell.textContent = 'Belum ada produk.';
        return;
    }

    const currency = new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0
    });

    products.forEach(product => {
        const row = tableBody.insertRow();
        row.insertCell().textContent = product.id;
        row.insertCell().textContent = product.name;

        const priceCell = row.insertCell();
        priceCell.className = 'price';
        priceCell.textContent = currency.format(Number(product.price));

        const actionCell = row.insertCell();
        const actions = document.createElement('div');
        actions.className = 'row-actions';
        actions.append(
            createActionButton('Edit', 'edit', product.id, 'quiet'),
            createActionButton('Hapus', 'delete', product.id, 'danger')
        );
        actionCell.append(actions);
    });
}

async function loadProducts() {
    refreshButton.disabled = true;
    connectionStatus.dataset.state = 'loading';
    connectionText.textContent = 'Menghubungkan ke API';
    clearNotice(listNotice);

    try {
        products = await requestApi(API_URL);
        renderProducts();
        connectionStatus.dataset.state = 'online';
        connectionText.textContent = 'API terhubung';
    } catch (error) {
        connectionStatus.dataset.state = 'error';
        connectionText.textContent = 'API tidak terhubung';
        showNotice(listNotice, `Gagal memuat produk: ${error.message}`, 'error');
    } finally {
        refreshButton.disabled = false;
    }
}

function resetForm() {
    editingId = null;
    productForm.reset();
    productIdInput.readOnly = false;
    formTitle.textContent = 'Tambah produk';
    submitButton.textContent = 'Simpan produk';
    cancelEditButton.hidden = true;
    clearNotice(formNotice);
}

function startEditing(product) {
    editingId = product.id;
    productIdInput.value = product.id;
    productIdInput.readOnly = true;
    productNameInput.value = product.name;
    productPriceInput.value = product.price;
    formTitle.textContent = 'Edit produk';
    submitButton.textContent = 'Simpan perubahan';
    cancelEditButton.hidden = false;
    clearNotice(formNotice);
    productNameInput.focus();
}

productForm.addEventListener('submit', async event => {
    event.preventDefault();
    clearNotice(formNotice);
    submitButton.disabled = true;

    const isEditing = editingId !== null;
    const productData = {
        name: productNameInput.value.trim(),
        price: Number(productPriceInput.value)
    };
    const url = isEditing ? `${API_URL}/${encodeURIComponent(editingId)}` : API_URL;
    const method = isEditing ? 'PUT' : 'POST';

    if (!isEditing) productData.id = productIdInput.value.trim();

    try {
        const savedProduct = await requestApi(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(productData)
        });
        resetForm();
        showNotice(formNotice, `Produk ${savedProduct.name} berhasil disimpan.`, 'success');
        await loadProducts();
    } catch (error) {
        showNotice(formNotice, `Gagal menyimpan produk: ${error.message}`, 'error');
    } finally {
        submitButton.disabled = false;
    }
});

cancelEditButton.addEventListener('click', resetForm);
refreshButton.addEventListener('click', loadProducts);

tableBody.addEventListener('click', async event => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;

    const product = products.find(item => item.id === button.dataset.productId);
    if (!product) return;

    if (button.dataset.action === 'edit') {
        startEditing(product);
        return;
    }

    if (!window.confirm(`Hapus produk "${product.name}"?`)) return;

    button.disabled = true;
    clearNotice(listNotice);
    try {
        await requestApi(`${API_URL}/${encodeURIComponent(product.id)}`, { method: 'DELETE' });
        if (editingId === product.id) resetForm();
        products = products.filter(item => item.id !== product.id);
        renderProducts();
        showNotice(listNotice, `Produk ${product.name} berhasil dihapus.`, 'success');
    } catch (error) {
        showNotice(listNotice, `Gagal menghapus produk: ${error.message}`, 'error');
        button.disabled = false;
    }
});

loadProducts();