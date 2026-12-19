import { useEffect, useState, type RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

export function scrollToLandingSection(sectionId: string, reducedMotion: boolean) {
  const target = document.getElementById(sectionId);
  if (!target) return;
  target.scrollIntoView({
    behavior: reducedMotion ? 'auto' : 'smooth',
    block: 'start',
  });
}

interface UseLandingChoreographyOptions {
  readonly rootRef: RefObject<HTMLDivElement | null>;
  readonly sectionIds: readonly string[];
  readonly onActiveSectionChange: (id: string) => void;
  readonly onActiveCapabilityChange: (index: number) => void;
}

/**
 * Single GSAP + ScrollTrigger scroll orchestration for ExFlow's landing page.
 * Handles desktop scrubbed parallax & pinned storytelling, lightweight mobile
 * reveals, scroll progress bar, header scroll state, and prefers-reduced-motion
 * without triggering React re-renders during continuous scroll.
 */
export function useLandingChoreography({
  rootRef,
  sectionIds,
  onActiveSectionChange,
  onActiveCapabilityChange,
}: UseLandingChoreographyOptions) {
  useEffect(() => {
    const rootEl = rootRef.current;
    if (!rootEl) return;

    const mm = gsap.matchMedia();

    const setupHeaderAndProgress = () => {
      const progressEl = rootEl.querySelector<HTMLElement>('[data-scroll-progress]');
      const headerEl = rootEl.querySelector<HTMLElement>('[data-testid="landing-header"]');
      const heroEl = rootEl.querySelector<HTMLElement>('#hero');

      if (progressEl) {
        gsap.set(progressEl, { scaleX: 0, transformOrigin: 'left center' });
        gsap.to(progressEl, {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: rootEl,
            start: 'top top',
            end: 'bottom bottom',
            scrub: true,
          },
        });
      }

      if (headerEl) {
        ScrollTrigger.create({
          trigger: rootEl,
          start: 'top+=64 top',
          onEnter: () => headerEl.setAttribute('data-scrolled', 'true'),
          onLeaveBack: () => headerEl.setAttribute('data-scrolled', 'false'),
        });

        if (heroEl) {
          ScrollTrigger.create({
            trigger: heroEl,
            start: 'bottom 88px',
            onEnter: () => headerEl.setAttribute('data-past-hero', 'true'),
            onLeaveBack: () => headerEl.setAttribute('data-past-hero', 'false'),
          });
        }
      }

      // Track active section cleanly via threshold toggles (zero continuous setState)
      sectionIds.forEach((id) => {
        const el = rootEl.querySelector<HTMLElement>(`#${id}`);
        if (!el) return;
        ScrollTrigger.create({
          trigger: el,
          start: 'top 45%',
          end: 'bottom 45%',
          onToggle: (self) => {
            if (self.isActive) {
              onActiveSectionChange(id);
            }
          },
        });
      });
    };

    const setCapabilityStepImmediate = (idx: number) => {
      onActiveCapabilityChange(idx);
      const stepCards = rootEl.querySelectorAll<HTMLElement>('[data-capability-step]');
      const plates = rootEl.querySelectorAll<HTMLElement>('[data-capability-plate]');
      const captions = rootEl.querySelectorAll<HTMLElement>('[data-capability-caption]');

      stepCards.forEach((card, cardIdx) => {
        const active = cardIdx === idx;
        card.setAttribute('data-active', active ? 'true' : 'false');
        gsap.to(card, {
          opacity: active ? 1 : 0.42,
          x: active ? 6 : 0,
          duration: 0.45,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      });

      plates.forEach((plate, plateIdx) => {
        const active = plateIdx === idx;
        plate.setAttribute('data-active', active ? 'true' : 'false');
        const img = plate.querySelector('img');
        gsap.to(plate, {
          opacity: active ? 1 : 0,
          duration: 0.65,
          ease: 'power2.inOut',
          overwrite: 'auto',
        });
        if (img) {
          gsap.to(img, {
            scale: active ? 1 : 1.045,
            duration: 0.9,
            ease: 'power2.out',
            overwrite: 'auto',
          });
        }
      });

      captions.forEach((cap, capIdx) => {
        gsap.to(cap, {
          opacity: capIdx === idx ? 1 : 0,
          y: capIdx === idx ? 0 : 6,
          duration: 0.38,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      });
    };

    // DESKTOP FULL CHOREOGRAPHY
    mm.add(
      '(min-width: 1024px) and (prefers-reduced-motion: no-preference)',
      () => {
        setupHeaderAndProgress();

        // Hero initial masked typography entrance (plays once above the fold)
        const heroLines = rootEl.querySelectorAll('[data-hero-line]');
        const heroEyebrow = rootEl.querySelector('[data-hero-eyebrow]');
        const heroSupport = rootEl.querySelector('[data-hero-support]');
        const heroBaseline = rootEl.querySelector('[data-hero-baseline]');

        gsap
          .timeline({ defaults: { ease: 'power3.out' } })
          .fromTo(
            heroEyebrow,
            { y: 12, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.65 },
            0.05
          )
          .fromTo(
            heroLines,
            { yPercent: 108, opacity: 0.01 },
            { yPercent: 0, opacity: 1, duration: 0.85, stagger: 0.1 },
            0.12
          )
          .fromTo(
            heroSupport,
            { y: 18, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.78 },
            0.28
          )
          .fromTo(
            heroBaseline,
            { opacity: 0 },
            { opacity: 1, duration: 0.7 },
            0.42
          );

        // Hero cinematic scroll exit (multi-rate parallax + gradual fade)
        const heroSection = rootEl.querySelector<HTMLElement>('#hero');
        const heroMedia = rootEl.querySelector<HTMLElement>('[data-hero-media]');
        const heroScrim = rootEl.querySelector<HTMLElement>('[data-hero-exit-scrim]');
        const heroHeadlineExit = rootEl.querySelector<HTMLElement>('[data-hero-headline-exit]');
        const heroSupportExit = rootEl.querySelector<HTMLElement>('[data-hero-support-exit]');
        const heroBaselineExit = rootEl.querySelector<HTMLElement>('[data-hero-baseline-exit]');

        if (heroSection && heroMedia) {
          gsap.set(heroMedia, { scale: 1.06, yPercent: 0 });
          const heroExitTl = gsap.timeline({
            scrollTrigger: {
              trigger: heroSection,
              start: 'top top',
              end: 'bottom top',
              scrub: 0.65,
            },
          });

          heroExitTl
            .to(heroMedia, { yPercent: 14, scale: 1.0, ease: 'none' }, 0)
            .to(heroScrim, { opacity: 0.88, ease: 'none' }, 0)
            .to(heroHeadlineExit, { y: -88, opacity: 0, ease: 'power1.in' }, 0)
            .to(heroSupportExit, { y: -52, opacity: 0, ease: 'power1.in' }, 0.04)
            .to(heroBaselineExit, { y: -24, opacity: 0, ease: 'power1.in' }, 0);
        }

        // Section 1: Financial Clarity — synchronized image clip-mask + line reveal + continuous parallax
        const claritySection = rootEl.querySelector<HTMLElement>('#financial-clarity');
        if (claritySection) {
          const clarityMask = claritySection.querySelector('[data-clarity-image-mask]');
          const clarityImg = claritySection.querySelector('[data-clarity-image]');
          const clarityLabel = claritySection.querySelector('[data-clarity-label]');
          const clarityLines = claritySection.querySelectorAll('[data-line-reveal]');
          const clarityStagger = claritySection.querySelectorAll('[data-clarity-stagger]');

          const clarityTl = gsap.timeline({
            scrollTrigger: {
              trigger: claritySection,
              start: 'top 76%',
              once: true,
            },
            defaults: { ease: 'power3.out' },
          });

          clarityTl
            .fromTo(
              clarityMask,
              { clipPath: 'inset(12% 0% 12% 0%)' },
              { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.05, ease: 'power3.inOut' },
              0
            )
            .fromTo(
              clarityImg,
              { scale: 1.07 },
              { scale: 1.0, duration: 1.15, ease: 'power2.out' },
              0
            )
            .fromTo(
              clarityLabel,
              { y: 14, opacity: 0 },
              { y: 0, opacity: 1, duration: 0.6 },
              0.12
            )
            .fromTo(
              clarityLines,
              { yPercent: 108 },
              { yPercent: 0, duration: 0.85, stagger: 0.1 },
              0.18
            )
            .fromTo(
              clarityStagger,
              { y: 18, opacity: 0 },
              { y: 0, opacity: 1, duration: 0.72, stagger: 0.09 },
              0.34
            );

          if (clarityImg) {
            gsap.fromTo(
              clarityImg,
              { yPercent: -5 },
              {
                yPercent: 5,
                ease: 'none',
                scrollTrigger: {
                  trigger: claritySection,
                  start: 'top bottom',
                  end: 'bottom top',
                  scrub: 0.7,
                },
              }
            );
          }
        }

        // Section 2: Capabilities — header reveal + Pinned editorial visual story
        const capSection = rootEl.querySelector<HTMLElement>('#capabilities');
        if (capSection) {
          const capLabel = capSection.querySelector('[data-cap-label]');
          const capLines = capSection.querySelectorAll('[data-line-reveal]');
          const capIntro = capSection.querySelector('[data-cap-intro]');

          gsap
            .timeline({
              scrollTrigger: {
                trigger: capSection,
                start: 'top 78%',
                once: true,
              },
              defaults: { ease: 'power3.out' },
            })
            .fromTo(capLabel, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55 }, 0)
            .fromTo(
              capLines,
              { yPercent: 108 },
              { yPercent: 0, duration: 0.82, stagger: 0.09 },
              0.08
            )
            .fromTo(capIntro, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.68 }, 0.22);

          const pinStage = capSection.querySelector<HTMLElement>('[data-capabilities-pin-stage]');
          const storyList = capSection.querySelector<HTMLElement>('[data-capabilities-story-list]');
          const steps = capSection.querySelectorAll<HTMLElement>('[data-capability-step]');

          // Initialize Plate 01 active without fading entire section out
          const initPlates = capSection.querySelectorAll<HTMLElement>('[data-capability-plate]');
          const initCaptions = capSection.querySelectorAll<HTMLElement>('[data-capability-caption]');
          initPlates.forEach((p, i) => gsap.set(p, { opacity: i === 0 ? 1 : 0 }));
          initCaptions.forEach((c, i) => gsap.set(c, { opacity: i === 0 ? 1 : 0 }));
          setCapabilityStepImmediate(0);

          if (pinStage && storyList) {
            ScrollTrigger.create({
              trigger: storyList,
              start: 'top 116px',
              end: () => {
                const travel = storyList.offsetHeight - pinStage.offsetHeight;
                return `+=${Math.max(travel, 80)}`;
              },
              pin: pinStage,
              pinSpacing: false,
              anticipatePin: 1,
              invalidateOnRefresh: true,
            });
          }

          steps.forEach((stepEl, idx) => {
            ScrollTrigger.create({
              trigger: stepEl,
              start: 'top 52%',
              end: 'bottom 52%',
              onToggle: (self) => {
                if (self.isActive) {
                  setCapabilityStepImmediate(idx);
                }
              },
            });
          });
        }

        // Section 3: Designed for Business Owners — synchronized reveal + parallax
        const ownersSection = rootEl.querySelector<HTMLElement>('#designed-for-owners');
        if (ownersSection) {
          const ownersMask = ownersSection.querySelector('[data-owners-image-mask]');
          const ownersImg = ownersSection.querySelector('[data-owners-image]');
          const ownersLabel = ownersSection.querySelector('[data-owners-label]');
          const ownersLines = ownersSection.querySelectorAll('[data-line-reveal]');
          const ownersStagger = ownersSection.querySelectorAll('[data-owners-stagger]');

          gsap
            .timeline({
              scrollTrigger: {
                trigger: ownersSection,
                start: 'top 76%',
                once: true,
              },
              defaults: { ease: 'power3.out' },
            })
            .fromTo(
              ownersMask,
              { clipPath: 'inset(0% 10% 10% 0%)' },
              { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.05, ease: 'power3.inOut' },
              0
            )
            .fromTo(
              ownersImg,
              { scale: 1.06 },
              { scale: 1.0, duration: 1.1, ease: 'power2.out' },
              0
            )
            .fromTo(ownersLabel, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6 }, 0.14)
            .fromTo(
              ownersLines,
              { yPercent: 108 },
              { yPercent: 0, duration: 0.85, stagger: 0.09 },
              0.2
            )
            .fromTo(
              ownersStagger,
              { y: 18, opacity: 0 },
              { y: 0, opacity: 1, duration: 0.7, stagger: 0.08 },
              0.36
            );

          if (ownersImg) {
            gsap.fromTo(
              ownersImg,
              { yPercent: -4 },
              {
                yPercent: 4,
                ease: 'none',
                scrollTrigger: {
                  trigger: ownersSection,
                  start: 'top bottom',
                  end: 'bottom top',
                  scrub: 0.7,
                },
              }
            );
          }
        }

        // Section 4: Final CTA — atmospheric glow + line reveal
        const finalSection = rootEl.querySelector<HTMLElement>('#final-cta');
        if (finalSection) {
          const finalGlow = finalSection.querySelector('[data-final-glow]');
          const finalLines = finalSection.querySelectorAll('[data-line-reveal]');
          const finalStagger = finalSection.querySelectorAll('[data-final-stagger]');

          if (finalGlow) {
            gsap.fromTo(
              finalGlow,
              { scale: 0.9, opacity: 0.45 },
              {
                scale: 1.08,
                opacity: 1,
                ease: 'none',
                scrollTrigger: {
                  trigger: finalSection,
                  start: 'top bottom',
                  end: 'center center',
                  scrub: 0.6,
                },
              }
            );
          }

          gsap
            .timeline({
              scrollTrigger: {
                trigger: finalSection,
                start: 'top 78%',
                once: true,
              },
              defaults: { ease: 'power3.out' },
            })
            .fromTo(
              finalLines,
              { yPercent: 108 },
              { yPercent: 0, duration: 0.82, stagger: 0.09 },
              0.08
            )
            .fromTo(
              finalStagger,
              { y: 16, opacity: 0 },
              { y: 0, opacity: 1, duration: 0.68, stagger: 0.08 },
              0.22
            );
        }
      }
    );

    // MOBILE & TABLET: Lightweight natural scroll reveals, no pinning
    mm.add(
      '(max-width: 1023px) and (prefers-reduced-motion: no-preference)',
      () => {
        setupHeaderAndProgress();

        const heroSection = rootEl.querySelector<HTMLElement>('#hero');
        const heroMedia = rootEl.querySelector<HTMLElement>('[data-hero-media]');
        const heroHeadlineExit = rootEl.querySelector<HTMLElement>('[data-hero-headline-exit]');
        const heroSupportExit = rootEl.querySelector<HTMLElement>('[data-hero-support-exit]');

        if (heroSection && heroMedia) {
          gsap
            .timeline({
              scrollTrigger: {
                trigger: heroSection,
                start: 'top top',
                end: 'bottom top',
                scrub: 0.5,
              },
            })
            .to(heroMedia, { yPercent: 8, ease: 'none' }, 0)
            .to(heroHeadlineExit, { y: -32, opacity: 0.15, ease: 'none' }, 0)
            .to(heroSupportExit, { y: -20, opacity: 0.15, ease: 'none' }, 0.05);
        }

        const revealBlocks = rootEl.querySelectorAll<HTMLElement>('[data-mobile-reveal]');
        revealBlocks.forEach((block) => {
          gsap.fromTo(
            block,
            { y: 16, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.62,
              ease: 'power2.out',
              scrollTrigger: {
                trigger: block,
                start: 'top 86%',
                once: true,
              },
            }
          );
        });
      }
    );

    // REDUCED MOTION: Keep scroll progress bar, header scroll state, active section markers; zero transforms/scrubbing
    mm.add('(prefers-reduced-motion: reduce)', () => {
      setupHeaderAndProgress();
      onActiveCapabilityChange(0);
      rootEl.querySelectorAll<HTMLElement>('[data-capability-step]').forEach((card) => {
        gsap.set(card, { opacity: 1, x: 0 });
      });
      rootEl.querySelectorAll<HTMLElement>('[data-capability-plate]').forEach((p, i) => {
        gsap.set(p, { opacity: i === 0 ? 1 : 0 });
      });
      rootEl.querySelectorAll<HTMLElement>('[data-capability-caption]').forEach((c, i) => {
        gsap.set(c, { opacity: i === 0 ? 1 : 0, y: 0 });
      });
    });

    // Refresh ScrollTrigger once all imagery finishes layout measurement
    const refreshId = window.setTimeout(() => ScrollTrigger.refresh(), 180);

    return () => {
      window.clearTimeout(refreshId);
      mm.revert();
    };
  }, [rootRef, sectionIds, onActiveSectionChange, onActiveCapabilityChange]);
}
