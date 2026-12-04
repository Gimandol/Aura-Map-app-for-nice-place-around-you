import React from 'react';
import {
  Coffee,
  Building2,
  ShoppingBag,
  Palette,
  PenTool,
  Trees,
  Library as LibraryIcon,
  Hotel,
  Utensils,
  MapPin,
} from 'lucide-react';
import { PlaceCategory } from '../types';

export const PlaceCategoryIcon: React.FC<{ category: PlaceCategory; className?: string }> = ({
  category,
  className = 'w-5 h-5',
}) => {
  switch (category) {
    case 'cafe':
      return <Coffee className={className} />;
    case 'architecture':
      return <Building2 className={className} />;
    case 'shop':
      return <ShoppingBag className={className} />;
    case 'gallery':
      return <Palette className={className} />;
    case 'studio':
      return <PenTool className={className} />;
    case 'park':
      return <Trees className={className} />;
    case 'library':
      return <LibraryIcon className={className} />;
    case 'hotel':
      return <Hotel className={className} />;
    case 'restaurant':
      return <Utensils className={className} />;
    case 'landmark':
    default:
      return <MapPin className={className} />;
  }
};

export const CATEGORY_COLOR_MAP: Record<PlaceCategory, string> = {
  cafe: '#9a3412',        // Warm espresso rust
  architecture: '#1e293b',// Deep slate charcoal
  shop: '#be123c',        // Editorial rose
  gallery: '#4338ca',     // Indigo gallery
  studio: '#6d28d9',      // Creative violet
  park: '#15803d',        // Botanical green
  library: '#0f766e',     // Calm teal
  hotel: '#a16207',       // Warm ochre bronze
  restaurant: '#c2410c',  // Burnt terracotta
  landmark: '#1d4ed8',    // Clear royal blue
};

export const CATEGORY_SVG_MAP: Record<PlaceCategory, string> = {
  cafe: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><line x1="6" x2="6" y1="2" y2="4"/><line x1="10" x2="10" y1="2" y2="4"/><line x1="14" x2="14" y1="2" y2="4"/></svg>',
  architecture:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01"/><path d="M16 6h.01"/><path d="M8 10h.01"/><path d="M16 10h.01"/><path d="M8 14h.01"/><path d="M16 14h.01"/></svg>',
  shop: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>',
  gallery:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>',
  studio:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19 7-7 3 3-7 7-3-3z"/><path d="m18 13-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="m2 2 5 5"/><path d="m9.5 9.5 5 5"/></svg>',
  park: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0-4.4-3.6-8-8-8s-8 3.6-8 8q0 1.2.4 2.2a2.8 2.8 0 0 0 .1 2.8l3.5 6a2.4 2.4 0 0 0 4 0l3.5-6a2.8 2.8 0 0 0 .1-2.8q.4-1 .4-2.2Z"/><circle cx="12" cy="10" r="3"/></svg>',
  library:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m16 6 4 14"/><path d="M12 6v14"/><path d="M8 8v12"/><path d="M4 4v16"/></svg>',
  hotel:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 22v-3a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v3"/><path d="M19 17V5a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v12"/><path d="M11 7h2"/><path d="M11 11h2"/><path d="M15 13H9"/></svg>',
  restaurant:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>',
  landmark:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
};
