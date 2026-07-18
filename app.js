document.addEventListener('DOMContentLoaded', () => {
  // --- Constants & Config ---
  const PRELOADER_TOTAL_FRAMES = 151;
  const HOME_TOTAL_FRAMES = 960;
  const ABOUT_TOTAL_FRAMES = 121;
  
  // --- DOM Elements ---
  const preloader = document.getElementById('preloader');
  const preloaderCanvas = document.getElementById('preloader-canvas');
  
  const homeCanvas = document.getElementById('home-canvas');
  const aboutCanvas = document.getElementById('about-canvas');
  
  const navLinks = document.querySelectorAll('.nav-link');
  const sections = document.querySelectorAll('.tab-content');
  
  const mobileMenuToggle = document.querySelector('.mobile-menu-toggle');
  const navElement = document.querySelector('nav');
  const headerElement = document.querySelector('header');
  
  // --- Animation State Cache ---
  const preloaderCache = {};
  const homeCache = {};
  const aboutCache = {};
  
  let currentHomeFrame = 1;
  let targetHomeFrame = 1;
  
  let aboutFrame = 1;
  let aboutPlaying = false;
  let aboutAnimFrameId = null;
  
  let preloaderFrame = 1;
  let preloaderLoaded = false;
  let essentialHomeLoaded = false;
  
  // --- Asset Loading Helpers ---
  function getPaddedIndex(index) {
    return String(index).padStart(6, '0');
  }
  
  function loadFrame(dir, prefix, index, cache) {
    if (cache[index]) return Promise.resolve(cache[index]);
    return new Promise((resolve) => {
      const img = new Image();
      const filename = `${prefix}_${getPaddedIndex(index)}.jpg`;
      img.src = `${dir}/${filename}`;
      img.onload = () => {
        cache[index] = img;
        resolve(img);
      };
      img.onerror = () => {
        resolve(null);
      };
    });
  }

  // --- 1. PRELOADER ENGINE (MINIMAL FULLSCREEN IMAGE SEQUENCE) ---
  async function runPreloader() {
    const preloaderCtx = preloaderCanvas.getContext('2d');
    preloaderCanvas.width = 1920;
    preloaderCanvas.height = 1080;
    
    // Start loading preloader frames
    const loadPromises = [];
    for (let i = 1; i <= PRELOADER_TOTAL_FRAMES; i++) {
      loadPromises.push(loadFrame('01 First Start', '01 First Start', i, preloaderCache));
    }
    
    // Concurrently load the first 60 frames of the home page
    const homePreloadPromises = [];
    for (let i = 1; i <= 60; i++) {
      homePreloadPromises.push(loadFrame('02 Web Flow Ready', 'Web Flow Ready', i, homeCache));
    }
    
    // Wait for all preloader images to load
    await Promise.all(loadPromises);
    preloaderLoaded = true;
    
    // Play preloader sequence
    let lastTime = 0;
    const fps = 30;
    const frameInterval = 1000 / fps;
    
    function playPreloader(time) {
      if (!lastTime) lastTime = time;
      const elapsed = time - lastTime;
      
      if (elapsed >= frameInterval) {
        lastTime = time - (elapsed % frameInterval);
        
        const img = preloaderCache[preloaderFrame];
        if (img) {
          preloaderCtx.clearRect(0, 0, preloaderCanvas.width, preloaderCanvas.height);
          preloaderCtx.drawImage(img, 0, 0, preloaderCanvas.width, preloaderCanvas.height);
        }
        
        preloaderFrame++;
        
        if (preloaderFrame > PRELOADER_TOTAL_FRAMES) {
          checkReadyToLaunch();
          return;
        }
      }
      
      requestAnimationFrame(playPreloader);
    }
    
    requestAnimationFrame(playPreloader);
    
    // Finish loading home preloads in background
    Promise.all(homePreloadPromises).then(() => {
      essentialHomeLoaded = true;
      checkReadyToLaunch();
    });
  }
  
  function checkReadyToLaunch() {
    if (preloaderFrame > PRELOADER_TOTAL_FRAMES && essentialHomeLoaded) {
      launchWebsite();
    }
  }
  
  function launchWebsite() {
    preloader.style.transform = 'scale(1.05)';
    preloader.style.opacity = '0';
    preloader.style.visibility = 'hidden';
    
    setTimeout(() => {
      preloader.style.display = 'none';
      
      // Initialize website states
      document.body.classList.add('tab-home');
      const homeSection = document.getElementById('home');
      homeSection.classList.add('active');
      setTimeout(() => {
        homeSection.classList.add('visible');
        initializeScrollObserver(); 
      }, 50);
      
      // Load first home frame on home canvas
      drawHomeFrame(1);
      
      // Start background cache loads for remaining sequences
      preloadRemainingHomeFrames();
      preloadAboutMeFrames();
    }, 800);
  }

  // --- 2. HOME SCROLL ANIME ENGINE (NATURAL SCROLL SYNC) ---
  const homeCtx = homeCanvas.getContext('2d');
  homeCanvas.width = 1920;
  homeCanvas.height = 1080;
  
  function drawHomeFrame(frameIndex) {
    const img = homeCache[frameIndex];
    if (img) {
      homeCtx.clearRect(0, 0, homeCanvas.width, homeCanvas.height);
      homeCtx.drawImage(img, 0, 0, homeCanvas.width, homeCanvas.height);
    } else {
      let closest = null;
      let minDiff = Infinity;
      for (const idx in homeCache) {
        const diff = Math.abs(idx - frameIndex);
        if (diff < minDiff) {
          minDiff = diff;
          closest = homeCache[idx];
        }
      }
      if (closest) {
        homeCtx.clearRect(0, 0, homeCanvas.width, homeCanvas.height);
        homeCtx.drawImage(closest, 0, 0, homeCanvas.width, homeCanvas.height);
      }
      
      loadFrame('02 Web Flow Ready', 'Web Flow Ready', frameIndex, homeCache);
    }
  }
  
  let lastHomeFrame = -1;
  function updateHomeCanvasLoop() {
    if (document.body.classList.contains('tab-home')) {
      const diff = targetHomeFrame - currentHomeFrame;
      
      if (Math.abs(diff) > 0.05) {
        currentHomeFrame += diff * 0.08; 
      } else {
        currentHomeFrame = targetHomeFrame;
      }
      
      const frameToDraw = Math.min(HOME_TOTAL_FRAMES, Math.max(1, Math.round(currentHomeFrame)));
      
      if (frameToDraw !== lastHomeFrame) {
        drawHomeFrame(frameToDraw);
        lastHomeFrame = frameToDraw;
        
        // Prefetch buffer
        const direction = diff > 0 ? 1 : -1;
        for (let i = 1; i <= 8; i++) {
          const nextFrame = frameToDraw + i * direction;
          if (nextFrame >= 1 && nextFrame <= HOME_TOTAL_FRAMES && !homeCache[nextFrame]) {
            loadFrame('02 Web Flow Ready', 'Web Flow Ready', nextFrame, homeCache);
          }
        }
      }
    }
    requestAnimationFrame(updateHomeCanvasLoop);
  }
  
  requestAnimationFrame(updateHomeCanvasLoop);
  
  // Bind scroll event to homepage scroll percentage in natural document flow
  window.addEventListener('scroll', () => {
    if (document.body.classList.contains('tab-home')) {
      const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (scrollHeight > 0) {
        const scrollFraction = window.scrollY / scrollHeight;
        targetHomeFrame = Math.min(HOME_TOTAL_FRAMES, Math.max(1, Math.floor(scrollFraction * HOME_TOTAL_FRAMES)));
      }
    }
    
    // Dynamic header shrink
    if (window.scrollY > 50) {
      headerElement.classList.add('scrolled');
    } else {
      headerElement.classList.remove('scrolled');
    }
  });
  
  function preloadRemainingHomeFrames() {
    let index = 61;
    function loadNextBatch() {
      if (index > HOME_TOTAL_FRAMES) return;
      const batchSize = 10;
      const promises = [];
      for (let i = 0; i < batchSize && index <= HOME_TOTAL_FRAMES; i++) {
        promises.push(loadFrame('02 Web Flow Ready', 'Web Flow Ready', index, homeCache));
        index++;
      }
      Promise.all(promises).then(() => {
        setTimeout(loadNextBatch, 50);
      });
    }
    setTimeout(loadNextBatch, 2000);
  }

  // --- 3. SERVICES SLIDESHOW ENGINE (LEFT SLIDING EFFECT) ---
  const slides = document.querySelectorAll('.slide-img');
  let currentSlide = 0;
  let slideshowInterval = null;
  
  function startServicesSlideshow() {
    stopServicesSlideshow();
    slideshowInterval = setInterval(() => {
      const prev = currentSlide;
      currentSlide = (currentSlide + 1) % slides.length;
      
      slides.forEach((slide, idx) => {
        if (idx !== prev && idx !== currentSlide) {
          slide.classList.remove('active', 'exit');
        }
      });
      
      slides[prev].classList.add('exit');
      slides[prev].classList.remove('active');
      
      slides[currentSlide].classList.add('active');
      slides[currentSlide].classList.remove('exit');
    }, 5000);
  }
  
  function stopServicesSlideshow() {
    if (slideshowInterval) {
      clearInterval(slideshowInterval);
      slideshowInterval = null;
    }
    slides.forEach(slide => slide.classList.remove('active', 'exit'));
    if (slides.length > 0) slides[0].classList.add('active');
    currentSlide = 0;
  }

  // --- 4. ABOUT ME SEQUENCE ENGINE (GLITCH-FREE PRELOAD GUARANTEE & CLAMP) ---
  const aboutCtx = aboutCanvas.getContext('2d');
  aboutCanvas.width = 1280;
  aboutCanvas.height = 720;
  
  function playAboutMeSequence() {
    aboutFrame = 1;
    aboutPlaying = true;
    if (aboutAnimFrameId) cancelAnimationFrame(aboutAnimFrameId);
    
    let lastTime = 0;
    const fps = 24;
    const frameInterval = 1000 / fps;
    
    function loop(time) {
      if (!aboutPlaying) return;
      if (!lastTime) lastTime = time;
      
      const elapsed = time - lastTime;
      if (elapsed >= frameInterval) {
        lastTime = time - (elapsed % frameInterval);
        
        const img = aboutCache[aboutFrame];
        if (img && img.complete) {
          aboutCtx.clearRect(0, 0, aboutCanvas.width, aboutCanvas.height);
          aboutCtx.drawImage(img, 0, 0, aboutCanvas.width, aboutCanvas.height);
          aboutFrame++;
          
          if (aboutFrame > ABOUT_TOTAL_FRAMES) {
            aboutPlaying = false; 
            // Hold and stay permanent on the final frame (frame 121)
            drawAboutFrame(ABOUT_TOTAL_FRAMES);
            return;
          }
        } else {
          loadFrame('03 About Me Shot', 'About Me Shot', aboutFrame, aboutCache);
        }
      }
      aboutAnimFrameId = requestAnimationFrame(loop);
    }
    aboutAnimFrameId = requestAnimationFrame(loop);
  }
  
  function drawAboutFrame(frameIndex) {
    const img = aboutCache[frameIndex];
    if (img) {
      aboutCtx.clearRect(0, 0, aboutCanvas.width, aboutCanvas.height);
      aboutCtx.drawImage(img, 0, 0, aboutCanvas.width, aboutCanvas.height);
    }
  }
  
  function stopAboutMeSequence() {
    aboutPlaying = false;
    if (aboutAnimFrameId) {
      cancelAnimationFrame(aboutAnimFrameId);
      aboutAnimFrameId = null;
    }
  }
  
  function preloadAboutMeFrames() {
    let index = 1;
    function loadNext() {
      if (index > ABOUT_TOTAL_FRAMES) return;
      loadFrame('03 About Me Shot', 'About Me Shot', index, aboutCache).then(() => {
        index++;
        setTimeout(loadNext, 20);
      });
    }
    setTimeout(loadNext, 4000);
  }

  // --- 5. INTERACTIVE SCROLL OBSERVER (REVEAL ANIMATIONS) ---
  function initializeScrollObserver() {
    const scrollElements = document.querySelectorAll('.reveal-on-scroll');
    
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
        }
      });
    }, {
      root: null, 
      threshold: 0.08, 
      rootMargin: '0px 0px -40px 0px' 
    });
    
    scrollElements.forEach(el => observer.observe(el));
  }

  // --- 6. INTERACTIVE APPLIANCE SELECTOR SWITCHER ---
  const serviceDetailsData = {
    cookers: {
      title: "⚡ Cooker & Hob Installation",
      desc: "Professional integration, alignment, and wiring for induction, ceramic, and electric hobs and cookers. We ensure safety isolation clearances are fully compliant with UK rules and cabinetry surfaces are protected.",
      specs: [
        "Dedicated cabling ring load assessment",
        "Heat shielding seals and structural brackets adjustment",
        "Compliant heavy-duty cooker isolator switch wiring",
        "Safety verification check and terminal connection testing"
      ]
    },
    ovens: {
      title: "⚡ Single & Double Ovens",
      desc: "Fitting built-in and built-under single and double ovens inside towers or under-counter cavities. We check housing vents, mount safety anti-tip brackets, and execute secure wiring terminations.",
      specs: [
        "Under-counter cabinet leveling and tower frame lockups",
        "13A socket wiring or heavy-duty 32A terminal connections",
        "Dual oven circuit routing checks and polarity verification",
        "Post-install heating load check and BS 7671 certification"
      ]
    },
    dishwashers: {
      title: "💧 Integrated Dishwashers",
      desc: "Clean cabinetry integration. We level the chassis relative to floor tiles, balance door tension springs to suit cabinet decor weights, hook up flexible supply lines, and install waste spigots securely.",
      specs: [
        "Front door template alignment and lockup settings",
        "Copper feed and waste hose plumbing integrations",
        "Leak inspections and backflow preventer fittings",
        "Test run cycles monitoring water pressure intake"
      ]
    },
    laundry: {
      title: "💧 Laundry Appliances",
      desc: "Hassle-free integration for washing machines and washer dryers. We extract transit bolts, level the appliance feet to prevent spin cycle walking, connect waste lines, and adjust hinges.",
      specs: [
        "Washing machine transit protection bolts extraction",
        "Vibration damping adjustments and multi-point leveling",
        "Plumbing connections to hot/cold feeds and standpipes",
        "Cabinet door matching hinge adjustments"
      ]
    },
    refrigeration: {
      title: "❄ Fridge, Freezer & Combo Units",
      desc: "Precise integration of integrated fridges and freezers. We configure slide guides or fixed door-on-door hinges, audit magnetic door gasket seals, and secure cabinet ventilation gaps.",
      specs: [
        "Door-on-door fixed bracket fitting and slider adjustments",
        "Air seal suction checks for temperature control",
        "Anti-tip harness anchors and alignment",
        "Air ventilation clearances audits to avoid motor wear"
      ]
    },
    cabling: {
      title: "🔌 Cabling & Safety Commissioning",
      desc: "Full dedicated sockets installation and BS 7671 verification testing for all domestic systems. We run cabling pathways cleanly, install isolation switches, and run electrical testing.",
      specs: [
        "Circuit breakers checking and consumer unit audits",
        "Dedicated appliance socket outlet drops",
        "Double-pole isolation switches installation",
        "Earth continuity, loop impedance, and leakage validation"
      ]
    }
  };

  const switcherButtons = document.querySelectorAll('.service-switcher-btn');
  const detailsPanel = document.getElementById('service-detail-display');
  
  if (switcherButtons.length > 0 && detailsPanel) {
    switcherButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const categoryKey = btn.getAttribute('data-service');
        const data = serviceDetailsData[categoryKey];
        
        if (data) {
          // Deactivate previous button, activate clicked one
          switcherButtons.forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          
          // Fade-out panel content, replace, and fade-in
          detailsPanel.classList.add('fade-out');
          setTimeout(() => {
            // Update Title
            detailsPanel.querySelector('.service-card-title').innerHTML = data.title;
            // Update Description
            detailsPanel.querySelector('.service-card-desc').innerText = data.desc;
            
            // Rebuild Specs List
            const specsList = detailsPanel.querySelector('.service-card-specs');
            specsList.innerHTML = '';
            data.specs.forEach(spec => {
              const li = document.createElement('li');
              li.innerText = spec;
              specsList.appendChild(li);
            });
            
            // Trigger Fade-in
            detailsPanel.classList.remove('fade-out');
          }, 350);
        }
      });
    });
  }

  // --- 7. TAB SYSTEM & ROUTING (UNIVERSAL BINDING FOR ALL data-tab TARGETS) ---
  function switchTab(targetTab) {
    closeMobileMenu();
    
    navLinks.forEach(link => {
      if (link.getAttribute('data-tab') === targetTab) {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
    });
    
    document.body.className = ''; 
    stopServicesSlideshow();
    stopAboutMeSequence();
    
    document.body.classList.add(`tab-${targetTab}`);
    
    sections.forEach(section => {
      if (section.id === targetTab) {
        section.classList.add('active');
        setTimeout(() => section.classList.add('visible'), 50);
      } else {
        section.classList.remove('visible', 'active');
      }
    });
    
    window.scrollTo(0, 0);
    document.body.style.height = 'auto';
    
    if (targetTab === 'home') {
      targetHomeFrame = 1;
      currentHomeFrame = 1;
      drawHomeFrame(1);
    } else if (targetTab === 'services') {
      startServicesSlideshow();
    } else if (targetTab === 'aboutme') {
      playAboutMeSequence();
    }
  }
  
  // Bind click event to ANY element with a data-tab attribute (nav, footer links, homepage buttons)
  document.querySelectorAll('[data-tab]').forEach(element => {
    element.addEventListener('click', (e) => {
      const targetTab = element.getAttribute('data-tab');
      if (targetTab) {
        e.preventDefault();
        switchTab(targetTab);
      }
    });
  });

  // --- 8. MOBILE MENU ---
  function openMobileMenu() {
    mobileMenuToggle.classList.add('active');
    navElement.classList.add('active');
    document.body.classList.add('mobile-nav-active');
  }
  
  function closeMobileMenu() {
    mobileMenuToggle.classList.remove('active');
    navElement.classList.remove('active');
    document.body.classList.remove('mobile-nav-active');
  }
  
  mobileMenuToggle.addEventListener('click', () => {
    if (navElement.classList.contains('active')) {
      closeMobileMenu();
    } else {
      openMobileMenu();
    }
  });

  document.addEventListener('click', (e) => {
    if (navElement.classList.contains('active') && 
        !navElement.contains(e.target) && 
        !mobileMenuToggle.contains(e.target)) {
      closeMobileMenu();
    }
  });

  // --- INITIALIZE SITE PRELOADER ---
  runPreloader();
});
