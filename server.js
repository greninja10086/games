const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const app = express();
const PORT = 3006;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '67231819s';
const DATA_FILE = path.join(__dirname, 'cabinet.json');
const UPLOAD_DIR = path.join(__dirname, 'public', 'uploads');

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, Date.now() + '-' + Math.round(Math.random() * 1e5) + ext);
  }
});
const upload = multer({ storage, limits: { fileSize: 15 * 1024 * 1024 } });

app.use(express.json());

function checkAuth(req, res, next) {
  const pwd = req.headers['x-admin-password'] || req.query.pwd;
  if (pwd !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: '柜锁密码错误' });
  }
  next();
}

// 保护上传的图片，没密码连图片都打不开
app.use('/uploads', checkAuth, express.static(UPLOAD_DIR));

// 公开网页外壳（未解锁时只显示紧闭的木柜门）
app.use(express.static(path.join(__dirname, 'public')));

if (!fs.existsSync(DATA_FILE)) {
  const initialData = [
    {
      id: 1,
      category: '游戏',
      title: '黎明杀机 (Dead by Daylight)',
      cover: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/381210/header.jpg',
      tag: 'PC / 联机对抗',
      rating: 9.0,
      review: '人类与杀手的心理博弈，虽然经常血压拉满但还是忍不住开下一把。',
      updatedAt: new Date().toISOString().split('T')[0]
    }
  ];
  fs.writeFileSync(DATA_FILE, JSON.stringify(initialData, null, 2), 'utf8');
}

function readItems() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch (e) {
    return [];
  }
}

function writeItems(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
}

app.post('/api/auth', checkAuth, (req, res) => {
  res.json({ ok: true });
});

app.get('/api/items', checkAuth, (req, res) => {
  res.json(readItems());
});

app.post('/api/upload', checkAuth, upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: '未接收到图片' });
  res.json({ url: `/uploads/${req.file.filename}` });
});

app.post('/api/items', checkAuth, (req, res) => {
  const items = readItems();
  const newItem = {
    id: Date.now(),
    category: req.body.category || '游戏',
    title: req.body.title || '未命名藏品',
    cover: req.body.cover || '',
    tag: req.body.tag || '',
    rating: parseFloat(req.body.rating) || 0,
    review: req.body.review || '',
    updatedAt: new Date().toISOString().split('T')[0]
  };
  items.unshift(newItem);
  writeItems(items);
  res.json(newItem);
});

app.put('/api/items/:id', checkAuth, (req, res) => {
  const items = readItems();
  const id = Number(req.params.id);
  const index = items.findIndex(item => item.id === id);
  if (index === -1) return res.status(404).json({ error: '未找到该条目' });

  items[index] = {
    ...items[index],
    category: req.body.category,
    title: req.body.title,
    cover: req.body.cover,
    tag: req.body.tag,
    rating: parseFloat(req.body.rating) || 0,
    review: req.body.review,
    updatedAt: new Date().toISOString().split('T')[0]
  };
  writeItems(items);
  res.json(items[index]);
});

app.delete('/api/items/:id', checkAuth, (req, res) => {
  let items = readItems();
  const id = Number(req.params.id);
  items = items.filter(item => item.id !== id);
  writeItems(items);
  res.json({ ok: true });
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`Wood Cabinet running on http://127.0.0.1:${PORT}`);
});
