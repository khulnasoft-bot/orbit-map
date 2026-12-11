import { useEffect, useRef } from 'react';
import type { CSSProperties, ReactElement } from 'react';
import type { MapInstance } from '@orbit-map/core';
import type { Object3D } from 'three';
import { createThreeMap, type CreateThreeMapOptions } from '@orbit-map/renderer-three';

export interface GlobeMapProps extends Omit<CreateThreeMapOptions, 'container'> {
  readonly className?: string;
  readonly style?: CSSProperties;
  readonly onReady?: (map: MapInstance<Object3D>) => void;
  readonly onError?: (error: Error) => void;
}

export function GlobeMap({
  className,
  style,
  onReady,
  onError,
  ...options
}: GlobeMapProps): ReactElement {
  const hostRef = useRef<HTMLDivElement>(null);
  const readyRef = useRef(onReady);
  const errorRef = useRef(onError);
  readyRef.current = onReady;
  errorRef.current = onError;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let map: MapInstance<Object3D> | undefined;
    void createThreeMap({ container: host, ...options })
      .then((created) => {
        if (disposed) {
          void created.destroy();
          return;
        }
        map = created;
        readyRef.current?.(created);
      })
      .catch((cause: unknown) => {
        errorRef.current?.(cause instanceof Error ? cause : new Error(String(cause)));
      });
    return () => {
      disposed = true;
      void map?.destroy();
    };
  }, [options.theme, options.atmosphere, options.autoRotate, options.pixelRatioCap]);

  return (
    <div
      ref={hostRef}
      className={className}
      style={{ position: 'relative', width: '100%', height: '100%', minHeight: 240, ...style }}
    />
  );
}
