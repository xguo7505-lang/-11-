
import React from 'react';
import { ShapeType } from './types';

export const PARTICLE_COUNT = 45000;
export const PARTICLE_SIZE = 0.18;
export const SATURN_BODY_RATIO = 0.3;

export const SHAPES: { id: ShapeType; name: string }[] = [
  { id: 'sphere', name: 'Nebula Sphere' },
  { id: 'heart', name: 'Cyber Core' },
  { id: 'saturn', name: 'Astral Rings' },
  { id: 'lotus', name: 'Zen Lotus' },
  { id: 'galaxy', name: 'Void Spiral' },
];

export const ICONS = {
  FullScreen: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
    </svg>
  ),
  Hand: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 11.5V14m0-2.5v-6a1.5 1.5 0 113 0m-3 6a1.5 1.5 0 00-3 0v2a7.5 7.5 0 0015 0v-5a1.5 1.5 0 013 0m-6-3V11m0-5.5v-1a1.5 1.5 0 013 0v1" />
    </svg>
  )
};
