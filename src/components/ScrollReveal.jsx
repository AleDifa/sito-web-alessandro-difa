import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import './ScrollReveal.css';

gsap.registerPlugin(ScrollTrigger);

const ScrollReveal = ({ lines, leafSrc = '', leafAlt = '', leafBackSrc = '', leafBackAlt = '', children = null }) => {
  const wrapperRef = useRef(null);

  const defaultLines = [
 ];

  const textLines = lines && lines.length > 0 ? lines : defaultLines;

  useEffect(() => {
    // isMobile DEVE essere dichiarato qui, dentro l'effect
    const isMobile = window.matchMedia('(max-width: 600px)').matches;

    // Riduce il font finché il testo entra tutto sotto la navbar
    // e le righe "nowrap" stanno nella larghezza dello schermo
    const fitText = () => {
      const wrapper = wrapperRef.current;
      if (!wrapper) return;
      const text = wrapper.querySelector('.text');
      const nowrapLines = wrapper.querySelectorAll('.line--nowrap');
      text.style.fontSize = '';
      const cs = getComputedStyle(wrapper);
      const maxH = wrapper.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const overflows = () =>
        text.offsetHeight > maxH ||
        Array.from(nowrapLines).some((l) => l.scrollWidth > l.clientWidth);

      let size = parseFloat(getComputedStyle(text).fontSize);
      while (size > 12 && overflows()) {
        size -= 0.5;
        text.style.fontSize = `${size}px`;
      }
    };
    fitText();
    document.fonts?.ready.then(fitText);
    ScrollTrigger.addEventListener('refresh', fitText);

    const ctx = gsap.context(() => {
      const chars = wrapperRef.current.querySelectorAll('.char');

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: wrapperRef.current,
          start: 'top top',
          end: isMobile ? '+=320%' : '+=220%',
          scrub: isMobile ? 0.8 : 1.5,
          pin: true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          markers: false,
        },
      });

      const STAGGER = 0.1;
      const CHAR_DUR = 0.5;

      tl.fromTo(
        chars,
        { opacity: 0.15 },
        { opacity: 1, duration: CHAR_DUR, ease: 'none', stagger: STAGGER }
      );

      // Grafica dentro il testo: si accende insieme alla sua riga
      const leaf = wrapperRef.current.querySelector('.reveal-leaf');
      const allChars = Array.from(chars);

      if (leaf) {
        const leafLineChars = leaf.closest('.line').querySelectorAll('.char');
        const lastChar = leafLineChars[leafLineChars.length - 1];
        const revealAt = lastChar ? (allChars.indexOf(lastChar) + 1) * STAGGER : 0;
        tl.fromTo(
          leaf,
          { opacity: 0.15 },
          { opacity: 1, duration: CHAR_DUR, ease: 'none' },
          revealAt
        );
      }

      // Dalla riga con leafStart la grafica si gira come una carta (asse Y)
      // e sul retro compare il secondo simbolo (es. il picchio)
      const card = leaf && leaf.querySelector('.reveal-leaf__card');
      const startLine = wrapperRef.current.querySelector('.line--leaf-start .char');
      if (card && startLine) {
        const startAt = allChars.indexOf(startLine) * STAGGER;
        tl.to(card, { rotationY: 180, duration: 1.4, ease: 'power2.inOut' }, startAt);
      }

      // Contenuto extra (es. la risposta sulla GEO): compare dopo l'ultima riga
      const after = wrapperRef.current.querySelector('.reveal-after');
      if (after) {
        tl.fromTo(
          after,
          { opacity: 0, y: 12 },
          { opacity: 1, y: 0, duration: 1.2, ease: 'power1.out' }
        );
      }

      tl.to({}, { duration: 1 }); // pausa finale a testo completo
    }, wrapperRef);

    return () => {
      ScrollTrigger.removeEventListener('refresh', fitText);
      ctx.revert();
    };
  }, [lines]);

  return (
    <div ref={wrapperRef} className="textRevealWrapper">
      <div className="text">
        {textLines.map((line, lineKey) => {
          const lineText = typeof line === 'string' ? line : line.text;
          const isItalic = typeof line === 'object' && line.italic;
          const isBold = typeof line === 'object' && line.bold;
          const isNowrap = typeof line === 'object' && line.nowrap;
          const hasGap = typeof line === 'object' && line.gapBefore;
          const isLeafStart = typeof line === 'object' && line.leafStart;
          const hasLeaf = typeof line === 'object' && line.leaf && leafSrc;
          const lineColor = typeof line === 'object' && line.color;
          const Tag = (typeof line === 'object' && line.tag) || 'div';
          const words = lineText.split(' ');

          return (
            <Tag
              className={`line${isItalic ? ' line--italic' : ''}${isBold ? ' line--bold' : ''}${isNowrap ? ' line--nowrap' : ''}${hasGap ? ' line--gap' : ''}${isLeafStart ? ' line--leaf-start' : ''}`}
              key={lineKey}
              style={lineColor ? { '--char-color': lineColor } : undefined}
            >
              {words.map((wordText, wordKey) => {
                // icone: { "ChatGpt": "/img/icons/chatgpt.svg" } -> l'icona va
                // subito dopo la parola, prima della punteggiatura finale
                const [, core, punct] = wordText.match(/^(.*?)([,.;:!?)]*)$/);
                const iconSrc =
                  typeof line === 'object' && line.icons && line.icons[core.replace(/^\(/, '')];
                const renderChars = (str, prefix) =>
                  str.split('').map((char, charKey) => (
                    <span className="char" key={prefix + charKey}>
                      {char}
                    </span>
                  ));

                // stili per parola: { "1:1": "white big" } -> classi word--white word--big
                const wordStyle =
                  typeof line === 'object' && line.wordStyles && line.wordStyles[core];
                const wordClass = wordStyle
                  ? ' ' + wordStyle.split(' ').map((s) => `word--${s}`).join(' ')
                  : '';

                return (
                  <React.Fragment key={wordKey}>
                    <span className={`word${wordClass}`}>
                      {iconSrc ? (
                        <>
                          {renderChars(core, 'c')}
                          <span
                            className="char char-icon"
                            aria-hidden="true"
                            style={{ '--icon': `url("${iconSrc}")` }}
                          />
                          {renderChars(punct, 'p')}
                        </>
                      ) : (
                        renderChars(wordText, 'w')
                      )}
                    </span>
                    {wordKey < words.length - 1 && ' '}
                  </React.Fragment>
                );
              })}
              {hasLeaf && (
                <>
                  {' '}
                  <span className="reveal-leaf">
                    {leafAlt && <span className="sr-only">{leafAlt}</span>}
                    <span className="reveal-leaf__card">
                      <img className="reveal-leaf__face" src={leafSrc} alt="" aria-hidden="true" />
                      {leafBackSrc && (
                        <img
                          className="reveal-leaf__face reveal-leaf__face--back"
                          src={leafBackSrc}
                          alt=""
                          aria-hidden="true"
                        />
                      )}
                    </span>
                  </span>
                </>
              )}
            </Tag>
          );
        })}
        {children && <div className="reveal-after">{children}</div>}
      </div>
    </div>
  );
};

export default ScrollReveal;