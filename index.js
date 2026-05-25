const express = require('express');
const session = require('express-session');
const mongoose = require('mongoose');

const app = express();
const PORT = 3000;

// ── 1. 완벽하게 성공한 몽고DB 연결 설정 ──────────────────
const MONGO_URI = 'mongodb://dbgroup7:dbgroup7123@ac-icqxgki-shard-00-00.c1ti6bb.mongodb.net:27017,ac-icqxgki-shard-00-01.c1ti6bb.mongodb.net:27017,ac-icqxgki-shard-00-02.c1ti6bb.mongodb.net:27017/test2?ssl=true&replicaSet=atlas-skqwnf-shard-0&authSource=admin&appName=Group7';

mongoose.connect(MONGO_URI)
  .then(() => console.log('🎉 몽고DB 연결 성공! (웹사이트 가동 준비 완료)'))
  .catch(err => console.error('❌ 몽고DB 연결 실패:', err));

// ── 2. 데이터 설계도 (댓글 구조 추가됨) ───────────────────────
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true }, 
  password: { type: String, required: true },
  nickname: { type: String, required: true, unique: true }, 
  favoriteRecipes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Recipe' }] 
});
const User = mongoose.model('User', userSchema);

const recipeSchema = new mongoose.Schema({
  ingredient: String,
  name: String,
  steps: String,
  imageUrl: String,  
  tags: [String],    
  authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  authorNick: String,
  likes: { type: Number, default: 0 },
  likedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], 
  views: { type: Number, default: 0 }, 
  // 👇 게시글 내부에 포함될 댓글 서브 도큐먼트 구조
  comments: [{
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    authorNick: String,
    content: String,
    createdAt: { type: Date, default: Date.now }
  }],
  createdAt: { type: Date, default: Date.now }
});
const Recipe = mongoose.model('Recipe', recipeSchema);

// ── 3. 미들웨어 설정 ─────────────────────────────────────
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(express.json({ limit: '50mb' }));
app.use(session({
  secret: 'jachisaengsecret',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 24 } 
}));

// ── 4. 디자인 (CSS) 및 헬퍼 함수 ──────────────────────────
const css = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Segoe UI', sans-serif; background: #f8f9fa; color: #222; min-height: 100vh; }
  .wrap { width: 100%; min-height: 100vh; }
  .topbar { position: sticky; top: 0; width: 100%; background: #fff; border-bottom: 1px solid #eee; z-index: 10; }
  .topbar-inner { max-width: 1200px; margin: 0 auto; padding: 0 40px; height: 60px; display: flex; align-items: center; justify-content: space-between; }
  .topbar-inner h1 { font-size: 1.2rem; color: #e07b39; font-weight: 800; text-decoration:none; }
  .content-inner { max-width: 1200px; margin: 0 auto; padding: 32px 40px 80px; }
  .section { padding-top: 20px; }
  .section h2 { font-size: 1.1rem; font-weight: 700; color: #333; margin-bottom: 18px; }
  
  label { display: block; font-size: 0.85rem; font-weight: 600; color: #555; margin-bottom: 6px; margin-top: 18px; }
  input[type="text"], input[type="password"], textarea { width: 100%; padding: 12px 14px; border: 1.5px solid #e5e5e5; border-radius: 10px; font-size: 0.97rem; }
  .btn { display: block; width: 100%; padding: 14px; background: #e07b39; color: #fff; border: none; border-radius: 12px; font-size: 1rem; font-weight: 700; cursor: pointer; text-align: center; text-decoration: none; margin-top: 24px; transition:0.2s; }
  .btn:hover { background: #d06a28; }
  
  .recipe-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 18px; margin-bottom: 8px; }
  .recipe-card { border: 1px solid #eee; border-radius: 14px; padding: 18px; background: #fff; display: flex; flex-direction: column; box-shadow: 0 2px 8px rgba(0,0,0,0.04); transition: transform 0.2s, box-shadow 0.2s; }
  .recipe-card:hover { transform: translateY(-3px); box-shadow: 0 8px 20px rgba(0,0,0,0.08); } 
  .recipe-card h3 { font-size: 1.1rem; margin-bottom: 8px; color:#222; }
  .ingredients { font-size: 0.85rem; color: #e07b39; background: #fff4ee; padding: 4px 10px; border-radius: 20px; display: inline-block; margin-bottom:12px; }
  .text-ellipsis { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; color:#777; font-size:0.9rem; } 
  
  .menu-tabs { display:flex; gap:10px; margin-bottom: 16px; border-bottom:2px solid #eee; padding-bottom:10px; }
  .menu-tab { font-size: 1rem; font-weight:bold; color:#aaa; text-decoration:none; padding:5px 10px; border-radius:8px; }
  .menu-tab.active { color:#e07b39; background:#fff4ee; }
  
  .sort-bar { display:flex; gap:16px; margin-bottom:20px; font-size:0.9rem; }
  .sort-btn { color:#888; text-decoration:none; font-weight:600; padding-bottom:4px; }
  .sort-btn.active { color:#222; border-bottom:2px solid #222; }

  .search-box { display:flex; gap:10px; margin-bottom:16px; }
  .search-box input { margin-top:0; flex:1; }
  .search-box button { margin-top:0; width:auto; padding:0 24px; }
  .tag-pill { display:inline-block; padding:6px 14px; border-radius:20px; background:#f0f0f0; color:#666; text-decoration:none; font-size:0.85rem; font-weight:600; transition:0.2s; }
  .tag-pill:hover { background:#e2e2e2; }
  .tag-pill.active { background:#e07b39; color:#fff; }
  .card-tag { font-size:0.75rem; background:#ffe0cc; color:#d86018; padding:3px 8px; border-radius:6px; margin-right:4px; font-weight:bold; }
  
  .login-wrap { min-height: calc(100vh - 0px); display: flex; align-items: center; justify-content: center; padding: 40px 16px; }
  .login-box { background: #fff; border-radius: 20px; padding: 40px; width: 100%; max-width: 460px; box-shadow: 0 4px 24px rgba(0,0,0,0.08); text-align: center; }
  .tab-bar { display: flex; border-bottom: 2px solid #f0f0f0; margin-bottom: 20px; }
  .tab-btn { flex: 1; padding: 12px; background: none; border: none; font-weight: 600; color: #aaa; cursor: pointer; }
  .tab-btn.active { color: #e07b39; border-bottom: 3px solid #e07b39; }
  .tab-content { display: none; }
  .tab-content.active { display: block; }
`;

function page(title, body, user) {
  const topbarRight = user 
    ? `<span style="display:flex; align-items:center; gap:15px; font-size:0.9rem; font-weight:bold; color:#666;">
         ${user.nickname}님!
         <a href="/mypage" style="color:#e07b39; text-decoration:none; font-size:0.85rem; background:#fff4ee; padding:4px 10px; border-radius:12px;">👤 내 정보</a>
         <a href="/logout" style="color:#999; text-decoration:none; font-size:0.85rem;">로그아웃</a>
       </span>`
    : '';

  return `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/><title>${title}</title><style>${css}</style></head><body>
    <div class="wrap">
      ${title !== '로그인' ? `
      <div class="topbar">
        <div class="topbar-inner">
          <a href="/main" style="text-decoration:none;"><h1>🍳 방구석 쉐프</h1></a>
          ${topbarRight}
        </div>
      </div>` : ''}
      ${body}
    </div>
  </body></html>`;
}

async function requireLogin(req, res, next) {
  if (!req.session.userId) return res.redirect('/login');
  try {
    const user = await User.findById(req.session.userId);
    if (!user) { req.session.destroy(() => {}); return res.redirect('/login'); }
    req.user = user;
    next();
  } catch (err) { res.redirect('/login'); }
}
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// ── 5. 라우팅 ──────────────────────────────

app.get('/', (req, res) => res.redirect('/main'));

app.get('/login', (req, res) => {
  const error = req.query.error || '';
  res.send(page('로그인', `
    <div class="login-wrap"><div class="login-box">
      <h1 style="color:#e07b39; font-size:2rem; margin-bottom:8px;">🍳 방구석 쉐프</h1>
      <p style="color:#aaa; font-size:0.9rem; margin-bottom:28px;">내 냉장고 속 남은 재료, 맛있는 레시피로 재탄생하다</p>
      <div class="tab-bar">
        <button class="tab-btn active" onclick="location.href='/login'">로그인</button>
        <button class="tab-btn" onclick="const s = document.querySelectorAll('.tab-content'); s[0].classList.remove('active'); s[1].classList.add('active'); document.querySelectorAll('.tab-btn')[0].classList.remove('active'); document.querySelectorAll('.tab-btn')[1].classList.add('active');">회원가입</button>
      </div>
      <div class="tab-content active">
        <form method="POST" action="/login">
          <input type="text" name="username" placeholder="아이디" required style="margin-bottom:10px;"/>
          <input type="password" name="password" placeholder="비밀번호" required/>
          ${error === 'login' ? '<p style="color:#e07b39; font-size:0.82rem; margin-top:10px;">아이디 또는 비밀번호가 틀렸습니다.</p>' : ''}
          <button class="btn">로그인</button>
        </form>
      </div>
      <div class="tab-content">
        <form method="POST" action="/signup">
          <input type="text" name="username" placeholder="새 아이디" required style="margin-bottom:10px;"/>
          <input type="text" name="nickname" placeholder="닉네임" required style="margin-bottom:10px;"/>
          <input type="password" name="password" placeholder="비밀번호(6자 이상)" required/>
          ${error === 'signup_dup' ? '<p style="color:#e07b39; font-size:0.82rem; margin-top:10px;">이미 존재하는 아이디 또는 닉네임입니다.</p>' : ''}
          <button class="btn">가입하기</button>
        </form>
      </div>
    </div></div>
  `, null));
});

app.post('/signup', async (req, res) => {
  const { username, nickname, password } = req.body;
  try {
    const exists = await User.findOne({ $or: [{ username }, { nickname }] });
    if (exists) return res.redirect('/login?error=signup_dup');
    const user = await User.create({ username, nickname, password });
    req.session.userId = user._id;
    res.redirect('/main');
  } catch (err) { res.redirect('/login'); }
});

app.post('/login', wrap(async (req, res) => {
  const { username, password } = req.body;
  const user = await User.findOne({ username, password });
  if (!user) return res.redirect('/login?error=login');
  req.session.userId = user._id;
  res.redirect('/main');
}));

app.get('/logout', (req, res) => req.session.destroy(() => res.redirect('/login')));

// ⭐ 메인 화면
app.get('/main', requireLogin, wrap(async (req, res) => {
  const q = (req.query.q || '').trim();
  const tab = req.query.tab || 'all'; 
  const currentTag = req.query.tag || ''; 
  const sort = req.query.sort || 'latest'; 
  const myId = req.user._id.toString();
  
  let filter = {};
  if (tab === 'favorites') filter._id = { $in: req.user.favoriteRecipes };
  if (q) filter.$or = [{ name: { $regex: q, $options: 'i' } }, { ingredient: { $regex: q, $options: 'i' } }];
  if (currentTag) filter.tags = currentTag;

  let sortOption = { createdAt: -1 }; 
  if (sort === 'views') sortOption = { views: -1, createdAt: -1 }; 
  if (sort === 'likes') sortOption = { likes: -1, createdAt: -1 }; 

  const recipes = await Recipe.find(filter).sort(sortOption);
  const tagList = ['간편식', '자취꿀템', '가성비','편의점', '술안주', '다이어트', '해장용'];

  const recipeCard = (r) => {
    const isLiked = req.user.favoriteRecipes.includes(r._id);
    const tagsHtml = (r.tags && r.tags.length > 0) ? `<div style="margin-bottom:10px;">${r.tags.map(t => `<span class="card-tag">#${t}</span>`).join('')}</div>` : '';

    return `
      <div class="recipe-card" onclick="location.href='/recipe/${r._id}'" style="cursor:pointer;">
        ${r.imageUrl ? `<img src="${r.imageUrl}" style="width:100%; height:200px; object-fit:cover; border-radius:10px; margin-bottom:12px; background:#eee;" loading="lazy"/>` : ''}
        <h3>${r.name}</h3>
        <div style="display:flex; gap:12px; font-size:0.75rem; color:#999; margin-bottom:8px;">
          <span>✍️ ${r.authorNick}</span>
          <span>👀 ${r.views || 0}</span>
          <span>💬 ${r.comments ? r.comments.length : 0}</span>
        </div>
        ${tagsHtml}
        <span class="ingredients">🥦 ${r.ingredient}</span>
        <div class="text-ellipsis" style="flex-grow:1;">${r.steps}</div>
        <div style="border-top:1px solid #eee; margin-top:12px; padding-top:10px; display:flex; justify-content:flex-end;">
          <form method="POST" action="/like/${r._id}?tab=${tab}&sort=${sort}&tag=${encodeURIComponent(currentTag)}&q=${encodeURIComponent(q)}" style="margin:0;">
            <button type="submit" onclick="event.stopPropagation();" style="background:none; border:none; cursor:pointer; font-size:1.1rem; color:#e07b39; display:flex; align-items:center; gap:5px;">
              ${isLiked ? '❤️' : '🤍'} <span style="font-size:0.9rem; font-weight:bold;">${r.likes || 0}</span>
            </button>
          </form>
        </div>
      </div>
    `;
  };

  res.send(page('메인', `
    <div class="content-inner">
      <div class="menu-tabs">
        <a href="/main?tab=all" class="menu-tab ${tab === 'all' ? 'active' : ''}">📋 전체 레시피</a>
        <a href="/main?tab=favorites" class="menu-tab ${tab === 'favorites' ? 'active' : ''}">❤️ 내 관심 레시피</a>
      </div>
      <form action="/main" method="GET" class="search-box">
        <input type="hidden" name="tab" value="${tab}">
        <input type="hidden" name="tag" value="${currentTag}">
        <input type="hidden" name="sort" value="${sort}">
        <input type="text" name="q" value="${q}" placeholder="요리 이름이나 재료(예: 스팸)를 검색해보세요!">
        <button class="btn">검색</button>
      </form>
      <div style="display:flex; gap:8px; margin-bottom:24px; overflow-x:auto; padding-bottom:4px;">
        <a href="/main?tab=${tab}&sort=${sort}&q=${encodeURIComponent(q)}" class="tag-pill ${!currentTag ? 'active' : ''}">#전체</a>
        ${tagList.map(t => `<a href="/main?tab=${tab}&sort=${sort}&tag=${encodeURIComponent(t)}&q=${encodeURIComponent(q)}" class="tag-pill ${currentTag === t ? 'active' : ''}">#${t}</a>`).join('')}
      </div>
      <div class="sort-bar">
        <a href="/main?tab=${tab}&tag=${encodeURIComponent(currentTag)}&q=${encodeURIComponent(q)}&sort=latest" class="sort-btn ${sort === 'latest' ? 'active' : ''}">최신순</a>
        <a href="/main?tab=${tab}&tag=${encodeURIComponent(currentTag)}&q=${encodeURIComponent(q)}&sort=views" class="sort-btn ${sort === 'views' ? 'active' : ''}">조회순</a>
        <a href="/main?tab=${tab}&tag=${encodeURIComponent(currentTag)}&q=${encodeURIComponent(q)}&sort=likes" class="sort-btn ${sort === 'likes' ? 'active' : ''}">인기순</a>
      </div>
      <div class="section" style="padding-top:0;">
        ${recipes.length > 0 ? `<div class="recipe-grid">${recipes.map(recipeCard).join('')}</div>` : '<p style="text-align:center; color:#ccc; padding:60px 0;">조건에 맞는 레시피가 없습니다.</p>'}
      </div>
    </div>
    <a href="/register" style="position: fixed; bottom: 28px; right: 28px; background: #e07b39; color: #fff; padding: 14px 22px; border-radius: 50px; font-size: 1rem; font-weight: 700; text-decoration: none; box-shadow: 0 4px 16px rgba(224,123,57,0.45);">＋ 레시피 등록</a>

    <script>
      let lastRecipeCount = null;
      
      async function checkRealtimeUpdate() {
        try {
          const currentCount = document.querySelectorAll('.recipe-card').length;
          if (lastRecipeCount === null) {
            lastRecipeCount = currentCount;
            return;
          }
          
          const currentUrl = window.location.href;
          const res = await fetch(currentUrl);
          const text = await res.text();
          const doc = new DOMParser().parseFromString(text, 'text/html');
          const newCount = doc.querySelectorAll('.recipe-card').length;
          
          if (newCount > lastRecipeCount) {
            showRealtimeAlert();
            lastRecipeCount = newCount;
          } else if (newCount < lastRecipeCount) {
            lastRecipeCount = newCount;
          }
        } catch (e) { console.error("실시간 감지 에러:", e); }
      }

      function showRealtimeAlert() {
        if (document.getElementById('realtime-alert')) return;
        const alertDiv = document.createElement('div');
        alertDiv.id = 'realtime-alert';
        alertDiv.style = "position:fixed; top:-70px; left:50%; transform:translateX(-50%); background:#e07b39; color:white; padding:14px 28px; border-radius:30px; box-shadow:0 5px 20px rgba(224,123,57,0.4); font-weight:bold; font-size:15px; z-index:9999; cursor:pointer; transition:all 0.5s ease; display:flex; align-items:center; gap:8px;";
        alertDiv.innerHTML = '✨ 새로운 맛도리 레시피가 등록되었습니다! <span style="font-size:12px; background:rgba(0,0,0,0.15); padding:3px 8px; border-radius:15px;">보러가기 ➔</span>';
        document.body.appendChild(alertDiv);
        
        setTimeout(() => { alertDiv.style.top = '25px'; }, 100);
        
        alertDiv.onclick = function() {
          window.location.reload();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        };
      }
      
      setInterval(checkRealtimeUpdate, 3000);
    </script>
  `, req.user));
}));

// ⭐ 레시피 상세 보기 (댓글 목록 및 폼 추가 완료!)
app.get('/recipe/:id', requireLogin, wrap(async (req, res) => {
  const recipe = await Recipe.findById(req.params.id);
  if (!recipe) return res.redirect('/main');

  if (recipe.authorId.toString() !== req.user._id.toString()) {
    recipe.views = (recipe.views || 0) + 1;
    await recipe.save();
  }

  const isMine = recipe.authorId && recipe.authorId.toString() === req.user._id.toString();
  const isLiked = req.user.favoriteRecipes.includes(recipe._id);
  const tagsHtml = (recipe.tags && recipe.tags.length > 0) ? `<div style="margin-bottom:20px;">${recipe.tags.map(t => `<span class="card-tag" style="font-size:0.9rem; padding:6px 12px;">#${t}</span>`).join('')}</div>` : '';

  // 👇 댓글 목록 빌드 부분
  const commentsHtml = (recipe.comments && recipe.comments.length > 0)
    ? recipe.comments.map(c => {
        const isCommentMine = c.authorId && c.authorId.toString() === req.user._id.toString();
        // 본인이 작성한 댓글일 때만 삭제 버튼 활성화
        const deleteBtn = isCommentMine 
          ? `<form method="POST" action="/recipe/${recipe._id}/comment/${c._id}/delete" onsubmit="return confirm('댓글을 삭제할까요?')" style="margin:0;">
               <button type="submit" style="background:none; border:none; color:#e57373; cursor:pointer; font-size:0.85rem; font-weight:600;">삭제</button>
             </form>` 
          : '';
        return `
          <div style="border-bottom:1px solid #eee; padding:14px 0; display:flex; justify-content:space-between; align-items:flex-start;">
            <div>
              <div style="font-size:0.9rem; font-weight:700; color:#333; margin-bottom:6px;">
                🧡 ${c.authorNick} 
                <span style="font-size:0.75rem; color:#aaa; font-weight:normal; margin-left:8px;">${new Date(c.createdAt).toLocaleDateString()} ${new Date(c.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
              </div>
              <div style="font-size:0.95rem; color:#444; white-space:pre-wrap; line-height:1.5;">${c.content}</div>
            </div>
            ${deleteBtn}
          </div>
        `;
      }).join('')
    : '<p style="text-align:center; color:#bbb; padding:30px 0; font-size:0.9rem;">아직 댓글이 없습니다. 첫 댓글을 남겨보세요! 💬</p>';

  res.send(page(recipe.name, `
    <div class="content-inner">
      <div style="background:#fff; border-radius:16px; padding:32px; max-width:800px; margin:0 auto; box-shadow:0 2px 12px rgba(0,0,0,0.05);">
        ${recipe.imageUrl ? `<img src="${recipe.imageUrl}" style="width:100%; max-height:450px; object-fit:cover; border-radius:12px; margin-bottom:24px; background:#f5f5f5"/>` : ''}
        <h1 style="font-size:1.8rem; margin-bottom:12px; color:#222;">${recipe.name}</h1>
        <div style="display:flex; gap:16px; font-size:0.95rem; color:#777; margin-bottom:16px; border-bottom:1px solid #eee; padding-bottom:16px; flex-wrap:wrap;">
          <span>✍️ ${recipe.authorNick}</span>
          <span>👀 조회수 ${recipe.views || 0}</span>
          <span>❤️ 좋아요 ${recipe.likes || 0}</span>
          <span>📅 ${new Date(recipe.createdAt).toLocaleDateString()}</span>
        </div>
        ${tagsHtml}
        <div style="margin-bottom:32px;">
          <h3 style="font-size:1.15rem; margin-bottom:10px; color:#333;">🥦 핵심 재료</h3>
          <div style="background:#fff4ee; color:#d86018; padding:12px 18px; border-radius:10px; font-size:1.05rem; font-weight:bold;">${recipe.ingredient}</div>
        </div>
        <div style="margin-bottom:40px;">
          <h3 style="font-size:1.15rem; margin-bottom:12px; color:#333;">🍳 조리 방법</h3>
          <div style="font-size:1.05rem; line-height:1.7; color:#444; white-space:pre-wrap;">${recipe.steps}</div>
        </div>

        <div style="margin-top:50px; border-top:2px solid #f4f4f4; padding-top:28px;">
          <h3 style="font-size:1.15rem; margin-bottom:16px; color:#222;">💬 댓글 (${recipe.comments ? recipe.comments.length : 0})</h3>
          
          <form method="POST" action="/recipe/${recipe._id}/comment" style="display:flex; gap:10px; margin-bottom:24px;">
            <input type="text" name="content" placeholder="레시피에 대한 소감이나 꿀팁을 댓글로 남겨보세요!" required style="margin:0; flex:1; border-radius:10px; padding:12px 16px; font-size:0.95rem;" />
            <button class="btn" style="margin:0; width:auto; padding:0 24px; border-radius:10px; font-size:0.95rem;">등록</button>
          </form>

          <div style="background:#fbfbfb; border-radius:14px; padding:0 20px; border:1px solid #f1f1f1;">
            ${commentsHtml}
          </div>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid #eee; padding-top:24px; margin-top:40px;">
          <button onclick="location.href='/main'" class="btn" style="width:auto; margin-top:0; background:#f0f0f0; color:#555; padding:10px 24px;">목록</button>
          <div style="display:flex; gap:10px;">
            ${isMine ? `
              <button onclick="location.href='/edit/${recipe._id}'" class="btn" style="width:auto; margin-top:0; background:#666; padding:10px 24px;">수정하기</button>
              <form method="POST" action="/delete/${recipe._id}" onsubmit="return confirm('정말 삭제할까요?')" style="margin:0;">
                <button class="btn" style="width:auto; margin-top:0; background:#e57373; padding:10px 24px;">삭제하기</button>
              </form>
            ` : `
              <form method="POST" action="/like/${recipe._id}?from=detail" style="margin:0;">
                <button class="btn" style="width:auto; margin-top:0; background:#fff; border:2px solid #e07b39; color:#e07b39; padding:10px 24px;">
                  ${isLiked ? '❤️ 좋아요 취소' : '🤍 좋아요 누르기'}
                </button>
              </form>
            `}
          </div>
        </div>
      </div>
    </div>
  `, req.user));
}));

// ⭐ [새 라우트] 댓글 작성 처리 기능
app.post('/recipe/:id/comment', requireLogin, wrap(async (req, res) => {
  const recipeId = req.params.id;
  const { content } = req.body;
  
  if (!content || content.trim() === '') return res.redirect(`/recipe/${recipeId}`);
  
  // 해당 레시피 배열 구조(comments)에 새로운 댓글 도큐먼트 추가하기
  await Recipe.findByIdAndUpdate(recipeId, {
    $push: {
      comments: {
        authorId: req.user._id,
        authorNick: req.user.nickname,
        content: content.trim()
      }
    }
  });
  
  res.redirect(`/recipe/${recipeId}`);
}));

// ⭐ [새 라우트] 댓글 삭제 처리 기능
app.post('/recipe/:id/comment/:commentId/delete', requireLogin, wrap(async (req, res) => {
  const { id, commentId } = req.params;
  
  const recipe = await Recipe.findById(id);
  if (!recipe) return res.redirect('/main');
  
  // 댓글 하위 아이디를 조회해서 본인 검증 후 제거 연산
  const comment = recipe.comments.id(commentId);
  if (comment && comment.authorId.toString() === req.user._id.toString()) {
    recipe.comments.pull(commentId);
    await recipe.save();
  }
  
  res.redirect(`/recipe/${id}`);
}));

app.post('/like/:id', requireLogin, wrap(async (req, res) => {
  const recipeId = req.params.id;
  const userId = req.user._id;
  const recipe = await Recipe.findById(recipeId);
  if (recipe.authorId.toString() === userId.toString()) return res.send(`<script>alert("내가 쓴 글에는 좋아요를 누를 수 없습니다!"); history.back();</script>`);
  const user = await User.findById(userId);
  if (user.favoriteRecipes.includes(recipeId)) {
    user.favoriteRecipes.pull(recipeId); recipe.likedBy.pull(userId); recipe.likes -= 1;                  
  } else {
    user.favoriteRecipes.push(recipeId); recipe.likedBy.push(userId); recipe.likes += 1;                  
  }
  await recipe.save(); await user.save();   
  if (req.query.from === 'detail') res.redirect(`/recipe/${recipeId}`);
  else res.redirect(`/main?tab=${req.query.tab || 'all'}&sort=${req.query.sort || 'latest'}&tag=${encodeURIComponent(req.query.tag || '')}&q=${encodeURIComponent(req.query.q || '')}`);
}));

// 레시피 등록
app.get('/register', requireLogin, (req, res) => {
  res.send(page('레시피 등록', `
    <div class="content-inner"><div class="form-box" style="background:#fff; border-radius:16px; padding:32px; box-shadow:0 2px 12px rgba(0,0,0,0.06); max-width:680px; margin:0 auto;">
      <h2 style="margin-bottom:20px;">새 레시피 등록</h2>
      <form method="POST" action="/register">
        <label>📸 완성된 요리 사진</label>
        <input type="file" id="fileInput" accept="image/*" style="border:none; padding:10px 0;"/>
        <input type="hidden" name="imageUrl" id="imageUrl" />
        <img id="preview" style="max-width:100%; max-height:300px; display:none; margin-top:10px; border-radius:10px; object-fit:cover;"/>
        <label>🏷️ 테마 태그</label>
        <div style="display:flex; gap:12px; flex-wrap:wrap; margin-top:8px; margin-bottom:12px;">
          ${['간편식', '자취꿀템', '가성비','편의점', '술안주', '다이어트', '해장용'].map(t => `<label style="display:flex; align-items:center; gap:5px; margin:0; font-weight:normal; cursor:pointer;"><input type="checkbox" name="tags" value="${t}" style="width:16px; height:16px; margin:0; accent-color:#e07b39;"> #${t}</label>`).join('')}
        </div>
        <label>요리 이름</label><input type="text" name="name" placeholder="예: 스팸마요덮밥" required />
        <label>핵심 재료</label><input type="text" name="ingredient" placeholder="예: 스팸, 계란, 마요네즈" required />
        <label>조리 방법</label><textarea name="steps" rows="7" placeholder="상세한 조리 순서를 적어주세요." required></textarea>
        <button class="btn">등록 완료</button>
      </form>
    </div></div>
    <script>
      document.getElementById('fileInput').addEventListener('change', function(e) {
        const file = e.target.files[0];
        if(!file) return;
        if(file.size > 5 * 1024 * 1024) { alert("사진 용량이 너무 큽니다! (5MB 이하만 가능)"); this.value = ""; return; }
        const reader = new FileReader();
        reader.onload = function(event) {
          document.getElementById('imageUrl').value = event.target.result;
          document.getElementById('preview').src = event.target.result;
          document.getElementById('preview').style.display = 'block';
        };
        reader.readAsDataURL(file);
      });
    </script>
  `, req.user));
});

app.post('/register', requireLogin, wrap(async (req, res) => {
  let { ingredient, name, steps, imageUrl, tags } = req.body;
  let tagsArray = tags ? (Array.isArray(tags) ? tags : [tags]) : [];
  await Recipe.create({
    ingredient: ingredient.trim(), name: name.trim(), steps: steps.trim(), imageUrl: imageUrl,  
    tags: tagsArray, authorId: req.user._id, authorNick: req.user.nickname
  });
  res.redirect('/main');
}));

// ⭐ [새 기능] 레시피 수정하기 화면
app.get('/edit/:id', requireLogin, wrap(async (req, res) => {
  const recipe = await Recipe.findById(req.params.id);
  if (recipe.authorId.toString() !== req.user._id.toString()) return res.redirect('/main');

  res.send(page('레시피 수정', `
    <div class="content-inner"><div class="form-box" style="background:#fff; border-radius:16px; padding:32px; box-shadow:0 2px 12px rgba(0,0,0,0.06); max-width:680px; margin:0 auto;">
      <h2 style="margin-bottom:20px;">레시피 수정하기</h2>
      <form method="POST" action="/edit/${recipe._id}">
        <label>📸 사진 변경 (선택)</label>
        <input type="file" id="fileInput" accept="image/*" style="border:none; padding:10px 0;"/>
        <input type="hidden" name="imageUrl" id="imageUrl" value="${recipe.imageUrl || ''}" />
        <img id="preview" src="${recipe.imageUrl || ''}" style="max-width:100%; max-height:300px; display:${recipe.imageUrl ? 'block' : 'none'}; margin-top:10px; border-radius:10px; object-fit:cover;"/>
        <label>🏷️ 테마 태그</label>
        <div style="display:flex; gap:12px; flex-wrap:wrap; margin-top:8px; margin-bottom:12px;">
          ${['간편식', '자취꿀템', '가성비','편의점', '술안주', '다이어트', '해장용'].map(t => `<label style="display:flex; align-items:center; gap:5px; margin:0; font-weight:normal; cursor:pointer;"><input type="checkbox" name="tags" value="${t}" ${(recipe.tags||[]).includes(t) ? 'checked' : ''} style="width:16px; height:16px; margin:0; accent-color:#e07b39;"> #${t}</label>`).join('')}
        </div>
        <label>요리 이름</label><input type="text" name="name" value="${recipe.name}" required />
        <label>핵심 재료</label><input type="text" name="ingredient" value="${recipe.ingredient}" required />
        <label>조리 방법</label><textarea name="steps" rows="7" required>${recipe.steps}</textarea>
        <div style="display:flex; gap:10px; margin-top:24px;">
          <button type="button" onclick="history.back()" class="btn" style="background:#999; margin-top:0;">취소</button>
          <button type="submit" class="btn" style="margin-top:0;">수정 완료</button>
        </div>
      </form>
    </div></div>
    <script>
      document.getElementById('fileInput').addEventListener('change', function(e) {
        const file = e.target.files[0];
        if(!file) return;
        if(file.size > 5 * 1024 * 1024) { alert("사진 용량이 너무 큽니다! (5MB 이하만 가능)"); this.value = ""; return; }
        const reader = new FileReader();
        reader.onload = function(event) {
          document.getElementById('imageUrl').value = event.target.result;
          document.getElementById('preview').src = event.target.result;
          document.getElementById('preview').style.display = 'block';
        };
        reader.readAsDataURL(file);
      });
    </script>
  `, req.user));
}));

app.post('/edit/:id', requireLogin, wrap(async (req, res) => {
  const recipe = await Recipe.findById(req.params.id);
  if (recipe.authorId.toString() === req.user._id.toString()) {
    let { ingredient, name, steps, imageUrl, tags } = req.body;
    recipe.name = name.trim();
    recipe.ingredient = ingredient.trim();
    recipe.steps = steps.trim();
    recipe.imageUrl = imageUrl;
    recipe.tags = tags ? (Array.isArray(tags) ? tags : [tags]) : [];
    await recipe.save();
  }
  res.redirect(`/recipe/${recipe._id}`);
}));

app.post('/delete/:id', requireLogin, wrap(async (req, res) => {
  const recipe = await Recipe.findById(req.params.id);
  if (recipe.authorId.toString() === req.user._id.toString()) {
    await Recipe.findByIdAndDelete(req.params.id);
  }
  res.redirect('/main');
}));

// ⭐ [새 기능] 마이페이지 (내가 쓴 글 + 회원정보 수정 + 회원탈퇴)
app.get('/mypage', requireLogin, wrap(async (req, res) => {
  const myRecipes = await Recipe.find({ authorId: req.user._id }).sort({ createdAt: -1 });
  const errorMsg = req.query.error === 'pw' ? '<p style="color:#e57373; font-weight:bold; margin-top:10px;">❌ 비밀번호가 틀렸습니다.</p>' : '';
  const successMsg = req.query.success === 'update' ? '<p style="color:#4caf50; font-weight:bold; margin-top:10px;">✅ 정보가 성공적으로 수정되었습니다!</p>' : '';

  res.send(page('마이페이지', `
    <div class="content-inner">
      <div style="display:flex; gap:30px; flex-wrap:wrap; align-items:flex-start;">
        
        <div class="form-box" style="flex:1; min-width:300px; background:#fff; border-radius:166px; padding:32px; box-shadow:0 2px 12px rgba(0,0,0,0.06);">
          <h2 style="margin-bottom:24px; border-bottom:2px solid #eee; padding-bottom:10px;">⚙️ 회원정보 수정</h2>
          ${successMsg}
          ${errorMsg}
          <form method="POST" action="/mypage/update">
            <label>현재 비밀번호 (본인 확인용 필수)</label>
            <input type="password" name="currentPassword" required placeholder="현재 비밀번호를 입력하세요"/>
            
            <label style="margin-top:20px;">새 닉네임</label>
            <input type="text" name="newNickname" value="${req.user.nickname}" required />
            
            <label style="margin-top:20px;">새 비밀번호 (변경할 때만 입력)</label>
            <input type="password" name="newPassword" placeholder="변경하지 않으려면 비워두세요" />
            
            <button class="btn">정보 수정하기</button>
          </form>

          <div style="margin-top:50px; padding-top:20px; border-top:1px dashed #ccc;">
            <h3 style="font-size:1rem; color:#e57373; margin-bottom:10px;">⚠️ 위험 구역</h3>
            <p style="font-size:0.85rem; color:#777; margin-bottom:15px;">탈퇴 시 작성한 모든 레시피가 함께 삭제되며 복구할 수 없습니다.</p>
            <form method="POST" action="/mypage/leave" onsubmit="return confirm('정말 탈퇴하시겠습니까? 작성한 모든 레시피가 영구 삭제됩니다. 😢')">
              <input type="password" name="leavePassword" required placeholder="비밀번호 재확인" style="margin-bottom:10px;" />
              <button class="btn" style="background:#ffebee; color:#e57373; border:1px solid #e57373; margin-top:0;">회원 탈퇴하기</button>
            </form>
          </div>
        </div>

        <div style="flex:2; min-width:300px;">
          <h2 style="margin-bottom:24px;">📝 내가 쓴 레시피 관리 (${myRecipes.length}개)</h2>
          ${myRecipes.length > 0 ? `
            <div style="display:grid; gap:12px;">
              ${myRecipes.map(r => `
                <div style="background:#fff; border:1px solid #eee; border-radius:12px; padding:16px; display:flex; justify-content:space-between; align-items:center;">
                  <div>
                    <h4 style="margin-bottom:5px;"><a href="/recipe/${r._id}" style="text-decoration:none; color:#333;">${r.name}</a></h4>
                    <span style="font-size:0.8rem; color:#999;">조회수 ${r.views} · 좋아요 ${r.likes} · ${new Date(r.createdAt).toLocaleDateString()}</span>
                  </div>
                  <div style="display:flex; gap:8px;">
                    <button onclick="location.href='/edit/${r._id}'" class="btn" style="margin:0; padding:6px 12px; width:auto; font-size:0.85rem; background:#666;">수정</button>
                    <form method="POST" action="/delete/${r._id}" onsubmit="return confirm('정말 삭제할까요?')" style="margin:0;">
                      <button class="btn" style="margin:0; padding:6px 12px; width:auto; font-size:0.85rem; background:#e57373;">삭제</button>
                    </form>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : '<p style="color:#999; padding:20px;">아직 작성한 레시피가 없습니다.</p>'}
        </div>
        
      </div>
    </div>
  `, req.user));
}));

// ⭐ [새 기능] 회원정보 수정 로직 (닉네임 연쇄 변경 포함)
app.post('/mypage/update', requireLogin, wrap(async (req, res) => {
  const { currentPassword, newNickname, newPassword } = req.body;
  const user = await User.findById(req.user._id);

  if (user.password !== currentPassword) return res.redirect('/mypage?error=pw');

  const oldNickname = user.nickname;
  user.nickname = newNickname.trim();
  if (newPassword && newPassword.trim() !== '') {
    user.password = newPassword.trim();
  }
  await user.save();

  if (oldNickname !== user.nickname) {
    await Recipe.updateMany({ authorId: user._id }, { authorNick: user.nickname });
  }

  res.redirect('/mypage?success=update');
}));

// ⭐ [새 기능] 회원 탈퇴 로직 (레시피 연쇄 삭제 포함)
app.post('/mypage/leave', requireLogin, wrap(async (req, res) => {
  const { leavePassword } = req.body;
  const user = await User.findById(req.user._id);

  if (user.password !== leavePassword) return res.redirect('/mypage?error=pw');

  await Recipe.deleteMany({ authorId: user._id });
  await User.findByIdAndDelete(user._id);
  req.session.destroy(() => res.redirect('/login'));
}));

app.use((err, req, res, next) => {
  console.error('[서버 오류]', err);
  res.status(500).send("서버 오류가 발생했습니다.");
});

app.listen(PORT, () => console.log(`🚀 웹사이트 가동 중: http://localhost:${PORT}`));
