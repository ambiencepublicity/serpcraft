const fs = require('fs');
const path = require('path');
const { marked } = require('marked');

// Directories
const CONTENT_DIR = path.join(__dirname, 'content/blog');
const TEMPLATES_DIR = path.join(__dirname, 'templates');
const STATIC_DIR = path.join(__dirname, 'static');
const DIST_DIR = path.join(__dirname, 'dist');

// Clean and recreate dist
if (fs.existsSync(DIST_DIR)) fs.rmSync(DIST_DIR, { recursive: true });
fs.mkdirSync(DIST_DIR, { recursive: true });
fs.mkdirSync(path.join(DIST_DIR, 'blog'), { recursive: true });

// Copy static files
fs.cpSync(STATIC_DIR, path.join(DIST_DIR, 'static'), { recursive: true });

// Read site data
const site = JSON.parse(fs.readFileSync(path.join(__dirname, 'site.json'), 'utf8'));

// Remove trailing slash from baseUrl for clean concatenation
const baseUrl = site.baseUrl.replace(/\/+$/, '');

// Helper to render templates
function renderTemplate(templatePath, data) {
  let template = fs.readFileSync(templatePath, 'utf8');
  for (const key in data) {
    const regex = new RegExp(`{{${key}}}`, 'g');
    template = template.replace(regex, data[key]);
  }
  return template;
}

// Read markdown files
const posts = [];
const mdFiles = fs.readdirSync(CONTENT_DIR).filter(f => f.endsWith('.md'));

for (const file of mdFiles) {
  const content = fs.readFileSync(path.join(CONTENT_DIR, file), 'utf8');

  const fmRegex = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/;
  const match = content.match(fmRegex);
  if (!match) continue;

  const fmText = match[1];
  const mdContent = match[2];

  const frontmatter = {};
  fmText.split('\n').forEach(line => {
    const fmMatch = line.match(/^([^:]+):\s*(.*)$/);
    if (fmMatch) {
      frontmatter[fmMatch[1].trim()] = fmMatch[2].trim().replace(/^["'](.*)["']$/, '$1');
    }
  });

  const htmlContent = marked.parse(mdContent);
  const slug = path.basename(file, '.md');

  posts.push({
    ...frontmatter,
    slug,
    content: htmlContent,
    url: `/blog/${slug}.html`
  });
}

// Sort posts by date descending
posts.sort((a, b) => new Date(b.date) - new Date(a.date));

// Generate individual post pages
for (const post of posts) {
  let navHtml = '';
  for (const item of site.nav) {
    navHtml += `<a href="${item.url}">${item.label}</a>`;
  }

  const postContent = renderTemplate(path.join(TEMPLATES_DIR, 'post.html'), {
    post_content: post.content,
    post_title: post.title
  });

  const canonicalUrl = `${baseUrl}/blog/${post.slug}.html`;

  const finalHtml = renderTemplate(path.join(TEMPLATES_DIR, 'layout.html'), {
    title: `${post.title} | ${site.title}`,
    description: post.description || site.description,
    canonical_url: canonicalUrl,
    nav: navHtml,
    site_title: site.title,
    main_content: postContent,
    current_year: new Date().getFullYear()
  });

  fs.writeFileSync(path.join(DIST_DIR, 'blog', `${post.slug}.html`), finalHtml);
}

// Generate homepage
let postsHtml = '';
for (const post of posts) {
  postsHtml += `
    <article class="post-preview">
      <header class="post-header">
        <h2 class="post-title"><a href="/blog/${post.slug}.html">${post.title}</a></h2>
        <div class="post-meta">${post.date} • ${post.author || 'Anonymous'}</div>
      </header>
      <div class="post-content">
        ${post.content}
      </div>
    </article>
  `;
}

const indexContent = renderTemplate(path.join(TEMPLATES_DIR, 'index.html'), { posts_list: postsHtml });

let navHtml = '';
for (const item of site.nav) {
  navHtml += `<a href="${item.url}">${item.label}</a>`;
}

const finalIndexHtml = renderTemplate(path.join(TEMPLATES_DIR, 'layout.html'), {
  title: `${site.title} - SEO Blog`,
  description: site.description,
  canonical_url: `${baseUrl}/`,
  nav: navHtml,
  site_title: site.title,
  main_content: indexContent,
  current_year: new Date().getFullYear()
});

fs.writeFileSync(path.join(DIST_DIR, 'index.html'), finalIndexHtml);

console.log('Site built successfully in dist/ directory!');