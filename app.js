/**
 * YILMAZ VA — MAIN JAVASCRIPT CONTROLLER
 * Handles scroll-scrubbed hero sequence, FAQ accordions, modal interactions, and form submissions.
 */

document.addEventListener('DOMContentLoaded', () => {
  // Elements
  const heroTrack = document.getElementById('heroTrack');
  const heroProgressBar = document.getElementById('heroProgressBar');
  const beats = [
    document.getElementById('beat1'),
    document.getElementById('beat2'),
    document.getElementById('beat3'),
    document.getElementById('beat4')
  ];
  const platformX = document.getElementById('platformX');
  const heroVideo = document.getElementById('heroFounderVideo');
  const siteHeader = document.getElementById('siteHeader');
  const sideNav = document.getElementById('sideNav');
  const mobileToggle = document.getElementById('mobileToggle');
  const navMenu = document.getElementById('navMenu');
  const subNavLinks = Array.from(document.querySelectorAll('.side-nav-sub-link'));
  // Only the Giriş sub-items drive the hero beats; the rest are plain anchors.
  const beatNavLinks = subNavLinks.filter(l => l.dataset.beat !== undefined);

  // ---------------------------------------------------------------------------
  // HERO TIMING MAP
  // All values are SECONDS INTO hero.mp4, measured from the footage itself
  // (brightness + frame-difference analysis), not guessed fractions. Adjust
  // these numbers alone to re-time the sequence — everything else derives
  // from them.
  //
  //   0.00 - 6.40s   box-solving gestures (motion peaks ~0.3 / 1.4 / 2.6 / 3.5 / 5.0s)
  //   6.40 - 8.25s   light growing out of the box
  //   8.38s          whiteout peak -> hard cut into Segment B
  //   8.50 - 13.00s  fog, cuff adjustment
  //  13.00 - 13.85s  fog clears, background turns cream
  //  13.85 - 15.00s  held final frame — he stands still, revealed
  // ---------------------------------------------------------------------------
  const NOMINAL_DURATION = 15.0;

  // Where each of the four phrases begins. Beat 4 (the resolution) is timed
  // to land exactly on the cut into Segment B, so the payoff line appears as
  // the new scene opens.
  // Beat 3 was moved 4.30 -> 5.80 because beat 2 was only holding for ~1.9s
  // of footage (roughly two wheel notches) and read as a flash.
  const BEAT_TIMES = [0.00, 2.40, 5.80, 8.40];

  // Badges appear once he's actually revealed, not during the fog.
  const BADGE_REVEAL_TIME = 13.30;

  // Clicking a beat scrolls to its start — but smooth-scroll lands on a
  // rounded pixel, which can sit a hair BEFORE the boundary and therefore
  // register as the previous beat. Aiming a fraction of a second inside the
  // beat removes that off-by-one entirely.
  const BEAT_CLICK_EPSILON = 0.30;

  // ---------------------------------------------------------------------------
  // IN-PAGE SCROLL TARGETING
  // A single universal rule doesn't work here: a SECTION already carries its own
  // top padding, so any extra offset just drags the previous section into view.
  // An inner BLOCK has no such padding and needs some breathing room above it.
  // So targets get explicit offsets (px from the viewport top); anything not
  // listed falls back to the balanced rule below.
  // ---------------------------------------------------------------------------
  const SCROLL_OFFSETS = {
    // Section heads — flush, so nothing above them bleeds in.
    booking: 0,
    about: 0,
    services: 0,
    process: 0,
    faq: 0,
    // Inner blocks — a little context above reads better than a hard flush.
    aboutIntro: 40,
    // 0, not a positive offset: .expertise-bridge already carries 4rem of
    // margin-top inside this block, so the breathing room is built in. Adding
    // more on top of it pushed the divider ~170px down the screen.
    expertise: 0,
    packages: 60
  };

  // Used only for targets with no explicit offset: centre it if it comfortably
  // fits on screen, otherwise leave a margin above rather than flushing it.
  function scrollToElementBalanced(el) {
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const elTop = rect.top + window.scrollY;
    const elHeight = rect.height;
    const vh = window.innerHeight;

    let target;
    if (elHeight < vh * 0.85) {
      target = elTop - (vh - elHeight) / 2;
    } else {
      target = elTop - vh * 0.12;
    }

    const maxScroll = document.documentElement.scrollHeight - vh;
    target = Math.max(0, Math.min(Math.round(target), maxScroll));
    window.scrollTo({ top: target, behavior: 'smooth' });
  }

  function scrollToTarget(id, el) {
    if (!el) return;
    if (Object.prototype.hasOwnProperty.call(SCROLL_OFFSETS, id)) {
      const elTop = el.getBoundingClientRect().top + window.scrollY;
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const target = Math.max(0, Math.min(Math.round(elTop - SCROLL_OFFSETS[id]), maxScroll));
      window.scrollTo({ top: target, behavior: 'smooth' });
    } else {
      scrollToElementBalanced(el);
    }
  }


  // Point at which the footage is bright enough that the nav must switch
  // from light text to dark text.
  const NAV_FLIP_TIME = 13.00;

  // Check reduced motion preference
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Video is only safe to scrub once its metadata (duration) has loaded.
  // Until then we just leave it showing the poster frame.
  let heroVideoReady = false;
  if (heroVideo && !prefersReducedMotion) {
    heroVideo.addEventListener('loadedmetadata', () => {
      heroVideoReady = true;
      heroVideo.pause();
    });
    // In case metadata is already cached/loaded before this listener attaches
    if (heroVideo.readyState >= 1) {
      heroVideoReady = true;
    }
  }

  // -------------------------------------------------------------------------
  // 1. SCROLL-DRIVEN HERO SEQUENCE
  // -------------------------------------------------------------------------
  let isTicking = false;

  function updateHeroScroll() {
    if (prefersReducedMotion || !heroTrack) return;

    const trackRect = heroTrack.getBoundingClientRect();
    const trackHeight = heroTrack.offsetHeight - window.innerHeight;

    if (trackHeight <= 0) return;

    // Calculate raw progress across the WHOLE scroll track (0 -> 1)
    const scrolled = -trackRect.top;
    let progress = scrolled / trackHeight;
    progress = Math.max(0, Math.min(1, progress));

    // The video/beats/badges finish their arc at ~73% of the raw track,
    // leaving the remaining ~27% as a deliberate HOLD — he stands there,
    // fully revealed, for a real stretch of scroll before anything releases.
    const VIDEO_END = 0.733;
    const videoProgress = Math.min(progress / VIDEO_END, 1);
    const duration = (heroVideo && heroVideo.duration) ? heroVideo.duration : NOMINAL_DURATION;

    // Update progress bar
    if (heroProgressBar) {
      heroProgressBar.style.setProperty('--hero-progress', `${Math.round(videoProgress * 100)}%`);
      heroProgressBar.style.width = '180px';
    }
    document.documentElement.style.setProperty('--hero-progress', `${Math.round(videoProgress * 100)}%`);

    // Which beat are we on? Derived from BEAT_TIMES (real seconds in the
    // footage) rather than arbitrary fractions, so each phrase lands on its
    // matching gesture.
    const currentSeconds = videoProgress * duration;
    let currentBeatIndex = 0;
    for (let i = 0; i < BEAT_TIMES.length; i++) {
      if (currentSeconds >= BEAT_TIMES[i]) currentBeatIndex = i;
    }

    beats.forEach((beat, idx) => {
      if (beat) {
        if (idx === currentBeatIndex) {
          beat.classList.add('active');
        } else {
          beat.classList.remove('active');
        }
      }
    });

    // Mirror the active beat onto the nav's sub-items, but only while the
    // hero is actually on screen.
    const inHero = progress > 0 && progress < 1;
    beatNavLinks.forEach(link => {
      const isActive = inHero && parseInt(link.dataset.beat, 10) === currentBeatIndex;
      link.classList.toggle('active', isActive);
    });

    // Scrub the hero video against videoProgress (not raw progress) — it
    // reaches and holds on its final frame once the hold zone begins.
    if (heroVideo && heroVideoReady && heroVideo.duration) {
      const targetTime = videoProgress * heroVideo.duration;
      // Avoid redundant seeks (some browsers redecode on every set, even
      // to the same timestamp) — only update if the change is meaningful.
      if (Math.abs(heroVideo.currentTime - targetTime) > 0.03) {
        heroVideo.currentTime = targetTime;
      }
    }

    // X-Formation Platform Badges pop in once the reveal beat is reached.
    if (currentSeconds >= BADGE_REVEAL_TIME) {
      if (platformX) platformX.classList.add('revealed');
    } else {
      if (platformX) platformX.classList.remove('revealed');
    }

    // The nav sits over the video, which starts near-black and ends cream.
    // Flip its text colour at the point the footage actually brightens.
    // (Once past the hero, updateNavTheme() takes over — see below.)
    if (sideNav && progress < 1) {
      sideNav.classList.toggle('on-light', currentSeconds >= NAV_FLIP_TIME);
    }

    // Header stays fully transparent for the ENTIRE hero section — solidify
    // only once the whole track (including the hold) has been scrolled past.
    if (progress >= 1) {
      siteHeader.classList.add('scrolled');
    } else {
      siteHeader.classList.remove('scrolled');
    }

    isTicking = false;
  }

  function onScroll() {
    if (!isTicking) {
      window.requestAnimationFrame(() => {
        updateHeroScroll();
        updateSideNav();
        updateNavTheme();
      });
      isTicking = true;
    }
  }

  // NOTE: scroll listeners and the initial run are registered at the END of
  // this file, after every element reference they depend on exists. Calling
  // updateSideNav() here would hit the temporal dead zone on sideNavGroups
  // and abort the rest of this callback.

  // -------------------------------------------------------------------------
  // 1b. SIDE NAV SCROLL-SPY
  // -------------------------------------------------------------------------
  // "Giriş" (index 0) has no tracked element — it's the default for the
  // whole hero+trust+problem zone before "Benimle Görüş" is reached.
  // The .active class goes on the GROUP (not the link), because the group is
  // what drives the rail/sub-section expansion in CSS.
  const sideNavGroups = Array.from(document.querySelectorAll('.side-nav-group'));
  const spySections = sideNavGroups
    .map(group => {
      const link = group.querySelector('.side-nav-link');
      if (!link || !link.dataset.section) return null;
      return {
        index: parseInt(group.dataset.index, 10),
        el: document.getElementById(link.dataset.section)
      };
    })
    .filter(entry => entry && entry.el);

  function updateSideNav() {
    if (!sideNavGroups.length) return;

    const threshold = window.innerHeight * 0.35;
    let activeIndex = 0;

    spySections.forEach(entry => {
      const rect = entry.el.getBoundingClientRect();
      if (rect.top <= threshold) {
        activeIndex = entry.index;
      }
    });

    sideNavGroups.forEach(group => {
      group.classList.toggle('active', parseInt(group.dataset.index, 10) === activeIndex);
    });

    // With reduced motion the hero handler bails out early, so the nav's
    // light/dark flip never runs there. Fall back to a simple "have we left
    // the hero yet" test so the text never ends up white on cream.
    if (prefersReducedMotion && sideNav && heroTrack) {
      const heroBottom = heroTrack.getBoundingClientRect().bottom;
      sideNav.classList.toggle('on-light', heroBottom <= window.innerHeight * 0.5);
    }
  }

  // Clicking a sub-item jumps to the exact scroll position where that beat's
  // animation begins, so the rest of it then plays out under the user's own
  // scrolling. Inverse of the mapping in updateHeroScroll().
  beatNavLinks.forEach(link => {
    link.addEventListener('click', () => {
      if (!heroTrack) return;
      const beatIndex = parseInt(link.dataset.beat, 10);
      if (Number.isNaN(beatIndex) || BEAT_TIMES[beatIndex] === undefined) return;

      const duration = (heroVideo && heroVideo.duration) ? heroVideo.duration : NOMINAL_DURATION;
      const VIDEO_END = 0.733;
      const targetSeconds = BEAT_TIMES[beatIndex] + BEAT_CLICK_EPSILON;
      const targetProgress = (targetSeconds / duration) * VIDEO_END;

      const trackHeight = heroTrack.offsetHeight - window.innerHeight;
      const trackTop = heroTrack.getBoundingClientRect().top + window.scrollY;

      window.scrollTo({
        top: Math.round(trackTop + targetProgress * trackHeight),
        behavior: 'smooth'
      });
    });
  });

  // Every other in-page nav anchor (side-nav sections, their sub-items, and
  // the mobile menu) uses the balanced scroll instead of the browser's
  // default top-edge jump.
  const inPageNavAnchors = document.querySelectorAll(
    '.side-nav-link[href^="#"], a.side-nav-sub-link[href^="#"], .nav-menu .nav-link[href^="#"]'
  );

  inPageNavAnchors.forEach(anchor => {
    anchor.addEventListener('click', (e) => {
      const id = anchor.getAttribute('href').slice(1);
      const target = document.getElementById(id);
      if (!target) return;
      e.preventDefault();

      // The hero is the top of the page — centring it would scroll past the
      // start of the sequence, so send it to 0 instead.
      if (id === 'heroTrack') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        scrollToTarget(id, target);
      }

      if (navMenu && navMenu.classList.contains('open')) {
        navMenu.classList.remove('open');
        if (mobileToggle) {
          mobileToggle.classList.remove('open');
          mobileToggle.setAttribute('aria-expanded', 'false');
        }
      }
    });
  });

  // -------------------------------------------------------------------------
  // 1c. NAV THEME (light vs dark backdrop)
  // -------------------------------------------------------------------------
  // The side-nav is fixed, so whatever section happens to sit behind it
  // determines whether its text needs to be light or dark. Sections that use
  // a dark background are marked data-theme="dark" in the HTML. Without this,
  // adding any dark section mid-page would render the nav invisible while
  // scrolling past it.
  const themedSections = Array.from(document.querySelectorAll('section[data-theme="dark"]'));

  function updateNavTheme() {
    if (!sideNav || !heroTrack) return;

    // While the hero is still on screen, updateHeroScroll() owns the flip —
    // it keys off the footage brightness, which CSS can't know about.
    const heroBottom = heroTrack.getBoundingClientRect().bottom;
    if (heroBottom > 0) return;

    // Sample at the nav's own vertical centre, not the viewport's.
    const navRect = sideNav.getBoundingClientRect();
    const probeY = navRect.top + navRect.height / 2;

    const overDark = themedSections.some(sec => {
      const r = sec.getBoundingClientRect();
      return r.top <= probeY && r.bottom >= probeY;
    });

    sideNav.classList.toggle('on-light', !overDark);
  }

  // -------------------------------------------------------------------------
  // 2. MOBILE NAVIGATION MENU
  // -------------------------------------------------------------------------
  if (mobileToggle && navMenu) {
    mobileToggle.addEventListener('click', () => {
      const isOpened = navMenu.classList.toggle('open');
      mobileToggle.classList.toggle('open', isOpened);
      mobileToggle.setAttribute('aria-expanded', isOpened.toString());
    });

    navMenu.querySelectorAll('.nav-link').forEach(link => {
      link.addEventListener('click', () => {
        navMenu.classList.remove('open');
        mobileToggle.classList.remove('open');
        mobileToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // -------------------------------------------------------------------------
  // 3. FAQ ACCORDION
  // -------------------------------------------------------------------------
  const faqItems = document.querySelectorAll('.faq-item');

  faqItems.forEach(item => {
    const questionBtn = item.querySelector('.faq-question');
    if (!questionBtn) return;

    questionBtn.addEventListener('click', () => {
      const isActive = item.classList.contains('active');

      // Close all other items for clean accordion behavior
      faqItems.forEach(otherItem => {
        otherItem.classList.remove('active');
        const otherBtn = otherItem.querySelector('.faq-question');
        if (otherBtn) otherBtn.setAttribute('aria-expanded', 'false');
      });

      // Toggle current item
      if (!isActive) {
        item.classList.add('active');
        questionBtn.setAttribute('aria-expanded', 'true');
      }
    });
  });

  // -------------------------------------------------------------------------
  // 4. BOOKING MODAL HANDLERS
  // -------------------------------------------------------------------------
  const modal = document.getElementById('bookingModal');
  const modalClose = document.getElementById('modalClose');
  const modalTriggers = document.querySelectorAll('.modal-trigger');
  const modalPlanSelect = document.getElementById('mSelectedPlan');

  function openModal(preselectedPlan = '') {
    if (!modal) return;
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    if (preselectedPlan && modalPlanSelect) {
      for (let i = 0; i < modalPlanSelect.options.length; i++) {
        if (modalPlanSelect.options[i].value.toLowerCase().includes(preselectedPlan.toLowerCase())) {
          modalPlanSelect.selectedIndex = i;
          break;
        }
      }
    }
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  modalTriggers.forEach(trigger => {
    trigger.addEventListener('click', (e) => {
      e.preventDefault();
      const plan = trigger.getAttribute('data-plan') || '';
      openModal(plan);
    });
  });

  if (modalClose) {
    modalClose.addEventListener('click', closeModal);
  }

  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        closeModal();
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal && modal.classList.contains('open')) {
      closeModal();
    }
  });

  // -------------------------------------------------------------------------
  // 5. FORM SUBMISSIONS
  // -------------------------------------------------------------------------
  window.handleBookingSubmit = (e) => {
    const form = document.getElementById('bookingForm');
    const successMsg = document.getElementById('formSuccessMessage');
    const submitBtn = form.querySelector('.submit-btn');

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerText = 'Gönderiliyor...';
    }

    setTimeout(() => {
      if (successMsg) {
        successMsg.classList.add('visible');
        form.reset();
      }
      if (submitBtn) {
        submitBtn.style.display = 'none';
      }
    }, 600);
  };

  window.handleModalSubmit = (e) => {
    const form = document.getElementById('modalQuickForm');
    const successMsg = document.getElementById('modalSuccessMsg');
    const submitBtn = form.querySelector('.modal-submit-btn');

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerText = 'Gönderiliyor...';
    }

    setTimeout(() => {
      if (successMsg) {
        successMsg.classList.add('visible');
        form.reset();
      }
      if (submitBtn) {
        submitBtn.style.display = 'none';
      }
      setTimeout(() => {
        closeModal();
      }, 3500);
    }, 600);
  };

  // -------------------------------------------------------------------------
  // SCROLL LISTENER REGISTRATION + INITIAL RUN
  // Deliberately last: updateSideNav() touches consts declared further up,
  // so running it earlier throws a temporal-dead-zone ReferenceError and
  // silently kills every handler registered after it.
  // -------------------------------------------------------------------------
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  updateHeroScroll();
  updateSideNav();
  updateNavTheme();
});
