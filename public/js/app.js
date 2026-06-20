/* =============================================
   INKWELL BLOG PLATFORM — MAIN APP (SPA)
   ============================================= */

'use strict';

// ========================
// STATE MANAGEMENT
// ========================
const State = {
  user: null,
  token: null,
  currentPage: 1,
  searchQuery: '',
  activeTag: '',

  init() {
    this.token = localStorage.getItem('inkwell_token');
    const userData = localStorage.getItem('inkwell_user');
    if (userData) {
      try { this.user = JSON.parse(userData); } catch { this.user = null; }
    }
  },

  setUser(user, token) {
    this.user = user;
    this.token = token;
    if (token) localStorage.setItem('inkwell_token', token);
    if (user) localStorage.setItem('inkwell_user', JSON.stringify(user));
  },

  clearUser() {
    this.user = null;
    this.token = null;
    localStorage.removeItem('inkwell_token');
    localStorage.removeItem('inkwell_user');
  }
};

// ========================
// API CLIENT
// ========================
const API = {
  base: '/api',

  async request(method, path, body = null, auth = false) {
    const headers = { 'Content-Type': 'application/json' };
    if (auth && State.token) {
      headers['Authorization'] = `Bearer ${State.token}`;
    }

    const opts = { method, headers };
    if (body) opts.body = JSON.stringify(body);

    const res = await fetch(this.base + path, opts);
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }

    return data;
  },

  get: (path, auth = false) => API.request('GET', path, null, auth),
  post: (path, body, auth = false) => API.request('POST', path, body, auth),
  put: (path, body, auth = false) => API.request('PUT', path, body, auth),
  delete: (path, auth = false) => API.request('DELETE', path, null, auth),

  // Posts
  getPosts: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return API.get(`/posts${q ? '?' + q : ''}`, !!State.token);
  },
  getPost: (id) => API.get(`/posts/${id}`, !!State.token),
  createPost: (data) => API.post('/posts', data, true),
  updatePost: (id, data) => API.put(`/posts/${id}`, data, true),
  deletePost: (id) => API.delete(`/posts/${id}`, true),
  likePost: (id) => API.post(`/posts/${id}/like`, {}, true),

  // Comments
  getComments: (postId) => API.get(`/comments/${postId}`),
  addComment: (postId, content) => API.post(`/comments/${postId}`, { content }, true),
  deleteComment: (id) => API.delete(`/comments/${id}`, true),

  // Auth
  register: (data) => API.post('/auth/register', data),
  login: (data) => API.post('/auth/login', data),
  getMe: () => API.get('/auth/me', true),
};

// ========================
// ROUTER
// ========================
const Router = {
  routes: {
    '': 'home',
    'post': 'postDetail',
    'new': 'editor',
    'edit': 'editor',
    'profile': 'profile',
  },

  init() {
    window.addEventListener('popstate', () => this.resolve());
    this.resolve();
  },

  navigate(path, pushState = true) {
    if (pushState) history.pushState({}, '', path);
    this.resolve();
  },

  resolve() {
    const hash = window.location.pathname.split('/').filter(Boolean);
    const page = hash[0] || '';
    const id = hash[1] || null;

    const handler = this.routes[page] || (page ? 'notFound' : 'home');
    Pages[handler]?.(id);
    updateNavAuth();
  }
};

// ========================
// UTILITIES
// ========================
function formatDate(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function timeAgo(dateStr) {
  const date = new Date(dateStr);
  const now = new Date();
  const seconds = Math.floor((now - date) / 1000);

  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(dateStr);
}

function getInitials(username) {
  return username ? username.slice(0, 2).toUpperCase() : '??';
}

function avatarEl(username, color, size = '') {
  const cls = size === 'lg' ? 'author-avatar-lg' : 'author-avatar';
  return `<div class="${cls}" style="background: ${color}">${getInitials(username)}</div>`;
}

function renderMarkdown(content) {
  if (typeof marked !== 'undefined') {
    marked.setOptions({ highlight: (code, lang) => {
      if (typeof hljs !== 'undefined' && lang && hljs.getLanguage(lang)) {
        return hljs.highlight(code, { language: lang }).value;
      }
      return code;
    }, breaks: true });
    return marked.parse(content);
  }
  return `<pre>${content}</pre>`;
}

function getCardEmoji(tags) {
  const map = {
    'JavaScript': '⚡', 'TypeScript': '💎', 'Python': '🐍', 'React': '⚛️',
    'Node.js': '🟢', 'CSS': '🎨', 'Web Dev': '🌐', 'Backend': '🔧',
    'Frontend': '🖥️', 'Design': '✨', 'API': '🔌', 'Database': '🗄️',
    'Security': '🔒', 'Performance': '🚀', 'Testing': '🧪',
  };
  if (tags && tags.length > 0) {
    for (const tag of tags) {
      if (map[tag]) return map[tag];
    }
  }
  return '📝';
}

// ========================
// TOAST SYSTEM
// ========================
function showToast(message, type = 'info', duration = 4000) {
  const container = document.getElementById('toast-container');
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  const id = Date.now();

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.id = `toast-${id}`;
  toast.innerHTML = `
    <span class="toast-icon">${icons[type]}</span>
    <span>${message}</span>
    <button class="toast-close" onclick="removeToast(${id})">&times;</button>
  `;

  container.appendChild(toast);

  setTimeout(() => removeToast(id), duration);
}

function removeToast(id) {
  const toast = document.getElementById(`toast-${id}`);
  if (toast) {
    toast.classList.add('removing');
    setTimeout(() => toast.remove(), 300);
  }
}

window.removeToast = removeToast;

// ========================
// CONFIRM DIALOG
// ========================
function showConfirm(title, message) {
  return new Promise((resolve) => {
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-message').textContent = message;
    const modal = document.getElementById('confirm-modal');
    modal.classList.add('open');

    const ok = document.getElementById('confirm-ok');
    const cancel = document.getElementById('confirm-cancel');

    const cleanup = () => {
      modal.classList.remove('open');
      ok.replaceWith(ok.cloneNode(true));
      cancel.replaceWith(cancel.cloneNode(true));
    };

    document.getElementById('confirm-ok').onclick = () => { cleanup(); resolve(true); };
    document.getElementById('confirm-cancel').onclick = () => { cleanup(); resolve(false); };
  });
}

// ========================
// AUTH MODAL
// ========================
const AuthModal = {
  open(mode = 'login') {
    document.getElementById('auth-modal').classList.add('open');
    this.render(mode);
  },

  close() {
    document.getElementById('auth-modal').classList.remove('open');
  },

  render(mode) {
    const isLogin = mode === 'login';
    document.getElementById('auth-modal-content').innerHTML = `
      <div class="auth-logo">
        <span class="auth-logo-icon">✦</span>
      </div>
      <h2 class="auth-title" id="auth-modal-title">${isLogin ? 'Welcome back' : 'Join Inkwell'}</h2>
      <p class="auth-subtitle">${isLogin ? 'Sign in to your account' : 'Create your free account'}</p>

      <form class="auth-form" id="auth-form">
        ${!isLogin ? `
          <div class="form-group">
            <label class="form-label" for="auth-username">Username</label>
            <input type="text" id="auth-username" class="form-input" placeholder="your_username" required minlength="3" />
          </div>
        ` : ''}
        <div class="form-group">
          <label class="form-label" for="auth-email">Email</label>
          <input type="email" id="auth-email" class="form-input" placeholder="you@example.com" required />
        </div>
        <div class="form-group">
          <label class="form-label" for="auth-password">Password</label>
          <input type="password" id="auth-password" class="form-input" placeholder="${isLogin ? 'Your password' : 'Min. 6 characters'}" required minlength="6" />
        </div>

        ${isLogin ? `
          <div class="demo-credentials">
            <strong>Demo:</strong> alice@demo.com / password123
          </div>
        ` : ''}

        <button type="submit" class="btn btn-primary w-full btn-lg" id="auth-submit-btn">
          ${isLogin ? '🔐 Sign In' : '🚀 Create Account'}
        </button>
      </form>

      <div class="auth-switch">
        ${isLogin 
          ? `Don't have an account? <button id="auth-switch-btn">Sign up</button>`
          : `Already have an account? <button id="auth-switch-btn">Sign in</button>`
        }
      </div>
    `;

    document.getElementById('auth-switch-btn').onclick = () => this.render(isLogin ? 'register' : 'login');

    document.getElementById('auth-form').onsubmit = async (e) => {
      e.preventDefault();
      const btn = document.getElementById('auth-submit-btn');
      btn.disabled = true;
      btn.textContent = 'Please wait...';

      try {
        const email = document.getElementById('auth-email').value;
        const password = document.getElementById('auth-password').value;

        let data;
        if (isLogin) {
          data = await API.login({ email, password });
        } else {
          const username = document.getElementById('auth-username').value;
          data = await API.register({ username, email, password });
        }

        State.setUser(data.user, data.token);
        this.close();
        showToast(data.message || (isLogin ? 'Welcome back!' : 'Account created!'), 'success');
        updateNavAuth();
        Router.navigate('/');
      } catch (err) {
        showToast(err.message, 'error');
        btn.disabled = false;
        btn.textContent = isLogin ? '🔐 Sign In' : '🚀 Create Account';
      }
    };
  }
};

// ========================
// NAV RENDER
// ========================
function updateNavAuth() {
  const area = document.getElementById('auth-nav-area');
  if (!area) return;

  if (State.user) {
    area.innerHTML = `
      <button class="btn btn-primary btn-sm" id="nav-write-btn">✏️ Write</button>
      <div class="nav-avatar-wrapper" id="nav-avatar-btn" title="${State.user.username}" style="cursor:pointer">
        ${avatarEl(State.user.username, State.user.avatar_color)}
      </div>
    `;
    document.getElementById('nav-write-btn').onclick = () => Router.navigate('/new');
    document.getElementById('nav-avatar-btn').onclick = () => Router.navigate(`/profile/${State.user.id}`);
  } else {
    area.innerHTML = `
      <button class="btn btn-ghost btn-sm" id="nav-login-btn">Sign In</button>
      <button class="btn btn-primary btn-sm" id="nav-register-btn">Get Started</button>
    `;
    document.getElementById('nav-login-btn').onclick = () => AuthModal.open('login');
    document.getElementById('nav-register-btn').onclick = () => AuthModal.open('register');
  }
}

// ========================
// PAGES
// ========================
const Pages = {

  // ---- HOME PAGE ----
  async home() {
    const app = document.getElementById('app');
    app.innerHTML = `
      <div class="hero">
        <div class="container hero-content">
          <div class="hero-badge"><span class="hero-badge-dot"></span>✦ Modern Blogging Platform</div>
          <h1 class="hero-title">
            Where Great Ideas<br/>
            <span class="gradient-text">Come to Life</span>
          </h1>
          <p class="hero-subtitle">
            Discover insightful stories, share your expertise, and connect with a community of curious minds.
          </p>
          <div class="hero-actions" id="hero-actions">
            ${State.user
              ? `<button class="btn btn-primary btn-lg" onclick="Router.navigate('/new')">✏️ Start Writing</button>
                 <button class="btn btn-secondary btn-lg" onclick="document.getElementById('posts-section').scrollIntoView({behavior:'smooth'})">📖 Read Posts</button>`
              : `<button class="btn btn-primary btn-lg" id="hero-cta-register">🚀 Start for Free</button>
                 <button class="btn btn-secondary btn-lg" onclick="document.getElementById('posts-section').scrollIntoView({behavior:'smooth'})">📖 Explore Posts</button>`
            }
          </div>
          <div class="hero-stats" id="hero-stats">
            <div class="stat-item">
              <div class="stat-number" id="stat-posts">...</div>
              <div class="stat-label">Posts</div>
            </div>
            <div class="stat-item">
              <div class="stat-number" id="stat-comments">...</div>
              <div class="stat-label">Comments</div>
            </div>
            <div class="stat-item">
              <div class="stat-number" id="stat-readers">1K+</div>
              <div class="stat-label">Readers</div>
            </div>
          </div>
        </div>
      </div>

      <section id="posts-section" style="padding: 0 0 5rem">
        <div class="container">
          <div class="section-header">
            <div>
              <h2 class="section-title">Latest Posts</h2>
              <p class="section-subtitle">Fresh ideas from our community</p>
            </div>
            ${State.user ? `<button class="btn btn-primary btn-sm" onclick="Router.navigate('/new')">+ New Post</button>` : ''}
          </div>

          <div class="tag-filter-bar" id="tag-filter-bar">
            <button class="tag-btn active" data-tag="">All</button>
            <button class="tag-btn" data-tag="JavaScript">JavaScript</button>
            <button class="tag-btn" data-tag="CSS">CSS</button>
            <button class="tag-btn" data-tag="Node.js">Node.js</button>
            <button class="tag-btn" data-tag="Web Dev">Web Dev</button>
            <button class="tag-btn" data-tag="Backend">Backend</button>
            <button class="tag-btn" data-tag="React">React</button>
            <button class="tag-btn" data-tag="Clean Code">Clean Code</button>
            <button class="tag-btn" data-tag="REST API">REST API</button>
          </div>

          <div class="posts-grid" id="posts-grid">
            ${[1,2,3,4,5,6].map(() => `<div class="post-card" style="height:280px;background:linear-gradient(135deg,#16161f,#1e1e2a);animation:pulse 1.5s ease infinite"></div>`).join('')}
          </div>
          <div id="pagination-container"></div>
        </div>
      </section>
    `;

    // Set up hero CTA
    const heroCta = document.getElementById('hero-cta-register');
    if (heroCta) heroCta.onclick = () => AuthModal.open('register');

    // Tag filter
    document.getElementById('tag-filter-bar').addEventListener('click', (e) => {
      const btn = e.target.closest('.tag-btn');
      if (!btn) return;
      document.querySelectorAll('.tag-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      State.activeTag = btn.dataset.tag;
      State.currentPage = 1;
      this.loadPosts();
    });

    await this.loadPosts();
    this.loadStats();
  },

  async loadPosts() {
    const grid = document.getElementById('posts-grid');
    if (!grid) return;

    try {
      const params = { page: State.currentPage, limit: 9 };
      if (State.activeTag) params.tag = State.activeTag;
      if (State.searchQuery) params.search = State.searchQuery;

      const data = await API.getPosts(params);
      const { posts, pagination } = data;

      if (posts.length === 0) {
        grid.innerHTML = `
          <div class="empty-state" style="grid-column:1/-1">
            <div class="empty-icon">📭</div>
            <h3 class="empty-title">No posts found</h3>
            <p class="empty-text">${State.activeTag ? `No posts tagged with "${State.activeTag}" yet.` : 'Be the first to write!'}</p>
            ${State.user ? `<button class="btn btn-primary" onclick="Router.navigate('/new')">✏️ Write First Post</button>` : ''}
          </div>
        `;
      } else {
        grid.innerHTML = posts.map(post => this.renderPostCard(post)).join('');
        grid.querySelectorAll('.post-card').forEach(card => {
          card.addEventListener('click', () => Router.navigate(`/post/${card.dataset.postId}`));
        });
      }

      // Update stats
      const statPosts = document.getElementById('stat-posts');
      if (statPosts) statPosts.textContent = pagination.total + '+';

      // Pagination
      const paginationEl = document.getElementById('pagination-container');
      if (paginationEl) {
        paginationEl.innerHTML = this.renderPagination(pagination);
        paginationEl.querySelectorAll('.pagination-btn[data-page]').forEach(btn => {
          btn.onclick = () => {
            State.currentPage = parseInt(btn.dataset.page);
            this.loadPosts();
            document.getElementById('posts-section')?.scrollIntoView({ behavior: 'smooth' });
          };
        });
      }
    } catch (err) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><div class="empty-icon">⚠️</div><h3 class="empty-title">Error loading posts</h3><p class="empty-text">${err.message}</p></div>`;
    }
  },

  async loadStats() {
    try {
      const data = await API.getPosts({ limit: 1 });
      const statComments = document.getElementById('stat-comments');
      if (statComments) statComments.textContent = '50+';
    } catch {}
  },

  renderPostCard(post) {
    const emoji = getCardEmoji(post.tags);
    return `
      <article class="post-card" data-post-id="${post.id}" role="button" tabindex="0" aria-label="Read ${post.title}">
        <div class="post-card-cover" style="background: linear-gradient(135deg, ${post.cover_color}22, ${post.cover_color}44)">
          <div class="post-card-cover-bg">${emoji}</div>
          <div class="post-card-cover-overlay"></div>
        </div>
        <div class="post-card-body">
          <div class="post-card-meta">
            ${avatarEl(post.author_name, post.author_color)}
            <span class="author-name">${post.author_name}</span>
            <span class="post-date">${timeAgo(post.created_at)}</span>
          </div>
          <h3 class="post-card-title">${escapeHtml(post.title)}</h3>
          <p class="post-card-excerpt">${escapeHtml(post.excerpt)}</p>
          <div class="post-card-footer">
            <div class="post-tags">
              ${(post.tags || []).slice(0, 2).map(tag => `<span class="post-tag">${escapeHtml(tag)}</span>`).join('')}
            </div>
            <div class="post-stats">
              <span class="post-stat">💬 ${post.comment_count || 0}</span>
              <span class="post-stat">❤️ ${post.like_count || 0}</span>
              <span class="post-stat">👁 ${post.views || 0}</span>
            </div>
          </div>
        </div>
      </article>
    `;
  },

  renderPagination(pagination) {
    if (pagination.totalPages <= 1) return '';
    let html = `<div class="pagination">`;
    html += `<button class="pagination-btn" data-page="${pagination.page - 1}" ${!pagination.hasPrev ? 'disabled' : ''}>←</button>`;
    for (let i = 1; i <= pagination.totalPages; i++) {
      if (i === 1 || i === pagination.totalPages || Math.abs(i - pagination.page) <= 1) {
        html += `<button class="pagination-btn ${i === pagination.page ? 'active' : ''}" data-page="${i}">${i}</button>`;
      } else if (Math.abs(i - pagination.page) === 2) {
        html += `<span style="color:var(--text-muted);padding:0 4px">…</span>`;
      }
    }
    html += `<button class="pagination-btn" data-page="${pagination.page + 1}" ${!pagination.hasNext ? 'disabled' : ''}>→</button>`;
    html += `</div>`;
    return html;
  },

  // ---- POST DETAIL PAGE ----
  async postDetail(id) {
    const app = document.getElementById('app');
    app.innerHTML = `<div class="page-loader"><div class="loader-spinner"></div></div>`;

    try {
      const { post } = await API.getPost(id);
      const isOwner = State.user && State.user.id === post.author_id;

      app.innerHTML = `
        <div class="post-detail-page">
          <div class="post-detail-header">
            <a href="/" onclick="Router.navigate('/');return false;" style="display:inline-flex;align-items:center;gap:8px;color:var(--text-muted);font-size:0.85rem;margin-bottom:1.5rem;text-decoration:none">
              ← Back to posts
            </a>

            <div class="post-detail-tags">
              ${(post.tags || []).map(tag => `<span class="post-tag">${escapeHtml(tag)}</span>`).join('')}
            </div>

            <h1 class="post-detail-title">${escapeHtml(post.title)}</h1>

            <div class="post-detail-meta">
              <div class="post-author-info">
                ${avatarEl(post.author_name, post.author_color, 'lg')}
                <div class="author-details">
                  <div class="author-name">${escapeHtml(post.author_name)}</div>
                  <div class="post-date">${formatDate(post.created_at)} · ${post.views} views</div>
                </div>
              </div>
              <div class="post-detail-stats">
                <button class="post-like-btn ${post.is_liked ? 'liked' : ''}" id="like-btn">
                  ${post.is_liked ? '❤️' : '🤍'} <span id="like-count">${post.like_count}</span>
                </button>
                ${isOwner ? `
                  <button class="btn btn-secondary btn-sm" id="edit-post-btn">✏️ Edit</button>
                  <button class="btn btn-danger btn-sm" id="delete-post-btn">🗑️ Delete</button>
                ` : ''}
              </div>
            </div>
          </div>

          <div class="markdown-content" id="post-content">
            ${renderMarkdown(post.content)}
          </div>

          <div class="comments-section" id="comments-section">
            <div class="comments-header">
              <h2 class="comments-title">Comments</h2>
              <span class="comments-count-badge" id="comments-count">${post.comment_count}</span>
            </div>
            ${State.user
              ? `
                <div class="comment-form">
                  <div class="comment-form-header">
                    ${avatarEl(State.user.username, State.user.avatar_color)}
                    <span class="comment-form-author">${escapeHtml(State.user.username)}</span>
                  </div>
                  <textarea class="comment-textarea" id="comment-textarea" placeholder="Share your thoughts..."></textarea>
                  <div class="comment-form-footer">
                    <button class="btn btn-primary btn-sm" id="submit-comment-btn">Post Comment</button>
                  </div>
                </div>
              `
              : `
                <div class="comment-login-prompt">
                  <p>Join the conversation — <button class="btn btn-primary btn-sm" id="login-to-comment">Sign in to comment</button></p>
                </div>
              `
            }
            <div id="comments-list">
              <div class="page-loader" style="min-height:100px"><div class="loader-spinner"></div></div>
            </div>
          </div>
        </div>
      `;

      // Apply syntax highlighting
      if (typeof hljs !== 'undefined') {
        document.querySelectorAll('pre code').forEach(el => hljs.highlightElement(el));
      }

      // Like button
      const likeBtn = document.getElementById('like-btn');
      if (likeBtn) {
        likeBtn.onclick = async () => {
          if (!State.user) { AuthModal.open('login'); return; }
          try {
            const res = await API.likePost(post.id);
            likeBtn.classList.toggle('liked', res.liked);
            likeBtn.innerHTML = `${res.liked ? '❤️' : '🤍'} <span id="like-count">${res.like_count}</span>`;
          } catch (err) {
            showToast(err.message, 'error');
          }
        };
      }

      // Edit / Delete
      document.getElementById('edit-post-btn')?.addEventListener('click', () => Router.navigate(`/edit/${post.id}`));
      document.getElementById('delete-post-btn')?.addEventListener('click', async () => {
        const yes = await showConfirm('Delete Post?', 'This action cannot be undone. The post and all comments will be permanently deleted.');
        if (!yes) return;
        try {
          await API.deletePost(post.id);
          showToast('Post deleted.', 'success');
          Router.navigate('/');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });

      // Login to comment
      document.getElementById('login-to-comment')?.addEventListener('click', () => AuthModal.open('login'));

      // Submit comment
      document.getElementById('submit-comment-btn')?.addEventListener('click', async () => {
        const textarea = document.getElementById('comment-textarea');
        const content = textarea.value.trim();
        if (!content) { showToast('Please write something first!', 'error'); return; }

        const btn = document.getElementById('submit-comment-btn');
        btn.disabled = true;
        btn.textContent = 'Posting...';

        try {
          const res = await API.addComment(post.id, content);
          textarea.value = '';
          this.loadComments(post.id);
          showToast('Comment posted!', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          btn.disabled = false;
          btn.textContent = 'Post Comment';
        }
      });

      // Load comments
      this.loadComments(post.id);

    } catch (err) {
      app.innerHTML = `
        <div class="error-page">
          <div class="error-code">404</div>
          <h2 style="font-size:1.5rem;margin-bottom:1rem">Post Not Found</h2>
          <p style="color:var(--text-muted);margin-bottom:2rem">${err.message}</p>
          <button class="btn btn-primary" onclick="Router.navigate('/')">← Back to Home</button>
        </div>
      `;
    }
  },

  async loadComments(postId) {
    const list = document.getElementById('comments-list');
    if (!list) return;

    try {
      const { comments } = await API.getComments(postId);

      const badge = document.getElementById('comments-count');
      if (badge) badge.textContent = comments.length;

      if (comments.length === 0) {
        list.innerHTML = `<div class="empty-state" style="padding:3rem"><div class="empty-icon">💬</div><p class="empty-text">No comments yet. Be the first!</p></div>`;
        return;
      }

      list.innerHTML = comments.map(c => this.renderComment(c)).join('');

      // Delete comment handlers
      list.querySelectorAll('.comment-delete-btn').forEach(btn => {
        btn.onclick = async () => {
          const yes = await showConfirm('Delete Comment?', 'Your comment will be permanently removed.');
          if (!yes) return;
          try {
            await API.deleteComment(btn.dataset.commentId);
            this.loadComments(postId);
            showToast('Comment deleted.', 'success');
          } catch (err) {
            showToast(err.message, 'error');
          }
        };
      });
    } catch (err) {
      list.innerHTML = `<p style="color:var(--text-muted);text-align:center;padding:2rem">${err.message}</p>`;
    }
  },

  renderComment(comment) {
    const isOwner = State.user && State.user.id === comment.user_id;
    return `
      <div class="comment-item">
        ${avatarEl(comment.username, comment.avatar_color)}
        <div class="comment-body">
          <div class="comment-meta">
            <span class="comment-author">${escapeHtml(comment.username)}</span>
            <span class="comment-date">${timeAgo(comment.created_at)}</span>
            ${isOwner ? `
              <div class="comment-actions">
                <button class="comment-action-btn delete comment-delete-btn" data-comment-id="${comment.id}" title="Delete">🗑️</button>
              </div>
            ` : ''}
          </div>
          <p class="comment-content">${escapeHtml(comment.content).replace(/\n/g, '<br/>')}</p>
        </div>
      </div>
    `;
  },

  // ---- EDITOR PAGE ----
  async editor(id) {
    const app = document.getElementById('app');

    if (!State.user) {
      app.innerHTML = `
        <div class="error-page">
          <div style="font-size:4rem;margin-bottom:1rem">🔒</div>
          <h2 style="font-size:1.5rem;margin-bottom:1rem">Sign In Required</h2>
          <p style="color:var(--text-muted);margin-bottom:2rem">You need to sign in to write posts.</p>
          <button class="btn btn-primary btn-lg" onclick="AuthModal.open('login')">Sign In</button>
        </div>
      `;
      return;
    }

    let existingPost = null;
    const isEdit = !!id;

    if (isEdit) {
      app.innerHTML = `<div class="page-loader"><div class="loader-spinner"></div></div>`;
      try {
        const res = await API.getPost(id);
        existingPost = res.post;
        if (existingPost.author_id !== State.user.id) {
          showToast('You can only edit your own posts.', 'error');
          Router.navigate('/');
          return;
        }
      } catch (err) {
        showToast(err.message, 'error');
        Router.navigate('/');
        return;
      }
    }

    const coverColors = ['#6366f1', '#ec4899', '#14b8a6', '#f59e0b', '#8b5cf6', '#06b6d4', '#10b981', '#f97316', '#ef4444'];
    let selectedColor = existingPost?.cover_color || coverColors[0];
    let currentTags = existingPost?.tags || [];
    let activeTab = 'write';

    app.innerHTML = `
      <div class="editor-page">
        <div class="editor-header">
          <div>
            <h1 class="editor-title-text">${isEdit ? '✏️ Edit Post' : '✍️ New Post'}</h1>
          </div>
          <div style="display:flex;gap:0.75rem">
            <button class="btn btn-ghost" id="editor-cancel-btn">Cancel</button>
            <button class="btn btn-primary" id="editor-submit-btn">${isEdit ? '💾 Update Post' : '🚀 Publish Post'}</button>
          </div>
        </div>

        <div class="editor-form">
          <input type="text" id="editor-title" class="form-input title-input" placeholder="Your post title..." value="${escapeHtml(existingPost?.title || '')}" />

          <div class="form-group">
            <label class="form-label">Excerpt (optional)</label>
            <input type="text" id="editor-excerpt" class="form-input" placeholder="A short description of your post..." value="${escapeHtml(existingPost?.excerpt || '')}" />
          </div>

          <div class="form-group">
            <label class="form-label">Content</label>
            <div class="editor-tabs">
              <button class="editor-tab active" id="tab-write">✏️ Write</button>
              <button class="editor-tab" id="tab-preview">👁️ Preview</button>
            </div>
            <textarea class="content-editor" id="editor-content" placeholder="Write your post in Markdown...&#10;&#10;# Heading&#10;**Bold**, *italic*, \`code\`">${escapeHtml(existingPost?.content || '')}</textarea>
            <div class="preview-area hidden" id="editor-preview"></div>
          </div>

          <div class="form-group">
            <label class="form-label">Cover Color</label>
            <div class="color-picker-group" id="color-picker">
              ${coverColors.map(c => `<div class="color-dot ${c === selectedColor ? 'selected' : ''}" data-color="${c}" style="background:${c}" title="${c}"></div>`).join('')}
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Tags (press Enter or comma to add)</label>
            <div class="tags-input-wrapper" id="tags-input-wrapper">
              ${currentTags.map(t => `<span class="tag-chip" data-tag="${escapeHtml(t)}">${escapeHtml(t)} <button class="tag-chip-remove" data-remove="${escapeHtml(t)}">×</button></span>`).join('')}
              <input type="text" class="tag-text-input" id="tag-input" placeholder="${currentTags.length === 0 ? 'Add tags...' : ''}" />
            </div>
          </div>
        </div>
      </div>
    `;

    // Cancel
    document.getElementById('editor-cancel-btn').onclick = () => history.back();

    // Color picker
    document.getElementById('color-picker').addEventListener('click', (e) => {
      const dot = e.target.closest('.color-dot');
      if (!dot) return;
      selectedColor = dot.dataset.color;
      document.querySelectorAll('.color-dot').forEach(d => d.classList.remove('selected'));
      dot.classList.add('selected');
    });

    // Tags
    const tagInput = document.getElementById('tag-input');
    const tagsWrapper = document.getElementById('tags-input-wrapper');

    function addTag(tag) {
      tag = tag.trim().replace(/,/g, '');
      if (!tag || currentTags.includes(tag) || currentTags.length >= 5) return;
      currentTags.push(tag);
      const chip = document.createElement('span');
      chip.className = 'tag-chip';
      chip.dataset.tag = tag;
      chip.innerHTML = `${escapeHtml(tag)} <button class="tag-chip-remove" data-remove="${escapeHtml(tag)}">×</button>`;
      tagsWrapper.insertBefore(chip, tagInput);
    }

    tagInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        addTag(tagInput.value);
        tagInput.value = '';
      }
      if (e.key === 'Backspace' && !tagInput.value && currentTags.length) {
        currentTags.pop();
        tagsWrapper.querySelectorAll('.tag-chip').forEach((c, i) => { if (i === currentTags.length) c.remove(); });
      }
    });

    tagsWrapper.addEventListener('click', (e) => {
      const btn = e.target.closest('.tag-chip-remove');
      if (!btn) return;
      const tag = btn.dataset.remove;
      currentTags = currentTags.filter(t => t !== tag);
      btn.closest('.tag-chip').remove();
    });

    // Tabs
    document.getElementById('tab-write').onclick = () => {
      activeTab = 'write';
      document.getElementById('tab-write').classList.add('active');
      document.getElementById('tab-preview').classList.remove('active');
      document.getElementById('editor-content').classList.remove('hidden');
      document.getElementById('editor-preview').classList.add('hidden');
    };

    document.getElementById('tab-preview').onclick = () => {
      activeTab = 'preview';
      document.getElementById('tab-preview').classList.add('active');
      document.getElementById('tab-write').classList.remove('active');
      document.getElementById('editor-content').classList.add('hidden');
      const preview = document.getElementById('editor-preview');
      preview.classList.remove('hidden');
      preview.innerHTML = `<div class="markdown-content">${renderMarkdown(document.getElementById('editor-content').value)}</div>`;
      if (typeof hljs !== 'undefined') {
        preview.querySelectorAll('pre code').forEach(el => hljs.highlightElement(el));
      }
    };

    // Submit
    document.getElementById('editor-submit-btn').onclick = async () => {
      const title = document.getElementById('editor-title').value.trim();
      const content = document.getElementById('editor-content').value.trim();
      const excerpt = document.getElementById('editor-excerpt').value.trim();

      if (!title) { showToast('Please add a title!', 'error'); return; }
      if (!content) { showToast('Content cannot be empty!', 'error'); return; }

      const btn = document.getElementById('editor-submit-btn');
      btn.disabled = true;
      btn.textContent = 'Publishing...';

      try {
        const payload = { title, content, excerpt, cover_color: selectedColor, tags: currentTags };
        let res;
        if (isEdit) {
          res = await API.updatePost(id, payload);
        } else {
          res = await API.createPost(payload);
        }
        showToast(res.message, 'success');
        Router.navigate(`/post/${res.post.id}`);
      } catch (err) {
        showToast(err.message, 'error');
        btn.disabled = false;
        btn.textContent = isEdit ? '💾 Update Post' : '🚀 Publish Post';
      }
    };
  },

  // ---- PROFILE PAGE ----
  async profile(id) {
    const app = document.getElementById('app');
    app.innerHTML = `<div class="page-loader"><div class="loader-spinner"></div></div>`;

    const userId = id || State.user?.id;
    if (!userId) {
      AuthModal.open('login');
      return;
    }

    try {
      const data = await API.getPosts({ author: userId, limit: 20 });
      const posts = data.posts;
      const author = posts.length > 0
        ? { id: posts[0].author_id, username: posts[0].author_name, avatar_color: posts[0].author_color }
        : State.user || { username: 'Unknown', avatar_color: '#6366f1' };

      const isOwn = State.user && State.user.id === parseInt(userId);

      app.innerHTML = `
        <div class="profile-page">
          <div class="profile-header">
            <div class="profile-avatar" style="background:${author.avatar_color}">
              ${getInitials(author.username)}
            </div>
            <div>
              <h1 class="profile-name">@${escapeHtml(author.username)}</h1>
              <p class="profile-bio">${isOwn && State.user?.bio ? escapeHtml(State.user.bio) : 'No bio yet.'}</p>
              <div class="profile-meta">
                <span>📝 ${posts.length} posts</span>
                ${isOwn ? `<button class="btn btn-ghost btn-sm" id="logout-btn">🚪 Sign Out</button>` : ''}
              </div>
            </div>
          </div>

          <div class="section-header">
            <h2 class="section-title">${isOwn ? 'My Posts' : `Posts by ${escapeHtml(author.username)}`}</h2>
            ${isOwn ? `<button class="btn btn-primary btn-sm" onclick="Router.navigate('/new')">+ New Post</button>` : ''}
          </div>

          ${posts.length === 0
            ? `<div class="empty-state"><div class="empty-icon">📭</div><h3 class="empty-title">No posts yet</h3><p class="empty-text">${isOwn ? 'Write your first post!' : 'This author hasn\'t posted yet.'}</p>${isOwn ? `<button class="btn btn-primary" onclick="Router.navigate('/new')">✏️ Write First Post</button>` : ''}</div>`
            : `<div class="posts-grid">${posts.map(post => Pages.home.call ? Pages.renderPostCard(post) : Pages.renderPostCard(post)).join('')}</div>`
          }
        </div>
      `;

      // Post card clicks
      document.querySelectorAll('.post-card[data-post-id]').forEach(card => {
        card.addEventListener('click', () => Router.navigate(`/post/${card.dataset.postId}`));
      });

      // Logout
      document.getElementById('logout-btn')?.addEventListener('click', () => {
        State.clearUser();
        showToast('Signed out successfully.', 'info');
        updateNavAuth();
        Router.navigate('/');
      });

    } catch (err) {
      app.innerHTML = `<div class="error-page"><div class="error-code">500</div><p>${err.message}</p><button class="btn btn-primary" onclick="Router.navigate('/')">← Home</button></div>`;
    }
  },

  notFound() {
    document.getElementById('app').innerHTML = `
      <div class="error-page">
        <div class="error-code">404</div>
        <h2 style="font-size:1.5rem;margin-bottom:1rem">Page Not Found</h2>
        <p style="color:var(--text-muted);margin-bottom:2rem">The page you're looking for doesn't exist.</p>
        <button class="btn btn-primary" onclick="Router.navigate('/')">← Back to Home</button>
      </div>
    `;
  }
};


// ========================
// HTML ESCAPE
// ========================
function escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;');
}

// ========================
// GLOBAL SEARCH
// ========================
let searchTimeout;
document.getElementById('global-search').addEventListener('input', (e) => {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    State.searchQuery = e.target.value.trim();
    State.currentPage = 1;
    if (window.location.pathname === '/') {
      Pages.loadPosts();
    } else {
      Router.navigate('/');
    }
  }, 400);
});

// ========================
// MODAL CLOSE ON BACKDROP
// ========================
document.getElementById('auth-modal').addEventListener('click', (e) => {
  if (e.target === document.getElementById('auth-modal')) AuthModal.close();
});
document.getElementById('auth-modal-close').addEventListener('click', () => AuthModal.close());

// ========================
// NAVBAR SCROLL EFFECT
// ========================
window.addEventListener('scroll', () => {
  document.getElementById('navbar').classList.toggle('scrolled', window.scrollY > 20);
}, { passive: true });

// ========================
// BOOT
// ========================
State.init();

// Validate stored token
if (State.token) {
  API.getMe().then(({ user }) => {
    State.setUser(user, State.token);
    updateNavAuth();
  }).catch(() => {
    State.clearUser();
    updateNavAuth();
  });
} else {
  updateNavAuth();
}

Router.init();

// Make globals accessible
window.Router = Router;
window.AuthModal = AuthModal;
window.State = State;
