const express = require("express");
const path = require("path");
const crypto = require("crypto");
const sqlite3 = require("sqlite3").verbose();

const app = express();
const PORT = process.env.PORT || 3000;
const dbPath = path.join(__dirname, "orders.db");
const db = new sqlite3.Database(dbPath);
const adminSessions = new Set();
const ADMIN_LOGIN = "Маша";
const ADMIN_PASSWORD = "iii";

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));

function parseCookies(req) {
  const header = req.headers.cookie || "";
  const pairs = header.split(";").map((part) => part.trim()).filter(Boolean);
  const cookies = {};
  for (const pair of pairs) {
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    const key = pair.slice(0, idx);
    const value = decodeURIComponent(pair.slice(idx + 1));
    cookies[key] = value;
  }
  return cookies;
}

function requireAdmin(req, res, next) {
  const cookies = parseCookies(req);
  const sessionId = cookies.admin_session;
  if (sessionId && adminSessions.has(sessionId)) {
    next();
    return;
  }
  res.redirect("/admin-login.html");
}

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      district TEXT,
      address TEXT NOT NULL,
      delivery_date TEXT NOT NULL,
      delivery_time TEXT NOT NULL,
      card_text TEXT,
      comment TEXT,
      no_call INTEGER DEFAULT 0,
      items_json TEXT NOT NULL,
      subtotal INTEGER NOT NULL,
      delivery_price INTEGER NOT NULL,
      total INTEGER NOT NULL,
      created_at TEXT NOT NULL
    )
  `);
});

function runQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onResult(err) {
      if (err) {
        reject(err);
        return;
      }
      resolve(this);
    });
  });
}

function allQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(rows);
    });
  });
}

app.post("/api/orders", async (req, res) => {
  const payload = req.body;
  const customer = payload.customer || {};
  const items = Array.isArray(payload.items) ? payload.items : [];

  if (!customer.name || !customer.phone || !customer.address || !customer.deliveryDate || !customer.deliveryTime) {
    res.status(400).json({ error: "Не все обязательные поля заполнены." });
    return;
  }

  if (items.length === 0) {
    res.status(400).json({ error: "Корзина пустая." });
    return;
  }

  try {
    const now = new Date().toISOString();
    const result = await runQuery(
      `
        INSERT INTO orders (
          customer_name, phone, district, address, delivery_date, delivery_time,
          card_text, comment, no_call, items_json, subtotal, delivery_price, total, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        customer.name,
        customer.phone,
        customer.district || "",
        customer.address,
        customer.deliveryDate,
        customer.deliveryTime,
        customer.cardText || "",
        customer.comment || "",
        customer.noCall ? 1 : 0,
        JSON.stringify(items),
        Number(payload.subtotal || 0),
        Number(payload.deliveryPrice || 0),
        Number(payload.total || 0),
        now,
      ]
    );

    res.status(201).json({ id: result.lastID, createdAt: now });
  } catch (error) {
    res.status(500).json({ error: "Не удалось сохранить заказ." });
  }
});

app.get("/api/orders", requireAdmin, async (_req, res) => {
  try {
    const rows = await allQuery("SELECT * FROM orders ORDER BY created_at DESC");
    const orders = rows.map((row) => ({
      id: row.id,
      customer: {
        name: row.customer_name,
        phone: row.phone,
        district: row.district,
        address: row.address,
        deliveryDate: row.delivery_date,
        deliveryTime: row.delivery_time,
        cardText: row.card_text,
        comment: row.comment,
        noCall: Boolean(row.no_call),
      },
      items: JSON.parse(row.items_json),
      subtotal: row.subtotal,
      deliveryPrice: row.delivery_price,
      total: row.total,
      createdAt: row.created_at,
    }));
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: "Не удалось загрузить заказы." });
  }
});

app.post("/api/admin/login", (req, res) => {
  const { username, password } = req.body;
  if (username !== ADMIN_LOGIN || password !== ADMIN_PASSWORD) {
    res.status(401).json({ error: "Неверный логин или пароль." });
    return;
  }
  const sessionId = crypto.randomUUID();
  adminSessions.add(sessionId);
  res.setHeader("Set-Cookie", `admin_session=${encodeURIComponent(sessionId)}; Path=/; HttpOnly; SameSite=Lax`);
  res.json({ ok: true });
});

app.post("/api/admin/logout", (req, res) => {
  const cookies = parseCookies(req);
  const sessionId = cookies.admin_session;
  if (sessionId) {
    adminSessions.delete(sessionId);
  }
  res.setHeader("Set-Cookie", "admin_session=; Path=/; HttpOnly; Max-Age=0; SameSite=Lax");
  res.json({ ok: true });
});

app.get("/admin", requireAdmin, (_req, res) => {
  res.sendFile(path.join(__dirname, "admin.html"));
});

app.listen(PORT, () => {
  console.log(`Server started on http://localhost:${PORT}`);
});
