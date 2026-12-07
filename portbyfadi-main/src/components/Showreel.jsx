import { useRef, useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useLang } from '../context/LanguageContext';

function useInView(ref) {
    const [isInView, setIsInView] = useState(false);
    useEffect(() => {
        if (!ref.current) return;
        const observer = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) {
                setIsInView(true);
                observer.unobserve(entry.target);
            }
        }, { threshold: 0.2 });
        observer.observe(ref.current);
        return () => observer.disconnect();
    }, [ref]);
    return isInView;
}

const SHOWREEL_OPTIONS = {
    defaultMode: 'scroll', // 'scroll' | 'grid'
    defaultAutoScroll: true,
};

const showreels = [
    { id: 1, src: '/videos/iyed1.mp4', title: 'Interview Post' },
    { id: 2, src: '/videos/iyed2.mp4', title: 'Creative Edit' },
    { id: 3, src: '/videos/iyed3.mp4', title: 'Motion Graphic' },
    { id: 4, src: '/videos/iyed4.mp4', title: 'Interview Pt'   },
    { id: 5, src: '/videos/iyed5.mp4', title: 'Interview Post' }
];

export default function Showreel() {
    const { t } = useLang();
    const sectionRef = useRef(null);
    const viewportRef = useRef(null);
    const firstSetRef = useRef(null);
    const isInView = useInView(sectionRef);

    // Track view mode, auto-scroll option, and active playing video
    const [viewMode, setViewMode] = useState(SHOWREEL_OPTIONS.defaultMode);
    const [autoScroll, setAutoScroll] = useState(SHOWREEL_OPTIONS.defaultAutoScroll);
    const [playingKey, setPlayingKey] = useState(null);
    const [isHovered, setIsHovered] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const videoRefs = useRef({});
    const virtualPosRef = useRef(0);
    const dragRef = useRef({ active: false, startX: 0, startScroll: 0, moved: false });

    const pauseAllVideos = () => {
        Object.values(videoRefs.current).forEach(vid => {
            if (vid && !vid.paused) {
                vid.pause();
            }
        });
        setPlayingKey(null);
    };

    const handleModeChange = (mode) => {
        if (mode === viewMode) return;
        pauseAllVideos();
        setViewMode(mode);
    };

    const handleAutoScrollToggle = () => {
        pauseAllVideos();
        setAutoScroll(prev => !prev);
    };

    const handlePlay = (itemKey, e) => {
        e.stopPropagation();
        if (dragRef.current.moved) {
            dragRef.current.moved = false;
            return;
        }
        const video = videoRefs.current[itemKey];
        if (!video) return;

        if (playingKey === itemKey) {
            video.pause();
            setPlayingKey(null);
        } else {
            Object.entries(videoRefs.current).forEach(([key, vid]) => {
                if (key !== itemKey && vid && !vid.paused) {
                    vid.pause();
                }
            });
            video.play();
            setPlayingKey(itemKey);
        }
    };

    const wrapScroll = () => {
        if (viewMode !== 'scroll' || !autoScroll) return;
        const viewport = viewportRef.current;
        const firstSet = firstSetRef.current;
        if (!viewport || !firstSet) return;
        const halfWidth = firstSet.offsetWidth;
        if (halfWidth <= 0 || halfWidth <= viewport.clientWidth) return;

        if (viewport.scrollLeft <= 1) {
            viewport.scrollLeft += halfWidth;
            virtualPosRef.current = viewport.scrollLeft;
        } else if (viewport.scrollLeft >= halfWidth * 2 - viewport.clientWidth - 1) {
            viewport.scrollLeft -= halfWidth;
            virtualPosRef.current = viewport.scrollLeft;
        }
    };

    // Initialize scroll offset at the start of the second set when auto-scroll loop is enabled
    useEffect(() => {
        if (viewMode !== 'scroll') return;
        const viewport = viewportRef.current;
        const firstSet = firstSetRef.current;
        if (!viewport || !firstSet) return;

        const initScroll = () => {
            if (!autoScroll) {
                virtualPosRef.current = viewport.scrollLeft;
                return;
            }
            const halfWidth = firstSet.offsetWidth;
            if (halfWidth > viewport.clientWidth && viewport.scrollLeft === 0) {
                viewport.scrollLeft = halfWidth;
                virtualPosRef.current = halfWidth;
            }
        };

        initScroll();
        const ro = new ResizeObserver(initScroll);
        ro.observe(firstSet);
        return () => ro.disconnect();
    }, [viewMode, autoScroll]);

    // Auto-scroll smoothly from left to right (pauses on hover, drag, or active playback)
    useEffect(() => {
        if (viewMode !== 'scroll' || !autoScroll) return;
        const viewport = viewportRef.current;
        const firstSet = firstSetRef.current;
        if (!viewport || !firstSet) return;

        let rafId;
        let lastTime = performance.now();
        const speedPxPerSec = 55;

        const tick = (now) => {
            const dt = Math.min((now - lastTime) / 1000, 0.05);
            lastTime = now;

            const halfWidth = firstSet.offsetWidth;
            const paused = isHovered || isDragging || playingKey !== null || halfWidth <= viewport.clientWidth;

            if (!paused) {
                let nextPos = virtualPosRef.current - speedPxPerSec * dt;
                if (nextPos <= 1) {
                    nextPos += halfWidth;
                }
                virtualPosRef.current = nextPos;
                viewport.scrollLeft = nextPos;
            } else {
                virtualPosRef.current = viewport.scrollLeft;
            }

            rafId = requestAnimationFrame(tick);
        };

        rafId = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(rafId);
    }, [viewMode, autoScroll, isHovered, isDragging, playingKey]);

    const handlePointerDown = (e) => {
        if (viewMode !== 'scroll' || e.pointerType !== 'mouse' || e.button !== 0) return;
        const viewport = viewportRef.current;
        if (!viewport) return;
        dragRef.current = {
            active: true,
            startX: e.clientX,
            startScroll: viewport.scrollLeft,
            moved: false,
        };
        setIsDragging(true);
    };

    const handlePointerMove = (e) => {
        if (!dragRef.current.active) return;
        const viewport = viewportRef.current;
        if (!viewport) return;
        const dx = e.clientX - dragRef.current.startX;
        if (Math.abs(dx) > 5) {
            dragRef.current.moved = true;
        }
        viewport.scrollLeft = dragRef.current.startScroll - dx;
        wrapScroll();
        virtualPosRef.current = viewport.scrollLeft;
    };

    const stopDragging = () => {
        if (!dragRef.current.active) return;
        dragRef.current.active = false;
        setIsDragging(false);
    };

    const scrollByStep = (direction) => {
        const viewport = viewportRef.current;
        const firstSet = firstSetRef.current;
        if (!viewport) return;
        pauseAllVideos();
        const step = Math.min(viewport.clientWidth * 0.75, 420);
        const halfWidth = firstSet ? firstSet.offsetWidth : 0;
        if (autoScroll && halfWidth > viewport.clientWidth) {
            if (direction < 0 && viewport.scrollLeft < step) {
                viewport.scrollLeft += halfWidth;
            } else if (direction > 0 && viewport.scrollLeft + viewport.clientWidth + step > halfWidth * 2) {
                viewport.scrollLeft -= halfWidth;
            }
        }
        viewport.scrollBy({ left: direction * step, behavior: 'smooth' });
    };

    const renderCard = (reel, copyIdx, i) => {
        const itemKey = `${copyIdx}-${reel.id}`;
        const isPlaying = playingKey === itemKey;
        return (
            <motion.div
                key={itemKey}
                className="showreel__wrapper"
                initial={{ opacity: 0, y: 40, scale: 0.95 }}
                animate={isInView ? { opacity: 1, y: 0, scale: 1 } : {}}
                transition={{ duration: 0.8, delay: 0.1 * i, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => handlePlay(itemKey, e)}
            >
                <video
                    ref={el => videoRefs.current[itemKey] = el}
                    className="showreel__video"
                    src={reel.src}
                    muted
                    loop
                    playsInline
                    preload="metadata"
                    style={{ opacity: isPlaying ? 1 : 0.6 }}
                />
                {!isPlaying && (
                    <div className="showreel__overlay">
                        <button className="showreel__play" aria-label="Play showreel">
                            <svg viewBox="0 0 24 24">
                                <polygon points="5,3 19,12 5,21" />
                            </svg>
                        </button>
                        <span className="showreel__label">{t.showreel.play}</span>
                    </div>
                )}
            </motion.div>
        );
    };

    return (
        <section className="showreel" id="showreel" ref={sectionRef}>
            <motion.div
                className="section-header showreel__header"
                initial={{ opacity: 0, y: 30 }}
                animate={isInView ? { opacity: 1, y: 0 } : {}}
                transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            >
                <div>
                    <p className="section-header__label">{t.showreel.label}</p>
                    <h2 className="section-header__title">{t.showreel.title}</h2>
                </div>
                <div className="showreel__controls">
                    <div className="showreel__mode-toggle" role="group" aria-label="Showreel layout">
                        <button
                            type="button"
                            className={`showreel__option-btn ${viewMode === 'scroll' ? 'showreel__option-btn--active' : ''}`}
                            onClick={() => handleModeChange('scroll')}
                        >
                            Scroll
                        </button>
                        <button
                            type="button"
                            className={`showreel__option-btn ${viewMode === 'grid' ? 'showreel__option-btn--active' : ''}`}
                            onClick={() => handleModeChange('grid')}
                        >
                            Grid
                        </button>
                    </div>
                    {viewMode === 'scroll' && (
                        <>
                            <button
                                type="button"
                                className={`showreel__option-btn ${autoScroll ? 'showreel__option-btn--active' : ''}`}
                                onClick={handleAutoScrollToggle}
                                aria-pressed={autoScroll}
                            >
                                {autoScroll ? 'Auto: On' : 'Auto: Off'}
                            </button>
                            <button
                                type="button"
                                className="showreel__nav-btn"
                                onClick={() => scrollByStep(-1)}
                                aria-label="Scroll reels left"
                            >
                                &#8592;
                            </button>
                            <button
                                type="button"
                                className="showreel__nav-btn"
                                onClick={() => scrollByStep(1)}
                                aria-label="Scroll reels right"
                            >
                                &#8594;
                            </button>
                        </>
                    )}
                </div>
            </motion.div>

            {viewMode === 'grid' ? (
                <div className="showreel__grid">
                    {showreels.map((reel, i) => renderCard(reel, 'grid', i))}
                </div>
            ) : (
                <div
                    className="showreel__carousel"
                    onMouseEnter={() => setIsHovered(true)}
                    onMouseLeave={() => {
                        setIsHovered(false);
                        stopDragging();
                    }}
                >
                    <div
                        className={`showreel__viewport ${isDragging ? 'showreel__viewport--dragging' : ''}`}
                        ref={viewportRef}
                        onScroll={wrapScroll}
                        onTouchStart={() => setIsHovered(true)}
                        onTouchEnd={() => setIsHovered(false)}
                        onPointerDown={handlePointerDown}
                        onPointerMove={handlePointerMove}
                        onPointerUp={stopDragging}
                        onPointerCancel={stopDragging}
                    >
                        <div className="showreel__track">
                            <div
                                className={`showreel__set ${autoScroll ? '' : 'showreel__set--single'}`}
                                ref={firstSetRef}
                            >
                                {showreels.map((reel, i) => renderCard(reel, 0, i))}
                            </div>
                            {autoScroll && (
                                <div className="showreel__set" aria-hidden="true">
                                    {showreels.map((reel, i) => renderCard(reel, 1, i))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
}
