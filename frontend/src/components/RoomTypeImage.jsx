import React, { useState } from 'react';
import { ImageOff } from 'lucide-react';
import styles from '../styles/RoomTypeImage.module.css';

export default function RoomTypeImage({ src, typeName, thumbnail = false }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = src && src !== failedSrc;

  return (
    <div className={thumbnail ? styles.thumbnail : styles.cover}>
      {showImage ? (
        <img
          src={src}
          alt={thumbnail ? '' : `${typeName || 'Guest room'} room type`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <span role="img" aria-label="Room photo unavailable">
          <ImageOff size={thumbnail ? 17 : 24} aria-hidden="true" />
        </span>
      )}
    </div>
  );
}
