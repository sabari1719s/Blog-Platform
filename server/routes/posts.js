const express = require('express');
const db = require('../db');
const { authMiddleware, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// GET /api/posts — list all posts with pagination
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const tag = req.query.tag || null;
    const search = req.query.search || null;
    const authorId = req.query.author || null;

    let query = `
      SELECT 
        p.id, p.title, p.excerpt, p.cover_color, p.tags, p.views, p.created_at, p.updated_at,
        u.id as author_id, u.username as author_name, u.avatar_color as author_color,
        COUNT(DISTINCT c.id) as comment_count,
        COUNT(DISTINCT l.id) as like_count
      FROM posts p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN comments c ON c.post_id = p.id
      LEFT JOIN likes l ON l.post_id = p.id
      WHERE 1=1
    `;
    const params = [];

    if (tag) {
      query += ` AND p.tags LIKE ?`;
      params.push(`%${tag}%`);
    }

    if (search) {
      query += ` AND (p.title LIKE ? OR p.excerpt LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`);
    }

    if (authorId) {
      query += ` AND p.user_id = ?`;
      params.push(authorId);
    }

    query += ` GROUP BY p.id ORDER BY p.created_at DESC LIMIT ? OFFSET ?`;
    params.push(limit, offset);

    const posts = await db.prepare(query).all(...params);

    // Get total count
    let countQuery = `SELECT COUNT(*) as total FROM posts p WHERE 1=1`;
    const countParams = [];
    if (tag) { countQuery += ` AND p.tags LIKE ?`; countParams.push(`%${tag}%`); }
    if (search) { countQuery += ` AND (p.title LIKE ? OR p.excerpt LIKE ?)`; countParams.push(`%${search}%`, `%${search}%`); }
    if (authorId) { countQuery += ` AND p.user_id = ?`; countParams.push(authorId); }

    const countResult = await db.prepare(countQuery).get(...countParams);
    const total = countResult ? countResult.total : 0;

    // Parse tags JSON for each post
    const parsedPosts = posts.map(p => ({
      ...p,
      tags: JSON.parse(p.tags || '[]'),
      is_liked: false // default, handled client-side with token
    }));

    res.json({
      posts: parsedPosts,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: page * limit < total,
        hasPrev: page > 1
      }
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/posts/:id — single post
router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const post = await db.prepare(`
      SELECT 
        p.*, 
        u.id as author_id, u.username as author_name, u.avatar_color as author_color, u.bio as author_bio,
        COUNT(DISTINCT c.id) as comment_count,
        COUNT(DISTINCT l.id) as like_count
      FROM posts p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN comments c ON c.post_id = p.id
      LEFT JOIN likes l ON l.post_id = p.id
      WHERE p.id = ?
      GROUP BY p.id
    `).get(req.params.id);

    if (!post) {
      return res.status(404).json({ error: 'Post not found.' });
    }

    // Increment view count
    await db.prepare('UPDATE posts SET views = views + 1 WHERE id = ?').run(post.id);

    // Check if current user liked this post
    let isLiked = false;
    if (req.user) {
      const like = await db.prepare('SELECT id FROM likes WHERE post_id = ? AND user_id = ?').get(post.id, req.user.userId);
      isLiked = !!like;
    }

    res.json({
      post: {
        ...post,
        tags: JSON.parse(post.tags || '[]'),
        views: post.views + 1,
        is_liked: isLiked
      }
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/posts — create post
router.post('/', authMiddleware, async (req, res, next) => {
  try {
    const { title, excerpt, content, cover_color, tags } = req.body;

    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required.' });
    }

    if (title.length > 200) {
      return res.status(400).json({ error: 'Title must be under 200 characters.' });
    }

    const finalExcerpt = excerpt || content.replace(/[#*`]/g, '').substring(0, 200) + '...';
    const finalColor = cover_color || '#6366f1';
    const finalTags = Array.isArray(tags) ? JSON.stringify(tags) : (tags || '[]');

    const result = await db.prepare(
      'INSERT INTO posts (user_id, title, excerpt, content, cover_color, tags) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(req.user.userId, title, finalExcerpt, content, finalColor, finalTags);

    const post = await db.prepare(`
      SELECT p.*, u.username as author_name, u.avatar_color as author_color
      FROM posts p JOIN users u ON p.user_id = u.id
      WHERE p.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json({
      message: 'Post created successfully!',
      post: { ...post, tags: JSON.parse(post.tags || '[]') }
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/posts/:id — edit post
router.put('/:id', authMiddleware, async (req, res, next) => {
  try {
    const post = await db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);

    if (!post) {
      return res.status(404).json({ error: 'Post not found.' });
    }

    if (post.user_id !== req.user.userId) {
      return res.status(403).json({ error: 'You can only edit your own posts.' });
    }

    const { title, excerpt, content, cover_color, tags } = req.body;

    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required.' });
    }

    const finalExcerpt = excerpt || content.replace(/[#*`]/g, '').substring(0, 200) + '...';
    const finalTags = Array.isArray(tags) ? JSON.stringify(tags) : (tags || post.tags);

    await db.prepare(`
      UPDATE posts 
      SET title = ?, excerpt = ?, content = ?, cover_color = ?, tags = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(title, finalExcerpt, content, cover_color || post.cover_color, finalTags, post.id);

    const updatedPost = await db.prepare(`
      SELECT p.*, u.username as author_name, u.avatar_color as author_color
      FROM posts p JOIN users u ON p.user_id = u.id
      WHERE p.id = ?
    `).get(post.id);

    res.json({
      message: 'Post updated successfully!',
      post: { ...updatedPost, tags: JSON.parse(updatedPost.tags || '[]') }
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/posts/:id — delete post
router.delete('/:id', authMiddleware, async (req, res, next) => {
  try {
    const post = await db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);

    if (!post) {
      return res.status(404).json({ error: 'Post not found.' });
    }

    if (post.user_id !== req.user.userId) {
      return res.status(403).json({ error: 'You can only delete your own posts.' });
    }

    await db.prepare('DELETE FROM posts WHERE id = ?').run(post.id);

    res.json({ message: 'Post deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

// POST /api/posts/:id/like — toggle like
router.post('/:id/like', authMiddleware, async (req, res, next) => {
  try {
    const post = await db.prepare('SELECT id FROM posts WHERE id = ?').get(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found.' });

    const existing = await db.prepare('SELECT id FROM likes WHERE post_id = ? AND user_id = ?').get(post.id, req.user.userId);

    if (existing) {
      await db.prepare('DELETE FROM likes WHERE post_id = ? AND user_id = ?').run(post.id, req.user.userId);
      const { count } = await db.prepare('SELECT COUNT(*) as count FROM likes WHERE post_id = ?').get(post.id);
      res.json({ liked: false, like_count: count });
    } else {
      await db.prepare('INSERT INTO likes (post_id, user_id) VALUES (?, ?)').run(post.id, req.user.userId);
      const { count } = await db.prepare('SELECT COUNT(*) as count FROM likes WHERE post_id = ?').get(post.id);
      res.json({ liked: true, like_count: count });
    }
  } catch (err) {
    next(err);
  }
});

module.exports = router;
