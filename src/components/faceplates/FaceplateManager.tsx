import React, { useRef } from 'react';
import { X, GripHorizontal } from 'lucide-react';
import { useGjsStore } from '../../store/gjsStore.ts';
import { useViewportMode } from '../../hooks/useViewportMode.ts';
import type { OpenFaceplate } from '../../types/scada.ts';
import { FplVfdDol } from './FplVfdDol.tsx';
import { FplValve } from './FplValve.tsx';
import { FplPid } from './FplPid.tsx';
import { FplSensor } from './FplSensor.tsx';

const DraggableWindow: React.FC<{ win: OpenFaceplate }> = ({ win }) => {
  const closeFaceplate = useGjsStore((s) => s.closeFaceplate);
  const focusFaceplate = useGjsStore((s) => s.focusFaceplate);
  const moveFaceplate = useGjsStore((s) => s.moveFaceplate);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const { isPortraitPhone, isLandscapePhone, isCompact } = useViewportMode();

  const onPointerDownHeader = (e: React.PointerEvent) => {
    if (isCompact) return;
    if ((e.target as HTMLElement).closest('button')) return;
    focusFaceplate(win.id);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMoveHeader = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const nextX = Math.max(8, Math.min(window.innerWidth - 330, dragRef.current.origX + dx));
    const nextY = Math.max(56, Math.min(window.innerHeight - 100, dragRef.current.origY + dy));
    moveFaceplate(win.id, nextX, nextY);
  };

  const onPointerUpHeader = (e: React.PointerEvent) => {
    if (dragRef.current) {
      dragRef.current = null;
      if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      }
    }
  };

  const renderBody = () => {
    switch (win.type) {
      case 'Fpl_VFD':
      case 'Fpl_DOL':
        return <FplVfdDol tag={win.targetTag} />;
      case 'Fpl_CVAL':
      case 'Fpl_XVAL':
        return <FplValve tag={win.targetTag} />;
      case 'Fpl_PID':
        return <FplPid pidTag={win.targetTag} />;
      case 'Fpl_Sensor':
        return <FplSensor tag={win.targetTag} />;
      default:
        return null;
    }
  };

  // Responsive docking: Portrait Phone -> bottom sheet; Landscape Phone -> right drawer; Desktop -> draggable WinCC window
  const containerClass = isPortraitPhone
    ? 'fixed inset-x-2 bottom-16 max-w-md mx-auto bg-[#dfe4ec] text-slate-900 border-2 border-[#475569] rounded-lg shadow-[0_14px_34px_rgba(15,23,42,0.55)] overflow-hidden select-none'
    : isLandscapePhone
    ? 'fixed right-2 top-11 bottom-2 w-[330px] max-w-[85vw] flex flex-col bg-[#dfe4ec] text-slate-900 border-2 border-[#475569] rounded-lg shadow-[0_14px_34px_rgba(15,23,42,0.6)] overflow-hidden select-none'
    : 'fixed w-[364px] bg-[#dfe4ec] text-slate-900 border-2 border-[#475569] rounded-md shadow-[0_14px_34px_rgba(15,23,42,0.45)] overflow-hidden select-none';

  return (
    <div
      style={isCompact ? { zIndex: win.zIndex } : { left: win.x, top: win.y, zIndex: win.zIndex }}
      onPointerDown={() => focusFaceplate(win.id)}
      className={containerClass}
    >
      <div
        onPointerDown={onPointerDownHeader}
        onPointerMove={onPointerMoveHeader}
        onPointerUp={onPointerUpHeader}
        className="h-8 px-2.5 bg-gradient-to-r from-[#1d4ed8] via-[#2563eb] to-[#1e40af] border-b-2 border-[#1e3a8a] flex items-center justify-between shrink-0 cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <GripHorizontal className="w-3.5 h-3.5 text-sky-100 shrink-0" />
          <span className="text-[11px] font-mono font-bold text-white truncate drop-shadow-sm">{win.title}</span>
        </div>
        <button
          type="button"
          aria-label="Close faceplate"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            closeFaceplate(win.id);
          }}
          className="w-6 h-5 flex items-center justify-center rounded bg-red-600 hover:bg-red-500 border border-red-900 text-white cursor-pointer shrink-0 transition shadow-sm"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div
        className={
          isLandscapePhone
            ? 'flex-1 min-h-0 overflow-y-auto bg-[#e2e7ef] text-slate-900'
            : 'max-h-[68dvh] md:max-h-[78dvh] overflow-y-auto bg-[#e2e7ef] text-slate-900'
        }
      >
        {renderBody()}
      </div>
    </div>
  );
};

export const FaceplateManager: React.FC = () => {
  const openFaceplates = useGjsStore((s) => s.openFaceplates);
  if (openFaceplates.length === 0) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-40">
      {openFaceplates.map((win) => (
        <div key={win.id} className="pointer-events-auto">
          <DraggableWindow win={win} />
        </div>
      ))}
    </div>
  );
};
