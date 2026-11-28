import React, { useEffect, useRef, useState } from 'react';
import { BoardThemeId, DiceSkinId, GraphicsQuality, ThemeMode, TokenStyleId } from '../shared/catalog';
import { LudoMatchState } from '../shared/ludoEngine';
import { LudoBoard3DController } from '../three/ludoBoard3D';
import { CameraPreset } from '../types/client';

interface GameViewportProps {
  matchState: LudoMatchState | null;
  tokenStyle: TokenStyleId;
  boardTheme: BoardThemeId;
  diceSkin: DiceSkinId;
  themeMode: ThemeMode;
  graphics: GraphicsQuality;
  cameraPreset: CameraPreset;
  onTokenClick: (seat: number, tokenId: number) => void;
  onDiceClick: () => void;
}

export const GameViewport: React.FC<GameViewportProps> = ({
  matchState,
  tokenStyle,
  boardTheme,
  diceSkin,
  themeMode,
  graphics,
  cameraPreset,
  onTokenClick,
  onDiceClick,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<LudoBoard3DController | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const callbacksRef = useRef({ onTokenClick, onDiceClick });
  callbacksRef.current = { onTokenClick, onDiceClick };

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const controller = new LudoBoard3DController(el, {
      onTokenClick: (seat, tokenId) => callbacksRef.current.onTokenClick(seat, tokenId),
      onDiceClick: () => callbacksRef.current.onDiceClick(),
    });
    controllerRef.current = controller;

    const canvas = el.querySelector('canvas');
    const handleLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleRestored = () => {
      setContextLost(false);
    };
    canvas?.addEventListener('webglcontextlost', handleLost);
    canvas?.addEventListener('webglcontextrestored', handleRestored);

    return () => {
      canvas?.removeEventListener('webglcontextlost', handleLost);
      canvas?.removeEventListener('webglcontextrestored', handleRestored);
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.syncMatchState(matchState, tokenStyle, boardTheme, diceSkin);
  }, [matchState, tokenStyle, boardTheme, diceSkin]);

  useEffect(() => {
    controllerRef.current?.applyVisualSettings(themeMode, graphics);
  }, [themeMode, graphics]);

  useEffect(() => {
    controllerRef.current?.setCameraPreset(cameraPreset);
  }, [cameraPreset]);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-zinc-950">
      <div ref={mountRef} className="w-full h-full" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-zinc-950/90 text-white">
          <img
            src="/src/assets/images/ludo_keyart_backdrop_1795871062110.jpg"
            alt="LUDO Royale Backdrop"
            className="absolute inset-0 w-full h-full object-cover opacity-35"
            referrerPolicy="no-referrer"
          />
          <p className="relative z-10 text-lg font-semibold">Restoring 3D Viewport...</p>
        </div>
      )}
    </div>
  );
};
