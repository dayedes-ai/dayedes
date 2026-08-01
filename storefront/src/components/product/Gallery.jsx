import { useEffect, useRef, useState } from 'react';
import cn from '@/lib/cn';
import Icon from '@/components/ui/Icon';
import styles from './product.module.css';

/**
 * Product gallery: thumbnail rail, click-to-zoom on the stage, arrow-key and
 * swipe navigation. Images are `{ url, alt }` from the product payload.
 */
export default function Gallery({ images = [], title = '', activeIndex, onActiveIndexChange }) {
  const [internalIndex, setInternalIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [origin, setOrigin] = useState('50% 50%');
  const touchStart = useRef(null);
  const stageRef = useRef(null);

  const index = activeIndex ?? internalIndex;
  const setIndex = (next) => {
    const bounded = (next + images.length) % Math.max(images.length, 1);
    setInternalIndex(bounded);
    onActiveIndexChange?.(bounded);
    setZoomed(false);
  };

  useEffect(() => {
    setZoomed(false);
  }, [index]);

  if (!images.length) {
    return (
      <div className={styles.gallery}>
        <div className={styles.stage}>
          <span className={styles.placeholder}>Dayedes</span>
        </div>
      </div>
    );
  }

  const current = images[Math.min(index, images.length - 1)];

  function onKeyDown(event) {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      setIndex(index + 1);
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setIndex(index - 1);
    }
    if (event.key === 'Escape' && zoomed) setZoomed(false);
  }

  function onTouchStart(event) {
    touchStart.current = event.touches[0].clientX;
  }

  function onTouchEnd(event) {
    if (touchStart.current == null) return;
    const delta = event.changedTouches[0].clientX - touchStart.current;
    if (Math.abs(delta) > 44) setIndex(delta < 0 ? index + 1 : index - 1);
    touchStart.current = null;
  }

  function onStageClick(event) {
    if (!zoomed) {
      const rect = stageRef.current?.getBoundingClientRect();
      if (rect) {
        const x = ((event.clientX - rect.left) / rect.width) * 100;
        const y = ((event.clientY - rect.top) / rect.height) * 100;
        setOrigin(`${x}% ${y}%`);
      }
    }
    setZoomed((value) => !value);
  }

  return (
    <div className={styles.gallery}>
      {images.length > 1 ? (
        <div className={styles.thumbRail} role="tablist" aria-label={`${title} images`}>
          {images.map((image, imageIndex) => (
            <button
              key={image.id || image.url || imageIndex}
              type="button"
              role="tab"
              aria-selected={imageIndex === index}
              aria-label={`View image ${imageIndex + 1} of ${images.length}`}
              className={cn(styles.thumb, imageIndex === index && styles.thumbActive)}
              onClick={() => setIndex(imageIndex)}
            >
              <img src={image.url} alt="" loading="lazy" decoding="async" />
            </button>
          ))}
        </div>
      ) : null}

      <div
        ref={stageRef}
        className={cn(styles.stage, zoomed && styles.stageZoomed)}
        onClick={onStageClick}
        onKeyDown={onKeyDown}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        role="button"
        tabIndex={0}
        aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
      >
        <img
          src={current.url}
          alt={current.alt || `${title} — view ${index + 1}`}
          className={styles.stageImg}
          style={zoomed ? { transformOrigin: origin } : undefined}
          decoding="async"
        />
        {images.length > 1 ? (
          <>
            <button
              type="button"
              className={cn(styles.stageNav, styles.stagePrev)}
              onClick={(event) => {
                event.stopPropagation();
                setIndex(index - 1);
              }}
              aria-label="Previous image"
            >
              <Icon name="chevronLeft" size={18} />
            </button>
            <button
              type="button"
              className={cn(styles.stageNav, styles.stageNext)}
              onClick={(event) => {
                event.stopPropagation();
                setIndex(index + 1);
              }}
              aria-label="Next image"
            >
              <Icon name="chevronRight" size={18} />
            </button>
            <span className={styles.stageCounter}>
              {index + 1} / {images.length}
            </span>
          </>
        ) : null}
        {!zoomed ? (
          <span className={styles.zoomHint}>
            <Icon name="zoom" size={13} /> Click to zoom
          </span>
        ) : null}
      </div>
    </div>
  );
}
