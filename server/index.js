const express = require('express');
const cors = require('cors');
const crypto = require('crypto-js');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Data dosyası yolları
const dataDir = path.join(__dirname, 'data');
const postsFile = path.join(dataDir, 'posts.json');
const tagsFile = path.join(dataDir, 'tags.json');

// Data yapıları
let posts = [];
let tags = {}; // { postId: { tagCount: N, views: N } }

// Başlangıçta data'yı yükle
const loadData = () => {
  try {
    if (fs.existsSync(postsFile)) {
      posts = JSON.parse(fs.readFileSync(postsFile, 'utf-8'));
    }
    if (fs.existsSync(tagsFile)) {
      tags = JSON.parse(fs.readFileSync(tagsFile, 'utf-8'));
    }
  } catch (error) {
    console.error('Error loading data:', error);
  }
};

// Data'yı kaydet
const saveData = () => {
  try {
    fs.writeFileSync(postsFile, JSON.stringify(posts, null, 2));
    fs.writeFileSync(tagsFile, JSON.stringify(tags, null, 2));
  } catch (error) {
    console.error('Error saving data:', error);
  }
};

// Post oluştur (Blockchain hash ile)
app.post('/api/posts', (req, res) => {
  const { content, author } = req.body;

  if (!content || !author) {
    return res.status(400).json({ error: 'Content and author required' });
  }

  const postId = uuidv4();
  const timestamp = new Date().toISOString();
  const hash = crypto
    .SHA256(content + timestamp + postId)
    .toString();

  const post = {
    id: postId,
    content,
    author,
    timestamp,
    hash,
    flaggedAsInappropriate: false,
    inappropriateCount: 0,
    views: 0,
  };

  posts.push(post);
  tags[postId] = { tagCount: 0, views: 0 };
  saveData();

  res.status(201).json(post);
});

// Tüm postları getir
app.get('/api/posts', (req, res) => {
  // Her post'u göster, ama inappropriate status'u döndür
  const postsWithFlags = posts.map((post) => {
    const tagData = tags[post.id] || { tagCount: 0, views: 0 };
    const inappropriateRatio = tagData.views > 0 ? tagData.tagCount / tagData.views : 0;
    
    return {
      ...post,
      inappropriateRatio,
      shouldHide: inappropriateRatio > 0.5, // %50'den fazla
    };
  });

  res.json(postsWithFlags);
});

// Single post getir
app.get('/api/posts/:id', (req, res) => {
  const post = posts.find((p) => p.id === req.params.id);

  if (!post) {
    return res.status(404).json({ error: 'Post not found' });
  }

  // View sayısını artır
  const tagData = tags[post.id] || { tagCount: 0, views: 0 };
  tagData.views = (tagData.views || 0) + 1;
  tags[post.id] = tagData;
  post.views = tagData.views;
  
  saveData();

  const inappropriateRatio = tagData.views > 0 ? tagData.tagCount / tagData.views : 0;

  res.json({
    ...post,
    inappropriateRatio,
    shouldHide: inappropriateRatio > 0.5,
  });
});

// Post'u inappropriate olarak tagla
app.post('/api/posts/:id/tag-inappropriate', (req, res) => {
  const post = posts.find((p) => p.id === req.params.id);

  if (!post) {
    return res.status(404).json({ error: 'Post not found' });
  }

  const tagData = tags[post.id] || { tagCount: 0, views: 0 };
  tagData.tagCount = (tagData.tagCount || 0) + 1;
  tags[post.id] = tagData;
  post.inappropriateCount = tagData.tagCount;

  // Eğer %50'den fazla inappropriate tag alırsa
  if (tagData.views > 0 && tagData.tagCount / tagData.views > 0.5) {
    post.flaggedAsInappropriate = true;
  }

  saveData();

  res.json({
    ...post,
    inappropriateRatio: tagData.views > 0 ? tagData.tagCount / tagData.views : 0,
    shouldHide: post.flaggedAsInappropriate,
  });
});

// Blockchain stats
app.get('/api/stats', (req, res) => {
  const totalPosts = posts.length;
  const flaggedPosts = posts.filter((p) => p.flaggedAsInappropriate).length;
  const totalTags = Object.values(tags).reduce((sum, t) => sum + t.tagCount, 0);

  res.json({
    totalPosts,
    flaggedPosts,
    totalTags,
  });
});

// Data yükle ve server başlat
loadData();

app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
  console.log(`📊 Blockchain system initialized`);
});
