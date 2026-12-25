(() => {
  const socket = io({
    transports: ['websocket', 'polling'],
    upgrade: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 2500,
    reconnectionDelayMax: 12000,
    randomizationFactor: 0.5
  });

  const REGION_LABELS = {
    worldwide: 'Worldwide',
    us_ca: 'USA & Canada',
    europe: 'UK & Europe',
    asia: 'Asia'
  };

  const ICEBREAKERS = [
    'Coffee or tea — and how do you take it?',
    'What movie or show could you rewatch forever?',
    'Night owl or early bird?',
    'What is a country you would love to visit?',
    'What song is stuck in your head right now?',
    'If you could learn any skill overnight, what would it be?'
  ];

  let themeMode = localStorage.getItem('tts_theme') || 'light';
  let soundEnabled = localStorage.getItem('tts_sound') !== 'false';
  let selectedRegion = document.body.dataset.defaultRegion || 'worldwide';
  let interests = [];
  let chatState = 'lobby';
  let currentRoomId = null;
  let partnerCountry = '';
  let sessionLog = [];
  let skipConfirmPending = false;
  let skipConfirmTimeout = null;
  let typingTimeout = null;
  let isCurrentlyTyping = false;
  let quietCountdownInterval = null;
  let reconnectSafetyTimer = null;
  let notifiedPrefChange = false;
  let authToken = localStorage.getItem('tts_auth_token') || '';
  let currentUser = null;
  let authMode = 'login';
  let partnerProfile = null;
  let isAiChat = false;
  let aiOfferTimer = null;

  const $ = (id) => document.getElementById(id);
  const el = {
    sidebar: $('sidebar'),
    sidebarBackdrop: $('sidebarBackdrop'),
    sidebarToggle: $('sidebarToggle'),
    newChatBtn: $('newChatBtn'),
    startChatBtn: $('startChatBtn'),
    themeToggle: $('themeToggle'),
    topbarThemeToggle: $('topbarThemeToggle'),
    soundToggle: $('soundToggle'),
    soundOnIcon: $('soundOnIcon'),
    soundOffIcon: $('soundOffIcon'),
    sunIcon: $('sunIcon'),
    moonIcon: $('moonIcon'),
    topSunIcon: $('topSunIcon'),
    topMoonIcon: $('topMoonIcon'),
    quietZoneBanner: $('quietZoneBanner'),
    quietZoneTimer: $('quietZoneTimer'),

    topbarLobbyBrand: $('topbarLobbyBrand'),
    topbarPeerInfo: $('topbarPeerInfo'),
    chatMenuWrap: $('chatMenuWrap'),
    menuFriendsLabel: $('menuFriendsLabel'),
    menuEndChatLabel: $('menuEndChatLabel'),
    menuModerationDivider: $('menuModerationDivider'),
    metaThemeColor: $('metaThemeColor'),

    lobbyView: $('lobbyView'),
    chatView: $('chatView'),
    onlineCount: $('onlineCount'),
    chatOnlineCount: $('chatOnlineCount'),
    regionBtns: document.querySelectorAll('.region-item'),
    interestInput: $('interestInput'),
    tagsList: $('tagsList'),
    heroTopicsBtn: $('heroTopicsBtn'),
    heroTopicsBtnLabel: $('heroTopicsBtnLabel'),
    heroTopicsTray: $('heroTopicsTray'),
    mobileTagsList: $('mobileTagsList'),
    mobileInterestInput: $('mobileInterestInput'),
    quickChips: document.querySelectorAll('.chip'),
    ageConfirmCheckbox: $('ageConfirmCheckbox'),
    agePopupError: $('agePopupError'),
    searchRegionLabel: $('searchRegionLabel'),
    livePairTicker: $('livePairTicker'),

    statusDot: $('statusDot'),
    peerAvatarOrb: $('peerAvatarOrb'),
    chatStatusTitle: $('chatStatusTitle'),
    aiPartnerBadge: $('aiPartnerBadge'),
    partnerVerifiedIcon: $('partnerVerifiedIcon'),
    chatRegionBadge: $('chatRegionBadge'),
    humanReadyBanner: $('humanReadyBanner'),
    switchToHumanBtn: $('switchToHumanBtn'),
    aiOfferBox: $('aiOfferBox'),
    startAiChatBtn: $('startAiChatBtn'),
    chatMenuBtn: $('chatMenuBtn'),
    chatMenuDropdown: $('chatMenuDropdown'),
    menuBackHome: $('menuBackHome'),
    menuEndChat: $('menuEndChat'),
    menuSaveChat: $('menuSaveChat'),
    menuFriends: $('menuFriends'),
    menuReport: $('menuReport'),
    menuBlock: $('menuBlock'),

    chatBody: $('chatBody'),
    searchingState: $('searchingState'),
    cancelSearchBtn: $('cancelSearchBtn'),
    messagesList: $('messagesList'),
    typingIndicator: $('typingIndicator'),
    typingText: $('typingText'),
    appToast: $('appToast'),
    replyPreviewBar: $('replyPreviewBar'),
    replyPreviewWho: $('replyPreviewWho'),
    replyPreviewText: $('replyPreviewText'),
    cancelReplyBtn: $('cancelReplyBtn'),

    chatForm: $('chatForm'),
    nextBtn: $('nextBtn'),
    nextBtnText: $('nextBtnText'),
    messageInput: $('messageInput'),
    icebreakerBtn: $('icebreakerBtn'),
    sendBtn: $('sendBtn'),

    reportModal: $('reportModal'),
    closeReportBtn: $('closeReportBtn'),
    cancelReportBtn: $('cancelReportBtn'),
    submitReportBtn: $('submitReportBtn'),

    addFriendWrap: $('addFriendWrap'),
    addFriendBtn: $('addFriendBtn'),
    friendTooltip: $('friendTooltip'),
    friendsCountText: $('friendsCountText'),
    friendsListWrap: $('friendsListWrap'),
    friendsEmptyState: $('friendsEmptyState'),
    openBackupBtn: $('openBackupBtn'),
    friendsModal: $('friendsModal'),
    closeFriendsBtn: $('closeFriendsBtn'),
    myBackupCode: $('myBackupCode'),
    copyBackupCodeBtn: $('copyBackupCodeBtn'),
    restoreCodeInput: $('restoreCodeInput'),
    useBackupCodeBtn: $('useBackupCodeBtn'),
    friendInviteStack: $('friendInviteStack'),
    unfriendModal: $('unfriendModal'),
    unfriendTargetName: $('unfriendTargetName'),
    closeUnfriendBtn: $('closeUnfriendBtn'),
    cancelUnfriendBtn: $('cancelUnfriendBtn'),
    confirmUnfriendBtn: $('confirmUnfriendBtn'),

    livePollCard: $('livePollCard'),
    livePollQuestion: $('livePollQuestion'),
    livePollOptions: $('livePollOptions'),
    closePollCardBtn: $('closePollCardBtn'),

    adminWarningModal: $('adminWarningModal'),
    adminWarnMessage: $('adminWarnMessage'),
    closeAdminWarnBtn: $('closeAdminWarnBtn'),
    ackAdminWarnBtn: $('ackAdminWarnBtn'),

    guestAccountCard: $('guestAccountCard'),
    guestAvatarCircle: $('guestAvatarCircle'),
    userAccountCard: $('userAccountCard'),
    openAuthModalBtn: $('openAuthModalBtn'),
    userAvatarCircle: $('userAvatarCircle'),
    userDisplayNameText: $('userDisplayNameText'),
    userHandleText: $('userHandleText'),
    editProfileBtn: $('editProfileBtn'),
    logoutBtn: $('logoutBtn'),
    editNicknameRow: $('editNicknameRow'),
    editNicknameInput: $('editNicknameInput'),
    saveNicknameBtn: $('saveNicknameBtn'),
    showBadgeToggle: $('showBadgeToggle'),
    topbarSignInBtn: $('topbarSignInBtn'),
    topbarUserChip: $('topbarUserChip'),
    topbarUserInitial: $('topbarUserInitial'),
    topbarUserName: $('topbarUserName'),
    avatarPickBtns: document.querySelectorAll('.avatar-pick-btn'),

    authModal: $('authModal'),
    authModalTitle: $('authModalTitle'),
    closeAuthModalBtn: $('closeAuthModalBtn'),
    authMainPane: $('authMainPane'),
    authTabLogin: $('authTabLogin'),
    authTabRegister: $('authTabRegister'),
    authForm: $('authForm'),
    authUsernameInput: $('authUsernameInput'),
    authDisplayNameGroup: $('authDisplayNameGroup'),
    authDisplayNameInput: $('authDisplayNameInput'),
    authAvatarGroup: $('authAvatarGroup'),
    authPasswordInput: $('authPasswordInput'),
    forgotPasswordBtn: $('forgotPasswordBtn'),
    authErrorMsg: $('authErrorMsg'),
    authSubmitBtn: $('authSubmitBtn'),

    authResetPane: $('authResetPane'),
    backToLoginBtn: $('backToLoginBtn'),
    authResetForm: $('authResetForm'),
    resetUsernameInput: $('resetUsernameInput'),
    resetRecoveryInput: $('resetRecoveryInput'),
    resetNewPasswordInput: $('resetNewPasswordInput'),
    resetErrorMsg: $('resetErrorMsg'),
    resetSubmitBtn: $('resetSubmitBtn'),

    authRecoveryPane: $('authRecoveryPane'),
    signupRecoveryCodeText: $('signupRecoveryCodeText'),
    copySignupRecoveryBtn: $('copySignupRecoveryBtn'),
    finishSignupRecoveryBtn: $('finishSignupRecoveryBtn'),

    openSecurityBtn: $('openSecurityBtn'),
    securityModal: $('securityModal'),
    closeSecurityModalBtn: $('closeSecurityModalBtn'),
    acctRecoveryCodeText: $('acctRecoveryCodeText'),
    copyAcctRecoveryBtn: $('copyAcctRecoveryBtn'),
    regenAcctRecoveryBtn: $('regenAcctRecoveryBtn'),
    changePasswordForm: $('changePasswordForm'),
    currentPasswordInput: $('currentPasswordInput'),
    newPasswordInput: $('newPasswordInput'),
    changePasswordMsg: $('changePasswordMsg'),
    changePasswordSubmitBtn: $('changePasswordSubmitBtn')
  };

  let audioCtx = null;
  function playTone(freq = 640, duration = 0.08) {
    if (!soundEnabled) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch {}
  }

  function applyTheme(mode) {
    themeMode = mode === 'dark' ? 'dark' : 'light';
    localStorage.setItem('tts_theme', themeMode);
    document.documentElement.setAttribute('data-theme', themeMode);
    if (el.metaThemeColor) el.metaThemeColor.setAttribute('content', themeMode === 'dark' ? '#0b111b' : '#f3f6fb');
    if (el.sunIcon) el.sunIcon.classList.toggle('hidden', themeMode === 'light');
    if (el.moonIcon) el.moonIcon.classList.toggle('hidden', themeMode === 'dark');
    if (el.topSunIcon) el.topSunIcon.classList.toggle('hidden', themeMode === 'light');
    if (el.topMoonIcon) el.topMoonIcon.classList.toggle('hidden', themeMode === 'dark');
  }

  function applySoundUI() {
    if (el.soundOnIcon) el.soundOnIcon.classList.toggle('hidden', !soundEnabled);
    if (el.soundOffIcon) el.soundOffIcon.classList.toggle('hidden', soundEnabled);
    localStorage.setItem('tts_sound', String(soundEnabled));
  }

  function closeSidebar() {
    if (el.sidebar) el.sidebar.classList.remove('open');
    if (el.sidebarBackdrop) el.sidebarBackdrop.classList.add('hidden');
  }

  function toggleSidebar() {
    if (window.innerWidth > 860) {
      closeSidebar();
      return;
    }
    if (!el.sidebar || !el.sidebarBackdrop) return;
    const isOpen = el.sidebar.classList.toggle('open');
    el.sidebarBackdrop.classList.toggle('hidden', !isOpen);
  }

  function syncRegionButtons() {
    el.regionBtns.forEach((b) => b.classList.toggle('active', b.getAttribute('data-region') === selectedRegion));
    if (el.searchRegionLabel) el.searchRegionLabel.textContent = REGION_LABELS[selectedRegion] || 'Worldwide';
  }

  function notifyNextChatPref() {
    if (chatState === 'connected' && !notifiedPrefChange) {
      notifiedPrefChange = true;
      appendSystemMessage('Filter updated — applies from your next chat.', 'accent');
    }
  }

  function clearAiOfferTimer() {
    if (aiOfferTimer) { clearTimeout(aiOfferTimer); aiOfferTimer = null; }
    if (el.aiOfferBox) el.aiOfferBox.classList.add('hidden');
  }

  function getPartnerLabel() {
    if (isAiChat) return 'AI Companion';
    return partnerProfile && partnerProfile.displayName ? partnerProfile.displayName : 'Stranger';
  }

  function syncChatMenuState() {
    const isConnected = chatState === 'connected' || chatState === 'reconnecting';
    const isSearching = chatState === 'searching';
    const showHumanMod = chatState === 'connected' && !isAiChat;
    if (el.menuEndChat) el.menuEndChat.classList.toggle('hidden', !isConnected && !isSearching);
    if (el.menuEndChatLabel) el.menuEndChatLabel.textContent = isSearching ? 'Cancel search' : 'End chat';
    if (el.menuSaveChat) el.menuSaveChat.classList.toggle('is-disabled', sessionLog.length === 0);
    if (el.menuModerationDivider) el.menuModerationDivider.classList.toggle('hidden', !showHumanMod);
    if (el.menuReport) el.menuReport.classList.toggle('hidden', !showHumanMod);
    if (el.menuBlock) el.menuBlock.classList.toggle('hidden', !showHumanMod);
  }

  function pickDefaultAvatar(seed = '') {
    const s = String(seed || 'guest');
    let sum = 0;
    for (let i = 0; i < s.length; i++) sum += s.charCodeAt(i);
    return sum % 2 === 0 ? 'boy' : 'girl';
  }

  function avatarSvgMarkup(kind) {
    const sym = kind === 'ai' ? 'ico-avatar-ai' : kind === 'girl' ? 'ico-avatar-girl' : 'ico-avatar-boy';
    return `<svg viewBox="0 0 40 40" aria-hidden="true"><use href="#${sym}"></use></svg>`;
  }

  function updateDynamicStatusText() {
    if (el.peerAvatarOrb) {
      const peerKind = isAiChat
        ? 'ai'
        : (partnerProfile && partnerProfile.avatar) || pickDefaultAvatar(currentRoomId || selectedRegion);
      el.peerAvatarOrb.innerHTML = avatarSvgMarkup(peerKind);
    }
    if (el.chatRegionBadge) {
      el.chatRegionBadge.textContent = isAiChat
        ? '· AI Companion'
        : chatState === 'connected' && partnerCountry
          ? `· ${partnerCountry}`
          : `· ${REGION_LABELS[selectedRegion] || 'Worldwide'}`;
    }
    const showVerified = Boolean(!isAiChat && chatState === 'connected' && partnerProfile && partnerProfile.displayName);
    if (el.partnerVerifiedIcon) el.partnerVerifiedIcon.classList.toggle('hidden', !showVerified);
    if (el.aiPartnerBadge) el.aiPartnerBadge.classList.toggle('hidden', !(isAiChat && chatState === 'connected'));
    if (el.chatStatusTitle) {
      if (chatState === 'lobby') el.chatStatusTitle.textContent = 'Ready when you are';
      else if (chatState === 'searching') el.chatStatusTitle.textContent = 'Looking for a stranger...';
      else if (chatState === 'connected') {
        el.chatStatusTitle.textContent = isAiChat
          ? 'Chatting with AI Companion'
          : showVerified
            ? `Chatting with ${partnerProfile.displayName}`
            : 'Chatting with a stranger';
      }
      else if (chatState === 'reconnecting') el.chatStatusTitle.textContent = 'Reconnecting...';
      else if (chatState === 'disconnected') el.chatStatusTitle.textContent = `${getPartnerLabel()} disconnected`;
    }
    if (el.statusDot) {
      el.statusDot.className = 'status-mini-dot';
      if (chatState === 'searching' || chatState === 'reconnecting') el.statusDot.classList.add('searching');
      else if (chatState === 'connected') el.statusDot.classList.add('connected');
      else if (chatState === 'disconnected') el.statusDot.classList.add('disconnected');
    }
    if (!skipConfirmPending && el.nextBtnText) el.nextBtnText.textContent = 'Next';
    syncChatMenuState();
  }

  function showScreen(screen) {
    const isChat = screen === 'chat';
    document.body.classList.toggle('in-chat', isChat);
    if (el.lobbyView) el.lobbyView.classList.toggle('hidden', isChat);
    if (el.chatView) el.chatView.classList.toggle('hidden', !isChat);
    if (el.topbarLobbyBrand) el.topbarLobbyBrand.classList.toggle('hidden', isChat);
    if (el.topbarPeerInfo) el.topbarPeerInfo.classList.toggle('hidden', !isChat);
    if (el.chatMenuWrap) el.chatMenuWrap.classList.toggle('hidden', !isChat);
    if (el.chatMenuDropdown) el.chatMenuDropdown.classList.add('hidden');
    closeSidebar();
    updateDynamicStatusText();
  }

  function renderTagsInto(container) {
    if (!container) return;
    container.innerHTML = '';
    interests.forEach((tag) => {
      const pill = document.createElement('span');
      pill.className = 'tag-pill';
      pill.textContent = `#${tag} `;
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.setAttribute('aria-label', `Remove ${tag}`);
      rm.textContent = '×';
      rm.addEventListener('click', () => {
        interests = interests.filter((i) => i !== tag);
        renderTags();
        notifyNextChatPref();
      });
      pill.appendChild(rm);
      container.appendChild(pill);
    });
  }

  function renderTags() {
    renderTagsInto(el.tagsList);
    renderTagsInto(el.mobileTagsList);
    el.quickChips.forEach((c) => {
      const t = (c.getAttribute('data-tag') || '').toLowerCase();
      c.classList.toggle('active', interests.includes(t));
    });
    if (el.heroTopicsBtn && el.heroTopicsBtnLabel) {
      const n = interests.length;
      el.heroTopicsBtn.classList.toggle('has-tags', n > 0);
      el.heroTopicsBtnLabel.textContent = n > 0 ? `Topics (${n}/5)` : 'Add topics (optional)';
    }
  }

  function addInterest(raw, toggleIfPresent = false) {
    const clean = String(raw || '').trim().toLowerCase().replace(/^#+/, '').slice(0, 24);
    if (!clean) return;
    if (interests.includes(clean)) {
      if (toggleIfPresent) {
        interests = interests.filter((i) => i !== clean);
        renderTags();
        notifyNextChatPref();
      }
      return;
    }
    if (interests.length >= 5) {
      showToast('You can add up to 5 topics.');
      return;
    }
    interests.push(clean);
    renderTags();
    notifyNextChatPref();
  }

  function setChatInputEnabled(enabled) {
    if (el.messageInput) {
      el.messageInput.disabled = !enabled;
      el.messageInput.placeholder = enabled
        ? 'Type a message'
        : chatState === 'searching'
          ? 'Finding a stranger...'
          : chatState === 'reconnecting'
            ? 'Reconnecting...'
            : 'Chat ended — tap Next';
      if (enabled) el.messageInput.focus();
    }
    if (el.sendBtn) el.sendBtn.disabled = !enabled;
    if (el.icebreakerBtn) el.icebreakerBtn.disabled = !enabled;
  }

  let toastTimer = null;
  function showToast(msg, duration = 2600) {
    if (!el.appToast) return;
    clearTimeout(toastTimer);
    el.appToast.textContent = msg;
    el.appToast.classList.remove('hidden');
    toastTimer = setTimeout(() => {
      if (el.appToast) el.appToast.classList.add('hidden');
    }, duration);
  }

  function isAnyModalOpen() {
    return [el.authModal, el.securityModal, el.reportModal, el.friendsModal, el.unfriendModal, el.adminWarningModal].some(
      (m) => m && !m.classList.contains('hidden')
    );
  }

  function scrollToBottom() {
    requestAnimationFrame(() => {
      if (el.chatBody) el.chatBody.scrollTop = el.chatBody.scrollHeight;
    });
  }

  function formatTime(ts) {
    return new Date(ts || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function appendSystemMessage(text, variant = '') {
    if (!el.messagesList) return;
    const div = document.createElement('div');
    div.className = `system-msg ${variant}`.trim();
    div.textContent = text;
    el.messagesList.appendChild(div);
    scrollToBottom();
  }

  function markLastMyMessageSeen() {
    if (!el.messagesList) return;
    el.messagesList.querySelectorAll('.msg-seen').forEach((n) => n.remove());
    const myRows = el.messagesList.querySelectorAll('.msg-row.me');
    const last = myRows[myRows.length - 1];
    if (!last) return;
    const seen = document.createElement('div');
    seen.className = 'msg-seen';
    seen.textContent = 'Seen';
    last.appendChild(seen);
  }

  const BEST_REACTIONS = ['❤️', '😂', '😮', '👍'];
  let activeReply = null;
  let openPickerRow = null;

  function closeAllPickers() {
    if (openPickerRow) {
      const old = openPickerRow.querySelector('.msg-picker-bar');
      if (old) old.remove();
      openPickerRow = null;
    }
  }
  document.addEventListener('click', (e) => {
    if (openPickerRow && !openPickerRow.contains(e.target)) closeAllPickers();
  });

  function clearReplyState() {
    activeReply = null;
    if (el.replyPreviewBar) el.replyPreviewBar.classList.add('hidden');
  }
  if (el.cancelReplyBtn) el.cancelReplyBtn.addEventListener('click', clearReplyState);

  function startReplyTo(msgId, sender, text) {
    if (chatState !== 'connected') return;
    closeAllPickers();
    activeReply = { id: msgId, sender, text: String(text || '').slice(0, 140) };
    if (el.replyPreviewWho) el.replyPreviewWho.textContent = sender === 'me' ? 'Replying to You' : `Replying to ${getPartnerLabel()}`;
    if (el.replyPreviewText) el.replyPreviewText.textContent = activeReply.text;
    if (el.replyPreviewBar) el.replyPreviewBar.classList.remove('hidden');
    if (el.messageInput) el.messageInput.focus();
  }

  function updateMessageReactionsDOM(row) {
    const bubble = row.querySelector('.msg-bubble');
    if (!bubble) return;
    const oldBadge = bubble.querySelector('.msg-reaction-badge');
    if (oldBadge) oldBadge.remove();
    const myR = row.dataset.myReact || '';
    const pR = row.dataset.partnerReact || '';
    const emojis = [myR, pR].filter(Boolean);
    if (!emojis.length) { row.classList.remove('has-reaction'); return; }
    row.classList.add('has-reaction');
    const badge = document.createElement('button');
    badge.type = 'button';
    badge.className = 'msg-reaction-badge';
    badge.textContent = myR && pR && myR === pR ? `${myR} 2` : emojis.join(' ');
    badge.addEventListener('click', (e) => {
      e.stopPropagation();
      togglePickerForRow(row, row.dataset.msgId, row.classList.contains('me') ? 'me' : 'stranger', row.dataset.msgText || '');
    });
    bubble.appendChild(badge);
  }

  function togglePickerForRow(row, msgId, sender, text) {
    if (chatState !== 'connected') return;
    if (openPickerRow === row) { closeAllPickers(); return; }
    closeAllPickers();
    openPickerRow = row;
    const wrap = row.querySelector('.msg-bubble-wrap');
    if (!wrap) return;
    const bar = document.createElement('div');
    bar.className = 'msg-picker-bar';
    const cur = row.dataset.myReact || '';
    BEST_REACTIONS.forEach((emo) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `react-emoji-btn${cur === emo ? ' active' : ''}`;
      b.textContent = emo;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const next = cur === emo ? '' : emo;
        row.dataset.myReact = next;
        updateMessageReactionsDOM(row);
        closeAllPickers();
        socket.emit('react_message', { msgId, emoji: next });
      });
      bar.appendChild(b);
    });
    const div = document.createElement('span');
    div.className = 'picker-divider';
    bar.appendChild(div);
    const repBtn = document.createElement('button');
    repBtn.type = 'button';
    repBtn.className = 'picker-reply-btn';
    repBtn.innerHTML = `<svg class="btn-ico" aria-hidden="true"><use href="#ico-reply"></use></svg><span>Reply</span>`;
    repBtn.addEventListener('click', (e) => { e.stopPropagation(); startReplyTo(msgId, sender, text); });
    bar.appendChild(repBtn);
    wrap.appendChild(bar);

    if (el.chatBody) {
      const bodyRect = el.chatBody.getBoundingClientRect();
      const barRect = bar.getBoundingClientRect();
      if (barRect.top < bodyRect.top + 6) bar.classList.add('picker-below');
      if (barRect.left < bodyRect.left + 4) { bar.style.left = '0px'; bar.style.right = 'auto'; }
      else if (barRect.right > bodyRect.right - 4) { bar.style.right = '0px'; bar.style.left = 'auto'; }
      const rect2 = bar.getBoundingClientRect();
      if (rect2.right > bodyRect.right - 4) {
        bar.style.transform = `translateX(-${Math.ceil(rect2.right - (bodyRect.right - 6))}px)`;
      } else if (rect2.left < bodyRect.left + 4) {
        bar.style.transform = `translateX(${Math.ceil((bodyRect.left + 6) - rect2.left)}px)`;
      }
    }
  }

  let seenTimer = null;
  function appendMessage(sender, text, timestamp, msgId = null, replyTo = null) {
    if (!el.messagesList) return;
    const finalId = msgId || `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const pName = getPartnerLabel();
    sessionLog.push(`[${formatTime(timestamp)}] ${sender === 'me' ? 'You' : pName}: ${text}`);
    syncChatMenuState();
    const row = document.createElement('div');
    row.className = `msg-row ${sender}`;
    row.dataset.msgId = finalId;
    row.dataset.msgText = text;
    const wrap = document.createElement('div');
    wrap.className = 'msg-bubble-wrap';
    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';

    if (replyTo && replyTo.text) {
      const q = document.createElement('div');
      q.className = 'msg-quote';
      const qw = document.createElement('div');
      qw.className = 'msg-quote-who';
      qw.textContent = replyTo.sender === 'me' ? 'You' : pName;
      const qt = document.createElement('div');
      qt.className = 'msg-quote-text';
      qt.textContent = replyTo.text;
      q.appendChild(qw); q.appendChild(qt);
      if (replyTo.id) {
        q.addEventListener('click', (e) => {
          e.stopPropagation();
          const target = el.messagesList && el.messagesList.querySelector(`[data-msg-id="${CSS.escape(replyTo.id)}"]`);
          if (!target) return;
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          target.classList.add('flash-highlight');
          setTimeout(() => target.classList.remove('flash-highlight'), 900);
        });
      }
      bubble.appendChild(q);
    }

    const txtNode = document.createElement('div');
    txtNode.textContent = text;
    bubble.appendChild(txtNode);

    let touchStartX = 0, touchStartY = 0, swiped = false;
    bubble.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX; touchStartY = e.touches[0].clientY; swiped = false;
    }, { passive: true });
    bubble.addEventListener('touchmove', (e) => {
      if (e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - touchStartX;
      const dy = Math.abs(e.touches[0].clientY - touchStartY);
      if (dx > 48 && dy < 30 && !swiped) { swiped = true; startReplyTo(finalId, sender, text); }
    }, { passive: true });
    bubble.addEventListener('click', (e) => {
      if (swiped) { swiped = false; return; }
      const sel = window.getSelection ? window.getSelection().toString() : '';
      if (sel && sel.trim().length > 0) return;
      e.stopPropagation();
      togglePickerForRow(row, finalId, sender, text);
    });
    bubble.addEventListener('dblclick', (e) => { e.stopPropagation(); startReplyTo(finalId, sender, text); });

    wrap.appendChild(bubble);
    const time = document.createElement('div');
    time.className = 'msg-time';
    time.textContent = formatTime(timestamp);
    row.appendChild(wrap);
    row.appendChild(time);
    el.messagesList.appendChild(row);
    while (el.messagesList.children.length > 200) el.messagesList.firstElementChild.remove();

    if (sender === 'stranger') markLastMyMessageSeen();
    else if (sender === 'me' && chatState === 'connected') {
      clearTimeout(seenTimer);
      seenTimer = setTimeout(() => { if (chatState === 'connected') markLastMyMessageSeen(); }, 1100);
    }
    maybeUnlockFriends();
    scrollToBottom();
  }

  function appendDisconnectedCTA() {
    if (!el.messagesList) return;
    const card = document.createElement('div');
    card.className = 'chat-over-card';
    card.innerHTML = `<div class="chat-over-title">Chat over. Meet someone new?</div>`;
    const actions = document.createElement('div');
    actions.className = 'chat-over-actions';
    const homeBtn = document.createElement('button');
    homeBtn.type = 'button'; homeBtn.className = 'btn-soft-pill'; homeBtn.textContent = 'Lobby';
    homeBtn.addEventListener('click', returnToLanding);
    const newBtn = document.createElement('button');
    newBtn.type = 'button'; newBtn.className = 'btn-primary-rect'; newBtn.textContent = 'New chat';
    newBtn.addEventListener('click', beginMatchmaking);
    actions.appendChild(homeBtn); actions.appendChild(newBtn);
    card.appendChild(actions);
    if (sessionLog.length > 0) {
      const saveBtn = document.createElement('button');
      saveBtn.type = 'button'; saveBtn.className = 'btn-save-wide'; saveBtn.textContent = 'Save chat (.txt)';
      saveBtn.addEventListener('click', () => { if (el.menuSaveChat) el.menuSaveChat.click(); });
      card.appendChild(saveBtn);
    }
    el.messagesList.appendChild(card);
    scrollToBottom();
  }

  function clearReconnectSafetyTimer() {
    if (reconnectSafetyTimer) { clearTimeout(reconnectSafetyTimer); reconnectSafetyTimer = null; }
  }
  function resetSkipConfirm() {
    skipConfirmPending = false;
    clearTimeout(skipConfirmTimeout);
    if (el.nextBtn) el.nextBtn.classList.remove('confirm-skip');
    if (el.nextBtnText) el.nextBtnText.textContent = 'Next';
  }
  function finishAsPartnerDisconnected() {
    clearReconnectSafetyTimer();
    chatState = 'disconnected';
    currentRoomId = null;
    clearReplyState();
    closeAllPickers();
    resetSkipConfirm();
    if (el.typingIndicator) el.typingIndicator.classList.add('hidden');
    setChatInputEnabled(false);
    updateDynamicStatusText();
    appendSystemMessage(`${getPartnerLabel()} has disconnected.`, 'warn');
    appendDisconnectedCTA();
    playTone(320, 0.12);
  }
  function enterReconnectingState() {
    chatState = 'reconnecting';
    setChatInputEnabled(false);
    if (el.typingIndicator) el.typingIndicator.classList.add('hidden');
    updateDynamicStatusText();
    clearReconnectSafetyTimer();
    reconnectSafetyTimer = setTimeout(() => { if (chatState === 'reconnecting') finishAsPartnerDisconnected(); }, 13000);
  }

  function beginMatchmaking() {
    if (el.interestInput && el.interestInput.value.trim()) {
      addInterest(el.interestInput.value);
      el.interestInput.value = '';
    }
    if (el.mobileInterestInput && el.mobileInterestInput.value.trim()) {
      addInterest(el.mobileInterestInput.value);
      el.mobileInterestInput.value = '';
    }
    notifiedPrefChange = false;
    isAiChat = false;
    clearAiOfferTimer();
    if (el.humanReadyBanner) el.humanReadyBanner.classList.add('hidden');
    resetSkipConfirm();
    clearReconnectSafetyTimer();
    currentRoomId = null;
    partnerCountry = '';
    partnerProfile = null;
    sessionLog = [];
    if (el.messagesList) el.messagesList.innerHTML = '';
    if (el.typingIndicator) el.typingIndicator.classList.add('hidden');
    chatState = 'searching';
    showScreen('chat');
    if (el.searchingState) el.searchingState.classList.remove('hidden');
    if (el.messagesList) el.messagesList.classList.add('hidden');
    setChatInputEnabled(false);
    updateDynamicStatusText();
    syncRegionButtons();
    socket.emit('find_stranger', { region: selectedRegion, interests });
  }

  function requestStart() {
    if (el.ageConfirmCheckbox && !el.ageConfirmCheckbox.checked) {
      if (el.agePopupError) el.agePopupError.classList.remove('hidden');
      showScreen('lobby');
      el.ageConfirmCheckbox.focus();
      return;
    }
    if (el.agePopupError) el.agePopupError.classList.add('hidden');
    beginMatchmaking();
  }

  function returnToLanding() {
    isAiChat = false;
    clearAiOfferTimer();
    if (el.humanReadyBanner) el.humanReadyBanner.classList.add('hidden');
    resetSkipConfirm();
    clearReconnectSafetyTimer();
    currentRoomId = null;
    partnerProfile = null;
    socket.emit('leave_chat');
    chatState = 'lobby';
    showScreen('lobby');
  }

  function handleNextClick() {
    if (chatState === 'searching') return;
    if (chatState === 'connected' && !skipConfirmPending) {
      skipConfirmPending = true;
      if (el.nextBtn) el.nextBtn.classList.add('confirm-skip');
      if (el.nextBtnText) el.nextBtnText.textContent = 'Sure?';
      skipConfirmTimeout = setTimeout(resetSkipConfirm, 3000);
      return;
    }
    beginMatchmaking();
  }

  function startQuietZoneCountdown(ms) {
    clearInterval(quietCountdownInterval);
    const endAt = Date.now() + ms;
    if (el.quietZoneBanner) el.quietZoneBanner.classList.remove('hidden');
    const tick = () => {
      const left = Math.max(0, endAt - Date.now());
      if (left <= 0) {
        clearInterval(quietCountdownInterval);
        if (el.quietZoneBanner) el.quietZoneBanner.classList.add('hidden');
        return;
      }
      const totalSec = Math.ceil(left / 1000);
      if (el.quietZoneTimer) {
        el.quietZoneTimer.textContent = `${String(Math.floor(totalSec / 60)).padStart(2, '0')}:${String(totalSec % 60).padStart(2, '0')}`;
      }
    };
    tick();
    quietCountdownInterval = setInterval(tick, 1000);
  }

  // Friends (Sidebar list + Backup modal)
  function genCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const seg = () => Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    return `${seg()}-${seg()}-${seg()}-${seg()}`;
  }
  let myClientKey = localStorage.getItem('tts_backup_code');
  if (!myClientKey) { myClientKey = genCode(); localStorage.setItem('tts_backup_code', myClientKey); }
  let myAvatar = localStorage.getItem('tts_avatar');
  if (myAvatar !== 'boy' && myAvatar !== 'girl') {
    myAvatar = pickDefaultAvatar(myClientKey);
    localStorage.setItem('tts_avatar', myAvatar);
  }

  function syncAvatarUI() {
    const svg = avatarSvgMarkup(myAvatar);
    if (el.guestAvatarCircle) el.guestAvatarCircle.innerHTML = svg;
    if (el.userAvatarCircle) el.userAvatarCircle.innerHTML = svg;
    if (el.topbarUserInitial) el.topbarUserInitial.innerHTML = svg;
    el.avatarPickBtns.forEach((btn) => {
      const active = btn.getAttribute('data-avatar-pick') === myAvatar;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', String(active));
    });
  }

  function setMyAvatar(kind, syncCloud = true) {
    myAvatar = kind === 'girl' ? 'girl' : 'boy';
    localStorage.setItem('tts_avatar', myAvatar);
    if (currentUser) currentUser.avatar = myAvatar;
    syncAvatarUI();
    if (socket.connected) socket.emit('set_avatar', { avatar: myAvatar });
    if (syncCloud && currentUser && authToken) syncAccountToCloud({ avatar: myAvatar });
  }
  let friendsList = [];
  try { friendsList = JSON.parse(localStorage.getItem('tts_friends') || '[]'); if (!Array.isArray(friendsList)) friendsList = []; } catch { friendsList = []; }
  let friendOnlineSet = new Set();
  let friendUnlocked = false, friendReqSent = false, isFriendChat = false;
  let pendingInvites = []; // [{ fromKey, name, country, ts }]
  let pendingUnfriend = null; // { key, name }

  function closeUnfriendModal() {
    pendingUnfriend = null;
    if (el.unfriendModal) el.unfriendModal.classList.add('hidden');
  }

  function openUnfriendModal(friendObj) {
    if (!friendObj || !el.unfriendModal) return;
    pendingUnfriend = { key: friendObj.key, name: friendObj.name || 'Friend' };
    if (el.unfriendTargetName) el.unfriendTargetName.textContent = pendingUnfriend.name;
    el.unfriendModal.classList.remove('hidden');
  }

  function renderInviteStack() {
    if (!el.friendInviteStack) return;
    if (!pendingInvites.length) {
      el.friendInviteStack.classList.add('hidden');
      el.friendInviteStack.innerHTML = '';
      return;
    }
    el.friendInviteStack.innerHTML = '';
    if (pendingInvites.length > 1) {
      const badge = document.createElement('div');
      badge.className = 'fit-queue-label';
      badge.textContent = `${pendingInvites.length} incoming chat invites`;
      el.friendInviteStack.appendChild(badge);
    }
    pendingInvites.forEach((inv) => {
      const card = document.createElement('div');
      card.className = 'friend-invite-card';

      const left = document.createElement('div');
      left.className = 'fit-left';
      const av = document.createElement('span');
      av.className = 'fit-avatar';
      av.innerHTML = avatarSvgMarkup(inv.avatar || pickDefaultAvatar(inv.fromKey));
      const meta = document.createElement('div');
      meta.className = 'fit-meta';
      const title = document.createElement('div');
      title.className = 'fit-text';
      title.textContent = inv.name;
      const sub = document.createElement('div');
      sub.className = 'fit-sub';
      sub.textContent = `Wants to chat${inv.country ? ' · ' + inv.country : ''}`;
      meta.appendChild(title);
      meta.appendChild(sub);
      left.appendChild(av);
      left.appendChild(meta);

      const acts = document.createElement('div');
      acts.className = 'fit-actions';
      const dec = document.createElement('button');
      dec.type = 'button';
      dec.className = 'btn-fit-decline';
      dec.textContent = 'Later';
      dec.addEventListener('click', () => {
        pendingInvites = pendingInvites.filter((x) => x.fromKey !== inv.fromKey);
        socket.emit('friend_direct_decline', { toKey: inv.fromKey });
        renderInviteStack();
      });
      const acc = document.createElement('button');
      acc.type = 'button';
      acc.className = 'btn-fit-accept';
      acc.textContent = 'Join';
      acc.addEventListener('click', () => {
        const others = pendingInvites.filter((x) => x.fromKey !== inv.fromKey);
        others.forEach((o) => socket.emit('friend_direct_decline', { toKey: o.fromKey }));
        pendingInvites = [];
        renderInviteStack();
        socket.emit('friend_direct_accept', { fromKey: inv.fromKey });
      });
      acts.appendChild(dec);
      acts.appendChild(acc);

      card.appendChild(left);
      card.appendChild(acts);
      el.friendInviteStack.appendChild(card);
    });
    el.friendInviteStack.classList.remove('hidden');
  }

  // Auto-prune stale unanswered invites older than 45 seconds
  setInterval(() => {
    if (!pendingInvites.length) return;
    const now = Date.now();
    const before = pendingInvites.length;
    pendingInvites = pendingInvites.filter((x) => now - x.ts < 45000);
    if (pendingInvites.length !== before) renderInviteStack();
  }, 5000);

  function saveFriends() { localStorage.setItem('tts_friends', JSON.stringify(friendsList)); }
  function resetFriendState(fc = false) {
    friendUnlocked = false; friendReqSent = false; isFriendChat = fc;
    if (el.addFriendWrap) el.addFriendWrap.classList.add('hidden');
    if (el.addFriendBtn) el.addFriendBtn.classList.remove('sent');
    if (el.friendTooltip) el.friendTooltip.classList.add('hidden');
  }
  function maybeUnlockFriends() {
    if (chatState !== 'connected' || isFriendChat || isAiChat || friendUnlocked) return;
    if (sessionLog.length >= 3) {
      friendUnlocked = true;
      if (el.addFriendWrap) el.addFriendWrap.classList.remove('hidden');
      if (el.friendTooltip) {
        el.friendTooltip.classList.remove('hidden');
        setTimeout(() => { if (el.friendTooltip) el.friendTooltip.classList.add('hidden'); }, 3500);
      }
    }
  }
  function renderFriendsSidebar() {
    if (el.friendsCountText) el.friendsCountText.textContent = String(friendsList.length);
    if (el.friendsEmptyState) el.friendsEmptyState.classList.toggle('hidden', friendsList.length > 0);
    if (!el.friendsListWrap) return;
    el.friendsListWrap.innerHTML = '';
    friendsList.forEach((f) => {
      const online = friendOnlineSet.has(f.key);
      const item = document.createElement('div');
      item.className = 'friend-item';
      const info = document.createElement('div');
      info.className = 'friend-item-info';
      const avWrap = document.createElement('span');
      avWrap.className = 'friend-avatar-wrap';
      const avSvg = document.createElement('span');
      avSvg.className = 'friend-avatar-svg svg-avatar';
      avSvg.innerHTML = avatarSvgMarkup(f.avatar || pickDefaultAvatar(f.key));
      const dot = document.createElement('span');
      dot.className = `friend-status-dot ${online ? 'online' : ''}`;
      avWrap.appendChild(avSvg);
      avWrap.appendChild(dot);
      const txt = document.createElement('div');
      txt.style.minWidth = '0';
      const nm = document.createElement('div');
      nm.className = 'friend-name';
      nm.title = 'Click to rename';
      nm.style.cursor = 'pointer';
      nm.textContent = f.name || 'Friend';
      nm.addEventListener('click', () => {
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.className = 'friend-rename-input';
        inp.maxLength = 24;
        inp.value = f.name || 'Friend';
        let saved = false;
        const commit = () => {
          if (saved) return;
          saved = true;
          const next = inp.value.trim().slice(0, 24);
          if (next && next !== f.name) {
            f.name = next;
            saveFriends();
            if (currentUser && authToken) syncAccountToCloud({ friends: friendsList });
          }
          renderFriendsSidebar();
        };
        inp.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter') { ev.preventDefault(); commit(); }
          else if (ev.key === 'Escape') { saved = true; renderFriendsSidebar(); }
        });
        inp.addEventListener('blur', commit);
        nm.replaceWith(inp);
        inp.focus();
        inp.select();
      });
      const meta = document.createElement('div');
      meta.className = 'friend-meta';
      meta.textContent = `${online ? 'Online' : 'Offline'}${f.country ? ' · ' + f.country : ''}`;
      txt.appendChild(nm); txt.appendChild(meta);
      info.appendChild(avWrap); info.appendChild(txt);

      const btns = document.createElement('div');
      btns.className = 'friend-item-btns';
      const cb = document.createElement('button');
      cb.type = 'button'; cb.className = 'btn-f-chat'; cb.textContent = 'Chat';
      cb.addEventListener('click', () => {
        socket.emit('friend_direct_invite', { targetKey: f.key });
        cb.textContent = '...';
        setTimeout(() => { cb.textContent = 'Chat'; }, 2500);
      });
      const db = document.createElement('button');
      db.type = 'button'; db.className = 'btn-f-del'; db.title = 'Remove friend'; db.textContent = '×';
      db.addEventListener('click', () => openUnfriendModal(f));
      btns.appendChild(cb); btns.appendChild(db);
      item.appendChild(info); item.appendChild(btns);
      el.friendsListWrap.appendChild(item);
    });
  }
  function openBackupModal() {
    if (el.chatMenuDropdown) el.chatMenuDropdown.classList.add('hidden');
    if (currentUser && authToken) {
      openSecurityModal();
      return;
    }
    if (el.myBackupCode) el.myBackupCode.textContent = myClientKey;
    if (el.friendsModal) el.friendsModal.classList.remove('hidden');
  }

  // Optional Account & Cloud Sync
  function setAuthError(msg = '') {
    if (!el.authErrorMsg) return;
    el.authErrorMsg.textContent = msg;
    el.authErrorMsg.classList.toggle('hidden', !msg);
  }

  function setResetError(msg = '') {
    if (!el.resetErrorMsg) return;
    el.resetErrorMsg.textContent = msg;
    el.resetErrorMsg.classList.toggle('hidden', !msg);
  }

  function setChangePasswordMsg(msg = '', isOk = false) {
    if (!el.changePasswordMsg) return;
    el.changePasswordMsg.textContent = msg;
    el.changePasswordMsg.className = `auth-feedback${msg ? (isOk ? ' ok' : ' err') : ' hidden'}`;
  }

  function showAuthPane(pane) {
    if (el.authMainPane) el.authMainPane.classList.toggle('hidden', pane !== 'main');
    if (el.authResetPane) el.authResetPane.classList.toggle('hidden', pane !== 'reset');
    if (el.authRecoveryPane) el.authRecoveryPane.classList.toggle('hidden', pane !== 'recovery');
    if (el.authModalTitle) {
      el.authModalTitle.textContent =
        pane === 'reset' ? 'Reset password' : pane === 'recovery' ? 'Save your Recovery Code' : 'Your free account';
    }
  }

  function setAuthMode(mode) {
    authMode = mode === 'register' ? 'register' : 'login';
    const isReg = authMode === 'register';
    showAuthPane('main');
    if (el.authTabLogin) {
      el.authTabLogin.classList.toggle('active', !isReg);
      el.authTabLogin.setAttribute('aria-selected', String(!isReg));
    }
    if (el.authTabRegister) {
      el.authTabRegister.classList.toggle('active', isReg);
      el.authTabRegister.setAttribute('aria-selected', String(isReg));
    }
    if (el.authDisplayNameGroup) el.authDisplayNameGroup.classList.toggle('hidden', !isReg);
    if (el.authAvatarGroup) el.authAvatarGroup.classList.toggle('hidden', !isReg);
    if (el.forgotPasswordBtn) el.forgotPasswordBtn.classList.toggle('hidden', isReg);
    if (el.authPasswordInput) el.authPasswordInput.setAttribute('autocomplete', isReg ? 'new-password' : 'current-password');
    if (el.authSubmitBtn) el.authSubmitBtn.textContent = isReg ? 'Create free account' : 'Log in';
    setAuthError('');
    setResetError('');
  }

  function openAuthModal(mode = 'login') {
    closeSidebar();
    setAuthMode(mode);
    if (el.authModal) el.authModal.classList.remove('hidden');
    if (el.authUsernameInput) el.authUsernameInput.focus();
  }

  function closeAuthModal() {
    if (el.authModal) el.authModal.classList.add('hidden');
    setAuthError('');
    setResetError('');
  }

  async function openSecurityModal() {
    if (!currentUser || !authToken || !el.securityModal) return;
    closeSidebar();
    if (el.chatMenuDropdown) el.chatMenuDropdown.classList.add('hidden');
    setChangePasswordMsg('');
    if (el.currentPasswordInput) el.currentPasswordInput.value = '';
    if (el.newPasswordInput) el.newPasswordInput.value = '';
    if (el.acctRecoveryCodeText) el.acctRecoveryCodeText.textContent = 'Loading...';
    el.securityModal.classList.remove('hidden');
    try {
      const res = await fetch('/api/auth/recovery-code', {
        headers: { Authorization: `Bearer ${authToken}` },
        cache: 'no-store'
      });
      if (res.status === 401) { closeSecurityModal(); return; }
      const data = await res.json();
      if (el.acctRecoveryCodeText) {
        el.acctRecoveryCodeText.textContent = (data && data.ok && data.recoveryCode) ? data.recoveryCode : 'Unavailable';
      }
    } catch {
      if (el.acctRecoveryCodeText) el.acctRecoveryCodeText.textContent = 'Failed to load';
    }
  }

  function closeSecurityModal() {
    if (el.securityModal) el.securityModal.classList.add('hidden');
    setChangePasswordMsg('');
  }

  function renderAccountUI() {
    const loggedIn = Boolean(currentUser && authToken);
    if (el.guestAccountCard) el.guestAccountCard.classList.toggle('hidden', loggedIn);
    if (el.userAccountCard) el.userAccountCard.classList.toggle('hidden', !loggedIn);
    if (el.topbarSignInBtn) el.topbarSignInBtn.classList.toggle('hidden', loggedIn);
    if (el.topbarUserChip) el.topbarUserChip.classList.toggle('hidden', !loggedIn);
    if (el.openBackupBtn) el.openBackupBtn.classList.toggle('hidden', loggedIn);
    if (el.menuFriendsLabel) el.menuFriendsLabel.textContent = loggedIn ? 'Recovery & password' : 'Backup code';

    if (loggedIn) {
      if (currentUser.avatar === 'boy' || currentUser.avatar === 'girl') {
        myAvatar = currentUser.avatar;
        localStorage.setItem('tts_avatar', myAvatar);
      }
      const display = currentUser.displayName || currentUser.username || 'Member';
      if (el.userDisplayNameText) el.userDisplayNameText.textContent = display;
      if (el.userHandleText) el.userHandleText.textContent = `@${currentUser.username}`;
      if (el.showBadgeToggle) el.showBadgeToggle.checked = currentUser.showBadgeInChat !== false;
      if (el.topbarUserName) el.topbarUserName.textContent = display;
    } else if (el.editNicknameRow) {
      el.editNicknameRow.classList.add('hidden');
    }
    syncAvatarUI();
  }

  async function syncAccountToCloud(patch = {}) {
    if (!authToken || !currentUser) return;
    try {
      const res = await fetch('/api/auth/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ friends: friendsList, ...patch })
      });
      if (res.status === 401) {
        authToken = '';
        currentUser = null;
        localStorage.removeItem('tts_auth_token');
        renderAccountUI();
        return;
      }
      const data = await res.json();
      if (data && data.ok && data.user) {
        currentUser = data.user;
        renderAccountUI();
      }
    } catch {}
  }

  function applyAuthenticatedUser(user, token = authToken) {
    authToken = token;
    localStorage.setItem('tts_auth_token', authToken);
    currentUser = user;
    if (user.avatar === 'boy' || user.avatar === 'girl') {
      myAvatar = user.avatar;
      localStorage.setItem('tts_avatar', myAvatar);
    }
    myClientKey = user.clientKey;
    localStorage.setItem('tts_backup_code', myClientKey);
    friendsList = Array.isArray(user.friends) ? user.friends : [];
    saveFriends();
    renderAccountUI();
    renderFriendsSidebar();
    if (socket.connected) {
      socket.emit('register_client', { clientKey: myClientKey, authToken, avatar: myAvatar });
      if (friendsList.length) socket.emit('check_friends_online', { keys: friendsList.map((f) => f.key) });
    }
  }

  async function restoreSessionOnBoot() {
    if (!authToken) { renderAccountUI(); return; }
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${authToken}` },
        cache: 'no-store'
      });
      if (!res.ok) {
        authToken = '';
        currentUser = null;
        localStorage.removeItem('tts_auth_token');
        renderAccountUI();
        return;
      }
      const data = await res.json();
      if (data && data.ok && data.user) applyAuthenticatedUser(data.user, authToken);
      else renderAccountUI();
    } catch {
      renderAccountUI();
    }
  }

  setInterval(() => {
    if (socket.connected && friendsList.length) {
      socket.emit('check_friends_online', { keys: friendsList.map((f) => f.key) });
    }
  }, 30000);

  // Live Poll (hides immediately when option clicked)
  let currentPoll = null;
  function hidePoll() { if (el.livePollCard) el.livePollCard.classList.add('hidden'); }
  function renderPoll(poll) {
    if (!el.livePollCard || !el.livePollQuestion || !el.livePollOptions) return;
    if (!poll || !poll.active || !Array.isArray(poll.options) || poll.options.length < 2) {
      currentPoll = null; hidePoll(); return;
    }
    if (localStorage.getItem('tts_dismissed_poll_id') === poll.id || localStorage.getItem('tts_voted_poll_id') === poll.id) {
      hidePoll(); return;
    }
    currentPoll = poll;
    el.livePollQuestion.textContent = poll.question;
    el.livePollOptions.innerHTML = '';
    poll.options.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'live-poll-opt-btn';
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        localStorage.setItem('tts_voted_poll_id', poll.id);
        socket.emit('vote_poll', { pollId: poll.id, optionId: opt.id });
        currentPoll = null;
        hidePoll();
      });
      el.livePollOptions.appendChild(btn);
    });
    el.livePollCard.classList.remove('hidden');
  }
  if (el.closePollCardBtn) {
    el.closePollCardBtn.addEventListener('click', () => {
      if (currentPoll) localStorage.setItem('tts_dismissed_poll_id', currentPoll.id);
      hidePoll();
    });
  }

  // Admin Warning Modal
  const hideAdminWarn = () => { if (el.adminWarningModal) el.adminWarningModal.classList.add('hidden'); };
  if (el.closeAdminWarnBtn) el.closeAdminWarnBtn.addEventListener('click', hideAdminWarn);
  if (el.ackAdminWarnBtn) el.ackAdminWarnBtn.addEventListener('click', hideAdminWarn);
  if (el.adminWarningModal) {
    el.adminWarningModal.addEventListener('click', (e) => { if (e.target === el.adminWarningModal) hideAdminWarn(); });
  }

  // Socket events
  socket.on('connect', () => {
    socket.emit('register_client', { clientKey: myClientKey, authToken: authToken || undefined, avatar: myAvatar });
    if (friendsList.length) socket.emit('check_friends_online', { keys: friendsList.map((f) => f.key) });
    if (chatState === 'reconnecting' && currentRoomId) socket.emit('resume_room', { roomId: currentRoomId });
    else if (chatState === 'searching') socket.emit('find_stranger', { region: selectedRegion, interests });
  });
  socket.on('disconnect', () => { if (chatState === 'connected' || chatState === 'reconnecting') enterReconnectingState(); });
  socket.on('stats', (d) => {
    if (d && typeof d.online === 'number' && d.online > 0) {
      const txt = d.online.toLocaleString();
      if (el.onlineCount) el.onlineCount.textContent = txt;
      if (el.chatOnlineCount) el.chatOnlineCount.textContent = txt;
      try { sessionStorage.setItem('tts_last_online', txt); } catch {}
    }
  });
  function appendRoomIntroCard(sharedInterests = []) {
    if (!el.messagesList) return;
    const card = document.createElement('div');
    card.className = 'room-intro-card';

    const av = document.createElement('div');
    av.className = 'ric-avatar svg-avatar';
    av.innerHTML = avatarSvgMarkup((partnerProfile && partnerProfile.avatar) || pickDefaultAvatar(currentRoomId || 'peer'));
    card.appendChild(av);

    const badge = document.createElement('div');
    badge.className = 'ric-badge';
    badge.innerHTML = `<svg class="btn-ico" aria-hidden="true"><use href="#ico-shield"></use></svg><span>${isFriendChat ? 'Direct Friend Room' : 'Ephemeral 1-on-1 Room'}</span>`;
    card.appendChild(badge);

    const title = document.createElement('div');
    title.className = 'ric-title';
    const pSpan = document.createElement('span');
    pSpan.textContent =
      partnerProfile && partnerProfile.displayName
        ? `Connected with ${partnerProfile.displayName}`
        : 'Connected with a stranger';
    title.appendChild(pSpan);
    if (partnerProfile && partnerProfile.displayName) {
      const vSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      vSvg.setAttribute('class', 'verified-badge-svg');
      vSvg.setAttribute('viewBox', '0 0 24 24');
      vSvg.innerHTML = '<use href="#ico-verified"></use>';
      title.appendChild(vSvg);
    }
    card.appendChild(title);

    const sub = document.createElement('div');
    sub.className = 'ric-sub';
    const parts = [];
    if (partnerCountry) parts.push(partnerCountry);
    parts.push('Zero chat logs — messages vanish on exit');
    sub.textContent = parts.join(' · ');
    card.appendChild(sub);

    if (Array.isArray(sharedInterests) && sharedInterests.length) {
      const shared = document.createElement('div');
      shared.className = 'ric-sub';
      shared.style.color = 'var(--cyan)';
      shared.style.fontWeight = '600';
      shared.textContent = `Shared topics: ${sharedInterests.map((s) => '#' + s).join(', ')}`;
      card.appendChild(shared);
    }

    const starters = document.createElement('div');
    starters.className = 'ric-starters';
    [
      { label: 'Hey! How is your day going?', send: true },
      { label: 'Where are you chatting from?', send: true },
      { label: 'Random icebreaker', send: false }
    ].forEach((item) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ric-starter-btn';
      b.textContent = item.label;
      b.addEventListener('click', () => {
        if (chatState !== 'connected' || !el.messageInput) return;
        if (item.send) {
          el.messageInput.value = item.label;
          if (el.chatForm) el.chatForm.requestSubmit();
        } else {
          el.messageInput.value = ICEBREAKERS[Math.floor(Math.random() * ICEBREAKERS.length)];
          resizeComposer();
          el.messageInput.focus();
        }
        starters.remove();
      });
      starters.appendChild(b);
    });
    card.appendChild(starters);

    el.messagesList.appendChild(card);
    scrollToBottom();
  }

  socket.on('searching', (d = {}) => {
    clearAiOfferTimer();
    if (d.aiAvailable && chatState === 'searching') {
      aiOfferTimer = setTimeout(() => {
        if (chatState === 'searching' && el.aiOfferBox) {
          el.aiOfferBox.classList.remove('hidden');
        }
      }, 10000);
    }
  });
  socket.on('ai_chat_started', (d = {}) => {
    clearReconnectSafetyTimer();
    clearAiOfferTimer();
    isAiChat = true;
    chatState = 'connected';
    currentRoomId = null;
    partnerCountry = '';
    partnerProfile = null;
    resetFriendState(false);
    resetSkipConfirm();
    sessionLog = [];
    showScreen('chat');
    if (el.messagesList) { el.messagesList.innerHTML = ''; el.messagesList.classList.remove('hidden'); }
    if (el.typingIndicator) el.typingIndicator.classList.add('hidden');
    if (el.searchingState) el.searchingState.classList.add('hidden');
    if (el.humanReadyBanner) el.humanReadyBanner.classList.toggle('hidden', !d.hasWaitingHuman);
    setChatInputEnabled(true);
    updateDynamicStatusText();
    appendSystemMessage('Chatting with AI Companion (Beta). Tap Next anytime to match with a real stranger.', 'accent');
    playTone(680, 0.09);
  });
  socket.on('human_available_now', () => {
    if (isAiChat && chatState === 'connected' && el.humanReadyBanner) {
      el.humanReadyBanner.classList.remove('hidden');
      playTone(760, 0.1);
    }
  });
  socket.on('matched', (data) => {
    clearReconnectSafetyTimer();
    clearAiOfferTimer();
    isAiChat = false;
    if (el.humanReadyBanner) el.humanReadyBanner.classList.add('hidden');
    chatState = 'connected';
    notifiedPrefChange = false;
    currentRoomId = data.roomId || null;
    partnerCountry = data.partnerCountry || '';
    partnerProfile = data.partnerProfile || null;
    resetFriendState(Boolean(data.isFriendChat));
    resetSkipConfirm();
    sessionLog = [];
    showScreen('chat');
    if (el.messagesList) { el.messagesList.innerHTML = ''; el.messagesList.classList.remove('hidden'); }
    if (el.typingIndicator) el.typingIndicator.classList.add('hidden');
    if (el.searchingState) el.searchingState.classList.add('hidden');
    setChatInputEnabled(true);
    updateDynamicStatusText();
    appendRoomIntroCard(data.sharedInterests);
    playTone(720, 0.1);
  });
  socket.on('receive_message', (d) => {
    if (chatState !== 'connected') return;
    if (el.typingIndicator) el.typingIndicator.classList.add('hidden');
    appendMessage('stranger', d.text, d.timestamp, d.id || null, d.replyTo || null);
    playTone(520, 0.08);
  });
  socket.on('message_reaction', (d = {}) => {
    if (chatState !== 'connected' || !d.msgId || !el.messagesList) return;
    const row = el.messagesList.querySelector(`[data-msg-id="${CSS.escape(d.msgId)}"]`);
    if (row) { row.dataset.partnerReact = d.emoji || ''; updateMessageReactionsDOM(row); }
  });
  socket.on('partner_typing', (t) => {
    if (chatState === 'connected' && el.typingIndicator) {
      if (t && el.typingText) {
        el.typingText.textContent = `${getPartnerLabel()} is typing...`;
      }
      el.typingIndicator.classList.toggle('hidden', !t);
      if (t) scrollToBottom();
    }
  });
  socket.on('partner_reconnecting', () => { if (chatState === 'connected') enterReconnectingState(); });
  socket.on('room_resumed', (d = {}) => {
    clearReconnectSafetyTimer();
    chatState = 'connected';
    if (d.roomId) currentRoomId = d.roomId;
    if (d.partnerCountry) partnerCountry = d.partnerCountry;
    if (d.partnerProfile !== undefined) partnerProfile = d.partnerProfile;
    showScreen('chat');
    setChatInputEnabled(true);
    updateDynamicStatusText();
    appendSystemMessage('✓ Reconnected', 'accent');
  });
  socket.on('partner_disconnected', () => { if (chatState === 'connected' || chatState === 'reconnecting') finishAsPartnerDisconnected(); });
  socket.on('system_warning', (d = {}) => {
    if (d.clientMsgId && el.messagesList) {
      const b = el.messagesList.querySelector(`[data-msg-id="${CSS.escape(d.clientMsgId)}"]`);
      if (b) b.remove();
    }
    appendSystemMessage(d.code === 'rate_limit' ? 'Sending too fast. Please slow down.' : 'Message blocked for restricted words.', 'warn');
  });
  socket.on('report_confirmed', () => {
    chatState = 'disconnected';
    if (el.typingIndicator) el.typingIndicator.classList.add('hidden');
    setChatInputEnabled(false);
    updateDynamicStatusText();
    appendSystemMessage('Report submitted. You have been disconnected.', 'warn');
    appendDisconnectedCTA();
  });
  socket.on('quiet_zone', (d = {}) => { startQuietZoneCountdown(d.remainingMs || 300000); chatState = 'lobby'; showScreen('lobby'); });
  socket.on('admin_announcement', (d = {}) => {
    if (d.message && (chatState === 'connected' || chatState === 'disconnected')) appendSystemMessage(`Notice: ${d.message}`, 'accent');
  });
  socket.on('admin_warning', (d = {}) => {
    const msg = String((d && d.message) || '').trim();
    if (!msg) return;
    if (el.adminWarnMessage && el.adminWarningModal) {
      el.adminWarnMessage.textContent = msg;
      el.adminWarningModal.classList.remove('hidden');
    }
    if (chatState === 'connected' || chatState === 'disconnected') appendSystemMessage(`Warning: ${msg}`, 'warn');
    playTone(360, 0.14);
  });
  socket.on('poll_update', (p) => renderPoll(p));
  socket.on('poll_voted', () => { currentPoll = null; hidePoll(); });
  socket.on('poll_closed', () => { currentPoll = null; hidePoll(); });
  socket.on('friend_request_sent', () => appendSystemMessage('Friend request sent!', 'accent'));
  socket.on('friend_request_received', () => {
    if (!el.messagesList) return;
    const card = document.createElement('div');
    card.className = 'friend-req-card';
    card.innerHTML = `<div class="friend-req-title">Stranger wants to add you as a friend!</div>`;
    const acts = document.createElement('div'); acts.className = 'friend-req-actions';
    const dec = document.createElement('button'); dec.type = 'button'; dec.className = 'btn-soft-pill'; dec.textContent = 'Decline';
    dec.addEventListener('click', () => { socket.emit('friend_request_decline'); card.remove(); });
    const acc = document.createElement('button'); acc.type = 'button'; acc.className = 'btn-primary-rect'; acc.textContent = 'Accept';
    acc.addEventListener('click', () => { socket.emit('friend_request_accept'); card.remove(); });
    acts.appendChild(dec); acts.appendChild(acc); card.appendChild(acts);
    el.messagesList.appendChild(card); scrollToBottom();
  });
  socket.on('friend_accepted', (d = {}) => {
    if (d.friendKey && !friendsList.some((f) => f.key === d.friendKey)) {
      const friendName =
        (partnerProfile && partnerProfile.displayName) || `Friend #${friendsList.length + 1}`;
      const friendAvatar = d.friendAvatar || (partnerProfile && partnerProfile.avatar) || pickDefaultAvatar(d.friendKey);
      friendsList.unshift({ key: d.friendKey, name: friendName, country: d.friendCountry || '', avatar: friendAvatar, addedAt: Date.now() });
      saveFriends();
      renderFriendsSidebar();
      if (currentUser && authToken) syncAccountToCloud({ friends: friendsList });
    }
    if (el.addFriendWrap) el.addFriendWrap.classList.add('hidden');
    appendSystemMessage('Saved to your Friends sidebar!', 'accent');
  });
  socket.on('friend_declined', () => {
    friendReqSent = false;
    if (el.addFriendBtn) el.addFriendBtn.classList.remove('sent');
    appendSystemMessage('Stranger declined the friend request.', 'warn');
  });
  socket.on('friends_online_status', (d = {}) => {
    friendOnlineSet = new Set(Array.isArray(d.online) ? d.online : []);
    renderFriendsSidebar();
  });
  socket.on('friend_invite_offline', () => showToast('This friend is offline right now.'));
  socket.on('friend_invite_sent', () => showToast('Chat invite sent! Waiting for reply...'));
  socket.on('friend_direct_declined', (d = {}) => {
    const match = friendsList.find((f) => f.key === d.byKey);
    const who = (match && match.name) || d.byName || 'Your friend';
    showToast(`${who} is busy right now.`);
  });
  socket.on('friend_direct_invite_received', (d = {}) => {
    if (!d.fromKey) return;
    const match = friendsList.find((f) => f.key === d.fromKey);
    const name = (match && match.name) || d.fromName || 'Your friend';
    const country = d.fromCountry || (match && match.country) || '';
    const avatar = d.fromAvatar || (match && match.avatar) || pickDefaultAvatar(d.fromKey);
    pendingInvites = pendingInvites.filter((x) => x.fromKey !== d.fromKey);
    pendingInvites.unshift({ fromKey: d.fromKey, name, country, avatar, ts: Date.now() });
    if (pendingInvites.length > 5) pendingInvites.length = 5;
    renderInviteStack();
    playTone(680, 0.09);
  });

  // UI Bindings
  if (el.sidebarToggle) el.sidebarToggle.addEventListener('click', toggleSidebar);
  if (el.sidebarBackdrop) el.sidebarBackdrop.addEventListener('click', closeSidebar);
  if (el.startChatBtn) el.startChatBtn.addEventListener('click', requestStart);
  if (el.newChatBtn) el.newChatBtn.addEventListener('click', requestStart);
  if (el.themeToggle) el.themeToggle.addEventListener('click', () => applyTheme(themeMode === 'dark' ? 'light' : 'dark'));
  if (el.topbarThemeToggle) el.topbarThemeToggle.addEventListener('click', () => applyTheme(themeMode === 'dark' ? 'light' : 'dark'));
  if (el.soundToggle) el.soundToggle.addEventListener('click', () => { soundEnabled = !soundEnabled; applySoundUI(); });

  el.regionBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedRegion = btn.getAttribute('data-region') || 'worldwide';
      syncRegionButtons();
      updateDynamicStatusText();
      notifyNextChatPref();
    });
  });

  function bindInterestInput(inp) {
    if (!inp) return;
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        addInterest(inp.value);
        inp.value = '';
      } else if (e.key === 'Backspace' && !inp.value && interests.length) {
        interests.pop();
        renderTags();
      }
    });
  }
  bindInterestInput(el.interestInput);
  bindInterestInput(el.mobileInterestInput);
  el.quickChips.forEach((c) => c.addEventListener('click', () => addInterest(c.getAttribute('data-tag'), true)));
  if (el.heroTopicsBtn && el.heroTopicsTray) {
    el.heroTopicsBtn.addEventListener('click', () => {
      const open = el.heroTopicsTray.classList.toggle('hidden') === false;
      el.heroTopicsBtn.setAttribute('aria-expanded', String(open));
      if (open && el.mobileInterestInput) el.mobileInterestInput.focus();
    });
  }

  if (el.openBackupBtn) el.openBackupBtn.addEventListener('click', openBackupModal);
  if (el.menuFriends) el.menuFriends.addEventListener('click', openBackupModal);
  el.avatarPickBtns.forEach((btn) => {
    btn.addEventListener('click', () => setMyAvatar(btn.getAttribute('data-avatar-pick')));
  });

  // Auth UI Bindings
  if (el.openAuthModalBtn) el.openAuthModalBtn.addEventListener('click', () => openAuthModal('login'));
  if (el.topbarSignInBtn) el.topbarSignInBtn.addEventListener('click', () => openAuthModal('login'));
  if (el.topbarUserChip) {
    el.topbarUserChip.addEventListener('click', () => {
      if (window.innerWidth <= 860 && el.sidebar && el.sidebarBackdrop) {
        el.sidebar.classList.add('open');
        el.sidebarBackdrop.classList.remove('hidden');
      } else if (el.userAccountCard) {
        el.userAccountCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  }
  if (el.closeAuthModalBtn) el.closeAuthModalBtn.addEventListener('click', closeAuthModal);
  if (el.authModal) el.authModal.addEventListener('click', (e) => { if (e.target === el.authModal) closeAuthModal(); });
  if (el.authTabLogin) el.authTabLogin.addEventListener('click', () => setAuthMode('login'));
  if (el.authTabRegister) el.authTabRegister.addEventListener('click', () => setAuthMode('register'));
  if (el.authForm) {
    el.authForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      setAuthError('');
      const username = el.authUsernameInput ? el.authUsernameInput.value.trim() : '';
      const password = el.authPasswordInput ? el.authPasswordInput.value : '';
      const displayName = el.authDisplayNameInput ? el.authDisplayNameInput.value.trim() : '';
      if (el.authSubmitBtn) el.authSubmitBtn.disabled = true;
      try {
        const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
        const body =
          authMode === 'register'
            ? { username, password, displayName, avatar: myAvatar, clientKey: myClientKey, friends: friendsList }
            : { username, password, guestFriends: friendsList };
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          setAuthError((data && data.error) || 'Could not authenticate. Please try again.');
          return;
        }
        applyAuthenticatedUser(data.user, data.token);
        if (el.authPasswordInput) el.authPasswordInput.value = '';
        if (authMode === 'register' && data.recoveryCode && el.signupRecoveryCodeText && el.authRecoveryPane) {
          el.signupRecoveryCodeText.textContent = data.recoveryCode;
          showAuthPane('recovery');
        } else {
          closeAuthModal();
        }
      } catch {
        setAuthError('Network error. Please try again.');
      } finally {
        if (el.authSubmitBtn) el.authSubmitBtn.disabled = false;
      }
    });
  }
  if (el.forgotPasswordBtn) {
    el.forgotPasswordBtn.addEventListener('click', () => {
      setResetError('');
      showAuthPane('reset');
      if (el.resetUsernameInput && el.authUsernameInput && el.authUsernameInput.value.trim()) {
        el.resetUsernameInput.value = el.authUsernameInput.value.trim();
        if (el.resetRecoveryInput) el.resetRecoveryInput.focus();
      } else if (el.resetUsernameInput) {
        el.resetUsernameInput.focus();
      }
    });
  }
  if (el.backToLoginBtn) el.backToLoginBtn.addEventListener('click', () => setAuthMode('login'));
  if (el.authResetForm) {
    el.authResetForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      setResetError('');
      const username = el.resetUsernameInput ? el.resetUsernameInput.value.trim() : '';
      const recoveryCode = el.resetRecoveryInput ? el.resetRecoveryInput.value.trim().toUpperCase() : '';
      const newPassword = el.resetNewPasswordInput ? el.resetNewPasswordInput.value : '';
      if (el.resetSubmitBtn) el.resetSubmitBtn.disabled = true;
      try {
        const res = await fetch('/api/auth/reset-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, recoveryCode, newPassword })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          setResetError((data && data.error) || 'Could not reset password.');
          return;
        }
        applyAuthenticatedUser(data.user, data.token);
        if (el.resetRecoveryInput) el.resetRecoveryInput.value = '';
        if (el.resetNewPasswordInput) el.resetNewPasswordInput.value = '';
        closeAuthModal();
      } catch {
        setResetError('Network error. Please try again.');
      } finally {
        if (el.resetSubmitBtn) el.resetSubmitBtn.disabled = false;
      }
    });
  }
  if (el.copySignupRecoveryBtn && el.signupRecoveryCodeText) {
    el.copySignupRecoveryBtn.addEventListener('click', () => {
      navigator.clipboard?.writeText(el.signupRecoveryCodeText.textContent || '').catch(() => {});
      el.copySignupRecoveryBtn.textContent = 'Copied ✓';
      setTimeout(() => { el.copySignupRecoveryBtn.textContent = 'Copy recovery code'; }, 1600);
    });
  }
  if (el.finishSignupRecoveryBtn) el.finishSignupRecoveryBtn.addEventListener('click', closeAuthModal);

  // Account Security Modal (Recovery Code & Change Password)
  if (el.openSecurityBtn) el.openSecurityBtn.addEventListener('click', openSecurityModal);
  if (el.closeSecurityModalBtn) el.closeSecurityModalBtn.addEventListener('click', closeSecurityModal);
  if (el.securityModal) el.securityModal.addEventListener('click', (e) => { if (e.target === el.securityModal) closeSecurityModal(); });
  if (el.copyAcctRecoveryBtn && el.acctRecoveryCodeText) {
    el.copyAcctRecoveryBtn.addEventListener('click', () => {
      const code = (el.acctRecoveryCodeText.textContent || '').trim();
      if (!code.startsWith('RCV-')) return;
      navigator.clipboard?.writeText(code).catch(() => {});
      el.copyAcctRecoveryBtn.textContent = 'Copied ✓';
      setTimeout(() => { el.copyAcctRecoveryBtn.textContent = 'Copy code'; }, 1600);
    });
  }
  if (el.regenAcctRecoveryBtn && el.acctRecoveryCodeText) {
    el.regenAcctRecoveryBtn.addEventListener('click', async () => {
      if (!authToken) return;
      el.regenAcctRecoveryBtn.disabled = true;
      try {
        const res = await fetch('/api/auth/regenerate-recovery-code', {
          method: 'POST',
          headers: { Authorization: `Bearer ${authToken}` }
        });
        const data = await res.json();
        if (res.ok && data.ok && data.recoveryCode) {
          el.acctRecoveryCodeText.textContent = data.recoveryCode;
          el.regenAcctRecoveryBtn.textContent = 'Updated ✓';
          setTimeout(() => { el.regenAcctRecoveryBtn.textContent = 'Generate new code'; }, 1800);
        }
      } catch {}
      finally { el.regenAcctRecoveryBtn.disabled = false; }
    });
  }
  if (el.changePasswordForm) {
    el.changePasswordForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!authToken) return;
      setChangePasswordMsg('');
      const currentPassword = el.currentPasswordInput ? el.currentPasswordInput.value : '';
      const newPassword = el.newPasswordInput ? el.newPasswordInput.value : '';
      if (el.changePasswordSubmitBtn) el.changePasswordSubmitBtn.disabled = true;
      try {
        const res = await fetch('/api/auth/change-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
          body: JSON.stringify({ currentPassword, newPassword })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          setChangePasswordMsg((data && data.error) || 'Could not update password.', false);
          return;
        }
        if (el.currentPasswordInput) el.currentPasswordInput.value = '';
        if (el.newPasswordInput) el.newPasswordInput.value = '';
        setChangePasswordMsg('✓ Password updated!', true);
      } catch {
        setChangePasswordMsg('Network error. Please try again.', false);
      } finally {
        if (el.changePasswordSubmitBtn) el.changePasswordSubmitBtn.disabled = false;
      }
    });
  }
  if (el.editProfileBtn && el.editNicknameRow && el.editNicknameInput) {
    el.editProfileBtn.addEventListener('click', () => {
      const opening = el.editNicknameRow.classList.toggle('hidden') === false;
      if (opening && currentUser) {
        el.editNicknameInput.value = currentUser.displayName || currentUser.username || '';
        el.editNicknameInput.focus();
      }
    });
  }
  if (el.saveNicknameBtn && el.editNicknameInput && el.editNicknameRow) {
    el.saveNicknameBtn.addEventListener('click', async () => {
      const next = el.editNicknameInput.value.trim().slice(0, 24);
      if (!next) return;
      await syncAccountToCloud({ displayName: next });
      el.editNicknameRow.classList.add('hidden');
      showToast('Nickname updated!');
    });
    el.editNicknameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); el.saveNicknameBtn.click(); }
      else if (e.key === 'Escape') { e.stopPropagation(); el.editNicknameRow.classList.add('hidden'); }
    });
  }
  if (el.showBadgeToggle) {
    el.showBadgeToggle.addEventListener('change', () => {
      if (currentUser && authToken) syncAccountToCloud({ showBadgeInChat: Boolean(el.showBadgeToggle.checked) });
    });
  }
  if (el.logoutBtn) {
    el.logoutBtn.addEventListener('click', () => {
      const tok = authToken;
      if (tok) {
        fetch('/api/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${tok}` } }).catch(() => {});
      }
      authToken = '';
      currentUser = null;
      localStorage.removeItem('tts_auth_token');
      closeSecurityModal();
      myClientKey = genCode();
      localStorage.setItem('tts_backup_code', myClientKey);
      friendsList = [];
      saveFriends();
      renderAccountUI();
      renderFriendsSidebar();
      if (socket.connected) socket.emit('register_client', { clientKey: myClientKey, avatar: myAvatar });
    });
  }
  if (el.closeFriendsBtn) el.closeFriendsBtn.addEventListener('click', () => { if (el.friendsModal) el.friendsModal.classList.add('hidden'); });
  if (el.friendsModal) {
    el.friendsModal.addEventListener('click', (e) => { if (e.target === el.friendsModal) el.friendsModal.classList.add('hidden'); });
  }
  if (el.copyBackupCodeBtn) {
    el.copyBackupCodeBtn.addEventListener('click', () => {
      navigator.clipboard?.writeText(myClientKey).catch(() => {});
      el.copyBackupCodeBtn.textContent = 'Copied ✓';
      setTimeout(() => { el.copyBackupCodeBtn.textContent = 'Copy code'; }, 1600);
    });
  }
  if (el.useBackupCodeBtn && el.restoreCodeInput) {
    const applyRestoreCode = () => {
      const code = el.restoreCodeInput.value.trim().toUpperCase();
      if (code.length < 8) {
        showToast('Enter a valid backup code.');
        return;
      }
      myClientKey = code;
      localStorage.setItem('tts_backup_code', myClientKey);
      el.restoreCodeInput.value = '';
      if (el.myBackupCode) el.myBackupCode.textContent = myClientKey;
      socket.emit('register_client', { clientKey: myClientKey, avatar: myAvatar });
      showToast('Backup identity restored!');
    };
    el.useBackupCodeBtn.addEventListener('click', applyRestoreCode);
    el.restoreCodeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); applyRestoreCode(); }
    });
  }

  if (el.addFriendBtn) {
    el.addFriendBtn.addEventListener('click', () => {
      if (chatState === 'connected' && !friendReqSent) {
        friendReqSent = true;
        el.addFriendBtn.classList.add('sent');
        socket.emit('friend_request');
      }
    });
  }
  if (el.closeUnfriendBtn) el.closeUnfriendBtn.addEventListener('click', closeUnfriendModal);
  if (el.cancelUnfriendBtn) el.cancelUnfriendBtn.addEventListener('click', closeUnfriendModal);
  if (el.unfriendModal) {
    el.unfriendModal.addEventListener('click', (e) => { if (e.target === el.unfriendModal) closeUnfriendModal(); });
  }
  if (el.confirmUnfriendBtn) {
    el.confirmUnfriendBtn.addEventListener('click', () => {
      if (!pendingUnfriend) return;
      const removedName = pendingUnfriend.name;
      friendsList = friendsList.filter((x) => x.key !== pendingUnfriend.key);
      saveFriends();
      renderFriendsSidebar();
      if (currentUser && authToken) syncAccountToCloud({ friends: friendsList });
      closeUnfriendModal();
      showToast(`Removed ${removedName} from friends.`);
    });
  }

  if (el.chatMenuBtn && el.chatMenuDropdown) {
    el.chatMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      syncChatMenuState();
      const hidden = el.chatMenuDropdown.classList.toggle('hidden');
      el.chatMenuBtn.setAttribute('aria-expanded', String(!hidden));
    });
    document.addEventListener('click', (e) => {
      if (!el.chatMenuDropdown.contains(e.target) && !el.chatMenuBtn.contains(e.target)) {
        el.chatMenuDropdown.classList.add('hidden');
        el.chatMenuBtn.setAttribute('aria-expanded', 'false');
      }
    });
  }
  if (el.menuBackHome) el.menuBackHome.addEventListener('click', returnToLanding);
  if (el.menuEndChat) {
    el.menuEndChat.addEventListener('click', () => {
      if (el.chatMenuDropdown) el.chatMenuDropdown.classList.add('hidden');
      if (chatState === 'searching') {
        socket.emit('cancel_search');
        chatState = 'lobby';
        showScreen('lobby');
      } else if (chatState === 'connected' || chatState === 'reconnecting') {
        socket.emit('leave_chat');
        finishAsPartnerDisconnected();
      } else {
        returnToLanding();
      }
    });
  }
  if (el.menuBlock) {
    el.menuBlock.addEventListener('click', () => {
      if (el.chatMenuDropdown) el.chatMenuDropdown.classList.add('hidden');
      if (chatState === 'connected') beginMatchmaking();
    });
  }
  if (el.menuReport) {
    el.menuReport.addEventListener('click', () => {
      if (el.chatMenuDropdown) el.chatMenuDropdown.classList.add('hidden');
      if (chatState === 'connected' && el.reportModal) el.reportModal.classList.remove('hidden');
    });
  }
  if (el.menuSaveChat) {
    el.menuSaveChat.addEventListener('click', () => {
      if (el.chatMenuDropdown) el.chatMenuDropdown.classList.add('hidden');
      if (!sessionLog.length) {
        showToast('No chat messages to save yet.');
        return;
      }
      const blob = new Blob([sessionLog.join('\n')], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = `talktostrangers-chat-${Date.now()}.txt`; a.click();
      URL.revokeObjectURL(url);
      showToast('Chat saved (.txt)');
    });
  }

  if (el.closeReportBtn) el.closeReportBtn.addEventListener('click', () => { if (el.reportModal) el.reportModal.classList.add('hidden'); });
  if (el.cancelReportBtn) el.cancelReportBtn.addEventListener('click', () => { if (el.reportModal) el.reportModal.classList.add('hidden'); });
  if (el.submitReportBtn) {
    el.submitReportBtn.addEventListener('click', () => {
      const sel = document.querySelector('input[name="reportReason"]:checked');
      socket.emit('report_stranger', { reason: sel ? sel.value : 'other' });
      if (el.reportModal) el.reportModal.classList.add('hidden');
    });
  }

  if (el.cancelSearchBtn) {
    el.cancelSearchBtn.addEventListener('click', () => {
      clearAiOfferTimer();
      socket.emit('cancel_search');
      chatState = 'lobby';
      showScreen('lobby');
    });
  }
  if (el.startAiChatBtn) {
    el.startAiChatBtn.addEventListener('click', () => {
      clearAiOfferTimer();
      socket.emit('start_ai_chat');
    });
  }
  if (el.switchToHumanBtn) {
    el.switchToHumanBtn.addEventListener('click', () => {
      beginMatchmaking();
    });
  }
  if (el.nextBtn) el.nextBtn.addEventListener('click', handleNextClick);

  let msgSeq = 0;
  function resizeComposer() {
    if (!el.messageInput) return;
    el.messageInput.style.height = 'auto';
    el.messageInput.style.height = Math.min(el.messageInput.scrollHeight, 110) + 'px';
    el.messageInput.classList.toggle('has-scroll', el.messageInput.scrollHeight > 110);
  }
  if (el.chatForm) {
    el.chatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (chatState !== 'connected' || !el.messageInput) return;
      const text = el.messageInput.value.trim();
      if (!text) return;
      const clientMsgId = `m_${Date.now()}_${++msgSeq}`;
      const replyPayload = activeReply ? { ...activeReply } : null;
      appendMessage('me', text, Date.now(), clientMsgId, replyPayload);
      socket.emit('send_message', { text, clientMsgId, replyTo: replyPayload });
      clearReplyState();
      el.messageInput.value = '';
      resizeComposer();
      if (isCurrentlyTyping) { isCurrentlyTyping = false; socket.emit('typing', false); }
    });
  }
  if (el.messageInput) {
    el.messageInput.addEventListener('input', () => {
      resizeComposer();
      if (chatState !== 'connected') return;
      if (!isCurrentlyTyping) { isCurrentlyTyping = true; socket.emit('typing', true); }
      clearTimeout(typingTimeout);
      typingTimeout = setTimeout(() => { isCurrentlyTyping = false; socket.emit('typing', false); }, 1400);
    });
    el.messageInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (el.chatForm) el.chatForm.requestSubmit();
      }
    });
  }
  if (el.icebreakerBtn && el.messageInput) {
    el.icebreakerBtn.addEventListener('click', () => {
      if (chatState !== 'connected') return;
      el.messageInput.value = ICEBREAKERS[Math.floor(Math.random() * ICEBREAKERS.length)];
      resizeComposer();
      el.messageInput.focus();
    });
  }

  document.addEventListener('keydown', (e) => {
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (e.key === 'Escape') {
      if (el.sidebar && el.sidebar.classList.contains('open')) return closeSidebar();
      if (activeReply) return clearReplyState();
      if (el.reportModal && !el.reportModal.classList.contains('hidden')) return el.reportModal.classList.add('hidden');
      if (el.friendsModal && !el.friendsModal.classList.contains('hidden')) return el.friendsModal.classList.add('hidden');
      if (el.unfriendModal && !el.unfriendModal.classList.contains('hidden')) return closeUnfriendModal();
      if (el.authModal && !el.authModal.classList.contains('hidden')) return closeAuthModal();
      if (el.securityModal && !el.securityModal.classList.contains('hidden')) return closeSecurityModal();
      if (el.adminWarningModal && !el.adminWarningModal.classList.contains('hidden')) return hideAdminWarn();
      if (chatState === 'connected' || chatState === 'disconnected') handleNextClick();
    } else if (e.key === 'Enter' && chatState === 'lobby' && !isAnyModalOpen() && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'BUTTON' && tag !== 'A') {
      requestStart();
    }
  });

  if (el.livePairTicker) {
    const pairs = ['New York ↔ London', 'Toronto ↔ Tokyo', 'Berlin ↔ Mumbai', 'Sydney ↔ Chicago', 'Dublin ↔ Los Angeles'];
    let idx = 0;
    setInterval(() => { idx = (idx + 1) % pairs.length; el.livePairTicker.textContent = pairs[idx]; }, 3600);
  }

  function syncChatViewport() {
    if (window.innerWidth > 860) closeSidebar();
    const vv = window.visualViewport;
    document.documentElement.style.setProperty('--chat-vh', (vv ? Math.round(vv.height) : window.innerHeight) + 'px');
    document.documentElement.style.setProperty('--chat-top', (vv ? Math.max(0, Math.round(vv.offsetTop)) : 0) + 'px');
    if (el.chatBody && el.chatView && !el.chatView.classList.contains('hidden')) {
      el.chatBody.scrollTop = el.chatBody.scrollHeight;
    }
  }
  syncChatViewport();
  window.addEventListener('resize', syncChatViewport);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncChatViewport);
    window.visualViewport.addEventListener('scroll', syncChatViewport);
  }
  window.addEventListener('beforeunload', () => {
    if ((chatState === 'connected' || chatState === 'reconnecting' || chatState === 'searching') && socket.connected) {
      socket.emit('leave_chat');
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !socket.connected) socket.connect();
  });

  applyTheme(themeMode);
  applySoundUI();
  syncRegionButtons();
  renderFriendsSidebar();
  renderAccountUI();
  restoreSessionOnBoot();
  updateDynamicStatusText();
})();
