# Inkwell ✦

A premium, modern full-stack blogging platform built with **Vanilla HTML/CSS/JS** on the frontend, and **Node.js, Express, and SQLite** on the backend. Inkwell features a clean SPA (Single Page Application) router, Markdown rendering, syntax highlighting, user authentication, and interactive commenting/liking capabilities.

---

## 🚀 Features

- **SPA Router**: Smooth client-side routing using the HTML5 History API.
- **Markdown & Syntax Highlighting**: Write your posts using standard Markdown (powered by `marked.js`) and get beautiful, styled code blocks (powered by `highlight.js`).
- **Interactive Engagement**: Express yourself by liking posts and sharing thoughts through the nested commenting system.
- **User Authentication**: Secure register/login flows using JWT (JSON Web Tokens) and bcrypt password hashing.
- **Dynamic Styling**: Sleek glassmorphism details, vibrant HSL gradients, and native CSS custom properties for layout control.

---

## 🛠️ Technology Stack

- **Frontend**: HTML5, Vanilla CSS3, Vanilla JavaScript, Marked, Highlight.js
- **Backend**: Node.js, Express, SQLite3 (via `sqlite3` driver)
- **Security**: JWT authentication, `bcryptjs` password hashing

---

## 📦 Getting Started

### Prerequisites

- Node.js (v16+)
- npm

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/sabari1719s/Blog-Platform.git
   cd Blog-Platform
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Setup environment variables:
   Create a `.env` file in the root directory:
   ```env
   PORT=3000
   JWT_SECRET=your_super_secret_key_here
   JWT_EXPIRES_IN=7d
   ```

4. Start the server (includes automatic SQLite schema initialization & database seeding):
   ```bash
   npm start
   ```
   Or for development (with automatic reloading):
   ```bash
   npm run dev
   ```

5. Open your browser and navigate to `http://localhost:3000`.

---

## 🔑 Demo Credentials

To test the application instantly:
- **Email**: `alice@demo.com`
- **Password**: `password123`
