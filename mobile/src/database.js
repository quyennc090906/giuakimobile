import * as SQLite from 'expo-sqlite';

let dbPromise;
let readyPromise;
export function getDb() {
  if (!dbPromise) dbPromise = SQLite.openDatabaseAsync('swiftshop.db');
  return dbPromise;
}

export async function initializeDb() {
  if (!readyPromise) readyPromise = (async () => {
    const db = await getDb();
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY NOT NULL,
        customer_name TEXT NOT NULL,
        phone TEXT NOT NULL,
        address TEXT NOT NULL,
        note TEXT DEFAULT '',
        total REAL NOT NULL,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL,
        payload TEXT NOT NULL,
        synced INTEGER NOT NULL DEFAULT 0
      );
    `);
    return db;
  })();
  return readyPromise;
}

export async function saveLocalOrder(order, synced = false) {
  const db = await initializeDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO orders (id, customer_name, phone, address, note, total, status, created_at, payload, synced)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    order.id, order.customer_name, order.phone, order.address, order.note || '',
    order.total, order.status || 'Chờ xác nhận', order.created_at,
    JSON.stringify(order), synced ? 1 : 0
  );
}

export async function getLocalOrders() {
  const db = await initializeDb();
  const rows = await db.getAllAsync('SELECT payload FROM orders ORDER BY created_at DESC;');
  return rows.map((row) => JSON.parse(row.payload));
}

export async function getPendingOrders() {
  const db = await initializeDb();
  const rows = await db.getAllAsync('SELECT payload FROM orders WHERE synced = 0 ORDER BY created_at;');
  return rows.map((row) => JSON.parse(row.payload));
}

export async function markOrderSynced(id, serverOrder) {
  const db = await initializeDb();
  await db.runAsync('UPDATE orders SET payload = ?, status = ?, synced = 1 WHERE id = ?;',
    JSON.stringify(serverOrder), serverOrder.status || 'Chờ xác nhận', id);
}
