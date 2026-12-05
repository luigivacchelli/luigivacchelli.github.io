(() => {
    "use strict";
    
    // --- 1. CACHE DOM ELEMENTS ---
    const preloader         = document.getElementById('preloader');
    const preloaderContent  = document.querySelector('.preloader-content');
    const pageHeader        = document.querySelector('.page-header');
    const mainContainer     = document.querySelector('.container');
    const webcamVideo       = document.getElementById('webcam');
    const webcamContainer   = document.querySelector('.webcam-container');
    // The About portrait has a separate high-resolution upgrade path.
    const galleryImages     = document.querySelectorAll('main .media-link img');
    const i18nElements      = document.querySelectorAll('[data-i18n-key]');
    const headerLeft        = document.querySelector('.header-left');
    const homeTrigger       = document.getElementById('home-trigger');
    const archiveTrigger    = document.getElementById('archive-trigger');
    const archiveView       = document.getElementById('archive-view');
    const aboutTrigger      = document.getElementById('about-trigger');
    const aboutOverlay      = document.getElementById('about-overlay');
    const aboutBackground   = document.getElementById('about-background');
    const easterEggLayer    = document.getElementById('easter-egg-layer');
    let webcamStream = null;
    let webcamRequestPending = false;
    let webcamRequestVersion = 0;
    let webcamPermissionGranted = false;
    let initialWebcamRequestStarted = false;
    let initialWebcamAccessReady = false;
    let pageIsLeaving = false;
    let previouslyFocusedElement = null;
    let cancelAboutHeaderFeedback = () => {};
    const loadingStartedAt = performance.now();
    
    // --- DICTIONARY FOR TRANSLATIONS ---
    const translations = {
        'en': {
            documentTitle:          "Luigi Vacchelli | Director and Photographer",
            metaDescription:        "Luigi Vacchelli is a director and photographer based in Rome, Italy. Explore his photography and film work.",
            welcomeMessage:         `This site uses your webcam to enhance the experience. <br> Please don't be shy!`,
            archiveLink:            "archive",
            archiveOpen:            "Open the archive",
            homeLink:               "Return to the main page",
            archiveImageLabel:      "Open {title}",
            archiveCogLabel:        "Cog",
            archiveDolphinLabel:    "Dolphins",
            viewerPrevious:         "Previous work",
            viewerNext:             "Next work",
            aboutLink:              "whoami",
            aboutOpen:              "Open About Me",
            aboutDialog:            "About Luigi Vacchelli",
            archiveDialog:          "Portfolio archive",
            archiveViewer:          "Enlarged archive item",
            galleryNext:            "Show next gallery image",
            colorCycle:             "Change the graphic color",
            carouselName:           "Photograph carousel",
            carouselSlideStatus:    "Image {index} of {total}",
            poolPlay:               "Play pool video with sound",
            dolphinToggle:          "Toggle pixelated dolphin video",
            ballsToggle:            "Play or pause juggling animation",
            easterEggLeftHeader:    "what are you doing up so late?",
            easterEggRightHeader:   "go to sleep!",
            aboutBio:               `Director and photographer, born in '98. I live in Rome, but my heart is in Genoa. <br> I work on short films, photographic projects and international film productions. <br> Also, there's a good chance I'll beat you at <a href="https://www.chess.com/member/lksmrkds" target="_blank" rel="noopener noreferrer">chess</a>.`,
            copyright:              "© 2026 Luigi Vacchelli. All rights reserved."
        },
        'it': {
            documentTitle:          "Luigi Vacchelli | Regista e Fotografo",
            metaDescription:        "Luigi Vacchelli, regista e fotografo genovese trapiantato a Roma. Nel mio portfolio troverete una collezione di fotografie e riprese video.",
            welcomeMessage:         `Questo sito richiede l'accesso alla webcam per essere più bello.<br> Non fate i timidi!`,
            archiveLink:            "archivio",
            archiveOpen:            "Apri l'archivio",
            homeLink:               "Torna alla pagina principale",
            archiveImageLabel:      "Apri {title}",
            archiveCogLabel:        "Cog",
            archiveDolphinLabel:    "Delfini",
            viewerPrevious:         "Opera precedente",
            viewerNext:             "Opera successiva",
            aboutLink:              "chisono",
            aboutOpen:              "Apri Chi Sono",
            aboutDialog:            "Chi sono Luigi Vacchelli",
            archiveDialog:          "Archivio del portfolio",
            archiveViewer:          "Contenuto ingrandito dell'archivio",
            galleryNext:            "Mostra l'immagine successiva",
            colorCycle:             "Cambia il colore dell'elemento grafico",
            carouselName:           "Carosello fotografico",
            carouselSlideStatus:    "Immagine {index} di {total}",
            poolPlay:               "Riproduci il video del biliardo con audio",
            dolphinToggle:          "Attiva o disattiva l'effetto pixelato sui delfini",
            ballsToggle:            "Riproduci o metti in pausa l'animazione delle palline",
            easterEggLeftHeader:    "cosa ci fai ancora in piedi?",
            easterEggRightHeader:   "corri a letto!",
            aboutBio:               `Regista e fotografo, classe '98. Vivo a Roma, ma ho lasciato il cuore a Genova. <br> Lavoro a cortometraggi, progetti fotografici e produzioni cinematografiche internazionali. <br> Inoltre, ci sono buone probabilità che ti batta a <a href="https://www.chess.com/member/lksmrkds" target="_blank" rel="noopener noreferrer">scacchi</a>.`,
            copyright:              "© 2026 Luigi Vacchelli. Tutti i diritti riservati."
        }
    };

    // Use the primary language subtag, regardless of its casing.
    function getLanguage() {
        return navigator.language.substring(0, 2).toLowerCase() === 'it' ? 'it' : 'en';
    }
    
    // --- FUNCTION DEFINITIONS ---
    function openOverlay() {
        if (!aboutOverlay || aboutOverlay.classList.contains('is-open')) return;
        previouslyFocusedElement = document.activeElement;
        aboutOverlay.inert = false;
        aboutOverlay.removeAttribute('inert');
        aboutOverlay.setAttribute('aria-hidden', 'false');
        aboutOverlay.classList.add('is-open');
        document.documentElement.classList.add('overlay-active');
        requestAnimationFrame(() => aboutOverlay.focus({ preventScroll: true }));
        upgradeOverlayImage();
    }
    
    function closeOverlay() {
        if (!aboutOverlay || !aboutOverlay.classList.contains('is-open')) return;
        cancelAboutHeaderFeedback();
        aboutOverlay.classList.remove('is-open');
        aboutOverlay.setAttribute('aria-hidden', 'true');
        aboutOverlay.inert = true;
        aboutOverlay.setAttribute('inert', '');
        document.documentElement.classList.remove('overlay-active');
        if (previouslyFocusedElement instanceof HTMLElement) {
            previouslyFocusedElement.focus({ preventScroll: true });
        }
        previouslyFocusedElement = null;
        // Keep capture active while the portfolio page remains visible.
    }
    
    function translatePage() {
        const language = getLanguage();
        document.documentElement.lang = language;
        document.title = translations[language].documentTitle;
        document.querySelector('meta[name="description"]')?.setAttribute('content', translations[language].metaDescription);
        i18nElements.forEach(element => {
            const key         = element.dataset.i18nKey;
            const translation = translations[language][key];
            if (translation !== undefined) {
                element.innerHTML = translation;
            }
        });
        document.querySelectorAll('[data-i18n-aria-label]').forEach(element => {
            const translation = translations[language][element.dataset.i18nAriaLabel];
            if (translation !== undefined) element.setAttribute('aria-label', translation);
        });
    }
    
    function requestWebcamAccess({ allowPrompt = false } = {}) {
        if (!webcamVideo || !webcamContainer || webcamRequestPending || document.hidden || pageIsLeaving) return;
        if (!allowPrompt && !webcamPermissionGranted) return;
        webcamContainer.style.removeProperty('display');
        if (webcamStream?.getVideoTracks().some(track => track.readyState === 'live')) {
            if (webcamVideo.srcObject !== webcamStream) webcamVideo.srcObject = webcamStream;
            webcamVideo.play().catch(() => {});
            return;
        }
        webcamStream = null;
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            webcamContainer.style.display = 'none';
            return;
        }
        webcamRequestPending = true;
        const requestVersion = webcamRequestVersion;
        navigator.mediaDevices.getUserMedia({ video: true })
            .then(stream => {
                webcamRequestPending = false;
                webcamPermissionGranted = true;
                if (pageIsLeaving || document.hidden || requestVersion !== webcamRequestVersion) {
                    stream.getTracks().forEach(track => track.stop());
                    if (!pageIsLeaving && !document.hidden && webcamPermissionGranted) {
                        requestAnimationFrame(() => requestWebcamAccess());
                    }
                    return;
                }
                webcamStream = stream;
                webcamVideo.srcObject = stream;
                webcamVideo.play().catch(() => {});
                stream.getVideoTracks().forEach(track => {
                    track.addEventListener('ended', () => {
                        if (webcamStream !== stream) return;
                        webcamStream = null;
                        webcamVideo.srcObject = null;
                        webcamContainer.style.display = 'none';
                    }, { once: true });
                });
            })
            .catch(() => {
                webcamRequestPending = false;
                webcamPermissionGranted = false;
                webcamContainer.style.display = 'none';
            });
    }

    function stopWebcam() {
        webcamRequestVersion++;
        if (webcamStream) {
            webcamStream.getTracks().forEach(track => track.stop());
            webcamStream = null;
        }
        if (webcamVideo) webcamVideo.srcObject = null;
    }

    function requestInitialWebcamAccess() {
        if (!initialWebcamAccessReady || initialWebcamRequestStarted || document.hidden || pageIsLeaving) return;
        initialWebcamRequestStarted = true;
        requestWebcamAccess({ allowPrompt: true });
    }

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            stopWebcam();
        } else if (!initialWebcamRequestStarted) {
            requestInitialWebcamAccess();
        } else if (webcamPermissionGranted) {
            requestWebcamAccess();
        }
    });

    function setupArchive() {
        if (!archiveTrigger || !archiveView || !mainContainer) return;

        const archiveGrid = document.getElementById('archive-grid');
        const archiveViewer = document.getElementById('archive-viewer');
        const archiveViewerMedia = document.getElementById('archive-viewer-media');
        const previousButton = document.getElementById('archive-hit-left');
        const nextButton = document.getElementById('archive-hit-right');
        if (!archiveGrid || !archiveViewer || !archiveViewerMedia || !previousButton || !nextButton) return;

        const items = [];
        let currentIndex = -1;
        let focusBeforeArchive = null;
        let videosPlayingBeforeArchive = [];
        let viewerClosePending = false;
        let transitionAnchor = null;
        let archiveAssemblyTimer = 0;
        let archiveAssemblyEntries = [];
        let archiveExitTimer = 0;
        let homeReturnAssemblyTimer = 0;
        let homeReturnAssemblyEntries = [];
        let archiveOpening = false;
        let archiveDataReadyResolve;
        const archiveDataReady = new Promise(resolve => { archiveDataReadyResolve = resolve; });
        const archiveImagePreloadStates = new WeakMap();
        const archiveImagePreloadTasks = new Map();
        const archiveImagePreloadQueue = [];
        let activeArchiveImagePreloads = 0;
        let archiveHoverTimer = 0;
        let archiveHoveredEntry = null;

        function preloadArchiveImage(item, priority = 0) {
            if (item?.type !== 'image' || !item.fullSrc || item.fullSrc === item.preview) {
                return Promise.resolve(false);
            }
            if (archiveImagePreloadStates.get(item) === 'ready') return Promise.resolve(true);

            let task = archiveImagePreloadTasks.get(item);
            if (task) {
                if (priority > task.priority) {
                    task.priority = priority;
                    if (task.image) task.image.fetchPriority = priority ? 'high' : 'low';
                    archiveImagePreloadQueue.sort((a, b) => b.priority - a.priority);
                }
                return task.promise;
            }

            task = { item, priority, image: null, resolve: null };
            task.promise = new Promise(resolve => { task.resolve = resolve; });
            archiveImagePreloadTasks.set(item, task);
            archiveImagePreloadQueue.push(task);
            archiveImagePreloadQueue.sort((a, b) => b.priority - a.priority);
            processArchiveImagePreloadQueue();
            return task.promise;
        }

        function processArchiveImagePreloadQueue() {
            while (archiveImagePreloadQueue.length) {
                const task = archiveImagePreloadQueue[0];
                const concurrencyLimit = task.priority >= 2 ? 3 : 2;
                if (activeArchiveImagePreloads >= concurrencyLimit) return;
                archiveImagePreloadQueue.shift();
                activeArchiveImagePreloads++;
                archiveImagePreloadStates.set(task.item, 'loading');

                const image = new Image();
                task.image = image;
                image.decoding = 'async';
                image.fetchPriority = task.priority ? 'high' : 'low';
                image.src = task.item.fullSrc;
                image.decode().then(() => {
                    archiveImagePreloadStates.set(task.item, 'ready');
                    finishArchiveImagePreload(task, true);
                }).catch(() => finishArchiveImagePreload(task, false));
            }
        }

        function finishArchiveImagePreload(task, ready) {
            archiveImagePreloadTasks.delete(task.item);
            activeArchiveImagePreloads--;
            task.resolve(ready);
            processArchiveImagePreloadQueue();
        }

        const splitList = value => value ? value.split(',').map(path => path.trim()).filter(Boolean) : [];
        const getVideoSource = video => {
            const source = video.querySelector('source');
            return video.dataset.src || video.getAttribute('src') || source?.dataset.src || source?.getAttribute('src') || '';
        };
        const titleForPath = path => {
            const name = path.split('/').pop().replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
            return name.charAt(0).toUpperCase() + name.slice(1);
        };

        function addImage(src, hiresSrc, alt, width, height, homeElement = null) {
            if (!src) return;
            items.push({
                type: 'image',
                title: alt || `Image ${items.length + 1}`,
                preview: src,
                fullSrc: hiresSrc || src,
                width: Number(width) || 4,
                height: Number(height) || 3,
                homeElement
            });
        }

        function addVideo(video, options = {}) {
            const variants = options.variants || [{ src: getVideoSource(video), labelKey: null }];
            if (!variants[0]?.src) return;
            const mediaTile = video.closest('.media-link');
            const associatedImage = mediaTile?.matches('.carousel-container') ? null : mediaTile?.querySelector('img');
            items.push({
                type: 'video',
                title: options.title || video.getAttribute('aria-label') || titleForPath(variants[0].src),
                titleKey: options.titleKey || null,
                preview: options.preview || video.getAttribute('poster') || associatedImage?.getAttribute('src') || '',
                variants,
                width: Number(video.getAttribute('width')) || Number(associatedImage?.getAttribute('width')) || 16,
                height: Number(video.getAttribute('height')) || Number(associatedImage?.getAttribute('height')) || 9,
                hasAudio: video.classList.contains('pool-video'),
                loop: video.loop,
                homeElement: options.homeElement || video
            });
        }

        function addImageAndGallery(image) {
            const alt = image.getAttribute('alt') || '';
            const loresGallery = splitList(image.dataset.gallery);
            const hiresGallery = splitList(image.dataset.hiresGallery);
            addImage(image.getAttribute('src'), image.dataset.hiresSrc, alt, image.width, image.height, image);
            if (image.getAttribute('src')?.startsWith('pictures/peter/')) return;
            loresGallery.forEach((src, index) => {
                addImage(src, hiresGallery[index], `${alt} (${index + 2})`, image.width, image.height);
            });
        }

        mainContainer.querySelectorAll('.media-link').forEach(tile => {
            if (tile.matches('.carousel-container')) return;

            if (tile.matches('.color-blend')) return;

            if (tile.matches('#dolphin-toggle')) {
                const normalVideo = tile.querySelector('.video-normal');
                if (normalVideo) addVideo(normalVideo, {
                    titleKey: 'archiveDolphinLabel',
                    preview: normalVideo.getAttribute('poster'),
                    homeElement: tile
                });
                return;
            }

            if (tile.matches('#pool-animation, .interactive-balls-container')) {
                const image = tile.querySelector('img');
                if (image) addImageAndGallery(image);
                return;
            }

            tile.querySelectorAll('img').forEach(addImageAndGallery);
            tile.querySelectorAll('video').forEach(video => addVideo(video));
        });

        const language = getLanguage();
        const dictionary = translations[language];
        const archiveImageLabel = dictionary.archiveImageLabel;
        const archiveImageObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                archiveImageObserver.unobserve(entry.target);
                preloadArchiveImage(items[Number(entry.target.dataset.archiveIndex)], 0);
            });
        }, { root: archiveGrid, rootMargin: '240px 0px' }) : null;

        function observeArchiveImage(entry, item) {
            if (item.type === 'image') archiveImageObserver?.observe(entry);
        }

        function archiveItemFromTarget(target) {
            const entry = target.closest('.archive-entry');
            return entry ? { entry, item: items[Number(entry.dataset.archiveIndex)] } : null;
        }

        function renderGrid() {
            items.forEach((item, index) => {
                let entry = archiveGrid.querySelector(`.archive-entry[data-archive-index="${index}"]`);
                if (entry) {
                    const thumbnailSource = item.thumbnail || item.preview;
                    const currentImage = entry.querySelector('.archive-thumb');
                    if (thumbnailSource && (!currentImage || currentImage.getAttribute('src') !== thumbnailSource)) {
                        const button = entry.querySelector('.archive-item');
                        const image = document.createElement('img');
                        image.className = 'archive-thumb archive-visual';
                        image.src = thumbnailSource;
                        image.alt = '';
                        image.loading = 'eager';
                        image.decoding = 'async';
                        image.fetchPriority = 'low';
                        image.width = 480;
                        image.height = 320;
                        button.replaceChildren(image);
                    }
                    observeArchiveImage(entry, item);
                    return;
                }

                entry = document.createElement('div');
                entry.className = 'archive-entry';
                entry.dataset.archiveIndex = String(index);
                entry.setAttribute('role', 'listitem');

                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'archive-item';
                button.dataset.archiveIndex = String(index);
                const title = item.titleKey ? dictionary[item.titleKey] : item.title;
                button.setAttribute('aria-label', archiveImageLabel.replace('{title}', title));

                const thumbnailSource = item.thumbnail || item.preview;
                if (thumbnailSource) {
                    const image = document.createElement('img');
                    image.className = 'archive-thumb archive-visual';
                    image.src = thumbnailSource;
                    image.alt = '';
                    image.loading = 'eager';
                    image.decoding = 'async';
                    image.fetchPriority = 'low';
                    image.width = 480;
                    image.height = 320;
                    button.append(image);
                } else {
                    const placeholder = document.createElement('span');
                    placeholder.className = 'archive-video-placeholder archive-visual';
                    placeholder.textContent = item.type === 'video' ? 'video' : title;
                    button.append(placeholder);
                }

                entry.append(button);
                archiveGrid.append(entry);
                observeArchiveImage(entry, item);
            });
        }

        archiveGrid.addEventListener('pointerover', event => {
            if (event.pointerType === 'touch') return;
            const target = archiveItemFromTarget(event.target);
            if (!target || target.entry.contains(event.relatedTarget)) return;
            archiveHoveredEntry = target.entry;
            window.clearTimeout(archiveHoverTimer);
            archiveHoverTimer = window.setTimeout(() => {
                if (archiveHoveredEntry === target.entry) preloadArchiveImage(target.item, 1);
            }, 120);
        });
        archiveGrid.addEventListener('pointerout', event => {
            const target = archiveItemFromTarget(event.target);
            if (!target || target.entry.contains(event.relatedTarget)) return;
            if (archiveHoveredEntry === target.entry) {
                archiveHoveredEntry = null;
                window.clearTimeout(archiveHoverTimer);
            }
        });
        archiveGrid.addEventListener('focusin', event => {
            const target = archiveItemFromTarget(event.target);
            if (target) preloadArchiveImage(target.item, 2);
        });
        archiveGrid.addEventListener('pointerdown', event => {
            const target = archiveItemFromTarget(event.target);
            if (target) preloadArchiveImage(target.item, 2);
        });

        fetch(new URL('archive-media.json', document.baseURI))
            .then(response => {
                if (!response.ok) throw new Error(`Archive media manifest returned ${response.status}`);
                return response.json();
            })
            .then(manifest => {
                (manifest.images || []).forEach(asset => {
                    const existing = items.find(item => item.type === 'image' &&
                        (item.fullSrc === asset.fullSrc || (asset.preview && item.preview === asset.preview)));
                    if (existing) {
                        if (!existing.preview && asset.preview) existing.preview = asset.preview;
                        existing.thumbnail = asset.thumbnail || existing.thumbnail || '';
                        return;
                    }
                    items.push({
                        type: 'image',
                        title: asset.title || titleForPath(asset.fullSrc),
                        preview: asset.preview || '',
                        thumbnail: asset.thumbnail || '',
                        fullSrc: asset.fullSrc,
                        width: Number(asset.width) || 4,
                        height: Number(asset.height) || 3
                    });
                });

                (manifest.videos || []).forEach(asset => {
                    const existing = items.find(item => item.type === 'video' &&
                        item.variants.some(variant => variant.src === asset.src));
                    if (existing) {
                        const variant = existing.variants.find(entry => entry.src === asset.src);
                        variant.fullSrc = asset.fullSrc || asset.src;
                        if (!existing.preview && asset.preview) existing.preview = asset.preview;
                        existing.thumbnail = asset.thumbnail || existing.thumbnail || '';
                        return;
                    }
                    items.push({
                        type: 'video',
                        title: asset.title || titleForPath(asset.src),
                        preview: asset.preview || '',
                        thumbnail: asset.thumbnail || '',
                        variants: [{ src: asset.src, fullSrc: asset.fullSrc || asset.src, labelKey: null }],
                        width: Number(asset.width) || 16,
                        height: Number(asset.height) || 9,
                        hasAudio: Boolean(asset.hasAudio),
                        loop: true
                    });
                });
                const colorBlend = mainContainer.querySelector('.color-blend');
                const colorBlendVideo = colorBlend?.querySelector('video');
                const colorBlendItem = items.find(item => item.type === 'video' &&
                    item.preview && item.preview === colorBlendVideo?.getAttribute('poster'));
                if (colorBlendItem) colorBlendItem.homeElement = colorBlend;
                renderGrid();
                archiveDataReadyResolve();
            })
            .catch(error => {
                console.warn('Portfolio archive media list could not be loaded.', error);
                renderGrid();
                archiveDataReadyResolve();
            });

        function archiveIsOpen() {
            return archiveView.classList.contains('is-open');
        }

        function viewerIsOpen() {
            return archiveViewer.classList.contains('is-open');
        }

        function normalizedUrl(path) {
            if (!path) return '';
            try {
                return new URL(path, document.baseURI).href;
            } catch {
                return '';
            }
        }

        function itemMatchesHomeElement(item) {
            const element = item.homeElement;
            if (!element) return false;
            if (element.id === 'dolphin-toggle' && element.classList.contains('is-pixelated')) return false;

            const media = [
                ...(element.matches('img, video') ? [element] : []),
                ...element.querySelectorAll('img, video')
            ];
            if (item.type === 'image') {
                const expected = new Set([item.preview, item.fullSrc].map(normalizedUrl).filter(Boolean));
                return media.some(node => node instanceof HTMLImageElement &&
                    [node.currentSrc, node.src].some(source => expected.has(normalizedUrl(source))));
            }

            const expected = new Set(item.variants.flatMap(variant => [variant.src, variant.fullSrc])
                .map(normalizedUrl).filter(Boolean));
            const preview = normalizedUrl(item.preview);
            return media.some(node => node instanceof HTMLVideoElement && (
                expected.has(normalizedUrl(getVideoSource(node))) ||
                (preview && normalizedUrl(node.poster) === preview)
            ));
        }

        function fullyVisible(element) {
            if (!element || !element.isConnected) return false;
            const rect = element.getBoundingClientRect();
            const headerBottom = pageHeader?.getBoundingClientRect().bottom || 0;
            const style = getComputedStyle(element);
            return style.display !== 'none' && style.visibility !== 'hidden' &&
                Number(style.opacity) > 0.05 && rect.width > 0 && rect.height > 0 &&
                rect.left >= 0 && rect.right <= window.innerWidth &&
                rect.top >= headerBottom && rect.bottom <= window.innerHeight;
        }

        function visibleArchiveVisual(entry) {
            const visual = entry?.querySelector('.archive-visual');
            if (!visual) return false;
            const rect = visual.getBoundingClientRect();
            const gridRect = archiveGrid.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0 &&
                rect.left >= gridRect.left && rect.right <= gridRect.right &&
                rect.top >= gridRect.top && rect.bottom <= gridRect.bottom &&
                rect.top >= (pageHeader?.getBoundingClientRect().bottom || 0) &&
                rect.bottom <= window.innerHeight;
        }

        function positionArchiveItemForClose(button) {
            const entry = button?.closest('.archive-entry');
            if (!entry || visibleArchiveVisual(entry)) return;

            const visualRect = entry.querySelector('.archive-visual')?.getBoundingClientRect();
            const gridRect = archiveGrid.getBoundingClientRect();
            if (!visualRect || !archiveGrid.clientHeight) return;

            const offset = visualRect.top + visualRect.height / 2 - (gridRect.top + archiveGrid.clientHeight / 2);
            const destination = Math.max(0, Math.min(
                archiveGrid.scrollHeight - archiveGrid.clientHeight,
                archiveGrid.scrollTop + offset
            ));
            if (Math.abs(destination - archiveGrid.scrollTop) < 1) return;

            // Move the grid under the still-open viewer; the scroll and image flight paint together.
            archiveGrid.scrollTop = destination;
        }

        function centerHomeElementForReturn(element) {
            if (!(element instanceof HTMLElement)) return false;
            const column = element.closest('.column');
            const columnStyle = column && getComputedStyle(column);
            const columnScrolls = column && /^(auto|scroll)$/.test(columnStyle.overflowY) &&
                column.scrollHeight > column.clientHeight;

            if (columnScrolls) {
                const rect = element.getBoundingClientRect();
                if (!rect.width || !rect.height) return false;
                mainContainer.dataset.archiveReturnCentering = 'true';
                const columnRect = column.getBoundingClientRect();
                const viewportCenter = columnRect.top + column.clientHeight / 2;
                const destination = column.scrollTop + rect.top + rect.height / 2 - viewportCenter;
                column.scrollTop = Math.max(0, Math.min(column.scrollHeight - column.clientHeight, destination));
                return true;
            }

            document.documentElement.classList.remove('archive-active');
            const rect = element.getBoundingClientRect();
            if (!rect.width || !rect.height) return false;
            mainContainer.dataset.archiveReturnCentering = 'true';
            const headerBottom = pageHeader?.getBoundingClientRect().bottom || 0;
            const viewportCenter = (headerBottom + window.innerHeight) / 2;
            const destination = window.scrollY + rect.top + rect.height / 2 - viewportCenter;
            const maxScroll = Math.max(
                document.documentElement.scrollHeight,
                document.body.scrollHeight
            ) - window.innerHeight;
            window.scrollTo(window.scrollX, Math.max(0, Math.min(maxScroll, destination)));
            return true;
        }

        function homeElementCanCenter(element) {
            if (!(element instanceof HTMLElement)) return false;
            const rect = element.getBoundingClientRect();
            if (!rect.width || !rect.height) return false;

            const column = element.closest('.column');
            const columnStyle = column && getComputedStyle(column);
            const columnScrolls = column && /^(auto|scroll)$/.test(columnStyle.overflowY) &&
                column.scrollHeight > column.clientHeight;
            const currentPosition = columnScrolls ? column.scrollTop : window.scrollY;
            const viewportCenter = columnScrolls
                ? column.getBoundingClientRect().top + column.clientHeight / 2
                : ((pageHeader?.getBoundingClientRect().bottom || 0) + window.innerHeight) / 2;
            const requestedPosition = currentPosition + rect.top + rect.height / 2 - viewportCenter;
            const maxPosition = columnScrolls
                ? column.scrollHeight - column.clientHeight
                : Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - window.innerHeight;

            return requestedPosition >= 0 && requestedPosition <= maxPosition;
        }

        function findTransitionAnchor() {
            const centerX = window.innerWidth / 2;
            const centerY = ((pageHeader?.getBoundingClientRect().bottom || 0) + window.innerHeight) / 2;
            return items.map((item, index) => ({
                item,
                index,
                entry: archiveGrid.querySelector(`.archive-entry[data-archive-index="${index}"]`)
            }))
                .filter(candidate => candidate.entry && itemMatchesHomeElement(candidate.item) &&
                    homeElementCanCenter(candidate.item.homeElement) &&
                    fullyVisible(candidate.item.homeElement))
                .sort((a, b) => {
                    const rectA = a.item.homeElement.getBoundingClientRect();
                    const rectB = b.item.homeElement.getBoundingClientRect();
                    const distanceA = Math.hypot(rectA.x + rectA.width / 2 - centerX, rectA.y + rectA.height / 2 - centerY);
                    const distanceB = Math.hypot(rectB.x + rectB.width / 2 - centerX, rectB.y + rectB.height / 2 - centerY);
                    return distanceA - distanceB;
                })[0] || null;
        }

        function restoreArchiveOrder() {
            Array.from(archiveGrid.children)
                .sort((a, b) => Number(a.dataset.archiveIndex) - Number(b.dataset.archiveIndex))
                .forEach(entry => archiveGrid.append(entry));
        }

        function findVisibleArchiveAnchor() {
            const centerX = window.innerWidth / 2;
            const centerY = ((pageHeader?.getBoundingClientRect().bottom || 0) + window.innerHeight) / 2;
            return items.map((item, index) => ({
                item,
                entry: archiveGrid.querySelector(`.archive-entry[data-archive-index="${index}"]`)
            }))
                .filter(candidate => candidate.item.homeElement && candidate.entry &&
                    visibleArchiveVisual(candidate.entry) && itemMatchesHomeElement(candidate.item) &&
                    homeElementCanCenter(candidate.item.homeElement))
                .sort((a, b) => {
                    const rectA = a.entry.querySelector('.archive-visual').getBoundingClientRect();
                    const rectB = b.entry.querySelector('.archive-visual').getBoundingClientRect();
                    const distanceA = Math.hypot(rectA.x + rectA.width / 2 - centerX, rectA.y + rectA.height / 2 - centerY);
                    const distanceB = Math.hypot(rectB.x + rectB.width / 2 - centerX, rectB.y + rectB.height / 2 - centerY);
                    return distanceA - distanceB;
                })[0] || null;
        }

        function clearArchiveAssembly() {
            window.clearTimeout(archiveAssemblyTimer);
            archiveAssemblyEntries.forEach(entry => {
                entry.classList.remove('archive-entry--assembling');
                entry.style.removeProperty('--archive-entry-delay');
            });
            archiveAssemblyEntries = [];
            archiveView.classList.remove('is-assembling');
        }

        function clearArchiveExit() {
            window.clearTimeout(archiveExitTimer);
            archiveExitTimer = 0;
            archiveView.classList.remove('is-closing');
            archiveView.style.removeProperty('--archive-exit-duration');
        }

        function clearHomeReturnAssembly() {
            window.clearTimeout(homeReturnAssemblyTimer);
            homeReturnAssemblyEntries.forEach(element => {
                element.classList.remove('home-return--assembling');
                element.style.removeProperty('--home-return-delay');
            });
            homeReturnAssemblyEntries = [];
        }

        function animateHomeColumnAssembly(anchorElement) {
            clearHomeReturnAssembly();
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !(anchorElement instanceof HTMLElement)) return;

            const column = anchorElement.closest('.column');
            if (!column) return;
            const viewport = { left: 0, top: pageHeader?.getBoundingClientRect().bottom || 0, right: window.innerWidth, bottom: window.innerHeight };
            const candidates = Array.from(column.querySelectorAll(':scope > .media-link'));
            const anchorIndex = candidates.indexOf(anchorElement.closest('.media-link'));
            if (anchorIndex < 0) return;

            const visible = candidates.map((element, index) => {
                const rect = element.getBoundingClientRect();
                return { element, index, rect };
            }).filter(({ element, rect }) => element !== anchorElement.closest('.media-link') &&
                rect.width > 0 && rect.height > 0 && rect.right > viewport.left && rect.left < viewport.right &&
                rect.bottom > viewport.top && rect.top < viewport.bottom);

            visible.forEach(({ element, index }) => {
                const delay = `${Math.min(Math.abs(index - anchorIndex) * 18, 108)}ms`;
                element.style.setProperty('--home-return-delay', delay);
                element.classList.add('home-return--assembling');
                homeReturnAssemblyEntries.push(element);
            });
            if (homeReturnAssemblyEntries.length) {
                homeReturnAssemblyTimer = window.setTimeout(clearHomeReturnAssembly, 650);
            }
        }

        function animateArchiveAssembly(anchorEntry) {
            clearArchiveAssembly();
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

            const gridRect = archiveGrid.getBoundingClientRect();
            const columnCount = Math.max(1, getComputedStyle(archiveGrid).gridTemplateColumns.split(' ').length);
            const entriesToAnimate = [];
            Array.from(archiveGrid.children).forEach((entry, index) => {
                if (entry === anchorEntry) return;
                const rect = entry.getBoundingClientRect();
                if (rect.bottom <= gridRect.top || rect.top >= gridRect.bottom ||
                    rect.right <= gridRect.left || rect.left >= gridRect.right) return;

                const row = Math.floor(index / columnCount);
                entriesToAnimate.push({
                    entry,
                    delay: `${Math.min(row * 18, 108)}ms`
                });
            });

            entriesToAnimate.forEach(({ entry, delay }) => {
                entry.style.setProperty('--archive-entry-delay', delay);
                entry.classList.add('archive-entry--assembling');
                archiveAssemblyEntries.push(entry);
            });

            if (!archiveAssemblyEntries.length) return;
            archiveView.classList.add('is-assembling');
            archiveAssemblyTimer = window.setTimeout(clearArchiveAssembly, 650);
        }

        function archiveEntranceDuration() {
            return 850;
        }

        function itemTitle(item) {
            return item.titleKey ? dictionary[item.titleKey] : item.title;
        }

        function visualForItem(item) {
            if (item.type === 'image') {
                const image = document.createElement('img');
                const previewSource = item.preview || item.fullSrc;
                image.src = previewSource;
                image.alt = item.title;
                image.width = item.width;
                image.height = item.height;
                archiveViewerMedia.append(image);

                if (item.fullSrc && item.fullSrc !== previewSource) {
                    preloadArchiveImage(item, 2).then(ready => {
                        if (!ready) return;
                        if (currentIndex !== items.indexOf(item) || !viewerIsOpen()) return;
                        image.src = item.fullSrc;
                    });
                }
                return image;
            }

            const video = document.createElement('video');
            video.className = 'archive-viewer-video';
            video.controls = true;
            video.playsInline = true;
            video.preload = 'metadata';
            video.muted = !item.hasAudio;
            video.loop = item.loop;
            video.poster = item.preview;
            video.width = item.width;
            video.height = item.height;
            video.setAttribute('aria-label', itemTitle(item));
            video.src = item.variants[0].fullSrc || item.variants[0].src;
            archiveViewerMedia.append(video);
            video.load();

            return video;
        }

        function renderViewer(index) {
            currentIndex = (index + items.length) % items.length;
            const item = items[currentIndex];
            archiveViewerMedia.replaceChildren();
            return visualForItem(item);
        }

        function createTransitionProxy(source) {
            const rect = source.getBoundingClientRect();
            if (!rect.width || !rect.height) return null;

            const visuals = [
                ...(source.matches('img, video') ? [source] : []),
                ...source.querySelectorAll('img, video')
            ].filter(element => {
                const style = getComputedStyle(element);
                return style.visibility !== 'hidden' && Number(style.opacity) > 0.05;
            });
            const visual = visuals.sort((a, b) => Number(getComputedStyle(b).opacity) - Number(getComputedStyle(a).opacity))[0];
            if (!visual) return null;

            let imageSource = '';
            let snapshotCanvas = null;
            const dimensions = visual instanceof HTMLImageElement
                ? [visual.naturalWidth, visual.naturalHeight]
                : visual instanceof HTMLVideoElement && visual.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
                    ? [visual.videoWidth, visual.videoHeight]
                    : [0, 0];
            if (dimensions[0] > 0 && dimensions[1] > 0) {
                try {
                    const scale = Math.min(1, 640 / Math.max(...dimensions));
                    snapshotCanvas = document.createElement('canvas');
                    snapshotCanvas.width = Math.max(1, Math.round(dimensions[0] * scale));
                    snapshotCanvas.height = Math.max(1, Math.round(dimensions[1] * scale));
                    snapshotCanvas.getContext('2d')?.drawImage(
                        visual,
                        0,
                        0,
                        snapshotCanvas.width,
                        snapshotCanvas.height
                    );
                    const visualStyle = getComputedStyle(visual);
                    snapshotCanvas.style.objectFit = visualStyle.objectFit === 'fill' ? 'cover' : visualStyle.objectFit;
                    snapshotCanvas.style.objectPosition = visualStyle.objectPosition;
                } catch {
                    snapshotCanvas = null;
                }
            }

            if (visual instanceof HTMLImageElement) {
                if (!snapshotCanvas) imageSource = visual.currentSrc || visual.src;
            } else if (visual instanceof HTMLVideoElement) {
                if (!snapshotCanvas) imageSource = visual.poster;
            }
            if (!snapshotCanvas && !imageSource) return null;

            const proxy = document.createElement('div');
            proxy.className = 'archive-transition-proxy';
            proxy.setAttribute('aria-hidden', 'true');
            proxy.style.left = `${rect.left}px`;
            proxy.style.top = `${rect.top}px`;
            proxy.style.width = `${rect.width}px`;
            proxy.style.height = `${rect.height}px`;

            if (snapshotCanvas) {
                proxy.append(snapshotCanvas);
            } else {
                const image = document.createElement('img');
                image.src = imageSource;
                image.alt = '';
                image.draggable = false;
                const visualStyle = getComputedStyle(visual);
                image.style.objectFit = visualStyle.objectFit === 'fill' ? 'cover' : visualStyle.objectFit;
                image.style.objectPosition = visualStyle.objectPosition;
                proxy.append(image);
            }
            return { proxy, rect };
        }

        function waitForImageDecode(image) {
            return new Promise(resolve => {
                let settled = false;
                let timeout;
                const finish = ready => {
                    if (settled) return;
                    settled = true;
                    clearTimeout(timeout);
                    image.removeEventListener('load', onLoad);
                    image.removeEventListener('error', onError);
                    resolve(ready);
                };
                const decode = () => {
                    if (!image.naturalWidth) return finish(false);
                    Promise.resolve(image.decode?.()).then(() => finish(true), () => finish(true));
                };
                const onLoad = () => decode();
                const onError = () => finish(false);

                timeout = setTimeout(() => finish(false), 4000);
                if (image.complete) decode();
                else {
                    image.addEventListener('load', onLoad, { once: true });
                    image.addEventListener('error', onError, { once: true });
                }
            });
        }

        function waitForTargetReady(target) {
            if (target instanceof HTMLImageElement) return waitForImageDecode(target);
            if (!(target instanceof HTMLVideoElement)) return Promise.resolve(true);
            if (target.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) return Promise.resolve(true);
            if (!target.poster) {
                return new Promise(resolve => {
                    const finish = () => {
                        target.removeEventListener('loadeddata', finish);
                        target.removeEventListener('error', finish);
                        clearTimeout(timeout);
                        resolve(target.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA);
                    };
                    const timeout = setTimeout(finish, 4000);
                    target.addEventListener('loadeddata', finish, { once: true });
                    target.addEventListener('error', finish, { once: true });
                });
            }
            const poster = new Image();
            poster.src = target.poster;
            return waitForImageDecode(poster).then(ready => ready || target.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA);
        }

        function runFallbackSharedTransition(source, update, getTarget, options = {}) {
            const { onFinish, duration = 400 } = options;
            const snapshot = createTransitionProxy(source);
            if (!snapshot) {
                update();
                onFinish?.();
                return;
            }

            const { proxy, rect: sourceRect } = snapshot;
            document.body.append(proxy);
            document.body.classList.add('archive-shared-transitioning');
            update();
            const target = getTarget();
            if (!target) {
                proxy.remove();
                document.body.classList.remove('archive-shared-transitioning');
                onFinish?.();
                return;
            }

            const targetRect = target.getBoundingClientRect();
            if (!targetRect.width || !targetRect.height) {
                proxy.remove();
                document.body.classList.remove('archive-shared-transitioning');
                onFinish?.();
                return;
            }

            const endX = targetRect.left;
            const endY = targetRect.top;
            const deltaX = endX - sourceRect.left;
            const deltaY = endY - sourceRect.top;
            let finished = false;
            let finishTimer;
            let reveal;
            let movement;
            let proxyFade;
            const previousOpacity = target.style.opacity;
            const previousTransition = target.style.transition;
            target.style.transition = 'none';
            target.style.opacity = '0';
            target.getBoundingClientRect();
            const targetReady = waitForTargetReady(target);
            const finish = () => {
                if (finished) return;
                finished = true;
                clearTimeout(finishTimer);
                reveal?.cancel();
                movement?.cancel();
                proxyFade?.cancel();
                target.style.opacity = previousOpacity;
                target.style.transition = previousTransition;
                proxy.remove();
                document.body.classList.remove('archive-shared-transitioning');
                onFinish?.();
            };
            const crossfade = () => {
                if (finished) return;
                reveal = target.animate(
                    [{ opacity: 0 }, { opacity: 1 }],
                    { duration: 140, easing: 'ease-out', fill: 'both' }
                );
                proxyFade = proxy.animate(
                    [{ opacity: 1 }, { opacity: 0 }],
                    { duration: 140, easing: 'ease-out', fill: 'both' }
                );
                Promise.all([reveal.finished, proxyFade.finished]).then(finish, finish);
            };
            finishTimer = setTimeout(() => {
                target.style.opacity = '1';
                finish();
            }, duration + 4200);
            if (typeof proxy.animate === 'function') {
                movement = proxy.animate([
                    { width: `${sourceRect.width}px`, height: `${sourceRect.height}px`, transform: 'translate3d(0, 0, 0)' },
                    { width: `${targetRect.width}px`, height: `${targetRect.height}px`, transform: `translate3d(${deltaX}px, ${deltaY}px, 0)` }
                ], { duration, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'forwards' });
                Promise.all([movement.finished.catch(() => {}), targetReady]).then(crossfade);
                return;
            }

            proxy.style.setProperty('--archive-flight-x', `${deltaX}px`);
            proxy.style.setProperty('--archive-flight-y', `${deltaY}px`);
            proxy.style.setProperty('--archive-end-width', `${targetRect.width}px`);
            proxy.style.setProperty('--archive-end-height', `${targetRect.height}px`);
            proxy.classList.add('is-moving');
            proxy.style.setProperty('--archive-duration', `${duration}ms`);
            proxy.addEventListener('animationend', async () => {
                await targetReady;
                if (finished) return;
                proxy.style.left = `${endX}px`;
                proxy.style.top = `${endY}px`;
                proxy.style.width = `${targetRect.width}px`;
                proxy.style.height = `${targetRect.height}px`;
                proxy.classList.remove('is-moving');
                proxy.style.transform = 'none';
                proxy.style.transition = 'opacity 140ms ease-out';
                target.style.transition = 'opacity 140ms ease-out';
                requestAnimationFrame(() => {
                    proxy.style.opacity = '0';
                    target.style.opacity = '1';
                });
                setTimeout(finish, 160);
            }, { once: true });
        }

        function runSharedTransition(source, update, getTarget, options = {}) {
            const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (!source || reduceMotion) {
                update();
                options.onFinish?.();
                return;
            }
            runFallbackSharedTransition(source, update, getTarget, options);
        }

        function openViewer(index, source) {
            const item = items[index];
            const update = () => {
                archiveGrid.inert = true;
                archiveViewer.inert = false;
                archiveViewer.removeAttribute('inert');
                archiveViewer.setAttribute('aria-hidden', 'false');
                archiveViewer.classList.add('is-open');
                document.body.classList.add('archive-viewer-open');
                renderViewer(index);
                requestAnimationFrame(() => archiveViewer.focus({ preventScroll: true }));
            };
            const target = () => archiveViewerMedia.querySelector('img, video');
            if (!item) return;
            runSharedTransition(source, update, target);
        }

        function closeViewer() {
            if (!viewerIsOpen() || viewerClosePending) return;
            viewerClosePending = true;
            const targetButton = archiveGrid.querySelector(`[data-archive-index="${currentIndex}"]`);
            previousButton.disabled = true;
            nextButton.disabled = true;
            positionArchiveItemForClose(targetButton);

            const source = archiveViewerMedia.querySelector('img, video');
            const target = () => targetButton?.querySelector('.archive-visual');
            const update = () => {
                const video = archiveViewerMedia.querySelector('video');
                video?.pause();
                archiveViewer.classList.remove('is-open');
                document.body.classList.remove('archive-viewer-open');
                archiveViewer.setAttribute('aria-hidden', 'true');
                archiveViewer.inert = true;
                archiveViewer.setAttribute('inert', '');
                archiveGrid.inert = false;
                archiveViewerMedia.replaceChildren();
                requestAnimationFrame(() => targetButton?.focus({ preventScroll: true }));
            };
            runSharedTransition(source, update, target, {
                onFinish: () => {
                    viewerClosePending = false;
                    previousButton.disabled = false;
                    nextButton.disabled = false;
                }
            });
        }

        function navigateViewer(direction) {
            if (!viewerIsOpen() || viewerClosePending) return;
            const source = archiveViewerMedia.querySelector('img, video');
            const nextIndex = (currentIndex + direction + items.length) % items.length;
            const update = () => renderViewer(nextIndex);
            runSharedTransition(source, update, () => archiveViewerMedia.querySelector('img, video'));
        }

        async function openArchive() {
            if (archiveIsOpen() || archiveOpening) return;
            archiveOpening = true;
            await archiveDataReady;
            archiveOpening = false;
            if (archiveIsOpen()) return;
            clearArchiveExit();
            clearHomeReturnAssembly();
            const anchor = findTransitionAnchor();
            transitionAnchor = anchor;
            if (anchor?.item.type === 'image') preloadArchiveImage(anchor.item, 2);
            if (anchor && archiveGrid.firstElementChild !== anchor.entry) {
                archiveGrid.prepend(anchor.entry);
            }
            const anchorImage = anchor?.entry.querySelector('.archive-thumb');
            if (anchorImage) {
                anchorImage.loading = 'eager';
                anchorImage.fetchPriority = 'high';
            }
            archiveGrid.scrollTop = 0;

            const update = () => {
                focusBeforeArchive = document.activeElement;
                videosPlayingBeforeArchive = Array.from(mainContainer.querySelectorAll('video')).filter(video => !video.paused);
                mainContainer.querySelectorAll('video').forEach(video => video.pause());
                mainContainer.inert = true;
                if (aboutOverlay) aboutOverlay.inert = true;
                document.querySelector('.site-footer')?.setAttribute('inert', '');
                archiveView.inert = false;
                archiveView.removeAttribute('inert');
                archiveView.setAttribute('aria-hidden', 'false');
                archiveView.classList.add('is-open');
                animateArchiveAssembly(anchor?.entry);
                archiveTrigger.classList.add('is-active');
                archiveTrigger.setAttribute('aria-current', 'page');
                archiveTrigger.setAttribute('aria-expanded', 'true');
                document.documentElement.classList.add('archive-active');
                document.body.classList.add('archive-open');
                requestAnimationFrame(() => archiveTrigger.focus({ preventScroll: true }));
            };

            runSharedTransition(
                anchor?.item.homeElement,
                update,
                () => anchor?.entry.querySelector('.archive-visual'),
                { duration: archiveEntranceDuration() }
            );
        }

        function resumeArchiveMedia() {
            videosPlayingBeforeArchive.forEach(video => video.play().catch(() => {}));
            videosPlayingBeforeArchive = [];
            resumeVisibleAutoplay();
        }

        function closeArchive(restoreFocus = true, deferMediaResume = false, fadeDuration = 0) {
            if (!archiveIsOpen()) return;
            clearArchiveAssembly();
            clearArchiveExit();
            if (fadeDuration > 0) {
                archiveView.style.setProperty('--archive-exit-duration', `${fadeDuration}ms`);
                archiveView.classList.add('is-closing');
                archiveExitTimer = window.setTimeout(clearArchiveExit, fadeDuration + 40);
            }
            archiveView.classList.remove('is-open');
            archiveView.setAttribute('aria-hidden', 'true');
            archiveView.inert = true;
            archiveView.setAttribute('inert', '');
            mainContainer.inert = false;
            archiveTrigger.classList.remove('is-active');
            archiveTrigger.removeAttribute('aria-current');
            archiveTrigger.setAttribute('aria-expanded', 'false');
            if (aboutOverlay?.classList.contains('is-open')) aboutOverlay.inert = false;
            document.querySelector('.site-footer')?.removeAttribute('inert');
            document.documentElement.classList.remove('archive-active');
            document.body.classList.remove('archive-open');
            if (!deferMediaResume) resumeArchiveMedia();
            if (restoreFocus && focusBeforeArchive instanceof HTMLElement) {
                focusBeforeArchive.focus({ preventScroll: true });
            }
        }

        function leaveArchive() {
            if (!archiveIsOpen()) return;
            delete mainContainer.dataset.archiveReturnCentering;
            const visibleAnchor = !viewerIsOpen() ? findVisibleArchiveAnchor() : null;
            const viewerItem = viewerIsOpen() ? items[currentIndex] : null;
            const viewerEntry = viewerIsOpen() ? archiveGrid.querySelector(`.archive-entry[data-archive-index="${currentIndex}"]`) : null;
            const viewerAnchor = viewerItem?.homeElement && viewerEntry && itemMatchesHomeElement(viewerItem) &&
                homeElementCanCenter(viewerItem.homeElement) ? {
                item: viewerItem,
                entry: viewerEntry
            } : null;
            const anchor = visibleAnchor || viewerAnchor || transitionAnchor;
            if (anchor && !visibleArchiveVisual(anchor.entry)) {
                positionArchiveItemForClose(anchor.entry.querySelector('.archive-item'));
            }
            const source = viewerAnchor
                ? archiveViewerMedia.querySelector('img, video')
                : visibleAnchor?.entry.querySelector('.archive-visual') || anchor?.entry.querySelector('.archive-visual');
            const update = () => {
                if (viewerIsOpen()) {
                    archiveViewerMedia.querySelector('video')?.pause();
                    archiveViewer.classList.remove('is-open');
                    document.body.classList.remove('archive-viewer-open');
                    archiveViewer.setAttribute('aria-hidden', 'true');
                    archiveViewer.inert = true;
                    archiveViewer.setAttribute('inert', '');
                    archiveGrid.inert = false;
                    archiveViewerMedia.replaceChildren();
                }
                const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                closeArchive(false, true, reduceMotion ? 0 : 850);
                if (anchor && itemMatchesHomeElement(anchor.item)) {
                    centerHomeElementForReturn(anchor.item.homeElement);
                    animateHomeColumnAssembly(anchor.item.homeElement);
                }
                restoreArchiveOrder();
            };

            runSharedTransition(source, update, () => anchor?.item.homeElement, {
                duration: 850,
                onFinish: () => {
                    const release = () => window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
                        delete mainContainer.dataset.archiveReturnCentering;
                        resumeArchiveMedia();
                    }));
                    if (archiveView.classList.contains('is-closing')) {
                        window.setTimeout(release, 850);
                    } else release();
                }
            });
            transitionAnchor = null;
        }
        archiveGrid.addEventListener('click', event => {
            const button = event.target.closest('.archive-item');
            if (!button) return;
            openViewer(Number(button.dataset.archiveIndex), button.querySelector('.archive-visual'));
        });
        archiveTrigger.addEventListener('click', () => {
            if (!archiveIsOpen()) openArchive();
        });
        homeTrigger?.addEventListener('click', () => {
            if (archiveIsOpen()) leaveArchive();
        });
        previousButton.addEventListener('click', () => navigateViewer(-1));
        nextButton.addEventListener('click', () => navigateViewer(1));
        let touchStart = null;
        let suppressTapUntil = 0;
        let wheelLocked = false;
        let wheelUnlockTimer;
        archiveViewer.addEventListener('click', event => {
            if (!viewerIsOpen() || viewerClosePending || event.target.closest('button, img, video') || performance.now() < suppressTapUntil) return;
            closeViewer();
        });
        archiveViewer.addEventListener('pointerdown', event => {
            if (event.pointerType !== 'touch' || event.target.closest('button')) return;
            const video = event.target.closest('video');
            if (video && event.clientY > video.getBoundingClientRect().bottom - 44) return;
            touchStart = { x: event.clientX, y: event.clientY };
        });
        archiveViewer.addEventListener('pointerup', event => {
            if (!touchStart) return;
            const deltaX = event.clientX - touchStart.x;
            const deltaY = event.clientY - touchStart.y;
            touchStart = null;
            if (Math.abs(deltaX) < 48 || Math.abs(deltaX) < Math.abs(deltaY)) return;
            suppressTapUntil = performance.now() + 500;
            navigateViewer(deltaX < 0 ? 1 : -1);
        });
        archiveViewer.addEventListener('pointercancel', () => { touchStart = null; });
        archiveViewer.addEventListener('wheel', event => {
            if (!viewerIsOpen() || Math.abs(event.deltaX) < 24 || Math.abs(event.deltaX) < Math.abs(event.deltaY)) return;
            event.preventDefault();
            if (!wheelLocked) {
                wheelLocked = true;
                navigateViewer(event.deltaX > 0 ? 1 : -1);
            }
            clearTimeout(wheelUnlockTimer);
            wheelUnlockTimer = setTimeout(() => { wheelLocked = false; }, 300);
        }, { passive: false });
        document.addEventListener('keydown', event => {
            if (!archiveIsOpen() || aboutOverlay?.classList.contains('is-open')) return;
            if (event.key === 'Escape') {
                event.preventDefault();
                if (viewerIsOpen()) closeViewer();
                else leaveArchive();
                return;
            }
            if (viewerIsOpen() && event.key === 'ArrowLeft') {
                event.preventDefault();
                navigateViewer(-1);
                return;
            }
            if (viewerIsOpen() && event.key === 'ArrowRight') {
                event.preventDefault();
                navigateViewer(1);
                return;
            }
            if (event.key !== 'Tab') return;
            const focusable = [...pageHeader.querySelectorAll('button:not([disabled])'),
                ...archiveView.querySelectorAll('button:not([disabled])')]
                .filter(element => element.getClientRects().length > 0 && !element.closest('[inert]'));
            if (!focusable.length) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        });
    }
    
    function setupImageGallery() {
        galleryImages.forEach(img => {
            const originalLoresSrc = img.src;
            const loresGallery     = img.dataset.gallery      ? img.dataset.gallery.split(',')      : [];
            const hiresGallery     = img.dataset.hiresGallery ? img.dataset.hiresGallery.split(',') : [];
            let index = 0;
            if (loresGallery.length === 0) return;
            const control = img.closest('button') || img;
            control.addEventListener('click', () => {
                cancelPendingImageUpgrade(img);
                index = (index + 1) % (loresGallery.length + 1);
                let targetSrc;
                if (index === 0) {
                    targetSrc = (img.dataset.isSwapped === 'true') ? img.dataset.hiresSrc : originalLoresSrc;
                } else {
                    const hiresAvailable = hiresGallery.length >= index;
                    targetSrc = hiresAvailable ? hiresGallery[index - 1] : loresGallery[index - 1];
                }
                img.src = targetSrc;
            });
        });
    }
    
    function setupResponsiveGalleryOrder() {
        if (!mainContainer) return;
        const leftColumn = mainContainer.querySelector('.column.left');
        const rightColumn = mainContainer.querySelector('.column.right');
        if (!leftColumn || !rightColumn) return;

        const leftItems = Array.from(leftColumn.querySelectorAll('.media-link'));
        const rightItems = Array.from(rightColumn.querySelectorAll('.media-link'));
        const leftTrigger = leftColumn.querySelector('.scroll-trigger');
        const rightTrigger = rightColumn.querySelector('.scroll-trigger');
        const mobileQuery = window.matchMedia('(max-width: 768px)');
        let mobileColumn = null;

        function applyOrder(isMobile) {
            if (isMobile) {
                if (!mobileColumn) {
                    mobileColumn = document.createElement('div');
                    mobileColumn.className = 'column mobile-column';
                    mainContainer.appendChild(mobileColumn);
                }
                const orderedItems = [];
                const itemCount = Math.max(leftItems.length, rightItems.length);
                for (let index = 0; index < itemCount; index++) {
                    if (leftItems[index]) orderedItems.push(leftItems[index]);
                    if (rightItems[index]) orderedItems.push(rightItems[index]);
                }
                orderedItems.forEach(item => mobileColumn.appendChild(item));
                if (leftTrigger) mobileColumn.appendChild(leftTrigger);
                if (rightTrigger) mobileColumn.appendChild(rightTrigger);
                mainContainer.classList.add('mobile-stacked');
                return;
            }

            mainContainer.classList.remove('mobile-stacked');
            if (!mobileColumn) return;
            leftItems.forEach(item => leftColumn.appendChild(item));
            if (leftTrigger) leftColumn.appendChild(leftTrigger);
            rightItems.forEach(item => rightColumn.appendChild(item));
            if (rightTrigger) rightColumn.appendChild(rightTrigger);
            mobileColumn.remove();
            mobileColumn = null;
        }

        applyOrder(mobileQuery.matches);
        mobileQuery.addEventListener('change', event => applyOrder(event.matches));
    }

    function setupInfiniteGallery() {
        if (!mainContainer) return;

        // The screen stylesheet is enabled asynchronously; wait before measuring scroll offsets.
        const galleryStylesheet = document.querySelector('link[rel="stylesheet"][href*="stile.css"]');
        if (galleryStylesheet && galleryStylesheet.media !== 'all') {
            galleryStylesheet.addEventListener('load', () => {
                requestAnimationFrame(setupInfiniteGallery);
            }, { once: true });
            return;
        }

        mainContainer.classList.add('infinite-gallery');
        const mobileQuery = window.matchMedia('(max-width: 768px)');
        const bindings = [];
        const scheduledFrames = new Map();
        const lastPositions = new WeakMap();
        const lastDirections = new WeakMap();

        function captureCarouselPositions(items) {
            return items.flatMap(item => {
                const carousel = item.matches('.carousel-container') ? item : item.querySelector('.carousel-container');
                return carousel ? [[carousel, carousel.scrollLeft]] : [];
            });
        }

        function restoreCarouselPositions(positions) {
            positions.forEach(([carousel, scrollLeft]) => {
                carousel.scrollLeft = scrollLeft;
            });
        }

        function hasActivePeek(item) {
            return Boolean(item.querySelector('.carousel-track.has-peeked'));
        }

        function ensureScrollCapacity(surface, target, position) {
            const maxPosition = target === window
                ? Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - window.innerHeight
                : target.scrollHeight - target.clientHeight;
            if (maxPosition >= position) return;
            const currentPadding = parseFloat(getComputedStyle(surface).paddingBottom) || 0;
            surface.style.paddingBottom = `${currentPadding + position - maxPosition + 2}px`;
        }

        const readPosition = target => target === window ? window.scrollY : target.scrollTop;

        function readSurfaceOffset(surface, scrollTarget) {
            if (scrollTarget !== window) return scrollTarget.scrollTop;
            const surfaceDocumentTop = surface.getBoundingClientRect().top + window.scrollY;
            return window.scrollY - surfaceDocumentTop;
        }

        function writePosition(target, position) {
            if (target === window) window.scrollTo(window.scrollX, position);
            else target.scrollTop = position;
            lastPositions.set(target, readPosition(target));
            lastDirections.set(target, 0);
        }

        function seedTopBuffer(surface, scrollTarget) {
            if (readPosition(scrollTarget) > 1) return;
            const items = Array.from(surface.querySelectorAll(':scope > .media-link'));
            if (items.length < 2) return;

            // Provide scrollable content above the initial position without moving the visible first card.
            const first = items[0];
            const last = items[items.length - 1];
            const firstTopBefore = first.getBoundingClientRect().top;
            const trigger = surface.querySelector(':scope > .scroll-trigger');
            const carouselPositions = captureCarouselPositions([last]);
            surface.insertBefore(last, first);
            const shift = first.getBoundingClientRect().top - firstTopBefore;

            if (shift > 1) {
                const positionBeforeShift = readPosition(scrollTarget);
                const desiredPosition = positionBeforeShift + shift;
                ensureScrollCapacity(surface, scrollTarget, desiredPosition);
                writePosition(scrollTarget, desiredPosition);
            } else {
                surface.insertBefore(last, trigger);
            }
            restoreCarouselPositions(carouselPositions);
        }

        function recyclePassedItems(surface, scrollTarget, direction) {
            if (mainContainer.dataset.archiveReturnCentering === 'true') {
                lastPositions.set(scrollTarget, readPosition(scrollTarget));
                lastDirections.set(scrollTarget, 0);
                return;
            }
            const isWindow = scrollTarget === window;
            const viewportTop = isWindow ? 0 : surface.getBoundingClientRect().top;
            const items = Array.from(surface.querySelectorAll(':scope > .media-link'));
            if (items.length < 2) return;

            // Replenish the top buffer before native scrolling reaches its boundary.
            if (direction < 0) {
                const offset = readSurfaceOffset(surface, scrollTarget);
                const firstRect = items[0].getBoundingClientRect();
                const firstMargin = parseFloat(getComputedStyle(items[0]).marginBottom) || 0;
                if (offset > firstRect.height + firstMargin + 1) return;

                let addedHeight = 0;
                let count = 0;
                while (count < items.length - 1 && offset + addedHeight <= firstRect.height + firstMargin + 1) {
                    const item = items[items.length - 1 - count];
                    if (hasActivePeek(item)) break;
                    addedHeight += item.getBoundingClientRect().height;
                    count++;
                }
                if (!count) return;

                const firstTopBefore = items[0].getBoundingClientRect().top;
                const movedItems = items.slice(-count);
                const carouselPositions = captureCarouselPositions(movedItems);
                const fragment = document.createDocumentFragment();
                movedItems.forEach(item => fragment.appendChild(item));
                surface.insertBefore(fragment, items[0]);
                restoreCarouselPositions(carouselPositions);
                const shift = items[0].getBoundingClientRect().top - firstTopBefore;
                if (shift > 1) writePosition(scrollTarget, readPosition(scrollTarget) + shift);
                return;
            }

            if (direction <= 0) return;
            let count = 0;
            while (count < items.length - 1 && items[count].getBoundingClientRect().bottom <= viewportTop + 1) {
                if (hasActivePeek(items[count])) break;
                count++;
            }
            if (!count) return;

            const firstRect = items[0].getBoundingClientRect();
            const nextRect = items[count].getBoundingClientRect();
            const shift = nextRect.top - firstRect.top;
            if (shift <= 1) return;

            const movedItems = items.slice(0, count);
            const carouselPositions = captureCarouselPositions(movedItems);
            const fragment = document.createDocumentFragment();
            movedItems.forEach(item => fragment.appendChild(item));
            const trigger = surface.querySelector(':scope > .scroll-trigger');
            surface.insertBefore(fragment, trigger);
            restoreCarouselPositions(carouselPositions);
            writePosition(scrollTarget, Math.max(0, readPosition(scrollTarget) - shift));
        }

        function scheduleRecycle(surface, scrollTarget) {
            const position = readPosition(scrollTarget);
            if (mainContainer.dataset.archiveReturnCentering === 'true') {
                const pendingFrame = scheduledFrames.get(scrollTarget);
                if (pendingFrame !== undefined) {
                    window.cancelAnimationFrame(pendingFrame);
                    scheduledFrames.delete(scrollTarget);
                }
                lastPositions.set(scrollTarget, position);
                lastDirections.set(scrollTarget, 0);
                return;
            }
            const previous = lastPositions.get(scrollTarget);
            if (previous !== undefined && Math.abs(position - previous) > 0.5) {
                lastDirections.set(scrollTarget, Math.sign(position - previous));
            }
            lastPositions.set(scrollTarget, position);
            if (scheduledFrames.has(scrollTarget)) return;
            const frame = window.requestAnimationFrame(() => {
                scheduledFrames.delete(scrollTarget);
                if (mainContainer.dataset.archiveReturnCentering === 'true') {
                    lastPositions.set(scrollTarget, readPosition(scrollTarget));
                    lastDirections.set(scrollTarget, 0);
                    return;
                }
                recyclePassedItems(surface, scrollTarget, lastDirections.get(scrollTarget) || 0);
            });
            scheduledFrames.set(scrollTarget, frame);
        }

        function bindScrollSurfaces() {
            bindings.forEach(({ target, handler }) => {
                target.removeEventListener('scroll', handler);
                target.removeEventListener('scrollend', handler);
            });
            bindings.length = 0;

            const surfaces = mobileQuery.matches
                ? [{ surface: mainContainer.querySelector('.mobile-column'), target: window }]
                : Array.from(mainContainer.querySelectorAll(':scope > .column:not(.mobile-column)'))
                    .map(surface => ({ surface, target: surface }));

            surfaces.forEach(({ surface, target }) => {
                if (!surface) return;
                seedTopBuffer(surface, target);
                lastPositions.set(target, readPosition(target));
                lastDirections.set(target, 0);
                const handler = () => scheduleRecycle(surface, target);
                target.addEventListener('scroll', handler, { passive: true });
                target.addEventListener('scrollend', handler, { passive: true });
                bindings.push({ target, handler });
            });
        }

        // Scroll events can be coalesced during a fast fling. The sentinels provide
        // a second chance to recycle the corresponding column before its end is reached.
        if ('IntersectionObserver' in window) {
            const sentinelObserver = new IntersectionObserver(entries => {
                entries.forEach(entry => {
                    if (!entry.isIntersecting) return;
                    const surface = entry.target.parentElement;
                    scheduleRecycle(surface, mobileQuery.matches ? window : surface);
                });
            }, { rootMargin: '100% 0px' });
            mainContainer.querySelectorAll('.scroll-trigger').forEach(trigger => sentinelObserver.observe(trigger));
        }

        // The footer trigger remains in each column for the existing footer workflow.
        // Recycling media before it reaches the viewport intentionally keeps the footer hidden.
        bindScrollSurfaces();
        mobileQuery.addEventListener('change', bindScrollSurfaces);
        mainContainer.addEventListener('animationend', event => {
            if (event.animationName !== 'peek-a-boo') return;
            const surface = event.target.closest('.column');
            if (surface) scheduleRecycle(surface, mobileQuery.matches ? window : surface);
        });
    }
    
    function setupPoolAnimation() {
        const container = document.getElementById('pool-animation');
        if (!container) return;
        const video = container.querySelector('.pool-video');
        if (!video) return;

        video.preload = 'auto';

        video.addEventListener('ended', () => {
            setTimeout(() => {
                container.classList.remove('is-playing');
                container.setAttribute('aria-pressed', 'false');
            }, 50);
        });

        container.addEventListener('click', () => {
            if (container.classList.contains('is-playing')) return;
            container.classList.add('is-playing');
            container.setAttribute('aria-pressed', 'true');
            video.currentTime = 0;
            video.muted = false;
            const playPromise = video.play();
            if (playPromise !== undefined) {
                playPromise.catch(error => {
                    container.classList.remove('is-playing');
                    container.setAttribute('aria-pressed', 'false');
                    console.warn("Pool video play failed:", error);
                });
            }
        });

        // Pause pool video when the about overlay opens.
        // NOTE: This side-effect lives here because the pool video needs to pause when
        // the overlay opens. It is not called more than once, so duplicate listener
        // accumulation is not a risk in the current architecture. If setupPoolAnimation
        // is ever refactored to be callable multiple times, move this listener to the
        // main DOMContentLoaded block alongside the other aboutTrigger listeners.
        aboutTrigger.addEventListener('click', () => {
            if (aboutOverlay?.classList.contains('is-open')) return;
            if (video) {
                video.pause();
                container.classList.remove('is-playing');
                container.setAttribute('aria-pressed', 'false');
            }
        });
    }

    function setupMediaControlFocus() {
        const root = document.documentElement;
        document.addEventListener('pointerdown', () => root.classList.add('pointer-input'), true);
        document.addEventListener('keydown', () => root.classList.remove('pointer-input'), true);
    }

    function setupHeaderFeedback() {
        const timers = new WeakMap();
        const willNavigate = button => {
            const archiveOpen = archiveView?.classList.contains('is-open') === true;
            if (button === homeTrigger) return archiveOpen;
            if (button === archiveTrigger) return !archiveOpen;
            if (button === aboutTrigger) return !aboutOverlay?.classList.contains('is-open');
            return false;
        };

        const clearFeedback = button => {
            const previousTimers = timers.get(button);
            if (previousTimers) {
                clearTimeout(previousTimers.fade);
                clearTimeout(previousTimers.finish);
                timers.delete(button);
            }
            button.classList.remove('header-action-flash', 'header-action-fading');
        };

        cancelAboutHeaderFeedback = () => {
            if (!aboutTrigger) return;
            clearFeedback(aboutTrigger);
            aboutTrigger.classList.add('header-action-reset');
            requestAnimationFrame(() => aboutTrigger.classList.remove('header-action-reset'));
        };

        [homeTrigger, archiveTrigger, aboutTrigger].forEach(button => {
            if (!button) return;
            button.addEventListener('click', () => {
                if (!willNavigate(button)) return;

                clearFeedback(button);

                button.classList.add('header-action-flash');
                const nextTimers = {};
                nextTimers.fade = setTimeout(() => {
                    button.classList.remove('header-action-flash');
                    button.classList.add('header-action-fading');
                    nextTimers.finish = setTimeout(() => {
                        button.classList.remove('header-action-fading');
                        timers.delete(button);
                    }, 1000);
                }, 2000);
                timers.set(button, nextTimers);
            });
        });
    }

    function setupVideoLoading() {
        const videos = Array.from(document.querySelectorAll('main video'));
        const archiveIsOpen = () => archiveView?.classList.contains('is-open') === true;
        const playAttempts = new WeakSet();
        const startedVideos = new WeakSet();
        const videosAwaitingReadiness = new Set(videos.filter(video =>
            video.dataset.src || video.querySelector('source[data-src], source[src]')
        ));
        let resolveAllVideosReady;
        const allVideosReady = new Promise(resolve => {
            resolveAllVideosReady = resolve;
            if (videosAwaitingReadiness.size === 0) resolve();
        });
        const columnQueues = new Map();
        const activeLoads = new Map();
        const maxLoadsPerColumn = 1;

        document.querySelectorAll('main .column').forEach(column => {
            columnQueues.set(column, Array.from(column.querySelectorAll('video')));
            activeLoads.set(column, 0);
        });

        function startVideo(video, column) {
            if (startedVideos.has(video)) return;
            if (video.dataset.autoplay === 'true') {
                video.muted = true;
                video.defaultMuted = true;
                video.autoplay = true;
                video.playsInline = true;
                video.controls = false;
            }
            video.preload = video.dataset.autoplay === 'true' ? 'auto' : video.preload;
            let hasSource = false;
            if (video.dataset.src) {
                video.src = video.dataset.src;
                hasSource = true;
            }
            video.querySelectorAll('source[data-src]').forEach(source => {
                source.src = source.dataset.src;
                source.removeAttribute('data-src');
                hasSource = true;
            });
            if (!hasSource) {
                markVideoReady(video);
                return;
            }
            startedVideos.add(video);
            video.dataset.mediaRequested = 'true';
            delete video.dataset.mediaLoaded;
            if (column) activeLoads.set(column, activeLoads.get(column) + 1);

            let released = false;
            const releaseSlot = () => {
                if (released) return;
                released = true;
                window.clearTimeout(releaseTimer);
                video.removeEventListener('loadedmetadata', releaseSlot);
                video.removeEventListener('canplay', releaseSlot);
                video.removeEventListener('error', onError);
                if (!column) return;
                activeLoads.set(column, activeLoads.get(column) - 1);
                loadNextInColumn(column);
            };
            const onLoadedData = () => {
                video.dataset.mediaLoaded = 'true';
                markVideoReady(video);
            };
            const onError = () => {
                video.dataset.mediaError = 'true';
                markVideoReady(video);
                releaseSlot();
            };
            // Some mobile browsers defer hidden-video loading without firing readiness events.
            const releaseTimer = window.setTimeout(releaseSlot, 5000);
            video.addEventListener('loadeddata', onLoadedData, { once: true });
            video.addEventListener('loadedmetadata', releaseSlot, { once: true });
            video.addEventListener('canplay', releaseSlot, { once: true });
            video.addEventListener('error', onError, { once: true });
            video.load();
        }

        function markVideoReady(video) {
            videosAwaitingReadiness.delete(video);
            if (videosAwaitingReadiness.size === 0) resolveAllVideosReady();
        }

        function loadNextInColumn(column) {
            const queue = columnQueues.get(column);
            if (!queue) return;
            while (activeLoads.get(column) < maxLoadsPerColumn && queue.length) {
                const video = queue.shift();
                if (startedVideos.has(video)) continue;
                startVideo(video, column);
            }
        }

        function loadVideo(video) {
            if (startedVideos.has(video)) return;
            const column = video.closest('.column');
            if (!column || !columnQueues.has(column)) {
                startVideo(video, null);
                return;
            }

            const queue = columnQueues.get(column);
            const queuedIndex = queue.indexOf(video);
            if (video.dataset.inView === 'true' && queuedIndex > 0) {
                queue.splice(queuedIndex, 1);
                queue.unshift(video);
            }
            if (video.dataset.inView === 'true') {
                startVideo(video, column);
                return;
            }
            loadNextInColumn(column);
        }

        function playWhenReady(video) {
            if (video.dataset.inView !== 'true') return;
            if (video.closest('#dolphin-toggle')) return;
            if (!mainContainer?.classList.contains('visible') || document.hidden || archiveIsOpen() || playAttempts.has(video)) return;
            playAttempts.add(video);
            video.play().catch(error => {
                playAttempts.delete(video);
                if (error.name !== 'AbortError') {
                    console.warn('Inline video playback was blocked:', error.name, video.currentSrc || video.src);
                }
            });
        }

        columnQueues.forEach((_, column) => loadNextInColumn(column));

        const playbackObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
            entries.forEach(entry => {
                const video = entry.target;
                video.dataset.inView = String(entry.isIntersecting);
                if (entry.isIntersecting) {
                    loadVideo(video);
                    if (video.dataset.autoplay === 'true') {
                        video.addEventListener('canplay', () => {
                            playAttempts.delete(video);
                            playWhenReady(video);
                        }, { once: true });
                        playWhenReady(video);
                    }
                } else if (video.dataset.autoplay === 'true') {
                    video.pause();
                    playAttempts.delete(video);
                }
            });
        }, { threshold: 0.1 }) : null;

        videos.forEach(video => {
            if (video.dataset.autoplay !== 'true') return;
            if (playbackObserver) playbackObserver.observe(video);
            else {
                video.dataset.inView = 'true';
                playWhenReady(video);
            }
        });
        document.addEventListener('visibilitychange', () => {
            if (document.hidden || archiveIsOpen()) return;
            videos.forEach(video => {
                if (video.dataset.autoplay === 'true' && video.dataset.inView === 'true') playWhenReady(video);
            });
        });
        document.addEventListener('pointerdown', () => {
            if (archiveIsOpen()) return;
            videos.forEach(video => {
                if (video.dataset.autoplay === 'true' && video.dataset.inView === 'true') playWhenReady(video);
            });
        }, { passive: true });
        loadVideo.resumeVisibleAutoplay = () => {
            if (archiveIsOpen()) return;
            videos.forEach(video => {
                if (video.dataset.autoplay === 'true' && video.dataset.inView === 'true') playWhenReady(video);
            });
        };
        loadVideo.allReady = allVideosReady;
        return loadVideo;
    }

    function setupVideoToggle() {
        const container = document.getElementById('dolphin-toggle');
        if (!container) return;

        const vNormal = container.querySelector('.video-normal');
        const vPixel  = container.querySelector('.video-pixelated');
        if (!vNormal || !vPixel) return;
        const videos = [vNormal, vPixel];
        let visible = false;
        let running = false;
        let started = false;
        let pending = false;
        let lastRetryTime = 0;

        videos.forEach(video => {
            video.muted = true;
            video.defaultMuted = true;
            video.playsInline = true;
        });

        container.addEventListener('click', () => {
            const isPixelated = container.classList.toggle('is-pixelated');
            container.setAttribute('aria-pressed', String(isPixelated));
        });

        function syncFollower() {
            if (videos.some(video => video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA)) return;
            const duration = vNormal.duration;
            if (!Number.isFinite(duration) || duration <= 0) return;
            let drift = vPixel.currentTime - vNormal.currentTime;
            if (drift > duration / 2) drift -= duration;
            else if (drift < -duration / 2) drift += duration;
            if (Math.abs(drift) > 0.15) {
                vPixel.currentTime = vNormal.currentTime;
                vPixel.playbackRate = 1;
            } else {
                vPixel.playbackRate = Math.min(1.05, Math.max(0.95, 1 - drift * 0.5));
            }
        }

        function playTogether() {
            if (pending || !visible || document.hidden || videos.some(video =>
                video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA
            )) return;
            pending = true;
            vPixel.currentTime = vNormal.currentTime;
            Promise.all(videos.map(video => video.play()))
                .then(() => { started = true; })
                .catch(() => {
                    started = false;
                    videos.forEach(video => video.pause());
                })
                .finally(() => { pending = false; });
        }

        function frame(now) {
            if (!running) return;
            if (videos.some(video => video.paused)) started = false;
            if (!started && now - lastRetryTime > 500) {
                lastRetryTime = now;
                playTogether();
            }
            if (started) syncFollower();
            requestAnimationFrame(frame);
        }

        function start() {
            if (running || !visible) return;
            running = true;
            playTogether();
            requestAnimationFrame(frame);
        }

        function stop() {
            running = false;
            started = false;
            videos.forEach(video => video.pause());
        }

        if ('IntersectionObserver' in window) {
            new IntersectionObserver(entries => {
                const entry = entries.find(item => item.target === container);
                if (!entry) return;
                visible = entry.isIntersecting;
                if (visible) start();
                else stop();
            }, { threshold: 0.1 }).observe(container);
        } else {
            visible = true;
            start();
        }

        document.addEventListener('visibilitychange', () => {
            if (document.hidden) stop();
            else if (visible) start();
        });

    }
    
    function setupInteractiveBalls() {
        const container = document.querySelector('.interactive-balls-container');
        if (!container) return;
        const video = container.querySelector('.balls-video');
        if (!video) return;

        // Keep the replay timer cancellable when the user turns the animation off.
        let replayTimeout = null;

        video.addEventListener('ended', () => {
            replayTimeout = setTimeout(() => {
                replayTimeout = null;
                if (container.classList.contains('is-playing')) {
                    video.play();
                }
            }, 3000);
        });

        container.addEventListener('click', () => {
            if (container.classList.contains('is-playing')) {
                // Turning OFF: cancel any pending replay and pause immediately.
                if (replayTimeout) {
                    clearTimeout(replayTimeout);
                    replayTimeout = null;
                }
                container.classList.remove('is-playing');
                container.setAttribute('aria-pressed', 'false');
                video.pause();
            } else {
                // Turning ON: cancel any pending replay (shouldn't exist, but be safe)
                // then start from the beginning.
                if (replayTimeout) {
                    clearTimeout(replayTimeout);
                    replayTimeout = null;
                }
                container.classList.add('is-playing');
                container.setAttribute('aria-pressed', 'true');
                video.currentTime = 0;
                video.play().catch(e => {
                    container.classList.remove('is-playing');
                    container.setAttribute('aria-pressed', 'false');
                    console.warn("Balls video play failed", e);
                });
            }
        });
    }

    function setupColorBlend(prepareVideo) {
        const tile = document.getElementById('color-blend');
        if (!tile) return;
        const layers = Array.from(tile.querySelectorAll('video'));
        if (layers.length !== 3) return;
        const [blue, red, green] = layers;
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const settings = {
            transitionDuration: reducedMotion ? 0 : 420,
            fullColorHold: 260,
            pointerThreshold: 38,
            wheelThreshold: 45,
            touchMoveThreshold: 12,
            tapMaxDuration: 700,
            tiltThreshold: 8,
            rateNudge: 0.5,
            seekAbove: 0.15
        };
        const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
        const tiltNeedsPermission = typeof DeviceOrientationEvent !== 'undefined' &&
            typeof DeviceOrientationEvent.requestPermission === 'function';
        const colorTargets = [
            { name: 'blue', weights: [1, 0, 0] },
            { name: 'red', weights: [0, 1, 0] },
            { name: 'green', weights: [0, 0, 1] }
        ];
        let currentWeights = [1, 0, 0];
        let transitionFrom = [1, 0, 0];
        let transitionTo = [1, 0, 0];
        let targetColor = 'blue';
        let previousColor = null;
        let transitionStartedAt = 0;
        let nextColorChangeAt = -Infinity;
        let tileVisible = false;
        let running = false;
        let started = false;
        let pending = false;
        let lastRetryTime = 0;
        let tiltAnchor = null;
        let tiltEnabled = false;

        const aboutIsOpen = () => aboutOverlay?.classList.contains('is-open') === true;
        const archiveIsOpen = () => archiveView?.classList.contains('is-open') === true;
        const interactionBlocked = () => aboutIsOpen() || archiveIsOpen();
        function applyColorWeights(weights) {
            const [blueShare, redShare, greenShare] = weights;
            red.style.opacity = (blueShare + redShare > 0.0001
                ? redShare / (blueShare + redShare)
                : 0).toFixed(4);
            green.style.opacity = greenShare.toFixed(4);
        };

        function chooseNextColor() {
            if (interactionBlocked()) return false;
            const now = performance.now();
            if (now < nextColorChangeAt) return false;
            const choices = colorTargets.filter(color =>
                color.name !== targetColor && color.name !== previousColor);
            const next = choices[Math.floor(Math.random() * choices.length)];
            previousColor = targetColor;
            targetColor = next.name;
            transitionFrom = [...currentWeights];
            transitionTo = [...next.weights];
            transitionStartedAt = now;

            if (!tileVisible || settings.transitionDuration === 0) {
                currentWeights = [...transitionTo];
                applyColorWeights(currentWeights);
            }
            nextColorChangeAt = now + (tileVisible ? settings.transitionDuration : 0) + settings.fullColorHold;
            return true;
        }

        tile.addEventListener('click', chooseNextColor);
        tile.addEventListener('keydown', event => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            chooseNextColor();
        });

        let pointerPosition = null;
        let pointerTravel = 0;
        let pointerGestureTriggered = false;
        let pointerIdleTimer = null;
        window.addEventListener('pointermove', event => {
            if (event.pointerType === 'touch' || interactionBlocked()) return;
            if (pointerPosition) {
                pointerTravel += Math.hypot(event.clientX - pointerPosition.x, event.clientY - pointerPosition.y);
                if (pointerTravel >= settings.pointerThreshold && !pointerGestureTriggered) {
                    pointerGestureTriggered = true;
                    chooseNextColor();
                }
            }
            pointerPosition = { x: event.clientX, y: event.clientY };
            clearTimeout(pointerIdleTimer);
            pointerIdleTimer = setTimeout(() => {
                pointerPosition = null;
                pointerTravel = 0;
                pointerGestureTriggered = false;
                pointerIdleTimer = null;
            }, 220);
        }, { passive: true });

        let wheelTravel = 0;
        let wheelGestureTriggered = false;
        let wheelIdleTimer = null;
        window.addEventListener('wheel', event => {
            if (interactionBlocked()) return;
            clearTimeout(wheelIdleTimer);
            wheelIdleTimer = setTimeout(() => {
                wheelTravel = 0;
                wheelGestureTriggered = false;
                wheelIdleTimer = null;
            }, 500);
            if (wheelGestureTriggered) return;
            wheelTravel += Math.abs(event.deltaX) + Math.abs(event.deltaY);
            if (wheelTravel >= settings.wheelThreshold) {
                wheelGestureTriggered = true;
                chooseNextColor();
            }
        }, { passive: true });

        let touchGesture = null;
        window.addEventListener('pointerdown', event => {
            if (event.pointerType !== 'touch') return;
            touchGesture = {
                id: event.pointerId,
                x: event.clientX,
                y: event.clientY,
                scrollY: window.scrollY,
                startedAt: performance.now(),
                moved: false,
                startedOnTile: tile.contains(event.target)
            };
        }, { passive: true });
        window.addEventListener('pointermove', event => {
            if (event.pointerType !== 'touch' || touchGesture?.id !== event.pointerId || touchGesture.moved) return;
            touchGesture.moved = Math.hypot(event.clientX - touchGesture.x, event.clientY - touchGesture.y) > settings.touchMoveThreshold;
        }, { passive: true });

        function finishTouch(event, cancelled = false) {
            if (event.pointerType !== 'touch' || touchGesture?.id !== event.pointerId) return;
            const gesture = touchGesture;
            touchGesture = null;
            if (cancelled || gesture.moved || Math.abs(window.scrollY - gesture.scrollY) > 2 ||
                performance.now() - gesture.startedAt > settings.tapMaxDuration) return;
            if (!tiltNeedsPermission || gesture.startedOnTile) chooseNextColor();
        }

        window.addEventListener('pointerup', event => finishTouch(event), { passive: true });
        window.addEventListener('pointercancel', event => finishTouch(event, true), { passive: true });

        const handleTilt = event => {
            if (event.gamma == null || event.beta == null || interactionBlocked()) return;
            if (!tiltAnchor) {
                tiltAnchor = { gamma: event.gamma, beta: event.beta };
                return;
            }
            const movement = Math.hypot(event.gamma - tiltAnchor.gamma, event.beta - tiltAnchor.beta);
            if (movement >= settings.tiltThreshold && chooseNextColor()) {
                tiltAnchor = { gamma: event.gamma, beta: event.beta };
            }
        };
        const enableTilt = () => {
            if (tiltEnabled) return;
            tiltEnabled = true;
            tiltAnchor = null;
            window.addEventListener('deviceorientation', handleTilt);
        };

        if (typeof DeviceOrientationEvent !== 'undefined' && !tiltNeedsPermission) {
            enableTilt();
        }

        function syncFollowers() {
            const duration = blue.duration;
            if (!Number.isFinite(duration) || duration <= 0) return;
            [red, green].forEach(video => {
                if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
                let drift = video.currentTime - blue.currentTime;
                if (drift > duration / 2) drift -= duration;
                else if (drift < -duration / 2) drift += duration;
                if (Math.abs(drift) > settings.seekAbove) {
                    video.currentTime = blue.currentTime;
                    video.playbackRate = 1;
                } else {
                    video.playbackRate = clamp(1 - drift * settings.rateNudge, 0.95, 1.05);
                }
            });
        }

        function waitUntilReady(video) {
            if (video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) return Promise.resolve();
            return new Promise((resolve, reject) => {
                const cleanup = () => {
                    video.removeEventListener('canplay', onReady);
                    video.removeEventListener('error', onError);
                };
                const onReady = () => { cleanup(); resolve(); };
                const onError = () => { cleanup(); reject(video.error || new Error('Blend video failed to load')); };
                video.addEventListener('canplay', onReady, { once: true });
                video.addEventListener('error', onError, { once: true });
            });
        }

        function playAll() {
            if (pending || !running || interactionBlocked()) return;
            pending = true;
            Promise.all(layers.map(video => video.play()))
                .then(() => Promise.all(layers.map(waitUntilReady)))
                .then(() => {
                    if (!running || interactionBlocked()) {
                        layers.forEach(video => video.pause());
                        return;
                    }
                    red.currentTime = blue.currentTime;
                    green.currentTime = blue.currentTime;
                    layers.forEach(video => { video.playbackRate = 1; });
                    started = true;
                })
                .catch(() => { started = false; })
                .finally(() => { pending = false; });
        }

        function frame(now) {
            if (!running) return;
            if (currentWeights.some((weight, index) => Math.abs(weight - transitionTo[index]) > 0.0001)) {
                const progress = settings.transitionDuration
                    ? clamp((now - transitionStartedAt) / settings.transitionDuration, 0, 1)
                    : 1;
                const eased = progress * progress * (3 - 2 * progress);
                currentWeights = transitionFrom.map((weight, index) =>
                    weight + (transitionTo[index] - weight) * eased);
                if (progress === 1) currentWeights = [...transitionTo];
                applyColorWeights(currentWeights);
            }

            if (layers.some(video => video.paused)) started = false;
            if (!started && now - lastRetryTime > 500) {
                lastRetryTime = now;
                playAll();
            }
            if (started) syncFollowers();
            requestAnimationFrame(frame);
        }

        function start() {
            if (running || !tileVisible || interactionBlocked()) return;
            running = true;
            playAll();
            requestAnimationFrame(frame);
        }

        function stop() {
            running = false;
            started = false;
            layers.forEach(video => video.pause());
        }

        function resetToBlue() {
            targetColor = 'blue';
            previousColor = null;
            currentWeights = transitionFrom = transitionTo = [1, 0, 0];
            nextColorChangeAt = performance.now();
            applyColorWeights(currentWeights);
        }

        if ('IntersectionObserver' in window) {
            new IntersectionObserver(entries => {
                const entry = entries.find(item => item.target === tile);
                if (!entry) return;
                tileVisible = entry.isIntersecting;
                if (tileVisible) {
                    layers.forEach(video => {
                        video.dataset.inView = 'true';
                        prepareVideo(video);
                    });
                    start();
                }
                else stop();
            }, { threshold: 0.1 }).observe(tile);
        } else {
            tileVisible = true;
            layers.forEach(video => {
                video.dataset.inView = 'true';
                prepareVideo(video);
            });
            start();
        }

        if ('MutationObserver' in window) {
            const updatePlayback = () => {
                if (aboutIsOpen()) {
                    resetToBlue();
                    stop();
                } else if (archiveIsOpen()) {
                    stop();
                } else if (tileVisible) {
                    start();
                }
            };
            const observer = new MutationObserver(updatePlayback);
            if (aboutOverlay) observer.observe(aboutOverlay, { attributes: true, attributeFilter: ['class'] });
            if (archiveView) observer.observe(archiveView, { attributes: true, attributeFilter: ['class'] });
        }
    }
    
    const pendingImageUpgrades = new WeakMap();

    function cancelPendingImageUpgrade(img) {
        const request = pendingImageUpgrades.get(img);
        if (!request) return;
        pendingImageUpgrades.delete(img);
        request.resolve(false);
    }

    function swapImageWhenDecoded(img, source) {
        const pending = pendingImageUpgrades.get(img);
        if (pending?.source === source) return pending.promise;
        const request = {};
        request.source = source;
        request.promise = new Promise(resolve => { request.resolve = resolve; });
        const hiresImage = new Image();
        hiresImage.fetchPriority = 'low';
        pendingImageUpgrades.set(img, request);
        const finish = swapped => {
            if (pendingImageUpgrades.get(img) === request) pendingImageUpgrades.delete(img);
            request.resolve(swapped);
        };
        hiresImage.onload = async () => {
            if (hiresImage.naturalWidth === 0) {
                finish(false);
                return;
            }
            if (typeof hiresImage.decode === 'function') {
                try {
                    await hiresImage.decode();
                } catch {
                    finish(false);
                    return;
                }
            }
            if (pendingImageUpgrades.get(img) !== request) return;
            img.src = source;
            img.dataset.isSwapped = 'true';
            finish(true);
        };
        hiresImage.onerror = () => {
            finish(false);
        };
        hiresImage.src = source;
        return request.promise;
    }

    function setupHiresSwapping() {
        if (hiresSwappingStarted) return;
        hiresSwappingStarted = true;
        const overlayImage = document.querySelector('.about-image');
        const images = [...galleryImages, ...(overlayImage ? [overlayImage] : [])];
        const imageJobs = images
            .filter(img => img.dataset.hiresSrc && img.dataset.isSwapped !== 'true')
            .map(img => ({ img, source: img.dataset.hiresSrc }));
        const auxiliarySources = [...new Set(images.flatMap(img =>
            (img.dataset.hiresGallery || '').split(',').map(source => source.trim()).filter(Boolean)
        ))];
        const jobs = [
            ...imageJobs,
            ...auxiliarySources.map(source => ({ source }))
        ];
        const concurrency = window.matchMedia('(max-width: 768px)').matches ? 1 : 2;

        const preloadAndDecode = source => new Promise(resolve => {
            const image = new Image();
            image.fetchPriority = 'low';
            image.onload = () => {
                if (typeof image.decode === 'function') image.decode().then(resolve, resolve);
                else resolve();
            };
            image.onerror = resolve;
            image.src = source;
        });
        const processNext = () => {
            const job = jobs.shift();
            if (!job) return;
            const request = job.img
                ? swapImageWhenDecoded(job.img, job.source)
                : preloadAndDecode(job.source);
            request.finally(processNext);
        };
        for (let index = 0; index < concurrency; index++) processNext();
    }
    
    function upgradeOverlayImage() {
        const overlayImage = document.querySelector('.about-image');
        if (!hiresSwappingStarted || !overlayImage || !overlayImage.dataset.hiresSrc || overlayImage.dataset.isSwapped === 'true') return;
        swapImageWhenDecoded(overlayImage, overlayImage.dataset.hiresSrc);
    }
    
    function setupInfiniteCarousel(carouselElement) {
        if (!carouselElement) return;
        const track = carouselElement.querySelector('.carousel-track');
        let items   = Array.from(track.children);
        let isTeleporting = false;
        let isDown        = false;
        let startX;
        let scrollLeft;

        function loadHires(item) {
            if (!hiresSwappingStarted) return;
            const img = item.tagName === 'IMG' ? item : item.querySelector('img');
            if (img && img.dataset.hiresSrc && !img.dataset.isSwapped) {
                swapImageWhenDecoded(img, img.dataset.hiresSrc);
            }
        }

        function checkAndLoadVisibleItems() {
            const scrollLeft    = carouselElement.scrollLeft;
            const carouselWidth = carouselElement.offsetWidth;
            items.forEach((item) => {
                const itemLeft  = item.offsetLeft;
                const itemWidth = item.offsetWidth;
                if (itemLeft < scrollLeft + carouselWidth + itemWidth &&
                    itemLeft + itemWidth > scrollLeft - itemWidth) {
                    loadHires(item);
                }
            });
        }

        // --- Mouse Drag Logic ---
        const dragMove = (e) => {
            e.preventDefault();
            const x    = e.pageX - carouselElement.offsetLeft;
            const walk = (x - startX);
            if (Math.abs(walk) > 8) cancelPeekAnimation();
            carouselElement.scrollLeft = scrollLeft - walk;
        };

        const dragEnd = () => {
            isDown = false;
            carouselElement.classList.remove('active-drag');
            document.removeEventListener('mousemove', dragMove);
            document.removeEventListener('mouseup',   dragEnd);
        };

        carouselElement.addEventListener('mousedown', (e) => {
            e.preventDefault();
            isDown     = true;
            carouselElement.classList.add('active-drag');
            startX     = e.pageX - carouselElement.offsetLeft;
            scrollLeft = carouselElement.scrollLeft;
            document.addEventListener('mousemove', dragMove);
            document.addEventListener('mouseup',   dragEnd);
        });

        carouselElement.addEventListener('mouseleave', () => {
            if (isDown) dragEnd();
        });
        // --- End Mouse Drag Logic ---

        const realItems = [...items];
        const firstClone = items[0].cloneNode(true);
        const lastClone  = items[items.length - 1].cloneNode(true);
        firstClone.classList.add('clone');
        lastClone.classList.add('clone');
        firstClone.inert = true;
        lastClone.inert = true;
        firstClone.setAttribute('aria-hidden', 'true');
        lastClone.setAttribute('aria-hidden', 'true');
        track.appendChild(firstClone);
        track.insertBefore(lastClone, items[0]);
        items = Array.from(track.children);

        const slideStatus = document.createElement('span');
        slideStatus.className = 'visually-hidden';
        slideStatus.setAttribute('aria-live', 'polite');
        slideStatus.setAttribute('aria-atomic', 'true');
        carouselElement.append(slideStatus);
        let slideStatusTimer;

        function nearestItem() {
            const center = carouselElement.scrollLeft + carouselElement.clientWidth / 2;
            return items.reduce((nearest, item) => {
                const distance = Math.abs(item.offsetLeft + item.offsetWidth / 2 - center);
                return !nearest || distance < nearest.distance ? { item, distance } : nearest;
            }, null)?.item;
        }

        function announceCurrentSlide() {
            const item = nearestItem();
            if (!item) return;
            const slideIndex = item === lastClone ? realItems.length
                : item === firstClone ? 1
                : realItems.indexOf(item) + 1;
            const language = getLanguage();
            slideStatus.textContent = translations[language].carouselSlideStatus
                .replace('{index}', String(slideIndex))
                .replace('{total}', String(realItems.length));
        }

        const initializePosition = () => {
            requestAnimationFrame(() => requestAnimationFrame(() => {
                if (!carouselElement.isConnected) return;
                const firstItem = items.find(item => !item.classList.contains('clone'));
                if (!firstItem) return;
                track.style.transition = 'none';
                carouselElement.scrollLeft = firstItem.offsetLeft;
                track.style.transition = '';
                checkAndLoadVisibleItems();
            }));
        };
        const galleryStylesheet = document.querySelector('link[rel="stylesheet"][href*="stile.css"]');
        if (galleryStylesheet && galleryStylesheet.media !== 'all') {
            galleryStylesheet.addEventListener('load', initializePosition, { once: true });
        } else {
            initializePosition();
        }

        let peekTimeout;
        let peekPlayed = carouselElement.dataset.peekPlayed === 'true';
        let peekPointer = null;
        function schedulePeek() {
            if (peekPlayed || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            peekTimeout = setTimeout(() => {
                peekTimeout = null;
                if (peekPlayed || !carouselElement.isConnected) return;
                peekPlayed = true;
                carouselElement.dataset.peekPlayed = 'true';
                track.classList.add('has-peeked');
            }, 500);
        }

        if ('IntersectionObserver' in window) {
            const peekObserver = new IntersectionObserver((entries, observer) => {
                if (!entries.some(entry => entry.isIntersecting)) return;
                observer.unobserve(carouselElement);
                schedulePeek();
            }, { threshold: 0.35 });
            peekObserver.observe(carouselElement);
        } else {
            const rect = carouselElement.getBoundingClientRect();
            if (rect.top < innerHeight && rect.bottom > 0) schedulePeek();
        }

        function cancelPeekAnimation() {
            if (peekTimeout) clearTimeout(peekTimeout);
            peekTimeout = null;
            peekPlayed = true;
            carouselElement.dataset.peekPlayed = 'true';
            track.classList.remove('has-peeked');
        }
        carouselElement.addEventListener('pointerdown', event => {
            peekPointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
        }, { passive: true });
        carouselElement.addEventListener('pointermove', event => {
            if (!peekPointer || event.pointerId !== peekPointer.id) return;
            const deltaX = Math.abs(event.clientX - peekPointer.x);
            const deltaY = Math.abs(event.clientY - peekPointer.y);
            if (deltaX > 8 && deltaX > deltaY) cancelPeekAnimation();
            if (deltaX > 8 || deltaY > 8) peekPointer = null;
        }, { passive: true });
        carouselElement.addEventListener('pointerup', () => { peekPointer = null; }, { passive: true });
        carouselElement.addEventListener('pointercancel', () => { peekPointer = null; }, { passive: true });
        carouselElement.addEventListener('wheel', event => {
            if (Math.abs(event.deltaX) > 0 && (event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY))) {
                cancelPeekAnimation();
            }
        }, { passive: true });
        carouselElement.addEventListener('keydown', event => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            cancelPeekAnimation();
            let target;
            if (event.key === 'Home') target = realItems[0];
            else if (event.key === 'End') target = realItems[realItems.length - 1];
            else {
                const index = items.indexOf(nearestItem());
                target = items[Math.max(0, Math.min(items.length - 1, index + (event.key === 'ArrowRight' ? 1 : -1)))];
            }
            carouselElement.scrollTo({
                left: target.offsetLeft,
                behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
            });
        });
        const clearPeekClass = event => {
            if (event.animationName === 'peek-a-boo') track.classList.remove('has-peeked');
        };
        track.addEventListener('animationend', clearPeekClass, { once: true });
        track.addEventListener('animationcancel', clearPeekClass, { once: true });

        carouselElement.addEventListener('scroll', () => {
            checkAndLoadVisibleItems();
            clearTimeout(slideStatusTimer);
            slideStatusTimer = setTimeout(announceCurrentSlide, 180);
            if (isTeleporting) return;
            const firstItem = carouselElement.querySelector('.carousel-item:not(.clone)');
            const lastItem  = items[items.length - 2];
            const itemWidth = firstItem.offsetWidth;
            if (carouselElement.scrollLeft < firstItem.offsetLeft - (itemWidth / 2)) {
                isTeleporting                = true;
                track.style.transition       = 'none';
                carouselElement.scrollLeft   = lastItem.offsetLeft;
                track.style.transition       = '';
                setTimeout(() => { isTeleporting = false; }, 50);
            } else if (carouselElement.scrollLeft > lastItem.offsetLeft + (itemWidth / 2)) {
                isTeleporting                = true;
                track.style.transition       = 'none';
                carouselElement.scrollLeft   = firstItem.offsetLeft;
                track.style.transition       = '';
                setTimeout(() => { isTeleporting = false; }, 50);
            }
        }, { passive: true });
    }
    
    function setupFooterObserver() {
        if (!('IntersectionObserver' in window)) return;
        const footer = document.querySelector('.site-footer');
        if (!footer) return;
        let isLeftAtEnd  = false;
        let isRightAtEnd = false;
        const observerCallback = (entries) => {
            entries.forEach(entry => {
                if (entry.target.dataset.column === 'left')  isLeftAtEnd  = entry.isIntersecting;
                if (entry.target.dataset.column === 'right') isRightAtEnd = entry.isIntersecting;
            });
            // Keep the original footer observer for a future finite-gallery mode, but
            // never reveal the footer while media recycling keeps the gallery endless.
            if (mainContainer?.classList.contains('infinite-gallery')) {
                footer.classList.remove('visible');
                return;
            }
            const isDesktop = window.matchMedia('(min-width: 769px)').matches;
            if (isDesktop) {
                footer.classList.toggle('visible', isLeftAtEnd && isRightAtEnd);
            } else {
                footer.classList.toggle('visible', isRightAtEnd);
            }
        };
        const observer      = new IntersectionObserver(observerCallback);
        const scrollTriggers = document.querySelectorAll('.scroll-trigger');
        scrollTriggers.forEach(trigger => observer.observe(trigger));
    }
    
    // --- EASTER EGG LOGIC ---
    function checkForEasterEgg() {
        const now   = new Date();
        const hours = now.getHours();
        const isEasterEggTime = (hours >= 0 && hours < 6);
        
        if (isEasterEggTime && easterEggLayer) {
            if (!headerLeft || !aboutTrigger) return false;
            
            const originalLeftText  = headerLeft.textContent;
            const originalRightText = aboutTrigger.textContent;
            
            // 1. Activate Layer
            easterEggLayer.classList.add('active');
            easterEggLayer.setAttribute('aria-hidden', 'false');
            document.body.classList.add('easter-egg-active');
            
            // 2. Force Header to appear INSTANTLY (no transition)
            pageHeader.style.transition = 'none';
            pageHeader.classList.add('visible');
            void pageHeader.offsetWidth; // Force reflow to apply the no-transition state

            const language = getLanguage();
            headerLeft.textContent    = translations[language].easterEggLeftHeader;
            aboutTrigger.textContent  = translations[language].easterEggRightHeader;
            
            // 3. Start fading OUT header at 5s
            setTimeout(() => {
                pageHeader.style.transition = ''; // Restore transition
                pageHeader.classList.remove('visible');
            }, 5000);
            
            // Allow the header's one-second fade-out to finish before restoring its labels.
            setTimeout(() => {
                document.body.classList.remove('easter-egg-active');
                headerLeft.textContent   = originalLeftText;
                aboutTrigger.textContent = originalRightText;
                
                // Fade IN the header with normal text
                pageHeader.classList.add('visible');
                
                // Fade OUT the easter egg layer
                easterEggLayer.classList.remove('active');
                easterEggLayer.setAttribute('aria-hidden', 'true');
                
            }, 6000);
            
            return true;
        }
        return false;
    }
    
    let isContentLoaded = false;
    let isTimerFinished = false;
    let hiresSwappingStarted = false;
    let hasFinishedLoading = false;
    let loadingDeadline = null;
    let startBackgroundImageLoading = () => {};
    let resumeVisibleAutoplay = () => {};
    
    function finishLoading() {
        if (!hasFinishedLoading && isContentLoaded && isTimerFinished) {
            hasFinishedLoading = true;
            if (loadingDeadline) clearTimeout(loadingDeadline);
            document.body.classList.add('loading-finished');
            document.body.classList.add('layout-ready');

            initialWebcamAccessReady = true;

            if (preloader) {
                const fallbackTimer = setTimeout(requestInitialWebcamAccess, 1200);
                const requestAfterFade = event => {
                    if (event.target === preloader && event.propertyName === 'opacity') {
                        preloader.removeEventListener('transitionend', requestAfterFade);
                        clearTimeout(fallbackTimer);
                        requestInitialWebcamAccess();
                    }
                };
                preloader.addEventListener('transitionend', requestAfterFade);
                preloader.classList.add('hidden');
                preloader.setAttribute('aria-hidden', 'true');
            } else {
                requestInitialWebcamAccess();
            }

            const easterEggActive = checkForEasterEgg();

            if (mainContainer) {
                mainContainer.classList.add('visible');
                requestAnimationFrame(resumeVisibleAutoplay);
            }
            if (!easterEggActive && pageHeader) pageHeader.classList.add('visible');
        }
    }
    
    function markContentLoaded() {
        if (isContentLoaded) return;
        isContentLoaded = true;
        startBackgroundImageLoading();
        finishLoading();
    }

    function trackCriticalContent(prepareVideo) {
        const mediaItems = Array.from(document.querySelectorAll('main img, main video'));
        const isInViewport = media => {
            const rect = media.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight &&
                rect.right > 0 && rect.left < window.innerWidth;
        };
        const criticalItems = mediaItems.filter(isInViewport);

        const imageSurfaces = Array.from(mainContainer.querySelectorAll('.column'));
        const imageQueues = new Map(imageSurfaces.map(surface => [
            surface,
            Array.from(surface.querySelectorAll('img')).filter(img => !isInViewport(img))
        ]));
        const firstCriticalImages = new Set(imageSurfaces.map(surface =>
            criticalItems.find(media => media.tagName === 'IMG' && media.closest('.column') === surface)
        ).filter(Boolean));
        const loadingImages = new WeakSet();
        const completedImageSurfaces = new Set();
        const activeImageLoads = new Map(imageSurfaces.map(surface => [surface, 0]));
        const maxImagesPerSurface = 2;
        let backgroundImagesStarted = false;
        let hiresStartScheduled = false;
        const completeImage = img => new Promise(resolve => {
            const finish = () => {
                img.removeEventListener('load', onLoad);
                img.removeEventListener('error', finish);
                resolve();
            };
            const onLoad = () => {
                if (typeof img.decode === 'function') img.decode().then(finish, finish);
                else finish();
            };
            if (img.complete) {
                if (img.naturalWidth > 0 && typeof img.decode === 'function') img.decode().then(finish, finish);
                else finish();
                return;
            }
            img.addEventListener('load', onLoad, { once: true });
            img.addEventListener('error', finish, { once: true });
        });

        let processImageQueue = () => {};
        const promoteImage = img => {
            for (const [surface, queue] of imageQueues) {
                const index = queue.indexOf(img);
                if (index > 0) {
                    queue.splice(index, 1);
                    queue.unshift(img);
                    if (backgroundImagesStarted) processImageQueue(surface);
                    break;
                }
            }
        };
        if ('IntersectionObserver' in window) {
            const upcomingObserver = new IntersectionObserver(entries => {
                entries.forEach(entry => {
                    if (!entry.isIntersecting) return;
                    promoteImage(entry.target);
                    upcomingObserver.unobserve(entry.target);
                });
            }, { rootMargin: '1000px 0px' });
            imageQueues.forEach(queue => queue.forEach(img => upcomingObserver.observe(img)));
        }

        const maybeStartHiresImages = () => {
            if (!backgroundImagesStarted || hiresStartScheduled || completedImageSurfaces.size < imageSurfaces.length) return;
            hiresStartScheduled = true;
            Promise.resolve(prepareVideo?.allReady).then(setupHiresSwapping);
        };

        processImageQueue = surface => {
            const queue = imageQueues.get(surface);
            if (!queue) return;
            while (activeImageLoads.get(surface) < maxImagesPerSurface && queue.length) {
                const img = queue.shift();
                if (loadingImages.has(img)) continue;
                loadingImages.add(img);
                activeImageLoads.set(surface, activeImageLoads.get(surface) + 1);
                completeImage(img).finally(() => {
                    activeImageLoads.set(surface, activeImageLoads.get(surface) - 1);
                    processImageQueue(surface);
                });
                img.loading = 'eager';
            }
            if (!queue.length && activeImageLoads.get(surface) === 0) {
                completedImageSurfaces.add(surface);
                maybeStartHiresImages();
            }
        };
        startBackgroundImageLoading = () => {
            if (backgroundImagesStarted) return;
            backgroundImagesStarted = true;
            imageQueues.forEach((_, surface) => processImageQueue(surface));
            maybeStartHiresImages();
        };

        if (criticalItems.length === 0) {
            markContentLoaded();
            return;
        }

        const promises = criticalItems.map(media => {
            return new Promise(resolve => {
                let settled = false;
                const finish = () => {
                    if (settled) return;
                    settled = true;
                    media.removeEventListener('load', onImageLoad);
                    media.removeEventListener('error', onError);
                    media.removeEventListener('canplay', onCanPlay);
                    resolve();
                };
                const onImageLoad = () => {
                    if (typeof media.decode === 'function') media.decode().then(finish, finish);
                    else finish();
                };
                const onCanPlay = () => finish();
                const onError = () => finish();

                if (media.tagName === 'IMG') {
                    media.loading = 'eager';
                    if (firstCriticalImages.has(media)) media.fetchPriority = 'high';
                    media.addEventListener('load', onImageLoad, { once: true });
                    media.addEventListener('error', onError, { once: true });
                    if (media.complete) {
                        if (media.naturalWidth > 0) onImageLoad();
                        else finish();
                    }
                    return;
                }

                media.addEventListener('canplay', onCanPlay, { once: true });
                media.addEventListener('error', onError, { once: true });
                if (media.error || media.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) finish();
                else {
                    prepareVideo?.(media);
                    if (media.error || media.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) finish();
                }
            });
        });

        Promise.all(promises).then(markContentLoaded);
    }
    
    // --- MAIN EVENT LISTENERS ---
    document.addEventListener('DOMContentLoaded', () => {
        if (preloaderContent) preloaderContent.classList.add('ready');
        setupMediaControlFocus();
        setupHeaderFeedback();
        translatePage();
        setupResponsiveGalleryOrder();
        setupInfiniteGallery();
        setupImageGallery();
        const prepareVideo = setupVideoLoading();
        resumeVisibleAutoplay = prepareVideo.resumeVisibleAutoplay;
        setupVideoToggle();
        setupPoolAnimation();
        setupInteractiveBalls();
        setupColorBlend(prepareVideo);
        setupArchive();
        trackCriticalContent(prepareVideo);
        const allCarousels = document.querySelectorAll('.carousel-container');
        allCarousels.forEach(setupInfiniteCarousel);
        setupFooterObserver();
        if (aboutTrigger) aboutTrigger.addEventListener('click', openOverlay);
        if (aboutBackground) aboutBackground.addEventListener('click', closeOverlay);
        document.addEventListener('keydown', (event) => {
            if (!aboutOverlay?.classList.contains('is-open')) return;
            if (event.key === 'Escape') {
                event.preventDefault();
                closeOverlay();
                return;
            }
            if (event.key !== 'Tab') return;
            const focusable = [...aboutOverlay.querySelectorAll(
                'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
            )].filter(element => element.getClientRects().length > 0);
            if (focusable.length === 0) {
                event.preventDefault();
                aboutOverlay.focus();
                return;
            }
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && (document.activeElement === first || document.activeElement === aboutOverlay)) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === aboutOverlay)) {
                event.preventDefault();
                first.focus();
            }
        });
    });
    
    setTimeout(() => {
        isTimerFinished = true;
        finishLoading();
    }, 4000);

    loadingDeadline = setTimeout(() => {
        if (!isContentLoaded) {
            console.warn('Portfolio loading reached the 10-second limit; showing media ready so far.');
        }
        isContentLoaded = true;
        startBackgroundImageLoading();
        finishLoading();
    }, Math.max(0, 10000 - (performance.now() - loadingStartedAt)));
    
    window.addEventListener('pagehide', () => {
        pageIsLeaving = true;
        stopWebcam();
    });

    window.addEventListener('pageshow', event => {
        pageIsLeaving = false;
        if (event.persisted && webcamPermissionGranted && !document.hidden) {
            requestWebcamAccess();
        }
    });

})();

// Created by Luigi Vacchelli on 26/11/25.
