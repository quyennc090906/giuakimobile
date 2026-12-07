import { DatabaseSync } from 'node:sqlite'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import bcrypt from 'bcryptjs'
const here = path.dirname(fileURLToPath(import.meta.url))
const dbPath = process.env.DB_PATH || path.join(here, 'swiftshop.sqlite')
export const db = new DatabaseSync(dbPath)
db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;')
db.exec(`
  CREATE TABLE IF NOT EXISTS Users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL COLLATE NOCASE UNIQUE, phone TEXT NOT NULL DEFAULT '', password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'buyer' CHECK(role IN ('buyer','seller','admin')), avatar TEXT DEFAULT '', created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS Addresses (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES Users(id) ON DELETE CASCADE, recipient TEXT NOT NULL, phone TEXT NOT NULL, address TEXT NOT NULL, is_default INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS Shops (id INTEGER PRIMARY KEY AUTOINCREMENT, owner_id INTEGER NOT NULL UNIQUE REFERENCES Users(id), name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, description TEXT NOT NULL DEFAULT '', cover_image TEXT DEFAULT '', logo TEXT DEFAULT '', address TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', bank_info TEXT DEFAULT '', status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS ShopFollows (user_id INTEGER NOT NULL REFERENCES Users(id) ON DELETE CASCADE, shop_id INTEGER NOT NULL REFERENCES Shops(id) ON DELETE CASCADE, created_at TEXT NOT NULL, PRIMARY KEY(user_id,shop_id));
  CREATE TABLE IF NOT EXISTS ProductVariants (id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER NOT NULL REFERENCES Products(id) ON DELETE CASCADE, color TEXT NOT NULL DEFAULT '', size TEXT NOT NULL DEFAULT '', stock INTEGER NOT NULL DEFAULT 0 CHECK(stock>=0), UNIQUE(product_id,color,size));
  CREATE TABLE IF NOT EXISTS ProductImages (id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER NOT NULL REFERENCES Products(id) ON DELETE CASCADE, image_url TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS Payments (id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL REFERENCES Orders(id) ON DELETE CASCADE, method TEXT NOT NULL, amount REAL NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','paid','expired','failed')), paid_at TEXT, expires_at TEXT, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS Categories (id INTEGER PRIMARY KEY, name TEXT NOT NULL, parent_id INTEGER REFERENCES Categories(id));
  CREATE TABLE IF NOT EXISTS Sellers (id INTEGER PRIMARY KEY AUTOINCREMENT, shop_name TEXT NOT NULL, owner_name TEXT NOT NULL, phone TEXT NOT NULL, email TEXT NOT NULL, address TEXT NOT NULL, category_id INTEGER REFERENCES Categories(id), description TEXT DEFAULT '', status TEXT NOT NULL DEFAULT 'Đang hoạt động', created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS Products (id INTEGER PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL, price REAL NOT NULL, image TEXT NOT NULL, category_id INTEGER NOT NULL REFERENCES Categories(id), barcode TEXT NOT NULL UNIQUE, colors TEXT NOT NULL DEFAULT '[]', sizes TEXT NOT NULL DEFAULT '[]', is_new INTEGER NOT NULL DEFAULT 0, featured INTEGER NOT NULL DEFAULT 0, seller_id INTEGER REFERENCES Sellers(id), is_active INTEGER NOT NULL DEFAULT 1);
  CREATE TABLE IF NOT EXISTS Orders (id TEXT PRIMARY KEY, customer_name TEXT NOT NULL, phone TEXT NOT NULL, address TEXT NOT NULL, note TEXT DEFAULT '', total REAL NOT NULL, status TEXT NOT NULL DEFAULT 'Chờ xác nhận', created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS OrderItems (id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL REFERENCES Orders(id) ON DELETE CASCADE, product_id INTEGER NOT NULL, product_name TEXT NOT NULL, image TEXT, price REAL NOT NULL, quantity INTEGER NOT NULL, color TEXT DEFAULT '', size TEXT DEFAULT '');
  CREATE INDEX IF NOT EXISTS idx_products_category ON Products(category_id);
  CREATE INDEX IF NOT EXISTS idx_products_barcode ON Products(barcode);
  CREATE INDEX IF NOT EXISTS idx_order_items_order ON OrderItems(order_id);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_sellers_phone ON Sellers(phone);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_sellers_email ON Sellers(email);
`)
const orderCols = db.prepare('PRAGMA table_info(Orders)').all()
if (!orderCols.some((c) => c.name === 'user_id')) db.exec('ALTER TABLE Orders ADD COLUMN user_id INTEGER REFERENCES Users(id);')
const productCols = db.prepare('PRAGMA table_info(Products)').all()
if (!productCols.some((c) => c.name === 'seller_id')) {
  db.exec('ALTER TABLE Products ADD COLUMN seller_id INTEGER REFERENCES Sellers(id);')
}
if (!productCols.some((c) => c.name === 'shop_id')) db.exec('ALTER TABLE Products ADD COLUMN shop_id INTEGER REFERENCES Shops(id);')
if (!productCols.some((c) => c.name === 'is_active')) db.exec('ALTER TABLE Products ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1;')
const count = db.prepare('SELECT COUNT(*) AS count FROM Products').get().count
if (!count) {
  const categories = [
    [1,'Thời trang',null],[2,'Nam',1],[3,'Nữ',1],[4,'Phụ kiện',1],
    [5,'Điện tử',null],[6,'Âm thanh',5],[7,'Phụ kiện công nghệ',5],
    [8,'Nhà cửa',null],[9,'Đồ gia dụng',8],[10,'Trang trí',8],
    [11,'Thể thao',null],[12,'Dụng cụ tập luyện',11]
  ]
  const insertCategory = db.prepare('INSERT INTO Categories (id,name,parent_id) VALUES (?,?,?)')
  for (const row of categories) insertCategory.run(...row)
  const specs = [
    ['Áo thun Essential','Áo thun cotton mềm mại, thoáng mát cho ngày năng động.',329000,'Nam','001000000001',['Trắng','Đen','Xanh'],['S','M','L','XL'],1,1],
    ['Áo sơ mi Oxford','Sơ mi dệt Oxford phom vừa, phù hợp đi làm và dạo phố.',589000,'Nam','001000000002',['Trắng','Xanh nhạt'],['S','M','L','XL'],0,1],
    ['Áo khoác Windbreaker','Áo khoác nhẹ chống gió, dễ gấp gọn mang theo.',899000,'Nam','001000000003',['Đen','Xanh navy'],['M','L','XL'],1,0],
    ['Quần Chino Everyday','Quần chino co giãn nhẹ, đường may tinh gọn.',749000,'Nam','001000000004',['Be','Đen'],['29','30','31','32'],0,0],
    ['Áo len cổ tròn','Chất len dệt mềm, giữ ấm nhẹ nhàng.',699000,'Nữ','001000000005',['Kem','Hồng nhạt'],['S','M','L'],1,0],
    ['Váy Linen Summer','Váy linen thoáng nhẹ với dáng xòe tự nhiên.',829000,'Nữ','001000000006',['Trắng','Vàng nhạt'],['S','M','L'],1,1],
    ['Áo blouse Soft Touch','Blouse cổ vuông thanh lịch, vải mềm dễ chăm sóc.',539000,'Nữ','001000000007',['Trắng','Hồng'],['S','M','L'],0,0],
    ['Túi tote Canvas','Túi canvas dày dặn, ngăn rộng cho đồ dùng hằng ngày.',249000,'Phụ kiện','001000000008',['Kem','Xanh lá'],['Free size'],1,0],
    ['Đồng hồ Minimal','Thiết kế mặt số tinh giản, dây đeo êm tay.',1290000,'Phụ kiện','001000000009',['Đen','Nâu'],['Free size'],0,1],
    ['Kính mát Classic','Tròng chống UV, gọng nhẹ dễ phối đồ.',459000,'Phụ kiện','001000000010',['Đen','Nâu trà'],['Free size'],0,0],
    ['Tai nghe AirBeat','Âm thanh cân bằng, pin dài cho ngày di chuyển.',1590000,'Âm thanh','002000000001',['Đen','Trắng'],['Free size'],1,1],
    ['Loa Bluetooth Mini','Loa nhỏ gọn, âm thanh sống động cho không gian cá nhân.',1190000,'Âm thanh','002000000002',['Xanh navy','Đen'],['Free size'],0,0],
    ['Tai nghe Studio Pro','Chụp tai êm, chống ồn chủ động khi làm việc.',2790000,'Âm thanh','002000000003',['Đen','Bạc'],['Free size'],0,1],
    ['Cáp sạc USB-C','Cáp bền bỉ hỗ trợ sạc nhanh và truyền dữ liệu.',159000,'Phụ kiện công nghệ','002000000004',['Trắng','Đen'],['1m','2m'],1,0],
    ['Sạc nhanh 30W','Củ sạc nhỏ gọn, hỗ trợ nhiều chuẩn bảo vệ.',389000,'Phụ kiện công nghệ','002000000005',['Trắng'],['Free size'],0,0],
    ['Đèn bàn Aura','Đèn bàn ánh sáng dịu, điều chỉnh ba mức sáng.',699000,'Đồ gia dụng','003000000001',['Trắng','Xanh sage'],['Free size'],1,1],
    ['Bình giữ nhiệt 500ml','Thép không gỉ giữ nhiệt tiện dụng cả ngày.',349000,'Đồ gia dụng','003000000002',['Kem','Đen','Xanh'],['500ml'],0,1],
    ['Gối tựa Cozy','Vỏ vải mềm, điểm nhấn ấm áp cho góc nghỉ ngơi.',429000,'Trang trí','003000000003',['Be','Terracotta'],['45x45cm'],1,0],
    ['Bình hoa Form','Bình gốm thủ công với dáng cong tối giản.',579000,'Trang trí','003000000004',['Trắng','Nâu'],['22cm'],0,0],
    ['Thảm yoga Flow','Bề mặt bám tốt, hỗ trợ buổi tập tại nhà.',649000,'Dụng cụ tập luyện','004000000001',['Tím','Xanh lá'],['6mm'],1,1],
    ['Bình nước thể thao','Bình nhẹ, nắp kín, tiện mang theo khi tập.',219000,'Dụng cụ tập luyện','004000000002',['Xanh','Hồng'],['750ml'],0,0],
    ['Dây kháng lực Flex','Bộ dây nhiều mức lực cho bài tập toàn thân.',299000,'Dụng cụ tập luyện','004000000003',['Xanh','Đỏ'],['Bộ 3'],1,0],
    ['Áo hoodie Relax','Hoodie nỉ bông mềm, phom rộng dễ mặc.',990000,'Nam','001000000011',['Xám','Đen'],['M','L','XL'],1,0],
    ['Ví Mini Fold','Ví gập nhỏ gọn, nhiều ngăn thẻ tiện dụng.',389000,'Phụ kiện','001000000012',['Nâu','Đen'],['Free size'],0,0]
  ]
  const colors = {'Trắng':'#e9e9e4','Đen':'#292929','Xanh':'#57947a','Xanh lá':'#70a87e','Xanh navy':'#263b59','Xanh nhạt':'#adcad8','Xanh sage':'#a8b49c','Be':'#c7b397','Kem':'#e2d6bf','Hồng nhạt':'#e7b9c1','Hồng':'#d883a0','Vàng nhạt':'#ddcb86','Nâu':'#795a44','Nâu trà':'#987454','Bạc':'#c3c8cc','Terracotta':'#bd745a','Tím':'#8878ba','Đỏ':'#ca574d','Xám':'#777a7b'}
  const insert = db.prepare('INSERT INTO Products (name,description,price,image,category_id,barcode,colors,sizes,is_new,featured) VALUES (?,?,?,?,?,?,?,?,?,?)')
  specs.forEach((s,i) => {
    const [name,description,price,category,barcode,colorNames,sizes,isNew,featured] = s
    const hue = [350,28,155,195,220,270,300,40][i%8]
    const image = `https://images.unsplash.com/photo-${['1521572163474-6864f9cf17ab','1542291026-7eec264c27ff','1523275335684-37898b6baf30','1526170375885-4d8ecf77b99f','1547887538-e3a2f32cb1cc','1556821840-3a63f95609a7','1529139574466-a303027c1d8b','1515886657613-9f3515b0c78f'][i%8]}?auto=format&fit=crop&w=900&q=85`
    const colorData = colorNames.map(c => ({ name:c, hex:colors[c] || `hsl(${hue},35%,55%)` }))
    insert.run(name,description,price,image,categories.find(c => c[1] === category)?.[0] || 1,barcode,JSON.stringify(colorData),JSON.stringify(sizes),isNew,featured)
  })
}

const demoAccounts = [
  ['Người mua Demo', 'buyer@demo.vn', '0900000001', 'buyer'],
  ['Người bán Demo', 'seller@demo.vn', '0900000002', 'seller'],
  ['Quản trị viên', 'admin@demo.vn', '0900000003', 'admin']
]
const findDemoUser = db.prepare('SELECT id FROM Users WHERE email=?')
const insertDemoUser = db.prepare('INSERT INTO Users(name,email,phone,password_hash,role,created_at) VALUES(?,?,?,?,?,?)')
const insertDemoAddress = db.prepare('INSERT INTO Addresses(user_id,recipient,phone,address,is_default) VALUES(?,?,?,?,1)')
let demoHash = null
for (const [name, email, phone, role] of demoAccounts) {
  if (!findDemoUser.get(email)) {
    demoHash ||= bcrypt.hashSync('SwiftShop@123', 10)
    const info = insertDemoUser.run(name, email, phone, demoHash, role, new Date().toISOString())
    if (role === 'buyer') {
      insertDemoAddress.run(info.lastInsertRowid, name, phone, '123 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh')
    }
  }
}
export function parseProduct(row) {
  if (!row) return null
  return {
    ...row,
    colors: JSON.parse(row.colors || '[]'),
    sizes: JSON.parse(row.sizes || '[]'),
    is_new: Boolean(row.is_new),
    featured: Boolean(row.featured),
    category_name: row.category_name || '',
    seller_name: row.seller_name || ''
  }
}
console.log(`SQLite ready: ${dbPath}`)
