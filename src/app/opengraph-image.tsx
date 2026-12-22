import { ImageResponse } from 'next/og';
import { SITE_NAME } from './site';

export const alt = `${SITE_NAME}: algorithm visualizer`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const BARS = [90, 150, 70, 210, 120, 250, 180, 100, 230, 140, 190, 80];

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#020617',
        color: '#f1f5f9',
      }}
    >
      <div style={{ display: 'flex', fontSize: 110, fontWeight: 700 }}>
        <span>ALGO</span>
        <span style={{ color: '#22d3ee', marginLeft: 28 }}>PULSE</span>
      </div>
      <div style={{ display: 'flex', fontSize: 34, color: '#94a3b8' }}>
        Sorting, searching, paths, graphs, trees and lists, step by step
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          gap: 14,
          marginTop: 60,
        }}
      >
        {BARS.map((height, index) => (
          <div
            key={index}
            style={{
              width: 48,
              height,
              borderRadius: 8,
              background: index === 5 ? '#22d3ee' : '#1e293b',
            }}
          />
        ))}
      </div>
    </div>,
    size,
  );
}
