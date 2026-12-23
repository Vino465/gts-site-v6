
(() => {
  "use strict";

  gsap.registerPlugin(ScrollTrigger);

  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  const $ = (selector, parent = document) =>
    parent.querySelector(selector);

  const $$ = (selector, parent = document) =>
    [...parent.querySelectorAll(selector)];

  /* 1. Hero: interactive 3D model of the school building (see model.js) */
  const hero = $("#heroSection");
  const model = (() => {
    const canvas = $("#stage");
    if (!hero || !canvas) return null;
    const api = window.THREE && window.SchoolModel
      ? window.SchoolModel.create({ canvas, root: hero, reduce: reduceMotion })
      : null;
    if (!api) hero.classList.add("is-static");   // no WebGL: show the photo instead
    return api;
  })();

  /* 2. Video playback only when visible */
  const videoObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      const video = entry.target;

      if (entry.isIntersecting && !reduceMotion) {
        video.play().catch(() => {});
      } else {
        video.pause();
      }
    });
  }, { threshold: 0.05 });

  $$("video[data-play]").forEach(video => {
    videoObserver.observe(video);
  });

  /* 3. Student story videos */
  const storyVideos = $$(".story video");
  const soundButtons = $$(".story .mute");

  $$(".story").forEach(card => {
    const video = $("video", card);
    const button = $(".mute", card);

    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting && !reduceMotion) {
          if (!video.src && video.dataset.src) {
            video.src = video.dataset.src;
            video.load();
          }

          video.play().catch(() => {});
        } else {
          video.pause();
        }
      });
    }, { threshold: 0.6 });

    observer.observe(card);

    button.addEventListener("click", () => {
      const enableSound = video.muted;

      storyVideos.forEach(item => {
        item.muted = true;
      });

      soundButtons.forEach(item => {
        item.textContent = "Sound off";
      });

      if (enableSound) {
        video.muted = false;
        button.textContent = "Sound on";
      }
    });
  });

  /* 4. Story carousel navigation */
  const storyRow = $(".st-row");

  if (storyRow) {
    $$(".arrow").forEach(button => {
      button.addEventListener("click", () => {
        storyRow.scrollBy({
          left: Number(button.dataset.dir) * 330,
          behavior: reduceMotion ? "auto" : "smooth"
        });
      });
    });
  }

  /* 5. Reduced motion support */
  if (reduceMotion) {
    $(".loader")?.remove();

    $$("video").forEach(video => {
      video.removeAttribute("autoplay");
      video.pause();
    });

    gsap.set(".swap-words span", {
      position: "static",
      opacity: 1,
      display: "block"
    });

    gsap.set(".swap-words", { height: "auto" });

    gsap.set(".reveal-b", {
      clipPath: "none",
      position: "relative"
    });

    gsap.set(".reveal", { height: "auto" });

    $$("[data-count]").forEach(element => {
      element.textContent = element.dataset.count;
    });

    return;
  }

  /* 6. Preloader */
  const loader = $(".loader");
  const counterElement = $(".count");

  if (loader && counterElement) {
    document.body.style.overflow = "hidden";

    const counter = { value: 0 };

    gsap.timeline({
      onComplete: () => {
        loader.remove();
        document.body.style.overflow = "";
        ScrollTrigger.refresh();
      }
    })
      .to(counter, {
        value: 100,
        duration: 1.8,
        ease: "power2.inOut",
        onUpdate: () => {
          counterElement.textContent = Math.round(counter.value);
        }
      })
      .to(loader, {
        yPercent: -100,
        duration: 0.9,
        ease: "power4.inOut"
      }, "+=0.15")
      .from(".nav, .nav-cta", {
        opacity: 0,
        y: 16,
        duration: 0.8
      }, "-=0.35");
  }

  /* 7. Logo-mask film */
  gsap.timeline({
    scrollTrigger: {
      trigger: ".mh",
      start: "top top",
      end: "+=170%",
      pin: ".mh-pin",
      scrub: true
    }
  })
    .to(".mh-cover", {
      scale: 10,
      ease: "power2.in",
      duration: 1
    }, 0)
    .to(".mh-cover", {
      opacity: 0,
      ease: "none",
      duration: 0.3
    }, 0.7)
    .to(".mh-note", {
      opacity: 0,
      duration: 0.15
    }, 0)
    .to(".mh-pin video", {
      scale: 1.1,
      ease: "none",
      duration: 1.3
    }, 0)
    .to(".mh-after", {
      opacity: 1,
      ease: "none",
      duration: 0.25
    }, 1);

  /* 8. Hero: headline rises and the building assembles when the hero scrolls into view */
  gsap.set(".hero .ln > span", { yPercent: 110 });
  ScrollTrigger.create({
    trigger: ".hero",
    start: "top 55%",
    once: true,
    onEnter: () => {
      gsap.to(".hero .ln > span", { yPercent: 0, duration: 1.1, stagger: 0.12, ease: "power4.out" });
      if (model) model.assemble();
    }
  });

  /* 9. Circle reveal */
  gsap.to(".reveal-b", {
    clipPath: "circle(150% at 50% 50%)",
    ease: "none",
    scrollTrigger: {
      trigger: ".reveal",
      start: "top top",
      end: "+=100%",
      pin: true,
      scrub: 0.6
    }
  });

  /* 10. Animated word swap */
  const words = $$(".swap-words span");

  const swapTimeline = gsap.timeline({
    scrollTrigger: {
      trigger: ".swap",
      start: "top top",
      end: () => "+=" + words.length * 60 + "%",
      pin: true,
      scrub: 0.5
    }
  });

  words.forEach((word, index) => {
    swapTimeline.fromTo(
      word,
      { yPercent: 100, opacity: 0 },
      {
        yPercent: 0,
        opacity: 1,
        duration: 0.5,
        ease: "power2.out"
      }
    );

    if (index < words.length - 1) {
      swapTimeline.to(word, {
        yPercent: -100,
        opacity: 0,
        duration: 0.5,
        ease: "power2.in"
      }, "+=0.5");
    }
  });

  /* 11. Outline marquee */
  gsap.to(".outline-in", {
    xPercent: -50,
    ease: "none",
    scrollTrigger: {
      trigger: ".outline",
      start: "top bottom",
      end: "bottom top",
      scrub: true
    }
  });

  /* 12. Student stories entrance */
  gsap.from(".story", {
    y: 90,
    opacity: 0,
    stagger: 0.1,
    duration: 0.9,
    ease: "power3.out",
    scrollTrigger: {
      trigger: ".st-row",
      start: "top 85%"
    }
  });

  /* 13. Campus gallery entrance */
  gsap.from(".tile", {
    y: 80,
    opacity: 0,
    stagger: 0.12,
    duration: 0.9,
    ease: "power3.out",
    scrollTrigger: {
      trigger: ".grid",
      start: "top 80%"
    }
  });

  /* 14. Statistics band */
  gsap.fromTo(
    ".band-video",
    { yPercent: -8 },
    {
      yPercent: 8,
      ease: "none",
      scrollTrigger: {
        trigger: ".band",
        start: "top bottom",
        end: "bottom top",
        scrub: true
      }
    }
  );

  $$("[data-count]").forEach(element => {
    const target = Number(element.dataset.count);
    const counter = { value: 0 };

    ScrollTrigger.create({
      trigger: element,
      start: "top 85%",
      once: true,
      onEnter: () => {
        gsap.to(counter, {
          value: target,
          duration: 1.6,
          ease: "power2.out",
          onUpdate: () => {
            element.textContent = Math.round(counter.value);
          }
        });
      }
    });
  });

  /* 15. Application section */
  gsap.from(".apply h2, .apply .cta", {
    y: 60,
    opacity: 0,
    stagger: 0.12,
    duration: 0.9,
    ease: "power3.out",
    scrollTrigger: {
      trigger: ".apply",
      start: "top 70%"
    }
  });

  /* 16. Refresh scroll calculations after fonts load */
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  }

})();
