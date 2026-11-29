import React from 'react';
import type { AnalogSensor, EquipmentUnit, ValveUnit } from '../../types/scada.ts';
import { SvgLocalOverlay } from './PidPrimitives.tsx';

function statePalette(eq?: EquipmentUnit) {
  if (!eq) return { bg: '#e2e8f0', stroke: '#475569', accent: '#94a3b8', footerBg: '#334155', footerText: '#e2e8f0', dot: '#94a3b8' };
  if (eq.faulted || eq.status === 'FAULTED') return { bg: '#fee2e2', stroke: '#dc2626', accent: '#ef4444', footerBg: '#991b1b', footerText: '#ffffff', dot: '#ff0000' };
  if (eq.status === 'RUNNING') return { bg: '#dcfce7', stroke: '#15803d', accent: '#22c55e', footerBg: '#0f172a', footerText: '#4ade80', dot: '#00ce00' };
  if (eq.status === 'STARTING' || eq.status === 'STOPPING') return { bg: '#dbeafe', stroke: '#2563eb', accent: '#3b82f6', footerBg: '#1e3a8a', footerText: '#bfdbfe', dot: '#2563eb' };
  return { bg: '#f1f5f9', stroke: '#475569', accent: '#94a3b8', footerBg: '#334155', footerText: '#cbd5e1', dot: '#94a3b8' };
}

export const FloorEquipmentIconTile: React.FC<{
  x: number;
  y: number;
  w?: number;
  h?: number;
  label: string;
  eq: EquipmentUnit;
  family: 'pump' | 'fan';
  onOpen: () => void;
}> = ({ x, y, w = 112, h = 68, label, eq, family, onOpen }) => {
  const pal = statePalette(eq);
  const isLocal = eq.remote === false;
  return (
    <g
      transform={`translate(${x}, ${y})`}
      onDoubleClick={onOpen}
      onClick={onOpen}
      className="cursor-pointer group"
    >
      <rect x={0} y={0} width={w} height={h} rx={4} fill={pal.bg} stroke={pal.stroke} strokeWidth={1.8} className="group-hover:stroke-blue-600" />
      <rect x={0} y={0} width={w} height={15} rx={3} fill={pal.stroke} />
      <circle cx={9} cy={7.5} r={3.2} fill={pal.dot} stroke="#ffffff" strokeWidth={0.7} />
      <text x={17} y={10.5} fill="#ffffff" fontSize="8.5" fontFamily="monospace" fontWeight="900">
        {label}
      </text>
      <text x={w - 5} y={10.5} textAnchor="end" fill="#fef08a" fontSize="7.5" fontFamily="monospace" fontWeight="900">
        {eq.mode === 'AUTO' ? 'A' : 'M'}
      </text>
      <g transform={`translate(${w / 2}, ${34})`}>
        {family === 'fan' ? (
          <g>
            <circle cx={0} cy={0} r={11.5} fill="#0f172a" stroke={pal.accent} strokeWidth={1.8} />
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <path
                key={deg}
                d="M -1.2 -2.6 C -1.6 -6, 0.8 -9, 4.6 -9.4 C 3.2 -6.8, 2.4 -4.5, 1.8 -2.4 Z"
                fill={pal.accent}
                transform={`rotate(${deg})`}
              />
            ))}
            <circle cx={0} cy={0} r={3} fill="#f8fafc" stroke="#0f172a" strokeWidth={0.8} />
          </g>
        ) : (
          <g>
            <rect x={-12} y={7} width={24} height={3} rx={1} fill="#334155" />
            <rect x={1} y={-11} width={11} height={6} rx={1} fill={pal.accent} stroke="#0f172a" strokeWidth={0.9} />
            <circle cx={0} cy={0} r={10} fill={pal.accent} stroke="#0f172a" strokeWidth={1.1} />
            <circle cx={0} cy={0} r={3.2} fill="#ffffff" stroke="#0f172a" strokeWidth={0.8} />
          </g>
        )}
      </g>
      <rect x={3} y={h - 16} width={w - 6} height={13} rx={2} fill={pal.footerBg} />
      <text x={w / 2} y={h - 6.5} textAnchor="middle" fill={pal.footerText} fontSize="8.5" fontFamily="monospace" fontWeight="900">
        {eq.faulted ? 'FAULT' : `${eq.frequencyHz.toFixed(1)} Hz`}
      </text>
      {isLocal && <SvgLocalOverlay x={2} y={2} width={w - 4} height={h - 4} rx={3} />}
    </g>
  );
};

export const FloorValveIconTile: React.FC<{
  x: number;
  y: number;
  w?: number;
  h?: number;
  label: string;
  valve: ValveUnit;
  onOpen: () => void;
}> = ({ x, y, w = 86, h = 44, label, valve, onOpen }) => {
  const isCval = valve.kind === 'CVAL';
  const isOpen = isCval ? valve.positionPct > 5 : valve.openFB;
  const stroke = valve.faulted ? '#dc2626' : isOpen ? '#15803d' : '#475569';
  const bg = valve.faulted ? '#fee2e2' : isOpen ? '#dcfce7' : '#f1f5f9';
  const fill = valve.faulted ? '#ef4444' : isOpen ? '#22c55e' : '#94a3b8';
  const footerBg = valve.faulted ? '#991b1b' : isOpen ? '#0f172a' : '#334155';
  const footerText = valve.faulted ? '#ffffff' : isOpen ? '#4ade80' : '#cbd5e1';
  const valStr = valve.faulted ? 'FLT' : isCval ? `${valve.positionPct.toFixed(0)}%` : isOpen ? 'OPEN' : 'CLS';
  const footerH = h <= 44 ? 13 : 15;
  const bodyH = h - footerH;
  const vScale = Math.min(1.0, (bodyH - 4) / 26);
  const footerLabel = `${label} · ${valStr}`;

  return (
    <g transform={`translate(${x}, ${y})`} onDoubleClick={onOpen} onClick={onOpen} className="cursor-pointer group">
      <title>{`${valve.tag} (${valve.label}) — Click to operate`}</title>
      <rect x={0} y={0} width={w} height={h} rx={3.5} fill={bg} stroke={stroke} strokeWidth={1.5} className="group-hover:stroke-blue-600" />
      <g transform={`translate(${w / 2}, ${bodyH / 2 + 5}) scale(${vScale})`}>
        <line x1={-14} y1={-7} x2={-14} y2={7} stroke="#0f172a" strokeWidth={2.0} />
        <line x1={14} y1={-7} x2={14} y2={7} stroke="#0f172a" strokeWidth={2.0} />
        <polygon points="-13,-7 0,0 -13,7" fill={fill} stroke="#0f172a" strokeWidth={1.2} />
        <polygon points="13,-7 0,0 13,7" fill={fill} stroke="#0f172a" strokeWidth={1.2} />
        <line x1={0} y1={0} x2={0} y2={-10} stroke="#0f172a" strokeWidth={1.9} />
        {isCval ? (
          <path d="M -9,-10 A 9,8 0 0,1 9,-10 Z" fill="#334155" stroke="#0f172a" strokeWidth={1.1} />
        ) : (
          <rect x={-7} y={-17} width={14} height={7} rx={1.4} fill="#334155" stroke="#0f172a" strokeWidth={1.0} />
        )}
      </g>
      <rect x={0.5} y={bodyH} width={w - 1} height={footerH - 0.5} rx={2} fill={footerBg} />
      <text
        x={w / 2}
        y={bodyH + footerH - 3.5}
        textAnchor="middle"
        fill={footerText}
        fontSize={footerLabel.length > 13 ? '6.6' : '7.4'}
        fontFamily="monospace"
        fontWeight="900"
      >
        {footerLabel}
      </text>
    </g>
  );
};

export const FloorSensorIconTile: React.FC<{
  x: number;
  y: number;
  w?: number;
  h?: number;
  label: string;
  sensor: AnalogSensor;
  onOpen: () => void;
}> = ({ x, y, w = 96, h = 38, label, sensor, onOpen }) => {
  const isAlarm = sensor.alarms.activeLevel !== 'NORMAL';
  const bg = sensor.faulted ? '#ef4444' : isAlarm ? '#f59e0b' : '#4ade80';
  const fg = sensor.faulted ? '#ffffff' : '#052e16';
  return (
    <g transform={`translate(${x}, ${y})`} onDoubleClick={onOpen} onClick={onOpen} className="cursor-pointer group">
      <rect x={0} y={0} width={w} height={h} rx={3} fill="#ffffff" stroke={isAlarm ? '#dc2626' : '#334155'} strokeWidth={1.4} className="group-hover:stroke-blue-600" />
      <text x={w / 2} y={12} textAnchor="middle" fill="#0f172a" fontSize="8" fontFamily="monospace" fontWeight="900">
        {label}
      </text>
      <rect x={4} y={16} width={w - 8} height={17} rx={2} fill={bg} stroke="#0f172a" strokeWidth={0.8} />
      <text x={w / 2} y={28} textAnchor="middle" fill={fg} fontSize="9" fontFamily="monospace" fontWeight="900">
        {sensor.faulted ? 'FAULT' : `${sensor.pv.toFixed(sensor.decimals)} ${sensor.unit}`}
      </text>
    </g>
  );
};
