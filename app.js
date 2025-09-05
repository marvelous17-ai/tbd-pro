// ---------- Storage helpers ----------
const LS = {
  users: 'bc_users',
  current: 'bc_currentUser',
  products: 'bc_products',
  messages: 'bc_messages',
  activity: 'bc_activity'
};

const get = (k, d) => JSON.parse(localStorage.getItem(k)) || d;
const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const nextId = (arr) => arr.length ? Math.max(...arr.map(x => x.id || 0)) + 1 : 1;

// Seed defaults if empty
if (!localStorage.getItem(LS.users)) {
  set(LS.users, [
    { id: 1, username: 'owner', password: 'owner', role: 'owner' },
    { id: 2, username: 'admin', password: 'admin', role: 'admin' },
    { id: 3, username: 'clerk', password: 'clerk', role: 'clerk' },
  ]);
}
if (!localStorage.getItem(LS.products)) set(LS.products, []);
if (!localStorage.getItem(LS.messages)) set(LS.messages, []);
if (!localStorage.getItem(LS.activity)) set(LS.activity, []);

// ---------- Activity log ----------
function logActivity(action, meta = {}) {
  const currentUser = get(LS.current, null);
  const items = get(LS.activity, []);
  items.push({
    id: nextId(items),
    time: new Date().toISOString(),
    user: currentUser ? currentUser.username : 'system',
    action, meta
  });
  set(LS.activity, items);
}

// ---------- Auth ----------
function signup() {
  const username = document.getElementById("signup-username").value.trim();
  const password = document.getElementById("signup-password").value.trim();
  const role = document.getElementById("signup-role").value;

  const users = get(LS.users, []);
  if (!username || !password) return alert("Fill username & password.");
  if (users.find(u => u.username === username)) return alert("User already exists.");

  const newUser = { id: nextId(users), username, password, role };
  users.push(newUser);
  set(LS.users, users);
  logActivity('signup', { username, role });
  alert("Signup successful. Please login.");
}

function login() {
  const username = document.getElementById("login-username").value.trim();
  const password = document.getElementById("login-password").value.trim();
  const users = get(LS.users, []);
  const user = users.find(u => u.username === username && u.password === password);
  if (!user) return alert("Invalid login.");
  set(LS.current, user);
  logActivity('login', { username });
  window.location.href = "dashboard.html";
}

function logout() {
  const current = get(LS.current, null);
  logActivity('logout', { username: current?.username });
  localStorage.removeItem(LS.current);
  window.location.href = "index.html";
}

// ---------- Dashboard boot ----------
if (location.pathname.endsWith('dashboard.html')) {
  const currentUser = get(LS.current, null);
  if (!currentUser) location.href = 'index.html';
  else {
    document.getElementById('welcome-msg').innerText =
      `Logged in as ${currentUser.username} (${currentUser.role})`;
    // default view
    showSection('products');
  }
}

// ---------- Tabs / Sections ----------
function showSection(sectionId) {
  document.querySelectorAll(".section").forEach(s => s.classList.add("hidden"));
  document.getElementById(sectionId).classList.remove("hidden");
  // simple active state
  ['users','products','messages','activity'].forEach(id => {
    const btn = document.getElementById('tab-' + id);
    if (btn) btn.classList.toggle('ghost', id !== sectionId);
  });

  if (sectionId === 'users') renderUsers();
  if (sectionId === 'products') renderProducts();
  if (sectionId === 'messages') renderMessages();
  if (sectionId === 'activity') renderActivity();
}

// ---------- Users ----------
function renderUsers() {
  const wrap = document.getElementById('users');
  const users = get(LS.users, []);
  const me = get(LS.current, null);

  wrap.innerHTML = `
    <h2>Users</h2>
    <div class="grid-2">
      <div class="card">
        <h3>Invite User</h3>
        <input id="u-name" placeholder="username"/>
        <input id="u-pass" placeholder="password"/>
        <select id="u-role">
          <option value="clerk">clerk</option>
          <option value="manager">manager</option>
          <option value="auditor">auditor</option>
          <option value="admin">admin</option>
          <option value="owner">owner</option>
        </select>
        <button onclick="inviteUser()">Invite</button>
      </div>
      <div class="card">
        <h3>All Users</h3>
        <table class="table">
          <thead><tr><th>Username</th><th>Role</th><th>Actions</th></tr></thead>
          <tbody>
            ${users.map((u,i)=>`
              <tr>
                <td>${u.username}</td>
                <td><span class="badge">${u.role}</span></td>
                <td class="row-actions">
                  ${me.role==='admin' || me.role==='owner' ? `<button class="danger" onclick="deleteUser(${i})">Delete</button>` : `<span class="small">No permission</span>`}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}
function inviteUser() {
  const name = document.getElementById('u-name').value.trim();
  const pass = document.getElementById('u-pass').value.trim();
  const role = document.getElementById('u-role').value;
  if (!name || !pass) return alert('Fill all fields.');
  const users = get(LS.users, []);
  if (users.find(u => u.username === name)) return alert('User exists.');
  users.push({ id: nextId(users), username: name, password: pass, role });
  set(LS.users, users);
  logActivity('invite_user', { username: name, role });
  renderUsers();
}
function deleteUser(index) {
  const me = get(LS.current, null);
  if (!(me.role === 'admin' || me.role === 'owner')) return alert('Only admin/owner.');
  const users = get(LS.users, []);
  const removed = users.splice(index, 1)[0];
  set(LS.users, users);
  logActivity('delete_user', { username: removed?.username });
  renderUsers();
}

// ---------- Products & Stock ----------
function renderProducts() {
  const wrap = document.getElementById('products');
  const products = get(LS.products, []);

  const totals = (p) => {
    const store = p.qtyStore || 0;
    const shelf = p.qtyShelf || 0;
    return { store, shelf, total: store + shelf };
  };

  wrap.innerHTML = `
    <h2>Products & Stock</h2>
    <div class="grid-2">
      <div class="card">
        <h3>Add Product</h3>
        <input id="p-sku" placeholder="SKU (e.g., MILK-001)"/>
        <input id="p-name" placeholder="Name (e.g., SuperMilk 1L)"/>
        <button onclick="addProduct()">Add</button>
      </div>

      <div class="card">
        <h3>Receive Stock</h3>
        <select id="r-product">
          ${products.map(p=>`<option value="${p.id}">${p.sku} — ${p.name}</option>`).join('')}
        </select>
        <input id="r-qty" type="number" placeholder="Quantity to Store"/>
        <input id="r-date" type="date" placeholder="Date Supplied"/>
        <input id="r-exp" type="date" placeholder="Expiry Date"/>
        <button class="ok" onclick="receiveStock()">Receive to Store</button>
        <div class="small">Adds to Store quantity and logs the receipt with dates.</div>
      </div>

      <div class="card">
        <h3>Move Store ⇄ Shelf</h3>
        <select id="m-product">
          ${products.map(p=>`<option value="${p.id}">${p.sku} — ${p.name}</option>`).join('')}
        </select>
        <input id="m-qty" type="number" placeholder="Qty"/>
        <div class="flex">
          <button onclick="moveToShelf()">Store → Shelf</button>
          <button class="ghost" onclick="moveToStore()">Shelf → Store</button>
        </div>
      </div>

      <div class="card">
        <h3>Write-off (Spoilage/Expired)</h3>
        <select id="w-product">
          ${products.map(p=>`<option value="${p.id}">${p.sku} — ${p.name}</option>`).join('')}
        </select>
        <input id="w-qty" type="number" placeholder="Qty to write-off (from Store)"/>
        <input id="w-reason" placeholder="Reason (expired, damaged, etc.)"/>
        <button class="danger" onclick="writeOff()">Write-off</button>
      </div>

      <div class="card" style="grid-column: 1 / -1;">
        <h3>All Products</h3>
        <table class="table">
          <thead>
            <tr>
              <th>SKU</th><th>Name</th><th>Store</th><th>Shelf</th><th>Total</th><th>Receipts</th>
            </tr>
          </thead>
          <tbody>
            ${products.map(p=>{
              const t = totals(p);
              const rec = (p.receipts||[]).slice().reverse().map(r=>`
                <div class="small">+${r.qty} on ${r.dateSupplied || '-'} exp ${r.expiryDate || '-'}</div>
              `).join('');
              return `
                <tr>
                  <td>${p.sku}</td>
                  <td>${p.name}</td>
                  <td>${t.store}</td>
                  <td>${t.shelf}</td>
                  <td><strong>${t.total}</strong></td>
                  <td>${rec || '<span class="small">—</span>'}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}
function addProduct() {
  const sku = document.getElementById('p-sku').value.trim();
  const name = document.getElementById('p-name').value.trim();
  if (!sku || !name) return alert('Fill SKU & Name.');
  const products = get(LS.products, []);
  if (products.find(p=>p.sku === sku)) return alert('SKU already exists.');
  products.push({ id: nextId(products), sku, name, qtyStore: 0, qtyShelf: 0, receipts: [] });
  set(LS.products, products);
  logActivity('add_product', { sku, name });
  renderProducts();
}
function receiveStock() {
  const id = Number(document.getElementById('r-product').value);
  const qty = Number(document.getElementById('r-qty').value);
  const dateSupplied = document.getElementById('r-date').value;
  const expiryDate = document.getElementById('r-exp').value;
  if (!id || !qty) return alert('Choose product and quantity.');
  const products = get(LS.products, []);
  const p = products.find(p=>p.id===id);
  p.qtyStore = (p.qtyStore || 0) + qty;
  p.receipts = p.receipts || [];
  p.receipts.push({ qty, dateSupplied, expiryDate });
  set(LS.products, products);
  logActivity('receive_stock', { productId: id, qty, dateSupplied, expiryDate });
  renderProducts();
}
function moveToShelf() {
  const id = Number(document.getElementById('m-product').value);
  const qty = Number(document.getElementById('m-qty').value);
  if (!id || !qty) return alert('Choose product and quantity.');
  const products = get(LS.products, []);
  const p = products.find(p=>p.id===id);
  if ((p.qtyStore || 0) < qty) return alert('Not enough in Store.');
  p.qtyStore -= qty;
  p.qtyShelf = (p.qtyShelf || 0) + qty;
  set(LS.products, products);
  logActivity('move_store_to_shelf', { productId: id, qty });
  renderProducts();
}
function moveToStore() {
  const id = Number(document.getElementById('m-product').value);
  const qty = Number(document.getElementById('m-qty').value);
  if (!id || !qty) return alert('Choose product and quantity.');
  const products = get(LS.products, []);
  const p = products.find(p=>p.id===id);
  if ((p.qtyShelf || 0) < qty) return alert('Not enough on Shelf.');
  p.qtyShelf -= qty;
  p.qtyStore = (p.qtyStore || 0) + qty;
  set(LS.products, products);
  logActivity('move_shelf_to_store', { productId: id, qty });
  renderProducts();
}
function writeOff() {
  const id = Number(document.getElementById('w-product').value);
  const qty = Number(document.getElementById('w-qty').value);
  const reason = document.getElementById('w-reason').value.trim() || 'write-off';
  if (!id || !qty) return alert('Choose product and quantity.');
  const products = get(LS.products, []);
  const p = products.find(p=>p.id===id);
  if ((p.qtyStore || 0) < qty) return alert('Not enough in Store to write-off.');
  p.qtyStore -= qty;
  set(LS.products, products);
  logActivity('write_off', { productId: id, qty, reason });
  renderProducts();
}

// ---------- Messages ----------
function renderMessages() {
  const wrap = document.getElementById('messages');
  const msgs = get(LS.messages, []).slice().reverse();

  wrap.innerHTML = `
    <h2>Messages</h2>
    <div class="card">
      <textarea id="msg-text" rows="3" placeholder="Type a message..."></textarea>
      <div class="flex">
        <button onclick="sendMessage()">Send</button>
        <button class="ghost" onclick="clearMessages()">Clear All (local)</button>
      </div>
    </div>
    <div class="card">
      <h3>Recent</h3>
      <table class="table">
        <thead>
          <tr><th>Sender</th><th>Time</th><th>Message</th></tr>
        </thead>
        <tbody id="msg-list">
          ${
            msgs.map(m => `
              <tr>
                <td>${m.sender} (${m.role})</td>
                <td>${new Date(m.time).toLocaleString()}</td>
                <td>${escapeHtml(m.text)}</td>
              </tr>
            `).join('') || `<tr><td colspan="3"><em>No messages yet.</em></td></tr>`
          }
        </tbody>
      </table>
    </div>
  `;
}

function sendMessage() {
  const me = get(LS.current, null);
  const text = document.getElementById('msg-text').value.trim();
  if (!text) return;

  const msgs = get(LS.messages, []);
  msgs.push({
    id: nextId(msgs),
    text,
    sender: me?.username || "Unknown",
    role: me?.role || "guest",
    time: new Date().toISOString()
  });

  set(LS.messages, msgs);
  logActivity('send_message', { sender: me?.username, role: me?.role });
  renderMessages();
}

function clearMessages() {
  if (!confirm('Clear all local messages?')) return;
  set(LS.messages, []);
  logActivity('clear_messages');
  renderMessages();
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

// ---------- Activity ----------
function renderActivity() {
  const wrap = document.getElementById('activity');
  const items = get(LS.activity, []).slice().reverse();
  wrap.innerHTML = `
    <h2>Activity</h2>
    <div class="card">
      ${items.map(a => `
        <div style="padding:8px 0; border-bottom:1px solid var(--line);">
          <div class="small">${new Date(a.time).toLocaleString()} • ${a.user}</div>
          <div><strong>${a.action}</strong> ${a.meta ? `<span class="small">${JSON.stringify(a.meta)}</span>` : ''}</div>
        </div>
      `).join('') || '<div class="small">No activity yet.</div>'}
    </div>
  `;
}
