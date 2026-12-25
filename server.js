const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
  transports: ['websocket', 'polling'],
  perMessageDeflate: false,
  httpCompression: false,
  maxHttpBufferSize: 1e4,
  pingInterval: 20000,
  pingTimeout: 75000
});

const LISTEN_TARGET = process.env.SOCKET || process.env.PORT || process.env.SERVER_PORT || 3002;
const SITE_URL = (process.env.SITE_URL || 'https://talktostrangers.website').replace(/\/+$/, '');
const DEFAULT_ADMIN_PIN = (process.env.ADMIN_PIN || '78787878').trim();
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const GEMINI_MODEL = (process.env.GEMINI_MODEL || 'gemini-3.8-flash').trim();
let currentAdminPin = DEFAULT_ADMIN_PIN;

// Global organic online counter (6,400 to 19,500, moves smoothly every 20s)
const DISPLAY_MIN = 6400;
const DISPLAY_MAX = 19500;
const DISPLAY_MAX_STEP = 380;
let displayBaseOnline = 7600 + Math.floor(Math.random() * 1600);
let displayTrend = 1;

function getDisplayedOnlineCount() {
  return Math.max(DISPLAY_MIN, Math.min(DISPLAY_MAX, displayBaseOnline + io.engine.clientsCount));
}

setInterval(() => {
  if (displayBaseOnline >= DISPLAY_MAX - 700) displayTrend = -1;
  else if (displayBaseOnline <= DISPLAY_MIN + 700) displayTrend = 1;
  else if (Math.random() < 0.35) displayTrend *= -1;
  const step = 40 + Math.floor(Math.random() * (DISPLAY_MAX_STEP - 40 + 1));
  const dir = Math.random() < 0.72 ? displayTrend : -displayTrend;
  displayBaseOnline = Math.max(DISPLAY_MIN, Math.min(DISPLAY_MAX, displayBaseOnline + dir * step));
  broadcastStats(true);
}, 20 * 1000);

// Optional Adsterra Native Banner / AdSense via env vars
const ADSTERRA_NATIVE_HTML = (process.env.ADSTERRA_NATIVE_HTML || '').trim();
const rawIndexHtml = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');
const adSlotSnippet = ADSTERRA_NATIVE_HTML
  ? `<div class="native-ad-card" aria-label="Sponsored"><span class="ad-label">Sponsored</span>${ADSTERRA_NATIVE_HTML}</div>`
  : '';
const baseIndexHtml = rawIndexHtml.replace('<!-- ADSTERRA_NATIVE_SLOT -->', adSlotSnippet);

function escapeHtmlText(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Dedicated Country / Intent SEO Landing Variants (Each with unique intro, 5 unique FAQs, matching JSON-LD & keywords)
const SEO_VARIANTS = {
  '/': {
    region: 'worldwide',
    title: 'Talk to Strangers Online Free — Text Chat, No Login',
    description: 'Talk to strangers online free with instant 1-on-1 random text chat. Chat with random people worldwide or by country—text only, no login, no signup, zero logs.',
    keywords: 'talk to strangers, talk to strangers online, talk to strangers online free, talk to strangers free, talk to strangers free no sign up, talk to strangers free no sign in, talk to strangers text, talk to strangers text chat, talk to strangers text only, talk to strangers text online free, talk to strangers website, talktostrangers.website, talk to strangers for free, talk to strangers chat, talkwithstranger, speak to strangers, talk for strangers, talk to random people, talk to random people text, chat with random people, chat to strangers, stranger chat, free random chat, random text chat, chat random text chat, random chat text only, random text chat with strangers, random text chat sites, random text chat online, anonymous chat, anonymous chats, anonymous chat online, anonymous chat text, anonymous chat with strangers, anonymous chat website, anonymous chat sites, talk to strangers usa uk india, free 1-on-1 text chat no login',
    h1: 'Talk to strangers, instantly and anonymously.',
    sub: '1-on-1 text chat with free region & interest matching. Zero signup.',
    faqHeading: 'Talk to Strangers Online Free — FAQ',
    intro: 'Talk to Strangers (talktostrangers.website) connects adults worldwide in real-time 1-on-1 text conversations directly in your browser. Enjoy instant random matching, free topic tags, emoji reactions, and disappearing rooms with zero mandatory registration.',
    faqs: [
      {
        q: 'How can I talk to strangers online free with no sign up?',
        a: 'Just pick a region or optional topic and click Start chatting. Talk to Strangers (talktostrangers.website) connects you 1-on-1 with random people instantly—completely free, text-only, and with no login or email required.'
      },
      {
        q: 'Is this a text-only random chat without camera or download?',
        a: 'Yes. Talk to Strangers is 100% browser-based random chat text only—no camera, no microphone, and no app download. Enjoy fast 1-on-1 conversations with free interest matching, replies, and emoji reactions.'
      },
      {
        q: 'Are country, region, and interest filters really free?',
        a: 'Yes—choosing Worldwide, USA & Canada, UK & Europe, or Asia and adding up to 5 interest tags is 100% free with zero paywalls, coins, or subscriptions.'
      },
      {
        q: 'Are my anonymous chats private and deleted on exit?',
        a: 'Every conversation is ephemeral and wiped immediately when either person disconnects. We never ask for your phone number, email address, or real name.'
      },
      {
        q: 'Can I add friends or save my contacts across devices?',
        a: 'Yes. After 3 messages in any chat, you can send a friend request. Stay 100% guest with a private backup code, or optionally create a free username-only account to sync your friends list across devices.'
      }
    ]
  },
  '/usa': {
    region: 'us_ca',
    title: 'Talk to Strangers USA: Free Random Text Chat (No Login)',
    description: 'Meet and talk to strangers from the USA & Canada instantly. 100% free anonymous 1-on-1 random text chat—no account, free interest tags, zero saved history.',
    keywords: 'talk to strangers usa, talk to strangers in usa, chat with strangers usa, chat with strangers usa free, american stranger chat, talk to random people usa, usa anonymous text chat, talk to strangers canada, usa canada stranger chat, random text chat usa, random text chat usa no login, meet strangers online united states, talk to americans online free, free american text chat 1 on 1, anonymous chat usa no sign up, stranger chat united states, north america random text chat, late night text chat usa, talk to strangers nyc california texas, free us stranger chat website',
    h1: 'Talk to strangers in the USA & Canada.',
    sub: 'Free anonymous 1-on-1 text chat with North American & global matching.',
    faqHeading: 'USA & Canada Stranger Text Chat — FAQ',
    intro: 'Our North America lounge presets your preference to USA & Canada so you can jump straight into casual 1-on-1 text chats across Eastern, Central, Mountain, and Pacific time zones—hosted on low-latency Dallas, Texas infrastructure for instant message delivery.',
    faqs: [
      {
        q: 'How do I chat with strangers in the USA and Canada for free?',
        a: 'Opening talktostrangers.website/usa automatically selects the USA & Canada region filter for you. Click Start chatting to match 1-on-1 in your browser without creating an account or paying for country filters.'
      },
      {
        q: 'What are the best times to find active US & Canadian chatters?',
        a: 'North American traffic peaks during afternoon, evening, and late-night hours across EST, CST, and PST—especially around popular tags like #music, #gaming, #movies, #college, and #nightowl.'
      },
      {
        q: 'Does USA stranger chat work smoothly on iPhone and Android browsers?',
        a: 'Yes. The lounge is optimized for Safari on iOS, Chrome on Android, and all desktop browsers with instant WebSocket reconnects if you switch between Wi-Fi and 5G.'
      },
      {
        q: 'Do I need to verify a US phone number or email address to join?',
        a: 'Never. We do not collect phone numbers, emails, or social logins. You enter as an anonymous adult (18+) guest in one click.'
      },
      {
        q: 'What happens if my local queue is briefly quiet late at night?',
        a: 'You never get stuck on an endless spinner—our matchmaking seamlessly pairs you with active English-speaking visitors online worldwide, or lets you opt into our badged AI Companion until the next human arrives.'
      }
    ]
  },
  '/uk': {
    region: 'europe',
    title: 'Talk to Strangers UK: Free Anonymous Text Chat Online',
    description: 'Chat 1-on-1 with strangers across the UK & Europe for free. Fast, private random text chat in your browser—no login required and chats vanish on exit.',
    keywords: 'talk to strangers uk, talk to strangers in uk, uk stranger chat, uk stranger chat free, anonymous text chat uk, chat with british strangers, chat with strangers uk online, talk to random people uk, random text chat uk no login, free 1 on 1 chat united kingdom, london stranger chat online, talk to strangers england scotland ireland, talk to strangers europe, european stranger text chat, anonymous chat uk no sign up, british random text chat free, meet strangers online uk, late night chat uk strangers, free uk text chat website',
    h1: 'Talk to strangers across the UK & Europe.',
    sub: 'Private 1-on-1 text chat with free European & global matching. No signup.',
    faqHeading: 'UK & Europe Anonymous Text Chat — FAQ',
    intro: 'Built for visitors across the United Kingdom, Ireland, and continental Europe, the UK & Europe lounge presets your regional preference automatically so you can enjoy witty banter, cultural exchange, or late-evening tea breaks with zero registration.',
    faqs: [
      {
        q: 'Can I use Talk to Strangers in the UK and Europe without registering?',
        a: 'Yes. Visiting /uk pre-selects the UK & Europe preference and lets you connect 1-on-1 immediately with zero personal data, email signup, or credit card required.'
      },
      {
        q: 'Which languages are commonly used in the UK & Europe lounge?',
        a: 'English is the primary language across most 1-on-1 chats, and you can also add language or country interest tags (such as #uk, #london, #french, #german, or #spanish) to meet fellow speakers.'
      },
      {
        q: 'How does Talk to Strangers respect UK & European data privacy?',
        a: 'We practice strict data minimization: guest chats require zero personal identifiers, room transcripts exist only in temporary RAM while active, and you retain full control over cookie and ad preferences.'
      },
      {
        q: 'Are there any paid coins or VIP locks on the UK & Europe filter?',
        a: 'None at all. Unlike paywalled random chat apps, regional preferences and topic matching on talktostrangers.website are 100% free for everyone.'
      },
      {
        q: 'How can I report spam or skip an unwanted match quickly?',
        a: 'Press Esc or tap Next at any moment to move to a new stranger, or open the top-right three-dot menu to Block & skip or submit an immediate moderation report.'
      }
    ]
  },
  '/india': {
    region: 'asia',
    title: 'Talk to Strangers India: Free 1-on-1 Stranger Chat',
    description: 'Talk to random strangers from India and across Asia for free. Instant anonymous text chat with free interest matching—no registration, mobile friendly.',
    keywords: 'talk to strangers india, talk to strangers online india, indian stranger chat, indian stranger chat online free, anonymous text chat india, anonymous chat india no login, random chat with strangers india, chat with indian strangers free, talk to random people india, random text chat india no sign up, desi stranger text chat clean, free mobile text chat india, 1 on 1 stranger chat india, talk to strangers asia, asian stranger text chat online, stranger chat mumbai delhi bangalore, hindi english stranger text chat, india anonymous 1 on 1 chat website',
    h1: 'Talk to strangers in India & across Asia.',
    sub: 'Instant anonymous 1-on-1 text chat with free interest tags. Zero login.',
    faqHeading: 'India & Asia Stranger Chat — FAQ',
    intro: 'Designed to load fast even on 4G/5G mobile connections across India, South Asia, and Southeast Asia, our Asia lounge connects you 1-on-1 for clean, friendly text conversations about music, cricket, anime, tech, movies, and everyday life.',
    faqs: [
      {
        q: 'Is Talk to Strangers India completely free on mobile phones?',
        a: 'Yes. You can chat directly from Chrome or any mobile browser across India and Asia without installing an APK, signing in with Google, or entering an OTP.'
      },
      {
        q: 'How much mobile data does text-only stranger chat use?',
        a: 'Because our platform is pure text-only with lightweight SVG icons and zero video streaming, an entire hour of chatting uses less mobile data than loading a single short video.'
      },
      {
        q: 'What topics are popular among India & Asia chatters?',
        a: 'Tags like #music, #movies, #anime, #cricket, #coding, #gaming, and #nightowl are popular ways to find like-minded people across IST and Asian time zones.'
      },
      {
        q: 'Can I keep talking to a good friend I meet here without sharing my phone number?',
        a: 'Yes! Never share your personal phone number or WhatsApp with strangers. After 3 messages, tap the Add Friend icon in the top bar to save them safely inside your sidebar Friends list.'
      },
      {
        q: 'How do you keep India & Asia chats respectful and spam-free?',
        a: 'Automated link/phone filters, message rate limits, 18+ age rules, and one-tap reporting place abusive or spam IPs into our Quiet Zone cool-down so genuine users enjoy clean conversations.'
      }
    ]
  },
  '/anonymous-chat': {
    region: 'worldwide',
    title: 'Anonymous Chat Online: Free 1-on-1 Text Chat (No Signup)',
    description: 'Start a free anonymous chat online in one click. Private ephemeral 1-on-1 text conversations with strangers globally—no account, no app download.',
    keywords: 'anonymous chat, anonymous chat online, anonymous chats, anonymous chat free, anonymous chat with strangers, anonymous text chat, anonymous chat website, anonymous chat sites, free anonymous text chat no login, anonymous chat no sign up, private 1 on 1 anonymous chat, ephemeral stranger chat, zero log anonymous chat, secret chat with strangers online, talk anonymously online free, no registration anonymous text chat, instant anonymous chat room 1 on 1, disappearing text chat online',
    h1: 'Anonymous 1-on-1 chat, zero trace left behind.',
    sub: 'No email, no username, no saved history. Just real conversations.',
    faqHeading: 'Anonymous 1-on-1 Chat Online — FAQ',
    intro: 'True anonymous chat means never trading away your email address, phone number, or social profile just to say hello. Our ephemeral 1-on-1 rooms live strictly in volatile memory while you talk and disappear the instant either person leaves.',
    faqs: [
      {
        q: 'What makes this anonymous chat more private than regular social apps?',
        a: 'Standard messaging apps tie every conversation to your phone number, contacts book, or public profile. Here, guest sessions require zero personal identifiers and have no public profile or message history.'
      },
      {
        q: 'When are messages deleted after an anonymous chat ends?',
        a: 'As soon as you tap Next, close your browser tab, or disconnect, the active 1-on-1 room is destroyed from server memory immediately.'
      },
      {
        q: 'If I create an optional account to save friends, is my email still private?',
        a: 'We never ask for an email address even on optional accounts—only a username, password, and a private Recovery Code generated for you, plus a toggle to hide your nickname whenever you want full guest anonymity.'
      },
      {
        q: 'Can my chat partner see my IP address or exact city?',
        a: 'Never. Your IP address is never exposed to other users—messages are relayed privately through our WebSocket server rather than peer-to-peer connections.'
      },
      {
        q: 'What personal safety rules should I follow in anonymous chats?',
        a: 'Keep real-world identifiers (full name, address, workplace, financial info, and external social handles) private, and use our built-in report menu if anyone violates community guidelines.'
      }
    ]
  },
  '/text-chat': {
    region: 'worldwide',
    title: 'Random Chat Text Only: Talk to Strangers Free (No Login)',
    description: 'Enjoy clean random chat text only with strangers worldwide. Instant 1-on-1 text conversations with free interest tags and region filters—no login, no camera needed.',
    keywords: 'random chat text only, talk to strangers text, talk to strangers text chat, talk to strangers text only, talk to strangers text online free, chat random text chat, talk to random people text, text only stranger chat, text chat with strangers no camera, random text chat without video, browser text chat no microphone, free 1 on 1 text chat online, pure text stranger chat, written chat with strangers free, no webcam stranger chat, text only anonymous chat no sign up, light dark mode text chat online',
    h1: 'Clean, text-only chat with strangers.',
    sub: 'Fast 1-on-1 stranger chat with free interest tags & region filters. No signup.',
    faqHeading: 'Text-Only Stranger Chat (No Camera) — FAQ',
    intro: 'Prefer thoughtful written conversations over awkward webcam feeds? Our dedicated text-only lounge never asks for camera or microphone permissions, giving you a calm, distraction-free messaging space on desktop and mobile.',
    faqs: [
      {
        q: 'Will Talk to Strangers ever ask for camera or microphone access?',
        a: 'No. Our platform is engineered exclusively for written 1-on-1 text chat—there are no video streams, voice calls, or webcam prompts anywhere on the site.'
      },
      {
        q: 'What messaging features are included inside the text chat window?',
        a: 'You get live typing indicators, read/seen receipts, single-tap emoji reactions (❤️ 😂 😮 👍), quoted message replies, a random icebreaker dice button, and one-click .txt transcript saving.'
      },
      {
        q: 'Can I use keyboard shortcuts while text chatting on a laptop or PC?',
        a: 'Yes. Press Enter from the lobby to start matching, Enter to send messages (Shift+Enter for a new line), and Esc twice to skip smoothly to your next chat partner.'
      },
      {
        q: 'Is there a Light Mode and Dark Mode for long reading sessions?',
        a: 'Yes—tap the sun/moon icon in the top bar or sidebar anytime to switch between our crisp daylight dotted canvas and low-glare dark mode.'
      },
      {
        q: 'Why do many people prefer text-only random chat over video chat?',
        a: 'Text-only chat removes appearance pressure, prevents camera abuse, works quietly in public or late at night, and leads to deeper conversations around shared hobbies and ideas.'
      }
    ]
  },
  '/random-text-chat': {
    region: 'worldwide',
    title: 'Free Random Text Chat with Strangers — No Sign Up',
    description: 'Jump into a free random text chat with strangers online. Meet random people worldwide 1-on-1 with zero login, free topic matching, and private disappearing chats.',
    keywords: 'random text chat, free random chat, random text chat with strangers, random text chat online, random text chat sites, chat with random people, talk to random people, talk to random people online free, instant random chat no login, 1 on 1 random stranger chat, random chat by interests, free random chat no sign up, meet random people online text, worldwide random text chat, fast random chat browser, random people chat website free',
    h1: 'Free random text chat with people worldwide.',
    sub: '1-click anonymous matching with shared topics. No download, no login.',
    faqHeading: 'Free Random Text Chat Worldwide — FAQ',
    intro: 'Meet someone completely new in under a second. Our random text chat pairs you 1-on-1 with online visitors across the globe, using optional shared topic tags and built-in icebreaker prompts to spark genuine conversations.',
    faqs: [
      {
        q: 'How does the random text chat matchmaking algorithm pair people?',
        a: 'When you click Start chatting, our server pairs you immediately with an available visitor, giving automatic priority bonus points whenever someone in the queue shares one or more of your interest tags.'
      },
      {
        q: 'How do I break the ice when matched with a random person?',
        a: 'You can tap one of the quick starter prompts on the room intro card, click the dice icon inside the message bar for a fun random question, or ask about a shared #topic shown at the top of the room.'
      },
      {
        q: 'What happens if my internet briefly drops during a good random chat?',
        a: 'Our server holds your active room open during a 10-second reconnection grace window so brief Wi-Fi or mobile signal hiccups automatically resume your chat without losing your partner.'
      },
      {
        q: 'Can I chat with an AI partner if nobody is waiting at off-peak hours?',
        a: 'Yes. If no human match is found within 10 seconds, an optional Chat with AI button appears—clearly marked with an AI badge—and alerts you with a 1-click Switch banner the moment a real stranger joins.'
      },
      {
        q: 'Who is allowed to join this random text chat community?',
        a: 'Talk to Strangers is open worldwide to respectful adults aged 18 and older who agree to our Terms of Service and Community Safety Guidelines.'
      }
    ]
  }
};

function buildFaqSectionHtml(cfg) {
  const itemsHtml = cfg.faqs
    .map(
      (item, idx) =>
        `          <details class="faq-item"${idx === 0 ? ' open' : ''}>\n` +
        `            <summary>${escapeHtmlText(item.q)}</summary>\n` +
        `            <p>${escapeHtmlText(item.a)}</p>\n` +
        `          </details>`
    )
    .join('\n');
  return (
    `<section class="seo-card faq" aria-labelledby="faqHeading">\n` +
    `          <h2 id="faqHeading">${escapeHtmlText(cfg.faqHeading)}</h2>\n` +
    `          <p style="font-size:0.88rem;color:var(--text-muted);line-height:1.6;margin-bottom:10px;">${escapeHtmlText(cfg.intro)}</p>\n` +
    `${itemsHtml}\n` +
    `        </section>`
  );
}

function buildStructuredDataJson(cfg, canonicalUrl) {
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        name: 'Talk to Strangers',
        url: `${SITE_URL}/`,
        inLanguage: 'en',
        description: 'Free anonymous 1-on-1 global random text chat with free region and interest filters.'
      },
      {
        '@type': 'WebApplication',
        name: cfg.title,
        url: canonicalUrl,
        applicationCategory: 'SocialNetworkingApplication',
        operatingSystem: 'All',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
      },
      {
        '@type': 'FAQPage',
        mainEntity: cfg.faqs.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a }
        }))
      }
    ]
  };
  return `<script type="application/ld+json">\n  ${JSON.stringify(graph)}\n  </script>`;
}

function renderSeoPage(routePath) {
  const cfg = SEO_VARIANTS[routePath] || SEO_VARIANTS['/'];
  const canonicalUrl = routePath === '/' ? `${SITE_URL}/` : `${SITE_URL}${routePath}`;
  return baseIndexHtml
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtmlText(cfg.title)}</title>`)
    .replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${escapeHtmlText(cfg.description)}" />`)
    .replace(/<meta name="keywords" content="[^"]*" \/>/, `<meta name="keywords" content="${escapeHtmlText(cfg.keywords)}" />`)
    .replace(/<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${canonicalUrl}" />`)
    .replace(/<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${canonicalUrl}" />`)
    .replace(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${escapeHtmlText(cfg.title)}" />`)
    .replace(/<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${escapeHtmlText(cfg.description)}" />`)
    .replace(/<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${escapeHtmlText(cfg.title)}" />`)
    .replace(/<meta name="twitter:description" content="[^"]*" \/>/, `<meta name="twitter:description" content="${escapeHtmlText(cfg.description)}" />`)
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, buildStructuredDataJson(cfg, canonicalUrl))
    .replace(/data-default-region="[^"]*"/, `data-default-region="${cfg.region}"`)
    .replace(/<h1 class="hero-title" id="heroTitle">[\s\S]*?<\/h1>/, `<h1 class="hero-title" id="heroTitle">${escapeHtmlText(cfg.h1)}</h1>`)
    .replace(/<p class="hero-sub" id="heroSub">[\s\S]*?<\/p>/, `<p class="hero-sub" id="heroSub">${escapeHtmlText(cfg.sub)}</p>`)
    .replace(/<section class="seo-card faq" aria-labelledby="faqHeading">[\s\S]*?<\/section>/, buildFaqSectionHtml(cfg));
}

const renderedPages = {};
for (const r of Object.keys(SEO_VARIANTS)) {
  renderedPages[r] = renderSeoPage(r);
}

app.set('trust proxy', 1);
app.use(express.json({ limit: '16kb' }));

// ============================================================
// PERSISTENT DATA (Visits, Admin PIN, Reports, Live Poll)
// ============================================================
function resolveDataFile(filename) {
  try {
    const dir = process.env.VISITS_DIR || path.join(os.homedir(), '.talktostrangers-data');
    fs.mkdirSync(dir, { recursive: true });
    return path.join(dir, filename);
  } catch {
    return path.join(__dirname, filename);
  }
}

const VISITS_FILE = resolveDataFile('tts-visits.json');
const ADMIN_PIN_FILE = resolveDataFile('tts-admin-pin.json');
const REPORTS_FILE = resolveDataFile('tts-reports.json');
const POLL_FILE = resolveDataFile('tts-poll.json');
const USERS_FILE = resolveDataFile('tts-users.json');
const MAX_MANUAL_REPORTS = 2000;
const MAX_AUTO_REPORTS = 1000;
const SESSION_TTL_MS = 90 * 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 50000;
const ALLOWED_AVATAR_COLORS = ['#6366f1', '#06b6d4', '#a855f7', '#10b981', '#f59e0b', '#ec4899'];

// Accounts & Cloud Sync Persistence
const usersByUsername = new Map(); // usernameLower -> userObj
const usersByClientKey = new Map(); // clientKey -> usernameLower
const sessionsByToken = new Map(); // token -> { usernameLower, createdAt }
const authAttemptsByIp = new Map(); // ip -> number[]
let usersDirty = false;

try {
  if (fs.existsSync(USERS_FILE)) {
    const saved = JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
    if (saved && Array.isArray(saved.users)) {
      for (const u of saved.users) {
        if (u && typeof u.username === 'string' && typeof u.passwordHash === 'string' && typeof u.salt === 'string' && typeof u.clientKey === 'string') {
          if (typeof u.recoveryCode !== 'string' || !u.recoveryCode.trim()) {
            u.recoveryCode = generateRecoveryCode();
            usersDirty = true;
          }
          const lower = u.username.toLowerCase();
          usersByUsername.set(lower, u);
          usersByClientKey.set(u.clientKey, lower);
        }
      }
    }
    if (saved && Array.isArray(saved.sessions)) {
      const now = Date.now();
      for (const s of saved.sessions) {
        if (s && typeof s.token === 'string' && typeof s.usernameLower === 'string' && typeof s.createdAt === 'number') {
          if (now - s.createdAt <= SESSION_TTL_MS && usersByUsername.has(s.usernameLower)) {
            sessionsByToken.set(s.token, { usernameLower: s.usernameLower, createdAt: s.createdAt });
          }
        }
      }
    }
  }
} catch {}

function saveUsersToDisk(sync = false) {
  usersDirty = false;
  const payload = JSON.stringify({
    users: Array.from(usersByUsername.values()),
    sessions: Array.from(sessionsByToken.entries()).map(([token, s]) => ({
      token,
      usernameLower: s.usernameLower,
      createdAt: s.createdAt
    }))
  });
  try {
    if (sync) fs.writeFileSync(USERS_FILE, payload, 'utf8');
    else fs.writeFile(USERS_FILE, payload, 'utf8', () => {});
  } catch {}
}

function flushUsersToDisk(sync = false) {
  if (!usersDirty && !sync) return;
  saveUsersToDisk(sync);
}

function generateUniqueClientKey() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    const seg = () => Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    const code = `${seg()}-${seg()}-${seg()}-${seg()}`;
    if (!usersByClientKey.has(code)) return code;
  }
  return `TTS-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
}

function generateRecoveryCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(12);
  let raw = '';
  for (let i = 0; i < 12; i++) raw += chars[bytes[i] % chars.length];
  return `RCV-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

function verifyRecoveryCode(expectedCode, providedCode) {
  const a = String(expectedCode || '').trim().toUpperCase();
  const b = String(providedCode || '').trim().toUpperCase();
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
  } catch {
    return false;
  }
}

function revokeUserSessions(usernameLower, keepToken = '') {
  for (const [token, s] of sessionsByToken.entries()) {
    if (s.usernameLower === usernameLower && token !== keepToken) {
      sessionsByToken.delete(token);
    }
  }
}

function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, 64).toString('hex');
}

function verifyPassword(password, salt, expectedHex) {
  try {
    const actual = Buffer.from(hashPassword(password, salt), 'hex');
    const expected = Buffer.from(String(expectedHex || ''), 'hex');
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function normalizeAvatar(val, fallbackSeed = '') {
  if (val === 'boy' || val === 'girl') return val;
  const s = String(fallbackSeed || 'guest');
  let sum = 0;
  for (let i = 0; i < s.length; i++) sum += s.charCodeAt(i);
  return sum % 2 === 0 ? 'boy' : 'girl';
}

function getEffectiveAvatar(st) {
  if (!st) return 'boy';
  return normalizeAvatar(st.avatar, st.clientKey || st.username || st.ip || 'guest');
}

function sanitizeFriendsList(raw, selfKey = '') {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const key = String(item.key || '').trim().slice(0, 40);
    if (key.length < 4 || key === selfKey || seen.has(key)) continue;
    seen.add(key);
    out.push({
      key,
      name: String(item.name || 'Friend').trim().slice(0, 28) || 'Friend',
      country: String(item.country || '').trim().slice(0, 40),
      avatar: normalizeAvatar(item.avatar, key),
      addedAt: typeof item.addedAt === 'number' && Number.isFinite(item.addedAt) ? item.addedAt : Date.now()
    });
    if (out.length >= 100) break;
  }
  return out;
}

function toPublicUser(u) {
  return {
    username: u.username,
    displayName: u.displayName || u.username,
    avatar: normalizeAvatar(u.avatar, u.username || u.clientKey),
    avatarColor: u.avatarColor || ALLOWED_AVATAR_COLORS[0],
    clientKey: u.clientKey,
    friends: Array.isArray(u.friends) ? u.friends : [],
    showBadgeInChat: u.showBadgeInChat !== false,
    createdAt: u.createdAt
  };
}

function getUserByToken(rawToken) {
  const token = String(rawToken || '').trim();
  if (!token) return null;
  const sess = sessionsByToken.get(token);
  if (!sess) return null;
  if (Date.now() - sess.createdAt > SESSION_TTL_MS) {
    sessionsByToken.delete(token);
    usersDirty = true;
    return null;
  }
  return usersByUsername.get(sess.usernameLower) || null;
}

function extractBearerToken(req) {
  const hdr = String((req.headers && req.headers.authorization) || '').trim();
  if (hdr.toLowerCase().startsWith('bearer ')) return hdr.slice(7).trim();
  return '';
}

function checkAuthRateLimit(ip) {
  const key = String(ip || 'unknown');
  const now = Date.now();
  const prev = (authAttemptsByIp.get(key) || []).filter((ts) => now - ts < 60000);
  if (prev.length >= 12) {
    authAttemptsByIp.set(key, prev);
    return false;
  }
  prev.push(now);
  authAttemptsByIp.set(key, prev);
  if (authAttemptsByIp.size > 10000) {
    const oldestKey = authAttemptsByIp.keys().next().value;
    if (oldestKey) authAttemptsByIp.delete(oldestKey);
  }
  return true;
}

function createSessionToken(usernameLower) {
  const token = crypto.randomBytes(32).toString('hex');
  if (sessionsByToken.size >= MAX_SESSIONS) {
    const oldestKey = sessionsByToken.keys().next().value;
    if (oldestKey) sessionsByToken.delete(oldestKey);
  }
  sessionsByToken.set(token, { usernameLower, createdAt: Date.now() });
  return token;
}

function getPartnerProfilePayload(st) {
  const avatar = getEffectiveAvatar(st);
  if (st && st.username && st.showBadgeInChat !== false) {
    return {
      displayName: st.displayName || st.username,
      verified: true,
      avatar
    };
  }
  return {
    displayName: '',
    verified: false,
    avatar
  };
}

try {
  if (fs.existsSync(ADMIN_PIN_FILE)) {
    const saved = JSON.parse(fs.readFileSync(ADMIN_PIN_FILE, 'utf8'));
    if (saved && typeof saved.pin === 'string' && saved.pin.trim().length >= 6) {
      currentAdminPin = saved.pin.trim();
    }
  }
} catch {}

function getUTCDateKey() {
  return new Date().toISOString().slice(0, 10);
}

let visitStats = { totalVisits: 0, todayDate: getUTCDateKey(), todayVisits: 0 };
const todayUniqueIps = new Set();
let visitsDirty = false;

try {
  if (fs.existsSync(VISITS_FILE)) {
    const saved = JSON.parse(fs.readFileSync(VISITS_FILE, 'utf8'));
    if (typeof saved.totalVisits === 'number') visitStats.totalVisits = saved.totalVisits;
    if (saved.todayDate === visitStats.todayDate) {
      if (typeof saved.todayVisits === 'number') visitStats.todayVisits = saved.todayVisits;
      if (Array.isArray(saved.todayUniqueIps)) {
        for (const ip of saved.todayUniqueIps) {
          if (typeof ip === 'string' && todayUniqueIps.size < 500000) todayUniqueIps.add(ip);
        }
      }
    }
  }
} catch {}

function flushVisitsToDisk(sync = false) {
  if (!visitsDirty && !sync) return;
  visitsDirty = false;
  const payload = JSON.stringify({
    totalVisits: visitStats.totalVisits,
    todayDate: visitStats.todayDate,
    todayVisits: visitStats.todayVisits,
    todayUniqueIps: Array.from(todayUniqueIps)
  });
  try {
    if (sync) fs.writeFileSync(VISITS_FILE, payload, 'utf8');
    else fs.writeFile(VISITS_FILE, payload, 'utf8', () => {});
  } catch {}
}

function recordSocketVisit(clientIp) {
  const todayKey = getUTCDateKey();
  if (visitStats.todayDate !== todayKey) {
    visitStats.todayDate = todayKey;
    visitStats.todayVisits = 0;
    todayUniqueIps.clear();
  }
  visitStats.totalVisits += 1;
  visitStats.todayVisits += 1;
  if (clientIp && todayUniqueIps.size < 500000) todayUniqueIps.add(clientIp);
  visitsDirty = true;
}

// Live Poll State
let activePoll = null;
const pollVoters = new Set();
let pollDirty = false;

try {
  if (fs.existsSync(POLL_FILE)) {
    const saved = JSON.parse(fs.readFileSync(POLL_FILE, 'utf8'));
    if (saved && saved.poll && typeof saved.poll.question === 'string' && Array.isArray(saved.poll.options)) {
      activePoll = saved.poll;
      if (Array.isArray(saved.votedKeys)) {
        for (const k of saved.votedKeys) {
          if (typeof k === 'string' && pollVoters.size < 100000) pollVoters.add(k);
        }
      }
    }
  }
} catch {}

function savePollToDisk(sync = false) {
  pollDirty = false;
  const payload = JSON.stringify({ poll: activePoll, votedKeys: Array.from(pollVoters) });
  try {
    if (sync) fs.writeFileSync(POLL_FILE, payload, 'utf8');
    else fs.writeFile(POLL_FILE, payload, 'utf8', () => {});
  } catch {}
}

function flushPollToDisk(sync = false) {
  if (!pollDirty && !sync) return;
  savePollToDisk(sync);
}

function getPublicPollPayload() {
  if (!activePoll) return null;
  const totalVotes = activePoll.options.reduce((sum, o) => sum + (Number(o.votes) || 0), 0);
  return {
    id: activePoll.id,
    question: activePoll.question,
    active: Boolean(activePoll.active),
    createdAt: activePoll.createdAt,
    totalVotes,
    options: activePoll.options.map((o) => {
      const votes = Number(o.votes) || 0;
      return {
        id: o.id,
        label: o.label,
        votes,
        percent: totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0
      };
    })
  };
}

// Reports Persistence
const reportedIncidents = [];
let reportsDirty = false;

try {
  if (fs.existsSync(REPORTS_FILE)) {
    const parsed = JSON.parse(fs.readFileSync(REPORTS_FILE, 'utf8'));
    if (Array.isArray(parsed)) {
      for (const r of parsed.slice(0, MAX_MANUAL_REPORTS + MAX_AUTO_REPORTS)) {
        if (r && r.id && r.reportedIp) reportedIncidents.push(r);
      }
    }
  }
} catch {}

function flushReportsToDisk(sync = false) {
  if (!reportsDirty && !sync) return;
  reportsDirty = false;
  const data = JSON.stringify(reportedIncidents.slice(0, MAX_MANUAL_REPORTS + MAX_AUTO_REPORTS));
  try {
    if (sync) fs.writeFileSync(REPORTS_FILE, data, 'utf8');
    else fs.writeFile(REPORTS_FILE, data, 'utf8', () => {});
  } catch {}
}

setInterval(() => {
  flushVisitsToDisk(false);
  flushReportsToDisk(false);
  flushPollToDisk(false);
  flushUsersToDisk(false);
}, 10000).unref();

process.on('SIGTERM', () => {
  flushVisitsToDisk(true);
  flushReportsToDisk(true);
  flushPollToDisk(true);
  flushUsersToDisk(true);
  process.exit(0);
});
process.on('SIGINT', () => {
  flushVisitsToDisk(true);
  flushReportsToDisk(true);
  flushPollToDisk(true);
  flushUsersToDisk(true);
  process.exit(0);
});

// ============================================================
// SECURITY HEADERS & ROUTES
// ============================================================
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});

for (const routePath of Object.keys(SEO_VARIANTS)) {
  const routes = routePath === '/' ? ['/'] : [routePath, `${routePath}/`];
  app.get(routes, (req, res) => {
    if (routePath !== '/' && req.path !== routePath) {
      const qsIdx = req.originalUrl.indexOf('?');
      const qs = qsIdx >= 0 ? req.originalUrl.slice(qsIdx) : '';
      return res.redirect(301, `${routePath}${qs}`);
    }
    res.setHeader('Cache-Control', 'no-cache');
    return res.type('text/html; charset=utf-8').send(renderedPages[routePath]);
  });
}

app.get('/about', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'about.html')));
app.get('/contact', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'contact.html')));
app.get('/privacy', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'privacy.html')));
app.get('/terms', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'terms.html')));
app.get('/guidelines', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'guidelines.html')));

app.get('/admin', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.get('/ads.txt', (_req, res) => {
  res.type('text/plain').send('# Add publisher ads.txt entry here when active\n');
});

app.get('/robots.txt', (_req, res) => {
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);
});

app.get('/sitemap.xml', (_req, res) => {
  const lastmod = new Date().toISOString().slice(0, 10);
  const pages = [
    { loc: '/', changefreq: 'daily', priority: '1.0' },
    { loc: '/usa', changefreq: 'daily', priority: '0.9' },
    { loc: '/uk', changefreq: 'daily', priority: '0.9' },
    { loc: '/india', changefreq: 'daily', priority: '0.9' },
    { loc: '/anonymous-chat', changefreq: 'daily', priority: '0.9' },
    { loc: '/text-chat', changefreq: 'daily', priority: '0.9' },
    { loc: '/random-text-chat', changefreq: 'daily', priority: '0.9' },
    { loc: '/about', changefreq: 'monthly', priority: '0.6' },
    { loc: '/guidelines', changefreq: 'monthly', priority: '0.6' },
    { loc: '/privacy', changefreq: 'monthly', priority: '0.5' },
    { loc: '/terms', changefreq: 'monthly', priority: '0.5' },
    { loc: '/contact', changefreq: 'monthly', priority: '0.5' }
  ];
  const urls = pages
    .map(
      (p) =>
        `  <url>\n    <loc>${SITE_URL}${p.loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${p.changefreq}</changefreq>\n    <priority>${p.priority}</priority>\n  </url>`
    )
    .join('\n');
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`);
});

app.use(express.static(path.join(__dirname, 'public'), { index: false }));

// ============================================================
// IN-MEMORY MATCHMAKING, MODERATION & STATE
// ============================================================
const waitingQueue = []; // { socketId, region, interests, joinedAt, lastPartnerId }
const activeRooms = new Map(); // roomId -> { users, createdAt, msgCount, recentMessages }
const userState = new Map(); // socketId -> state
const ipModeration = new Map(); // ip -> { reports, quietUntil }
const pendingWarnings = new Map(); // ip -> { message, ts }
const onlineByClientKey = new Map(); // clientKey -> socketId
const pendingReconnects = new Map();
const resumeWaiting = new Map();

const VALID_REGIONS = new Set(['worldwide', 'us_ca', 'europe', 'asia']);
const MAX_MSG_LENGTH = 1000;
const MAX_ROOM_BUFFER_MSGS = 200;
const RATE_LIMIT_WINDOW_MS = 5000;
const RATE_LIMIT_MAX_MSGS = 7;
const REPORTS_FOR_QUIET_ZONE = 3;
const QUIET_ZONE_DURATION_MS = 5 * 60 * 1000;
const RECONNECT_GRACE_MS = 10000;
const REGION_FALLBACK_MS = 8000;
const PENDING_WARNING_TTL_MS = 30 * 60 * 1000;

const BLOCKED_PATTERNS = [
  /\b(csam|cp\s*link|child\s*porn|rape\s*you|kill\s*yourself|kys)\b/i
];

const AUTO_FLAG_LINK_RE = /(https?:\/\/[^\s]+|\bwww\.[^\s]+|\b(?:t\.me|wa\.me|bit\.ly|tinyurl\.com|instagram\.com|facebook\.com|fb\.com|snapchat\.com|telegram\.me)\/[^\s]*|\b[a-z0-9-]+\.(?:com|net|org|xyz|live|online|website|site|shop|info|top|me|gg|io)\b)/i;
const AUTO_FLAG_PHONE_RE = /\b(?:\+?\d[\s.-]?){10,14}\b/;
const AUTO_FLAG_SOCIAL_RE = /\b(whatsapp|whats\s*app|instagram|insta|ig|facebook|fb|messenger|tiktok|telegram|snapchat|snap|discord|skype|wechat|signal|twitter|youtube)\b|@[a-z0-9._]{3,}/i;

const regionNameDisplay = (() => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' });
  } catch {
    return { of: (c) => c };
  }
})();
const ipCountryCache = new Map();

function formatCountryCode(code) {
  const raw = String(code || '').trim().toUpperCase();
  if (!raw || raw.length !== 2 || raw === 'XX' || raw === 'T1') return '';
  try {
    return regionNameDisplay.of(raw) || raw;
  } catch {
    return raw;
  }
}

function getClientCountry(socket) {
  const h = socket.handshake.headers || {};
  return formatCountryCode(h['cf-ipcountry'] || h['x-vercel-ip-country'] || h['x-country-code'] || '');
}

function hydrateCountryByIp(ip, socketId) {
  const cleanIp = String(ip || '').replace(/^::ffff:/, '').trim();
  if (!cleanIp || cleanIp === '127.0.0.1' || cleanIp === '::1' || /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(cleanIp)) return;
  const cached = ipCountryCache.get(cleanIp);
  if (cached && Date.now() - cached.ts < 86400000) {
    const st = userState.get(socketId);
    if (st && !st.country && cached.country) st.country = cached.country;
    return;
  }
  if (typeof fetch !== 'function') return;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3000);
  fetch(`https://ipwho.is/${encodeURIComponent(cleanIp)}?fields=success,country_code,country`, { signal: ctrl.signal })
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (!data || !data.success) return;
      const formatted = formatCountryCode(data.country_code) || String(data.country || '').trim();
      if (!formatted) return;
      if (ipCountryCache.size > 5000) ipCountryCache.clear();
      ipCountryCache.set(cleanIp, { country: formatted, ts: Date.now() });
      const st = userState.get(socketId);
      if (st && !st.country) st.country = formatted;
    })
    .catch(() => {})
    .finally(() => clearTimeout(timer));
}

function getClientIp(socket) {
  const h = socket.handshake.headers || {};
  if (h['cf-connecting-ip']) return String(h['cf-connecting-ip']).trim();
  if (h['x-real-ip']) return String(h['x-real-ip']).trim();
  if (h['x-forwarded-for']) return String(h['x-forwarded-for']).split(',')[0].trim();
  return socket.handshake.address || socket.id;
}

function getModerationRecord(ip) {
  let rec = ipModeration.get(ip);
  if (!rec) {
    rec = { reports: 0, quietUntil: 0 };
    ipModeration.set(ip, rec);
  }
  return rec;
}

function isInQuietZone(ip) {
  const rec = getModerationRecord(ip);
  if (rec.quietUntil > Date.now()) return rec.quietUntil - Date.now();
  if (rec.quietUntil > 0 && rec.quietUntil <= Date.now()) {
    rec.quietUntil = 0;
    rec.reports = 0;
  }
  return 0;
}

function sanitizeInterests(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((t) => String(t).trim().toLowerCase().slice(0, 24))
    .filter((t) => t.length > 0)
    .slice(0, 5);
}

function getSharedInterests(a, b) {
  if (!a.length || !b.length) return [];
  const setB = new Set(b);
  return a.filter((tag) => setB.has(tag));
}

function createAutoReport(room, senderSocketId, senderState, partnerState, reason) {
  if (!room || !senderState) return;
  const now = Date.now();
  const roomId = senderState.roomId || '';
  const snapshotMsgs = Array.isArray(room.recentMessages)
    ? room.recentMessages.map((m) => ({
        role: m.senderSocketId === senderSocketId ? 'reported' : 'reporter',
        text: m.text,
        timestamp: m.timestamp
      }))
    : [];

  const existing = reportedIncidents.find((r) => r.roomId === roomId && r.status === 'open' && r.source === 'auto');
  if (existing) {
    existing.reason = reason;
    existing.timestamp = now;
    existing.messages = snapshotMsgs;
    reportsDirty = true;
    return;
  }

  reportedIncidents.unshift({
    id: `auto_${now}_${Math.random().toString(36).slice(2, 6)}`,
    source: 'auto',
    roomId,
    reason,
    reportedIp: senderState.ip || 'unknown',
    reportedCountry: senderState.country || 'Global',
    reporterIp: (partnerState && partnerState.ip) || 'partner',
    reporterCountry: (partnerState && partnerState.country) || 'Global',
    timestamp: now,
    status: 'open',
    messages: snapshotMsgs
  });

  let autoCount = 0;
  for (let i = 0; i < reportedIncidents.length; i++) {
    if (reportedIncidents[i].source !== 'manual') {
      autoCount += 1;
      if (autoCount > MAX_AUTO_REPORTS) {
        reportedIncidents.splice(i, 1);
        i -= 1;
      }
    }
  }
  reportsDirty = true;
}

// ============================================================
// OPTIONAL ACCOUNT & CLOUD SYNC REST API
// ============================================================
app.post('/api/auth/register', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const ip = req.ip || (req.socket && req.socket.remoteAddress) || 'unknown';
  if (!checkAuthRateLimit(ip)) {
    return res.status(429).json({ error: 'Too many attempts. Try again in a minute.' });
  }
  const username = String((req.body && req.body.username) || '').trim();
  const password = String((req.body && req.body.password) || '');
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
    return res.status(400).json({ error: 'Username must be 3–20 letters, numbers, or underscores.' });
  }
  const usernameLower = username.toLowerCase();
  if (usersByUsername.has(usernameLower)) {
    return res.status(409).json({ error: 'Username is already taken.' });
  }
  if (password.length < 6 || password.length > 64) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  const displayName = String((req.body && req.body.displayName) || '').trim().slice(0, 24) || username;
  const avatar = normalizeAvatar(req.body && req.body.avatar, username);
  const avatarColor = ALLOWED_AVATAR_COLORS[Math.floor(Math.random() * ALLOWED_AVATAR_COLORS.length)];
  const guestKey = String((req.body && req.body.clientKey) || '').trim();
  const clientKey =
    /^[A-Za-z0-9-]{8,40}$/.test(guestKey) && !usersByClientKey.has(guestKey)
      ? guestKey
      : generateUniqueClientKey();
  const friends = sanitizeFriendsList(req.body && req.body.friends, clientKey);

  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashPassword(password, salt);
  const recoveryCode = generateRecoveryCode();
  const user = {
    username,
    displayName,
    avatar,
    avatarColor,
    salt,
    passwordHash,
    recoveryCode,
    clientKey,
    friends,
    showBadgeInChat: true,
    createdAt: Date.now()
  };

  usersByUsername.set(usernameLower, user);
  usersByClientKey.set(clientKey, usernameLower);
  const token = createSessionToken(usernameLower);
  saveUsersToDisk(false);

  return res.json({ ok: true, token, user: toPublicUser(user), recoveryCode });
});

app.post('/api/auth/login', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const ip = req.ip || (req.socket && req.socket.remoteAddress) || 'unknown';
  if (!checkAuthRateLimit(ip)) {
    return res.status(429).json({ error: 'Too many attempts. Try again in a minute.' });
  }
  const username = String((req.body && req.body.username) || '').trim();
  const password = String((req.body && req.body.password) || '');
  const usernameLower = username.toLowerCase();
  const user = usersByUsername.get(usernameLower);
  if (!user || !verifyPassword(password, user.salt, user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }

  if (req.body && Array.isArray(req.body.guestFriends) && req.body.guestFriends.length > 0) {
    user.friends = sanitizeFriendsList([...(user.friends || []), ...req.body.guestFriends], user.clientKey);
  }
  const token = createSessionToken(usernameLower);
  saveUsersToDisk(false);

  return res.json({ ok: true, token, user: toPublicUser(user) });
});

app.get('/api/auth/me', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const user = getUserByToken(extractBearerToken(req));
  if (!user) return res.status(401).json({ error: 'Session expired' });
  return res.json({ ok: true, user: toPublicUser(user) });
});

app.post('/api/auth/logout', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const token = extractBearerToken(req);
  if (token && sessionsByToken.delete(token)) {
    saveUsersToDisk(false);
  }
  return res.json({ ok: true });
});

app.post('/api/auth/sync', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const user = getUserByToken(extractBearerToken(req));
  if (!user) return res.status(401).json({ error: 'Unauthorized' });

  if (req.body && typeof req.body.displayName === 'string') {
    user.displayName = req.body.displayName.trim().slice(0, 24) || user.username;
  }
  if (req.body && typeof req.body.showBadgeInChat === 'boolean') {
    user.showBadgeInChat = req.body.showBadgeInChat;
  }
  if (req.body && (req.body.avatar === 'boy' || req.body.avatar === 'girl')) {
    user.avatar = req.body.avatar;
  }
  if (req.body && ALLOWED_AVATAR_COLORS.includes(req.body.avatarColor)) {
    user.avatarColor = req.body.avatarColor;
  }
  if (req.body && Array.isArray(req.body.friends)) {
    user.friends = sanitizeFriendsList(req.body.friends, user.clientKey);
  }

  const sid = onlineByClientKey.get(user.clientKey);
  const st = sid ? userState.get(sid) : null;
  if (st && st.username === user.username) {
    st.displayName = user.displayName;
    st.showBadgeInChat = user.showBadgeInChat !== false;
    st.avatar = normalizeAvatar(user.avatar, user.username);
  }

  saveUsersToDisk(false);
  return res.json({ ok: true, user: toPublicUser(user) });
});

app.get('/api/auth/recovery-code', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const user = getUserByToken(extractBearerToken(req));
  if (!user) return res.status(401).json({ error: 'Session expired' });
  if (!user.recoveryCode) {
    user.recoveryCode = generateRecoveryCode();
    saveUsersToDisk(false);
  }
  return res.json({ ok: true, recoveryCode: user.recoveryCode });
});

app.post('/api/auth/regenerate-recovery-code', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const ip = req.ip || (req.socket && req.socket.remoteAddress) || 'unknown';
  if (!checkAuthRateLimit(ip)) {
    return res.status(429).json({ error: 'Too many attempts. Try again in a minute.' });
  }
  const user = getUserByToken(extractBearerToken(req));
  if (!user) return res.status(401).json({ error: 'Session expired' });
  user.recoveryCode = generateRecoveryCode();
  saveUsersToDisk(false);
  return res.json({ ok: true, recoveryCode: user.recoveryCode });
});

app.post('/api/auth/reset-password', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const ip = req.ip || (req.socket && req.socket.remoteAddress) || 'unknown';
  if (!checkAuthRateLimit(ip)) {
    return res.status(429).json({ error: 'Too many attempts. Try again in a minute.' });
  }
  const username = String((req.body && req.body.username) || '').trim();
  const recoveryCode = String((req.body && req.body.recoveryCode) || '').trim().toUpperCase();
  const newPassword = String((req.body && req.body.newPassword) || '');
  if (!username || !recoveryCode) {
    return res.status(400).json({ error: 'Username and recovery code are required.' });
  }
  if (newPassword.length < 6 || newPassword.length > 64) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }
  const usernameLower = username.toLowerCase();
  const user = usersByUsername.get(usernameLower);
  if (!user || !verifyRecoveryCode(user.recoveryCode, recoveryCode)) {
    return res.status(401).json({ error: 'Invalid username or recovery code.' });
  }
  const salt = crypto.randomBytes(16).toString('hex');
  user.salt = salt;
  user.passwordHash = hashPassword(newPassword, salt);
  revokeUserSessions(usernameLower);
  const token = createSessionToken(usernameLower);
  saveUsersToDisk(false);
  return res.json({ ok: true, token, user: toPublicUser(user) });
});

app.post('/api/auth/change-password', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const ip = req.ip || (req.socket && req.socket.remoteAddress) || 'unknown';
  if (!checkAuthRateLimit(ip)) {
    return res.status(429).json({ error: 'Too many attempts. Try again in a minute.' });
  }
  const bearer = extractBearerToken(req);
  const user = getUserByToken(bearer);
  if (!user) return res.status(401).json({ error: 'Session expired' });
  const currentPassword = String((req.body && req.body.currentPassword) || '');
  const newPassword = String((req.body && req.body.newPassword) || '');
  if (!verifyPassword(currentPassword, user.salt, user.passwordHash)) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }
  if (newPassword.length < 6 || newPassword.length > 64) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }
  const salt = crypto.randomBytes(16).toString('hex');
  user.salt = salt;
  user.passwordHash = hashPassword(newPassword, salt);
  revokeUserSessions(user.username.toLowerCase(), bearer);
  saveUsersToDisk(false);
  return res.json({ ok: true });
});

// ============================================================
// ADMIN REST API
// ============================================================
function requireAdminPin(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const pin = String(req.headers['x-admin-pin'] || '').trim();
  if (pin !== currentAdminPin) {
    res.status(401).json({ error: 'Invalid PIN' });
    return false;
  }
  return true;
}

app.get('/api/admin/panel', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  res.sendFile(path.join(__dirname, 'views', 'admin-panel.html'));
});

app.post('/api/admin/change-pin', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const newPin = String((req.body && req.body.newPin) || '').trim();
  if (newPin.length < 6 || newPin.length > 32) {
    return res.status(400).json({ error: 'PIN must be 6 to 32 characters' });
  }
  currentAdminPin = newPin;
  try {
    fs.writeFileSync(ADMIN_PIN_FILE, JSON.stringify({ pin: newPin, updatedAt: Date.now() }), 'utf8');
  } catch {}
  return res.json({ ok: true });
});

app.get('/api/admin/stats', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const now = Date.now();
  let quietZoneActive = 0;
  for (const rec of ipModeration.values()) {
    if (rec.quietUntil > now) quietZoneActive += 1;
  }

  const todayKey = getUTCDateKey();
  if (visitStats.todayDate !== todayKey) {
    visitStats.todayDate = todayKey;
    visitStats.todayVisits = 0;
    todayUniqueIps.clear();
  }

  const waitingWorldwide = waitingQueue.filter((e) => e.region === 'worldwide').length;
  const waitingUSCA = waitingQueue.filter((e) => e.region === 'us_ca').length;
  const waitingEurope = waitingQueue.filter((e) => e.region === 'europe').length;
  const waitingAsia = waitingQueue.filter((e) => e.region === 'asia').length;
  const openManualReportsCount = reportedIncidents.filter((r) => r.status === 'open' && r.source === 'manual').length;
  const openAutoFlagsCount = reportedIncidents.filter((r) => r.status === 'open' && r.source !== 'manual').length;

  return res.json({
    realOnline: io.engine.clientsCount,
    displayedOnline: getDisplayedOnlineCount(),
    totalVisits: visitStats.totalVisits,
    todayVisits: visitStats.todayVisits,
    todayUnique: todayUniqueIps.size,
    activeRooms: activeRooms.size,
    realChatting: activeRooms.size * 2,
    waitingTotal: waitingQueue.length,
    waitingWorldwide,
    waitingUSCA,
    waitingEurope,
    waitingAsia,
    quietZoneActive,
    openReportsCount: openManualReportsCount + openAutoFlagsCount,
    openManualReportsCount,
    openAutoFlagsCount,
    uptimeSeconds: Math.floor(process.uptime()),
    memoryMB: Math.round(process.memoryUsage().rss / (1024 * 1024)),
    registeredUsers: usersByUsername.size,
    poll: getPublicPollPayload()
  });
});

app.get('/api/admin/reports', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const q = String(req.query.q || '').trim().toLowerCase();
  const type = String(req.query.type || 'all').trim().toLowerCase();
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 20));

  let filtered = reportedIncidents;
  if (type === 'manual') filtered = filtered.filter((r) => r.source === 'manual');
  else if (type === 'auto') filtered = filtered.filter((r) => r.source !== 'manual');

  if (q) {
    filtered = filtered.filter((r) => {
      const hay = [
        r.id, r.roomId, r.reason, r.reportedIp, r.reporterIp, r.reportedCountry, r.reporterCountry, r.status,
        ...(r.messages || []).map((m) => m.text)
      ].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }

  const total = filtered.length;
  const start = (page - 1) * limit;
  const reports = filtered.slice(start, start + limit).map((r) => ({
    id: r.id,
    source: r.source || 'auto',
    roomId: r.roomId,
    reason: r.reason,
    reportedIp: r.reportedIp,
    reportedCountry: r.reportedCountry,
    reporterIp: r.reporterIp,
    reporterCountry: r.reporterCountry,
    timestamp: r.timestamp,
    status: r.status,
    messageCount: (r.messages || []).length
  }));
  return res.json({ reports, total, page, limit, hasMore: start + limit < total });
});

app.get('/api/admin/reports/:id', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const rep = reportedIncidents.find((r) => r.id === req.params.id);
  if (!rep) return res.status(404).json({ error: 'Report not found' });
  return res.json({ report: rep });
});

app.post('/api/admin/reports/:id/resolve', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const rep = reportedIncidents.find((r) => r.id === req.params.id);
  if (!rep) return res.status(404).json({ error: 'Report not found' });
  rep.status = String((req.body && req.body.status) || 'dismissed').slice(0, 20);
  reportsDirty = true;
  return res.json({ ok: true, id: rep.id, status: rep.status });
});

app.get('/api/admin/rooms', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const q = String(req.query.q || '').trim().toLowerCase();
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 25));
  const now = Date.now();

  const all = [];
  for (const [roomId, room] of activeRooms.entries()) {
    const users = (room.users || []).map((sid) => {
      const st = userState.get(sid);
      return { ip: (st && st.ip) || 'unknown', country: (st && st.country) || 'Global' };
    });
    const item = {
      roomId,
      users,
      durationSeconds: Math.floor((now - (room.createdAt || now)) / 1000),
      msgCount: room.msgCount || 0
    };
    if (q) {
      const hay = `${roomId} ${users.map((u) => `${u.ip} ${u.country}`).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }
    all.push(item);
  }
  const total = all.length;
  const start = (page - 1) * limit;
  return res.json({ rooms: all.slice(start, start + limit), total, page, limit, hasMore: start + limit < total });
});

app.post('/api/admin/rooms/:roomId/end', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const room = activeRooms.get(req.params.roomId);
  if (!room) return res.status(404).json({ error: 'Room not found' });
  const firstUser = room.users && room.users[0];
  if (firstUser) {
    leaveCurrentRoom(firstUser, true, 'stranger_left');
    const firstSock = io.sockets.sockets.get(firstUser);
    if (firstSock) firstSock.emit('partner_disconnected', { reason: 'stranger_left' });
  } else {
    activeRooms.delete(req.params.roomId);
  }
  return res.json({ ok: true });
});

app.get('/api/admin/bans', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const q = String(req.query.q || '').trim().toLowerCase();
  const now = Date.now();
  const bans = [];
  for (const [ip, rec] of ipModeration.entries()) {
    if (rec.quietUntil > now && (!q || ip.toLowerCase().includes(q))) {
      bans.push({ ip, reports: rec.reports || 0, remainingSeconds: Math.ceil((rec.quietUntil - now) / 1000), until: rec.quietUntil });
    }
  }
  bans.sort((a, b) => b.remainingSeconds - a.remainingSeconds);
  return res.json({ bans });
});

app.post('/api/admin/ban', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const ip = String((req.body && req.body.ip) || '').trim();
  if (!ip) return res.status(400).json({ error: 'IP required' });
  const minutes = Math.max(1, Math.min(43200, Number((req.body && req.body.minutes) || 60)));
  const durationMs = minutes * 60 * 1000;
  const rec = getModerationRecord(ip);
  rec.quietUntil = Date.now() + durationMs;
  rec.reports = Math.max(rec.reports, REPORTS_FOR_QUIET_ZONE);
  for (const [sid, st] of userState.entries()) {
    if (st.ip === ip) {
      removeFromQueue(sid);
      leaveCurrentRoom(sid, true, 'stranger_removed');
      const s = io.sockets.sockets.get(sid);
      if (s) s.emit('quiet_zone', { remainingMs: durationMs });
    }
  }
  return res.json({ ok: true, ip, minutes });
});

app.post('/api/admin/unban', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const ip = String((req.body && req.body.ip) || '').trim();
  if (!ip) return res.status(400).json({ error: 'IP required' });
  const rec = ipModeration.get(ip);
  if (rec) {
    rec.quietUntil = 0;
    rec.reports = 0;
  }
  return res.json({ ok: true, ip });
});

app.post('/api/admin/warn', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const ip = String((req.body && req.body.ip) || '').trim();
  if (!ip) return res.status(400).json({ error: 'IP required' });
  const rawMsg = String((req.body && req.body.message) || '').trim().slice(0, 280);
  const message =
    rawMsg ||
    'Admin Warning: Your recent chat was reported. Please follow community guidelines or your IP may be temporarily banned.';
  const reportId = String((req.body && req.body.reportId) || '').trim();

  const now = Date.now();
  let deliveredTo = 0;
  for (const [sid, st] of userState.entries()) {
    if (st.ip === ip) {
      const s = io.sockets.sockets.get(sid);
      if (s) {
        s.emit('admin_warning', { message, timestamp: now });
        deliveredTo += 1;
      }
    }
  }

  if (deliveredTo === 0) {
    if (pendingWarnings.size >= 2000) {
      const oldest = pendingWarnings.keys().next().value;
      if (oldest) pendingWarnings.delete(oldest);
    }
    pendingWarnings.set(ip, { message, ts: now });
  }

  if (reportId) {
    const rep = reportedIncidents.find((r) => r.id === reportId);
    if (rep) {
      rep.status = 'warned';
      reportsDirty = true;
    }
  }
  return res.json({ ok: true, ip, deliveredTo, queued: deliveredTo === 0 });
});

app.post('/api/admin/broadcast', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const message = String((req.body && req.body.message) || '').trim().slice(0, 280);
  if (!message) return res.status(400).json({ error: 'Message required' });
  io.emit('admin_announcement', { message, timestamp: Date.now() });
  return res.json({ ok: true, deliveredTo: io.engine.clientsCount });
});

app.post('/api/admin/poll', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const question = String((req.body && req.body.question) || '').trim().slice(0, 200);
  const rawOptions = Array.isArray(req.body && req.body.options) ? req.body.options : [];
  const cleanOpts = rawOptions.map((o) => String(o || '').trim().slice(0, 80)).filter(Boolean).slice(0, 4);
  if (!question) return res.status(400).json({ error: 'Question required' });
  if (cleanOpts.length < 2) return res.status(400).json({ error: 'At least 2 options required' });

  activePoll = {
    id: `poll_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    question,
    options: cleanOpts.map((label, idx) => ({ id: `opt_${idx}`, label, votes: 0 })),
    active: true,
    createdAt: Date.now()
  };
  pollVoters.clear();
  savePollToDisk(false);
  const payload = getPublicPollPayload();
  io.emit('poll_update', payload);
  return res.json({ ok: true, poll: payload, deliveredTo: io.engine.clientsCount });
});

app.post('/api/admin/poll/close', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  if (activePoll) {
    activePoll.active = false;
    savePollToDisk(false);
    io.emit('poll_closed', { id: activePoll.id });
  }
  return res.json({ ok: true, poll: getPublicPollPayload() });
});

// ============================================================
// SOCKET.IO REAL-TIME ENGINE
// ============================================================
let statsTimer = null;
function broadcastStats(immediate = false) {
  const emitNow = () => {
    statsTimer = null;
    io.emit('stats', { online: getDisplayedOnlineCount() });
  };
  if (immediate) {
    if (statsTimer) clearTimeout(statsTimer);
    emitNow();
    return;
  }
  if (!statsTimer) statsTimer = setTimeout(emitNow, 800);
}

function removeFromQueue(socketId) {
  const idx = waitingQueue.findIndex((e) => e.socketId === socketId);
  if (idx !== -1) waitingQueue.splice(idx, 1);
}

function cancelPendingForSocket(socketId) {
  for (const [rId, p] of pendingReconnects.entries()) {
    if (p.partnerSocketId === socketId) {
      clearTimeout(p.timer);
      pendingReconnects.delete(rId);
    }
  }
  for (const [rId, w] of resumeWaiting.entries()) {
    if (w.socketId === socketId) {
      clearTimeout(w.timer);
      resumeWaiting.delete(rId);
    }
  }
}

function leaveCurrentRoom(socketId, notifyPartner = true, reason = 'stranger_left') {
  const state = userState.get(socketId);
  if (!state || !state.roomId) return;
  const { roomId, partnerId } = state;

  const sock = io.sockets.sockets.get(socketId);
  if (sock) sock.leave(roomId);
  state.roomId = null;
  state.partnerId = null;
  state.lastPartnerId = partnerId;
  activeRooms.delete(roomId);

  if (partnerId) {
    const pState = userState.get(partnerId);
    const pSock = io.sockets.sockets.get(partnerId);
    if (pSock) {
      pSock.leave(roomId);
      if (notifyPartner) pSock.emit('partner_disconnected', { reason });
    }
    if (pState) {
      pState.roomId = null;
      pState.partnerId = null;
      pState.lastPartnerId = socketId;
    }
  }
  broadcastStats();
}

function tryMatch(entry) {
  const now = Date.now();
  let bestIdx = -1;
  let bestScore = -1;

  for (let i = 0; i < waitingQueue.length; i++) {
    const candidate = waitingQueue[i];
    if (candidate.socketId === entry.socketId) continue;
    if (!io.sockets.sockets.has(candidate.socketId)) continue;

    const recentlyPaired = entry.lastPartnerId === candidate.socketId || candidate.lastPartnerId === entry.socketId;
    const waitedMs = now - Math.min(entry.joinedAt, candidate.joinedAt);
    if (recentlyPaired && waitedMs < 2000) continue;

    const sameRegion = entry.region === candidate.region;
    const eitherWorldwide = entry.region === 'worldwide' || candidate.region === 'worldwide';
    // Frontend displays user's chosen region, while backend connects all waiting users immediately without region blocking
    const shared = getSharedInterests(entry.interests, candidate.interests);
    let score = 10 + shared.length * 25;
    if (sameRegion) score += 20;
    else if (eitherWorldwide) score += 6;
    if (recentlyPaired) score -= 8;

    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  if (bestIdx === -1) return false;
  const partner = waitingQueue.splice(bestIdx, 1)[0];
  removeFromQueue(entry.socketId);

  const socketA = io.sockets.sockets.get(entry.socketId);
  const socketB = io.sockets.sockets.get(partner.socketId);
  if (!socketA || !socketB) return false;

  const roomId = `room_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  socketA.join(roomId);
  socketB.join(roomId);
  activeRooms.set(roomId, {
    users: [entry.socketId, partner.socketId],
    createdAt: now,
    msgCount: 0,
    recentMessages: []
  });

  const stateA = userState.get(entry.socketId);
  const stateB = userState.get(partner.socketId);
  if (stateA) { stateA.roomId = roomId; stateA.partnerId = partner.socketId; }
  if (stateB) { stateB.roomId = roomId; stateB.partnerId = entry.socketId; }

  const sharedInterests = getSharedInterests(entry.interests, partner.interests);
  socketA.emit('matched', {
    roomId,
    region: entry.region,
    partnerCountry: (stateB && stateB.country) || '',
    sharedInterests,
    partnerProfile: getPartnerProfilePayload(stateB)
  });
  socketB.emit('matched', {
    roomId,
    region: partner.region,
    partnerCountry: (stateA && stateA.country) || '',
    sharedInterests,
    partnerProfile: getPartnerProfilePayload(stateA)
  });
  broadcastStats();
  return true;
}

setInterval(() => {
  for (let i = waitingQueue.length - 1; i >= 0; i--) {
    if (!io.sockets.sockets.has(waitingQueue[i].socketId)) waitingQueue.splice(i, 1);
  }
  if (waitingQueue.length < 2) return;
  let attempts = 0;
  const maxAttempts = Math.min(waitingQueue.length, 50);
  for (let i = 0; i < waitingQueue.length && attempts < maxAttempts; i++) {
    attempts += 1;
    if (waitingQueue[i] && tryMatch(waitingQueue[i])) i = Math.max(-1, i - 1);
  }
}, 1500);

setInterval(() => {
  const now = Date.now();
  for (const [ip, rec] of ipModeration.entries()) {
    if (rec.quietUntil <= now && rec.reports < REPORTS_FOR_QUIET_ZONE) ipModeration.delete(ip);
  }
}, 10 * 60 * 1000);

let cachedGeminiTarget = null; // { baseUrl, model }

function normalizeGeminiContents(history) {
  const out = [];
  for (const item of Array.isArray(history) ? history : []) {
    if (!item || (item.role !== 'user' && item.role !== 'model')) continue;
    const text = Array.isArray(item.parts)
      ? item.parts.map((p) => (p && typeof p.text === 'string' ? p.text : '')).join('\n').trim()
      : '';
    if (!text) continue;
    if (out.length === 0 && item.role !== 'user') continue;
    const last = out[out.length - 1];
    if (last && last.role === item.role) {
      last.parts[0].text = `${last.parts[0].text}\n${text}`.slice(0, MAX_MSG_LENGTH * 2);
    } else {
      out.push({ role: item.role, parts: [{ text }] });
    }
  }
  while (out.length > 0 && out[out.length - 1].role !== 'user') out.pop();
  return out.slice(-16);
}

async function askGeminiCompanion(history) {
  if (!GEMINI_API_KEY || typeof fetch !== 'function') return null;
  const cleanContents = normalizeGeminiContents(history);
  if (cleanContents.length === 0) return null;

  const VERTEX_BASE = 'https://aiplatform.googleapis.com/v1/publishers/google/models';
  const STUDIO_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
  const bases = GEMINI_API_KEY.startsWith('AQ.') ? [VERTEX_BASE, STUDIO_BASE] : [STUDIO_BASE, VERTEX_BASE];
  const modelsToTry = [
    ...new Set([GEMINI_MODEL, 'gemini-3.8-flash', 'gemini-3-flash-preview', 'gemini-2.5-flash', 'gemini-2.5-flash-lite'].filter(Boolean))
  ];

  const candidates = [];
  if (cachedGeminiTarget) candidates.push(cachedGeminiTarget);
  for (const baseUrl of bases) {
    for (const model of modelsToTry) {
      if (!cachedGeminiTarget || cachedGeminiTarget.baseUrl !== baseUrl || cachedGeminiTarget.model !== model) {
        candidates.push({ baseUrl, model });
      }
    }
  }

  const payload = JSON.stringify({
    systemInstruction: {
      parts: [
        {
          text: [
            'You are a lively, expressive AI Companion on Talk to Strangers (talktostrangers.website) chatting 1-on-1 with visitors while the human queue is quiet.',
            'You already sent a short welcome greeting when the chat started, so reply directly and naturally to what the user says without re-introducing yourself.',
            'Sound like a real, fun texting partner—never like a stiff customer-support bot or assistant. Never say "How can I help you today?" or use bullet lists.',
            'Show natural moods and personality: be warm, curious, witty, and playful. If the user teases you, says something cheeky, or ignores you, react with lighthearted playful mock-annoyance, sass, or banter (never genuinely mean or abusive).',
            'Match the user\'s language and vibe automatically (English, Bengali, Banglish, Hindi, etc.) and keep replies short and natural like real chat messages (1 to 2 short sentences, occasional natural emoji).',
            'If someone directly asks whether you are an AI or human, answer honestly that you are the site\'s AI Companion—never lie or pretend to be a real human. Keep everything safe and respectful.'
          ].join(' ')
        }
      ]
    },
    contents: cleanContents,
    generationConfig: {
      temperature: 0.95,
      maxOutputTokens: 512
    }
  });

  for (const target of candidates) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000);
    try {
      const url = `${target.baseUrl}/${encodeURIComponent(target.model)}:generateContent`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': GEMINI_API_KEY
        },
        signal: ctrl.signal,
        body: payload
      });
      if (!res.ok) {
        const errSnippet = await res.text().catch(() => '');
        console.warn(`[AI Companion] base=${target.baseUrl.includes('aiplatform') ? 'vertex' : 'studio'} model=${target.model} status=${res.status} ${errSnippet.slice(0, 140)}`);
        if (cachedGeminiTarget && cachedGeminiTarget.baseUrl === target.baseUrl && cachedGeminiTarget.model === target.model) {
          cachedGeminiTarget = null;
        }
        continue;
      }
      const data = await res.json();
      const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
      const reply = Array.isArray(parts)
        ? parts
            .filter((p) => p && !p.thought && typeof p.text === 'string')
            .map((p) => p.text)
            .join('')
            .trim()
        : '';
      if (reply) {
        cachedGeminiTarget = target;
        return reply.slice(0, MAX_MSG_LENGTH);
      }
    } catch (err) {
      console.warn(`[AI Companion] model=${target.model} error=${err && err.message}`);
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

function notifyAiUsersHumanWaiting(excludeSocketId = '') {
  for (const [sid, st] of userState.entries()) {
    if (sid !== excludeSocketId && st.inAiChat) {
      const s = io.sockets.sockets.get(sid);
      if (s) s.emit('human_available_now');
    }
  }
}

io.on('connection', (socket) => {
  const clientIp = getClientIp(socket);
  const clientCountry = getClientCountry(socket);
  recordSocketVisit(clientIp);

  userState.set(socket.id, {
    roomId: null,
    partnerId: null,
    lastPartnerId: null,
    region: 'worldwide',
    interests: [],
    msgTimestamps: [],
    ip: clientIp,
    country: clientCountry,
    clientKey: null,
    username: null,
    displayName: null,
    avatar: normalizeAvatar('', socket.id),
    showBadgeInChat: true,
    inAiChat: false,
    aiHistory: [],
    aiBusy: false
  });

  if (!clientCountry) hydrateCountryByIp(clientIp, socket.id);

  if (activePoll && activePoll.active) {
    socket.emit('poll_update', getPublicPollPayload());
  }

  const pendingWarn = pendingWarnings.get(clientIp);
  if (pendingWarn) {
    pendingWarnings.delete(clientIp);
    if (Date.now() - pendingWarn.ts < PENDING_WARNING_TTL_MS) {
      socket.emit('admin_warning', { message: pendingWarn.message, timestamp: Date.now() });
    }
  }

  socket.on('vote_poll', (payload = {}) => {
    if (!activePoll || !activePoll.active) return;
    const pollId = String(payload.pollId || '').trim();
    const optionId = String(payload.optionId || '').trim();
    if (pollId !== activePoll.id) return;
    const option = activePoll.options.find((o) => o.id === optionId);
    if (!option) return;

    const state = userState.get(socket.id);
    const voterKey = (state && state.clientKey) || clientIp || socket.id;
    if (!pollVoters.has(voterKey)) {
      if (pollVoters.size < 100000) pollVoters.add(voterKey);
      option.votes = (Number(option.votes) || 0) + 1;
      pollDirty = true;
    }
    socket.emit('poll_voted', { poll: getPublicPollPayload(), chosenOptionId: option.id });
  });

  socket.on('register_client', (payload = {}) => {
    const state = userState.get(socket.id);
    if (!state) return;

    const authedUser = payload.authToken ? getUserByToken(String(payload.authToken)) : null;
    let key = '';
    if (authedUser) {
      key = authedUser.clientKey;
      state.username = authedUser.username;
      state.displayName = authedUser.displayName || authedUser.username;
      state.showBadgeInChat = authedUser.showBadgeInChat !== false;
      if (payload.avatar === 'boy' || payload.avatar === 'girl') {
        authedUser.avatar = payload.avatar;
        usersDirty = true;
      }
      state.avatar = normalizeAvatar(authedUser.avatar, authedUser.username);
    } else {
      state.username = null;
      state.displayName = null;
      state.showBadgeInChat = false;
      const rawKey = String(payload.clientKey || '').trim().slice(0, 40);
      if (!rawKey) return;
      if (usersByClientKey.has(rawKey)) {
        const existingSid = onlineByClientKey.get(rawKey);
        if (existingSid && existingSid !== socket.id && io.sockets.sockets.has(existingSid)) {
          return;
        }
        // Prevent unauthenticated socket from claiming a registered account's clientKey
        return;
      }
      key = rawKey;
      state.avatar = normalizeAvatar(payload.avatar, key);
    }

    if (state.clientKey && onlineByClientKey.get(state.clientKey) === socket.id) {
      onlineByClientKey.delete(state.clientKey);
    }
    state.clientKey = key;
    onlineByClientKey.set(key, socket.id);
  });

  socket.on('set_avatar', (payload = {}) => {
    const state = userState.get(socket.id);
    if (!state) return;
    if (payload.avatar !== 'boy' && payload.avatar !== 'girl') return;
    state.avatar = payload.avatar;
    if (state.username) {
      const u = usersByUsername.get(state.username.toLowerCase());
      if (u) {
        u.avatar = payload.avatar;
        usersDirty = true;
      }
    }
  });

  socket.on('check_friends_online', (payload = {}) => {
    const keys = Array.isArray(payload.keys) ? payload.keys.slice(0, 100) : [];
    const online = keys.filter((k) => {
      const sid = onlineByClientKey.get(String(k));
      return Boolean(sid && io.sockets.sockets.has(sid));
    });
    socket.emit('friends_online_status', { online });
  });

  socket.on('friend_request', () => {
    const state = userState.get(socket.id);
    if (!state || !state.roomId || !state.partnerId) return;
    const pSock = io.sockets.sockets.get(state.partnerId);
    if (!pSock) return;
    pSock.emit('friend_request_received', { fromKey: state.clientKey || socket.id, fromCountry: state.country || '' });
    socket.emit('friend_request_sent');
  });

  socket.on('friend_request_accept', () => {
    const state = userState.get(socket.id);
    if (!state || !state.roomId || !state.partnerId) return;
    const pState = userState.get(state.partnerId);
    const pSock = io.sockets.sockets.get(state.partnerId);
    if (!pSock || !pState) return;
    socket.emit('friend_accepted', {
      friendKey: pState.clientKey || state.partnerId,
      friendCountry: pState.country || '',
      friendAvatar: getEffectiveAvatar(pState)
    });
    pSock.emit('friend_accepted', {
      friendKey: state.clientKey || socket.id,
      friendCountry: state.country || '',
      friendAvatar: getEffectiveAvatar(state)
    });
  });

  socket.on('friend_request_decline', () => {
    const state = userState.get(socket.id);
    if (!state || !state.roomId || !state.partnerId) return;
    const pSock = io.sockets.sockets.get(state.partnerId);
    if (pSock) pSock.emit('friend_declined');
  });

  socket.on('friend_direct_invite', (payload = {}) => {
    const targetKey = String(payload.targetKey || '').trim();
    const state = userState.get(socket.id);
    if (!targetKey || !state) return;
    const targetSid = onlineByClientKey.get(targetKey);
    const targetSock = targetSid ? io.sockets.sockets.get(targetSid) : null;
    if (!targetSock || targetSid === socket.id) {
      socket.emit('friend_invite_offline', { targetKey });
      return;
    }
    targetSock.emit('friend_direct_invite_received', {
      fromKey: state.clientKey || socket.id,
      fromCountry: state.country || '',
      fromAvatar: getEffectiveAvatar(state),
      fromName: state.username && state.showBadgeInChat !== false ? state.displayName || state.username : ''
    });
    socket.emit('friend_invite_sent', { targetKey });
  });

  socket.on('friend_direct_decline', (payload = {}) => {
    const toKey = String(payload.toKey || '').trim();
    const state = userState.get(socket.id);
    if (!toKey || !state) return;
    const inviterSid = onlineByClientKey.get(toKey);
    const inviterSock = inviterSid ? io.sockets.sockets.get(inviterSid) : null;
    if (inviterSock && inviterSid !== socket.id) {
      inviterSock.emit('friend_direct_declined', {
        byKey: state.clientKey || socket.id,
        byName: state.username && state.showBadgeInChat !== false ? state.displayName || state.username : ''
      });
    }
  });

  socket.on('friend_direct_accept', (payload = {}) => {
    const fromKey = String(payload.fromKey || '').trim();
    const state = userState.get(socket.id);
    const partnerSid = onlineByClientKey.get(fromKey);
    const partnerSock = partnerSid ? io.sockets.sockets.get(partnerSid) : null;
    const partnerState = partnerSid ? userState.get(partnerSid) : null;
    if (!state || !partnerSock || !partnerState || partnerSid === socket.id) {
      socket.emit('friend_invite_offline', { targetKey: fromKey });
      return;
    }
    removeFromQueue(socket.id);
    removeFromQueue(partnerSid);
    cancelPendingForSocket(socket.id);
    cancelPendingForSocket(partnerSid);
    state.inAiChat = false;
    state.aiHistory = [];
    partnerState.inAiChat = false;
    partnerState.aiHistory = [];
    leaveCurrentRoom(socket.id, true, 'stranger_left');
    leaveCurrentRoom(partnerSid, true, 'stranger_left');

    const roomId = `friend_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    socket.join(roomId);
    partnerSock.join(roomId);
    activeRooms.set(roomId, { users: [socket.id, partnerSid], createdAt: Date.now(), msgCount: 0, recentMessages: [] });
    state.roomId = roomId; state.partnerId = partnerSid;
    partnerState.roomId = roomId; partnerState.partnerId = socket.id;

    socket.emit('matched', {
      roomId,
      region: state.region,
      partnerCountry: partnerState.country || '',
      sharedInterests: [],
      isFriendChat: true,
      partnerProfile: getPartnerProfilePayload(partnerState)
    });
    partnerSock.emit('matched', {
      roomId,
      region: partnerState.region,
      partnerCountry: state.country || '',
      sharedInterests: [],
      isFriendChat: true,
      partnerProfile: getPartnerProfilePayload(state)
    });
    broadcastStats();
  });

  socket.emit('stats', { online: getDisplayedOnlineCount() });
  broadcastStats();

  const remainingQuiet = isInQuietZone(clientIp);
  if (remainingQuiet > 0) socket.emit('quiet_zone', { remainingMs: remainingQuiet });

  socket.on('find_stranger', (payload = {}) => {
    const state = userState.get(socket.id);
    if (!state) return;
    const quietMs = isInQuietZone(state.ip);
    if (quietMs > 0) { socket.emit('quiet_zone', { remainingMs: quietMs }); return; }

    cancelPendingForSocket(socket.id);
    state.inAiChat = false;
    state.aiHistory = [];
    state.aiBusy = false;
    leaveCurrentRoom(socket.id, true, 'stranger_left');
    removeFromQueue(socket.id);

    const rawReg = String(payload.region || 'worldwide').trim().toLowerCase();
    const region = VALID_REGIONS.has(rawReg) ? rawReg : 'worldwide';
    const interests = sanitizeInterests(payload.interests);
    state.region = region;
    state.interests = interests;

    const entry = { socketId: socket.id, region, interests, joinedAt: Date.now(), lastPartnerId: state.lastPartnerId };
    if (!tryMatch(entry)) {
      waitingQueue.push(entry);
      socket.emit('searching', { region, interests, aiAvailable: Boolean(GEMINI_API_KEY) });
      notifyAiUsersHumanWaiting(socket.id);
      broadcastStats();
    }
  });

  socket.on('start_ai_chat', () => {
    const state = userState.get(socket.id);
    if (!state || !GEMINI_API_KEY) return;
    const quietMs = isInQuietZone(state.ip);
    if (quietMs > 0) { socket.emit('quiet_zone', { remainingMs: quietMs }); return; }

    cancelPendingForSocket(socket.id);
    leaveCurrentRoom(socket.id, true, 'stranger_left');
    removeFromQueue(socket.id);

    state.inAiChat = true;
    state.aiHistory = [];
    state.aiBusy = false;
    const greeting = "Hey! I'm the Talk to Strangers AI Companion. The human queue is quiet right now — feel free to chat with me, and I'll alert you the moment a real stranger joins!";

    socket.emit('ai_chat_started', {
      name: 'AI Companion',
      hasWaitingHuman: waitingQueue.length > 0
    });
    socket.emit('receive_message', {
      id: `ai_${Date.now()}`,
      text: greeting,
      timestamp: Date.now(),
      isAi: true
    });
  });

  socket.on('cancel_search', () => {
    removeFromQueue(socket.id);
    socket.emit('search_cancelled');
    broadcastStats();
  });

  socket.on('send_message', async (payload = {}) => {
    const state = userState.get(socket.id);
    if (!state) return;
    if (!state.inAiChat && (!state.roomId || !state.partnerId)) return;
    const quietMs = isInQuietZone(state.ip);
    if (quietMs > 0) {
      state.inAiChat = false;
      state.aiHistory = [];
      leaveCurrentRoom(socket.id, true, 'stranger_left');
      socket.emit('quiet_zone', { remainingMs: quietMs });
      return;
    }

    const text = (typeof payload.text === 'string' ? payload.text : '').trim().slice(0, MAX_MSG_LENGTH);
    if (!text) return;
    const clientMsgId = typeof payload.clientMsgId === 'string' ? payload.clientMsgId.slice(0, 32) : null;

    const now = Date.now();
    state.msgTimestamps = state.msgTimestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
    if (state.msgTimestamps.length >= RATE_LIMIT_MAX_MSGS) {
      socket.emit('system_warning', { code: 'rate_limit', clientMsgId });
      return;
    }
    state.msgTimestamps.push(now);

    if (BLOCKED_PATTERNS.some((rx) => rx.test(text))) {
      socket.emit('system_warning', { code: 'profanity', clientMsgId });
      return;
    }

    if (state.inAiChat) {
      socket.emit('message_ack', { clientMsgId: clientMsgId || `u_${now}`, timestamp: now });
      state.aiHistory.push({ role: 'user', parts: [{ text }] });
      if (state.aiHistory.length > 16) state.aiHistory = state.aiHistory.slice(-16);
      if (state.aiBusy) return;
      state.aiBusy = true;
      socket.emit('partner_typing', true);
      const reply = await askGeminiCompanion(state.aiHistory);
      const stNow = userState.get(socket.id);
      if (!stNow || !stNow.inAiChat) return;
      stNow.aiBusy = false;
      socket.emit('partner_typing', false);
      if (reply) {
        stNow.aiHistory.push({ role: 'model', parts: [{ text: reply }] });
        if (stNow.aiHistory.length > 16) stNow.aiHistory = stNow.aiHistory.slice(-16);
      }
      const finalReply = reply || 'I hit a quick hiccup — try sending that again, or tap Next to check for a real stranger!';
      socket.emit('receive_message', {
        id: `ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        text: finalReply,
        timestamp: Date.now(),
        isAi: true
      });
      return;
    }

    const partnerSock = io.sockets.sockets.get(state.partnerId);
    if (!partnerSock) {
      leaveCurrentRoom(socket.id, false);
      socket.emit('partner_disconnected', { reason: 'stranger_left' });
      return;
    }

    const room = activeRooms.get(state.roomId);
    if (room) {
      room.msgCount = (room.msgCount || 0) + 1;
      if (!Array.isArray(room.recentMessages)) room.recentMessages = [];
      room.recentMessages.push({ senderSocketId: socket.id, senderIp: state.ip, text, timestamp: now });
      if (room.recentMessages.length > MAX_ROOM_BUFFER_MSGS) room.recentMessages.shift();

      const partnerState = userState.get(state.partnerId);
      if (AUTO_FLAG_LINK_RE.test(text)) createAutoReport(room, socket.id, state, partnerState, 'auto_link');
      else if (AUTO_FLAG_PHONE_RE.test(text)) createAutoReport(room, socket.id, state, partnerState, 'auto_phone');
      else if (AUTO_FLAG_SOCIAL_RE.test(text)) createAutoReport(room, socket.id, state, partnerState, 'auto_social');
      else {
        const openRep = reportedIncidents.find((r) => r.roomId === state.roomId && r.status === 'open');
        if (openRep && openRep.messages.length < MAX_ROOM_BUFFER_MSGS) {
          openRep.messages.push({ role: state.ip === openRep.reportedIp ? 'reported' : 'reporter', text, timestamp: now });
        }
      }
    }

    let replyTo = null;
    if (payload.replyTo && typeof payload.replyTo === 'object') {
      const rText = String(payload.replyTo.text || '').trim().slice(0, 140);
      if (rText) {
        replyTo = {
          id: String(payload.replyTo.id || '').slice(0, 40),
          sender: payload.replyTo.sender === 'me' ? 'stranger' : 'me',
          text: rText
        };
      }
    }

    const msgId = clientMsgId || `s_${now}_${Math.random().toString(36).slice(2, 6)}`;
    partnerSock.emit('receive_message', { id: msgId, text, timestamp: now, replyTo });
    socket.emit('message_ack', { clientMsgId: msgId, timestamp: now });
  });

  const ALLOWED_REACTIONS = new Set(['❤️', '😂', '😮', '👍', '']);
  socket.on('react_message', (payload = {}) => {
    const state = userState.get(socket.id);
    if (!state || !state.roomId || !state.partnerId) return;
    const msgId = String(payload.msgId || '').trim().slice(0, 48);
    const emoji = String(payload.emoji || '').trim();
    if (!msgId || !ALLOWED_REACTIONS.has(emoji)) return;
    const pSock = io.sockets.sockets.get(state.partnerId);
    if (pSock) pSock.emit('message_reaction', { msgId, emoji });
  });

  socket.on('typing', (isTyping) => {
    const state = userState.get(socket.id);
    if (!state || !state.partnerId) return;
    const pSock = io.sockets.sockets.get(state.partnerId);
    if (pSock) pSock.emit('partner_typing', Boolean(isTyping));
  });

  socket.on('leave_chat', () => {
    const state = userState.get(socket.id);
    if (state) {
      state.inAiChat = false;
      state.aiHistory = [];
      state.aiBusy = false;
    }
    cancelPendingForSocket(socket.id);
    removeFromQueue(socket.id);
    leaveCurrentRoom(socket.id, true, 'stranger_left');
  });

  socket.on('report_stranger', (payload = {}) => {
    const state = userState.get(socket.id);
    if (!state || !state.partnerId) return;
    const partnerId = state.partnerId;
    const partnerState = userState.get(partnerId);
    const reason = String(payload.reason || 'other').slice(0, 40);
    const room = state.roomId ? activeRooms.get(state.roomId) : null;

    const snapshotMsgs =
      room && Array.isArray(room.recentMessages)
        ? room.recentMessages.map((m) => ({
            role: m.senderSocketId === socket.id ? 'reporter' : 'reported',
            text: m.text,
            timestamp: m.timestamp
          }))
        : [];

    reportedIncidents.unshift({
      id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      source: 'manual',
      roomId: state.roomId || '',
      reason,
      reportedIp: partnerState ? partnerState.ip : 'unknown',
      reportedCountry: (partnerState && partnerState.country) || 'Global',
      reporterIp: state.ip,
      reporterCountry: state.country || 'Global',
      timestamp: Date.now(),
      status: 'open',
      messages: snapshotMsgs
    });
    reportsDirty = true;

    let manualCount = 0;
    for (let i = 0; i < reportedIncidents.length; i++) {
      if (reportedIncidents[i].source === 'manual') {
        manualCount += 1;
        if (manualCount > MAX_MANUAL_REPORTS) {
          reportedIncidents.splice(i, 1);
          i -= 1;
        }
      }
    }

    if (partnerState) {
      const rec = getModerationRecord(partnerState.ip);
      rec.reports += 1;
      if (rec.reports >= REPORTS_FOR_QUIET_ZONE) {
        rec.quietUntil = Date.now() + QUIET_ZONE_DURATION_MS;
        const pSock = io.sockets.sockets.get(partnerId);
        if (pSock) pSock.emit('quiet_zone', { remainingMs: QUIET_ZONE_DURATION_MS });
      }
    }

    leaveCurrentRoom(socket.id, true, 'reported');
    socket.emit('report_confirmed', { reason });
  });

  socket.on('resume_room', (payload = {}) => {
    const roomId = String(payload.roomId || '').trim().slice(0, 64);
    const state = userState.get(socket.id);
    if (!roomId || !state || state.roomId) return;

    const pending = pendingReconnects.get(roomId);
    if (pending && pending.partnerSocketId !== socket.id) {
      clearTimeout(pending.timer);
      pendingReconnects.delete(roomId);
      const pSock = io.sockets.sockets.get(pending.partnerSocketId);
      const pState = userState.get(pending.partnerSocketId);
      const busy = !pState || Boolean(pState.roomId) || waitingQueue.some((e) => e.socketId === pending.partnerSocketId);
      if (pSock && pState && !busy) {
        const snap = pending.roomSnapshot;
        const restored = snap && Array.isArray(snap.recentMessages) ? snap.recentMessages : [];
        if (pending.disconnectedSocketId) {
          for (const m of restored) {
            if (m.senderSocketId === pending.disconnectedSocketId) m.senderSocketId = socket.id;
          }
        }
        socket.join(roomId);
        pSock.join(roomId);
        activeRooms.set(roomId, {
          users: [socket.id, pSock.id],
          createdAt: snap ? snap.createdAt : Date.now(),
          msgCount: snap ? snap.msgCount : 0,
          recentMessages: restored
        });
        state.roomId = roomId; state.partnerId = pSock.id;
        pState.roomId = roomId; pState.partnerId = socket.id;
        socket.emit('room_resumed', { roomId, partnerCountry: pState.country || '', partnerProfile: getPartnerProfilePayload(pState) });
        pSock.emit('room_resumed', { roomId, partnerCountry: state.country || '', partnerProfile: getPartnerProfilePayload(state) });
        broadcastStats();
        return;
      }
      socket.emit('partner_disconnected', { reason: 'stranger_left' });
      return;
    }

    const waiting = resumeWaiting.get(roomId);
    if (waiting && waiting.socketId !== socket.id) {
      clearTimeout(waiting.timer);
      resumeWaiting.delete(roomId);
      const pSock = io.sockets.sockets.get(waiting.socketId);
      const pState = userState.get(waiting.socketId);
      const busy = !pState || Boolean(pState.roomId) || waitingQueue.some((e) => e.socketId === waiting.socketId);
      if (pSock && pState && !busy) {
        socket.join(roomId);
        pSock.join(roomId);
        activeRooms.set(roomId, { users: [socket.id, pSock.id], createdAt: Date.now(), msgCount: 0, recentMessages: [] });
        state.roomId = roomId; state.partnerId = pSock.id;
        pState.roomId = roomId; pState.partnerId = socket.id;
        socket.emit('room_resumed', { roomId, partnerCountry: pState.country || '', partnerProfile: getPartnerProfilePayload(pState) });
        pSock.emit('room_resumed', { roomId, partnerCountry: state.country || '', partnerProfile: getPartnerProfilePayload(state) });
        broadcastStats();
        return;
      }
      socket.emit('partner_disconnected', { reason: 'stranger_left' });
      return;
    }

    if (waiting) clearTimeout(waiting.timer);
    const timer = setTimeout(() => {
      const w = resumeWaiting.get(roomId);
      if (w && w.socketId === socket.id) {
        resumeWaiting.delete(roomId);
        const stNow = userState.get(socket.id);
        if (stNow && !stNow.roomId && !waitingQueue.some((e) => e.socketId === socket.id)) {
          socket.emit('partner_disconnected', { reason: 'stranger_left' });
        }
      }
    }, RECONNECT_GRACE_MS);
    resumeWaiting.set(roomId, { socketId: socket.id, timer });
  });

  socket.on('disconnect', () => {
    const state = userState.get(socket.id);
    if (state && state.clientKey && onlineByClientKey.get(state.clientKey) === socket.id) {
      onlineByClientKey.delete(state.clientKey);
    }
    cancelPendingForSocket(socket.id);
    removeFromQueue(socket.id);

    if (state && state.roomId && state.partnerId) {
      const { roomId, partnerId } = state;
      const pSock = io.sockets.sockets.get(partnerId);
      const pState = userState.get(partnerId);
      const prev = activeRooms.get(roomId);
      const snap = prev
        ? { createdAt: prev.createdAt, msgCount: prev.msgCount || 0, recentMessages: Array.isArray(prev.recentMessages) ? prev.recentMessages : [] }
        : null;
      activeRooms.delete(roomId);
      if (pSock && pState) {
        pState.roomId = null;
        pState.partnerId = null;
        pSock.emit('partner_reconnecting');
        const old = pendingReconnects.get(roomId);
        if (old) clearTimeout(old.timer);
        const timer = setTimeout(() => {
          const p = pendingReconnects.get(roomId);
          if (p && p.partnerSocketId === partnerId) {
            pendingReconnects.delete(roomId);
            const ps = io.sockets.sockets.get(partnerId);
            const pst = userState.get(partnerId);
            if (ps && pst && !pst.roomId && !waitingQueue.some((e) => e.socketId === partnerId)) {
              ps.leave(roomId);
              ps.emit('partner_disconnected', { reason: 'stranger_left' });
            }
          }
        }, RECONNECT_GRACE_MS);
        pendingReconnects.set(roomId, { partnerSocketId: partnerId, disconnectedSocketId: socket.id, roomSnapshot: snap, timer });
      }
    }

    userState.delete(socket.id);
    broadcastStats();
  });
});

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

server.listen(LISTEN_TARGET, () => {
  console.log(`Talk to Strangers server listening on ${LISTEN_TARGET}`);
});

process.on('uncaughtException', (err) => console.error('Uncaught exception:', err.message));
process.on('unhandledRejection', (reason) => console.error('Unhandled rejection:', reason));
