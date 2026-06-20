const express = require('express');
const db = require('../db');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// GET /api/comments/:postId — get comments for a post
router.get('/:postId', async (req, res, next) => {
  try {
    const post = await db.prepare('SELECT id FROM posts WHERE id = ?').get(req.params.postId);
    if (!post) return res.status(404).json({ error: 'Post not found.' });

    const comments = await db.prepare(`
      SELECT 
        c.id, c.content, c.created_at,
        u.id as user_id, u.username, u.avatar_color
      FROM comments c
      JOIN users u ON c.user_id = u.id
      WHERE c.post_id = ?
      ORDER BY c.created_at ASC
    `).all(req.params.postId);

    res.json({ comments });
  } catch (err) {
    next(err);
  }
});

// POST /api/comments/:postId — add a comment
router.post('/:postId', authMiddleware, async (req, res, next) => {
  try {
    const { content } = req.body;

    if (!content || content.trim().length === 0) {
      return res.status(400).json({ error: 'Comment content cannot be empty.' });
    }

    if (content.length > 2000) {
      return res.status(400).json({ error: 'Comment must be under 2000 characters.' });
    }

    const post = await db.prepare('SELECT id FROM posts WHERE id = ?').get(req.params.postId);
    if (!post) return res.status(404).json({ error: 'Post not found.' });

    const result = await db.prepare(
      'INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)'
    ).run(req.params.postId, req.user.userId, content.trim());

    const comment = await db.prepare(`
      SELECT 
        c.id, c.content, c.created_at,
        u.id as user_id, u.username, u.avatar_color
      FROM comments c
      JOIN users u ON c.user_id = u.id
      WHERE c.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json({
      message: 'Comment added!',
      comment
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/comments/:id — edit a comment
router.put('/:id', authMiddleware, async (req, res, next) => {
  try {
    const comment = await db.prepare('SELECT * FROM comments WHERE id = ?').get(req.params.id);
    if (!comment) return res.status(404).json({ error: 'Comment not found.' });

    if (comment.user_id !== req.user.userId) {
      return res.status(403).json({ error: 'You can only edit your own comments.' });
    }

    const { content } = req.body;
    if (!content || content.trim().length === 0) {
      return res.status(400).json({ error: 'Comment content cannot be empty.' });
    }

    await db.prepare('UPDATE comments SET content = ? WHERE id = ?').run(content.trim(), comment.id);

    const updated = await db.prepare(`
      SELECT c.id, c.content, c.created_at, u.id as user_id, u.username, u.avatar_color
      FROM comments c JOIN users u ON c.user_id = u.id
      WHERE c.id = ?
    `).get(comment.id);

    res.json({ message: 'Comment updated!', comment: updated });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/comments/:id — delete a comment
router.delete('/:id', authMiddleware, async (req, res, next) => {
  try {
    const comment = await db.prepare('SELECT * FROM comments WHERE id = ?').get(req.params.id);
    if (!comment) return res.status(404).json({ error: 'Comment not found.' });

    if (comment.user_id !== req.user.userId) {
      return res.status(403).json({ error: 'You can only delete your own comments.' });
    }

    await db.prepare('DELETE FROM comments WHERE id = ?').run(comment.id);

    res.json({ message: 'Comment deleted.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
