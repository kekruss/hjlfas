const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const db = new sqlite3.Database(':memory:');

db.serialize(() => {
  db.run("CREATE TABLE urls (id INTEGER PRIMARY KEY AUTOINCREMENT, original_url TEXT NOT NULL, short_code TEXT UNIQUE NOT NULL)");
});

function generateShortCode() {
  return Math.random().toString(36).substring(2, 8);
}

app.get('/create', (req, res) => {
  const originalUrl = req.query.url;
  
  if (!originalUrl) {
    return res.status(400).json({ error: 'Параметр url обязателен' });
  }

  let shortCode = generateShortCode();
  
  const insertStmt = db.prepare("INSERT INTO urls (original_url, short_code) VALUES (?, ?)");
  
  function attemptInsert() {
    insertStmt.run(originalUrl, shortCode, function(err) {
      if (err) {
        if (err.code === 'SQLITE_CONSTRAINT') {
          shortCode = generateShortCode();
          attemptInsert();
        } else {
          res.status(500).json({ error: 'Ошибка базы данных' });
        }
      } else {
        res.json({ 
          original_url: originalUrl,
          short_url: `http://localhost:3000/${shortCode}`
        });
      }
    });
  }
  
  attemptInsert();
});

app.get('/:shortCode', (req, res) => {
  const shortCode = req.params.shortCode;
  
  db.get("SELECT original_url FROM urls WHERE short_code = ?", [shortCode], (err, row) => {
    if (err) {
      return res.status(500).json({ error: 'Ошибка базы данных' });
    }
    
    if (row) {
      res.redirect(302, row.original_url);
    } else {
      res.status(404).json({ error: 'URL не найден' });
    }
  });
});

app.listen(3000, () => {
  console.log('Сервер запущен на порту 3000');
});