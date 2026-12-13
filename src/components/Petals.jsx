import React from 'react';

const petals = Array.from({ length: 19 }, (_, index) => ({
  id: index,
  left: `${(index * 37 + 7) % 100}%`,
  delay: `${-((index * 1.73) % 19)}s`,
  duration: `${13 + ((index * 7) % 11)}s`,
  drift: `${((index * 29) % 150) - 75}px`,
  scale: 0.55 + ((index * 13) % 8) / 10,
}));

export default function Petals() {
  return (
    <div className="ambient-layer" aria-hidden="true">
      <div className="moon-glow" />
      {petals.map((petal) => (
        <span
          className="sakura-petal"
          key={petal.id}
          style={{
            left: petal.left,
            animationDelay: petal.delay,
            animationDuration: petal.duration,
            '--drift': petal.drift,
            '--petal-scale': petal.scale,
          }}
        />
      ))}
      <span className="butterfly butterfly-one"><i /><b /></span>
      <span className="butterfly butterfly-two"><i /><b /></span>
      <span className="butterfly butterfly-three"><i /><b /></span>
    </div>
  );
}
