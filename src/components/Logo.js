import React from 'react';
import Art from './Art';

export default function Logo({ size = 80 }) {
  return <Art name="jantung" size={size} shadow={false} />;
}
