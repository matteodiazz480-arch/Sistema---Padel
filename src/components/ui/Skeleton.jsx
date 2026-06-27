export default function Skeleton({ width, height, radius, className = '' }) {
  return (
    <span
      className={`skeleton ${className}`}
      style={{
        display: 'block',
        width: width || '100%',
        height: height || 16,
        borderRadius: radius || 'var(--radius-sm)',
      }}
    />
  );
}
