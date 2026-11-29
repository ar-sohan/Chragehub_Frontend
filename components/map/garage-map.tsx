'use client';

import 'leaflet/dist/leaflet.css';

import L from 'leaflet';
import { useEffect, useMemo } from 'react';
import { MapContainer, Marker, TileLayer, useMap } from 'react-leaflet';

import { DHAKA, type MapPin } from './pins';

function pinIcon(pin: MapPin, active: boolean) {
  const stripe = pin.charging ? 'var(--color-charge)' : 'var(--color-park)';
  return L.divIcon({
    className: '',
    iconSize: undefined,
    iconAnchor: [0, 30],
    html: `<div style="transform:translateX(-50%);display:flex;flex-direction:column;align-items:center">
      <div style="display:flex;align-items:stretch;border:1.5px solid var(--color-ink);border-radius:3px;overflow:hidden;
        background:${active ? 'var(--color-ink)' : '#fff'};color:${active ? '#fff' : 'var(--color-ink)'};
        font:700 15px/1 'Barlow Condensed',sans-serif;letter-spacing:.02em;white-space:nowrap">
        <span style="width:5px;background:${stripe}"></span><span style="padding:5px 7px 4px 6px">${pin.label}</span>
      </div>
      <div style="width:1.5px;height:8px;background:var(--color-ink)"></div>
    </div>`,
  });
}

function Fit({ pins, center }: { pins: MapPin[]; center?: [number, number] }) {
  const map = useMap();
  const key = pins.map((p) => p.id).join();
  useEffect(() => {
    if (pins.length > 1) {
      map.fitBounds(L.latLngBounds(pins.map((p) => [p.lat, p.lng])), { padding: [48, 48], maxZoom: 15 });
    } else if (pins.length === 1) {
      map.setView([pins[0].lat, pins[0].lng], 15);
    } else if (center) {
      map.setView(center, 13);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);
  return null;
}

export default function GarageMap({
  pins,
  activeId,
  onSelect,
  center,
  interactive = true,
  className,
}: {
  pins: MapPin[];
  activeId?: string | null;
  onSelect?: (id: string) => void;
  center?: [number, number];
  interactive?: boolean;
  className?: string;
}) {
  const icons = useMemo(
    () => new Map(pins.map((p) => [p.id, pinIcon(p, p.id === activeId)])),
    [pins, activeId],
  );
  return (
    <MapContainer
      center={center ?? DHAKA}
      zoom={13}
      scrollWheelZoom={interactive}
      dragging={interactive}
      zoomControl={interactive}
      className={className}
      style={{ height: '100%', width: '100%' }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Fit pins={pins} center={center} />
      {pins.map((p) => (
        <Marker
          key={p.id}
          position={[p.lat, p.lng]}
          icon={icons.get(p.id)}
          title={p.title}
          zIndexOffset={p.id === activeId ? 1000 : 0}
          eventHandlers={{ click: () => onSelect?.(p.id) }}
        />
      ))}
    </MapContainer>
  );
}
